import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLearnPush, runLearn } from '../src/learn.mjs';

test('Lern-Push: Thema der Woche, nur wenn eingeschaltet', () => {
  const s = { learn: { start: '2026-12-21' }, push: { learn: true } };
  const p = buildLearnPush(s, [], '2026-12-21');
  assert.match(p.title, /Large Language Models/);
  assert.equal(p.url, './#/lernen?lektion=w01');
  assert.equal(buildLearnPush({ ...s, push: { learn: false } }, [], '2026-12-21'), null);
  assert.equal(buildLearnPush({ push: { learn: true } }, [], '2026-12-21'), null, 'ohne Start keine Erinnerung');
  const p3 = buildLearnPush(s, ['w01'], '2027-01-04');
  assert.match(p3.title, /Data-Science-Prozess/);
  assert.match(p3.body, /plus 1 zum Nachholen/);
  assert.equal(buildLearnPush(s, ['w01'], '2026-12-23'), null, 'diese Woche schon erledigt');
});

test('Lern-Push: einmal pro Woche und Person', async () => {
  const tables = {
    user_settings: [{ user_id: 'u1', settings: { learn: { start: '2026-12-21' }, push: { learn: true } } }, { user_id: 'u2', settings: { push: { muell: true } } }],
    learn_progress: [{ user_id: 'u1', lesson: 'w01', status: 'started' }],
    provider_cache: [],
  };
  const q = (t) => {
    let rowsOut = [...tables[t]];
    const api = {
      select() { return api; },
      eq(col, v) { rowsOut = rowsOut.filter((r) => r[col] === v); return api; },
      upsert(row) { tables[t].push(row); rowsOut = [row]; return api; },
      then(res) { return Promise.resolve({ data: rowsOut, error: null }).then(res); },
    };
    return api;
  };
  const db = { from: q };
  const sent = [];
  const helpers = { db, send: {}, now: () => new Date('2026-12-21T08:00:00Z'), log: () => {}, cfg: {}, rows: (r) => r.data, notifyUser: async (_db, _s, uid, payload) => { sent.push([uid, payload.title]); return 1; } };
  assert.equal(await runLearn(helpers), 1);
  assert.equal(await runLearn(helpers), 0, 'zweiter Lauf am selben Montag schickt nichts');
  assert.deepEqual(sent.map((x) => x[0]), ['u1']);
});
