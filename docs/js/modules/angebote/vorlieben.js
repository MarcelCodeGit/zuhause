// Vorlieben und Angebote abgleichen: Was esst ihr, was steht auf der Liste, was ist im Prospekt?
// Rein und ohne Oberfläche. Ohne die Gerichteliste, damit die Einkaufsliste schnell bleibt.
import { norm } from '../shopping/catalog.js';
import { canonical, classify, fits, keysOf } from './waren.js';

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
export function prepare(offers) {
  return (offers || []).map((o) => {
    const names = o.g?.length ? o.g : classify(o.n, o.d || '').names;
    return { ...o, names, keys: keysOf(names), own: keysOf(names, { parents: false }) };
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
    const hits = offers.filter((o) => fits(o.keys, i.name) && !wrongMeat(o, i.name, taste)).sort((a, b) => (a.p ?? 99) - (b.p ?? 99));
    if (!hits.length) continue;
    seen.add(key);
    (i.checked ? often : open).push({ item: i, offers: hits });
  }
  return { open, often };
}

// Für die Kacheln der Einkaufsliste: Name → günstigstes passendes Angebot
export function dealFinder(rows, tasteRaw) {
  const taste = readTaste(tasteRaw);
  const offers = prepare(rows).filter((o) => o.p != null).sort((a, b) => a.p - b.p);
  const memo = new Map();
  return (name) => {
    const k = norm(name);
    if (!memo.has(k)) { const o = offers.find((x) => fits(x.keys, name) && !wrongMeat(x, name, taste)); memo.set(k, o ? { price: euro(o.p), text: [o.n, o.q].filter(Boolean).join(' · ') } : null); }
    return memo.get(k);
  };
}

export const euro = (p) => (p == null ? '' : `${Number(p).toFixed(2).replace('.', ',')} €`);
