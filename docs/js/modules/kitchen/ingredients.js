// Zutaten verstehen: „200 g Mehl“, „2 EL Olivenöl“, „1/2 TL Salz“, „3 Zehen Knoblauch“
// → { name, amount, unit, grams } – für Nährwerte, Mengen umrechnen und die Einkaufsliste.
import { parseEntry, norm } from '../shopping/catalog.js';

// Einheiten → Gramm (bzw. ml ≈ g). Löffelmaße hängen von der Zutat ab, siehe spoonGrams().
const UNIT_ALIASES = [
  [/^(kg|kilo|kilogramm)$/, 'kg'], [/^(g|gr|gramm)$/, 'g'], [/^(mg)$/, 'mg'],
  [/^(l|liter)$/, 'l'], [/^(ml|milliliter)$/, 'ml'], [/^(cl)$/, 'cl'], [/^(dl)$/, 'dl'],
  [/^(el|essl\.?|esslöffel)$/, 'EL'], [/^(tl|teel\.?|teelöffel)$/, 'TL'],
  [/^(prise|prisen)$/, 'Prise'], [/^(msp\.?|messerspitzen?)$/, 'Msp'],
  [/^(stk\.?|stück|st\.?|x)$/, 'Stück'], [/^(zehen?)$/, 'Zehe'], [/^(scheiben?)$/, 'Scheibe'],
  [/^(dosen?)$/, 'Dose'], [/^(becher)$/, 'Becher'], [/^(bund)$/, 'Bund'], [/^(päckchen|pck\.?|pkg\.?|pkt\.?|packung(en)?|pack)$/, 'Päckchen'],
  [/^(glas|gläser)$/, 'Glas'], [/^(tassen?)$/, 'Tasse'], [/^(handvoll)$/, 'Handvoll'], [/^(stangen?)$/, 'Stange'],
  [/^(stiele?|zweige?)$/, 'Zweig'], [/^(blätter|blatt)$/, 'Blatt'], [/^(köpfe?|kopf)$/, 'Kopf'], [/^(knollen?)$/, 'Knolle'],
  [/^(würfel)$/, 'Würfel'], [/^(tropfen|spritzer|schuss)$/, 'Schuss'], [/^(netz)$/, 'Netz'], [/^(flaschen?)$/, 'Flasche'],
];
const FIXED_GRAMS = { kg: 1000, g: 1, mg: 0.001, l: 1000, ml: 1, cl: 10, dl: 100, Prise: 0.5, Msp: 0.3, Schuss: 5, Handvoll: 30, Tasse: 150, Zweig: 2, Blatt: 1 };

// Typische Gewichte pro Stück (essbarer Anteil, Richtwerte)
const PIECE_GRAMS = [
  [/(^| )ei(er)?$|hühnerei/, 60], [/zwiebel/, 80], [/schalotte/, 25], [/knoblauch/, 4], [/tomate/, 100], [/kirschtomate|cherrytomate|datteltomate/, 15],
  [/kartoffel/, 150], [/süßkartoffel|susskartoffel/, 300], [/karotte|möhre|mohre/, 80], [/paprika/, 160], [/gurke/, 400], [/zucchini/, 250], [/aubergine/, 300],
  [/zitrone/, 100], [/limette/, 60], [/orange/, 180], [/apfel|äpfel|apfel/, 160], [/birne/, 170], [/banane/, 120], [/avocado/, 150], [/mango/, 300],
  [/brötchen|semmel|weckle/, 60], [/brezel|breze/, 90], [/toast/, 25], [/tortilla|wrap/, 60], [/burger ?bun|burgerbrötchen/, 70],
  [/frühlingszwiebel|lauchzwiebel/, 20], [/lauch|porree/, 200], [/chili|peperoni/, 15], [/champignon/, 20], [/fenchel/, 250], [/kohlrabi/, 300],
  [/brokkoli/, 400], [/blumenkohl/, 800], [/salat|kopfsalat/, 300], [/sellerie/, 500], [/ingwer/, 20], [/hähnchenbrust|hahnchenbrust/, 180],
  [/würstchen|wurstchen|wiener/, 50], [/bratwurst|salsiccia/, 100], [/maultasche/, 60], [/mozzarella|burrata/, 125], [/schnitzel/, 150], [/steak/, 200],
];
// Inhalt typischer Packungen
const PACK_GRAMS = [
  [/tomate|passiert|pelati/, 400], [/kokosmilch/, 400], [/mais/, 140], [/bohnen|kichererbsen|linsen/, 240], [/thunfisch/, 150],
  [/sahne|schmand|crème|creme|saure sahne|joghurt/, 200], [/quark|frischkäse|mascarpone|ricotta/, 250], [/hefe/, 42],
  [/backpulver|natron/, 15], [/vanillezucker/, 8], [/puddingpulver/, 37], [/gelatine/, 9], [/pesto|oliven|kapern/, 190],
];

export function normalizeUnit(word) {
  const w = String(word || '').toLowerCase().replace(/\.$/, '');
  for (const [re, unit] of UNIT_ALIASES) if (re.test(w) || re.test(`${w}.`)) return unit;
  return null;
}

// "1/2", "½", "1 ½", "2-3", "1,5" → Zahl
export function parseNumber(text) {
  const t = String(text || '').trim().replace(/^ca\.?\s*/i, '');
  const frac = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
  let m = t.match(/^(\d+)\s*([½¼¾⅓⅔])$/);
  if (m) return Number(m[1]) + frac[m[2]];
  if (frac[t] != null) return frac[t];
  m = t.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (m) return Number(m[2]) ? Number(m[1]) / Number(m[2]) : null;
  m = t.match(/^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)$/);
  if (m) return (Number(m[1].replace(',', '.')) + Number(m[2].replace(',', '.'))) / 2;
  m = t.match(/^\d+(?:[.,]\d+)?$/);
  return m ? Number(t.replace(',', '.')) : null;
}

// Menge aus der Notiz einer Zutat: "200 g" → {amount: 200, unit: 'g'}
export function parseAmount(spec) {
  const s = String(spec || '').trim();
  if (!s) return { amount: null, unit: null };
  const m = s.match(/^(ca\.?\s*)?((?:\d+\s*[½¼¾⅓⅔])|[½¼¾⅓⅔]|\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?)\s*([a-zäöüß.]+)?/i);
  if (!m) return { amount: null, unit: null };
  const amount = parseNumber(m[2]);
  const unit = m[3] ? normalizeUnit(m[3]) || null : null;
  return { amount, unit: unit || (m[3] ? null : 'Stück') };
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

// Eine Zeile verstehen. Rückgabe: { text, name, spec, amount, unit, grams }
export function parseIngredient(line) {
  const text = String(line || '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  // Klammern sind meist Hinweise: "1 Zwiebel (rot)"
  const cleaned = text.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const { name, spec } = parseEntry(cleaned);
  const first = spec.split(',')[0].trim();
  const { amount, unit } = parseAmount(first);
  return { text, name, spec, amount, unit, grams: toGrams(name, amount, unit) };
}

// Mengen für andere Portionen: "200 g" bei 2 → 4 Portionen = "400 g"
export function fmtAmount(n) {
  if (n == null) return '';
  if (n >= 100) return String(Math.round(n / 5) * 5);
  if (n >= 10) return String(Math.round(n));
  const r = Math.round(n * 4) / 4;
  const whole = Math.floor(r);
  const rest = r - whole;
  const f = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[rest];
  if (f) return whole ? `${whole} ${f}` : f;
  return String(Math.round(n * 10) / 10).replace('.', ',');
}
export function scaleIngredient(ing, factor) {
  if (!ing || ing.amount == null || factor === 1) return ing?.text || '';
  const unitText = ing.unit && ing.unit !== 'Stück' ? ` ${ing.unit}` : '';
  return `${fmtAmount(ing.amount * factor)}${unitText} ${ing.name}`.trim();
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
      if (prev) prev.amount = prev.amount != null && amount != null ? prev.amount + amount : prev.amount ?? amount;
      else map.set(key, { name: ing.name, unit: ing.unit, amount });
    }
  }
  return [...map.values()].map((x) => (x.amount != null ? `${fmtAmount(x.amount)}${x.unit && x.unit !== 'Stück' ? ` ${x.unit}` : ''} ${x.name}` : x.name));
}
