// Vorlieben und Angebote abgleichen: Was esst ihr, was steht auf der Liste, was ist im Prospekt?
// Rein und ohne Oberfläche. Ohne die Gerichteliste, damit die Einkaufsliste schnell bleibt.
import { norm } from '../shopping/catalog.js';
import { canonical, classify, fits, keysOf } from './waren.js';
import { brandIn, productFor } from './marke.js';
import { readNote } from '../shopping/mengen.js';

export const ZIELE = { g: 'Günstig', e: 'Viel Eiweiß', l: 'Leicht', s: 'Schnell' };
export const ZEITEN = [20, 30, 45, 90];
// Was an Fleisch und Fisch auf den Tisch darf. Alles, was nicht gewählt ist, ist gesperrt (nicht nur weiter hinten).
export const SORTEN = {
  hack: 'Rinderhack', rohschinken: 'Serrano & Parmaschinken', salami: 'Salami', gefluegel: 'Hähnchen & Pute', rind: 'Rind (Steak, Gulasch)',
  schwein: 'Schwein & gemischtes Hack', wurst: 'Würstchen & Wurst', kochschinken: 'Kochschinken', speck: 'Speck & Bacon', lamm: 'Lamm & Wild', fisch: 'Fisch', meer: 'Meeresfrüchte',
};
// Wie oft Hackgerichte in einer Wochenauswahl: [mindestens, höchstens]
export const HACK = { selten: [0, 1], mittel: [1, 2], oft: [2, 3] };
export const HACK_TEXT = { selten: 'Selten', mittel: '1–2 Mal', oft: '2–3 Mal' };
// Häkchen bei den Gerichten: Was soll oben stehen? Nichts gewählt = bunte Mischung nach Geschmack, Vorrat und Angebot
export const OBEN = { rabatt: 'Viel Rabatt', bonus: 'Viel REWE Bonus', beides: 'Rabatt und Bonus zugleich' };
// fleisch: null = noch nichts gewählt (alles erlaubt), [] = ohne Fleisch und Fisch
export const LEER = { fleisch: null, hack: 'mittel', nicht: [], text: '', kueche: [], zeit: 45, ziele: [], nie: [], gern: [], oben: [] };

// ---------- Was steckt in einer Zutat? (für „Das essen wir nicht“ und Allergien) ----------
const TIER = Object.keys(SORTEN);
const VEGGIE = /vegan|veggie|vegetarisch|pflanzlich|green ?force|like meat|garden gourmet|beyond meat|planted|soja ?hack|gemuse ?(dumpling|frikadelle|schnitzel|wurst|maultasche)/;
const ROH = /serrano|parma|prosciutto|san daniele|roh ?schinken|roher schinken|jamon/;
const RAUCH = /schwarzwalder|katen ?schinken|land ?schinken|lachs ?schinken|raucher ?schinken|nuss ?schinken|schinken ?(wurfel|speck)/;
const MERKMALE = [
  ['hack', 'Rinderhack', /rinder ?hack|hackfleisch(?!.*(gemischt|schwein|pute|lamm|halb))|\bhack\b(?!.*(gemischt|schwein|pute|lamm|halb))|gehacktes|burger ?patt/, /gemischt|schwein|pute|hahnchen|chicken|lamm|halb und halb/],
  ['rind', 'Rind', /\brind(?!e\b|er ?hack)|steak|gulasch|roastbeef|suppenfleisch|tafelspitz|kalb|entrecote|\bribs?\b|wagyu|tomahawk|pastrami|teres major|bresaola|beef/, /hack|burger ?patt|wild|schwein|pute|hahnchen|nacken|lachs|salami|gemuse/],
  ['gefluegel', 'Geflügel', /hahnchen|huhn(er)?|\bpute|puten|truthahn|\bente(n|\b)|\bgans\b|ganse|chicken|geflugel|crispy chick/],
  ['schwein', 'Schwein', /schwein|gemischtes? hack|hackfleisch.*(gemischt|halb)|\bmett\b|zwiebelmett|kassler|kasseler|gyros(?! gewurz)|spareribs|schnitzel(?!.*(pute|hahnchen))|geschnetzeltes|krusten ?braten|leberkas|maultasche|haxe|nacken|bauchfleisch|cordon|porchetta|pulled/, /pute|hahnchen|geflugel|sellerie|kohlrabi|rinderhackfleisch|rinder|kalb/],
  ['wurst', 'Wurst', /wurst(?!.*kase)|wurstchen|chorizo|salsiccia|krakauer|cabanossi|merguez|frankfurter|\bwiener|saiten|aufschnitt|mortadella|lyoner|leberkas|landjager|hot dog/, /salami|rolls|brot|buns/],
  ['salami', 'Salami', /salami/],
  ['rohschinken', 'Roher Schinken', ROH],
  ['speck', 'Speck', /\bspeck|bauch ?speck|bacon|pancetta|guanciale/, /speck ?(bohne|stein)/],
  ['speck', 'Speck', RAUCH],
  ['kochschinken', 'Kochschinken', /schinken/, new RegExp(`${ROH.source}|${RAUCH.source}|wurst`)],
  ['lamm', 'Lamm & Wild', /\blamm|wild ?(schwein|gulasch|fleisch)|hirsch|\breh(\b|keule|rucken)/],
  ['fisch', 'Fisch', /lachs(?! ?schinken)|kabeljau|forelle|thunfisch|fisch|matjes|hering|zander|seelachs|sardelle|scholle|dorade|makrele|kaviar|surimi/],
  ['worcester', 'Worcestersauce', /worcester/],
  ['meer', 'Meeresfrüchte', /garnele|shrimp|muschel|tintenfisch|krabbe|scampi|austernsauce|calamari|meeresfruchte|hummer/],
  ['pilze', 'Pilze', /pilz|champignon|pfifferling|krauterseitling|shiitake/],
  ['zwiebel', 'Zwiebeln', /zwiebel|schalotte|lauch|porree/],
  ['knoblauch', 'Knoblauch', /knoblauch|tzatziki|aioli/],
  ['tomate', 'Tomaten', /tomate|passata|pomodor/],
  ['paprika', 'Paprika', /paprika(?!pulver)/],
  ['aubergine', 'Aubergine', /aubergine/],
  ['zucchini', 'Zucchini', /zucchini/],
  ['spinat', 'Spinat', /spinat|mangold/],
  ['kohl', 'Kohl', /(?<!blumen)kohl(?!rabi)|wirsing|sauerkraut|krautsalat|pak choi/],
  ['blumenkohl', 'Blumenkohl & Brokkoli', /blumenkohl|brokkoli|romanesco/],
  ['huelsen', 'Linsen & Bohnen', /linsen|bohne|kichererbse|hummus|falafel|edamame/],
  ['oliven', 'Oliven', /oliven(?!ol)|tapenade/],
  ['kaese', 'Käse', /kase|feta|mozzarella|parmesan|gouda|cheddar|halloumi|ricotta|mascarpone|pecorino|gorgonzola|camembert|raclette|burrata/],
  ['ei', 'Eier', /\bei(er)?\b|mayonnaise|remoulade|aioli|spatzle|pfannkuchen|maultasche|loffelbiskuit|cantuccini|amarettini|eierlikor/],
  ['milch', 'Milch & Laktose', /(?<!kokos|hafer|mandel|soja|reis|butter)milch(?!reis)|buttermilch|milchreis|sahne|butter(?!nut)(?<!erdnussbutter)|joghurt|quark|schmand|creme fraiche|skyr|kase|feta|mozzarella|parmesan|gouda|cheddar|halloumi|ricotta|mascarpone|pecorino|camembert|raclette|tzatziki|pesto|burrata|remoulade|manchego|gorgonzola|\beis\b|vanilleeis|vanillesosse|schokolade|schokotropfen|nougat|\bkekse\b|spekulatius/],
  ['gluten', 'Gluten', /nudel(?!n? aus)|spaghetti|penne|rigatoni|fusilli|farfalle|tagliatelle|linguine|makkaroni|bucatini|lasagne|tortell|gnocchi|spatzle|maultasche|schupfnudel|couscous|bulgur|brot|brotchen|toast|baguette|wraps|buns|mehl|teig|semmel|knodel|ramen|backfisch|fischstabchen|falafel|sojasauce|dunkles|croutons|zwieback|ciabatta|griess|haferflocken|musli|granola|cracker|pumpernickel|laugen|naan|kekse|loffelbiskuit|cantuccini|amarettini|spekulatius|\bmiso/],
  ['nuss', 'Nüsse', /(?<!muskat)nuss(?!butter)|mandel|cashew|pistazie|pesto|marzipan|nougat|cantuccini|amarettini|spekulatius|granola/],
  ['erdnuss', 'Erdnüsse', /erdnuss|sate/],
  ['soja', 'Soja', /soja|tofu|edamame|miso|teriyaki|worcester/],
  ['sesam', 'Sesam', /sesam|tahini|hummus|falafel|burger buns|za atar/],
  ['sellerie', 'Sellerie', /sellerie|suppengrun|bruhe|fond$/],
  ['senf', 'Senf', /senf|mayonnaise|remoulade/],
  ['kokos', 'Kokos', /kokos/],
  ['koriander', 'Koriander', /koriander/],
  ['scharf', 'Scharf', /chili|currypaste|jalapeno|sriracha|cayenne|sambal/],
  ['alkohol', 'Alkohol beim Kochen', /weisswein|rotwein|\bbier\b|dunkles/],
];
export const MERKMAL = Object.fromEntries(MERKMALE.map(([id, label]) => [id, label]));
export const NICHT = ['pilze', 'zwiebel', 'knoblauch', 'tomate', 'paprika', 'aubergine', 'zucchini', 'spinat', 'kohl', 'blumenkohl', 'huelsen', 'oliven', 'kaese', 'kokos', 'scharf', 'alkohol'];
export const ALLERGIE = ['milch', 'gluten', 'ei', 'nuss', 'erdnuss', 'soja', 'sesam', 'sellerie', 'senf'];

const traitCache = new Map();
export function traits(name) {
  const k = norm(name);
  let t = traitCache.get(k);
  if (!t) {
    const veggie = VEGGIE.test(k);
    t = [...new Set(MERKMALE.filter(([id, , re, not]) => re.test(k) && !not?.test(k) && !(veggie && TIER.includes(id))).map(([id]) => id))];
    traitCache.set(k, t);
  }
  return t;
}

// ---------- Vorlieben ----------
export function readTaste(raw) {
  const p = { ...LEER, ...(raw && typeof raw === 'object' ? raw : {}) };
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
  return {
    ...p, fleisch: Array.isArray(p.fleisch) ? list(p.fleisch).filter((x) => SORTEN[x]) : null, hack: HACK[p.hack] ? p.hack : 'mittel',
    nicht: list(p.nicht), kueche: list(p.kueche), ziele: list(p.ziele), nie: list(p.nie), gern: list(p.gern), oben: list(p.oben).filter((x) => OBEN[x]), text: String(p.text || ''), zeit: Number(p.zeit) || LEER.zeit,
  };
}
export const tasteIsSet = (raw) => Boolean(raw && typeof raw === 'object' && raw.fertig);

// Gesperrte Fleisch- oder Fischsorte in einem Text („Hähnchenbrust“ → „gefluegel“), sonst null
export const badMeat = (set, taste) => (taste.fleisch ? TIER.find((t) => set.has(t) && !taste.fleisch.includes(t)) || null : null);
// Passt ein Angebot nicht zu euch? Prüft Fleisch, Fisch und „mögen wir nicht“
export function offerBlocked(offer, taste) {
  const set = new Set([...traits(offer.n), ...traits(offer.d || '')]);
  return badMeat(set, taste) || taste.nicht.find((t) => set.has(t) && NICHT.includes(t)) || null;
}
// „Hackfleisch“ auf der Liste, gemischtes Hack im Angebot, ihr esst aber nur Rind → passt nicht.
// Steht ausdrücklich „Lachs“ auf der Liste, zählt das Lachs-Angebot trotzdem.
const wrongMeat = (o, name, taste) => { const bad = badMeat(new Set(traits(o.n)), taste); return Boolean(bad) && !traits(name).includes(bad); };
// ---------- Angebote vorbereiten ----------
// Grundpreis zum Vergleichen, aus „1 kg = 10.60“ oder aus „je 150-g-Pckg.“. null = lässt sich nicht berechnen
const num = (t) => Number(String(t).replace(',', '.'));
const SIZE = { kg: ['kg', 1], g: ['kg', 0.001], l: ['Liter', 1], ml: ['Liter', 0.001], cl: ['Liter', 0.01], wl: ['Wäsche', 1], st: ['Stück', 1], 'stück': ['Stück', 1], rollen: ['Rolle', 1] };
export function baseOf({ p, u, q }) {
  if (p == null) return null;
  let m = String(u || '').match(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l|WL|St)\.?\s*=\s*(\d+(?:[.,]\d+)?)/i);
  if (m) { const [unit, f] = SIZE[m[2].toLowerCase()]; return { unit, price: num(m[3]) / (num(m[1]) * f) }; }
  m = String(q || '').match(/(?:(\d+)\s*x\s*)?(\d+(?:[.,]\d+)?)[\s-]*(kg|g|ml|cl|l|WL|St|Stück|Rollen)(?![a-zäöüß])/i);
  if (m) { const [unit, f] = SIZE[m[3].toLowerCase()]; const amount = (Number(m[1]) || 1) * num(m[2]) * f; return amount > 0 ? { unit, price: p / amount } : null; }
  return /^je (St|Stück)\b/i.test(q || '') ? { unit: 'Stück', price: p } : null;
}
// Günstigstes zuerst: nach Grundpreis, wenn er sich vergleichen lässt, sonst nach Preis. Ohne Preis ans Ende
export function byPrice(list) {
  const count = {};
  for (const o of list) if (o.base) count[o.base.unit] = (count[o.base.unit] || 0) + 1;
  const unit = Object.keys(count).filter((k) => count[k] > 1).sort((a, b) => count[b] - count[a])[0];
  const rank = (o) => (o.p == null ? 2 : unit && o.base?.unit !== unit ? 1 : 0);
  return [...list].sort((a, b) => rank(a) - rank(b) || (unit && rank(a) === 0 ? a.base.price - b.base.price : 0) || (a.p ?? 99) - (b.p ?? 99));
}
export function prepare(offers) {
  return (offers || []).map((o) => {
    const names = o.g?.length ? o.g : classify(o.n, o.d || '').names;
    return { ...o, names, keys: keysOf(names), own: keysOf(names, { parents: false }), base: baseOf(o) };
  });
}

// ---------- Einkaufsliste und Angebote ----------
// items: { name, checked, deleted, buy_count }. Rückgabe: was offen ist und passt, was ihr oft kauft und passt
export function matchList(offers, items, tasteRaw = null) {
  const taste = readTaste(tasteRaw);
  const open = [];
  const often = [];
  const seen = new Set();
  const live = items.filter((i) => !i.deleted);
  const openKeys = new Set(live.filter((i) => !i.checked).map((i) => canonical(i.name) || norm(i.name)));
  for (const i of [...live].sort((a, b) => a.checked - b.checked || (b.buy_count || 0) - (a.buy_count || 0))) {
    const key = canonical(i.name) || norm(i.name);
    if (seen.has(key) || (i.checked && ((i.buy_count || 0) < 2 || openKeys.has(key)))) continue;
    const hits = byPrice(offers.filter((o) => fits(o.keys, i.name) && !wrongMeat(o, i.name, taste)));
    if (!hits.length) continue;
    seen.add(key);
    (i.checked ? often : open).push({ item: i, offers: hits });
  }
  return { open, often };
}

// Ein Angebot, wie es an einem Artikel steht
export function dealOf(o, name, { soon = false } = {}) {
  const product = productFor(o, name);
  return { offer: o, key: `${norm(product || o.n)}|${o.p ?? ''}`, name: String(o.n).split(/ oder /)[0], product, p: o.p ?? null, price: o.p != null ? euro(o.p) : '', bonus: o.b ? euro(o.b) : '', size: o.q || '', base: o.base ? `${euro(o.base.price)} pro ${o.base.unit}` : '', text: [o.n, o.q].filter(Boolean).join(' · '), note: offerNote(o, name, { soon }) };
}
// Alle passenden Angebote, günstigstes zuerst, jedes Produkt einmal
export function dealsFrom(list, name, opts) {
  const seen = new Set();
  return byPrice(list).map((o) => dealOf(o, name, opts)).filter((d) => !seen.has(d.key) && seen.add(d.key));
}

// Für die Einkaufsliste: forItem(Name, Beschreibung) → { list, current, soon }. current = notierte Marke, solange sie gilt, sonst das günstigste.
// Steht eine Marke von Hand in der Beschreibung („Barilla“), zählen nur Angebote dieser Marke.
// state(note) → 'now' | 'next' | 'old': gilt das notierte Angebot gerade, erst nächste Woche oder nicht mehr?
export function dealFinder(rows, tasteRaw, later = []) {
  const taste = readTaste(tasteRaw);
  const usable = (list) => prepare(list).filter((o) => o.p != null || o.b);
  const now = usable(rows);
  const next = usable(later);
  const memo = new Map();
  // „Bonduelle Kidney Bohnen 1,11 €“ gehört zu „Bonduelle Goldmais oder Kidney Bohnen“ für 1,11 €
  const noted = (list, note) => { const words = norm(note.product).split(' '); return list.find((o) => { const have = norm(o.n).split(' '); return (note.price == null ? Boolean(o.b) : o.p === note.price) && words.every((w) => have.some((x) => x.startsWith(w))); }); };
  const state = (note) => (noted(now, note) ? 'now' : noted(next, note) ? 'next' : 'old');
  function forItem(name, spec = '') {
    const k = `${norm(name)}|${spec}`;
    if (memo.has(k)) return memo.get(k);
    const { rest, note } = readNote(spec);
    const soon = Boolean(note) && state(note) === 'next';
    const source = soon ? next : now;
    const brand = brandIn(rest);
    const fit = source.filter((x) => fits(x.keys, name) && !wrongMeat(x, name, taste) && (!brand || norm(x.n).includes(brand)));
    const mine = note ? noted(source, note) : null;
    const list = dealsFrom(mine && !fit.includes(mine) ? [...fit, mine] : fit, name, { soon });
    const out = { list, soon, current: (mine && list.find((d) => d.key === dealOf(mine, name).key)) || list[0] || null };
    memo.set(k, out);
    return out;
  }
  return { forItem, state, find: (name, rest = '') => forItem(name, rest).current };
}
// Notiz für die Einkaufsliste: „Bonduelle Goldmais 1,11 €“, für den nächsten Prospekt mit „ab Montag“
export function offerNote(o, name = '', { soon = false } = {}) {
  const product = productFor(o, name) || String(o.n).split(/ oder /)[0].replace(/,(?!\d)/g, ' ').trim();
  return `${soon ? 'ab Montag ' : ''}${product} ${o.p != null ? euro(o.p) : 'mit Bonus'}`;
}

export const euro = (p) => (p == null ? '' : `${Number(p).toFixed(2).replace('.', ',')} €`);
