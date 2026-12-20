import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSkyscannerParams, parseSkyscanner, resolvePlace, skyscanner } from '../src/sources/skyscanner.mjs';
import { buildAirbnbParams, parseAirbnb } from '../src/sources/airbnb.mjs';
import { sourcesFor } from '../src/sources/index.mjs';
import { fixture } from './helpers.mjs';

const plain = (s) => String(s).replace(/\u00a0/g, ' ');
const flight = (params = {}) => ({ kind: 'flight', currency: 'EUR', params: { from: 'FRA, HHN', to: 'PMI', outbound: '2027-07-01', return: '2027-07-08', adults: 2, children: 0, stops: 0, ...params } });
const stay = (kind, params = {}) => ({ kind, currency: 'EUR', params: { destination: 'Mallorca', checkin: '2027-06-01', checkout: '2027-06-08', adults: 2, children: 0, min_rating: 8, bedrooms: 2, ...params } });

function fakeCtx(responses) {
  const calls = [];
  const store = new Map();
  return {
    calls,
    store,
    cache: { get: async (k) => store.get(k) ?? null, set: async (k, v) => { store.set(k, v); } },
    async call(params) {
      calls.push(params);
      const json = responses[params.engine];
      if (!json) throw new Error(`kein Fixture für ${params.engine}`);
      return { json: structuredClone(json), empty: false };
    },
  };
}

// ---------- Auswahl der Quellen ----------
test('Quellen: Auswahl je Art, ungültige werden ignoriert, alte Wächter nutzen Google', () => {
  assert.deepEqual(sourcesFor({ kind: 'flight', params: {} }), ['google_flights']);
  assert.deepEqual(sourcesFor({ kind: 'villa', params: {} }), ['google_hotels']);
  assert.deepEqual(sourcesFor({ kind: 'flight', params: { sources: ['skyscanner', 'airbnb', 'skyscanner'] } }), ['skyscanner']);
  assert.deepEqual(sourcesFor({ kind: 'rental', params: { sources: ['google_hotels', 'booking', 'airbnb'] } }), ['google_hotels', 'airbnb']); // Booking läuft über Google
  assert.deepEqual(sourcesFor({ kind: 'villa', params: { sources: ['booking'] } }), ['google_hotels']);
  assert.deepEqual(sourcesFor({ kind: 'hotel', params: { sources: ['skyscanner'] } }), ['google_hotels']);
});

// ---------- Skyscanner ----------
test('Skyscanner: Ortskennung wird einmal gesucht und dann gemerkt', async () => {
  const ctx = fakeCtx({ skyscanner_autocomplete: fixture('skyscanner-autocomplete.json') });
  assert.equal(await resolvePlace('FRA', ctx), '95565070'); // Flughafen, nicht die Stadt
  assert.equal(await resolvePlace('FRA', ctx), '95565070');
  assert.equal(ctx.calls.length, 1);
  assert.equal(ctx.calls[0].q, 'FRA');
  assert.deepEqual(ctx.store.get('skyscanner:place:FRA'), { id: '95565070', name: 'Frankfurt am Main' });
  await assert.rejects(resolvePlace('XYZ', ctx), /kennt den Flughafen XYZ nicht/);
});

test('Skyscanner: Parameter', () => {
  const q = buildSkyscannerParams(flight({ children: 1 }), '1', '2');
  assert.deepEqual(q, {
    engine: 'skyscanner_flights', departure_id: '1', arrival_id: '2', outbound_date: '2027-07-01', adults: 2,
    sort_by: 'cheapest', gl: 'de', hl: 'de-DE', currency: 'EUR', return_date: '2027-07-08', children_ages: '8',
  });
  assert.equal(buildSkyscannerParams(flight({ return: null }), '1', '2').return_date, undefined);
});

test('Skyscanner: günstigstes Angebot, "nur direkt" wird gefiltert', () => {
  const any = parseSkyscanner(fixture('skyscanner-flights.json'), flight());
  assert.equal(any.price, 159);
  assert.equal(any.title, 'Vueling · 1 Stopp');
  const direct = parseSkyscanner(fixture('skyscanner-flights.json'), flight({ stops: 1 }));
  assert.equal(direct.price, 176.4);
  assert.equal(direct.title, 'Condor · direkt');
  assert.equal(direct.detail, 'FRA 07:00 → PMI 09:10 · 2 Std. 10 Min. · über Condor · Preis inkl. Rückflug');
  assert.equal(direct.link, 'https://www.skyscanner.de/transport_deeplink/condor'); // günstigster Anbieter
  const none = parseSkyscanner({ search_metadata: { skyscanner_flights_url: 'https://www.skyscanner.de/x' }, itineraries: [] }, flight());
  assert.equal(none.price, null);
  assert.equal(none.link, 'https://www.skyscanner.de/x');
});

test('Skyscanner: ganzer Ablauf – erster Flughafen-Code je Richtung', async () => {
  const ctx = fakeCtx({ skyscanner_autocomplete: fixture('skyscanner-autocomplete.json'), skyscanner_flights: fixture('skyscanner-flights.json') });
  ctx.now = () => 0; // erste Kombination der Reihum-Auswahl
  const r = await skyscanner(flight({ stops: 1 }), ctx);
  assert.equal(r.price, 176.4);
  assert.deepEqual(ctx.calls.map((c) => c.q || c.engine), ['FRA', 'PMI', 'skyscanner_flights']);
  assert.equal(ctx.calls[2].departure_id, '95565070');
  assert.equal(ctx.calls[2].arrival_id, '95565116');
});

// ---------- Airbnb ----------
test('Airbnb: Parameter je Unterkunftsart', () => {
  const villa = buildAirbnbParams(stay('villa'));
  assert.equal(villa.engine, 'airbnb');
  assert.equal(villa.room_type, 'entire_home');
  assert.equal(villa.property_types, 'house');
  assert.equal(villa.bedrooms, 2);
  assert.equal(villa.currency, 'EUR');
  assert.equal(villa.airbnb_domain, 'airbnb.de');
  const rental = buildAirbnbParams(stay('rental'));
  assert.equal(rental.property_types, undefined);
  const hotel = buildAirbnbParams(stay('hotel'));
  assert.equal(hotel.property_types, 'hotel');
  assert.equal(hotel.room_type, undefined);
});

test('Airbnb: Villa-Filter, ohne Bewertung raus, Nachtpreise hochgerechnet', () => {
  const r = parseAirbnb(fixture('airbnb.json'), stay('villa'));
  // Sonnige Villa 1420 (7 Nächte) < Finca 205 × 7 = 1435; "Home" ist keine Villa; neue Villa ohne Bewertung fällt raus
  assert.equal(r.price, 1420);
  assert.equal(r.title, 'Sonnige Villa mit Pool');
  assert.match(plain(r.detail), /^Villa in Santanyí · ★ 4,91 · 3 Schlafzimmer · 203 € pro Nacht$/);
  assert.equal(r.link, 'https://www.airbnb.com/rooms/111?check_in=2027-06-01&check_out=2027-06-08');
  const rental = parseAirbnb(fixture('airbnb.json'), stay('rental'));
  assert.equal(rental.price, 990);
  const unrated = parseAirbnb(fixture('airbnb.json'), stay('villa', { min_rating: 0 }));
  assert.equal(unrated.price, 1200);
});

test('Airbnb: deutsche Preisangaben ("pro Nacht" / "für 7 Nächte") werden richtig gelesen', () => {
  const json = { organic_results: [
    { title: 'Villa in Pollença', name: 'A', link: 'https://www.airbnb.de/rooms/1', extracted_price: 210, price_qualifier: 'pro Nacht', rating: 4.9 },
    { title: 'Villa in Sóller', name: 'B', link: 'https://www.airbnb.de/rooms/2', extracted_price: 1450, price_qualifier: 'für 7 Nächte', rating: 4.8 },
    { title: 'Villa in Deià', name: 'C', link: 'https://www.airbnb.de/rooms/3', extracted_price: 1480, price_qualifier: 'insgesamt', rating: 4.7 },
  ] };
  const r = parseAirbnb(json, stay('villa'));
  // A: 210 × 7 = 1470 → B (1450) ist am günstigsten
  assert.equal(r.price, 1450);
  assert.equal(r.title, 'B');
});
