// REWE-Prospekt des eigenen Marktes: samstags früh den neuen holen, Angebote auslesen, um 8 Uhr melden.
// Quelle ist der öffentliche Prospekt-Betrachter, den REWE selbst verlinkt (view.publitas.com). Kosten: keine, SerpApi wird nicht gebraucht.
import { berlinToday } from './evaluate.mjs';
import { readFront, readPage, readText, toRow } from './prospekt-lesen.mjs';
import { noticeText, prepare, situation, suggest, tasteIsSet } from '../../docs/js/modules/angebote/gerichte.js';

const BASE = 'https://view.publitas.com/rewe-markt/';
const MAX_PDF = 80 * 1024 * 1024;
const HEAD = { 'user-agent': 'Zuhause-App/3.0 (private Haushalts-App)', accept: 'application/json, application/pdf;q=0.9, */*;q=0.1' };
export const ENOUGH = 12; // so viele Angebote muss ein lesbarer Prospekt mindestens hergeben

// ---------- Kalender ----------
const plus = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export function weekOf(iso) {
  const day = new Date(`${iso}T12:00:00Z`).getUTCDay() || 7; // Mo = 1 … So = 7
  const from = plus(iso, 1 - day);
  const thursday = plus(from, 3);
  const year = Number(thursday.slice(0, 4));
  const week = Math.floor((new Date(`${thursday}T12:00:00Z`) - Date.UTC(year, 0, 1, 12)) / 864e5 / 7) + 1;
  return { year, week, key: `${year}-${String(week).padStart(2, '0')}`, from, to: plus(from, 5), day };
}
// Montag bis Freitag: diese Woche. Samstag: beide. Sonntag: nur noch die nächste (die alte gilt nicht mehr).
export function wantedWeeks(today) {
  const cur = weekOf(today);
  const next = weekOf(plus(cur.from, 7));
  return cur.day === 7 ? [next] : cur.day === 6 ? [cur, next] : [cur];
}
export const berlinHour = (now) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', hourCycle: 'h23' }).format(now));

// Adresse: rewe_2026_wk53_<Markt>_v1. Ob einstellige Wochen eine Null tragen, ist nicht dokumentiert, deshalb beides
export function slugs(market, { year, week }, versions = [1, 2]) {
  const weeks = [...new Set([String(week).padStart(2, '0'), String(week)])];
  return versions.flatMap((v) => weeks.map((w) => ({ slug: `rewe_${year}_wk${w}_${market}_v${v}`, version: v })));
}

// ---------- Laden ----------
async function get(fetchImpl, url, ms) {
  return fetchImpl(url, { headers: HEAD, redirect: 'follow', signal: AbortSignal.timeout(ms) });
}
async function json(fetchImpl, url) {
  const res = await get(fetchImpl, url, 25000);
  if (res.status === 404 || res.status === 410) return null;
  if (!res.ok) throw new Error(`Prospekt-Seite antwortet mit ${res.status}`);
  try { return await res.json(); } catch { return null; } // Hinweisseite statt Daten: gibt es (noch) nicht
}

// PDF → Textstücke mit Position und Schrift je Seite
export async function readPdf(bytes) {
  const { getDocumentProxy } = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const pages = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const { items } = await page.getTextContent();
    const [x0, y0, x1, y1] = page.view;
    pages.push({
      page: n, w: x1 - x0, h: y1 - y0,
      items: items.filter((i) => i.str && i.str.trim()).map((i) => ({
        s: i.str, x: i.transform[4] - x0, y: y1 - i.transform[5], w: i.width, h: Math.hypot(i.transform[2], i.transform[3]), f: i.fontName,
        r: Math.round(Math.atan2(i.transform[1], i.transform[0]) * 180 / Math.PI),
      })),
    });
    page.cleanup?.();
  }
  await pdf.cleanup?.();
  return pages;
}
export function readPages(pages) {
  const offers = pages.flatMap((p) => readPage(p).map((g) => toRow(g, p.page)));
  return { offers, front: readFront(pages[0]?.items.map((i) => i.s).join(' ')) };
}

// Einen Prospekt holen. null = gibt es (noch) nicht
export async function loadLeaflet({ market, week, versions, fetchImpl, log, parse = readPdf }) {
  let found = null;
  for (const c of slugs(market, week, versions)) {
    const data = await json(fetchImpl, `${BASE}${c.slug}/data.json`);
    if (data) { found = { ...c, data }; break; }
  }
  if (!found) return null;
  const page = `${BASE}${found.slug}/`;
  let offers = [];
  let front = {};
  let count = Number(found.data.numPages) || 0;
  let problem = '';
  try {
    const link = found.data.config?.downloadPdfUrl || found.data.downloadPdfUrl;
    if (!link) throw new Error('kein PDF verlinkt');
    const url = new URL(link, page);
    if (url.protocol !== 'https:' || !/(^|\.)publitas\.com$/.test(url.hostname)) throw new Error('PDF liegt woanders');
    const res = await get(fetchImpl, url.href, 120000);
    if (!res.ok) throw new Error(`PDF antwortet mit ${res.status}`);
    if (Number(res.headers?.get?.('content-length')) > MAX_PDF) throw new Error('PDF ist zu groß');
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength > MAX_PDF) throw new Error('PDF ist zu groß');
    const pages = await parse(bytes);
    count = pages.length || count;
    ({ offers, front } = readPages(pages));
    if (offers.length < ENOUGH) throw new Error(`nur ${offers.length} Angebote erkannt`);
  } catch (e) {
    problem = e.message;
    log?.(`   PDF nicht nutzbar (${e.message}), versuche den reinen Text.`);
    try {
      const spreads = await json(fetchImpl, `${page}spreads.json`);
      const pages = (Array.isArray(spreads) ? spreads : []).flatMap((s) => s.pages || []).filter((p) => p.text);
      const rows = pages.flatMap((p, i) => readText(p.text).map((g) => toRow(g, Number(p.number) || i + 1)));
      if (rows.length > offers.length) offers = rows;
      front = pages.length ? readFront(pages[0].text) : front;
      count = pages.length || count;
    } catch { /* dann eben nur der Link zum Prospekt */ }
  }
  if (front.week && front.week !== week.key) throw new Error(`Falscher Prospekt: Woche ${front.week} statt ${week.key}`);
  const from = front.from && front.from >= week.from && front.from <= week.to ? front.from : week.from;
  return { version: found.version, url: page, pages: count, offers: offers.slice(0, 400), from, to: week.to, problem: offers.length < ENOUGH ? problem || 'Angebote nicht lesbar' : '' };
}

// ---------- Ablauf ----------
export async function runLeaflets({ db, send, now, log, cfg, rows, notifyUser, fetchImpl = fetch, parse }) {
  const homes = rows(await db.from('households').select('id, settings')).filter((h) => /^\d{3,9}$/.test(h.settings?.prospekt?.market || ''));
  if (!homes.length) return 0;
  const today = berlinToday(now());
  const weeks = wantedWeeks(today);
  const cache = new Map();
  const load = (market, week, versions) => {
    const k = `${market}|${week.key}|${versions}`;
    if (!cache.has(k)) cache.set(k, loadLeaflet({ market, week, versions, fetchImpl, log, parse }));
    return cache.get(k);
  };
  let changed = 0;
  for (const home of homes) {
    const { market } = home.settings.prospekt;
    let state = 'ok';
    let message = '';
    const all = rows(await db.from('leaflets').select('id, market, week, valid_from, valid_to, version, checked_at, announced_at, notice, offers').eq('household_id', home.id));
    for (const old of all.filter((l) => l.valid_to < today || l.market !== market)) {
      if (!cfg.dryRun) await db.from('leaflets').delete().eq('id', old.id);
    }
    const mine = all.filter((l) => l.valid_to >= today && l.market === market);
    for (const week of weeks) {
      const have = mine.find((l) => l.week === week.key);
      const next = week.from > today;
      try {
        // Schon da: einmal am Tag nachsehen, ob REWE eine neue Fassung mit mehr Seiten eingestellt hat
        if (have && now() - new Date(have.checked_at) < 20 * 3600e3) continue;
        const got = await load(market, week, have ? [have.version + 1] : [1, 2]);
        const stamp = now().toISOString();
        if (!got) {
          if (have) { if (!cfg.dryRun) await db.from('leaflets').update({ checked_at: stamp }).eq('id', have.id); } else {
            state = next ? 'wait' : 'missing';
            message = next ? 'Der neue Prospekt ist noch nicht da.' : `Für Markt ${market} gibt es für diese Woche keinen Prospekt. Stimmt die Marktnummer?`;
          }
          continue;
        }
        if (have && got.offers.length < have.offers.length * 0.6) { if (!cfg.dryRun) await db.from('leaflets').update({ checked_at: stamp }).eq('id', have.id); continue; }
        const row = {
          household_id: home.id, market, week: week.key, valid_from: got.from, valid_to: got.to, version: got.version,
          pages: got.pages, source_url: got.url, offers: got.offers, checked_at: stamp,
        };
        if (!cfg.dryRun) {
          const up = await db.from('leaflets').upsert(row, { onConflict: 'household_id,market,week' });
          if (up.error) throw new Error(up.error.message);
        }
        if (have) Object.assign(have, row); else mine.push({ ...row, announced_at: null, notice: null });
        changed++;
        log(`🏷️  Prospekt KW ${week.week}: ${got.offers.length} Angebote auf ${got.pages} Seiten${got.version > 1 ? ` (Fassung ${got.version})` : ''}.`);
        if (got.problem) { state = 'error'; message = `Der Prospekt ist da, aber die App konnte ihn nicht richtig lesen (${got.problem}).`; }
      } catch (e) {
        state = 'error';
        message = `Prospekt nicht geladen: ${e.message}`;
        log(`⚠️  ${message}`);
      }
    }
    if (state === 'missing' && mine.length) { state = 'ok'; message = ''; } // samstags: der alte ist schon weg, der neue da
    if (!cfg.dryRun) await db.from('leaflet_status').upsert({ household_id: home.id, market, state, message: message.slice(0, 300), checked_at: now().toISOString() }, { onConflict: 'household_id' });
    try { await announce({ db, send, now, log, cfg, rows, notifyUser, home, today, mine }); } catch (e) { log(`⚠️  Prospekt-Nachricht übersprungen: ${e.message}`); }
  }
  return changed;
}

// Text der Samstags-Nachricht vorbereiten. Um 8 Uhr verschickt ihn die Datenbank selbst (push_leaflets).
// Kam der Prospekt später oder fehlt dort pg_cron, meldet er sich mit dem ersten Lauf nach 8 Uhr von hier.
async function announce({ db, send, now, log, cfg, rows, notifyUser, home, today, mine }) {
  const l = mine.find((x) => x.valid_from > today && !x.announced_at && x.offers.length >= ENOUGH);
  if (!l) return;
  const of = (table, cols) => db.from(table).select(cols).eq('household_id', home.id);
  const items = rows(await of('shopping_items', 'name, checked, deleted, buy_count'));
  const raw = home.settings.essen;
  const offers = prepare(l.offers);
  let dishes = [];
  if (tasteIsSet(raw)) {
    const [pantry, plan, recipes] = [rows(await of('pantry_items', 'name, best_before')), rows(await of('meal_plan', 'day, recipe_id, title')), rows(await of('recipes', 'id, title, minutes, servings, ingredients, steps, tags, favorite'))];
    const s = situation({ tasteRaw: raw, pantry, plan, recipes, today, week: { key: l.week, from: l.valid_from } });
    dishes = suggest({ ...s, offers, count: 6 });
  }
  const notice = noticeText({ offers, items, dishes, taste: raw });
  delete notice.hits;
  if (cfg.dryRun) { log(`   [Test] ${notice.title} · ${notice.body}`); return; }
  await db.from('leaflets').update({ notice }).eq('household_id', home.id).eq('week', l.week);
  const hour = berlinHour(now());
  if (hour < 8 || hour > 21) return;
  const members = rows(await db.from('members').select('user_id').eq('household_id', home.id));
  const settings = rows(await db.from('user_settings').select('user_id, settings').eq('household_id', home.id));
  let pushes = 0;
  for (const m of members) {
    if (settings.find((u) => u.user_id === m.user_id)?.settings?.push?.prospekt === false) continue;
    pushes += await notifyUser(db, send, m.user_id, notice, log, cfg);
  }
  await db.from('leaflets').update({ announced_at: now().toISOString() }).eq('household_id', home.id).eq('week', l.week);
  log(`📨 Prospekt gemeldet (${pushes} Geräte).`);
}
