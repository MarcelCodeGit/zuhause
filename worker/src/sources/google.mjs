// Google Flights und Google Hotels (inkl. Ferienunterkünfte) über SerpApi
// Doku: https://serpapi.com/google-flights-api · https://serpapi.com/google-hotels-api
import {
  MIN_RATING, VILLA_RE, nightsBetween, clock, duration, round2, httpsOrNull, money, childAges, maxStops, stopsLabel,
  hourWindow, inWindow, googleHours,
} from '../serpapi.mjs';

// Ausstattungs-Filter (IDs laut https://serpapi.com/google-hotels-amenities bzw.
// https://serpapi.com/google-hotels-vacation-rentals-amenities – Ferienunterkünfte haben eigene IDs)
const AMENITY_IDS = {
  hotel: { pool: 6, aircon: 40 },
  rental: { pool: 32, aircon: 4 },
};
const LEVELS = { low: 'low', typical: 'typical', high: 'high' };

// Google-Einschätzung zum Flugpreis: { level: low|typical|high, low, high }
export function parseInsight(json) {
  const pi = json?.price_insights;
  if (!pi) return null;
  const level = LEVELS[String(pi.price_level || '').toLowerCase()] || null;
  const range = Array.isArray(pi.typical_price_range) && pi.typical_price_range.length === 2
    && pi.typical_price_range.every((n) => typeof n === 'number' && n > 0) ? pi.typical_price_range : null;
  if (!level && !range) return null;
  return { level, low: range ? range[0] : null, high: range ? range[1] : null };
}

export function buildGoogleParams(watch) {
  const p = watch.params || {};
  const common = { currency: watch.currency || 'EUR', hl: 'de', gl: 'de' };
  if (watch.kind === 'flight') {
    const q = {
      engine: 'google_flights',
      departure_id: p.from,
      arrival_id: p.to,
      outbound_date: p.outbound,
      adults: p.adults || 1,
      sort_by: 2, // nach Preis
      ...common,
    };
    if (p.children) q.children = p.children;
    if (p.stops) q.stops = p.stops; // 1 = nur direkt, 2 = max. 1 Stopp
    if (p.return) { q.type = 1; q.return_date = p.return; } else q.type = 2;
    const out = hourWindow(p.out_from, p.out_to);
    const back = hourWindow(p.back_from, p.back_to);
    if (out) q.outbound_times = googleHours(out);
    if (back && p.return) q.return_times = googleHours(back);
    if (p.max_hours > 0) q.max_duration = p.max_hours * 60; // Minuten
    // Handgepäck (Trolley): Google rechnet die Gebühren der Airlines in den Preis ein
    if (p.bags > 0) q.bags = Math.min(Number(p.bags), (p.adults || 1) + (p.children || 0));
    return q;
  }
  const q = {
    engine: 'google_hotels',
    q: p.destination,
    check_in_date: p.checkin,
    check_out_date: p.checkout,
    adults: p.adults || 2,
    sort_by: 3, // niedrigster Preis
    geo_search: true, // so suchen, wie es jemand in Deutschland (gl=de) tun würde
    ...common,
  };
  if (p.children) { q.children = p.children; q.children_ages = childAges(p.children); }
  if (MIN_RATING[p.min_rating]) q.rating = p.min_rating;
  const rentals = watch.kind === 'rental' || watch.kind === 'villa';
  if (rentals) {
    q.vacation_rentals = true;
    if (p.bedrooms) q.bedrooms = p.bedrooms;
  }
  const ids = AMENITY_IDS[rentals ? 'rental' : 'hotel'];
  const amenities = [p.pool ? ids.pool : null, p.aircon ? ids.aircon : null].filter(Boolean);
  if (amenities.length) q.amenities = amenities.join(',');
  if (p.free_cancel && !rentals) q.free_cancellation = true; // gibt es bei Google nur für Hotels
  return q;
}

// Googles Preisverlauf der letzten Wochen: [[Zeit in ms, Preis], …], höchstens 60 Punkte
export function parseHistory(json, max = 60) {
  const raw = json?.price_insights?.price_history;
  if (!Array.isArray(raw)) return null;
  const points = raw
    .filter((x) => Array.isArray(x) && typeof x[0] === 'number' && typeof x[1] === 'number' && x[1] > 0)
    .map(([t, price]) => [t < 1e12 ? t * 1000 : t, round2(price)])
    .sort((a, b) => a[0] - b[0]);
  if (points.length < 2) return null;
  if (points.length <= max) return points;
  const step = (points.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => points[Math.round(i * step)]);
}

export function parseGoogleFlights(json, watch = {}) {
  const p = watch.params || {};
  const link = httpsOrNull(json.search_metadata?.google_flights_url);
  const insight = parseInsight(json);
  const history = parseHistory(json);
  const limit = maxStops(p);
  const out = hourWindow(p.out_from, p.out_to);
  const maxMin = p.max_hours > 0 ? p.max_hours * 60 : null;
  const filtered = limit != null || out || maxMin;
  const options = [...(json.best_flights || []), ...(json.other_flights || [])]
    .filter((o) => typeof o.price === 'number' && o.price > 0)
    .filter((o) => limit == null || !Array.isArray(o.flights) || o.flights.length - 1 <= limit)
    .filter((o) => !out || !Array.isArray(o.flights) || inWindow(o.flights[0]?.departure_airport?.time, out))
    .filter((o) => !maxMin || typeof o.total_duration !== 'number' || o.total_duration <= maxMin)
    .sort((a, b) => a.price - b.price);
  if (!options.length) {
    const lowest = json.price_insights?.lowest_price;
    return { price: !filtered && typeof lowest === 'number' ? lowest : null, link, title: null, detail: null, count: 0, insight, history };
  }
  const best = options[0];
  const legs = Array.isArray(best.flights) ? best.flights : [];
  const airlines = [...new Set(legs.map((l) => l.airline).filter(Boolean))].join(' / ');
  const first = legs[0]?.departure_airport;
  const last = legs[legs.length - 1]?.arrival_airport;
  const roundTrip = String(json.search_parameters?.type) === '1' || Boolean(json.search_parameters?.return_date);
  const names = (o) => [...new Set((o.flights || []).map((l) => l.airline).filter(Boolean))].join(' / ');
  return {
    price: round2(best.price),
    // Für die Karte in der App und die Kofferabfrage (bags.mjs)
    trip: first && last ? {
      from: first.id, to: last.id, o: p.outbound || null, r: p.return || null, airline: airlines, stops: Math.max(0, legs.length - 1),
      out: [clock(first.time), clock(last.time)], back: null,
    } : null,
    offers: options.slice(0, 20).map((o) => ({ airline: names(o), token: o.departure_token || null, booking: o.booking_token || null })),
    link,
    title: [airlines || 'Flug', stopsLabel(Math.max(0, legs.length - 1))].join(' · '),
    detail: [
      first && last ? `${first.id} ${clock(first.time)} → ${last.id} ${clock(last.time)}` : null,
      best.total_duration ? duration(best.total_duration) : null,
      roundTrip ? 'Preis inkl. Rückflug' : null,
      p.bags > 0 ? 'mit Handgepäck-Trolley' : null,
    ].filter(Boolean).join(' · '),
    count: options.length,
    insight,
    history,
  };
}

export function parseGoogleStays(json, watch) {
  const p = watch.params || {};
  const nights = nightsBetween(p.checkin, p.checkout);
  const fallbackLink = httpsOrNull(json.search_metadata?.google_hotels_url);
  let props = (json.properties || []).filter((x) => x && !x.sponsored);
  if (watch.kind === 'villa') props = props.filter((x) => VILLA_RE.test([x.name, x.type, ...(x.essential_info || [])].join(' ')));
  const minRating = MIN_RATING[p.min_rating];
  if (minRating) props = props.filter((x) => typeof x.overall_rating !== 'number' || x.overall_rating >= minRating);
  const priced = props
    .map((x) => ({ x, total: totalPrice(x, nights) }))
    .filter((e) => e.total > 0)
    .sort((a, b) => a.total - b.total);
  if (!priced.length) return { price: null, link: fallbackLink, title: null, detail: null, count: 0 };
  const { x, total } = priced[0];
  const perNight = typeof x.rate_per_night?.extracted_lowest === 'number' ? x.rate_per_night.extracted_lowest : total / nights;
  return {
    price: round2(total),
    link: httpsOrNull(x.link) || fallbackLink,
    title: String(x.name || 'Unterkunft').slice(0, 120),
    via: cheapestProvider(x),
    detail: [
      typeof x.overall_rating === 'number' ? `★ ${x.overall_rating.toFixed(1).replace('.', ',')}` : null,
      ...(Array.isArray(x.essential_info) ? x.essential_info.slice(0, 3) : []),
      `${money(perNight, watch.currency)} pro Nacht`,
    ].filter(Boolean).join(' · '),
    count: priced.length,
  };
}

// Über welches Portal gibt es den günstigsten Preis? (z. B. "Booking.com", "Expedia" oder direkt)
export function cheapestProvider(x) {
  const offers = (Array.isArray(x.prices) ? x.prices : [])
    .filter((o) => o && typeof o.source === 'string' && o.source.trim())
    .map((o) => ({ source: o.source.trim(), price: o.rate_per_night?.extracted_lowest ?? o.total_rate?.extracted_lowest ?? Infinity }))
    .sort((a, b) => a.price - b.price);
  const best = offers[0];
  if (!best) return null;
  const simple = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
  const own = simple(x.name || '');
  const src = simple(best.source);
  if (own && src && (own.includes(src) || src.includes(own))) return 'direkt beim Anbieter';
  return best.source.slice(0, 60);
}

function totalPrice(x, nights) {
  const total = x.total_rate?.extracted_lowest;
  if (typeof total === 'number' && total > 0) return total;
  const night = x.rate_per_night?.extracted_lowest;
  return typeof night === 'number' && night > 0 ? night * nights : 0;
}

export async function googleFlights(watch, ctx) {
  const params = buildGoogleParams(watch);
  const { json, empty } = await ctx.call(params);
  if (empty) return { price: null, link: null, empty: true };
  const r = parseGoogleFlights(json, watch);
  ctx.google = { params, offers: r.offers || [] };
  return r;
}

export async function googleStays(watch, ctx) {
  const { json, empty } = await ctx.call(buildGoogleParams(watch));
  return empty ? { price: null, link: null, empty: true } : parseGoogleStays(json, watch);
}
