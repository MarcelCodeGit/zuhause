// Flexible Daten: Googles Preiskalender (ein Preis pro Abflugtag) über SerpApi
// Doku: https://serpapi.com/google-flights-calendar-api
// Ablauf pro Prüfung (2 Suchen):
//  1. Kalender für eine Strecke (bei mehreren Flughäfen reihum, wie bei Skyscanner)
//  2. Den günstigsten Termin aus allen Kalendern mit Google Flights genau prüfen – mit allen
//     Flughäfen, Gepäck und Filtern. Nur dieser Preis zählt für Schwelle und Verlauf.
import { round2, dayRange } from '../serpapi.mjs';
import { pickRoute } from './skyscanner.mjs';
import { buildGoogleParams, parseGoogleFlights } from './google.mjs';
import { berlinToday } from '../evaluate.mjs';

const KEEP_MS = 8 * 86400e3; // Kalender anderer Strecken so lange weiterverwenden
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function addDays(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Zeitraum der Abflüge: frühestens morgen, spätestens flex.end
export function flexRange(params, today) {
  const f = params?.flex || {};
  const earliest = addDays(today, 1);
  const start = ISO.test(f.start || '') && f.start > earliest ? f.start : earliest;
  const end = ISO.test(f.end || '') ? f.end : null;
  const nights = Math.max(0, Math.min(30, Number(f.nights) || 0));
  return { start, end, nights };
}

export function buildCalendarParams(watch, from, to, today) {
  const p = watch.params || {};
  const r = flexRange(p, today);
  const q = {
    engine: 'google_flights_calendar',
    departure_id: from,
    arrival_id: to,
    date_range_start: r.start,
    date_range_end: r.end,
    type: r.nights > 0 ? 1 : 2,
    adults: p.adults || 1,
    currency: watch.currency || 'EUR',
    hl: 'de',
    gl: 'de',
  };
  if (r.nights > 0) q.round_trip_days = r.nights;
  if (p.children) q.children = p.children;
  if (p.stops) q.stops = p.stops;
  return q;
}

// → [{ o: Hinflug, r: Rückflug|null, p: Preis, low: true|undefined }]
export function parseCalendar(json) {
  return (Array.isArray(json?.prices) ? json.prices : [])
    .filter((x) => x && ISO.test(x.outbound_date || '') && typeof x.price === 'number' && x.price > 0)
    .map((x) => ({ o: x.outbound_date, r: ISO.test(x.return_date || '') ? x.return_date : null, p: round2(x.price), ...(x.low_price ? { low: true } : {}) }))
    .sort((a, b) => (a.o < b.o ? -1 : a.o > b.o ? 1 : 0));
}

// Kalender je Strecke merken: { 'MUC-PMI': { at, prices } } – veraltete Strecken fallen raus
export function mergeCalendars(previous, key, entries, nowMs, range) {
  const out = {};
  const inRange = (e) => e.o >= range.start && (!range.end || e.o <= range.end);
  for (const [k, v] of Object.entries(previous && typeof previous === 'object' ? previous : {})) {
    if (k === key || !v || !Array.isArray(v.prices)) continue;
    if (nowMs - Date.parse(v.at || 0) > KEEP_MS) continue;
    const prices = v.prices.filter(inRange);
    if (prices.length) out[k] = { at: v.at, prices };
  }
  out[key] = { at: new Date(nowMs).toISOString(), prices: entries.filter(inRange).slice(0, 70) };
  return out;
}

export function cheapest(calendars) {
  let best = null;
  for (const [route, v] of Object.entries(calendars || {})) {
    for (const e of v.prices || []) if (!best || e.p < best.p) best = { ...e, route };
  }
  return best;
}

// Link zu Google Flights für einen bestimmten Termin
export function flightsUrl(from, to, o, r) {
  const q = `Flights from ${from} to ${to} on ${o}${r ? ` through ${r}` : ' one way'}`;
  return `https://www.google.com/travel/flights?hl=de&gl=de&curr=EUR&q=${encodeURIComponent(q)}`;
}

export async function googleCalendar(watch, ctx) {
  const nowMs = ctx.now ? ctx.now() : Date.now();
  const today = berlinToday(new Date(nowMs));
  const range = flexRange(watch.params, today);
  if (!range.end || range.end < range.start) return { price: null, link: null, title: null, detail: 'Der Zeitraum ist vorbei', calendar: {}, count: 0 };
  const [from, to] = pickRoute(watch, nowMs);
  const { json, empty } = await ctx.call(buildCalendarParams(watch, from, to, today));
  const calendar = mergeCalendars(watch.last_result?.calendar, `${from}-${to}`, empty ? [] : parseCalendar(json), nowMs, range);
  const best = cheapest(calendar);
  if (!best) return { price: null, link: null, title: null, detail: 'Im Zeitraum gerade keine Flüge gefunden', calendar, count: 0 };
  const exact = { ...watch, params: { ...watch.params, outbound: best.o, return: best.r || null } };
  const second = await ctx.call(buildGoogleParams(exact));
  const parsed = second.empty ? { price: null } : parseGoogleFlights(second.json, exact);
  const [bf, bt] = best.route.split('-');
  return {
    ...parsed,
    link: parsed.link || flightsUrl(watch.params.from || bf, watch.params.to || bt, best.o, best.r),
    detail: [dayRange(best.o, best.r), parsed.detail || (parsed.price == null ? `laut Kalender ab ${best.p} €` : null)].filter(Boolean).join(' · '),
    calendar,
    best: { o: best.o, r: best.r, p: best.p, route: best.route },
  };
}
