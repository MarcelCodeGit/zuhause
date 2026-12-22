// Nährwerttabelle vom Foto lesen: OCR-Text → Werte je 100 g / 100 ml. Rein, ohne Oberfläche.
// Es zählt immer die 100er-Spalte. Häufigster Lesefehler ist „g“ als „9“ (7,0 g → 7,09; 14 g → 149 g).
// Deshalb gibt es je Zahl mehrere Lesarten, und die Gegenrechnung über den Brennwert entscheidet.

const KEYS = [
  ['skip', '(?:davon\\s+)?ges[aä]t+igt\\w*|fetts[aä]u\\w*|saturat\\w*|(?:einfach|mehrfach)\\s*unges\\w*|mehrwertig\\w*|polyole?|st[aä]rke'],
  ['sugar', 'zucker|sugars?|sucres'],
  ['kcal', 'brennwert|energie(?:wert)?|energy'],
  ['fiber', '[bd]?allast\\w*|fibre|fiber'],
  ['protein', '\\w?[il]?wei(?:ß|ss|8|b|l3)(?!\\w)|protein\\w*|prot[eé]ines'],
  ['carbs', '\\w*[ho]?hydrate?\\w*|glucides'],
  ['fat', 'fett(?!s)(?:gehalt)?|\\bfat\\b'],
  ['salt', '\\bsa[lI1]z\\b|\\bsalt\\b'],
  ['skip', 'vitamin\\w*|calcium|natrium|magnesium|eisen|kalium|zutaten|referenz\\w*|portionen'],
];
const KEY_RE = new RegExp(KEYS.map(([, r]) => `(${r})`).join('|'), 'gi');
const MAX = { kcal: 950, protein: 100, carbs: 100, fat: 100, fiber: 100, sugar: 100, salt: 100 };

const clean = (s) => String(s || '')
  .replace(/[|¦<>≤≥~]/g, ' ')
  .replace(/(^|[\s(])[oO](?=[,.][\doO])/g, '$10').replace(/(\d[,.])[oO]/g, '$10')
  .replace(/(\d)[ \t]*[,.][ \t]*(\d)/g, '$1,$2')
  .replace(/(\d,\d)[ \t]+[9q](?=[\s,.;]|$)/g, '$1 g')
  .replace(/(\d)\s*q\b/g, '$1 g');
const num = (t) => Number(String(t).replace(',', '.'));

export function atwater(v) {
  return 4 * (v.protein || 0) + 4 * (v.carbs || 0) + 9 * (v.fat || 0) + 2 * (v.fiber || 0);
}
// Passt der Brennwert zu den Makros? null = nicht prüfbar
export function plausible(v) {
  if (![v.kcal, v.protein, v.carbs, v.fat].every((x) => Number.isFinite(x))) return null;
  if ((v.protein || 0) + (v.carbs || 0) + (v.fat || 0) > 101) return false;
  return Math.abs(atwater(v) - v.kcal) <= Math.max(15, v.kcal * 0.15);
}

// Lesarten einer Zahl, wahrscheinlichste zuerst
function readings(raw, unit, key) {
  const v = num(raw);
  const out = [v];
  if (/9$/.test(raw) && raw.length > 1) {
    const cut = num(raw.slice(0, -1).replace(/,$/, ''));
    const dec = (raw.split(',')[1] || '').length;
    if (dec >= (key === 'salt' ? 3 : 2)) out.unshift(cut); else out.push(cut);
  }
  return out.map((x) => (unit === 'mg' ? x / 1000 : x)).filter((x) => x >= 0 && x <= MAX[key]);
}

// kJ/kcal-Paare erkennt man am Verhältnis 4,184, auch wenn „kJ“ falsch gelesen wurde
function energyPairs(text) {
  const nums = [...text.matchAll(/\d+(?:,\d+)?/g)].map((m) => num(m[0]));
  const out = [];
  for (let i = 0; i + 1 < nums.length; i++) {
    const [a, b] = [nums[i], nums[i + 1]];
    if (a >= 40 && b > 0 && Math.abs(a / b - 4.2) < 0.22 && b <= MAX.kcal) { out.push(b); i++; }
    else if (b >= 40 && a > 0 && Math.abs(b / a - 4.2) < 0.22 && a <= MAX.kcal) { out.push(a); i++; }
  }
  return out;
}

// Welche Spalte gilt je 100 g? Die Portionsgröße verrät es: unter 100 g hat die 100er-Spalte die größeren Werte.
// Der Tabellenkopf allein reicht nicht, weil er oft über zwei Zeilen läuft.
function column(all, pairs) {
  if (pairs.length < 2 || pairs[0] === pairs[1]) return 0;
  const size = [...all.matchAll(/(?:portion|st[uü]ck|scheibe|riegel|glas|becher|=|\()[^\d\n]{0,12}(\d{1,3})\s*(?:g|ml|\)|\n|$)/gi)].map((m) => Number(m[1])).find((x) => x > 0 && x !== 100);
  if (size) return (size < 100) === (pairs[0] > pairs[1]) ? 0 : 1;
  const line = all.split('\n').find((l) => /100\s*(g|ml)/i.test(l) && /portion|st[uü]ck/i.test(l));
  return line && line.search(/portion|st[uü]ck/i) < line.search(/100\s*(g|ml)/i) ? 1 : 0;
}

export function parseLabel(text) {
  const all = clean(text);
  const i100 = all.search(/100\s*(?:g|ml|m1|J9)/i);
  // Text in Abschnitte je Nährstoff zerlegen (klappt bei Tabellen und bei Fließtext)
  const marks = [...all.matchAll(KEY_RE)].map((m) => ({ key: KEYS[m.slice(1).findIndex((x) => x != null)][0], at: m.index, end: m.index + m[0].length }));
  const pairs = energyPairs(all.slice(0, marks.find((m) => ['fat', 'carbs', 'protein'].includes(m.key))?.at ?? all.length));
  const col = column(all, pairs);
  const cand = {};
  marks.forEach((m, i) => {
    if (m.key === 'skip' || m.key === 'kcal' || cand[m.key]) return;
    const seg = all.slice(m.end, marks[i + 1]?.at ?? m.end + 60).replace(/(?:je|pro|per)?\s*100\s*(?:g|ml)\b/gi, ' ');
    const toks = [...seg.matchAll(/(\d+(?:,\d+)?)\s*(mg\b|g\b|%)?/g)].filter((t) => t[2] !== '%').map((t) => readings(t[1], t[2], m.key));
    const pick = toks[col]?.length ? toks[col] : toks[0];
    if (pick?.length) cand[m.key] = pick;
  });

  // Brennwert: erst kJ/kcal-Paare, dann „… kcal“, zuletzt aus kJ
  const kcalWords = [...all.matchAll(/(\d+(?:,\d+)?)\s*k\s?c[ao][l1I]/gi)].map((m) => num(m[1])).filter((x) => x <= MAX.kcal);
  const kjs = [...all.matchAll(/(\d+(?:,\d+)?)\s*k\s?[jJ]/g)].map((m) => Math.round(num(m[1]) / 4.184)).filter((x) => x <= MAX.kcal);
  const kcals = [pairs[col] ?? pairs[0], kcalWords[col] ?? kcalWords[0], kjs[col] ?? kjs[0]].filter((x) => x != null);

  const opt = (k) => (cand[k]?.length ? cand[k] : [null]);
  let best = null;
  (kcals.length ? kcals : [null]).forEach((kcal, a) => opt('protein').forEach((protein, b) => opt('carbs').forEach((carbs, c) => opt('fat').forEach((fat, d) => {
    const v = { kcal, protein, carbs, fat, fiber: cand.fiber?.find((x) => x <= 50) ?? null };
    const full = [kcal, protein, carbs, fat].every((x) => x != null);
    const err = (full ? Math.abs(atwater(v) - kcal) : 0) + 4 * (a + b + c + d);
    if (!best || err < best.err) best = { v, err };
  }))));
  const v = best.v;
  const res = {
    ...v,
    sugar: opt('sugar').find((x) => x != null && (v.carbs == null || x <= v.carbs + 0.5)) ?? null,
    salt: cand.salt?.[0] ?? null,
  };
  const found = ['kcal', 'protein', 'carbs', 'fat'].filter((k) => res[k] != null).length;
  return { ...res, found, per: /100\s*ml/i.test(all) && !/100\s*g\b/i.test(all) ? 'ml' : 'g', has100: i100 > -1, ok: plausible(res) };
}
