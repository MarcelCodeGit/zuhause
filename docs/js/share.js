// „Teilen an Zuhause“: Link, Text oder Foto aus einer anderen App → erkennen → im richtigen Bereich ablegen.
// classify() ist rein (ohne Oberfläche). Den Seiteninhalt liest die Edge Function „recipe-import“ (mode: any);
// ohne sie wird aus Adresse und Text geraten, alles bleibt vor dem Speichern änderbar.
import { h, icon, toast, openSheet, todayISO, fill } from './ui.js';
import { findDay } from './modules/heute/quick.js';

const HOSTS = [
  ['rezept', /(chefkoch|lecker|kitchenstories|eatsmarter|springlane|gutekueche|einfachbacken|einfachkochen|hellofresh|essen-und-trinken|simply-yummy|zimtkringel|cookidoo|bettybossi|swissmilk|kuechengoetter|emmikochteinfach|madamecuisine|backenmachtgluecklich|allrecipes|malteskitchen|biancazapatka)\./],
  ['reise', /(booking|airbnb|hrs|trivago|hotels|expedia|agoda|fewo-direkt|holidaycheck|hostelworld|vrbo|traum-ferienwohnungen|urlaubsguru|tui|check24\.de\/hotel)\b/],
  ['termin', /(eventbrite|eventim|reservix|ticketmaster|meetup|ticket\.io|rausgegangen|roxy\.ulm|theater-ulm)\b|facebook\.com\/events/],
  ['date', /(maps\.app\.goo\.gl|goo\.gl\/maps|google\.[a-z.]+\/maps|maps\.google|maps\.apple|komoot|outdooractive|tripadvisor|thefork|opentable|kinopolis|cineplex|xinedome|therme)/],
  ['anschaffung', /(ikea|amazon|amzn|otto|moebel|hoeffner|xxxlutz|home24|westwing|wayfair|obi|hornbach|bauhaus|toom|mediamarkt|saturn|idealo|geizhals|ebay|kleinanzeigen|etsy|decathlon|zalando|tchibo|butlers|depot-online|jysk|poco|roller|segmueller|alternate|notebooksbilliger|galaxus|manufactum|aboutyou|temu|connox|bol)\./],
];
const TRACK = /^(utm_|fbclid|gclid|igsh|igshid|mc_|ref_?$|ref_src|tag$|aid$|label$|sid$|srsltid|si$|share_?id|smid|cmpid|wt_mc|pd_rd|pf_rd|dib|sr$|qid$|keywords$|crid$|sprefix$|_encoding|psc$|linkcode|ascsubtag|creative)/i;
const ROOT = (u) => u.hostname.replace(/^(www|m|de)\./, '');
const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n).trim();

export function cleanLink(raw) {
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return '';
    u.protocol = 'https:';
    for (const k of [...u.searchParams.keys()]) if (TRACK.test(k)) u.searchParams.delete(k);
    const am = /(^|\.)amazon\./.test(u.hostname) && u.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/);
    if (am) { u.pathname = `/dp/${am[1]}`; u.search = ''; }
    if (/(^|\.)booking\.com$/.test(u.hostname) && /\/hotel\//.test(u.pathname)) u.search = '';
    if (/airbnb\./.test(u.hostname) && /\/rooms\//.test(u.pathname)) u.search = '';
    return u.href;
  } catch { return ''; }
}
export const findLink = (t) => (String(t || '').match(/https?:\/\/[^\s<>"„“]+/i)?.[0] || '').replace(/[).,;!?]+$/, '');

// „IKEA: KIVIK Sofa – IKEA Deutschland“ → „KIVIK Sofa“
export function cleanTitle(raw, host = '') {
  let t = String(raw || '').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/^(schau (dir |mal )?(das |dies(e[sn]?)? )?(angebot |rezept |hier )?(mal )?(an|bei [\w.]+ an)?[:!]?|ich habe (das|diese[sn]?) (gerade )?(gefunden|entdeckt)[:!]?|check out|entdecke|gefunden (bei|auf) [\w.]+[:!]?)\s+/i, '');
  const site = host.split('.').slice(-2, -1)[0] || '';
  const parts = t.split(/\s+[|–—·•]\s+|\s+-\s+|\s+:\s+/).filter(Boolean);
  if (parts.length > 1 && site) {
    const keep = parts.filter((p) => !(p.toLowerCase().replace(/[^a-z0-9]/g, '').includes(site.replace(/[^a-z0-9]/g, '')) && p.length < 40));
    if (keep.length) t = keep.slice(0, 2).join(' – ');
  }
  return clip(t.replace(/^["„»]+|["“«]+$/g, '').replace(/^[\w.]+\.(de|com):\s*/i, ''), 120);
}
function titleFromUrl(u) {
  const seg = u.pathname.split('/').map((s) => { try { return decodeURIComponent(s); } catch { return s; } })
    .map((s) => s.replace(/\.(html?|php|aspx)$/i, '')).filter((s) => /[a-zäöü]{3}/i.test(s) && !/^(dp|gp|p|product|products|produkt|hotel|rooms|rezepte?|recipes?|maps|place|event|events|de|en|item|shop|artikel|s-anzeige|share|search)$/i.test(s) && !/^[A-Z0-9]{10}$/.test(s))
    .sort((a, b) => (b.match(/[-_+]/g) || []).length - (a.match(/[-_+]/g) || []).length || b.length - a.length)[0];
  if (!seg) return '';
  const t = seg.replace(/[-_+]+/g, ' ').replace(/\b[a-z]?\d{5,}\b/gi, ' ').replace(/\s+/g, ' ').trim();
  return t ? clip(t.charAt(0).toUpperCase() + t.slice(1), 120) : '';
}
export function findPrice(text) {
  const m = String(text || '').match(/(?:€|eur)\s?(\d{1,3}(?:[.\s]\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)|(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?:,-)?\s?(?:€|eur\b|euro\b)/i);
  if (!m) return null;
  let v = m[1] || m[2];
  v = /,\d{1,2}$/.test(v) ? v.replace(/[.\s]/g, '').replace(',', '.') : /[.]\d{3}(?!\d)/.test(v) ? v.replace(/\./g, '') : v;
  const n = Number(v);
  return n > 0 && n < 1e6 ? Math.round(n * 100) / 100 : null;
}
const PRICE = /(?:€|eur)\s?\d[\d.,]*|\d[\d.,]*(?:,-)?\s?(?:€|eur\b|euro\b)/gi;
export function findTime(text) {
  const m = String(text || '').match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\s*uhr\b/i) || String(text || '').match(/\b([01]?\d|2[0-3])()\s*uhr\b/i) || String(text || '').match(/(?:beginn|einlass|start|um|ab)\D{0,6}([01]?\d|2[0-3]):([0-5]\d)\b/i) || String(text || '').match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  return m ? `${m[1].padStart(2, '0')}:${m[2] || '00'}` : null;
}
const isIngredient = (l) => /^[-•*]?\s*(ca\.?\s*)?(\d|[½¼¾⅓⅔]|eine?\s|etwas\s|prise)/i.test(l) && l.length < 90;

// → { kind, sure, title, link, host, price, day, time, place, note, lines, image, recipe }
export function classify({ title = '', text = '', url = '', photo = false } = {}, meta = null, today = todayISO()) {
  const link = cleanLink(url || findLink(text) || findLink(title));
  let u = null; try { u = link ? new URL(link) : null; } catch { /* egal */ }
  const host = u ? ROOT(u) : '';
  const free = `${title}\n${text}`.replace(/https?:\/\/\S+/g, ' ');
  const lines = String(text || title).split(/\n+/).map((l) => l.replace(/https?:\/\/\S+/g, '').trim()).filter(Boolean);
  const all = `${free}\n${meta?.title || ''}\n${meta?.description || ''}`;
  let kind = null; let sure = false;
  if (u) { const hit = HOSTS.find(([, re]) => re.test(`${host}${u.pathname}`)); if (hit) { kind = hit[0]; sure = true; } }
  if (!kind && u && /rezept|recipe/i.test(u.pathname)) { kind = 'rezept'; sure = true; }
  const mk = { recipe: 'rezept', event: 'termin', product: 'anschaffung', stay: 'reise', place: 'date' }[meta?.kind];
  if (mk && !(kind === 'reise' && mk !== 'rezept')) { kind = mk; sure = true; }
  const dated = all.replace(PRICE, ' ').replace(/\b\d{1,2}[:.]\d{2}\s*uhr\b/gi, ' ');
  const day = meta?.day || (/\d{1,2}\.\s?(\d{1,2}\.|jan|feb|mär|apr|mai|jun|jul|aug|sep|okt|nov|dez)/i.test(dated) || !u ? findDay(dated, today).day : null);
  const time = meta?.time || findTime(all);
  const ingredients = lines.filter(isIngredient);
  if (!kind) {
    if (/\b(zutaten|zubereitung)\b/i.test(free) && ingredients.length > 1) kind = 'rezept';
    else if (day && (time || photo || u || /konzert|festival|markt|einladung|geburtstag|termin|feier|party|lesung|ausstellung/i.test(free))) kind = 'termin';
    else if (day && !photo && lines.length < 3) kind = 'termin';
    else if (u) kind = findPrice(all) ? 'anschaffung' : /konzert|festival|ausstellung|restaurant|café|cafe|brunch|bar\b|wandern|ausflug|therme|museum/i.test(all) ? 'date' : 'anschaffung';
    else kind = 'einkauf';
  }
  const own = cleanTitle(title && !/^https?:/.test(title) ? title : lines[0] || '', host);
  let name = cleanTitle(meta?.title || '', host) || own || (u ? titleFromUrl(u) : '');
  if (kind === 'termin' && !meta?.title && !own) name = titleFromUrl(u || new URL('https://x/'));
  if (kind === 'termin' && !u && lines.length < 2) { const r = findDay(name.replace(/\b(um\s+)?\d{1,2}([:.]\d{2})?\s*uhr\b/i, ' '), today).rest; if (r) name = clip(r.charAt(0).toUpperCase() + r.slice(1), 120); }
  if (photo && kind === 'termin') name = clip(lines.filter((l) => /[a-zäöü]{4}/i.test(l) && !/\d{1,2}[.:]\d{2}/.test(l)).sort((a, b) => b.length - a.length).find((l) => l.length < 60) || '', 120);
  return {
    kind, sure, title: name, link, host, day, time, photo,
    price: meta?.price ?? (kind === 'einkauf' ? null : findPrice(all)),
    place: clip(meta?.place, 80), image: /^https:\/\//.test(meta?.image || '') ? meta.image : null,
    note: clip(meta?.description, 200), lines, ingredients,
    steps: kind === 'rezept' ? lines.filter((l) => !isIngredient(l) && l !== lines[0] && !/^(zutaten|zubereitung)/i.test(l)) : [],
    recipe: meta?.recipe || null,
  };
}

// ---------- Eingang: Android „Teilen“ ----------
const KEY = 'zuhause:shared-in';
export async function takeShared() {
  let s = null;
  try { s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch { /* egal */ }
  if (!s) return null;
  if (s.stored) { // vom Service Worker abgelegt (Text und/oder Foto)
    try {
      const cache = await caches.open('zuhause-share');
      const info = await cache.match('./shared-info');
      s = info ? await info.json() : null;
      const files = [];
      // Name und Zeit gehören dazu: „Screenshot_2026-12-28…_de.rewe.app.mobile.jpg“ verrät App und Tag
      for (const [i, f] of (s?.files || []).entries()) { const hit = await cache.match(`./shared-file${i || ''}`); if (hit) files.push(new File([await hit.blob()], f.name || 'bild.jpg', { type: f.type, lastModified: f.at || Date.now() })); }
      if (s) { s.files = files; if (files.length) s.file = files[0]; }
      await caches.delete('zuhause-share');
    } catch { s = null; }
    if (!s) { toast('Das Teilen hat nicht geklappt. Bitte nochmal versuchen.'); return null; }
  }
  return s.title || s.text || s.url || s.file ? s : null;
}
export function stash(q) {
  const s = q.has('shared') ? { stored: true } : { title: q.get('share_title') || '', text: q.get('share_text') || '', url: q.get('share_url') || '' };
  try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* egal */ }
}

// ---------- Fenster ----------
const KINDS = [['rezept', 'Rezept', 'pot'], ['anschaffung', 'Anschaffung', 'home'], ['termin', 'Termin', 'calendar'], ['date', 'Date-Idee', 'heart'], ['reise', 'Reise', 'plane'], ['einkauf', 'Einkauf', 'cart']];

// Screenshots der Coupons aus der REWE App: lesen, prüfen, merken (Bereich „Angebote“)
const COUPONS = /(?:einmal|mehrfach|\d\s?x)\s*anwendbar/i;
async function openCouponShots(ctx, files) {
  const [{ importShots }, { createCoupons }] = await Promise.all([import('./modules/angebote/coupon-blatt.js'), import('./modules/angebote/speicher.js')]);
  importShots(createCoupons(ctx), files, { onSaved: () => ctx.navigate('#/angebote') });
}

// Lohnsteuerbescheinigung oder Abrechnung → Geld → Steuer
const zurSteuer = (ctx, files) => { ctx.handoff.set('steuer:dateien', files); ctx.navigate('#/geld?tab=steuer&lohn=1'); };
async function openPdf(ctx, shared, pdf) {
  const wait = openSheet({ title: 'Teilen an Zuhause', body: h('p', { class: 'hint', text: 'PDF wird gelesen …' }) });
  let text = ''; let geschuetzt = false;
  try {
    const { woerterAusDateien, reihen, IST_LOHN } = await import('./modules/geld/lohn-lesen.js');
    text = reihen(await woerterAusDateien([pdf], { passwort: async () => { geschuetzt = true; return null; } })).map((r) => r.text).join('\n');
    if (IST_LOHN.test(text)) { wait.close(); zurSteuer(ctx, [pdf]); return; }
  } catch (e) {
    wait.close();
    if (geschuetzt) zurSteuer(ctx, [pdf]); else toast(e.message || 'Diese PDF lässt sich nicht lesen.');
    return;
  }
  wait.close();
  if (!text.trim()) { toast('In der PDF steht kein lesbarer Text.'); return; }
  openShare(ctx, { ...shared, file: null, files: [], text: [shared.text, text].filter(Boolean).join('\n') });
}

export async function openShare(ctx, shared) {
  const shots = shared.files?.length ? shared.files : shared.file ? [shared.file] : [];
  const pdf = shots.find((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''));
  if (pdf) { openPdf(ctx, shared, pdf); return; }
  if (shots.some((f) => /rewe/i.test(f.name || ''))) { openCouponShots(ctx, shots); return; }
  let info = classify(shared);
  if (info.host.includes('skyscanner')) { // genau diesen Flug beobachten
    const { parseFlightLink, openFlightLink } = await import('./modules/travel/link.js');
    let trip = parseFlightLink(findLink(`${shared.url || ''} ${shared.text || ''} ${shared.title || ''}`));
    if (trip?.partial && ctx.backend.inspectLink) { // Kurzlink: die Funktion folgt der Weiterleitung
      const meta = await ctx.backend.inspectLink(info.link).catch(() => null);
      trip = parseFlightLink(meta?.source || '') || trip;
    }
    if (trip) {
      await ctx.collectionReady('travel_watches');
      openFlightLink({ watches: ctx.collection('travel_watches'), trip, title: 'Teilen an Zuhause', onSaved: (id) => ctx.navigate(`#/reisen?watch=${id}`) });
      return;
    }
  }
  let kind = info.kind;
  let chosen = false; // selbst umgestellt → später nicht mehr überschreiben
  const typed = new Set();
  const src = h('div', { class: 'share-src' });
  const kindsEl = h('div', { class: 'share-kinds', role: 'group', 'aria-label': 'Wohin damit?' });
  const form = h('div', {});
  const go = h('button', { class: 'btn', type: 'button' });
  const val = {};
  let status = '';
  let closed = false;

  const input = (key, label, props, hint) => {
    const el = h('input', { class: 'input', ...props, value: val[key] ?? '', oninput: (e) => { val[key] = e.target.value; typed.add(key); } });
    return h('label', { class: 'field' }, h('span', { text: label }), el, hint ? h('span', { class: 'hint', text: hint }) : null);
  };
  function take() {
    const set = (k, v) => { if (!typed.has(k)) val[k] = v ?? ''; };
    set('title', info.title); set('price', info.price != null ? String(info.price).replace('.', ',') : ''); set('day', info.day || ''); set('time', info.time || '');
    set('place', info.place); set('text', info.lines.join('\n'));
    if (!chosen) kind = info.kind;
  }
  function draw() {
    fill(src, info.image ? h('img', { src: info.image, alt: '', referrerpolicy: 'no-referrer', onerror: (e) => e.target.remove() }) : icon(shared.file ? 'camera' : info.link ? 'link' : 'list'),
      h('div', { class: 'grow' }, h('strong', { text: info.host || (shared.file ? 'Geteiltes Foto' : 'Geteilter Text') }), h('span', { class: 'hint', role: 'status', text: status || (info.link ? info.link.replace(/^https:\/\/(www\.)?/, '') : info.lines[0] || '') })));
    fill(kindsEl, KINDS.map(([id, label, ic]) => h('button', { type: 'button', 'aria-pressed': String(id === kind), onclick: () => { kind = id; chosen = true; draw(); } }, icon(ic), label)));
    const title = (label, ph) => input('title', label, { maxlength: '120', placeholder: ph });
    const linkHint = info.link ? 'Der Link wird mit gespeichert.' : null;
    fill(form, {
      rezept: () => [h('p', { class: 'hint', text: info.link ? 'Zutaten und Schritte werden von der Seite geholt. Du kannst sie danach noch ändern.' : 'Öffnet ein neues Rezept, das schon ausgefüllt ist.' })],
      anschaffung: () => [title('Was?', 'z. B. Esstisch Eiche'), input('price', 'Preis (€)', { inputmode: 'decimal', placeholder: 'optional' }, linkHint)],
      termin: () => [title('Was?', 'z. B. Konzert im Roxy'), h('div', { class: 'row' }, input('day', 'Tag', { type: 'date' }), input('time', 'Uhrzeit', { type: 'time' })), input('place', 'Wo?', { maxlength: '80', placeholder: 'optional' }, linkHint)],
      date: () => [title('Idee', 'z. B. Neues Café in Ulm'), input('place', 'Wo?', { maxlength: '80', placeholder: 'optional' }, linkHint)],
      reise: () => [title('Unterkunft oder Ort', 'z. B. Hotel Quinta Mar'), input('place', 'Reiseziel', { maxlength: '80', placeholder: 'z. B. Madeira' }, 'So heißt die Reise unter Reiseziele, dort steht es dann in „Unser Plan“.')],
      einkauf: () => { const t = h('textarea', { class: 'input', rows: '5', placeholder: 'Ein Artikel pro Zeile', oninput: (e) => { val.text = e.target.value; typed.add('text'); } }); t.value = val.text || ''; return [h('label', { class: 'field' }, h('span', { text: 'Auf die Einkaufsliste' }), t)]; },
    }[kind]());
    go.textContent = kind === 'rezept' ? 'Rezept ansehen' : kind === 'einkauf' ? 'Artikel prüfen' : 'Speichern';
  }

  async function save() {
    const link = info.link && info.link.length <= 500 ? info.link : null;
    const title = clip(val.title, 120);
    const need = (ok, msg) => { if (!ok) toast(msg); return ok; };
    const done = (msg, hash) => { sheet.close(); toast(msg, { actionLabel: 'Ansehen', duration: 6000, onAction: () => ctx.navigate(hash) }); };
    const me = ctx.user.id;
    if (kind === 'rezept') {
      const pre = info.recipe || (info.link ? null : { title, ingredients: info.ingredients, steps: info.steps });
      try { sessionStorage.setItem('zuhause:share', JSON.stringify({ url: info.link, recipe: pre })); } catch { /* egal */ }
      sheet.close(); ctx.navigate('#/kueche?share=1'); return;
    }
    if (kind === 'einkauf') {
      const text = String(val.text || '').trim() || title;
      if (!need(text, 'Bitte mindestens einen Artikel eintragen.')) return;
      ctx.handoff.set('shopping:bulk', { text, title: 'Geteilt: hinzufügen' });
      sheet.close(); ctx.navigate('#/einkauf?bulk=1'); return;
    }
    if (!need(title, 'Bitte einen Namen eintragen.')) return;
    if (kind === 'anschaffung') {
      const c = ctx.collection('wishlist_items'); await ctx.collectionReady('wishlist_items');
      const twin = c.all().find((i) => i.status !== 'bought' && (link ? i.link === link : i.title.toLowerCase() === title.toLowerCase()));
      if (twin) { done(`„${twin.title}“ steht schon auf der Liste`, '#/anschaffungen'); return; }
      const { guessRoom } = await import('./modules/anschaffungen/anschaffungen.js');
      const price = val.price ? findPrice(`${val.price} €`) : null;
      c.insert({ title, kind: 'wish', room: guessRoom(title), price, link, note: '', wanted_by: me, status: 'open', created_by: me, position: 0 });
      done('Steht auf der Wishlist', '#/anschaffungen?tab=wish');
    } else if (kind === 'termin') {
      if (!need(/^\d{4}-\d\d-\d\d$/.test(val.day || ''), 'Bitte den Tag wählen.')) return;
      const room = 300 - clip(val.place, 80).length - 2;
      ctx.collection('calendar_events').insert({ kind: 'termin', waste: null, title, day: val.day, time: /^\d\d:\d\d$/.test(val.time || '') ? val.time : null, note: [clip(val.place, 80), link && link.length <= room ? link : ''].filter(Boolean).join('\n'), series_id: null });
      done('Steht im Kalender', '#/wir?tab=kalender');
    } else if (kind === 'date') {
      ctx.collection('date_ideas').insert({ title, emoji: '💡', category: 'genuss', place: clip(val.place, 80), description: info.note, link, budget: 1, hours: null, indoor: false, season: 'all', in_rotation: true, created_by: me });
      done('Bei euren Date-Ideen', '#/wir?tab=dates');
    } else if (kind === 'reise') {
      const place = clip(val.place, 80);
      if (!need(place, 'Bitte das Reiseziel eintragen, z. B. Madeira.')) return;
      let label = place; // Schreibweise wie unter „Reiseziele“, sonst findet man es dort nicht
      try { const { searchPlaces } = await import('./modules/travel/guide.js'); const hit = await Promise.race([searchPlaces(place), new Promise((r) => setTimeout(r, 4000, []))]); label = hit?.[0]?.label?.slice(0, 80) || place; } catch { /* offline */ }
      const p = info.price ? `${String(info.price).replace('.', ',')} €` : '';
      const short = link && link.length + p.length + 1 <= 200 ? link : '';
      ctx.collection('trip_spots').insert({ place: label, item_key: `share:${Date.now().toString(36)}`, name: title, category: 'geteilt', lat: null, lon: null, day: null, position: 99, note: [p, short].filter(Boolean).join(' '), image_url: info.image && info.image.length <= 800 ? info.image : null });
      done(`Gemerkt für ${label}`, `#/reisen?entdecken=${encodeURIComponent(label)}&plan=1`);
    }
  }
  go.onclick = () => save().catch((e) => toast(e.message || 'Das hat nicht geklappt.'));
  take(); draw();
  const sheet = openSheet({ title: 'Teilen an Zuhause', body: [src, kindsEl, form], footer: [go], onClose: () => { closed = true; } });
  const again = (meta) => { if (closed) return; info = classify(shared, meta); take(); status = ''; draw(); };

  if (shared.file) {
    status = 'Text wird gelesen …'; draw();
    try {
      const { recognize } = await import('./modules/wir/ocr.js');
      shared.text = [shared.text, await recognize(shared.file, (p) => { status = `Text wird gelesen … ${p} %`; const s = src.querySelector('[role=status]'); if (s) s.textContent = status; })].filter(Boolean).join('\n');
      shared.photo = true;
      if (COUPONS.test(shared.text) && !closed) { sheet.close(); openCouponShots(ctx, shots); return; }
      if (/lohnsteuer/i.test(shared.text) && !closed) { sheet.close(); zurSteuer(ctx, shots); return; }
      again(null);
      if (!shared.text.trim() && !closed) { status = 'Kein Text gefunden. Bitte selbst eintragen.'; draw(); }
    } catch { if (!closed) { status = 'Der Text konnte nicht gelesen werden.'; draw(); } }
  } else if (info.link && ctx.backend.inspectLink) {
    status = 'Seite wird gelesen …'; draw();
    const meta = await ctx.backend.inspectLink(info.link).catch(() => null);
    again(meta);
  }
}
