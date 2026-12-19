import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGoogleParams, parseGoogleFlights, parseGoogleStays, cheapestProvider } from '../src/sources/google.mjs';
import { callSerpApi } from '../src/serpapi.mjs';
import { fixture, fakeFetch } from './helpers.mjs';

const plain = (s) => String(s).replace(/\u00a0/g, ' ');
const flight = (params = {}) => ({ kind: 'flight', currency: 'EUR', params: { from: 'FRA,HHN', to: 'PMI', outbound: '2027-07-01', return: '2027-07-08', adults: 2, children: 0, stops: 0, ...params } });
const stay = (kind, params = {}) => ({ kind, currency: 'EUR', params: { destination: 'Mallorca', checkin: '2027-06-01', checkout: '2027-06-08', adults: 2, children: 0, min_rating: 8, bedrooms: 2, ...params } });

test('Google-Flug-Parameter: Hin- und Rückflug, mehrere Abflughäfen, nach Preis sortiert', () => {
  const q = buildGoogleParams(flight({ stops: 1 }));
  assert.equal(q.engine, 'google_flights');
  assert.equal(q.departure_id, 'FRA,HHN');
  assert.equal(q.arrival_id, 'PMI');
  assert.equal(q.type, 1);
  assert.equal(q.return_date, '2027-07-08');
  assert.equal(q.stops, 1);
  assert.equal(q.sort_by, 2);
  assert.equal(q.currency, 'EUR');
  assert.equal(q.api_key, undefined); // kommt erst in callSerpApi dazu
});

test('Google-Flug-Parameter: nur Hinflug', () => {
  const q = buildGoogleParams(flight({ return: null }));
  assert.equal(q.type, 2);
  assert.equal(q.return_date, undefined);
  assert.equal(q.stops, undefined);
});

test('Google-Unterkunft-Parameter', () => {
  const hotel = buildGoogleParams(stay('hotel', { children: 2 }));
  assert.equal(hotel.engine, 'google_hotels');
  assert.equal(hotel.gl, 'de');
  assert.equal(hotel.geo_search, true);
  assert.equal(hotel.rating, 8);
  assert.equal(hotel.vacation_rentals, undefined);
  assert.equal(hotel.children_ages, '8,8');
  for (const kind of ['rental', 'villa']) {
    const q = buildGoogleParams(stay(kind, { min_rating: 0 }));
    assert.equal(q.vacation_rentals, true);
    assert.equal(q.bedrooms, 2);
    assert.equal(q.rating, undefined);
  }
});

test('Google Flights: günstigstes Angebot', () => {
  const r = parseGoogleFlights(fixture('flights-roundtrip.json'), flight());
  assert.equal(r.price, 189);
  assert.equal(r.title, 'Eurowings · 1 Stopp');
  assert.match(r.detail, /FRA 13:05 → PMI 17:45 · 4 Std\. 40 Min\. · Preis inkl\. Rückflug/);
  assert.match(r.link, /^https:\/\/www\.google\.com\/travel\/flights/);
});

test('Google Flights: "nur direkt" filtert auch in der Antwort', () => {
  const r = parseGoogleFlights(fixture('flights-roundtrip.json'), flight({ stops: 1 }));
  assert.equal(r.price, 214);
  assert.equal(r.title, 'Condor · direkt');
});

test('Google Flights: ohne Angebote', () => {
  assert.equal(parseGoogleFlights({ price_insights: { lowest_price: 150 } }, flight()).price, 150);
  assert.equal(parseGoogleFlights({}, flight()).price, null);
});

test('Google Hotels: Werbung ignoriert, Bewertung gefiltert, Gesamtpreis', () => {
  const r = parseGoogleStays(fixture('hotels.json'), stay('hotel', { checkin: '2027-03-10', checkout: '2027-03-14', min_rating: 8 }));
  assert.equal(r.price, 420);
  assert.equal(r.title, 'Nur Nachtpreis');
  assert.match(r.link, /^https:\/\/www\.google\.com\/travel\/search/);
  assert.match(plain(r.detail), /★ 4,1 · 105 € pro Nacht/);
  const all = parseGoogleStays(fixture('hotels.json'), stay('hotel', { checkin: '2027-03-10', checkout: '2027-03-14', min_rating: 0 }));
  assert.equal(all.price, 220);
});

test('Google Ferienwohnungen & Villen – mit günstigstem Portal', () => {
  const rental = parseGoogleStays(fixture('rentals.json'), stay('rental'));
  assert.equal(rental.price, 840);
  assert.equal(rental.via, 'direkt beim Anbieter');
  const villa = parseGoogleStays(fixture('rentals.json'), stay('villa'));
  assert.equal(villa.price, 1498);
  assert.equal(villa.title, 'Finca mit Pool bei Santanyí');
  assert.equal(villa.via, 'Booking.com'); // 214 € pro Nacht bei Booking.com < 221 € bei Vrbo
});

test('Günstigstes Portal: ohne Angaben → null', () => {
  assert.equal(cheapestProvider({ name: 'X' }), null);
  assert.equal(cheapestProvider({ name: 'X', prices: [{ source: '' }] }), null);
  assert.equal(cheapestProvider({ name: 'Hotel Sol', prices: [{ source: 'Expedia' }] }), 'Expedia');
  assert.equal(cheapestProvider({ name: 'Sol Benoa Bali', prices: [{ source: 'Sol Benoa Bali - All Inclusive', rate_per_night: { extracted_lowest: 1 } }] }), 'direkt beim Anbieter');
});

test('callSerpApi: Schlüssel wird angehängt, leere Werte weggelassen', async () => {
  const fetchImpl = fakeFetch(() => ({ body: { ok: true } }));
  const r = await callSerpApi({ engine: 'x', a: 1, b: undefined, c: '' }, { apiKey: 'KEY', fetchImpl });
  assert.equal(r.empty, false);
  assert.deepEqual(fetchImpl.calls[0], { engine: 'x', a: '1', api_key: 'KEY' });
});

test('callSerpApi: Fehlerarten', async () => {
  const empty = await callSerpApi({}, { apiKey: 'K', fetchImpl: fakeFetch(() => ({ body: { error: "Airbnb hasn't returned any results for this query." } })) });
  assert.equal(empty.empty, true);
  await assert.rejects(callSerpApi({}, { apiKey: 'K', fetchImpl: fakeFetch(() => ({ status: 401, body: { error: 'Invalid API key.' } })) }), (e) => e.fatal);
  await assert.rejects(callSerpApi({}, { apiKey: 'K', fetchImpl: fakeFetch(() => ({ status: 429, body: { error: 'Your account has run out of searches.' } })) }), (e) => e.quota);
  await assert.rejects(callSerpApi({}, { apiKey: 'K', fetchImpl: async () => { throw new TypeError('fetch failed'); } }), (e) => e.retry && !e.fatal);
  await assert.rejects(callSerpApi({}, { apiKey: 'K', fetchImpl: async () => ({ ok: false, status: 502, json: async () => { throw new SyntaxError('x'); } }) }), (e) => e.retry);
  await assert.rejects(callSerpApi({}, { apiKey: 'K', fetchImpl: fakeFetch(() => ({ status: 400, body: { error: 'Unsupported value for `gl`.' } })) }), (e) => !e.retry && !e.fatal && /Unsupported/.test(e.message));
});
