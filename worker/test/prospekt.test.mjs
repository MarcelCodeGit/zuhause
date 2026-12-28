// Prospekt: Auslesen, Kalender und Ablauf. Alle Produkte und Preise hier sind erfunden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './helpers.mjs';
import { expected, joinLines, readFront, readPage, readText, toRow } from '../src/prospekt-lesen.mjs';
import { loadLeaflet, readPages, readPdf, runLeaflets, slugs, wantedWeeks, weekOf } from '../src/prospekt.mjs';

const B = 'fett'; const D = 'duenn'; const P = 'preis';
// Textzeilen einer Karte: „*“ davor = fett
const lines = (x, y, rows) => rows.map((s, i) => ({ s: s.replace(/^\*/, ''), x, y: y + i * 9, w: s.length * 3.6, h: 7.5, f: s.startsWith('*') ? B : D, r: 0 }));
const price = (x, y, v) => { const [a, b] = v.split('.'); return [{ s: `${a}.`, x, y, w: 24, h: 41, f: P, r: 0 }, { s: b, x: x + 16, y: y - 9, w: 24, h: 28.7, f: P, r: 0 }]; };
const old = (x, y, v) => [{ s: v, x, y, w: 32, h: 16, f: B, r: 0 }, { s: '*', x: x + 32, y: y - 5, w: 5, h: 9.3, f: B, r: 0 }];
const bonus = (x, y, v) => [{ s: v, x, y, w: 28, h: 14, f: 'b', r: 0 }, { s: '€', x: x + 30, y, w: 8, h: 14, f: 'b', r: 0 }, { s: 'Bonus', x: x - 1, y: y + 11, w: 28, h: 11, f: D, r: 0 }];
const page = (n, ...items) => ({ page: n, w: 476, h: 842, items: items.flat() });
const by = (list, name) => list.find((g) => g.name.startsWith(name));

test('Karte lesen: Name, Kleingedrucktes, Herkunft, Menge, Grundpreis', () => {
  const got = readPage(page(1,
    lines(18, 400, ['Musterland:', '*Bergmelone', 'Kl. I,', 'je 1 kg']), price(100, 436, '2.49'),
    lines(171, 390, ['*Mühlental', '*Hafer-', '*Kissen', 'versch. Sorten,', 'je 250-g-Pckg.', '(1 kg = 7.96)']), price(253, 436, '1.99')));
  assert.equal(got.length, 2);
  const melon = by(got, 'Bergmelone');
  assert.deepEqual([melon.price, melon.origin, melon.qty], [2.49, 'Musterland', 'je 1 kg']);
  const oat = by(got, 'Mühlental');
  assert.deepEqual([oat.name, oat.detail, oat.unit, oat.price, oat.sure], ['Mühlental Hafer-Kissen', 'versch. Sorten', '1 kg = 7.96', 1.99, true]);
});

test('Zwei Sorten, alter Preis und Bonus gehören zusammen', () => {
  const [g] = readPage(page(3, bonus(51, 283, '0,20'),
    lines(18, 372, ['*Seetal', '*Tofu natur', 'je 200-g-Pckg.', '(1 kg = 9.95)', '*oder Räuchertofu', 'je 175-g-Pckg.', '(1 kg = 11.37)']), old(100, 398, '2.79'), price(100, 436, '1.99')));
  assert.deepEqual([g.name, g.price, g.was, g.bonus], ['Seetal Tofu natur oder Räuchertofu', 1.99, 2.79, 0.2]);
  const row = toRow(g, 3);
  assert.deepEqual([row.p, row.o, row.b, row.pg, row.u], [1.99, 2.79, 0.2, 3, '1 kg = 9.95']);
});

test('Der Grundpreis entscheidet, nicht nur die Nähe', () => {
  // Der Preis von B steht näher an A, passt rechnerisch aber nur zu B
  const got = readPage(page(1,
    lines(18, 400, ['*Artikel A', 'je 500-g-Pckg.', '(1 kg = 5.98)']), lines(171, 400, ['*Artikel B', 'je 100-g-Pckg.', '(1 kg = 19.90)']),
    price(100, 430, '1.99'), price(253, 430, '2.99')));
  assert.equal(by(got, 'Artikel A').price, 2.99);
  assert.equal(by(got, 'Artikel B').price, 1.99);
});

test('Preise stehen nie links vom Text, gleiche Preise werden richtig verteilt', () => {
  const got = readPage(page(1,
    lines(18, 412, ['*Rückensteak', 'je 100 g']), price(175, 436, '1.59'),
    lines(248, 412, ['*Geschnetzeltes', 'je 100 g']), price(405, 436, '1.79')));
  assert.equal(by(got, 'Rückensteak').price, 1.59);
  assert.equal(by(got, 'Geschnetzeltes').price, 1.79);
});

test('Lieber kein Preis als ein falscher', () => {
  const got = readPage(page(1, lines(18, 400, ['*Rätselware', 'je 500-g-Pckg.', '(1 kg = 5.98)']), price(100, 436, '7.77')));
  assert.equal(got[0].price, undefined);
  assert.equal('p' in toRow(got[0], 1), false);
  assert.deepEqual(readPage(page(2, lines(18, 100, ['*Nur Werbung', 'Schöne Grüße aus der Küche']))), []);
});

test('Mengen: Mehrfachpackung, Abtropfgewicht, Waschladungen', () => {
  const near = (t, v) => { const e = expected(t); assert.ok(e && Math.abs(e.price - v) <= e.tol, `${t} → ${e?.price}`); };
  near('je 6 x 0,33-l-Fl.-Sixpack (1 l = 2.02) zzgl. 0.48 Pfand', 3.99);
  near('in eigenem Saft, 130-g-Abtropfgew., je 185-g-Dose (1 kg = 21.46)', 2.79);
  near('je 17-WL-Btl. (1 WL = 0.21)', 3.49);
  near('je 100 g (100 g = 1.59)', 1.59);
  assert.equal(expected('je St.'), null);
  assert.equal(joinLines(['Schnittblumen-', 'nahrung']), 'Schnittblumennahrung');
  assert.equal(joinLines(['Kartoffel-', 'oder Nudelsalat']), 'Kartoffel- oder Nudelsalat');
});

test('Notlösung nur aus Text: Preise zählen nur mit Bestätigung', () => {
  const text = 'Aktion\n\nMühlental\nHaferKissen\nversch. Sorten,\nje 250-g-Pckg.\n(1 kg = 7.96)\n\n1.99\n\n2\n1. 9\nSeetal\nBergbutter\nje 250-g-Pckg.\n(1 kg = 5.16)\n\nMusterland:\nBergmelone\nKl. I,\nje 1 kg\n\n2.49\n';
  const got = readText(text);
  assert.equal(by(got, 'Mühlental').price, 1.99);
  assert.equal(by(got, 'Seetal').price, 1.29, 'zerlegter Pfeil-Preis „2 / 1. 9“ wird 1.29');
  assert.equal(by(got, 'Bergmelone').price, null, 'ohne Grundpreis bleibt der Preis offen');
});

test('Kalender: samstags beide Wochen, sonntags nur noch die neue', () => {
  assert.deepEqual(wantedWeeks('2026-12-25').map((w) => w.key), ['2026-52']);
  assert.deepEqual(wantedWeeks('2026-12-26').map((w) => w.key), ['2026-52', '2026-53']);
  assert.deepEqual(wantedWeeks('2026-12-27').map((w) => w.key), ['2026-53']);
  assert.deepEqual(wantedWeeks('2027-01-02').map((w) => w.key), ['2026-53', '2027-01']);
  const w = weekOf('2027-01-06');
  assert.deepEqual([w.key, w.from, w.to], ['2027-01', '2027-01-04', '2027-01-09']);
  assert.deepEqual(slugs('12345', w, [1]).map((s) => s.slug), ['rewe_2027_wk01_12345_v1', 'rewe_2027_wk1_12345_v1']);
  assert.deepEqual(readFront('53. Woche 2026. Gültig ab 28.12.2026 XY'), { week: '2026-53', from: '2026-12-28' });
});

// ---------- Ablauf ----------
const rows = (r) => { if (r.error) throw new Error(r.error.message); return r.data || []; };
const front = (week, from) => ({ s: `${week}. Woche 2027. Gültig ab ${from}`, x: 16, y: 16, w: 120, h: 8, f: D, r: 0 });
const shelf = (week, from, count = 15, extra = []) => [page(1, front(week, from), ...Array.from({ length: count }, (_, i) => {
  const x = 18 + (i % 3) * 153; const y = 120 + Math.floor(i / 3) * 130;
  const name = ['Rinderhackfleisch', 'Spaghetti', 'Paprika rot', 'Mozzarella', 'Serrano Schinken'][i] || `Ware ${i}`;
  return [lines(x, y, [`*${name}`, 'je 100 g']), price(x + 82, y + 14, `${i + 1}.09`)].flat();
}).flat(), ...extra)];
function world({ leaflets = [], published = {}, essen = { fleisch: ['hack', 'rohschinken'], fertig: true } } = {}) {
  const db = fakeDb({
    households: [{ id: 'h1', settings: { prospekt: { market: '12345' }, essen } }, { id: 'h2', settings: {} }],
    leaflets, members: [{ household_id: 'h1', user_id: 'a' }, { household_id: 'h1', user_id: 'b' }],
    user_settings: [{ household_id: 'h1', user_id: 'b', settings: { push: { prospekt: false } } }],
    shopping_items: [{ household_id: 'h1', name: 'Mozzarella', checked: false, deleted: false, buy_count: 2 }],
  });
  const asked = [];
  const fetchImpl = async (url) => {
    asked.push(url);
    const slug = url.match(/rewe-markt\/([^/]+)\/data\.json$/)?.[1];
    if (slug && published[slug]) return { ok: true, status: 200, json: async () => ({ numPages: 1, config: { downloadPdfUrl: `/1/2/pdfs/${slug}.pdf` } }) };
    if (url.endsWith('.pdf')) return { ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode(url.match(/([^/]+)\.pdf$/)[1]).buffer };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  const sent = [];
  const run = (iso) => runLeaflets({
    db, now: () => new Date(iso), log: () => {}, cfg: {}, rows, send: null, fetchImpl,
    notifyUser: async (_d, _s, user, payload) => { sent.push([user, payload]); return 1; },
    parse: async (bytes) => published[new TextDecoder().decode(bytes)],
  });
  return { db, asked, sent, run, t: db.tables };
}

test('Samstag früh: neuer Prospekt kommt dazu, Nachricht liegt für 8 Uhr bereit', async () => {
  const w = world({ published: { rewe_2027_wk02_12345_v1: shelf(2, '11.01.2027'), rewe_2027_wk01_12345_v1: shelf(1, '04.01.2027') } });
  await w.run('2027-01-09T06:17:00Z'); // 7:17 Uhr
  assert.deepEqual(w.t.leaflets.map((l) => [l.week, l.valid_from, l.valid_to, l.offers.length]), [['2027-01', '2027-01-04', '2027-01-09', 15], ['2027-02', '2027-01-11', '2027-01-16', 15]]);
  const next = w.t.leaflets[1];
  assert.match(next.notice.body, /Mozzarella/);
  assert.match(next.notice.body, /Zum Kochen/);
  assert.equal(w.t.leaflets[0].notice, undefined, 'für die laufende Woche gibt es keine Nachricht');
  assert.equal(w.sent.length, 0, 'vor 8 Uhr schickt niemand etwas');
  assert.equal(w.t.leaflet_status[0].state, 'ok');
  // Kommt pg_cron um 8 Uhr nicht zum Zug, meldet der nächste Lauf. Wer es abgeschaltet hat, bekommt nichts
  await w.run('2027-01-09T09:17:00Z');
  assert.deepEqual(w.sent.map((s) => s[0]), ['a']);
  await w.run('2027-01-09T12:17:00Z');
  assert.equal(w.sent.length, 1, 'nur eine Nachricht je Prospekt');
});

test('Hat die Datenbank um 8 Uhr schon gemeldet, bleibt der Job still', async () => {
  const w = world({ published: { rewe_2027_wk02_12345_v1: shelf(2, '11.01.2027') } });
  await w.run('2027-01-09T06:17:00Z');
  w.t.leaflets[0].announced_at = '2027-01-09T07:00:00Z';
  await w.run('2027-01-09T09:17:00Z');
  assert.equal(w.sent.length, 0);
});

test('Sonntag: der alte Prospekt ist weg. Fehlt der neue, steht das im Status', async () => {
  const w = world({ leaflets: [{ id: 'x', household_id: 'h1', market: '12345', week: '2027-01', valid_from: '2027-01-04', valid_to: '2027-01-09', version: 1, offers: [], checked_at: '2027-01-09T06:00:00Z' }] });
  await w.run('2027-01-10T09:17:00Z');
  assert.equal(w.t.leaflets.length, 0);
  assert.deepEqual([w.t.leaflet_status[0].state, w.asked.some((u) => u.includes('wk01'))], ['wait', false]);
  await w.run('2027-01-12T09:17:00Z');
  assert.equal(w.t.leaflet_status[0].state, 'missing');
  assert.match(w.t.leaflet_status[0].message, /Marktnummer/);
});

test('Neue Fassung mit mehr Seiten: höchstens einmal am Tag nachsehen, dann ersetzen', async () => {
  const w = world({ published: { rewe_2027_wk02_12345_v1: shelf(2, '11.01.2027') } });
  await w.run('2027-01-11T06:17:00Z');
  const before = w.asked.length;
  await w.run('2027-01-11T09:17:00Z');
  assert.equal(w.asked.length, before, 'am selben Tag keine weitere Anfrage');
  await w.run('2027-01-12T06:17:00Z');
  assert.ok(w.asked.slice(before).every((u) => u.includes('_v2')));
  const w2 = world({ leaflets: w.t.leaflets, published: { rewe_2027_wk02_12345_v2: shelf(2, '11.01.2027', 18) } });
  await w2.run('2027-01-13T09:17:00Z');
  assert.deepEqual([w2.t.leaflets.length, w2.t.leaflets[0].version, w2.t.leaflets[0].offers.length], [1, 2, 18]);
});

test('Falsche Woche wird nicht gespeichert, andere Marktnummer räumt auf', async () => {
  const w = world({ leaflets: [{ id: 'y', household_id: 'h1', market: '99999', week: '2027-02', valid_from: '2027-01-11', valid_to: '2027-01-16', version: 1, offers: [], checked_at: '2027-01-11T06:00:00Z' }], published: { rewe_2027_wk02_12345_v1: shelf(7, '15.02.2027') } });
  await w.run('2027-01-11T09:17:00Z');
  assert.equal(w.t.leaflets.length, 0);
  assert.equal(w.t.leaflet_status[0].state, 'error');
  assert.match(w.t.leaflet_status[0].message, /Falscher Prospekt/);
});

test('PDF kaputt: der Text des Betrachters springt ein', async () => {
  const text = `2. Woche 2027. Gültig ab 11.01.2027\n\n${Array.from({ length: 14 }, (_, i) => `Marke ${i}\nWare\nje 100-g-Pckg.\n(1 kg = ${i + 1}0.90)\n\n${i + 1}.09`).join('\n\n')}`;
  const fetchImpl = async (url) => (url.includes('data.json') && url.includes('_v1') ? { ok: true, status: 200, json: async () => ({ numPages: 1, config: { downloadPdfUrl: 'https://boese.example/x.pdf' } }) }
    : url.endsWith('spreads.json') ? { ok: true, status: 200, json: async () => [{ pages: [{ number: 1, text }] }] } : { ok: false, status: 404, json: async () => null });
  const got = await loadLeaflet({ market: '12345', week: weekOf('2027-01-11'), fetchImpl });
  assert.equal(got.offers.length, 14);
  assert.deepEqual([got.offers[0].p, got.offers[13].p, got.problem], [1.09, 14.09, '']);
});

test('Ohne Angaben zum Geschmack nennt die Nachricht keine Gerichte', async () => {
  const w = world({ essen: null, published: { rewe_2027_wk02_12345_v1: shelf(2, '11.01.2027') } });
  await w.run('2027-01-09T06:17:00Z');
  assert.doesNotMatch(w.t.leaflets[0].notice.body, /Zum Kochen/);
});

// Kleine PDF von Hand: prüft, dass die PDF-Bibliothek Text, Position und Schrift liefert
function tinyPdf(texts) {
  const stream = texts.map(([font, size, x, y, s]) => `BT /${font} ${size} Tf ${x} ${842 - y} Td (${s.replace(/[()\\]/g, '\\$&')}) Tj ET`).join('\n');
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 476 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    ...['Helvetica-Bold', 'Helvetica', 'Courier-Bold'].map((n) => `<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`)];
  let out = '%PDF-1.4\n'; const at = [];
  objects.forEach((o, i) => { at.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const start = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((a) => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return new TextEncoder().encode(out);
}
test('Echte PDF: Positionen und Schriften kommen an', async () => {
  const pages = await readPdf(tinyPdf([['F2', 8, 16, 16, '2. Woche 2027.'], ['F1', 7.5, 18, 400, 'Seetal'], ['F1', 7.5, 18, 409, 'Bergbutter'], ['F2', 7.5, 18, 418, 'je 250-g-Pckg.'], ['F2', 7.5, 18, 427, '(1 kg = 5.16)'], ['F3', 41, 100, 436, '1.'], ['F3', 28.7, 140, 427, '29']]));
  assert.equal(pages.length, 1);
  const { offers, front: f } = readPages(pages);
  assert.equal(f.week, '2027-02');
  assert.deepEqual(offers.map((o) => [o.n, o.p, o.u, o.pg]), [['Seetal Bergbutter', 1.29, '1 kg = 5.16', 1]]);
});
