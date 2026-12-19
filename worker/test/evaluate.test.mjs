import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide, isExpired, buildNotification, readConfig, berlinToday, monthKey, startOfNextMonth } from '../src/evaluate.mjs';
import { ENV } from './helpers.mjs';

const plain = (s) => s.replace(/\u00a0/g, ' ');

const base = { id: 'w1', kind: 'flight', title: 'FRA → PMI', threshold: '200.00', currency: 'EUR', check_every_hours: 12, best_price: null, last_notified_price: null };
const now = new Date('2026-12-17T10:00:00Z');

test('Preis über der Schwelle → keine Nachricht', () => {
  const d = decide(base, 250, now);
  assert.equal(d.notify, false);
  assert.equal(d.patch.last_price, 250);
  assert.equal(d.patch.best_price, 250);
  assert.equal(d.patch.last_notified_price, null);
  assert.equal(d.patch.next_check_at, '2026-12-17T22:00:00.000Z');
});

test('Ablauf: unter Schwelle → einmal melden, gleich → still, −3 % → nochmal, drüber → zurücksetzen', () => {
  let w = { ...base };
  const step = (price) => {
    const d = decide(w, price, now);
    w = { ...w, ...d.patch };
    return d;
  };
  assert.equal(step(230).notify, false);
  const first = step(195);
  assert.equal(first.notify, true);
  assert.equal(first.again, false);
  assert.equal(w.last_notified_price, 195);
  assert.equal(step(195).notify, false);   // gleicher Preis
  assert.equal(step(192).notify, false);   // nur −1,5 %
  const cheaper = step(189);                // −3,1 % gegenüber 195
  assert.equal(cheaper.notify, true);
  assert.equal(cheaper.again, true);
  assert.equal(w.best_price, 189);
  assert.equal(step(205).notify, false);   // wieder drüber
  assert.equal(w.last_notified_price, null);
  assert.equal(step(199).notify, true);    // wieder drunter → melden
  assert.equal(w.best_price, 189);
});

test('Genau auf der Schwelle zählt als darunter', () => {
  assert.equal(decide(base, 200, now).notify, true);
});

test('Keine Angebote → nichts melden, Status bleibt', () => {
  const d = decide({ ...base, last_notified_price: 180, best_price: 180 }, null, now);
  assert.equal(d.notify, false);
  assert.equal(d.patch.last_price, null);
  assert.equal('last_notified_price' in d.patch, false);
  assert.equal('best_price' in d.patch, false);
});

test('Reisedatum vorbei?', () => {
  assert.equal(isExpired({ kind: 'flight', params: { outbound: '2026-12-17' } }, now), true);
  assert.equal(isExpired({ kind: 'flight', params: { outbound: '2026-12-18' } }, now), false);
  assert.equal(isExpired({ kind: 'villa', params: { checkin: '2026-12-01' } }, now), true);
  assert.equal(isExpired({ kind: 'hotel', params: {} }, now), true);
});

test('Datum in Deutschland (kurz vor Mitternacht UTC ist schon der nächste Tag)', () => {
  assert.equal(berlinToday(new Date('2026-12-31T23:30:00Z')), '2027-01-01');
  assert.equal(monthKey(new Date('2026-12-31T23:30:00Z')), '2026-12');
  assert.equal(startOfNextMonth(new Date('2026-12-17T10:00:00Z')), '2027-01-01T00:30:00.000Z');
});

test('Text der Benachrichtigung', () => {
  const n = buildNotification(base, { price: 189, title: 'Eurowings · 1 Stopp' }, { again: false });
  assert.equal(plain(n.title), '✈️ FRA → PMI: 189 €');
  assert.equal(plain(n.body), 'Unter eurer Schwelle von 200 €. Eurowings · 1 Stopp');
  assert.equal(n.url, './#/reisen?watch=w1');
  assert.equal(n.tag, 'watch-w1');
  const again = buildNotification({ ...base, kind: 'villa', title: 'Villa Mallorca', threshold: 1500 }, { price: 1349.5 }, { again: true });
  assert.equal(plain(again.title), '🏝️ Villa Mallorca: 1.350 €');
  assert.match(plain(again.body), /^Noch günstiger! Unter eurer Schwelle von 1\.500 €\.$/);
});

test('Konfiguration: fehlende Secrets werden genannt', () => {
  assert.throws(() => readConfig({}), /SUPABASE_URL, SUPABASE_SECRET_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, SERPAPI_KEY/);
  assert.throws(() => readConfig({ ...ENV, SUPABASE_SECRET_KEY: 'sb_publishable_abc' }), /Secret Key/);
  assert.throws(() => readConfig({ ...ENV, SUPABASE_URL: 'http://x' }), /https/);
  const ok = readConfig({ ...ENV, SERPAPI_KEY: '', TEST_PUSH: 'true' });
  assert.equal(ok.testPush, true);
  assert.equal(ok.vapidSubject, 'https://max.github.io/zuhause/');
  assert.equal(readConfig({ ...ENV, SUPABASE_SECRET_KEY: '', SUPABASE_SERVICE_ROLE_KEY: 'legacy' }).secretKey, 'legacy');
  assert.equal(readConfig({ ...ENV, MONTHLY_SEARCH_LIMIT: '100' }).monthlyLimit, 100);
});
