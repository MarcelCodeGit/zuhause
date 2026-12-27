// Aufgabegepäck: Was kostet der erste Koffer bei diesem Flug?
// Google nennt das erst bei den Buchungsoptionen (https://serpapi.com/google-flights-booking-options):
// Hinflug wählen (departure_token) → Rückflug wählen (booking_token) → baggage_prices.
// Kostet einmalig 2 Suchen (nur Hinflug: 1, ohne vorherige Google-Suche +1), danach merkt sich die
// App den Preis je Airline und Strecke. Findet Google nichts, heißt es „unbekannt“ – es wird nicht geraten.
// Ob Google den Betrag pro Strecke oder für hin und zurück meint, ist nicht dokumentiert → in der App „ca.“
import { buildGoogleParams, parseGoogleFlights } from './google.mjs';

const DAY = 86400e3;
export const airlineKey = (name) => String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9/]/g, '');

// → { state: 'free' } | { state: 'fee', fee, high } | { state: 'none' } | null
export function parseBag(json) {
  const list = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? [v] : []);
  const read = (strings) => {
    for (const s of list(strings).map(String)) {
      if (/no checked bag/i.test(s)) return { state: 'none' };
      if (!/checked bag/i.test(s) || /\b2nd|\bsecond/i.test(s)) continue;
      const fee = s.match(/:\s*\D{0,4}(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*\D{0,4}(\d+(?:[.,]\d+)?))?/);
      if (fee) { const n = (x) => Math.round(Number(String(x).replace(',', '.'))); return n(fee[1]) > 0 ? { state: 'fee', fee: n(fee[1]), high: n(fee[2] || fee[1]) } : { state: 'free' }; }
      if (/free|included/i.test(s)) return { state: 'free' };
    }
    return null;
  };
  const from = (b) => {
    if (!b) return null;
    const both = read(b.together);
    if (both) return both;
    const a = read(b.departing); const z = read(b.returning);
    if (!a || !z) return a && !b.returning ? a : null;
    if (a.state === 'none' || z.state === 'none') return { state: 'none' };
    const fee = (a.fee || 0) + (z.fee || 0);
    return fee ? { state: 'fee', fee, high: (a.high || 0) + (z.high || 0) } : { state: 'free' };
  };
  const top = from(json?.baggage_prices);
  if (top) return top;
  for (const o of Array.isArray(json?.booking_options) ? json.booking_options : []) {
    const hit = from({ together: o.together?.baggage_prices, departing: o.departing?.baggage_prices, returning: o.returning?.baggage_prices });
    if (hit) return hit;
  }
  return null;
}

export async function bagInfo(watch, trip, ctx) {
  const airline = airlineKey(trip?.airline);
  if (!airline || !trip.from || !trip.to || !trip.o) return { state: 'unknown' };
  const now = ctx.now ? ctx.now() : Date.now();
  const key = `bag:1:${airline}:${trip.from}-${trip.to}:${trip.r ? 'rt' : 'ow'}`;
  const cached = await ctx.cache.get(key);
  if (cached?.state && now - Date.parse(cached.at || 0) < (cached.state === 'unknown' ? 14 : 60) * DAY) return strip(cached);

  let params = ctx.google?.params;
  let offers = ctx.google?.offers;
  if (!offers) {
    params = buildGoogleParams({ ...watch, params: { ...watch.params, bags: 0, from: trip.from, to: trip.to, outbound: trip.o, return: trip.r || null } });
    const first = await ctx.call(params);
    offers = first.empty ? [] : parseGoogleFlights(first.json, watch).offers || [];
  }
  let found = null;
  const offer = offers.find((o) => airlineKey(o.airline) === airline);
  if (offer) {
    let token = offer.booking;
    if (!token && offer.token) {
      const back = await ctx.call({ ...params, hl: 'en', departure_token: offer.token });
      const options = back.empty ? [] : [...(back.json.best_flights || []), ...(back.json.other_flights || [])].filter((o) => o.booking_token);
      token = (options.find((o) => airlineKey((o.flights || []).map((f) => f.airline).filter((x, i, a) => a.indexOf(x) === i).join('/')) === airline) || options[0])?.booking_token;
    }
    if (token) {
      const book = await ctx.call({ ...params, hl: 'en', booking_token: token });
      if (!book.empty) found = parseBag(book.json);
    }
  }
  const value = { ...(found || { state: 'unknown' }), at: new Date(now).toISOString() };
  await ctx.cache.set(key, value);
  return strip(value);
}
const strip = ({ state, fee, high }) => ({ state, ...(fee ? { fee, high } : {}) });
