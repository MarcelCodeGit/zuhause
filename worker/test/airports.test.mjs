// Tests für Version 1.3.1: mehrere Heimatflughäfen (MUC, STR, FMM, FDH)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGoogleParams } from '../src/sources/google.mjs';
import { buildExploreParams } from '../src/sources/explore.mjs';
import { pickRoute, skyscanner } from '../src/sources/skyscanner.mjs';
import { readConfig } from '../src/evaluate.mjs';
import { fixture, ENV } from './helpers.mjs';

const HOME = 'MUC,STR,FMM,FDH';
const watch = (params = {}, extra = {}) => ({
  kind: 'flight', currency: 'EUR', check_every_hours: 24, ...extra,
  params: { from: HOME, to: 'PMI', outbound: '2027-07-01', return: '2027-07-08', adults: 2, ...params },
});
const DAY = 24 * 3600e3;

test('Google Flights und „Überall hin“ fragen alle Heimatflughäfen in einer Suche ab', () => {
  assert.equal(buildGoogleParams(watch()).departure_id, HOME);
  const ex = buildExploreParams({ kind: 'explore', currency: 'EUR', params: { from: 'MUC, STR, FMM, FDH', duration: 'week', adults: 2 } });
  assert.equal(ex.departure_id, HOME);
});

test('Skyscanner wechselt bei jeder Prüfung reihum durch die Flughäfen', () => {
  const t0 = Date.UTC(2027, 0, 4, 6); // beliebiger Zeitpunkt
  const seen = [0, 1, 2, 3, 4].map((i) => pickRoute(watch(), t0 + i * DAY));
  assert.deepEqual(new Set(seen.slice(0, 4).map(([f]) => f)), new Set(['MUC', 'STR', 'FMM', 'FDH']), 'in 4 Tagen jeder Flughafen einmal');
  assert.deepEqual(seen[4], seen[0], 'dann geht es von vorne los');
  assert.ok(seen.every(([, to]) => to === 'PMI'));
  // alle 6 Stunden geprüft → wechselt alle 6 Stunden
  const six = watch({}, { check_every_hours: 6 });
  assert.notDeepEqual(pickRoute(six, t0), pickRoute(six, t0 + 6 * 3600e3));
  // ein Flughafen → immer derselbe, gleiche Codes doppelt zählen nicht
  assert.deepEqual(pickRoute(watch({ from: 'FRA' }), t0), ['FRA', 'PMI']);
  assert.deepEqual(pickRoute(watch({ from: 'MUC,MUC', to: 'PMI,IBZ' }), t0 + DAY).length, 2);
  // Start = Ziel wird übersprungen
  assert.ok([0, 1, 2, 3].every((i) => { const [f, t] = pickRoute(watch({ from: 'MUC,PMI', to: 'PMI' }), t0 + i * DAY); return f !== t; }));
});

test('Skyscanner-Suche nutzt den Flughafen der jeweiligen Prüfung', async () => {
  const calls = [];
  const store = new Map([['skyscanner:place:MUC', { id: '111' }], ['skyscanner:place:STR', { id: '222' }], ['skyscanner:place:FMM', { id: '333' }], ['skyscanner:place:FDH', { id: '444' }], ['skyscanner:place:PMI', { id: '999' }]]);
  const t0 = Date.UTC(2027, 0, 4, 6);
  const ids = [];
  for (let i = 0; i < 4; i++) {
    const ctx = {
      now: () => t0 + i * DAY,
      cache: { get: async (k) => store.get(k) ?? null, set: async (k, v) => { store.set(k, v); } },
      async call(params) { calls.push(params); return { json: fixture('skyscanner-flights.json'), empty: false }; },
    };
    const r = await skyscanner(watch(), ctx);
    assert.ok(r.price > 0);
    ids.push(calls.at(-1).departure_id);
  }
  assert.deepEqual(new Set(ids), new Set(['111', '222', '333', '444']));
  assert.ok(calls.every((c) => c.engine === 'skyscanner_flights' && c.arrival_id === '999'), 'keine Extra-Suchen, Orts-IDs aus dem Speicher');
});

test('Schlüssel mit eingeschmuggeltem Zeilenumbruch werden repariert', () => {
  const cfg = readConfig({ ...ENV, SUPABASE_SECRET_KEY: 'sb_secret_abc\ndef ', SERPAPI_KEY: ' key 123\r\n', VAPID_PRIVATE_KEY: 'priv\nate' });
  assert.equal(cfg.secretKey, 'sb_secret_abcdef');
  assert.equal(cfg.serpApiKey, 'key123');
  assert.equal(cfg.vapidPrivateKey, 'private');
});
