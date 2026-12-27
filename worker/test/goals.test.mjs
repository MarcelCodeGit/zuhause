// Bucket List und Preiswächter: Orte erkennen, Treffer aus „Überall hin“, Benachrichtigung ohne Wiederholung
import test from 'node:test';
import assert from 'node:assert/strict';
import { findGoal, themeOf, goalHits, newHits, nearestAirport, kmBetween, HOME } from '../../docs/js/modules/travel/goals.js';
import { AIRPORTS, AIRPORT_POS, REGIONS, toCodes } from '../../docs/js/modules/travel/airports.js';
import { main } from '../src/run.mjs';
import { fakeDb, fakeFetch, fixture } from './helpers.mjs';

test('Orte in freien Zielen erkennen', () => {
  const code = (t) => findGoal(t)?.code ?? null;
  for (const [t, c] of [['Nordlichter in Island sehen', 'KEF'], ['Madeira', 'FNC'], ['Funchal', 'FNC'], ['Norwegens Fjorde mit dem Schiff', 'OSL'], ['Roadtrip durch Kalifornien', 'LAX'], ['Silvester in New York', 'JFK'],
    ['Nach Machu Picchu wandern', 'CUZ'], ['Kirschblüte in Japan', 'HND'], ['Urlaub in Bergen', 'BGO'], ['Tauchen auf den Malediven', 'MLE'], ['Tromsø', 'TOS'], ['Costa Rica entdecken', 'SJO'], ['Sri-Lanka-Rundreise', 'CMB']]) assert.equal(code(t), c, t);
  for (const t of ['Nordlichter sehen', 'Wandern in den Bergen', 'Mit dem Zug quer durch Europa (Interrail)', 'Zusammen einen Tanzkurs machen', 'Wale beobachten', 'Halbmarathon gemeinsam laufen', 'Heißluftballon fahren', 'Zu Fuß über die Alpen (E5 Oberstdorf–Meran)', 'Tauchschein machen', '']) assert.equal(code(t), null, t);
  assert.deepEqual(themeOf('Nordlichter sehen'), ['TOS', 'RVN', 'KEF']);
  assert.deepEqual(themeOf('Tanzkurs'), []);
});

test('Flughafenliste ist vollständig und eindeutig', () => {
  assert.equal(new Set(AIRPORTS.map(([c]) => c)).size, AIRPORTS.length);
  for (const [c] of AIRPORTS) assert.equal(AIRPORT_POS[c]?.length, 2, c);
  for (const [name, c] of REGIONS) assert.ok(AIRPORT_POS[c], name);
  assert.equal(toCodes('Biarritz'), 'BIQ'); assert.equal(toCodes('Goa'), 'GOI'); assert.equal(toCodes('GOA'), 'GOA'); assert.equal(toCodes('Island'), 'KEF');
  assert.equal(nearestAirport({ lat: 32.65, lon: -16.9 }).code, 'FNC');
  assert.ok(kmBetween(HOME, { lat: 32.65, lon: -16.9 }) > 2500);
});

test('Treffer: je Ziel der günstigste, gemeldet nur beim ersten Mal oder ab 15 % weniger', () => {
  const found = [{ name: 'Funchal', country: 'Portugal', code: 'FNC', price: 300 }, { name: 'Reykjavík', country: 'Island', code: 'KEF', price: 240 }, { name: 'Akureyri', country: 'Island', code: 'AEY', price: 220 }];
  const goals = [{ id: 'a', title: 'Madeira' }, { id: 'b', title: 'Nordlichter in Island sehen' }, { id: 'c', title: 'Tanzkurs' }, { id: 'd', title: 'Madeira', status: 'done' }];
  const hits = goalHits(goals, found);
  assert.deepEqual(hits.map((h) => [h.id, h.name, h.price]), [['a', 'Funchal', 300], ['b', 'Akureyri', 220]]);
  const first = newHits(hits, null); assert.ok(first.every((h) => h.tell && h.said === h.price));
  const same = newHits(hits, first); assert.ok(same.every((h) => !h.tell));
  const cheaper = newHits([{ ...hits[0], price: 250 }], same); assert.equal(cheaper[0].tell, true); assert.equal(cheaper[0].said, 250);
});

test('Durchlauf: „Überall hin“ meldet ein Bucket-List-Ziel genau einmal und braucht keine Extra-Suche', async () => {
  const json = fixture('explore.json'); const d = json.destinations.find((x) => x.flight_price > 0 && x.name); const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SECRET_KEY: 'k', SERPAPI_KEY: 's', VAPID_PUBLIC_KEY: 'p', VAPID_PRIVATE_KEY: 'q', APP_URL: 'https://a.example/' };
  const watch = { id: 'w1', household_id: 'h1', kind: 'explore', title: 'Ab MUC', active: true, threshold: 1, currency: 'EUR', check_every_hours: 24, next_check_at: '2026-01-01T00:00:00.000Z', params: { from: 'MUC', adults: 2, duration: 'week', interest: 'popular' }, last_result: null, last_price: null, best_price: null, last_notified_price: null };
  const db = fakeDb({ travel_watches: [watch], api_usage: [], price_points: [], provider_cache: [], push_subscriptions: [{ endpoint: 'e', p256dh: 'a', auth: 'b', device: 'Handy', household_id: 'h1' }], bucket_items: [{ id: 'g1', household_id: 'h1', title: `Endlich nach ${d.name}`, status: 'open' }, { id: 'g2', household_id: 'h1', title: 'Tanzkurs', status: 'open' }] });
  db.rpc = async () => ({ data: 1, error: null });
  const sent = []; const fetchImpl = fakeFetch(() => ({ body: json })); const run = (at) => main({ env, db, fetchImpl, send: async (s, p) => { sent.push(p); return { ok: true }; }, now: () => new Date(at), log: () => {} });
  await run('2026-06-10T09:00:00Z');
  const goal = sent.filter((p) => p.tag === 'bucket-g1'); assert.equal(goal.length, 1); assert.match(goal[0].title, /pro Person/); assert.equal(goal[0].url, './#/wir?tab=bucket'); assert.equal(fetchImpl.calls.length, 1);
  const saved = db.tables ? db.tables.travel_watches[0] : watch; const row = (await db.from('travel_watches').select('*')).data[0] || saved; assert.equal(row.last_result.goals[0].id, 'g1'); assert.ok(row.last_result.goals[0].said > 0); assert.ok(!('all' in row.last_result));
  await db.from('travel_watches').update({ next_check_at: '2026-01-01T00:00:00.000Z' }).eq('id', 'w1');
  await run('2026-06-11T09:00:00Z');
  assert.equal(sent.filter((p) => p.tag === 'bucket-g1').length, 1);
});
