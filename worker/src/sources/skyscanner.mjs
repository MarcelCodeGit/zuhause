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
    trip: leg.departure_airport && leg.arrival_airport ? {
      from: leg.departure_airport.id, to: leg.arrival_airport.id, o: p.outbound || null, r: p.return || null, airline: airlines,
      stops: Math.max(...(best.legs || []).map((l) => l.stops ?? 0)),
      out: [clock(leg.departure_airport.time), clock(leg.arrival_airport.time)],
      back: best.legs?.[1] ? [clock(best.legs[1].departure_airport?.time), clock(best.legs[1].arrival_airport?.time)] : null,
    } : null,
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

// Skyscanner sucht pro Anfrage nur eine Strecke. Bei mehreren Flughäfen („MUC,STR,FMM,FDH“)
// ist bei jeder Prüfung die nächste Kombination dran – das kostet keine zusätzlichen Suchen.
export function pickRoute(watch, nowMs = Date.now()) {
  const codes = (v) => [...new Set(String(v || '').toUpperCase().split(/[\s,;/]+/).filter((c) => /^[A-Z]{3}$/.test(c)))];
  const from = codes(watch.params?.from);
  const to = codes(watch.params?.to);
  const pairs = from.flatMap((f) => to.filter((t) => t !== f).map((t) => [f, t]));
  if (!pairs.length) return [firstCode(watch.params?.from), firstCode(watch.params?.to)];
  const hours = Math.max(1, Number(watch.check_every_hours) || 24);
  return pairs[Math.floor(nowMs / (hours * 3600e3)) % pairs.length];
}

export async function skyscanner(watch, ctx) {
  const dates = watch.params?.flex && Array.isArray(ctx.flexTop) && ctx.flexTop.length > 1 ? ctx.flexTop : null;
  if (!dates) return searchOne(watch, ctx);
  // Flexibel: die besten Termine einzeln prüfen, der günstigste zählt
  let best = null; let failed = null;
  for (const d of dates) {
    let r;
    try { r = await searchOne(watch, { ...ctx, flexBest: d }); } catch (e) {
      if (!(e instanceof ProviderError) || e.quota || e.fatal) { if (best) break; throw e; }
      failed = e; continue;
    }
    if (!best || (r.price != null && (best.price == null || r.price < best.price))) best = r;
  }
  if (!best) throw failed;
  return best;
}

async function searchOne(watch, ctx) {
  let w = watch;
  let route;
  if (watch.params?.flex) {
    // Flexible Daten: den Termin nehmen, den Googles Kalender in dieser Prüfung gefunden hat
    const best = ctx.flexBest || null;
    if (!best?.o || !best?.route) return { price: null, link: null, title: null, detail: 'Kein Termin aus dem Kalender zum Nachprüfen', count: 0 };
    route = best.route.split('-');
    w = { ...watch, params: { ...watch.params, outbound: best.o, return: best.r || null } };
  } else route = pickRoute(watch, ctx.now ? ctx.now() : Date.now());
  const [from, to] = route;
  const fromId = await resolvePlace(from, ctx);
  const toId = await resolvePlace(to, ctx);
  const { json, empty } = await ctx.call(buildSkyscannerParams(w, fromId, toId));
  const r = empty ? { price: null, link: null, empty: true } : parseSkyscanner(json, w);
  if (watch.params?.flex && r.price != null) r.detail = [`${from} → ${to}`, r.detail].filter(Boolean).join(' · ');
  if (watch.params?.bags > 0 && r.price != null) {
    r.info = true; // ohne Gepäckgebühren → nur Vergleich
    r.detail = [r.detail, 'ohne Gepäck – Trolley kann extra kosten'].filter(Boolean).join(' · ');
  }
  return r;
}
