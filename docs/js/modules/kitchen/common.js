// Gemeinsame Helfer der Küche: Datum, Mahlzeiten, Rezept-Auswertung.
import { todayISO } from '../../ui.js';
import { parseIngredient } from './ingredients.js';
import { foodsLoaded, foodsVersion, recipeNutrition, nutritionBadges } from './foods.js';

export const SLOTS = { fruehstueck: 'Frühstück', mittag: 'Mittag', abend: 'Abend', snack: 'Snack' };
export const SLOT_ORDER = ['fruehstueck', 'mittag', 'abend', 'snack'];
export const DEFAULT_GOALS = { kcal: 2000, protein: 100, carbs: 230, fat: 70 };

// ---------- Datum (immer lokal, nie UTC) ----------
export function isoOf(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function dateOf(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
export function addDaysISO(iso, n) {
  const d = dateOf(iso);
  d.setDate(d.getDate() + n);
  return isoOf(d);
}
export function weekStartISO(iso = todayISO()) {
  const d = dateOf(iso);
  const wd = (d.getDay() + 6) % 7; // Montag = 0
  d.setDate(d.getDate() - wd);
  return isoOf(d);
}
export function dayLabel(iso, { long = false } = {}) {
  const today = todayISO();
  if (iso === today) return 'Heute';
  if (iso === addDaysISO(today, 1)) return 'Morgen';
  if (iso === addDaysISO(today, -1)) return 'Gestern';
  return dateOf(iso).toLocaleDateString('de-DE', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'numeric' });
}
export function weekLabel(startIso) {
  const end = addDaysISO(startIso, 6);
  const f = (iso) => dateOf(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
  const thisWeek = weekStartISO();
  const prefix = startIso === thisWeek ? 'Diese Woche' : startIso === addDaysISO(thisWeek, 7) ? 'Nächste Woche' : startIso === addDaysISO(thisWeek, -7) ? 'Letzte Woche' : 'Woche';
  return `${prefix} · ${f(startIso)}–${f(end)}`;
}
export function daysUntil(iso) {
  if (!iso) return null;
  return Math.round((dateOf(iso) - dateOf(todayISO())) / 86400000);
}

// ---------- Rezepte ----------
const parsedCache = new WeakMap();
export function parsedIngredients(recipe) {
  if (!recipe) return [];
  let hit = parsedCache.get(recipe);
  if (!hit) {
    hit = (recipe.ingredients || []).map((line) => (typeof line === 'string' ? parseIngredient(line) : line)).filter(Boolean);
    parsedCache.set(recipe, hit);
  }
  return hit;
}

// Nährwerte pro Portion (null, solange die Lebensmitteldaten laden)
const nutritionCache = new WeakMap();
export function nutritionOf(recipe) {
  if (!recipe || !foodsLoaded()) return recipe?.nutrition || null;
  const v = foodsVersion(); // neue eigene Produkte → neu rechnen
  let hit = nutritionCache.get(recipe);
  if (!hit || hit.v !== v) {
    hit = { v, n: recipeNutrition(parsedIngredients(recipe), recipe.servings || 1) };
    nutritionCache.set(recipe, hit);
  }
  return hit.n;
}
export function badgesOf(recipe) { return nutritionBadges(nutritionOf(recipe)); }

const EMOJI_RULES = [
  [/pasta|spaghetti|nudel|lasagne|penne|tagliatelle|gnocchi|carbonara|bolognese/, '🍝'],
  [/pizza|flammkuchen/, '🍕'], [/burger/, '🍔'], [/salat|bowl/, '🥗'], [/suppe|eintopf|brühe/, '🍲'],
  [/curry|dal|daal/, '🍛'], [/kuchen|torte|muffin|brownie|keks|plätzchen/, '🍰'], [/brot|brötchen|zopf/, '🍞'],
  [/lachs|fisch|thunfisch|garnele|shrimp/, '🐟'], [/hähnchen|hühn|chicken|pute/, '🍗'], [/steak|rind|gulasch/, '🥩'],
  [/taco|burrito|wrap|quesadilla|fajita/, '🌯'], [/sushi|reis|risotto|paella/, '🍚'], [/ei\b|omelett|rührei|shakshuka/, '🍳'],
  [/pfannkuchen|pancake|waffel|crêpe/, '🥞'], [/smoothie|shake/, '🥤'], [/porridge|müsli|granola|overnight/, '🥣'],
  [/spätzle|maultasche|knödel|schnitzel/, '🥘'],
];
export function recipeEmoji(recipe) {
  const t = `${recipe?.title || ''} ${(recipe?.tags || []).join(' ')}`.toLowerCase();
  for (const [re, e] of EMOJI_RULES) if (re.test(t)) return e;
  return '🍽️';
}

export const round1 = (x) => Math.round((Number(x) || 0) * 10) / 10;
export const fmtG = (x) => `${String(Math.round(Number(x) || 0))} g`;
export { proteinDensity as proteinPer100 } from './foods.js';
