// Gemeinsame Daten für „Angebote“: Prospekte, Liste, Vorrat, Wochenplan und eure Vorlieben an einer Stelle.
import { todayISO, store } from '../../ui.js';
import { norm, resolveItem } from '../shopping/catalog.js';
import { addDaysISO, weekStartISO } from '../kitchen/common.js';
import { prepare, readTaste, tasteIsSet } from './vorlieben.js';
import { readNote, withNote } from '../shopping/mengen.js';
import { situation } from './gerichte.js';
import { couponFinder } from './coupons.js';
import { createCoupons, createSettings } from './speicher.js';

export const TABLES = ['leaflets', 'leaflet_status', 'shopping_items', 'shopping_lists', 'pantry_items', 'meal_plan', 'recipes'];

// Welche Prospekte gelten heute noch? Abgelaufene fallen weg, auch wenn der Hintergrund-Job noch nicht aufgeräumt hat
export function current(rows, market, today = todayISO()) {
  const live = rows.filter((l) => l.valid_to >= today && (!market || l.market === market)).sort((a, b) => a.valid_from.localeCompare(b.valid_from));
  return { now: live.find((l) => l.valid_from <= today) || null, next: live.find((l) => l.valid_from > today) || null };
}

export function createStand(ctx) {
  const c = Object.fromEntries(TABLES.map((t) => [t, ctx.collection(t)]));
  const shared = createSettings(ctx);
  const { settings, save } = shared;
  const prepared = new WeakMap();
  const s = {
    ctx, c,
    ...createCoupons(ctx, shared),
    // Coupons, die im Zeitraum eines Prospekts gelten: diese Woche ab heute, nächste Woche ab Montag
    couponsFor: (leaflet) => { const today = todayISO(); return couponFinder(s.coupons(), leaflet?.valid_from > today ? leaflet.valid_from : today, ctx.user.id); },
    market: () => settings().prospekt?.market || '',
    marketName: () => settings().prospekt?.name || 'REWE',
    raw: () => settings().essen || null,
    taste: () => readTaste(settings().essen),
    tasteSet: () => tasteIsSet(settings().essen),
    saveMarket: (market, name) => save('prospekt', () => ({ market, name })),
    saveTaste: (change) => save('essen', (cur) => ({ ...cur, ...(typeof change === 'function' ? change(readTaste(cur)) : change) })),
    leaflets: () => current(c.leaflets.all(), s.market()),
    offers(leaflet) { if (!leaflet) return []; let o = prepared.get(leaflet); if (!o) { o = prepare(leaflet.offers); prepared.set(leaflet, o); } return o; },
    items: () => { const lists = new Set(c.shopping_lists.all().filter((l) => !l.deleted).map((l) => l.id)); return c.shopping_items.all().filter((i) => !i.deleted && lists.has(i.list_id)); },
    context(leaflet) {
      const today = todayISO();
      const from = leaflet?.valid_from ? weekStartISO(leaflet.valid_from) : weekStartISO(today);
      return situation({ tasteRaw: s.raw(), pantry: c.pantry_items.all(), plan: c.meal_plan.all(), recipes: c.recipes.all(), today, week: { key: leaflet?.week || from, from } });
    },
    currentList() {
      const lists = c.shopping_lists.all().filter((l) => !l.deleted).sort((a, b) => a.position - b.position);
      const id = store.get(`zuhause:${ctx.household.id}:currentList`);
      return lists.find((l) => l.id === id) || lists[0] || null;
    },
    // Auf die Einkaufsliste, note = „Kerrygold Butter 1,69 €“. Eine Menge, die schon dasteht, bleibt. Rückgabe: { text, undo }
    addToList(name, note = '') {
      const list = s.currentList();
      if (!list) return { text: 'Es gibt noch keine Einkaufsliste.' };
      const me = ctx.user.id;
      const key = norm(name);
      const short = withNote('', note);
      const old = c.shopping_items.all().find((i) => i.list_id === list.id && norm(i.name) === key);
      if (old && !old.deleted && !old.checked) {
        const before = old.spec || '';
        const next = withNote(before, note);
        if (next === before || !readNote(next).note) return { text: `${old.name} steht schon auf der Liste.` };
        c.shopping_items.patch(old.id, { spec: next, updated_by: me });
        return { text: `${old.name}: Angebot auf der Liste notiert`, undo: () => c.shopping_items.patch(old.id, { spec: before, updated_by: me }) };
      }
      if (old) {
        const before = { checked: old.checked, deleted: old.deleted, spec: old.spec || '', added_by: old.added_by ?? null };
        c.shopping_items.patch(old.id, { checked: false, deleted: false, spec: short, added_by: me, updated_by: me });
        return { text: `${old.name} ist auf der Liste`, undo: () => c.shopping_items.patch(old.id, { ...before, updated_by: me }) };
      }
      const r = resolveItem(name);
      const row = c.shopping_items.insert({ list_id: list.id, name: name.slice(0, 60), emoji: r.emoji || '', category: r.category || 'sonstiges', spec: short, checked: false, deleted: false, buy_count: 0, added_by: me, updated_by: me });
      return { text: `${name} ist auf der Liste`, undo: () => c.shopping_items.remove(row.id) };
    },
  };
  return s;
}

export { addDaysISO };
