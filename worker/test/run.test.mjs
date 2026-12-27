import { test } from 'node:test';
import assert from 'node:assert/strict';
import { main } from '../src/run.mjs';
import { fakeDb, fakeFetch, fixture, ENV } from './helpers.mjs';

const T0 = new Date('2026-12-17T10:00:00Z');
const past = '2026-12-17T07:00:00.000Z';
const future = '2026-12-18T07:00:00.000Z';

function world() {
  return {
    travel_watches: [
      { id: 'wA1', household_id: 'hA', kind: 'flight', title: 'FRA → PMI', threshold: 200, currency: 'EUR', check_every_hours: 12, active: true, next_check_at: past,
        params: { from: 'FRA', to: 'PMI', outbound: '2027-07-01', return: '2027-07-08', adults: 2 }, best_price: null, last_notified_price: null },
      { id: 'wA2', household_id: 'hA', kind: 'villa', title: 'Villa Mallorca', threshold: 1400, currency: 'EUR', check_every_hours: 24, active: true, next_check_at: '2026-12-17T08:00:00.000Z',
        params: { destination: 'Mallorca', checkin: '2027-06-01', checkout: '2027-06-08', adults: 2, bedrooms: 2 }, best_price: null, last_notified_price: null },
      { id: 'wA3', household_id: 'hA', kind: 'hotel', title: 'Nicht dran', threshold: 300, currency: 'EUR', check_every_hours: 24, active: true, next_check_at: future,
        params: { destination: 'Rom', checkin: '2027-04-01', checkout: '2027-04-04', adults: 2 } },
      { id: 'wB1', household_id: 'hB', kind: 'flight', title: 'Abgelaufen', threshold: 100, currency: 'EUR', check_every_hours: 24, active: true, next_check_at: past,
        params: { from: 'MUC', to: 'ATH', outbound: '2026-12-10', adults: 1 } },
      { id: 'wB2', household_id: 'hB', kind: 'flight', title: 'Pausiert', threshold: 100, currency: 'EUR', check_every_hours: 24, active: false, next_check_at: past,
        params: { from: 'MUC', to: 'ATH', outbound: '2027-02-10', adults: 1 } },
    ],
    price_points: [],
    api_usage: [],
    push_subscriptions: [
      { endpoint: 'https://push.example/ok', household_id: 'hA', p256dh: 'p', auth: 'a', device: 'iPhone' },
      { endpoint: 'https://push.example/gone', household_id: 'hA', p256dh: 'p', auth: 'a', device: 'Altes Handy' },
      { endpoint: 'https://push.example/other', household_id: 'hB', p256dh: 'p', auth: 'a', device: 'Fremd' },
    ],
  };
}

const FIXTURES = {
  google_flights: 'flights-roundtrip.json',
  google_hotels: 'rentals.json',
  skyscanner_autocomplete: 'skyscanner-autocomplete.json',
  skyscanner_flights: 'skyscanner-flights.json',
  airbnb: 'airbnb.json',
};
const serp = (overrides = {}) => fakeFetch((q) => overrides[q.engine] ? overrides[q.engine](q) : { body: fixture(FIXTURES[q.engine]) });
function fakeSend() {
  const sent = [];
  const send = async (sub, payload) => {
    sent.push({ endpoint: sub.endpoint, payload });
    if (sub.endpoint.endsWith('/gone')) return { ok: false, gone: true, status: 410 };
    return { ok: true };
  };
  send.sent = sent;
  return send;
}

test('Ein Durchlauf: suchen, speichern, benachrichtigen, aufräumen', async () => {
  const db = fakeDb(world());
  const fetchImpl = serp();
  const send = fakeSend();
  const logs = [];
  const code = await main({ env: ENV, db, fetchImpl, send, now: () => T0, log: (m) => logs.push(m) });
  assert.equal(code, 0);

  const w = Object.fromEntries(db.tables.travel_watches.map((x) => [x.id, x]));
  // Flug: 189 € < 200 € → gemeldet
  assert.equal(w.wA1.last_price, 189);
  assert.equal(w.wA1.best_price, 189);
  assert.equal(w.wA1.last_notified_price, 189);
  assert.equal(w.wA1.last_error, null);
  assert.equal(w.wA1.next_check_at, '2026-12-17T22:00:00.000Z');
  assert.equal(w.wA1.last_result.title, 'Eurowings · 1 Stopp');
  assert.match(w.wA1.last_result.link, /^https:\/\/www\.google\.com\/travel\/flights/);
  // Villa: 1.498 € > 1.400 € → nicht gemeldet
  assert.equal(w.wA2.last_price, 1498);
  assert.equal(w.wA2.last_notified_price, null);
  // nicht dran / pausiert → unverändert
  assert.equal(w.wA3.last_checked_at, undefined);
  assert.equal(w.wB2.last_checked_at, undefined);
  // abgelaufen → pausiert
  assert.equal(w.wB1.active, false);
  assert.match(w.wB1.last_error, /vorbei/);

  assert.equal(fetchImpl.calls.length, 2);
  assert.equal(db.tables.price_points.length, 2);
  assert.deepEqual(db.tables.api_usage, [{ month: '2026-12', searches: 2 }]);

  // Push nur an Haushalt A; abgelaufenes Abo wird gelöscht
  assert.deepEqual(send.sent.map((s) => s.endpoint).sort(), ['https://push.example/gone', 'https://push.example/ok']);
  assert.equal(send.sent[0].payload.title.replace(/\u00a0/g, ' '), '✈️ FRA → PMI: 95 € pro Person');
  assert.equal(send.sent[0].payload.url, './#/reisen?watch=wA1');
  assert.deepEqual(db.tables.push_subscriptions.map((s) => s.endpoint).sort(), ['https://push.example/ok', 'https://push.example/other']);
  assert.ok(logs.some((l) => /Fertig: 2 geprüft, 1 Treffer gemeldet \(1 Push\)/.test(l)), logs.join('\n'));
  // Vergleich der Quellen wird mitgespeichert
  assert.deepEqual(w.wA1.last_result.sources.map((x) => [x.source, x.price]), [['google_flights', 189]]);
  assert.equal(w.wA1.last_result.source, 'google_flights');

  // Zweiter Lauf 13 h später: gleicher Preis → keine zweite Nachricht
  const send2 = fakeSend();
  await main({ env: ENV, db, fetchImpl: serp(), send: send2, now: () => new Date(T0.getTime() + 13 * 3600e3), log: () => {} });
  assert.equal(send2.sent.length, 0);
  assert.equal(db.tables.api_usage[0].searches, 3); // nur der Flug war wieder dran
});

test('Monatsbudget: Rest wird auf den nächsten Monat verschoben', async () => {
  const db = fakeDb(world());
  const code = await main({ env: { ...ENV, MONTHLY_SEARCH_LIMIT: '1' }, db, fetchImpl: serp(), send: fakeSend(), now: () => T0, log: () => {} });
  assert.equal(code, 0);
  const w = Object.fromEntries(db.tables.travel_watches.map((x) => [x.id, x]));
  assert.equal(w.wA1.last_price, 189);
  assert.equal(w.wA2.last_price, undefined);
  assert.equal(w.wA2.next_check_at, '2027-01-01T00:30:00.000Z');
  assert.match(w.wA2.last_error, /aufgebraucht/);
});

test('Falscher SerpApi-Schlüssel: Fehler am Wächter, Lauf endet mit Fehlercode (GitHub schickt dann eine Mail)', async () => {
  const db = fakeDb(world());
  const fetchImpl = fakeFetch(() => ({ status: 401, body: { error: 'Invalid API key.' } }));
  const code = await main({ env: ENV, db, fetchImpl, send: fakeSend(), now: () => T0, log: () => {} });
  assert.equal(code, 1);
  const w1 = db.tables.travel_watches.find((x) => x.id === 'wA1');
  assert.match(w1.last_error, /ungültig/);
  assert.equal(fetchImpl.calls.length, 1); // danach abgebrochen
  assert.equal(db.tables.api_usage.length, 0);
});

test('Vorübergehender Fehler: in 3 Stunden nochmal', async () => {
  const db = fakeDb(world());
  const fetchImpl = async () => { throw new TypeError('fetch failed'); };
  const code = await main({ env: ENV, db, fetchImpl, send: fakeSend(), now: () => T0, log: () => {} });
  assert.equal(code, 0);
  const w1 = db.tables.travel_watches.find((x) => x.id === 'wA1');
  assert.equal(w1.next_check_at, '2026-12-17T13:00:00.000Z');
  assert.match(w1.last_error, /nicht erreichbar/);
});

test('Probelauf (DRY_RUN): sucht, schreibt aber nichts', async () => {
  const db = fakeDb(world());
  const send = fakeSend();
  await main({ env: { ...ENV, DRY_RUN: '1' }, db, fetchImpl: serp(), send, now: () => T0, log: () => {} });
  assert.equal(db.calls.filter((c) => c.op === 'update' || c.op === 'insert').length, 0);
  assert.equal(send.sent.length, 0);
});

test('Test-Benachrichtigung an alle Geräte', async () => {
  const db = fakeDb(world());
  const send = fakeSend();
  const code = await main({ env: { ...ENV, SERPAPI_KEY: '', TEST_PUSH: 'true' }, db, send, now: () => T0, log: () => {} });
  assert.equal(code, 0);
  assert.equal(send.sent.length, 3);
  assert.equal(send.sent[0].payload.title, '🔔 Test vom Preiswächter');
  assert.equal(db.tables.push_subscriptions.length, 2);
});


// ---------- Mehrere Quellen ----------
function multiWorld() {
  return {
    travel_watches: [
      { id: 'f1', household_id: 'hA', kind: 'flight', title: 'FRA → PMI', threshold: 200, currency: 'EUR', check_every_hours: 12, active: true, next_check_at: past,
        params: { from: 'FRA', to: 'PMI', outbound: '2027-07-01', return: '2027-07-08', adults: 2, stops: 1, sources: ['google_flights', 'skyscanner'] } },
      { id: 'v1', household_id: 'hA', kind: 'villa', title: 'Villa Mallorca', threshold: 1450, currency: 'EUR', check_every_hours: 24, active: true, next_check_at: '2026-12-17T08:00:00.000Z',
        params: { destination: 'Mallorca', checkin: '2027-06-01', checkout: '2027-06-08', adults: 2, min_rating: 8, bedrooms: 2, sources: ['google_hotels', 'airbnb'] } },
    ],
    price_points: [], api_usage: [], provider_cache: [],
    push_subscriptions: [{ endpoint: 'https://push.example/ok', household_id: 'hA', p256dh: 'p', auth: 'a', device: 'iPhone' }],
  };
}

test('Mehrere Quellen: günstigste gewinnt, Nachricht nennt die Quelle, Skyscanner-IDs werden gemerkt', async () => {
  const db = fakeDb(multiWorld());
  const fetchImpl = serp();
  const send = fakeSend();
  const code = await main({ env: ENV, db, fetchImpl, send, now: () => T0, log: () => {} });
  assert.equal(code, 0);
  const w = Object.fromEntries(db.tables.travel_watches.map((x) => [x.id, x]));

  // Flug (nur direkt): Google 214 € vs. Skyscanner 176,40 € → Skyscanner
  assert.equal(w.f1.last_price, 176.4);
  assert.equal(w.f1.last_result.source, 'skyscanner');
  assert.deepEqual(w.f1.last_result.sources.map((x) => [x.source, x.price]), [['google_flights', 214], ['skyscanner', 176.4]]);
  assert.equal(w.f1.last_result.link, 'https://www.skyscanner.de/transport_deeplink/condor');

  // Villa: Google 1.498 € (günstigstes Portal dort: Booking.com), Airbnb 1.420 € → Airbnb, unter 1.450 € → Nachricht
  assert.equal(w.v1.last_price, 1420);
  assert.equal(w.v1.last_result.source, 'airbnb');
  assert.deepEqual(w.v1.last_result.sources.map((x) => [x.source, x.price, x.via]), [['google_hotels', 1498, 'Booking.com'], ['airbnb', 1420, null]]);

  // 2 Ortskennungen + 2 Flugsuchen + 2 Unterkunftssuchen = 6 Suchen
  assert.equal(db.tables.api_usage[0].searches, 6);
  assert.deepEqual(db.tables.provider_cache.map((c) => c.key).sort(), ['skyscanner:place:FRA', 'skyscanner:place:PMI']);
  assert.equal(send.sent.length, 2);
  const bodies = send.sent.map((s) => s.payload.body.replace(/\u00a0/g, ' '));
  assert.ok(bodies.some((b) => b === 'Unter eurer Schwelle von 100 €. Bei Skyscanner: Condor · direkt'), bodies.join('\n'));
  assert.ok(bodies.some((b) => b === 'Unter eurer Schwelle von 1.450 €. Bei Airbnb: Sonnige Villa mit Pool'), bodies.join('\n'));

  // Nächster Lauf: Ortskennungen kommen aus dem Speicher → keine Autocomplete-Suche mehr
  const fetch2 = serp();
  await main({ env: ENV, db, fetchImpl: fetch2, send: fakeSend(), now: () => new Date(T0.getTime() + 13 * 3600e3), log: () => {} });
  assert.deepEqual(fetch2.calls.map((c) => c.engine), ['google_flights', 'skyscanner_flights']);
});

test('Mehrere Quellen: fällt eine aus, zählen die anderen', async () => {
  const db = fakeDb(multiWorld());
  const fetchImpl = serp({ airbnb: () => ({ status: 503, body: { error: 'Airbnb is temporarily unavailable.' } }) });
  await main({ env: ENV, db, fetchImpl, send: fakeSend(), now: () => T0, log: () => {} });
  const v1 = db.tables.travel_watches.find((x) => x.id === 'v1');
  assert.equal(v1.last_price, 1498); // Google
  assert.equal(v1.last_result.via, 'Booking.com');
  assert.equal(v1.last_error, null);
  const airbnb = v1.last_result.sources.find((x) => x.source === 'airbnb');
  assert.equal(airbnb.price, null);
  assert.match(airbnb.error, /temporarily unavailable/);
});

test('Mehrere Quellen: alle fallen aus → Fehler am Wächter, bald erneut', async () => {
  const db = fakeDb(multiWorld());
  const down = () => ({ status: 503, body: { error: 'Service unavailable' } });
  const fetchImpl = serp({ google_hotels: down, airbnb: down });
  await main({ env: ENV, db, fetchImpl, send: fakeSend(), now: () => T0, log: () => {} });
  const v1 = db.tables.travel_watches.find((x) => x.id === 'v1');
  assert.match(v1.last_error, /Google Hotels: .*Airbnb: /);
  assert.equal(v1.next_check_at, '2026-12-17T13:00:00.000Z');
  assert.equal(v1.last_price, undefined);
});

test('Mehrere Quellen: Budget reicht nur teilweise', async () => {
  const db = fakeDb(multiWorld());
  // 3 Suchen: 2 Ortskennungen + Google Flights → Skyscanner-Suche passt nicht mehr
  await main({ env: { ...ENV, MONTHLY_SEARCH_LIMIT: '3' }, db, fetchImpl: serp(), send: fakeSend(), now: () => T0, log: () => {} });
  const w = Object.fromEntries(db.tables.travel_watches.map((x) => [x.id, x]));
  assert.equal(w.f1.last_price, 214); // nur Google
  assert.deepEqual(w.f1.last_result.sources.map((x) => x.source), ['google_flights']);
  assert.equal(w.v1.next_check_at, '2027-01-01T00:30:00.000Z');
  assert.match(w.v1.last_error, /aufgebraucht/);
  assert.equal(db.tables.api_usage[0].searches, 3);
});


test('Nachricht nennt das Portal, über das Google den Preis gefunden hat', async () => {
  const db = fakeDb({
    travel_watches: [{ id: 'g1', household_id: 'hA', kind: 'villa', title: 'Villa', threshold: 1500, currency: 'EUR', check_every_hours: 24, active: true, next_check_at: past,
      params: { destination: 'Mallorca', checkin: '2027-06-01', checkout: '2027-06-08', adults: 2, min_rating: 8, sources: ['google_hotels'] } }],
    price_points: [], api_usage: [],
    push_subscriptions: [{ endpoint: 'https://push.example/ok', household_id: 'hA', p256dh: 'p', auth: 'a', device: 'iPhone' }],
  });
  const send = fakeSend();
  await main({ env: ENV, db, fetchImpl: serp(), send, now: () => T0, log: () => {} });
  assert.equal(send.sent[0].payload.body.replace(/\u00a0/g, ' '), 'Unter eurer Schwelle von 1.500 €. Bei Google Hotels über Booking.com: Finca mit Pool bei Santanyí');
});
