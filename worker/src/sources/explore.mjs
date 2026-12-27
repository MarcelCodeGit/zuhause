// „Überall hin“: günstige Ziele ab eurem Flughafen über Google Travel Explore (SerpApi).
// Doku: https://serpapi.com/google-travel-explore-api
// Gesucht wird flexibel: in einem Monat (oder den nächsten 6 Monaten) für ein Wochenende,
// eine oder zwei Wochen – Google sucht dafür die günstigsten Termine selbst aus.
import { round2, httpsOrNull, duration, stopsLabel, maxStops, dayRange } from '../serpapi.mjs';

// Reise-Art (IDs laut Doku). "popular" = Googles Standard, ohne Parameter
export const INTERESTS = {
  beach: '/m/0b3yr',
  ski: '/m/071k0',
  outdoors: '/g/11bc58l13w',
  museums: '/m/09cmq',
  history: '/m/03g3w',
};
const DURATIONS = { weekend: 1, week: 2, two_weeks: 3 };

export function buildExploreParams(watch) {
  const p = watch.params || {};
  const from = String(p.from || '').toUpperCase().split(/[\s,;/]+/).filter((c) => /^[A-Z]{3}$/.test(c));
  const q = {
    engine: 'google_travel_explore',
    departure_id: from.join(','),
    currency: watch.currency || 'EUR',
    hl: 'de',
    gl: 'de',
    adults: p.adults || 1,
    travel_duration: DURATIONS[p.duration] || 2,
  };
  if (p.children) q.children = p.children;
  if (p.month >= 1 && p.month <= 12) q.month = p.month; // sonst: die nächsten 6 Monate
  if (p.stops) q.stops = p.stops;
  if (p.max_hours > 0) q.max_duration = p.max_hours * 60;
  if (INTERESTS[p.interest]) q.interest = INTERESTS[p.interest];
  return q;
}

export function parseExplore(json, watch) {
  const p = watch.params || {};
  const fallbackLink = httpsOrNull(json.search_metadata?.google_travel_explore_url);
  const limit = maxStops(p);
  const maxMin = p.max_hours > 0 ? p.max_hours * 60 : null;
  const list = (Array.isArray(json.destinations) ? json.destinations : [])
    .filter((d) => d && typeof d.flight_price === 'number' && d.flight_price > 0 && d.name)
    .filter((d) => limit == null || typeof d.number_of_stops !== 'number' || d.number_of_stops <= limit)
    .filter((d) => !maxMin || typeof d.flight_duration !== 'number' || d.flight_duration <= maxMin)
    .sort((a, b) => a.flight_price - b.flight_price);
  if (!list.length) return { price: null, link: fallbackLink, title: null, detail: null, count: 0, destinations: [] };
  const compact = (d) => ({
    name: String(d.name).slice(0, 60),
    country: d.country ? String(d.country).slice(0, 40) : null,
    price: round2(d.flight_price),
    hotel: typeof d.hotel_price === 'number' && d.hotel_price > 0 ? round2(d.hotel_price) : null,
    start: /^\d{4}-\d{2}-\d{2}$/.test(d.start_date || '') ? d.start_date : null,
    end: /^\d{4}-\d{2}-\d{2}$/.test(d.end_date || '') ? d.end_date : null,
    stops: typeof d.number_of_stops === 'number' ? d.number_of_stops : null,
    airline: d.airline ? String(d.airline).slice(0, 40) : null,
    minutes: typeof d.flight_duration === 'number' ? d.flight_duration : null,
    code: /^[A-Z]{3}$/.test(d.destination_airport?.code || '') ? d.destination_airport.code : null,
    link: httpsOrNull(d.link),
  });
  const destinations = list.slice(0, 8).map(compact);
  const best = destinations[0];
  return {
    price: best.price,
    link: best.link || fallbackLink,
    title: best.country ? `${best.name}, ${best.country}` : best.name,
    detail: [
      best.start ? dayRange(best.start, best.end) : null,
      best.stops != null ? stopsLabel(best.stops) : null,
      best.airline,
      best.minutes ? duration(best.minutes) : null,
      'Hin & zurück',
    ].filter(Boolean).join(' · '),
    count: list.length,
    destinations,
    all: list.map(compact), // alle Funde, nur zum Abgleich mit der Bucket List (wird nicht gespeichert)
  };
}

export async function googleExplore(watch, ctx) {
  const { json, empty } = await ctx.call(buildExploreParams(watch));
  return empty ? { price: null, link: null, empty: true, destinations: [] } : parseExplore(json, watch);
}
