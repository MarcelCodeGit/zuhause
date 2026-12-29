// Eure Coupons aus der REWE App („5 % Bonus auf Eisbergsalat, noch 5 Tage gültig“): aus gelesenen Zeilen Coupons machen, Artikeln zuordnen, aufräumen.
// Rein und ohne Oberfläche. Das Bild liest coupon-bild.js, die Fenster stehen in coupon-blatt.js.
// Gespeichert wird in households.settings.coupons.list, damit beide Handys dasselbe sehen:
// { id, t: Titel, v: Wert, u: '%' | '€' | 'x' | '', min: Mindesteinkauf, from, to: gültig bis, n: 1 = einmal, 0 = mehrfach, on: aktiviert (null = unbekannt), for: [Artikel oder Gruppen], by: Person, used: eingelöst am }
import { CATALOG, norm, resolveItem } from '../shopping/catalog.js';
import { alternatives, canonical, classify, keysOf } from './waren.js';
import { traits } from './vorlieben.js';
import { brandIn } from './marke.js';

export const MAX = 80;
const plusDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const tidy = (t) => String(t || '').replace(/[|_~«»]/g, ' ').replace(/\s+/g, ' ').trim();
const number = (t) => Number(String(t).replace(',', '.'));

// ---------- Lesen ----------
// „Noch 5 Tage gültig“, „Gültig bis 02.01.2027“, „Nur noch heute gültig“ → { from, to }. day = Tag des Screenshots
export function validity(text, day) {
  const t = tidy(text).toLowerCase();
  if (!/g.ltig|endet|letzter tag|einl.sbar/.test(t)) return null;
  const digit = (x) => Number(x.replace(/s/g, '5').replace(/o/g, '0').replace(/[il]/g, '1').replace(/b/g, '8'));
  let m = t.match(/noch\s+([\dsoilb]{1,3})\s+(tag|woche|monat)/);
  if (m) return { from: null, to: plusDays(day, digit(m[1]) * (m[2] === 'woche' ? 7 : m[2] === 'monat' ? 30 : 1)) };
  m = t.match(/noch\s+eine?n?\s+(tag|woche|monat)/);
  if (m) return { from: null, to: plusDays(day, m[1] === 'woche' ? 7 : m[1] === 'monat' ? 30 : 1) };
  const dates = [...t.matchAll(/(?<!\d)(\d{1,2})\s?\.\s?(\d{1,2})\s?\.?(?:\s?(\d{4}|\d{2})(?!\d))?/g)].map((d) => {
    const mon = Number(d[2]);
    let y = d[3] ? Number(d[3].length === 2 ? `20${d[3]}` : d[3]) : Number(day.slice(0, 4));
    if (!d[3] && mon < 6 && day.slice(5, 7) >= '10') y++; // „bis 02.01.“ im Dezember meint das nächste Jahr
    const iso = `${y}-${String(mon).padStart(2, '0')}-${String(Number(d[1])).padStart(2, '0')}`;
    return mon >= 1 && mon <= 12 && !Number.isNaN(Date.parse(iso)) ? iso : null;
  }).filter(Boolean);
  if (dates.length > 1) return { from: dates[0], to: dates[1] };
  if (dates.length) return /\bab\b/.test(t) && !/bis/.test(t) ? { from: dates[0], to: plusDays(dates[0], 6) } : { from: null, to: dates[0] };
  m = t.match(/in\s+(\d{1,2})\s+tag/);
  if (m) return { from: plusDays(day, Number(m[1])), to: plusDays(day, Number(m[1]) + 6) };
  if (/morgen/.test(t)) return { from: null, to: plusDays(day, 1) };
  return /heute|stunde|\bstd\b|minute|letzter tag/.test(t) ? { from: null, to: day } : null;
}

// „8% Bonus auf Toilettenpapier & Küc…“ → { v: 8, u: '%', what: 'Toilettenpapier & Küc', cut: true }
const VALUE = /^(?:bis zu\s+|extra\s+)?(\d{1,3}(?:[.,]\d{1,2})?)\s*(%|€|eur(?:o)?\b|-?fach\b)\s*/i;
const LEAD = /^(?:extra[-\s]?)?(?:bonus(?:[-\s]?guthaben)?|guthaben|rabatt)\b\s*/i;
const FILLER = /^(?:(?:produkte|artikel)\s+(?:von|der\s+marke|aus)|auf|für|bei|beim|zum|zur|alle[nsr]?|deine[nmrs]?|dein|eine[nmr]?|ein|den|dem|die|das|der|ausgewählte[nsr]?|verschiedene[nsr]?)\s+/i;
export function readValue(text) {
  const m = tidy(text).replace(/^[^\d]*(?=\d)/, '').replace(/(\d)\s*[oO](?=\s*(?:%|€|$))/, '$10').match(VALUE);
  return m ? { v: number(m[1]), u: m[2] === '%' ? '%' : /fach/i.test(m[2]) ? 'x' : '€' } : null;
}
export function readTitle(text) {
  let t = tidy(text);
  const hit = t.match(VALUE);
  const out = hit ? readValue(t) : { v: null, u: '' };
  if (hit) t = t.slice(hit[0].length);
  if (LEAD.test(t)) t = t.replace(LEAD, '');
  while (FILLER.test(t)) t = t.replace(FILLER, '');
  t = t.replace(/[\s*°'"’´`,;:·•+]+$/, '');
  const cut = /(?:\.{2,}|…)$/.test(t);
  t = t.replace(/[\s.…*]+$/, '');
  return { ...out, what: t.charAt(0).toUpperCase() + t.slice(1), cut };
}

// Abgeschnittenes Wort ergänzen: „Küc“ → „Küchenrolle“. Nur wenn es eindeutig ist
function complete(word) {
  const w = word.toLowerCase();
  if (w.length < 3) return '';
  const hits = CATALOG.filter((it) => it.name.toLowerCase().startsWith(w)).map((it) => it.name).sort((a, b) => a.length - b.length);
  if (hits.length) { const stem = hits[0].toLowerCase().replace(/(en|n|e|s)$/, ''); return hits.every((x) => x.toLowerCase().startsWith(stem)) ? hits[0] : ''; }
  const names = [...new Set(CATALOG.filter((it) => it.aliases.some((a) => a.startsWith(norm(word)))).map((it) => it.name))];
  return names.length === 1 ? names[0] : '';
}

const TOTAL = /^(?:gesamte[nrs]?\s+|ganze[nrs]?\s+|nächste[nrs]?\s+|kompletten?\s+)*(?:einkauf|einkäufe|einkaufswert|sortiment|warenkorb)\b/i;
const split = (what) => what.split(/\s*(?:&|\+|,|\/|\bund\b|\boder\b|\bsowie\b)\s*/i).map((x) => x.trim()).filter(Boolean);
// Wofür gilt der Coupon? „Toilettenpapier & Küc“ → [Toilettenpapier, Küchenrolle], „Obst & Gemüse“ bleibt zusammen
export function articlesOf(what, cut = false) {
  if (!what || TOTAL.test(what)) return [];
  if (!cut && groupOf(what)) return [what];
  // „Kartoffel- & Nudelsalat“
  const parts = split(alternatives(what.replace(/-\s*(?:&|und)\s*/i, '- oder ')).join(' & '));
  if (cut) {
    const words = parts[parts.length - 1].split(' ');
    const full = complete(words[words.length - 1]);
    if (full) parts[parts.length - 1] = words.length === 1 ? full : [...words.slice(0, -1), full].join(' ');
    else if (words.length > 1) parts[parts.length - 1] = words.slice(0, -1).join(' ');
    else if (parts.length > 1) parts.pop();
  }
  return [...new Set(parts)].slice(0, 8);
}

const uses = (t) => { const m = t.match(/(\d{1,2})\s*(?:x|mal|fach)/i); return m ? Number(m[1]) : /mehr|belieb|unbegrenzt/i.test(t) ? 0 : 1; };
const IS_START = /(?:einmal|mehrfach|mehrmals|beliebig oft|\d\s*(?:x|mal|fach)|^\W*mal|^\W*fach)\s*(?:anwendbar|einl[öo]sbar)/i;
const IS_NOTE = /^\W*(?:nur|gilt|nicht|ausgenommen|zzgl|inkl)\b/i; // „Nur im Markt einlösbar“ gehört nicht zum Titel
const IS_BUTTON = /^\W*(?:v\W+)?(aktivieren|aktiviert|eingel[öo]st|einl[öo]sen)\b/i;
const IS_MIN = /^ab\s+(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|eur)/i;
const IS_MENU = /^(?:\W*(?:coupons|aktionen|reisen|start|angebote|bonus|bestellen|rezepte|en)\b\W*)+$/i;

// Zeilen aus dem Screenshot → Karten. lines: [{ text, y, h }] von oben nach unten.
// Eine Karte beginnt mit „Einmal anwendbar“ und endet nach „Noch 5 Tage gültig“. Was oben oder unten abgeschnitten ist, zählt nur in cut
export function cardsFrom(lines, day) {
  const cards = [];
  let c = null;
  let cut = 0;
  const close = () => { if (c && !c.valid) cut++; else if (c && c.title.length) cards.push(c); c = null; };
  for (const l of lines) {
    const t = tidy(l.text);
    if (!t) continue;
    if (IS_START.test(t)) { close(); c = { y: l.y, h: l.h, n: uses(t), title: [], min: null, valid: null, end: null, on: null }; continue; }
    if (!c) { if (!cards.length && !cut && validity(t, day)) cut++; continue; } // oben fehlt der Anfang der Karte
    const b = t.match(IS_BUTTON);
    if (b) { if (c.valid) { c.on = /aktiviert/i.test(b[1]) ? true : /aktivieren/i.test(b[1]) ? false : c.on; if (/eingel/i.test(b[1])) c.used = true; } continue; }
    if (c.valid) continue; // unter „gültig“ kommt nur noch der Knopf
    const v = validity(t, day);
    if (v) { c.valid = v; c.end = l.y; continue; }
    const m = t.match(IS_MIN);
    if (m) { c.min = number(m[1]); continue; }
    if (!IS_MENU.test(t) && !IS_NOTE.test(t) && /[a-zäöüß]{2}|%|€/i.test(t)) c.title.push(t);
  }
  close();
  return { cards, cut };
}

// Karte + Wert vom Abzeichen → Coupon. badge = Text links oben („5%“), falls der Titel keinen Wert nennt
export function couponOf(card, badge = '') {
  const text = card.title.reduce((a, b) => (/[a-zäöüß]-$/i.test(a) && /^[a-zäöüß]/.test(b) ? a.slice(0, -1) + b : `${a} ${b}`));
  const t = readTitle(text);
  const b = t.v == null ? readValue(badge) : null;
  const total = TOTAL.test(t.what);
  const list = articlesOf(t.what, t.cut);
  // „Toilettenpapier & Küc…“ zeigt, was ergänzt wurde. Ließ es sich nicht ergänzen, bleibt der Titel wie in der REWE App
  const full = list.join(' & ');
  const title = total ? 'Ganzer Einkauf' : !t.cut ? t.what : norm(full).startsWith(norm(t.what)) ? full : `${t.what}…`;
  return { t: title.slice(0, 80), v: t.v ?? b?.v ?? null, u: t.v != null ? t.u : b?.u || '', min: card.min, from: card.valid.from, to: card.valid.to, n: card.n, on: card.on, for: list };
}

// Tag des Screenshots: steht im Dateinamen („Screenshot_2026-12-28-23-35-12…“), sonst am Bild, sonst heute
export function dayOf(file, today) {
  const ok = (iso) => iso && !Number.isNaN(Date.parse(iso)) && iso <= today && iso >= plusDays(today, -60);
  const m = String(file?.name || '').match(/(?<!\d)(20\d\d)[-_.]?(\d\d)[-_.]?(\d\d)(?!\d{3,}(?!\d))/);
  const named = m && `${m[1]}-${m[2]}-${m[3]}`;
  if (ok(named)) return named;
  const t = file?.lastModified ? new Date(file.lastModified) : null;
  const iso = t && `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  return ok(iso) ? iso : today;
}

// ---------- Zuordnen ----------
const FRUIT = new Set('Äpfel,Bananen,Birnen,Orangen,Mandarinen,Zitronen,Limetten,Grapefruit,Weintrauben,Erdbeeren,Himbeeren,Heidelbeeren,Kirschen,Pfirsiche,Aprikosen,Kiwis,Mango,Melone,Blutorangen,Pomelo,Brombeeren,Johannisbeeren,Stachelbeeren,Cranberries,Nektarinen,Plattpfirsiche,Pflaumen,Mirabellen,Papaya,Maracuja,Granatapfel,Feigen,Datteln,Kaki,Litschis,Physalis,Drachenfrucht,Kokosnuss,Quitten,Kumquats,Sternfrucht,Guave,Obst'.split(',').map(norm));
const fishy = (n) => traits(n).some((x) => x === 'fisch' || x === 'meer');
const inShelf = (id) => (x) => x.shelf === id;
// Gruppen, wie sie auf Coupons stehen. x = { key, raw, shelf }
const GROUPS = [
  [/obst.*gemuse|gemuse.*obst/, inShelf('obst-gemuese')],
  [/^(bio |frisches )?(obst|fruchte)$/, (x) => FRUIT.has(x.key)],
  [/^(bio |frisches |tk )?gemuse$/, (x) => x.shelf === 'obst-gemuese' && !FRUIT.has(x.key)],
  [/^kase( ?(produkte|theke|sorten|spezialitaten))?$/, (x) => traits(x.raw).includes('kaese')],
  [/molkerei|milchprodukte|kuhlregal|kuhltheke/, inShelf('kuehl')],
  [/backwaren|backerei|^brot( brotchen)?$|^brotchen brot$/, inShelf('brot')],
  [/fleisch.*wurst|wurst.*fleisch|^(frisch ?)?fleisch( fleischwaren)?$|fleischtheke|frischetheke|wurstwaren/, (x) => x.shelf === 'fleisch' && !fishy(x.raw)],
  [/^fisch( ?(produkte|theke|spezialitaten))?( meeresfruchte)?$|^meeresfruchte$/, (x) => fishy(x.raw)],
  [/^tiefkuhl( ?(kost|produkte|artikel|ware))?$|^tk( (produkte|artikel))?$|tiefgekuhltes/, inShelf('tk')],
  [/^(alkoholfreie |erfrischungs ?)?getranke$|^softdrinks$/, inShelf('getraenke')],
  [/sussigkeiten|susswaren|^susses|naschereien|^snacks( |$)|knabber/, inShelf('suess')],
  [/^drogerie|korperpflege|^hygiene|kosmetik|pflegeprodukte/, inShelf('drogerie')],
  [/^haushalts?( ?(waren|produkte|artikel))?$|putzmittel|reinigungsmittel|^reiniger$/, inShelf('haushalt')],
  [/tierbedarf|tiernahrung|tierfutter/, inShelf('tier')],
  [/^fruhstuck|^aufstriche$|brotaufstriche|cerealien/, inShelf('fruehstueck')],
  [/^back(zutaten|artikel|en)$|^gewurze$/, inShelf('backen')],
  [/^konserven$|^(saucen|sossen)$/, inShelf('konserven')],
  [/^(vegan|veggie|vegetarisch|pflanzlich)\w*( \w+)*$|fleischersatz|fleischalternativen/, (x) => /vegan|veggie|vegetar|pflanz|tofu|hafer ?(drink|milch)|soja/.test(x.raw)],
];
const groupOf = (name) => { const k = norm(name); return GROUPS.find(([re]) => re.test(k)) || null; };

// Ein Eintrag aus „Gilt für“: Gruppe, Artikel oder Marke
const scopes = new Map();
export function scopeOf(name) {
  let s = scopes.get(name);
  if (!s) {
    const group = groupOf(name);
    const brand = brandIn(name);
    const names = group ? [] : classify(name).names;
    const known = canonical(name);
    const all = [...new Set([...(known ? [known] : []), ...(names.length ? names : known || brand ? [] : [name])])];
    // „Käse“ gilt für jeden Käse, „Barilla“ für alles, was die Warenkunde unter Barilla kennt
    // main = der Oberbegriff selbst: „Nudeln“ gilt auch für Penne, „Eisbergsalat“ aber nicht für Feldsalat
    const main = known || (names.length ? canonical(names[0]) || norm(names[0]) : '');
    s = { name, brand, main, test: group?.[1] || (known === 'kase' ? GROUPS[3][1] : null), own: keysOf(all, { parents: false }), keys: keysOf(all) };
    scopes.set(name, s);
  }
  return s;
}

export const isTotal = (c) => !c.for?.length;
export const isLive = (c, day) => c.to >= day && !(c.from > day) && !c.used;
export const readCoupons = (raw) => (Array.isArray(raw?.list) ? raw.list : []).filter((c) => c && typeof c.t === 'string' && /^\d{4}-\d\d-\d\d$/.test(c.to || '')).map((c) => ({ ...c, for: Array.isArray(c.for) ? c.for.filter((x) => typeof x === 'string') : [] }));

// Welcher Coupon passt zu einem Artikel? day = Tag, an dem er gelten muss, me = eigene zuerst
export function couponFinder(list, day, me = '') {
  const live = list.filter((c) => isLive(c, day));
  const parts = live.filter((c) => !isTotal(c)).map((c) => ({ c, scopes: c.for.map(scopeOf) }));
  const memo = new Map();
  // 4 = genau das, 3 = gehört dazu, 2 = Gruppe, 1 = nur die Marke passt
  const level = (s, name, product, dish) => {
    const raw = norm(name);
    const key = canonical(name) || raw;
    if (s.own.has(key) || s.own.has(raw)) return 4;
    if (!dish && s.keys.has(key)) return 3; // Coupon für Gouda, auf der Liste steht „Käse“
    if (s.main && keysOf([name]).has(s.main)) return 3; // Coupon für Käse, auf der Liste steht „Gouda“
    if (s.test?.({ key, raw, shelf: resolveItem(name).category })) return 2;
    return s.brand && product && norm(product).includes(s.brand) ? 1 : 0;
  };
  const worth = (c) => (c.u === '%' ? c.v : c.u === '€' ? c.v * 8 : 0) || 0;
  function look(name, product, dish) {
    const k = `${norm(name)}|${product}|${dish}`;
    if (!memo.has(k)) {
      const hits = parts.map(({ c, scopes: ss }) => ({ c, l: Math.max(0, ...ss.map((s) => level(s, name, product, dish))) })).filter((x) => x.l);
      hits.sort((a, b) => b.l - a.l || (b.c.by === me) - (a.c.by === me) || worth(b.c) - worth(a.c));
      memo.set(k, hits.map((x) => x.c));
    }
    return memo.get(k);
  }
  return {
    count: live.length, live, totals: live.filter(isTotal),
    forItem: (name, product = '') => look(name, product, false)[0] || null,
    forDish: (name) => look(name, '', true)[0] || null,
    all: (name, product = '') => look(name, product, false),
  };
}

// ---------- Anzeigen ----------
const comma = (v) => String(v).replace('.', ',');
// „5 %“, „0,50 €“, „10-fach“
export const valueText = (c) => (c.v == null ? 'Bonus' : c.u === 'x' ? `${comma(c.v)}-fach` : c.u === '€' ? `${Number.isInteger(c.v) ? c.v : comma(c.v.toFixed(2))}\u00a0€` : `${comma(c.v)}\u00a0%`);
const WEEKDAY = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export function untilText(c, day) {
  const short = (iso) => `${Number(iso.slice(8))}.${Number(iso.slice(5, 7))}.`;
  if (c.from > day) return `ab ${short(c.from)}`;
  const n = Math.round((Date.parse(c.to) - Date.parse(day)) / 864e5);
  return n <= 0 ? 'nur noch heute' : n === 1 ? 'bis morgen' : n < 7 ? `bis ${WEEKDAY[new Date(`${c.to}T12:00:00Z`).getUTCDay()]}` : `bis ${short(c.to)}`;
}
// Marke eines Coupons, so geschrieben wie dort: „Barilla Pasta“ → „Barilla“. '' = gilt für jede Marke
export function couponBrand(c) {
  for (const name of c.for) {
    const { brand } = scopeOf(name);
    const words = name.split(/\s+/);
    if (brand) for (let i = 0; i < words.length; i++) for (let k = 1; i + k <= words.length; k++) if (norm(words.slice(i, i + k).join(' ')) === brand) return words.slice(i, i + k).join(' ');
  }
  return '';
}
// Gilt der Coupon für alles, was mit dem Eintrag gemeint sein kann? Eisbergsalat-Coupon und „Salat“ auf der Liste: nein
const covers = (c, item) => c.for.some((name) => { const s = scopeOf(name); const raw = norm(item); return (s.main && keysOf([item]).has(s.main)) || Boolean(s.test?.({ key: canonical(item) || raw, raw, shelf: resolveItem(item).category })); });
// Gilt er auch für genau dieses Angebot (aus prepare())? Eisbergsalat-Coupon und Salatmischung im Prospekt: nein
export function appliesTo(c, offer) {
  const raw = norm(offer.n);
  return isTotal(c) || c.for.some((name) => {
    const s = scopeOf(name);
    if (s.brand && !raw.includes(s.brand)) return false;
    if (s.test) return s.test({ key: [...offer.own][0] || raw, raw, shelf: classify(offer.n, offer.d || '').category });
    return s.main ? offer.keys.has(s.main) : raw.includes(norm(name)) || Boolean(s.brand);
  });
}
// Was muss man dafür kaufen? '' = einfach den Artikel. Sonst die Marke oder das Genauere: „Barilla“, „Eisbergsalat“
export function couponFor(c, { item = '', offer = null } = {}) {
  const brand = couponBrand(c);
  if (brand) return brand;
  return (item && !covers(c, item)) || (offer && !appliesTo(c, offer)) ? (c.for.length === 1 ? c.for[0] : c.t) : '';
}
// Kurz für schmale Stellen: „5 % Coupon“, „10 % auf Barilla“, „5 % auf Eisbergsalat“
export function couponLabel(c, where) {
  const what = couponFor(c, where);
  return c.v == null ? `Coupon${what ? ` für ${what}` : ''}` : what ? `${valueText(c)} auf ${what}` : `${valueText(c)} Coupon`;
}

// ---------- Speichern ----------
const same = (a, b) => norm(a.t) === norm(b.t) && a.v === b.v && a.u === b.u && (a.min || 0) === (b.min || 0);
// Abgelaufenes fällt weg, Bekanntes wird aufgefrischt (aktiviert, gültig bis), Neues kommt dazu
export function mergeCoupons(old, fresh, { day, by, id = () => Math.random().toString(36).slice(2, 9) }) {
  const list = readCoupons({ list: old }).filter((c) => c.to >= day);
  let added = 0;
  for (const f of fresh) {
    const i = list.findIndex((c) => c.by === by && same(c, f));
    if (i >= 0) list[i] = { ...list[i], ...f, on: f.on ?? list[i].on, used: null, id: list[i].id, by };
    else { list.push({ ...f, id: f.id || id(), by }); added++; }
  }
  return { list: list.slice(-MAX), added, known: fresh.length - added };
}
// Mehrere Screenshots überschneiden sich: jeden Coupon einmal, der vollständigere gewinnt
export function uniqueCoupons(list) {
  const out = [];
  for (const c of list) {
    const i = out.findIndex((x) => norm(x.t) === norm(c.t) && (x.min || 0) === (c.min || 0) && (x.v == null || c.v == null || (x.v === c.v && x.u === c.u)));
    if (i < 0) out.push(c);
    else out[i] = { ...out[i], v: out[i].v ?? c.v, u: out[i].u || c.u, on: out[i].on ?? c.on };
  }
  return out;
}
