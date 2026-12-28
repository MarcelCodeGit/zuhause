// Gerichte vorschlagen: Was ist im Angebot, was mögt ihr, was liegt noch im Vorrat?
// Rein und ohne Oberfläche, feste Regeln statt KI: gleiche Woche + gleiche Angaben = gleiche Vorschläge.
import { norm } from '../shopping/catalog.js';
import { parseIngredient } from '../kitchen/ingredients.js';
import { LISTE } from './gerichte-liste.js';
import { canonical, classify, fits, fitsDish, keysOf } from './waren.js';
import { badMeat, euro, HACK, LEER, matchList, offerBlocked, readTaste, traits } from './vorlieben.js';
export * from './vorlieben.js';
export { fits, keysOf };

export const KUECHEN = {
  de: 'Deutsch', it: 'Italienisch', as: 'Asiatisch', gr: 'Griechisch', mx: 'Mexikanisch', us: 'Burger & Co.',
  or: 'Orientalisch', in: 'Indisch', fr: 'Französisch', es: 'Spanisch', sk: 'Nordisch',
};
// ---------- Gerichte lesen ----------
const slug = (s) => norm(s).replace(/ /g, '-');
const STAPLE = /^(salz|pfeffer|ol|olivenol|sonnenblumenol|zucker|wasser|essig|mehl|speisestarke|butter|knoblauch|zwiebeln?|brauner zucker|puderzucker|vanillezucker)$/;

function finish(d) {
  for (const i of d.ingredients) {
    i.key = canonical(i.name) || norm(i.name);
    i.raw = norm(i.name);
    i.staple = STAPLE.test(i.key);
  }
  d.traits = new Set(d.ingredients.flatMap((i) => traits(i.name)));
  d.first = d.ingredients.find((i) => i.main)?.key || d.ingredients[0]?.key || '';
  const base = d.ingredients.map((i) => i.key).join(' ');
  d.side = /nudel|spaghetti|penne|rigatoni|fusilli|farfalle|tagliatelle|linguine|makkaroni|bucatini|lasagne|ramen/.test(base) ? 'nudeln' : /reis/.test(base) ? 'reis' : /kartoffel|rosti|pommes|gnocchi|knodel/.test(base) ? 'kartoffeln' : /wraps|taco|buns|brot|baguette|teig/.test(base) ? 'brot' : '';
  return d;
}

export const GERICHTE = LISTE.split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
  const [title, emoji, minutes, cuisine, flags, ingredients, steps, months] = line.split('|');
  return finish({
    id: slug(title), title, emoji, minutes: Number(minutes), cuisine, flags: new Set(flags), servings: 2,
    ingredients: ingredients.split(';').map((t) => { const main = t.startsWith('*'); const p = parseIngredient(main ? t.slice(1) : t); return { text: p.text, name: p.name, main }; }),
    steps: steps.split('/').map((s) => s.trim()),
    months: months ? months.split('-').map(Number) : null,
  });
});
const BY_ID = new Map(GERICHTE.map((d) => [d.id, d]));
export const gericht = (id) => BY_ID.get(id) || null;

// Eigenes Rezept aus der Küche in dieselbe Form bringen
export function fromRecipe(r) {
  const parsed = (r.ingredients || []).map((x) => (typeof x === 'string' ? parseIngredient(x) : x)).filter((i) => i?.name);
  const list = parsed.map((p) => ({ text: p.text || p.name, name: p.name, grams: p.grams || 0, main: false }));
  const weight = (i) => { const c = classify(i.name).category; return ['fleisch', 'obst-gemuese', 'vorrat', 'kuehl', 'tk'].includes(c) && !STAPLE.test(canonical(i.name) || '') ? (c === 'fleisch' ? 1000 : 0) + i.grams : 0; };
  for (const i of [...list].sort((a, b) => weight(b) - weight(a)).slice(0, 3)) if (weight(i) > 0) i.main = true;
  return finish({
    id: `r:${r.id}`, recipeId: r.id, own: true, favorite: Boolean(r.favorite), title: r.title, emoji: '', minutes: Number(r.minutes) || 35, cuisine: null, flags: new Set(),
    servings: r.servings || 2, ingredients: list, steps: r.steps || [], months: null, tags: r.tags || [],
  });
}

export const isHack = (dish) => dish.traits.has('hack');

// Darf das Gericht auf den Tisch? Rückgabe: null = ja, sonst der Grund
export function blocked(dish, taste, month = 0) {
  if (taste.nie.includes(dish.id)) return 'nie';
  if (dish.months && month) {
    const [a, b] = dish.months;
    if (!(a <= b ? month >= a && month <= b : month >= a || month <= b)) return 'saison';
  }
  const meat = badMeat(dish.traits, taste);
  if (meat) return meat;
  const no = taste.nicht.find((t) => dish.traits.has(t));
  if (no) return no;
  const words = taste.text.split(/[,;\n]| und /).map(norm).filter((w) => w.length > 2);
  const hay = [norm(dish.title), ...dish.ingredients.map((i) => `${norm(i.name)} ${i.key}`)];
  // „Rosenkohl“ trifft Rosenkohl, „Gurken“ auch Gurke
  const hit = words.find((w) => { const stem = w.replace(/(en|n|s|e)$/, ''); return hay.some((x) => x.includes(w) || (stem.length > 3 && x.includes(stem))); });
  return hit || null;
}

// ---------- Was wisst ihr schon? (App und Hintergrund-Job rechnen damit gleich) ----------
const plus = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const BY_TITLE = new Map(GERICHTE.map((d) => [norm(d.title), d]));

// tasteRaw = households.settings.essen, week = { key, from, to } des Prospekts
export function situation({ tasteRaw, pantry = [], plan = [], recipes = [], today, week }) {
  const own = recipes.map(fromRecipe);
  const byId = new Map(own.map((d) => [d.recipeId, d]));
  const dishOf = (m) => byId.get(m.recipe_id) || BY_TITLE.get(norm(m.title)) || null;
  const near = plan.filter((m) => m.day >= plus(today, -14));
  const inWeek = near.filter((m) => m.day >= week.from && m.day <= plus(week.from, 6));
  return {
    taste: readTaste(tasteRaw),
    dishes: [...own.filter((d) => d.ingredients.length > 1), ...GERICHTE],
    pantry: pantry.map((p) => ({ name: p.name, soon: Boolean(p.best_before) && p.best_before <= plus(today, 5) })),
    recent: near.map((m) => norm(dishOf(m)?.title || m.title)).filter(Boolean),
    hackPlanned: inWeek.filter((m) => { const d = dishOf(m); return d ? isHack(d) : /hack|bolognese|chili con carne|burger/.test(norm(m.title)); }).length,
    month: Number(week.from.slice(5, 7)), week: week.key,
  };
}

const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; };

// Welche Angebote passen zu den Zutaten? Je Zutat das beste, Genaues vor Ähnlichem, dann das günstigere.
// index merkt sich die Treffer je Zutat, damit hunderte Gerichte auch auf dem Handy flott durch sind
export function offersFor(dish, offers, taste = LEER, index = new Map()) {
  const out = [];
  const mixed = !taste.fleisch || taste.fleisch.includes('schwein'); // gemischtes Hack statt Rinderhack ist nur dann ein Ersatz
  for (const i of dish.ingredients) {
    if (i.staple && !['butter', 'mehl', 'olivenol', 'sonnenblumenol'].includes(i.key)) continue;
    let best = index.get(i.key);
    if (best === undefined) {
      const exact = (o) => (o.names[0] && canonical(o.names[0]) === i.key ? 0 : o.own.has(i.key) ? 1 : 2);
      best = offers.filter((o) => fitsDish(o.own, i.name) || (mixed && i.key === 'rinderhack' && o.own.has('hackfleisch'))).sort((x, y) => exact(x) - exact(y) || (x.p ?? 99) - (y.p ?? 99))[0] || null;
      index.set(i.key, best);
    }
    if (best) out.push({ ingredient: i, offer: best });
  }
  return out;
}

export function rate(dish, { offers, taste, pantry = [], recent = [], month = 0, week = '', index }) {
  if (blocked(dish, taste, month)) return null;
  const used = offersFor(dish, offers, taste, index);
  let score = 0;
  let mains = 0;
  for (const { ingredient } of used) {
    if (ingredient.main) { score += mains ? 2 : 3; mains++; } else score += ingredient.staple ? 0.3 : 0.8;
  }
  const have = [];
  for (const p of pantry) {
    const i = dish.ingredients.find((x) => !x.staple && (p.keys.has(x.key) || p.keys.has(x.raw)));
    if (!i) continue;
    have.push({ ingredient: i, item: p });
    score += p.soon ? 2.5 : i.main ? 1 : 0.4;
  }
  if (taste.kueche.includes(dish.cuisine)) score += 1.5;
  for (const z of taste.ziele) if (z === 's' ? dish.minutes <= 25 : dish.flags.has(z)) score += 1.1;
  if (taste.gern.includes(dish.id)) score += 2;
  if (dish.own) score += dish.favorite ? 2 : 1;
  if (dish.flags.has('x')) score -= 1.5;
  const long = dish.minutes > taste.zeit;
  if (long) score -= dish.minutes > taste.zeit * 1.6 ? 5 : 2.5;
  if (recent.includes(norm(dish.title))) score -= 6;
  return { dish, used, have, mains, long, score: score + hash(week + dish.id) * 1.8 };
}

// Die besten Ideen für eine Woche, bunt gemischt: nicht viermal Nudeln und so oft Hackfleisch, wie ihr es mögt.
// hackPlanned = Hackgerichte, die in dieser Woche schon im Wochenplan stehen
export function suggest({ dishes = GERICHTE, count = 6, skip = [], needOffer = true, hackPlanned = 0, offers = [], ...rest }) {
  const taste = readTaste(rest.taste);
  const good = offers.filter((o) => !offerBlocked(o, taste));
  const index = new Map();
  const pantry = (rest.pantry || []).map((p) => ({ ...p, keys: keysOf([p.name]) }));
  const out0 = new Set(skip);
  let pool = dishes.filter((d) => !out0.has(d.id)).map((d) => rate(d, { ...rest, pantry, index, offers: good, taste })).filter(Boolean);
  const meat = !taste.fleisch || taste.fleisch.includes('hack');
  const [least, most] = meat ? HACK[taste.hack].map((n) => Math.max(0, n - hackPlanned)) : [0, 0];
  // Hackgerichte bleiben auch ohne Angebot im Topf, sonst fehlen sie in Wochen ohne Hack im Prospekt
  if (needOffer) { const hits = pool.filter((r) => r.used.some((u) => u.ingredient.main)); if (hits.length >= count) pool = pool.filter((r) => hits.includes(r) || isHack(r.dish)); }
  const out = [];
  while (out.length < count && pool.length) {
    const hack = out.filter((r) => isHack(r.dish)).length;
    const cold = (r) => r.dish.traits.has('rohschinken') || r.dish.traits.has('salami');
    const value = (r) => r.score
      + (isHack(r.dish) && hack < most ? 1.4 : 0)
      + (cold(r) ? (out.some(cold) ? -1.5 : 1.4) : 0)
      - (isHack(r.dish) ? 0 : 4) * out.filter((o) => o.dish.first === r.dish.first).length
      - 1.1 * out.filter((o) => r.dish.cuisine && o.dish.cuisine === r.dish.cuisine).length
      - 0.9 * out.filter((o) => r.dish.side && o.dish.side === r.dish.side).length
      - 1.6 * r.used.filter((u) => u.ingredient.main && out.some((o) => o.used.some((x) => x.offer === u.offer && x.ingredient.main))).length;
    // Das erste Hackgericht steht spätestens an zweiter Stelle, die weiteren verteilen sich
    const due = hack < least && (out.length >= 1 + hack * 3 || count - out.length <= least - hack);
    const options = pool.filter((r) => (due ? isHack(r.dish) : !isHack(r.dish) || (hack < most && !(out.length && isHack(out[out.length - 1].dish)))));
    const from = options.length ? options : hack < most ? pool : pool.filter((r) => !isHack(r.dish));
    if (!from.length) break;
    const next = from.reduce((x, y) => (value(y) > value(x) ? y : x));
    out.push(next);
    pool = pool.filter((r) => r !== next);
  }
  return out;
}

const join = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} und ${a[a.length - 1]}`);

// Text der Nachricht am Samstag
export function noticeText({ offers, items, dishes, taste = null, market = 'REWE' }) {
  const { open, often } = matchList(offers, items, taste);
  const names = [...open, ...often].map((x) => x.item.name);
  const parts = [];
  if (open.length) parts.push(`Von eurer Liste im Angebot: ${join(open.slice(0, 3).map((x) => x.item.name))}${open.length > 3 ? ` und ${open.length - 3} mehr` : ''}.`);
  else if (often.length) parts.push(`Kauft ihr öfter und ist im Angebot: ${join(often.slice(0, 3).map((x) => x.item.name))}.`);
  if (dishes?.length) parts.push(`Zum Kochen: ${join(dishes.slice(0, 2).map((d) => d.dish.title))}.`);
  if (!parts.length) parts.push(`${offers.length} Angebote ab Montag.`);
  return { title: `🏷️ Neuer Prospekt von ${market}`, body: parts.join(' ').slice(0, 220), url: './#/angebote?woche=neu', tag: 'prospekt', hits: names.length };
}
