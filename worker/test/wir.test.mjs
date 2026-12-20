import { test } from 'node:test';
import assert from 'node:assert/strict';
import { main } from '../src/run.mjs';
import { buildReminder, parseEvents, isReminderTime, isDatesTime, tomorrowBerlin } from '../src/wir.mjs';
import { fakeDb, fakeFetch, ENV } from './helpers.mjs';

const EVENING = new Date('2026-12-20T18:17:00Z'); // So 19:17 Berlin
const MONDAY = new Date('2026-12-21T09:17:00Z'); // Mo 10:17 Berlin

test('Zeitfenster und morgen (Berlin)', () => {
  assert.equal(isReminderTime(EVENING), true);
  assert.equal(isReminderTime(new Date('2026-12-20T09:17:00Z')), false);
  assert.equal(isReminderTime(new Date('2027-07-01T18:17:00Z')), true); // Sommer 20:17
  assert.equal(isDatesTime(MONDAY), true);
  assert.equal(isDatesTime(EVENING), false);
  assert.equal(tomorrowBerlin(new Date('2026-12-31T22:30:00Z')), '2027-01-01');
});

test('Erinnerungstext nur für eingeschaltete Müllarten', () => {
  const ev = [{ kind: 'muell', waste: 'gelb' }, { kind: 'muell', waste: 'rest' }, { kind: 'termin', title: 'Zahnarzt', time: '08:30' }];
  assert.equal(buildReminder(ev, { muell: { rest: true } }).title, '🗑️ Morgen: Restmüll');
  assert.equal(buildReminder(ev, { muell: { rest: true, gelb: true } }).title, '🗑️ Morgen: Gelber Sack und Restmüll');
  assert.equal(buildReminder(ev, { muell: { glas: true } }), null);
  const t = buildReminder(ev, { muell: { gelb: true }, termine: true });
  assert.match(t.body, /Zahnarzt \(08:30\)/);
  assert.equal(buildReminder([{ kind: 'termin', title: 'Zahnarzt', time: '08:30' }], { termine: true }).title, '📅 Morgen: Zahnarzt');
});

test('Veranstaltungen auswerten', () => {
  const r = parseEvents({ events_results: [
    { title: 'Jazz im Roxy', date: { when: 'Fr., 25. Dez., 20:00' }, address: ['Roxy', 'Ulm'], link: 'https://roxy.ulm.de/x', thumbnail: 'http://unsafe/x.jpg', venue: { name: 'Roxy' } },
    { title: '' },
  ] });
  assert.equal(r.length, 1);
  assert.deepEqual(r[0], { title: 'Jazz im Roxy', when_text: 'Fr., 25. Dez., 20:00', venue: 'Roxy', address: 'Roxy, Ulm', link: 'https://roxy.ulm.de/x', thumbnail: null });
});

function world() {
  return {
    travel_watches: [], api_usage: [], provider_cache: [],
    households: [{ id: 'h1', settings: { dates: { home: 'ulm' } } }, { id: 'h2', settings: {} }],
    calendar_events: [
      { household_id: 'h1', kind: 'muell', waste: 'gelb', title: '', time: null, day: '2026-12-21' },
      { household_id: 'h1', kind: 'muell', waste: 'rest', title: '', time: null, day: '2026-12-21' },
      { household_id: 'h2', kind: 'muell', waste: 'rest', title: '', time: null, day: '2026-12-21' },
      { household_id: 'h1', kind: 'muell', waste: 'bio', title: '', time: null, day: '2026-12-22' },
    ],
    user_settings: [
      { user_id: 'u1', household_id: 'h1', settings: { push: { muell: { gelb: true }, dates: true } } },
      { user_id: 'u2', household_id: 'h1', settings: { push: { muell: { rest: false } } } },
      { user_id: 'u3', household_id: 'h2', settings: { push: { muell: { rest: true } } } },
    ],
    push_subscriptions: [
      { endpoint: 'https://push/u1', user_id: 'u1', household_id: 'h1', p256dh: 'p', auth: 'a', device: 'Handy 1' },
      { endpoint: 'https://push/u2', user_id: 'u2', household_id: 'h1', p256dh: 'p', auth: 'a', device: 'Handy 2' },
      { endpoint: 'https://push/u3', user_id: 'u3', household_id: 'h2', p256dh: 'p', auth: 'a', device: 'Handy 3' },
    ],
    date_events: [{ household_id: 'h1', week: '2026-W51', title: 'alt' }],
  };
}
function fakeSend() {
  const sent = [];
  const send = async (sub, payload) => { sent.push({ endpoint: sub.endpoint, payload }); return { ok: true }; };
  send.sent = sent;
  return send;
}

test('Vorabend: jede Person bekommt nur ihre Müllarten, nur einmal', async () => {
  const db = fakeDb(world());
  const send = fakeSend();
  await main({ env: ENV, db, fetchImpl: fakeFetch(() => ({ body: {} })), send, now: () => EVENING, log: () => {} });
  assert.deepEqual(send.sent.map((s) => [s.endpoint, s.payload.title]), [
    ['https://push/u1', '🗑️ Morgen: Gelber Sack'],
    ['https://push/u3', '🗑️ Morgen: Restmüll'],
  ]);
  await main({ env: ENV, db, fetchImpl: fakeFetch(() => ({ body: {} })), send, now: () => new Date(EVENING.getTime() + 3600e3), log: () => {} });
  assert.equal(send.sent.length, 2, 'nicht doppelt');
});

test('Montag: Veranstaltungen holen (Budget), Push an Interessierte', async () => {
  const db = fakeDb(world());
  const send = fakeSend();
  const fetchImpl = fakeFetch((q) => ({ body: q.engine === 'google_events'
    ? { events_results: [{ title: `Konzert ${q.q}`, date: { when: 'Sa., 20:00' }, link: 'https://x.de' }] } : {} }));
  await main({ env: ENV, db, fetchImpl, send, now: () => MONDAY, log: () => {} });
  const evCalls = fetchImpl.calls.filter((c) => c.engine === 'google_events');
  assert.deepEqual(evCalls.map((c) => c.q), ['Veranstaltungen Ulm', 'Veranstaltungen Memmingen']);
  assert.equal(evCalls[0].htichips, 'date:week');
  const ev = db.tables.date_events;
  assert.deepEqual(ev.map((e) => [e.household_id, e.title, e.week]), [['h1', 'Konzert Veranstaltungen Ulm', '2026-W52'], ['h2', 'Konzert Veranstaltungen Memmingen', '2026-W52']]);
  assert.deepEqual(send.sent.map((s) => s.endpoint), ['https://push/u1']);
  assert.match(send.sent[0].payload.body, /1 Veranstaltungen rund um Ulm/);
  assert.equal(db.tables.api_usage[0].searches, 2);
  await main({ env: ENV, db, fetchImpl, send, now: () => new Date(MONDAY.getTime() + 3 * 3600e3), log: () => {} });
  assert.equal(fetchImpl.calls.filter((c) => c.engine === 'google_events').length, 2, 'nur einmal pro Woche');
});
