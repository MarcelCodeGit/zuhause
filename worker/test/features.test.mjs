// Tests für Version 1.3: Filter, Google-Einschätzung, "Überall hin", Tiefstpreis-Alarm, Wochenrückblick
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGoogleParams, parseGoogleFlights, parseInsight } from '../src/sources/google.mjs';
import { buildSkyscannerParams, parseSkyscanner } from '../src/sources/skyscanner.mjs';
import { buildAirbnbParams, parseAirbnb } from '../src/sources/airbnb.mjs';
import { buildExploreParams, parseExplore } from '../src/sources/explore.mjs';
import { sourcesFor } from '../src/sources/index.mjs';
import { decide, isExpired, buildNotification, isDigestTime, weekKey, buildDigest } from '../src/evaluate.mjs';
import { hourWindow, inWindow, googleHours, dayRange } from '../src/serpapi.mjs';
import { main } from '../src/run.mjs';
import { fixture, fakeDb, fakeFetch, ENV } from './helpers.mjs';

const plain = (s) => String(s).replace(/\u00a0/g, ' ');
const flight = (params = {}) => ({ kind: 'flight', currency: 'EUR', params: { from: 'FRA', to: 'PMI', outbound: '2027-07-01', return: '2027-07-08', adults: 2, ...params } });
const stay = (kind, params = {}) => ({ kind, currency: 'EUR', params: { destination: 'Mallorca', checkin: '2027-06-01', checkout: '2027-06-08', adults: 2, ...params } });
const explore = (params = {}) => ({ id: 'wX', kind: 'explore', title: 'Ab FRA im Mai', threshold: 100, currency: 'EUR', params: { from: 'FRA', month: 5, duration: 'weekend', adults: 1, ...params } });

// ---------- Helfer ----------
test('Zeitfenster: ohne Einschränkung → null, sonst Google-Format und Prüfung', () => {
  assert.equal(hourWindow(undefined, undefined), null);
  assert.equal(hourWindow(0, 24), null);
  assert.deepEqual(hourWindow(8, undefined), [8, 24]);
  assert.equal(googleHours([8, 24]), '8,23');
  assert.equal(googleHours([6, 20]), '6,19');
  assert.ok(inWindow('2027-07-01 08:00', [8, 24]));
  assert.ok(!inWindow('2027-07-01 06:10', [8, 24]));
  assert.ok(inWindow('2027-07-01T20:00:00', [6, 20]));
  assert.ok(!inWindow('2027-07-01T20:05:00', [6, 20]));
  assert.ok(inWindow('', [8, 24]), 'unbekannte Zeit wird nicht aussortiert');
  assert.equal(dayRange('2027-05-14', '2027-05-16'), '14.–16.05.');
  assert.equal(dayRange('2027-05-28', '2027-06-01'), '28.05.–01.06.');
});

// ---------- Flüge: Filter & Einschätzung ----------
test('Google Flights: Abflugzeiten und maximale Flugdauer gehen als Suchparameter mit', () => {
  const q = buildGoogleParams(flight({ out_from: 8, back_from: 12, back_to: 22, max_hours: 3 }));
  assert.equal(q.outbound_times, '8,23');
  assert.equal(q.return_times, '12,21');
  assert.equal(q.max_duration, 180);
  const oneWay = buildGoogleParams(flight({ return: null, back_from: 12 }));
  assert.equal(oneWay.return_times, undefined, 'ohne Rückflug kein return_times');
  const none = buildGoogleParams(flight());
  assert.equal(none.outbound_times, undefined);
  assert.equal(none.max_duration, undefined);
});

test('Google Flights: Filter wirken auch auf die Antwort', () => {
  const json = fixture('flights-roundtrip.json');
  assert.equal(parseGoogleFlights(json, flight()).price, 189);
  // nicht vor 8 Uhr → der Condor-Flug um 06:10 fällt raus, aber Eurowings 13:05 bleibt
  assert.equal(parseGoogleFlights(json, flight({ out_from: 14 })).price, 262);
  // höchstens 3 Std. → Eurowings (4 Std. 40 Min.) fällt raus
  const short = parseGoogleFlights(json, flight({ max_hours: 3 }));
  assert.equal(short.price, 214);
  // nichts passt → kein Ersatzpreis aus price_insights
  const nothing = parseGoogleFlights(json, flight({ out_from: 22 }));
  assert.equal(nothing.price, null);
});

test('Google Flights: Preis-Einschätzung', () => {
  const r = parseGoogleFlights(fixture('flights-roundtrip.json'), flight());
  assert.deepEqual(r.insight, { level: 'low', low: 210, high: 320 });
  assert.equal(parseInsight({}), null);
  assert.deepEqual(parseInsight({ price_insights: { price_level: 'High' } }), { level: 'high', low: null, high: null });
  assert.equal(parseInsight({ price_insights: { price_level: 'weird', typical_price_range: [0, 'x'] } }), null);
});

test('Skyscanner: Zeitfenster und Flugdauer werden in der Antwort gefiltert', () => {
  const json = fixture('skyscanner-flights.json');
  assert.equal(parseSkyscanner(json, flight()).price, 159);
  assert.equal(parseSkyscanner(json, flight({ out_from: 7 })).price, 176.4, 'Abflug 06:00 fällt raus');
  assert.equal(parseSkyscanner(json, flight({ max_hours: 4 })).price, 176.4, '5 Std. 40 Min. fällt raus');
  assert.equal(parseSkyscanner(json, flight({ back_to: 18 })).price, 159, 'Rückflug 12:00 passt, 19:00 nicht');
  assert.equal(parseSkyscanner(json, flight({ out_from: 7, back_to: 18 })).price, null);
  const q = buildSkyscannerParams(flight({ out_from: 7 }), 'a', 'b');
  assert.equal(q.outbound_times, undefined, 'Skyscanner bekommt keine Google-Parameter');
});

// ---------- Unterkünfte: Pool, Klimaanlage, Stornierung ----------
test('Google Hotels: Ausstattungs-IDs je nach Hotel oder Ferienunterkunft', () => {
  const hotel = buildGoogleParams(stay('hotel', { pool: true, aircon: true, free_cancel: true }));
  assert.equal(hotel.amenities, '6,40');
  assert.equal(hotel.free_cancellation, true);
  const villa = buildGoogleParams(stay('villa', { pool: true, free_cancel: true }));
  assert.equal(villa.amenities, '32');
  assert.equal(villa.free_cancellation, undefined, 'bei Ferienunterkünften gibt es den Filter bei Google nicht');
  assert.equal(buildGoogleParams(stay('rental')).amenities, undefined);
});

test('Airbnb: Ausstattung als Suchparameter, kostenlose Stornierung in der Antwort', () => {
  assert.equal(buildAirbnbParams(stay('villa', { pool: true, aircon: true })).amenities, 'pool,air_conditioning');
  assert.equal(buildAirbnbParams(stay('rental')).amenities, undefined);
  const json = fixture('airbnb.json');
  const base = parseAirbnb(json, stay('rental'));
  // Ohne Angaben zur Stornierung: nicht filtern, aber Hinweis
  const unknown = parseAirbnb(json, stay('rental', { free_cancel: true }));
  assert.equal(unknown.price, base.price);
  assert.match(unknown.detail, /Stornierung bitte prüfen/);
  // Mit Angaben: nur kostenlos stornierbare
  const marked = structuredClone(json);
  marked.organic_results.forEach((x, i) => { x.free_cancellation = i === 2; });
  const only = parseAirbnb(marked, stay('rental', { free_cancel: true }));
  assert.ok(only.price > base.price || only.title !== base.title || only.count === 1);
  assert.equal(only.count, 1);
  assert.doesNotMatch(only.detail, /prüfen/);
  // Hinweis im Text reicht auch ("Kostenlose Stornierung")
  const texts = structuredClone(json);
  texts.organic_results[0].highlights = ['Kostenlose Stornierung bis 1. Juni'];
  assert.equal(parseAirbnb(texts, stay('rental', { free_cancel: true })).count, 1);
});

// ---------- Überall hin ----------
test('Überall hin: Parameter', () => {
  const q = buildExploreParams(explore({ from: 'fra, hhn', stops: 1, max_hours: 3, interest: 'beach', children: 1 }));
  assert.equal(q.engine, 'google_travel_explore');
  assert.equal(q.departure_id, 'FRA,HHN');
  assert.equal(q.month, 5);
  assert.equal(q.travel_duration, 1);
  assert.equal(q.stops, 1);
  assert.equal(q.max_duration, 180);
  assert.equal(q.interest, '/m/0b3yr');
  assert.equal(q.children, 1);
  assert.equal(q.gl, 'de');
  const any = buildExploreParams(explore({ month: 0, duration: 'two_weeks', interest: 'popular' }));
  assert.equal(any.month, undefined, '0 = die nächsten 6 Monate');
  assert.equal(any.travel_duration, 3);
  assert.equal(any.interest, undefined);
});

test('Überall hin: günstigste Ziele, ohne Flugpreis raus, unsichere Links raus', () => {
  const r = parseExplore(fixture('explore.json'), explore());
  assert.equal(r.price, 74);
  assert.equal(r.title, 'Lissabon, Portugal');
  assert.match(r.detail, /28\.05\.–01\.06\. · 1 Stopp · TAP/);
  assert.deepEqual(r.destinations.map((d) => d.name), ['Lissabon', 'Barcelona', 'Palma', 'Rom']);
  assert.equal(r.destinations.find((d) => d.name === 'Palma').link, null, 'javascript:-Link wird verworfen');
  assert.equal(r.destinations[1].hotel, 121);
  assert.equal(r.destinations[1].code, 'BCN');
  // "nur direkt" und max. 2,5 Std.
  const direct = parseExplore(fixture('explore.json'), explore({ stops: 1 }));
  assert.equal(direct.price, 89);
  const near = parseExplore(fixture('explore.json'), explore({ max_hours: 2 }));
  assert.equal(near.price, null);
  assert.deepEqual(near.destinations, []);
});

test('Überall hin: Quelle und Ablauf', () => {
  assert.deepEqual(sourcesFor({ kind: 'explore', params: {} }), ['google_explore']);
  assert.deepEqual(sourcesFor({ kind: 'explore', params: { sources: ['google_flights'] } }), ['google_explore']);
  const now = new Date('2027-06-02T10:00:00Z');
  assert.equal(isExpired(explore({ until: '2027-05-31' }), now), true);
  assert.equal(isExpired(explore({ until: '2027-06-30' }), now), false);
  assert.equal(isExpired(explore({ month: 0, until: null }), now), false, 'nächste 6 Monate laufen immer weiter');
});

// ---------- Neuer Tiefstpreis ----------
test('Tiefstpreis-Alarm: nur wenn eingeschaltet, über der Schwelle und mind. 2 % unter dem Bestpreis', () => {
  const w = { threshold: 200, check_every_hours: 24, best_price: 260, last_notified_price: null, params: { alert_low: true } };
  assert.equal(decide(w, 258).notify, false, '< 2 % ist nur Rauschen');
  const d = decide(w, 250);
  assert.equal(d.notify, true);
  assert.equal(d.low, true);
  assert.equal(d.previousBest, 260);
  assert.equal(d.patch.best_price, 250);
  assert.equal(decide({ ...w, params: {} }, 250).notify, false, 'ausgeschaltet');
  assert.equal(decide({ ...w, best_price: null }, 250).notify, false, 'erste Suche hat keinen Vergleich');
  const below = decide(w, 190);
  assert.equal(below.low, false, 'unter der Schwelle gilt der normale Alarm');
  assert.equal(below.notify, true);
});

test('Benachrichtigungstexte: Tiefstpreis und Überall hin', () => {
  const w = { id: 'w1', kind: 'flight', title: 'FRA → PMI', threshold: 200, currency: 'EUR' };
  const low = buildNotification(w, { price: 250, title: 'Condor · direkt' }, { low: true, previousBest: 260, sourceLabel: 'Google Flights' });
  assert.match(plain(low.title), /^📉 FRA → PMI: 250 €$/);
  assert.match(plain(low.body), /Neuer Tiefstpreis – vorher 260 €, eure Schwelle liegt bei 200 €\. Bei Google Flights: Condor/);
  const r = parseExplore(fixture('explore.json'), explore());
  const n = buildNotification(explore(), r, {});
  assert.equal(plain(n.title), '🌍 Ab FRA im Mai: Lissabon 74 €');
  assert.equal(plain(n.body), '3 Ziele unter 100 €: Lissabon 74 €, Barcelona 89 €, Palma 95 €.');
  assert.equal(n.url, './#/reisen?watch=wX');
});

// ---------- Wochenrückblick ----------
test('Wochenrückblick: Zeitpunkt und Wochen-Merker (deutsche Zeit)', () => {
  assert.equal(isDigestTime(new Date('2026-12-20T15:59:00Z')), false, 'So 16:59 in Berlin');
  assert.equal(isDigestTime(new Date('2026-12-20T16:00:00Z')), true, 'So 17:00 in Berlin');
  assert.equal(isDigestTime(new Date('2026-12-20T22:59:00Z')), true, 'So 23:59');
  assert.equal(isDigestTime(new Date('2026-12-20T23:00:00Z')), false, 'schon Montag');
  assert.equal(isDigestTime(new Date('2027-06-20T15:30:00Z')), true, 'Sommerzeit: 17:30');
  assert.equal(weekKey(new Date('2026-12-20T18:00:00Z')), '2026-W51');
  assert.equal(weekKey(new Date('2027-01-03T18:00:00Z')), '2026-W53');
  assert.equal(weekKey(new Date('2027-01-04T08:00:00Z')), '2027-W01');
});

test('Wochenrückblick: Inhalt', () => {
  const now = new Date('2026-12-20T18:00:00Z');
  const ago = (d) => new Date(now.getTime() - d * 86400000).toISOString();
  const watches = [
    { id: 'a', active: true, title: 'FRA → PMI', last_price: 189, threshold: 200, currency: 'EUR' },
    { id: 'b', active: true, title: 'Villa Mallorca', last_price: 1755, threshold: 1500, currency: 'EUR' },
    { id: 'c', active: true, title: 'Neu', last_price: null, threshold: 100, currency: 'EUR' },
    { id: 'd', active: false, title: 'Pausiert', last_price: 10, threshold: 100, currency: 'EUR' },
  ];
  const points = [
    { watch_id: 'a', price: 214, checked_at: ago(7.5) }, { watch_id: 'a', price: 201, checked_at: ago(3) },
    { watch_id: 'b', price: 1745, checked_at: ago(7) }, { watch_id: 'b', price: 1755, checked_at: ago(1) },
  ];
  const d = buildDigest(watches, points, now);
  assert.equal(d.title, '📊 Wochenrückblick: 2 Preiswächter');
  assert.equal(plain(d.body), '1 unter eurer Schwelle. FRA → PMI 189 € (−25 €) ✓ · Villa Mallorca 1.755 € (+10 €)');
  assert.equal(d.tag, 'weekly-digest');
  assert.equal(buildDigest([watches[2], watches[3]], [], now), null, 'nichts zu berichten');
  const many = Array.from({ length: 12 }, (_, i) => ({ id: `x${i}`, active: true, title: `Ein ziemlich langer Wächtername ${i}`, last_price: 300 + i, threshold: 100, currency: 'EUR' }));
  assert.ok(buildDigest(many, [], now).body.length <= 240);
});

// ---------- Ganzer Lauf ----------
const SUNDAY = new Date('2026-12-20T18:17:00Z'); // So 19:17 in Berlin
function digestWorld() {
  return {
    households: [
      { id: 'hA', settings: { weekly_digest: true } },
      { id: 'hB', settings: {} },
    ],
    travel_watches: [
      { id: 'wA1', household_id: 'hA', kind: 'flight', title: 'FRA → PMI', threshold: 200, currency: 'EUR', check_every_hours: 24, active: true,
        next_check_at: '2026-12-21T07:00:00.000Z', last_price: 189, params: { from: 'FRA', to: 'PMI', outbound: '2027-07-01' } },
      { id: 'wB1', household_id: 'hB', kind: 'flight', title: 'Fremd', threshold: 100, currency: 'EUR', check_every_hours: 24, active: true,
        next_check_at: '2026-12-21T07:00:00.000Z', last_price: 90, params: { from: 'MUC', to: 'ATH', outbound: '2027-02-10' } },
    ],
    price_points: [{ watch_id: 'wA1', household_id: 'hA', price: 205, checked_at: '2026-12-13T08:00:00.000Z' }],
    push_subscriptions: [
      { endpoint: 'https://push.example/a', household_id: 'hA', p256dh: 'p', auth: 'a', device: 'iPhone' },
      { endpoint: 'https://push.example/b', household_id: 'hB', p256dh: 'p', auth: 'a', device: 'Fremd' },
    ],
    provider_cache: [],
    api_usage: [],
  };
}
function fakeSend() {
  const sent = [];
  const send = async (sub, payload) => { sent.push({ endpoint: sub.endpoint, payload }); return { ok: true }; };
  send.sent = sent;
  return send;
}

test('Lauf am Sonntagabend: Wochenrückblick nur für eingeschaltete Haushalte und nur einmal pro Woche', async () => {
  const db = fakeDb(digestWorld());
  const send = fakeSend();
  const fetchImpl = fakeFetch(() => { throw new Error('keine Suche erwartet'); });
  assert.equal(await main({ env: ENV, db, fetchImpl, send, now: () => SUNDAY, log: () => {} }), 0);
  assert.equal(send.sent.length, 1);
  assert.equal(send.sent[0].endpoint, 'https://push.example/a');
  assert.match(plain(send.sent[0].payload.body), /FRA → PMI 189 € \(−16 €\) ✓/);
  assert.ok(db.tables.provider_cache.some((r) => r.key === 'digest:hA:2026-W51'));
  // Zweiter Lauf am selben Abend: nichts Neues
  await main({ env: ENV, db, fetchImpl, send, now: () => new Date('2026-12-20T21:17:00Z'), log: () => {} });
  assert.equal(send.sent.length, 1);
  // Unter der Woche: kein Rückblick
  const db2 = fakeDb(digestWorld());
  const send2 = fakeSend();
  await main({ env: ENV, db: db2, fetchImpl, send: send2, now: () => new Date('2026-12-17T18:17:00Z'), log: () => {} });
  assert.equal(send2.sent.length, 0);
});

test('Wochenrückblick-Fehler (z. B. alte Datenbank) bricht den Lauf nicht ab', async () => {
  const db = fakeDb(digestWorld());
  const original = db.from;
  db.from = (table) => (table === 'households' ? { select: () => Promise.resolve({ data: null, error: { message: 'column households.settings does not exist' } }) } : original(table));
  const logs = [];
  const code = await main({ env: ENV, db, fetchImpl: fakeFetch(() => ({ body: {} })), send: fakeSend(), now: () => SUNDAY, log: (m) => logs.push(m) });
  assert.equal(code, 0);
  assert.ok(logs.some((l) => /Wochenrückblick übersprungen/.test(l)));
});

test('Lauf mit "Überall hin" und Tiefstpreis-Alarm', async () => {
  const T = new Date('2026-12-17T10:00:00Z');
  const db = fakeDb({
    travel_watches: [
      { id: 'wX', household_id: 'hA', kind: 'explore', title: 'Ab FRA im Mai', threshold: 80, currency: 'EUR', check_every_hours: 24, active: true,
        next_check_at: '2026-12-17T07:00:00.000Z', best_price: 120, last_notified_price: null,
        params: { from: 'FRA', month: 5, duration: 'weekend', adults: 1, until: '2027-05-31', sources: ['google_explore'] } },
      { id: 'wF', household_id: 'hA', kind: 'flight', title: 'FRA → PMI', threshold: 150, currency: 'EUR', check_every_hours: 24, active: true,
        next_check_at: '2026-12-17T07:00:00.000Z', best_price: 230, last_notified_price: null,
        params: { from: 'FRA', to: 'PMI', outbound: '2027-07-01', return: '2027-07-08', adults: 2, alert_low: true, sources: ['google_flights'] } },
    ],
    price_points: [],
    api_usage: [],
    push_subscriptions: [{ endpoint: 'https://push.example/a', household_id: 'hA', p256dh: 'p', auth: 'a', device: 'iPhone' }],
  });
  const fetchImpl = fakeFetch((q) => ({ body: fixture(q.engine === 'google_travel_explore' ? 'explore.json' : 'flights-roundtrip.json') }));
  const send = fakeSend();
  assert.equal(await main({ env: ENV, db, fetchImpl, send, now: () => T, log: () => {} }), 0);
  const x = db.tables.travel_watches.find((w) => w.id === 'wX');
  assert.equal(x.last_price, 74);
  assert.equal(x.last_result.destinations.length, 4);
  assert.equal(x.last_result.source, 'google_explore');
  assert.equal(x.last_notified_price, 74);
  const f = db.tables.travel_watches.find((w) => w.id === 'wF');
  assert.deepEqual(f.last_result.insight, { level: 'low', low: 210, high: 320 });
  assert.equal(f.last_notified_price, null, 'Tiefstpreis-Alarm ändert den Schwellen-Merker nicht');
  assert.equal(send.sent.length, 2);
  assert.match(plain(send.sent[0].payload.body), /^1 Ziel unter 80 €: Lissabon 74 €\.$/);
  assert.match(plain(send.sent[1].payload.title), /^📉 FRA → PMI: 95 € pro Person$/);
});
