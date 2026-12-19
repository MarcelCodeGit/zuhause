// Skyscanner-Flüge über SerpApi. Doku: https://serpapi.com/skyscanner-flights-api
// Skyscanner kennt keine IATA-Codes, sondern eigene Orts-IDs. Die werden einmalig über die
// Skyscanner-Autocomplete-API ermittelt und in der Tabelle provider_cache gespeichert.
import {
  ProviderError, clock, duration, round2, httpsOrNull, childAges, firstCode, maxStops, stopsLabel, hourWindow, inWindow,
} from '../serpapi.mjs';

export async function resolvePlace(code, ctx) {
  if (!/^[A-Z]{3}$/.test(code)) throw new ProviderError(`Ungültiger Flughafen-Code „${code}“.`);
  const key = `skyscanner:place:${code}`;
  const cached = await ctx.cache.get(key);
  if (cached?.id) return String(cached.id);
  const { json } = await ctx.call({ engine: 'skyscanner_autocomplete', q: code, gl: 'de', hl: 'de-DE' });
  const list = Array.isArray(json.suggestions) ? json.suggestions : [];
  const hit = list.find((s) => s.type === 'airport' && String(s.code || '').toUpperCase() === code)
    || list.find((s) => s.type === 'city' && String(s.iata_code || s.code || '').toUpperCase() === code);
  if (!hit?.id) throw new ProviderError(`Skyscanner kennt den Flughafen ${code} nicht.`);
  await ctx.cache.set(key, { id: String(hit.id), name: hit.name || code });
  return String(hit.id);
}

export function buildSkyscannerParams(watch, fromId, toId) {
  const p = watch.params || {};
  const q = {
    engine: 'skyscanner_flights',
    departure_id: fromId,
    arrival_id: toId,
    outbound_date: p.outbound,
    adults: p.adults || 1,
    sort_by: 'cheapest',
    gl: 'de',
    hl: 'de-DE',
    currency: watch.currency || 'EUR',
  };
  if (p.return) q.return_date = p.return;
  if (p.children) q.children_ages = childAges(p.children);
  return q;
}

export function parseSkyscanner(json, watch) {
  const p = watch.params || {};
  const link = httpsOrNull(json.search_metadata?.skyscanner_flights_url);
  const limit = maxStops(p);
  // Skyscanner kennt diese Filter nicht als Suchparameter → hier aussortieren
  const windows = [hourWindow(p.out_from, p.out_to), hourWindow(p.back_from, p.back_to)];
  const maxMin = p.max_hours > 0 ? p.max_hours * 60 : null;
  const itineraries = (Array.isArray(json.itineraries) ? json.itineraries : [])
    .filter((i) => typeof i.price === 'number' && i.price > 0)
    .filter((i) => limit == null || (i.legs || []).every((l) => (l.stops ?? 0) <= limit))
    .filter((i) => (i.legs || []).every((l, n) => n > 1 || inWindow(l.departure_airport?.time, windows[n])))
    .filter((i) => !maxMin || (i.legs || []).every((l) => typeof l.duration !== 'number' || l.duration <= maxMin))
    .sort((a, b) => a.price - b.price);
  if (!itineraries.length) return { price: null, link, title: null, detail: null, count: 0 };
  const best = itineraries[0];
  const leg = best.legs?.[0] || {};
  const airlines = [...new Set((leg.airlines || []).map((a) => a.name).filter(Boolean))].join(' / ');
  const option = (best.booking_options || [])
    .filter((o) => httpsOrNull(o.link))
    .sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))[0];
  return {
    price: round2(best.price),
    link: httpsOrNull(option?.link) || link,
    title: [airlines || 'Flug', stopsLabel(leg.stops ?? 0)].join(' · '),
    detail: [
      leg.departure_airport && leg.arrival_airport
        ? `${leg.departure_airport.id} ${clock(leg.departure_airport.time)} → ${leg.arrival_airport.id} ${clock(leg.arrival_airport.time)}`
        : null,
      leg.duration ? duration(leg.duration) : null,
      option?.agent ? `über ${option.agent}` : null,
      watch.params?.return ? 'Preis inkl. Rückflug' : null,
    ].filter(Boolean).join(' · '),
    count: itineraries.length,
  };
}

export async function skyscanner(watch, ctx) {
  const from = firstCode(watch.params?.from);
  const to = firstCode(watch.params?.to);
  const fromId = await resolvePlace(from, ctx);
  const toId = await resolvePlace(to, ctx);
  const { json, empty } = await ctx.call(buildSkyscannerParams(watch, fromId, toId));
  return empty ? { price: null, link: null, empty: true } : parseSkyscanner(json, watch);
}
