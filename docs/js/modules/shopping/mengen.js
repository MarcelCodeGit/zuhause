// Mengen verstehen und einheitlich schreiben:
// „eine Dose Mais“, „1 Dose/n Mais“, „Dose Mais“ → Mais · 1 Dose   |   „1/2 Gurke“, „halbe Gurke“ → Gurke · 0,5
// Rein und ohne Katalog, damit Liste, Vorrat, Rezepte und Spracheingabe dasselbe Ergebnis liefern.

// ---------- Einheiten ----------
// Einzahl | Mehrzahl | weitere Schreibweisen. Mit * dürfen sie auch ohne Zahl vorne stehen („Dose Mais“)
const UNITS = `
g||gr,gramm
kg||kilo,kilos,kilogramm
mg||
l||liter
ml||milliliter
cl||
dl||
cm||
EL||essl,esslöffel
TL||teel,teelöffel
*Dose|Dosen|
*Döschen||
*Becher||
*Glas|Gläser|
*Gläschen||
*Packung|Packungen|
*Päckchen||
*Paket|Pakete|
*Pck.||pck
*Pkg.||pkg
*Pkt.||pkt
Pack||
*Flasche|Flaschen|
*Fläschchen||
*Tüte|Tüten|
*Tütchen||
*Beutel||
*Bund||
*Netz|Netze|
*Kasten|Kästen|
*Kiste|Kisten|
*Tube|Tuben|
*Kugel|Kugeln|
*Sack|Säcke|
*Rolle|Rollen|
*Tafel|Tafeln|
*Kopf|Köpfe|
*Knolle|Knollen|
*Zehe|Zehen|
*Stange|Stangen|
*Scheibe|Scheiben|
*Prise|Prisen|
*Handvoll||
*Schale|Schalen|
*Schälchen||
*Schachtel|Schachteln|
*Karton|Kartons|
*Topf|Töpfe|
*Stück||stücke,stk.,stk,st.
*Laib|Laibe|
*Paar||
*Rispe|Rispen|
*Würfel||
Tasse|Tassen|
Messerspitze|Messerspitzen|msp.,msp
Stiel|Stiele|
Stängel||stengel
Zweig|Zweige|
Blatt|Blätter|
Rippe|Rippen|
Platte|Platten|
Portion|Portionen|
Beet|Beete|
Kästchen||
Riegel||
Ring|Ringe|
Streifen||
Block|Blöcke|
Eimer||
Kanister||
Tropfen||
Spritzer||
Schuss||
`.trim().split('\n').map((l) => { const free = l.startsWith('*'); const [one, many, more] = l.replace('*', '').split('|'); return { one, many: many || one, free, words: [one, many, ...(more || '').split(',')].filter(Boolean).map((w) => w.toLowerCase()) }; });
const BY_WORD = new Map(UNITS.flatMap((u) => u.words.map((w) => [w, u])));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const alt = (list) => [...new Set(list)].sort((a, b) => b.length - a.length).map(esc).join('|');
const UNIT = `(?:${alt(UNITS.flatMap((u) => u.words))})\\.?(?![a-zäöüß])`;
const FREE = `(?:${alt(UNITS.filter((u) => u.free).flatMap((u) => u.words))})\\.?(?![a-zäöüß])`;

// ---------- Zahlen ----------
const FRAC = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };
const F = '[½¼¾⅓⅔⅛⅜⅝⅞]';
const NUM = `(?:\\d+\\s+\\d+\\s*[/⁄]\\s*\\d+|\\d+\\s*[/⁄]\\s*\\d+|\\d+\\s*${F}|${F}|\\d{1,3}(?:\\.\\d{3})+(?!\\d)|\\d+(?:[.,]\\d+)?)`;
const EIN = 'ein(?:e[nrsm]?)?';
const WORDS = { zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, anderthalb: 1.5, eineinhalb: 1.5, zweieinhalb: 2.5, dreiviertel: 0.75 };
const WORD = `(?:(?:(?:${EIN}|1)\\s+)?halbe[nrsm]?|${Object.keys(WORDS).join('|')}|${EIN})(?=\\s|$)`;
const PRE = '(?:(?:ca\\.?|circa|etwa|ungefähr|rund|mind\\.|mindestens|max\\.|maximal|gut|knapp)\\s*)';
const QTY = `(${PRE}?)(${WORD}|${NUM}(?:\\s*(?:-|–|bis)\\s*${NUM})?)`;
// Größe vor der Einheit („1 kleine Dose“) oder allein („2 große Zwiebeln“)
const SIZE = '(?:(?:sehr\\s+)?(?:klein|groß|gross|mittelgroß|mittelgross|mittler)e?[nrsm]?|kl\\.|gr\\.|mittelgr\\.|m\\.-gro(?:ß|ss)e?[nrsm]?)';
const LOOK = `(?:${SIZE}|(?:dick|dünn|voll|gehäuft|gestrichen|flach|daumengroß|daumendick|daumenlang|walnussgroß|haselnussgroß|fingerdick|fingerlang)e?[nrsm]?|gestr\\.|geh\\.)`;

export function toNumber(text) {
  const t = String(text || '').trim().toLowerCase().replace(/⁄/g, '/');
  if (/^(?:(?:ein(?:e[nrsm]?)?|1)\s+)?halbe/.test(t)) return 0.5;
  if (/^ein(?:e[nrsm]?)?$/.test(t)) return 1;
  if (WORDS[t] != null) return WORDS[t];
  let m = t.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (m) return Number(m[3]) ? Number(m[1]) + Number(m[2]) / Number(m[3]) : null;
  m = t.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (m) return Number(m[2]) ? Number(m[1]) / Number(m[2]) : null;
  m = t.match(/^(\d*)\s*([½¼¾⅓⅔⅛⅜⅝⅞])$/);
  if (m) return Number(m[1] || 0) + FRAC[m[2]];
  if (/^\d{1,3}(?:\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''));
  return /^\d+(?:[.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : null;
}
// 0.5 → „0,5“, 1/3 → „0,33“, 1/8 → „0,125“
export function fmtNumber(n) {
  const eighth = Math.abs(n * 8 - Math.round(n * 8)) < 1e-9;
  return String(Math.round(n * (eighth ? 1000 : 100)) / (eighth ? 1000 : 100)).replace('.', ',');
}
// „2-3“ → { text: '2-3', max: 3 }
function readNumber(text) {
  const parts = String(text).split(/\s*(?:-|–|bis)\s*/).map(toNumber);
  if (parts.some((p) => p == null)) return null;
  return { text: parts.map(fmtNumber).join('-'), max: Math.max(...parts), value: parts.length === 1 ? parts[0] : null, mid: parts.reduce((a, b) => a + b, 0) / parts.length };
}

export const findUnit = (word) => BY_WORD.get(String(word || '').toLowerCase()) || BY_WORD.get(String(word || '').toLowerCase().replace(/\.$/, '')) || null;
// Einzahl oder Mehrzahl: unitWord('Dose', 2) → „Dosen“
export function unitWord(unit, amount) { const u = findUnit(unit); return u ? (amount > 1 ? u.many : u.one) : unit; }

const build = ({ pre = '', num, x = '', look = '', unit = '', each = '', after = '' }) => {
  const n = readNumber(num);
  if (!n) return null;
  const word = unit ? unitWord(unit, n.max) : '';
  const eachNum = each ? each.match(RE.each) : null;
  return {
    spec: [`${pre.trim() ? `${pre.trim().toLowerCase()} ` : ''}${n.text}${x ? 'x' : ''}`, look.trim().replace(/\s+/g, ' '), word, after.trim(), eachNum ? `à ${fmtNumber(toNumber(eachNum[1]))} ${unitWord(eachNum[2], 1)}` : ''].filter(Boolean).join(' '),
    max: n.max, unit: unit ? findUnit(unit).one : '',
  };
};

const WEIGHT = '(?:g|kg|ml|cl|l)(?![a-zäöüß])';
const RE = {
  timesUnit: new RegExp(`^(${NUM})\\s*[x×]\\s*(${NUM})\\s*(${UNIT})\\s+(.+)$`, 'i'),
  times: new RegExp(`^(${NUM})\\s*[x×]\\s*(?=\\D)(.+)$`, 'i'),
  pack: /^(\d+er)(?:[\s-]*(pack|packung|karton|träger|kasten|tray|set|schachtel))?\s+(.+)$/i,
  unit: new RegExp(`^${QTY}\\s*((?:${LOOK}\\s*)*)(${UNIT})(?:\\s*,?\\s*(gestr\\.|gehäuft|geh\\.|gestrichen)(?=\\s))?(?:\\s+(?:à|á|a|je|zu\\s+je)\\s+(${NUM}\\s*${WEIGHT}))?\\s+(.+)$`, 'i'),
  size: new RegExp(`^${QTY}\\s+((?:${SIZE}\\s+)+)(.+)$`, 'i'),
  plain: new RegExp(`^${QTY}\\s+(.+)$`, 'i'),
  free: new RegExp(`^((?:${LOOK}\\s+)*)(${FREE})\\s+(.+)$`, 'i'),
  tail: new RegExp(`^(.+?)\\s+${QTY}\\s*((?:${LOOK}\\s*)*)(${UNIT})?$`, 'i'),
  tailX: new RegExp(`^(.+?)\\s+(?:(${NUM})\\s*[x×]|[x×]\\s*(${NUM}))$`, 'i'),
  tailWeight: new RegExp(`^(.+?)\\s+((?:à|á|je)\\s*)?(${NUM})\\s*(${WEIGHT})$`, 'i'),
  tailCan: /^(.+?)\s+(dosen?|becher)$/i,
  percent: /^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(?:%|prozent)(?:\s*fett\S*)?$/i,
  some: /^(ein paar|einige|etwas|ein bisschen|ein wenig|reichlich|n\.\s?b\.|nach bedarf|nach belieben|nach geschmack)\s+(.+)$/i,
  juice: /^((?:saft|abrieb|schale|schalenabrieb|zesten)(?:\s*(?:\/|und|&)\s*(?:saft|abrieb|schale|schalenabrieb|zesten))*)\s+(?:von\s+)?(?=\d|[½¼¾]|halbe|ein)(.+)$/i,
  note: new RegExp(`^${QTY}\\s*((?:${LOOK}\\s*)*)(${UNIT})?$`, 'i'),
  noteFree: new RegExp(`^((?:${LOOK}\\s+)*)(${FREE})$`, 'i'),
  each: new RegExp(`^(${NUM})\\s*(.+)$`, 'i'),
  heap: new RegExp(`^(${PRE}?${NUM}\\s*(?:EL|TL)),\\s*(gestr\\.|gehäuft|geh\\.|gestrichen)\\s`, 'i'),
  frac: new RegExp(`^(\\d+\\s+\\d+\\s*[/⁄]\\s*\\d+|\\d+\\s*[/⁄]\\s*\\d+|\\d*\\s*${F})(?=\\s|$)`),
  amount: new RegExp(`^${QTY}\\s*[x×]?\\s*((?:${LOOK}\\s*)*)(${UNIT})?(?=\\s|$)`, 'i'),
  and: new RegExp(`\\s+(?:und|sowie)\\s+(?=(?:${NUM}|${WORD})(?:\\s|${UNIT}))`, 'i'),
};
// Hier gehört die Zahl zum Namen
const NAMES = /^(?:7\s?up|drei glocken|(?:vier|drei|4|3)[- ]käse|(?:fünf|zwei|5|2|3|10)[- ]minuten|sieben[- ]kräuter|7[- ]kräuter|zwei[- ]komponenten)\b/i;

// „Zwiebel(n)“, „Dose/n“, „Zweig/e“: Einzahl oder Mehrzahl daraus machen
const marks = (s, many) => s.replace(/([a-zäöüß]{2})(?:\(-?(nen|en|er|n|e|s)\)|\/-?(nen|en|er|n|e|s)(?![a-zäöüß]))/gi, (_, a, b, c) => a + (many ? b || c : ''))
  .replace(/([a-zäöüß]{2,})\/([a-zäöüß]{2,})/gi, (all, a, b) => { const u = findUnit(a); return u && u === findUnit(b) ? (many ? b : a) : all; });
// „!/2“ ist ein vertipptes „1/2“
const clean = (s) => String(s || '').replace(/!(?=\s*[/⁄]\s*\d)/g, '1').replace(/(^|\s)(?:hand|hände)\s+voll(?=\s)/gi, '$1Handvoll').replace(/\s+/g, ' ').trim();

// Nur an Kommas trennen, die nicht in einer Zahl oder Klammer stehen („1,5 l Milch, Eier“)
export const splitCommas = (s) => String(s || '').replace(/(\d),(?=\d)/g, '$1\u2063').replace(/\([^)]*\)/g, (p) => p.replace(/,/g, '\u2063')).split(/\s*,\s*/).map((p) => p.replace(/\u2063/g, ',').trim()).filter(Boolean);

// „eine Dose Mais und zwei Becher Joghurt“ → zwei Artikel. „Obst und Gemüse“ bleibt einer
export const splitAnd = (s) => clean(s).split(RE.and).map((p) => p.trim()).filter(Boolean);

// ---------- Notizen ----------
const PREP = /^(?:(?:fein|grob|klein|frisch|frische[rs]?|sehr|gut|leicht)\s+)?(?:gehackt|gewürfelt|geschnitten|gerieben|geraspelt|gepresst|geschält|entkernt|abgetropft|geputzt|gewaschen|gekocht|gemahlen|gesiebt|zerlassen|geschmolzen|weich|kalt|warm|lauwarm|zimmerwarm|geröstet|gestiftelt|halbiert|geviertelt|aufgetaut|getrennt|zerdrückt|gequetscht|laktosefrei|glutenfrei|vegan)(?:e[nrs]?)?$|^(?:aus der|aus dem|in (?:scheiben|würfeln?|ringen?|streifen|stücken?|öl|lake)|zum|zur|nach|oder|davon|ohne|mit|etwas mehr|optional|ggf|evtl|abtropfgewicht|größe|klasse|mindestens|à|je)(?=\s|$|\.)|^in feine\b|^(?:abrieb|schale|saft)(?:\s*(?:und|&|\/)\s*(?:abrieb|schale|saft))+$/i;
export const isAmount = (text) => { const t = marks(clean(text), false); return RE.note.test(t) || RE.noteFree.test(t); };
// Gehört das zum Artikel davor? („1 Dose“, „gehackt“, „aus der Dose“)
export const isNote = (text) => isAmount(text) || PREP.test(clean(text));

// ["1 EL", "gestr. Mehl"] → ["1 EL, gestr. Mehl"], ["400 g Mais", "aus der Dose"] → ["400 g Mais, aus der Dose"]
export function joinNotes(parts, belongs = () => false) {
  const out = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    if (last && (isNote(p) || isAmount(last) || belongs(p, last))) out[out.length - 1] = `${last}, ${p}`;
    else out.push(p);
  }
  return out;
}

// „1/2 l“ → „0,5 l“, „Dose“ → „1 Dose“, alles andere bleibt, wie es ist
function tidyNote(text) {
  const t = marks(clean(text), false);
  let m = t.match(RE.note);
  if (m) return build({ pre: m[1], num: m[2], look: m[3], unit: m[4] })?.spec || text;
  m = t.match(RE.noteFree);
  if (m) { const u = findUnit(m[2]); return u.many !== u.one && m[2].toLowerCase() === u.many.toLowerCase() ? text : ['1', m[1].trim(), u.one].filter(Boolean).join(' '); }
  // „1/2 Packung reicht“: nur den Bruch umschreiben
  return clean(text).replace(RE.frac, (all) => { const n = toNumber(all); return n == null ? all : fmtNumber(n); });
}
// Von Hand geschriebene Beschreibung aufräumen
export const tidySpec = (text) => splitCommas(text).map((p, i) => (i ? p : tidyNote(p))).join(', ');

function lead(text) {
  if (NAMES.test(text)) return null;
  let m = text.match(RE.juice);
  if (m) { const p = lead(m[2].trim()); if (p) return { ...p, spec: `${p.spec}, ${m[1].charAt(0).toUpperCase()}${m[1].slice(1)}` }; }
  m = text.match(RE.some);
  if (m && !/^ein Paar/.test(text)) return { name: m[2], spec: m[1].toLowerCase().replace(/^n\. ?b\.$/, 'n. B.'), max: 1 };
  m = text.match(RE.timesUnit);
  if (m) { const a = build({ num: m[1], x: 'x' }); const b = build({ num: m[2], unit: m[3] }); if (a && b) return { name: m[4], spec: `${a.spec} ${b.spec}`, max: a.max }; }
  m = text.match(RE.times);
  if (m) { const b = build({ num: m[1], x: 'x' }); if (b) return { name: m[2], ...b }; }
  m = text.match(RE.pack);
  if (m) return { name: m[3], spec: m[2] ? `${m[1]}-${m[2].charAt(0).toUpperCase()}${m[2].slice(1).toLowerCase()}` : m[1], max: 2 };
  m = text.match(RE.unit);
  if (m) { const b = build({ pre: m[1], num: m[2], look: m[3], unit: m[4], after: m[5] || '', each: m[6] || '' }); if (b) return { name: m[7], ...b }; }
  m = text.match(RE.size);
  if (m) { const b = build({ pre: m[1], num: m[2], look: m[3] }); if (b) return { name: m[4], ...b }; }
  m = text.match(RE.plain);
  if (m && !/^\d/.test(m[3])) { const b = build({ pre: m[1], num: m[2] }); if (b) return { name: m[3], ...b }; }
  return null;
}
function free(text, isKnown) {
  const m = text.match(RE.free);
  if (!m) return null;
  // „Glas Reiniger“ und „Kopf Salat“ sind ein Wort, „Dose Mais“ und „Becher Joghurt“ nicht
  const joined = `${m[2]}${m[3].charAt(0).toLowerCase()}${m[3].slice(1)}`;
  if (!m[1] && !/^(?:dose|becher|bund)/i.test(m[2]) && isKnown(joined)) return { name: joined, spec: '', max: 1 };
  const u = findUnit(m[2]);
  const plural = u.many !== u.one && m[2].toLowerCase() === u.many.toLowerCase();
  return { name: m[3], spec: [plural ? '' : '1', m[1].trim(), plural ? u.many : u.one].filter(Boolean).join(' '), max: plural ? 2 : 1, unit: u.one };
}
function tail(text, isKnown) {
  let m = text.match(RE.tailX);
  if (m) { const b = build({ num: m[2] || m[3], x: 'x' }); if (b) return { name: m[1], ...b }; }
  m = text.match(RE.tail);
  if (m && !/(?:^|\s)(?:nr|no|typ|type)\.?$/i.test(m[1]) && (m[5] || !/^[a-zäöüß]/i.test(m[3]))) { const b = build({ pre: m[2], num: m[3], look: m[4], unit: m[5] }); if (b) return { name: m[1], ...b }; }
  m = text.match(RE.tailCan);
  if (m && !isKnown(`${m[1]}${m[2].toLowerCase()}`)) return { name: m[1], spec: tidyNote(m[2]), max: 1 };
  return null;
}

// Bei diesen Einheiten ist „1“ wirklich nur eins, bei Bund, Netz oder kg sind es mehrere
const SINGLE = new Set(['Stück', 'Scheibe', 'Zehe', 'Stange', 'Kopf', 'Knolle', 'Kugel', 'Blatt', 'Zweig', 'Stiel', 'Stängel']);
// Text → { name, spec }. isKnown(name) = steht so im Katalog („7 Up“, „Glasreiniger“)
const STARTS = new RegExp(`^(?:${EIN}|${FREE})\\s`, 'i');
export function splitAmount(input, isKnown = () => false) {
  let text = clean(input);
  if (isKnown(text) && !STARTS.test(text) && !RE.tailCan.test(text) && !/[½¼¾⅓⅔⅛⅜⅝⅞,(]/.test(text)) return { name: text, spec: '' };
  // Klammern sind Notizen, außer in „Zwiebel(n)“
  const notes = [];
  text = text.replace(/([a-zäöüß])\((-?(?:nen|en|er|n|e|s))\)/gi, '$1/$2')
    .replace(/\(([^)]*)\)/g, (_, inner) => { if (inner.trim()) notes.push(inner.trim()); return ' '; })
    // „1 EL, gestr. Mehl“ ist eine Angabe
    .replace(RE.heap, '$1 $2 ')
    .replace(/\s+/g, ' ').trim();
  const parts = splitCommas(text);
  const raw = parts.shift() || '';
  const rest = [...parts, ...notes];
  const read = (many) => {
    // „3 Knoblauchzehen“ → Knoblauch · 3 Zehen
    let t = marks(raw, many).replace(/^(.*\S)\s+knoblauchzehen?$/i, (all, q) => (RE.note.test(q) ? `${q} Zehe Knoblauch` : all));
    const extra = [];
    const fat = t.match(RE.percent);
    if (fat) { t = fat[1]; extra.push(`${fmtNumber(toNumber(fat[2]))} %`); }
    const front = lead(t) || free(t, isKnown);
    if (front) {
      // „1 Dose Mais 340 g“
      const more = front.name.match(RE.tailWeight);
      if (more) { front.name = more[1]; const size = `${fmtNumber(toNumber(more[3]))} ${unitWord(more[4], 1)}`; if (more[2]) front.spec += ` à ${size}`; else extra.unshift(size); }
    }
    const hit = front || tail(t, isKnown) || { name: t, spec: '', max: 1 };
    return { ...hit, spec: [hit.spec, ...extra].filter(Boolean).join(', ') };
  };
  // „2 Zwiebel(n)“ → Zwiebeln, „1 Bund Frühlingszwiebel(n)“ und „1 kg Kartoffel(n)“ auch, „1 Zwiebel(n)“ nicht
  let hit = read(false);
  const plural = read(true);
  if (hit.max > 1) hit = plural; else if (hit.unit && !SINGLE.has(hit.unit)) hit = { ...hit, name: plural.name };
  const name = hit.name.trim();
  if (!name) return { name: raw, spec: rest.join(', ') };
  // „Milch, 1/2 l“: steht die Menge erst in der Notiz, wird sie dort aufgeräumt
  const tidy = rest.map((n, i) => (RE.note.test(n) || (!hit.spec && !i) ? tidyNote(n) : n));
  return { name, spec: [hit.spec, ...tidy].filter(Boolean).join(', ') };
}

// Menge aus einer Beschreibung lesen: „1 kleine Dose, gehackt“ → { value: 1, look: 'kleine', unit: 'Dose' }
export function readAmount(spec) {
  const first = splitCommas(clean(spec))[0] || '';
  const m = marks(first, false).match(RE.amount);
  const n = m ? readNumber(m[2]) : null;
  return n ? { value: n.value ?? n.mid, look: m[3].trim(), unit: m[4] ? findUnit(m[4]).one : '', exact: n.value != null && !m[1] && m[0].length === first.length } : null;
}
// Artikel als eine Textzeile, die sich eindeutig wieder lesen lässt: „Kaffeebohnen (0,5 Packung offen)“
export const asLine = (name, spec) => (spec ? `${name} (${String(spec).replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()})` : name);
// ---------- Angebot in der Beschreibung: „1 Dose, Bonduelle Goldmais 1,11 €“ ----------
const NOTE = /^(ab Montag )?(.+?) (?:(\d{1,3},\d\d) €|(mit Bonus))$/;
// → { rest: '1 Dose', note: { product, price, soon, text } | null }
export function readNote(spec) {
  const parts = splitCommas(spec);
  const i = parts.findIndex((p) => NOTE.test(p));
  if (i < 0) return { rest: spec || '', note: null };
  const m = parts[i].match(NOTE);
  return { rest: parts.filter((_, j) => j !== i).join(', '), note: { product: m[2], price: m[3] ? Number(m[3].replace(',', '.')) : null, soon: Boolean(m[1]), text: parts[i] } };
}
// Menge und Angebot zusammen, höchstens 60 Zeichen. Der Preis am Ende bleibt immer stehen
export function withNote(spec, note) {
  const { rest } = readNote(spec);
  if (!note) return rest;
  const room = 60 - (rest ? rest.length + 2 : 0);
  const m = note.match(/^(.*?)( (?:\d{1,3},\d\d €|mit Bonus))$/);
  const short = note.length <= room || !m ? note : `${m[1].slice(0, Math.max(0, room - m[2].length)).trim()}${m[2]}`;
  return short.length > room || short.length < 8 ? rest : [rest, short].filter(Boolean).join(', ');
}

// Zwei Mengen desselben Artikels: „1 Dose“ + „1 Dose“ = „2 Dosen“, sonst „1 Dose + 200 g“
export function addSpecs(a, b) {
  if (!a || !b) return a || b || '';
  const p = readNote(a); const q = readNote(b);
  if (p.note || q.note) return withNote(addSpecs(p.rest, q.rest), (p.note || q.note).text);
  const x = readAmount(a); const y = readAmount(b);
  const whole = (s) => splitCommas(s).length === 1;
  if (x?.exact && y?.exact && whole(a) && whole(b) && x.unit === y.unit && x.look === y.look) { const n = x.value + y.value; return [fmtNumber(n), x.look, x.unit ? unitWord(x.unit, n) : ''].filter(Boolean).join(' '); }
  return a === b ? a : `${a} + ${b}`;
}
