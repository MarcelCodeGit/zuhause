// Zutaten verstehen: „200 g Mehl“, „2 EL Olivenöl“, „1/2 TL Salz“, „3 Zehen Knoblauch“
// → { name, amount, unit, grams } – für Nährwerte, Mengen umrechnen und die Einkaufsliste.
import { parseEntry, norm } from '../shopping/catalog.js';
import { fmtNumber, readAmount, unitWord } from '../shopping/mengen.js';

// Diese Einheiten zählen beim Rechnen wie eine andere
const LIKE = Object.fromEntries(Object.entries({
  Päckchen: 'Packung,Pack,Paket,Pck.,Pkg.,Pkt.,Tüte,Tütchen,Beutel,Karton,Schachtel,Schale,Schälchen,Tube,Rolle,Block', Dose: 'Döschen', Glas: 'Gläschen', Flasche: 'Fläschchen',
  Zweig: 'Stiel,Stängel', Handvoll: 'Beet,Kästchen', Bund: 'Topf', Schuss: 'Tropfen,Spritzer', Msp: 'Messerspitze', Stück: 'Kugel',
}).flatMap(([unit, words]) => words.split(',').map((w) => [w, unit])));
// Einheiten → Gramm (bzw. ml ≈ g). Löffelmaße hängen von der Zutat ab, siehe spoonGrams().
const FIXED_GRAMS = { kg: 1000, g: 1, mg: 0.001, l: 1000, ml: 1, cl: 10, dl: 100, Prise: 0.5, Msp: 0.3, Schuss: 5, Handvoll: 30, Tasse: 150, Zweig: 2, Blatt: 1,
  Tafel: 100, Rippe: 15, Platte: 20, Paar: 100, Laib: 750, Rispe: 400, Streifen: 10, Ring: 10, Portion: 125, cm: 8 };

// Typische Gewichte pro Stück (essbarer Anteil, Richtwerte). Verglichen wird ohne Umlaute, die erste Zeile gewinnt: Genaues zuerst
const PIECE_GRAMS = [
  [/(^| )ei(er)?$|huhnerei/, 60], [/fruhlingszwiebel|lauchzwiebel/, 20], [/silberzwiebel/, 8], [/schalotte/, 25], [/zwiebel/, 80], [/knoblauch/, 4],
  [/(kirsch|cherry|dattel|cocktail) ?tomate/, 15], [/tomate/, 100], [/susskartoffel/, 300], [/knodel|kloss/, 100], [/kartoffel/, 150], [/karotte|mohre/, 80],
  [/mini ?paprika/, 30], [/paprika/, 160], [/(essig|gewurz) ?gurke|cornichon/, 30], [/gurke/, 400], [/zucchini/, 250], [/aubergine/, 300], [/radieschen/, 10],
  [/zitrone/, 100], [/limette/, 60], [/mandarine|clementine/, 60], [/orange/, 180], [/apfel/, 160], [/birne/, 170], [/banane/, 120], [/avocado/, 150], [/mango/, 300], [/ananas/, 800],
  [/wassermelone/, 2000], [/melone/, 800], [/kiwi/, 75], [/pfirsich|nektarine/, 120], [/feige/, 50], [/zwetschge|pflaume|aprikose/, 35], [/dattel/, 8],
  [/veggie ?burger|burger ?patt/, 115], [/burger ?bun|(burger|hot ?dog) ?brotchen/, 60], [/brotchen|semmel$|weckle/, 60], [/brezel|breze|laugenstange/, 90], [/toast/, 25], [/pita/, 80], [/fladenbrot/, 300],
  [/ciabatta|baguette/, 250], [/taco ?shell/, 13], [/tortilla|wrap/, 60], [/naan/, 90], [/lasagneplatte/, 20], [/cannelloni/, 10], [/reispapier/, 10], [/pizzateig/, 400], [/(blatter|flammkuchen|murbe) ?teig/, 270],
  [/(filo|yufka|strudel) ?teig/, 30], [/loffelbiskuit/, 8], [/butterkeks|amarettini/, 5], [/dampfnudel/, 150],
  [/lauch|porree/, 200], [/chili|peperoni/, 15], [/champignon/, 20], [/krauterseitling/, 60], [/fenchel/, 250], [/kohlrabi/, 300], [/pastinake/, 120], [/rote bete/, 120], [/hokkaido|kurbis/, 800],
  [/brokkoli/, 400], [/blumenkohl/, 800], [/pak choi/, 200], [/rosenkohl/, 15], [/kohl$|wirsing/, 1000], [/salat/, 300], [/sellerie/, 500], [/ingwer/, 20],
  [/(hahnchen|puten) ?brust/, 180], [/hahnchen ?schenkel/, 200], [/enten ?brust/, 300], [/bratwurst|bratwurste|salsiccia/, 100], [/wurstchen|wiener/, 50], [/maultasche/, 60], [/camembert|ofenkase/, 250],
  [/mozzarella|burrata/, 125], [/schnitzel/, 150], [/steak/, 200], [/kotelett/, 100], [/forelle/, 300], [/filet/, 150], [/falafel/, 20], [/matjes/, 80],
];
// Inhalt typischer Packungen
const PACK_GRAMS = [
  [/tomate|passiert|pelati/, 400], [/kokosmilch/, 400], [/mais/, 140], [/bohnen|kichererbsen|linsen/, 240], [/thunfisch/, 150],
  [/sahne|schmand|creme|joghurt/, 200], [/quark|frischkase|mascarpone|ricotta/, 250], [/hefe/, 42],
  [/backpulver|natron/, 15], [/vanillezucker/, 8], [/puddingpulver/, 37], [/gelatine/, 9], [/pesto|oliven|kapern/, 190],
];

// Menge aus der Notiz einer Zutat: "200 g" → {amount: 200, unit: 'g', word: 'g'}. word = Einheit, wie sie da steht
function parseAmount(spec) {
  const a = readAmount(spec);
  if (!a) return { amount: null, unit: null, word: '', look: '' };
  return { amount: a.value, unit: a.unit ? LIKE[a.unit] || a.unit : 'Stück', word: a.unit, look: a.look };
}

const pick = (table, key, fallback) => {
  for (const [re, g] of table) if (re.test(key)) return g;
  return fallback;
};
// Ein Esslöffel wiegt je nach Zutat unterschiedlich viel
export function spoonGrams(name) {
  const k = norm(name);
  if (/ol$|oel|^ol |butter|margarine|schmalz/.test(k)) return 12;
  if (/mehl|starke|paniermehl|semmelbrosel|kakao|haferflocken/.test(k)) return 9;
  if (/zucker|salz|honig|sirup/.test(k)) return 15;
  if (/gewurz|pfeffer|paprikapulver|curry|zimt|oregano|krauter/.test(k)) return 3;
  return 14; // Flüssigkeiten, Joghurt, Senf …
}

// Menge in Gramm schätzen (null = unbekannt, z. B. „etwas“)
export function toGrams(name, amount, unit) {
  if (amount == null || !(amount > 0)) return null;
  const key = norm(name);
  if (FIXED_GRAMS[unit] != null) return amount * FIXED_GRAMS[unit];
  if (unit === 'EL') return amount * spoonGrams(name);
  if (unit === 'TL') return amount * spoonGrams(name) / 3;
  if (unit === 'Zehe') return amount * 4;
  if (unit === 'Scheibe') return amount * (/brot|toast/.test(key) ? 45 : 20);
  if (unit === 'Bund') return amount * (/radieschen|mohre|karotte/.test(key) ? 250 : /frühlingszwiebel|fruhlingszwiebel/.test(key) ? 120 : 30);
  if (unit === 'Kopf') return amount * pick([[/salat/, 300], [/brokkoli/, 400], [/blumenkohl/, 800], [/knoblauch/, 50], [/kohl/, 1000]], key, 400);
  if (unit === 'Knolle') return amount * pick([[/knoblauch/, 50], [/sellerie/, 600], [/fenchel/, 250], [/ingwer/, 30]], key, 300);
  if (unit === 'Stange') return amount * pick([[/zimt/, 3], [/vanille/, 3], [/lauch|porree/, 200], [/sellerie/, 50]], key, 100);
  if (unit === 'Würfel') return amount * (/hefe/.test(key) ? 42 : 10);
  if (['Dose', 'Becher', 'Päckchen', 'Glas', 'Flasche', 'Netz'].includes(unit)) return amount * pick(PACK_GRAMS, key, unit === 'Flasche' ? 700 : unit === 'Netz' ? 1000 : 250);
  if (unit === 'Stück' || unit == null) return amount * pick(PIECE_GRAMS, key, 100);
  return null;
}

// Eine Zeile verstehen. Rückgabe: { text, name, spec, amount, unit, word, look, grams }
export function parseIngredient(line) {
  const text = String(line || '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  // Klammern sind meist Hinweise: "1 Zwiebel (rot)", außer in "2 Zwiebel(n)"
  const cleaned = text.replace(/([a-zäöüß])\((-?(?:nen|en|er|n|e|s))\)/gi, '$1/$2').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const { name, spec } = parseEntry(cleaned);
  const { amount, unit, word, look } = parseAmount(spec);
  return { text, name, spec, amount, unit, word, look, grams: toGrams(name, amount, unit) };
}

// Runden, wie man es abmisst: 333 g → 335, 12,4 → 12, 1,48 → 1,5
const round = (n) => { if (n >= 100) return Math.round(n / 5) * 5; if (n >= 10) return Math.round(n); const q = Math.round(n * 4) / 4; return Math.abs(q - n) < 0.05 && q ? q : Math.round(n * 10) / 10 || Math.round(n * 100) / 100; };
const unitOf = (ing, amount) => (ing.word ? unitWord(ing.word, amount) : ing.unit && ing.unit !== 'Stück' ? unitWord(ing.unit, amount) : '');

// Im Rezept darf „1 ½“ stehen, auf der Einkaufsliste wird daraus „1,5“
export function fmtAmount(n) {
  if (n == null) return '';
  const r = round(n);
  const f = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[r % 1];
  return f ? `${Math.floor(r) || ''} ${f}`.trim() : fmtNumber(r);
}
// Mengen für andere Portionen: "200 g" bei 2 → 4 Portionen = "400 g"
export function scaleIngredient(ing, factor) {
  if (!ing || ing.amount == null || factor === 1) return ing?.text || '';
  const n = ing.amount * factor;
  return [fmtAmount(n), ing.look, unitOf(ing, round(n)), ing.name].filter(Boolean).join(' ');
}

// Zutaten mehrerer Rezepte zusammenfassen: gleiche Zutat + gleiche Einheit wird addiert
export function combineIngredients(lists) {
  const map = new Map();
  for (const { ingredients, factor } of lists) {
    for (const raw of ingredients || []) {
      const ing = typeof raw === 'string' ? parseIngredient(raw) : raw;
      if (!ing?.name) continue;
      const key = `${norm(ing.name)}|${ing.unit || ''}`;
      const prev = map.get(key);
      const amount = ing.amount != null ? ing.amount * factor : null;
      if (prev) {
        prev.amount = prev.amount != null && amount != null ? prev.amount + amount : prev.amount ?? amount;
        if (prev.look !== (ing.look || '')) prev.look = '';
      } else map.set(key, { name: ing.name, unit: ing.unit, word: ing.word, look: ing.look || '', amount });
    }
  }
  return [...map.values()].map((x) => (x.amount == null ? x.name : [fmtNumber(round(x.amount)), x.look, unitOf(x, round(x.amount)), x.name].filter(Boolean).join(' ')));
}
