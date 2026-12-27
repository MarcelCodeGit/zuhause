// Tests für Version 1.4: Gepäck, Googles Preisverlauf, flexible Daten (Preiskalender)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGoogleParams, parseGoogleFlights, parseHistory } from '../src/sources/google.mjs';
import { buildCalendarParams, parseCalendar, mergeCalendars, cheapest, flexRange, googleCalendar, flightsUrl, nightsList, addDays } from '../src/sources/calendar.mjs';
import { sourcesFor } from '../src/sources/index.mjs';
import { isExpired, buildNotification } from '../src/evaluate.mjs';
import { main } from '../src/run.mjs';
import { fixture, fakeDb, fakeFetch, ENV } from './helpers.mjs';

const plain = (s) => String(s).replace(/\u00a0/g, ' ');
const flight = (params = {}, extra = {}) => ({ kind: 'flight', currency: 'EUR', check_every_hours: 24, ...extra, params: { from: 'MUC,STR,FMM,FDH', to: 'PMI', outbound: '2027-07-01', return: '2027-07-08', adults: 2, ...params } });
const flex = (f = {}, params = {}) => flight({ outbound: undefined, return: undefined, flex: { start: '2027-05-01', end: '2027-05-31', nights: 7, ...f }, ...params });

test('Gepäck: Trolley pro Person geht als bags an Google, höchstens so viele wie Reisende', () => {
  assert.equal(buildGoogleParams(flight()).bags, undefined);
  assert.equal(buildGoogleParams(flight({ bags: 2 })).bags, 2);
  assert.equal(buildGoogleParams(flight({ bags: 5, adults: 2, children: 1 })).bags, 3);
  const r = parseGoogleFlights(fixture('flights-roundtrip.json'), flight({ bags: 2 }));
  assert.match(r.detail, /mit Handgepäck-Trolley/);
});

test('Gepäck: Skyscanner läuft mit Trolley weiter mit – nur als Vergleich (siehe Lauf-Test)', () => {
  assert.deepEqual(sourcesFor(flight({ sources: ['google_flights', 'skyscanner'], bags: 2 })), ['google_flights', 'skyscanner']);
  assert.deepEqual(sourcesFor(flight({ sources: ['google_flights', 'skyscanner'] })), ['google_flights', 'skyscanner']);
});

test('Googles Preisverlauf: Sekunden → Millisekunden, sortiert, auf 60 Punkte verdichtet', () => {
  const json = fixture('flights-history.json');
  const h = parseHistory(json);
  assert.equal(h.length, 60);
  assert.ok(h[0][0] > 1e12, 'Millisekunden');
  assert.ok(h.every((p, i) => i === 0 || p[0] >= h[i - 1][0]));
  assert.deepEqual(h[0], [json.price_insights.price_history[0][0] * 1000, 230]);
  assert.deepEqual(h.at(-1), [json.price_insights.price_history.at(-1)[0] * 1000, json.price_insights.price_history.at(-1)[1]]);
  assert.equal(parseHistory({ price_insights: { price_history: [[1, 2]] } }), null, 'ein Punkt ist kein Verlauf');
  assert.equal(parseHistory({}), null);
  assert.equal(parseGoogleFlights(json, flight()).history.length, 60);
});

test('Flexible Daten: nur der Kalender, abgelaufen erst nach dem Zeitraum', () => {
  assert.deepEqual(sourcesFor(flex({}, { sources: ['google_flights', 'skyscanner'] })), ['google_calendar', 'skyscanner']);
  assert.deepEqual(sourcesFor(flex({}, { sources: ['google_flights'] })), ['google_calendar']);
  assert.deepEqual(sourcesFor(flex()), ['google_calendar']);
  assert.ok(!isExpired(flex(), new Date('2027-05-20T10:00:00Z')));
  assert.ok(isExpired(flex(), new Date('2027-05-31T10:00:00Z')));
  assert.ok(isExpired(flex({ end: null }), new Date('2027-01-01T10:00:00Z')));
});

test('Kalender: Parameter und Zeitraum', () => {
  assert.deepEqual(flexRange(flex().params, '2027-05-10'), { start: '2027-05-11', end: '2027-05-31', nights: 7 }, 'frühestens morgen');
  const q = buildCalendarParams(flex({}, { children: 1, stops: 1 }), 'MUC', 'PMI', '2027-01-04');
  assert.deepEqual(q, {
    engine: 'google_flights_calendar', departure_id: 'MUC', arrival_id: 'PMI', date_range_start: '2027-05-01', date_range_end: '2027-05-31',
    type: 1, round_trip_days: 7, adults: 2, children: 1, stops: 1, currency: 'EUR', hl: 'de', gl: 'de',
  });
  const oneWay = buildCalendarParams(flex({ nights: 0 }), 'MUC', 'PMI', '2027-01-04');
  assert.equal(oneWay.type, 2);
  assert.equal(oneWay.round_trip_days, undefined);
});

test('Kalender: lesen, je Strecke merken, Veraltetes und Vergangenes fällt raus', () => {
  const entries = parseCalendar(fixture('flights-calendar.json'));
  assert.equal(entries.length, 31);
  assert.deepEqual(entries[2], { o: '2027-05-03', r: '2027-05-10', p: 176 });
  assert.deepEqual(entries[13], { o: '2027-05-14', r: '2027-05-21', p: 158, low: true });
  const now = Date.parse('2027-01-10T10:00:00Z');
  const range = { start: '2027-05-05', end: '2027-05-31' };
  const previous = {
    'STR-PMI': { at: '2027-01-08T10:00:00Z', prices: [{ o: '2027-05-04', r: '2027-05-11', p: 99 }, { o: '2027-05-20', r: '2027-05-27', p: 149 }] },
    'FMM-PMI': { at: '2026-12-20T10:00:00Z', prices: [{ o: '2027-05-20', r: '2027-05-27', p: 120 }] }, // zu alt
    'MUC-PMI': { at: '2027-01-01T10:00:00Z', prices: [{ o: '2027-05-06', p: 1 }] }, // wird ersetzt
  };
  const merged = mergeCalendars(previous, 'MUC-PMI', entries, now, range);
  assert.deepEqual(Object.keys(merged).sort(), ['MUC-PMI', 'STR-PMI']);
  assert.deepEqual(merged['STR-PMI'].prices, [{ o: '2027-05-20', r: '2027-05-27', p: 149 }], 'Tag vor dem Zeitraum fällt raus');
  assert.equal(merged['MUC-PMI'].prices[0].o, '2027-05-05');
  assert.deepEqual(cheapest(merged), { o: '2027-05-20', r: '2027-05-27', p: 149, route: 'STR-PMI' });
  assert.match(flightsUrl('MUC,STR', 'PMI', '2027-05-20', '2027-05-27'), /^https:\/\/www\.google\.com\/travel\/flights\?.*q=Flights%20from%20MUC%2CSTR%20to%20PMI%20on%202027-05-20%20through%202027-05-27/);
});

test('Kalender + genaue Prüfung: günstigster Termin wird mit allen Flughäfen und Gepäck nachgesucht', async () => {
  const calls = [];
  const ctx = {
    now: () => Date.parse('2027-01-04T06:00:00Z'),
    cache: { get: async () => null, set: async () => {} },
    async call(params) {
      calls.push(params);
      return { json: fixture(params.engine === 'google_flights_calendar' ? 'flights-calendar.json' : 'flights-history.json'), empty: false };
    },
  };
  const r = await googleCalendar(flex({}, { bags: 2 }), ctx);
  assert.equal(calls.length, 2, 'genau 2 Suchen');
  assert.equal(calls[0].engine, 'google_flights_calendar');
  assert.ok(['MUC', 'STR', 'FMM', 'FDH'].includes(calls[0].departure_id), 'Kalender für einen Flughafen');
  assert.equal(calls[1].engine, 'google_flights');
  assert.equal(calls[1].departure_id, 'MUC,STR,FMM,FDH');
  assert.equal(calls[1].outbound_date, '2027-05-14');
  assert.equal(calls[1].return_date, '2027-05-21');
  assert.equal(calls[1].bags, 2);
  assert.equal(r.price, 189, 'Preis der genauen Suche zählt');
  assert.deepEqual(r.best, { o: '2027-05-14', r: '2027-05-21', p: 158, route: `${calls[0].departure_id}-PMI` });
  assert.match(r.detail, /^14\.–21\.05\./);
  assert.equal(r.history.length, 60);
  assert.equal(Object.keys(r.calendar).length, 1);
  const note = buildNotification({ id: 'w1', kind: 'flight', title: 'MUC/STR/FMM/FDH → PMI', threshold: 200, currency: 'EUR' }, { ...r }, { sourceLabel: 'Google Flights (flexibel)' });
  assert.match(plain(note.body), /Termin 14\.–21\.05\./);
});

test('Kalender ohne Treffer: kein Preis, keine zweite Suche', async () => {
  const calls = [];
  const ctx = { now: () => Date.parse('2027-01-04T06:00:00Z'), cache: { get: async () => null, set: async () => {} }, async call(p) { calls.push(p); return { json: { prices: [] }, empty: false }; } };
  const r = await googleCalendar(flex(), ctx);
  assert.equal(calls.length, 3, 'bei leerer Strecke werden bis zu 3 Strecken in einer Prüfung versucht');
  assert.ok(calls.every((c) => c.engine === 'google_flights_calendar'));
  assert.equal(r.price, null);
  assert.match(r.detail, /keine Flüge/);
  assert.equal(Object.keys(r.calendar.__empty).length, 3);
  // nächste Prüfung: die 3 leeren Strecken werden übersprungen, nur die vierte wird gefragt
  calls.length = 0;
  await googleCalendar({ ...flex(), last_result: { calendar: r.calendar } }, ctx);
  assert.equal(calls.length, 1);
  assert.ok(!Object.keys(r.calendar.__empty).includes(`${calls[0].departure_id}-PMI`));
});

test('Leere Strecke (kein Direktflug) → gleich die nächste Strecke, dann genaue Suche', async () => {
  const calls = [];
  const ctx = { now: () => Date.parse('2027-01-04T06:00:00Z'), cache: { get: async () => null, set: async () => {} }, async call(p) {
    calls.push(p);
    if (p.engine === 'google_flights_calendar') return calls.length === 1 ? { json: { prices: [] }, empty: false } : { json: fixture('flights-calendar.json'), empty: false };
    return { json: fixture('flights-history.json'), empty: false };
  } };
  const r = await googleCalendar(flex({}, { stops: '1' }), ctx);
  assert.equal(calls.length, 3, 'leer, Treffer, genaue Suche');
  assert.notEqual(calls[0].departure_id, calls[1].departure_id);
  assert.equal(calls[2].engine, 'google_flights');
  assert.ok(r.best && r.best.route === `${calls[1].departure_id}-PMI`);
  assert.equal(Object.keys(r.calendar.__empty).length, 1);
  assert.equal(r.price != null, true);
});

test('Lauf mit flexiblem Wächter: Kalender, bester Termin und Preisverlauf landen im Ergebnis', async () => {
  const T = new Date('2027-01-04T06:00:00Z');
  const db = fakeDb({
    travel_watches: [{ id: 'wFlex', household_id: 'hA', kind: 'flight', title: 'MUC/STR/FMM/FDH → PMI', threshold: 200, currency: 'EUR', check_every_hours: 24, active: true,
      next_check_at: '2027-01-04T05:00:00.000Z', best_price: null, last_notified_price: null,
      params: { from: 'MUC,STR,FMM,FDH', to: 'PMI', flex: { start: '2027-05-01', end: '2027-05-31', nights: 7 }, adults: 2, bags: 2, sources: ['google_flights'] } }],
    price_points: [], api_usage: [], push_subscriptions: [],
  });
  const fetchImpl = fakeFetch((q) => ({ body: fixture(q.engine === 'google_flights_calendar' ? 'flights-calendar.json' : 'flights-history.json') }));
  assert.equal(await main({ env: ENV, db, fetchImpl, send: { send: async () => {} }, now: () => T, log: () => {} }), 0);
  const w = db.tables.travel_watches[0];
  assert.equal(w.last_price, 189);
  assert.equal(w.last_result.source, 'google_calendar');
  assert.deepEqual(w.last_result.best_dates, { o: '2027-05-14', r: '2027-05-21', p: 158, route: w.last_result.best_dates.route });
  assert.equal(w.last_result.history.length, 60);
  assert.ok(Object.values(w.last_result.calendar)[0].prices.length > 20);
  assert.deepEqual(fetchImpl.calls.map((c) => c.engine), ['google_flights_calendar', 'google_flights']);
  assert.equal(db.tables.api_usage[0].searches, 2);
});

const ENGINE_FIXTURE = { google_flights_calendar: 'flights-calendar.json', google_flights: 'flights-history.json', skyscanner_autocomplete: 'skyscanner-autocomplete.json', skyscanner_flights: 'skyscanner-flights.json' };

test('Flexibel + Skyscanner: prüft den Kalender-Termin dort nach; mit Trolley nur als Vergleich ohne Alarm', async () => {
  const T = new Date('2027-01-04T06:00:00Z');
  const mk = (bags) => fakeDb({
    travel_watches: [{ id: 'wS', household_id: 'hA', kind: 'flight', title: 'FRA → PMI', threshold: 9999, currency: 'EUR', check_every_hours: 24, active: true,
      next_check_at: '2027-01-04T05:00:00.000Z', best_price: null, last_notified_price: null,
      params: { from: 'FRA', to: 'PMI', flex: { start: '2027-05-01', end: '2027-05-31', nights: 7 }, adults: 2, ...(bags ? { bags: 2 } : {}), sources: ['google_flights', 'skyscanner'] } }],
    price_points: [], api_usage: [], push_subscriptions: [], provider_cache: [],
  });
  for (const bags of [true, false]) {
    const db = mk(bags);
    const fetchImpl = fakeFetch((q) => ({ body: fixture(ENGINE_FIXTURE[q.engine]) }));
    assert.equal(await main({ env: ENV, db, fetchImpl, send: { send: async () => {} }, now: () => T, log: () => {} }), 0);
    const engines = fetchImpl.calls.map((c) => c.engine);
    assert.deepEqual(engines.slice(0, 2), ['google_flights_calendar', 'google_flights']);
    const sky = fetchImpl.calls.find((c) => c.engine === 'skyscanner_flights');
    assert.ok(sky, 'Skyscanner wurde gefragt');
    assert.equal(sky.outbound_date, '2027-05-14', 'gleicher Termin wie im Kalender');
    assert.equal(sky.return_date, '2027-05-21');
    const w = db.tables.travel_watches[0];
    const s = w.last_result.sources.find((x) => x.source === 'skyscanner');
    assert.ok(s && s.price > 0, 'Skyscanner-Preis im Ergebnis');
    if (bags) {
      assert.equal(s.info, true);
      assert.match(s.detail, /ohne Gepäck/);
      assert.equal(w.last_result.source, 'google_calendar', 'Vergleichspreis zählt nicht für Schwelle und Bestpreis');
      assert.equal(w.last_price, 189);
    } else {
      assert.equal(s.info, undefined);
      assert.equal(w.last_price, Math.min(189, s.price));
    }
  }
});

test('Reiselänge von–bis: jede Länge kommt dran, höchstens 2 Kalender pro Prüfung, günstigster Termin gewinnt', async () => {
  const seen = [];
  const cal = (n) => ({ prices: [{ outbound_date: '2027-05-10', return_date: addDays('2027-05-10', n), price: 300 - n }] });
  const mk = (calls) => ({ now: () => clockMs, async call(p) { calls.push(p); return { json: p.engine === 'google_flights_calendar' ? cal(p.round_trip_days) : fixture('flights-history.json'), empty: false }; } });
  let clockMs = Date.parse('2027-01-04T06:00:00Z');
  assert.deepEqual(nightsList({ flex: { nights: 7, nights_max: 10 } }), [7, 8, 9, 10]);
  assert.deepEqual(nightsList({ flex: { nights: 7 } }), [7]);
  assert.equal(nightsList({ flex: { nights: 7, nights_max: 30 } }).length, 6, 'gedeckelt');
  let watch = flex({ nights: 7, nights_max: 10 }, { from: 'MUC,FMM', to: 'FNC' });
  for (let i = 0; i < 4; i++) {
    const calls = [];
    const r = await googleCalendar(watch, mk(calls));
    const c = calls.filter((x) => x.engine === 'google_flights_calendar');
    assert.equal(c.length, 2); assert.equal(calls.length, 3);
    c.forEach((x) => seen.push(`${x.departure_id}:${x.round_trip_days}`));
    assert.match(r.best.route, /^(MUC|FMM)-FNC$/);
    watch = { ...watch, last_result: { calendar: r.calendar } };
    clockMs += 86400e3;
  }
  assert.equal(new Set(seen).size, 8, 'nach 4 Prüfungen alle 8 Kombinationen einmal');
  assert.equal(Object.keys(watch.last_result.calendar).length, 8);
});

test('Alter Lockpreis: der genaue Preis ersetzt den Kalenderpreis, beim nächsten Mal ist ein anderer Termin dran', async () => {
  const ctx = { now: () => Date.parse('2027-01-04T06:00:00Z'), async call(p) {
    return { json: p.engine === 'google_flights_calendar' ? { prices: [{ outbound_date: '2027-05-10', return_date: '2027-05-17', price: 100 }, { outbound_date: '2027-05-12', return_date: '2027-05-19', price: 120 }] } : fixture('flights-history.json'), empty: false };
  } };
  const r = await googleCalendar(flex({}, { from: 'MUC' }), ctx);
  assert.equal(r.price, 189);
  assert.equal(cheapest(r.calendar).o, '2027-05-12');
  const none = await googleCalendar(flex({}, { from: 'MUC' }), { ...ctx, async call(p) { return p.engine === 'google_flights_calendar' ? ctx.call(p) : { json: {}, empty: true }; } });
  assert.equal(none.price, null);
  assert.equal(cheapest(none.calendar).o, '2027-05-12', 'Termin ohne Flug fliegt raus');
});

test('Kalender filtert Abflugzeiten gleich mit', () => {
  const q = buildCalendarParams(flex({}, { out_from: 7, back_to: 20 }), 'MUC', 'PMI', '2027-01-04', 9);
  assert.equal(q.outbound_times, '7,23'); assert.equal(q.return_times, '0,19'); assert.equal(q.round_trip_days, 9);
});
