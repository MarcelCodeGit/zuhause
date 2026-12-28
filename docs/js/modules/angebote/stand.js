// Gemeinsame Daten für „Angebote“: Prospekte, Liste, Vorrat, Wochenplan und eure Vorlieben an einer Stelle.
import { toast, todayISO, store } from '../../ui.js';
import { norm, resolveItem } from '../shopping/catalog.js';
import { addDaysISO, weekStartISO } from '../kitchen/common.js';
import { euro, prepare, readTaste, tasteIsSet } from './vorlieben.js';
import { situation } from './gerichte.js';

export const TABLES = ['leaflets', 'leaflet_status', 'shopping_items', 'shopping_lists', 'pantry_items', 'meal_plan', 'recipes'];

// Welche Prospekte gelten heute noch? Abgelaufene fallen weg, auch wenn der Hintergrund-Job noch nicht aufgeräumt hat
export function current(rows, market, today = todayISO()) {
  const live = rows.filter((l) => l.valid_to >= today && (!market || l.market === market)).sort((a, b) => a.valid_from.localeCompare(b.valid_from));
  return { now: live.find((l) => l.valid_from <= today) || null, next: live.find((l) => l.valid_from > today) || null };
}

export function createStand(ctx) {
  const c = Object.fromEntries(TABLES.map((t) => [t, ctx.collection(t)]));
  const settings = () => ctx.household.settings || {};
  let queue = Promise.resolve();
  // Einstellungen des Haushalts ändern: erst den neuesten Stand holen, damit nichts von der anderen Person verloren geht
  const save = (key, change) => {
    const hh = ctx.household;
    const local = change(settings()[key] || {});
    // Auch im gemerkten Stand auf dem Gerät, sonst zeigt der nächste Start kurz die alten Häkchen
    const keep = (next) => { hh.settings = next; const k = `zuhause:household:${ctx.user.id}`; const old = store.get(k); if (old?.household?.id === hh.id) store.set(k, { ...old, household: { ...old.household, settings: next } }); };
    keep({ ...settings(), [key]: local }); // sofort sichtbar
    queue = queue.then(async () => {
      let fresh = settings();
      try { const [row] = await ctx.backend.select('households', { eq: { id: hh.id }, columns: 'settings' }); if (row?.settings) fresh = row.settings; } catch { /* offline: lokaler Stand */ }
      const next = { ...fresh, [key]: change(fresh[key] || {}) };
      await ctx.backend.update('households', { id: hh.id }, { settings: next });
      keep(next);
    }).catch((e) => toast(e.network ? 'Offline. Bitte später noch einmal speichern.' : e.message));
    return queue;
  };
  const prepared = new WeakMap();
  const s = {
    ctx, c,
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
    // Auf die Einkaufsliste. Rückgabe: { text, undo }
    addToList(name, spec = '') {
      const list = s.currentList();
      if (!list) return { text: 'Es gibt noch keine Einkaufsliste.' };
      const me = ctx.user.id;
      const key = norm(name);
      const short = spec.slice(0, 60);
      const old = c.shopping_items.all().find((i) => i.list_id === list.id && norm(i.name) === key);
      if (old && !old.deleted && !old.checked) {
        if (old.spec && !/\d,\d\d €/.test(old.spec)) return { text: `${old.name} steht schon auf der Liste.` };
        const before = old.spec || '';
        c.shopping_items.patch(old.id, { spec: short, updated_by: me });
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

// „Delverde Pasta oder …“ → „Delverde Pasta 0,75 €“ als Notiz zum Artikel
export const offerNote = (o) => { const p = o.p != null ? ` ${euro(o.p)}` : ''; return `${String(o.n).split(/ oder /)[0].slice(0, 58 - p.length)}${p}`; };
export { addDaysISO };
