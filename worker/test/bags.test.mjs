// Version 2.6: Koffer, mehrere Termine bei Skyscanner, „Wie genau suchen?“
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBag, bagInfo } from '../src/sources/bags.mjs';
import { topDates, comboPlan } from '../src/sources/calendar.mjs';
import { buildNotification } from '../src/evaluate.mjs';
import { main } from '../src/run.mjs';
import { fixture, fakeDb, fakeFetch, ENV } from './helpers.mjs';

test('Koffertexte von Google', () => {
  const t = (...x) => parseBag({ baggage_prices: { together: x } });
  assert.deepEqual(t('1 free carry-on', '1st checked bag: 99-187'), { state: 'fee', fee: 99, high: 187 });
  assert.deepEqual(t('1st checked bag: €45'), { state: 'fee', fee: 45, high: 45 });
  assert.deepEqual(t('1 free carry-on', '1st checked bag up to 23 kg free'), { state: 'free' });
  assert.deepEqual(t('1 free carry-on', 'No checked bags'), { state: 'none' });
  assert.equal(t('1 free carry-on'), null);
  assert.deepEqual(parseBag({ baggage_prices: { departing: ['1st checked bag: 30'], returning: ['1st checked bag: 35'] } }), { state: 'fee', fee: 65, high: 65 });
  assert.deepEqual(parseBag({ booking_options: [{ together: { baggage_prices: ['1st checked bag: 40'] } }] }), { state: 'fee', fee: 40, high: 40 });
  assert.equal(parseBag({}), null);
});

const leg = (airline, extra = {}) => ({ price: 700, total_duration: 260, flights: [{ airline, departure_airport: { id: 'MUC', time: '2027-05-23 13:45' }, arrival_airport: { id: 'FNC', time: '2027-05-23 17:05' } }], ...extra });
const sky = (price, o = '2027-05-23', r = '2027-06-01') => ({ itineraries: [{ price, legs: [
  { departure_airport: { id: 'MUC', time: `${o} 13:45` }, arrival_airport: { id: 'FNC', time: `${o} 17:05` }, stops: 0, duration: 260, airlines: [{ name: 'TUIfly' }] },
  { departure_airport: { id: 'FNC', time: `${r} 18:05` }, arrival_airport: { id: 'MUC', time: `${r} 23:15` }, stops: 0, duration: 250, airlines: [{ name: 'TUIfly' }] }], booking_options: [] }] });
const places = { suggestions: [{ type: 'airport', code: 'MUC', id: '1' }, { type: 'airport', code: 'FNC', id: '2' }] };

test('Flug per Link: Skyscanner-Preis, Koffer einmal bei Google nachgefragt und gemerkt', async () => {
  let T = new Date('2027-01-04T06:00:00Z');
  const db = fakeDb({ travel_watches: [{ id: 'w', household_id: 'h', kind: 'flight', title: 'München nach Madeira', threshold: 900, currency: 'EUR', check_every_hours: 48, active: true, next_check_at: '2027-01-04T05:00:00.000Z', best_price: null, last_notified_price: null,
    params: { from: 'MUC', to: 'FNC', outbound: '2027-05-23', return: '2027-06-01', adults: 2, stops: 1, checked: 2, sources: ['skyscanner'], link: true } }], price_points: [], api_usage: [], push_subscriptions: [], provider_cache: [] });
  const f = fakeFetch((q) => ({ body: q.engine === 'skyscanner_autocomplete' ? places : q.engine === 'skyscanner_flights' ? sky(793)
    : q.booking_token ? { baggage_prices: { together: ['1st checked bag: 45'] } } : q.departure_token ? { best_flights: [leg('TUI fly', { booking_token: 'B' })] } : { best_flights: [leg('Condor', { departure_token: 'X' }), leg('TUI fly', { departure_token: 'D' })] } }));
  const run = () => main({ env: ENV, db, fetchImpl: f, send: async () => ({ ok: true }), now: () => T, log: () => {} });
  assert.equal(await run(), 0);
  const w = db.tables.travel_watches[0];
  assert.deepEqual(w.last_result.bag, { state: 'fee', fee: 45, high: 45, count: 2 });
  assert.equal(w.last_price, 883);
  assert.deepEqual(w.last_result.trip, { from: 'MUC', to: 'FNC', o: '2027-05-23', r: '2027-06-01', airline: 'TUIfly', stops: 0, out: ['13:45', '17:05'], back: ['18:05', '23:15'] });
  assert.equal(f.calls.find((c) => c.departure_token)?.departure_token, 'D', 'gleiche Airline');
  const n = f.calls.length;
  T = new Date('2027-01-06T07:00:00Z');
  await run();
  assert.equal(f.calls.length, n + 1, 'zweite Prüfung: nur noch 1 Suche');
});

test('Normal: 2 Kalender, 1× Google, 2 Termine bei Skyscanner; der günstigste Termin zählt', async () => {
  const db = fakeDb({ travel_watches: [{ id: 'w', household_id: 'h', kind: 'flight', title: 'Madeira', threshold: 100, currency: 'EUR', check_every_hours: 72, active: true, next_check_at: '2027-01-04T05:00:00.000Z', best_price: null, last_notified_price: null,
    params: { from: 'MUC,STR', to: 'FNC', flex: { start: '2027-05-01', end: '2027-05-31', nights: 7, nights_max: 10 }, adults: 2, precision: 'normal', sources: ['google_flights', 'skyscanner'] } }], price_points: [], api_usage: [], push_subscriptions: [], provider_cache: [] });
  const both = { suggestions: [...places.suggestions, { type: 'airport', code: 'STR', id: '3' }] };
  const f = fakeFetch((q) => ({ body: q.engine === 'google_flights_calendar' ? { prices: [{ outbound_date: '2027-05-10', return_date: '2027-05-17', price: 500 }, { outbound_date: '2027-05-12', return_date: '2027-05-19', price: 520 }] }
    : q.engine === 'google_flights' ? { best_flights: [leg('Condor')] } : q.engine === 'skyscanner_autocomplete' ? both : sky(q.outbound_date === '2027-05-12' ? 480 : 610, q.outbound_date, q.return_date) }));
  assert.equal(await main({ env: ENV, db, fetchImpl: f, send: async () => ({ ok: true }), now: () => new Date('2027-01-04T06:00:00Z'), log: () => {} }), 0);
  const e = f.calls.map((c) => c.engine).filter((x) => x !== 'skyscanner_autocomplete');
  assert.deepEqual(e, ['google_flights_calendar', 'google_flights_calendar', 'google_flights', 'skyscanner_flights', 'skyscanner_flights']);
  const w = db.tables.travel_watches[0];
  assert.equal(w.last_price, 480);
  assert.equal(w.last_result.best_dates.o, '2027-05-12');
  assert.equal(w.last_result.trip.r, '2027-05-19');
});

test('Sparsam: 1 Kalender; Termine werden nicht doppelt genommen', () => {
  assert.equal(comboPlan({ params: { from: 'MUC,STR', to: 'FNC', flex: { nights: 7, nights_max: 10 }, precision: 'save' } }, 0).want, 1);
  assert.equal(comboPlan({ params: { from: 'MUC', to: 'FNC', flex: { nights: 7 }, precision: 'deep' } }, 0).want, 1);
  assert.deepEqual(topDates({ 'MUC-FNC:7': { prices: [{ o: 'a', r: 'b', p: 5 }, { o: 'c', r: 'd', p: 9 }] }, 'STR-FNC:7': { prices: [{ o: 'a', r: 'b', p: 6 }] }, __empty: {} }, 3).map((x) => x.p), [5, 9]);
});

test('Nachricht: pro Person und mit Koffer', () => {
  const n = buildNotification({ id: '1', kind: 'flight', title: 'München nach Madeira', threshold: 800, params: { adults: 2 } }, { price: 793, title: 'TUIfly · direkt', bag: { state: 'free' } });
  assert.match(n.title.replace(/\u00a0/g, ' '), /397 € pro Person/); assert.match(n.body.replace(/\u00a0/g, ' '), /Schwelle von 400 €.*Koffer inklusive/);
});
