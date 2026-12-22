// Airbnb über SerpApi. Doku: https://serpapi.com/airbnb-search-api
// Gesucht wird auf airbnb.de (Markt Deutschland, Euro) – so wie ihr es im Browser seht.
import { MIN_RATING, VILLA_RE, nightsBetween, round2, httpsOrNull, money } from '../serpapi.mjs';

export function buildAirbnbParams(watch) {
  const p = watch.params || {};
  const q = {
    engine: 'airbnb',
    q: p.destination,
    check_in_date: p.checkin,
    check_out_date: p.checkout,
    adults: p.adults || 2,
    airbnb_domain: 'airbnb.de',
    currency: watch.currency || 'EUR',
  };
  if (p.children) q.children = p.children;
  // Ausstattung: https://serpapi.com/airbnb-amenities
  const amenities = [p.pool ? 'pool' : null, p.aircon ? 'air_conditioning' : null].filter(Boolean);
  if (amenities.length) q.amenities = amenities.join(',');
  if (watch.kind === 'hotel') {
    q.property_types = 'hotel';
  } else {
    q.room_type = 'entire_home'; // ganze Unterkunft, kein WG-Zimmer
    if (p.bedrooms) q.bedrooms = p.bedrooms;
    if (watch.kind === 'villa') q.property_types = 'house';
  }
  return q;
}

// "für 7 Nächte" / "insgesamt" / "for 7 nights" = Gesamtpreis, "pro Nacht" / "night" = pro Nacht
function isPerNight(qualifier) {
  return /(^|\s|\/)(night|nacht)\s*$/i.test(String(qualifier || '').trim());
}

export function parseAirbnb(json, watch) {
  const p = watch.params || {};
  const nights = nightsBetween(p.checkin, p.checkout);
  const fallbackLink = httpsOrNull(json.search_metadata?.airbnb_url);
  const minStars = MIN_RATING[p.min_rating];
  let list = (Array.isArray(json.organic_results) ? json.organic_results : [])
    .filter((x) => x && typeof x.extracted_price === 'number' && x.extracted_price > 0);
  if (watch.kind === 'villa') list = list.filter((x) => VILLA_RE.test([x.title, x.name, x.description].join(' ')));
  if (minStars) list = list.filter((x) => typeof x.rating === 'number' && x.rating >= minStars);
  // Kostenlose Stornierung: Airbnb kennt dafür keinen Suchparameter, die Treffer sind aber markiert.
  // Fehlt die Angabe bei allen Treffern, wird nicht gefiltert, sondern ein Hinweis angezeigt.
  let cancelUnknown = false;
  if (p.free_cancel) {
    if (list.some((x) => 'free_cancellation' in x || freeCancellation(x))) list = list.filter(freeCancellation);
    else cancelUnknown = list.length > 0;
  }
  const priced = list
    .map((x) => ({ x, total: isPerNight(x.price_qualifier) ? x.extracted_price * nights : x.extracted_price }))
    .sort((a, b) => a.total - b.total);
  if (!priced.length) return { price: null, link: fallbackLink, title: null, detail: null, count: 0 };
  const { x, total } = priced[0];
  return {
    price: round2(total),
    link: httpsOrNull(x.link) || fallbackLink,
    title: String(x.name || x.title || 'Unterkunft').slice(0, 120),
    detail: [
      x.name && x.title ? x.title : null,
      typeof x.rating === 'number' ? `★ ${x.rating.toFixed(2).replace(/0$/, '').replace('.', ',')}` : null,
      typeof x.bedrooms === 'number' ? `${x.bedrooms} Schlafzimmer` : null,
      `${money(total / nights, watch.currency)} pro Nacht`,
      cancelUnknown ? 'Stornierung bitte prüfen' : null,
    ].filter(Boolean).join(' · '),
    count: priced.length,
  };
}

export function freeCancellation(x) {
  if (x.free_cancellation === true) return true;
  const texts = [].concat(x.highlights || [], x.badges || []).map((t) => (typeof t === 'string' ? t : t?.text || t?.title || ''));
  return texts.some((t) => /free cancell|kostenlose? stornierung|kostenlos stornier/i.test(t));
}

export async function airbnb(watch, ctx) {
  const { json, empty } = await ctx.call(buildAirbnbParams(watch));
  return empty ? { price: null, link: null, empty: true } : parseAirbnb(json, watch);
}
