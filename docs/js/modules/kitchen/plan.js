// Wochenplan: was gibt es wann? Ein Tipp auf „Woche einkaufen“ legt alle Zutaten auf die Liste.
import { h, icon, toast, openSheet, todayISO, fill } from '../../ui.js';
import { norm } from '../shopping/catalog.js';
import { combineIngredients } from './ingredients.js';
import {
  SLOTS, SLOT_ORDER, addDaysISO, weekStartISO, weekLabel, dayLabel, parsedIngredients, nutritionOf, recipeEmoji,
} from './common.js';
import { openRecipe } from './recipes.js';

export function weekPlan(k) {
  let week = weekStartISO();
  const head = h('div', { class: 'week-nav' });
  const days = h('div', { class: 'week-days' });
  const foot = h('div', { class: 'row', style: { marginTop: '14px' } });
  const el = h('div', {}, head, days, foot);

  function entriesOf(day) {
    return k.plan.all().filter((e) => e.day === day).sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot) || a.created_at.localeCompare(b.created_at));
  }

  function draw() {
    fill(head,
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Woche davor', onclick: () => { week = addDaysISO(week, -7); draw(); } }, icon('right', 'icon flip')),
      h('strong', { class: 'grow', text: weekLabel(week) }),
      week !== weekStartISO() ? h('button', { class: 'btn small secondary', type: 'button', text: 'Heute', onclick: () => { week = weekStartISO(); draw(); } }) : null,
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Woche danach', onclick: () => { week = addDaysISO(week, 7); draw(); } }, icon('right')));
    const today = todayISO();
    days.replaceChildren(...Array.from({ length: 7 }, (_, i) => {
      const day = addDaysISO(week, i);
      const entries = entriesOf(day);
      const usedSlots = new Set(entries.map((e) => e.slot));
      const free = ['mittag', 'abend'].filter((s) => !usedSlots.has(s));
      return h('div', { class: `plan-day${day === today ? ' today' : ''}${day < today ? ' past' : ''}` },
        h('div', { class: 'pd-head' }, h('strong', { text: dayLabel(day, { long: true }) })),
        entries.map((e) => entryRow(e)),
        h('div', { class: 'pd-add' }, free.map((s) => h('button', { class: 'chip-btn small', type: 'button', onclick: () => pickFor(day, s) }, icon('plus'), SLOTS[s])),
          h('button', { class: 'chip-btn small ghost', type: 'button', 'aria-label': 'Andere Mahlzeit eintragen', onclick: () => pickFor(day, null) }, icon('plus'), free.length ? '' : 'Mahlzeit')));
    }));
    const upcoming = k.plan.all().filter((e) => e.day >= (week > today ? week : today) && e.day <= addDaysISO(week, 6) && e.recipe_id && k.recipes.get(e.recipe_id));
    foot.replaceChildren(h('button', { class: 'btn', type: 'button', disabled: !upcoming.length, onclick: () => shopWeek(upcoming) }, icon('cart'),
      upcoming.length ? `Woche einkaufen (${upcoming.length} ${upcoming.length === 1 ? 'Gericht' : 'Gerichte'})` : 'Woche einkaufen'));
  }

  function entryRow(e) {
    const r = e.recipe_id ? k.recipes.get(e.recipe_id) : null;
    const n = r ? nutritionOf(r) : null;
    return h('button', { class: 'plan-entry', type: 'button', onclick: () => entryMenu(e) },
      h('span', { class: 'pe-slot', text: SLOTS[e.slot] }),
      h('span', { class: 'emoji', text: r ? recipeEmoji(r) : '📝' }),
      h('span', { class: 'grow' },
        h('span', { class: 'pe-title', text: r?.title || e.title || 'Ohne Namen' }),
        h('span', { class: 'pe-sub', text: [`${e.servings} ${e.servings === 1 ? 'Portion' : 'Portionen'}`, n?.kcal ? `${n.kcal} kcal p. P.` : null, e.note || null].filter(Boolean).join(' · ') })));
  }

  function entryMenu(e) {
    const r = e.recipe_id ? k.recipes.get(e.recipe_id) : null;
    let servings = e.servings;
    const count = h('strong', { text: '' });
    const upd = () => { count.textContent = `${servings} ${servings === 1 ? 'Portion' : 'Portionen'}`; };
    upd();
    const row = (name, title, fn) => h('button', { class: 'list-row', type: 'button', onclick: () => { sheet.close(); fn(); } },
      h('span', { class: 'menu-ic' }, icon(name)), h('span', { class: 'grow title', text: title }));
    const sheet = openSheet({
      title: r?.title || e.title || 'Mahlzeit',
      body: [
        h('div', { class: 'stepper', style: { marginBottom: '12px' } },
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Weniger', onclick: () => { servings = Math.max(1, servings - 1); upd(); k.plan.patch(e.id, { servings }); } }, icon('minus')),
          count,
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mehr', onclick: () => { servings = Math.min(50, servings + 1); upd(); k.plan.patch(e.id, { servings }); } }, icon('plus'))),
        h('div', { class: 'list' },
          r ? row('pot', 'Rezept öffnen', () => openRecipe(k, r.id, { servings })) : null,
          r ? row('check', 'Gegessen – ins Tagebuch', () => k.logRecipe(r, 1, { day: e.day, meal: e.slot })) : null,
          r ? row('cart', 'Zutaten einkaufen', () => shopWeek([{ ...e, servings }])) : null,
          row('calendar', 'Verschieben', () => moveEntry(e)),
          row('trash', 'Aus dem Plan nehmen', () => {
            k.plan.remove(e.id);
            const { id: _i, ...rest } = e;
            toast('Entfernt', { actionLabel: 'Rückgängig', onAction: () => k.plan.insert(rest) });
          })),
      ],
    });
  }

  function moveEntry(e) {
    const opts = Array.from({ length: 14 }, (_, i) => addDaysISO(todayISO(), i - 1));
    const sheet = openSheet({
      title: 'Verschieben auf …',
      body: h('div', { class: 'list' }, opts.map((d) => h('button', { class: 'list-row', type: 'button', onclick: () => { k.plan.patch(e.id, { day: d }); sheet.close(); } },
        h('span', { class: 'grow title', text: dayLabel(d, { long: true }) }), d === e.day ? icon('check') : null))),
    });
  }

  function pickFor(day, slot) {
    let chosenSlot = slot || 'abend';
    const q = h('input', { class: 'input', type: 'search', placeholder: 'Rezept suchen oder freien Text eingeben' });
    const slotSeg = h('div', { class: 'segmented' });
    const list = h('div', { class: 'list' });
    const drawSlots = () => slotSeg.replaceChildren(...SLOT_ORDER.map((s) => h('button', { type: 'button', 'aria-pressed': String(s === chosenSlot), text: SLOTS[s], onclick: () => { chosenSlot = s; drawSlots(); } })));
    const drawList = () => {
      const term = norm(q.value);
      const recipes = k.recipes.all().filter((r) => !term || norm(r.title).includes(term))
        .sort((a, b) => (b.favorite - a.favorite) || a.title.localeCompare(b.title, 'de')).slice(0, 40);
      fill(list,
        q.value.trim() ? h('button', { class: 'list-row', type: 'button', onclick: () => add({ title: q.value.trim().slice(0, 120) }) },
          h('span', { class: 'emoji', text: '📝' }), h('span', { class: 'grow' }, h('div', { class: 'title', text: `„${q.value.trim()}“ eintragen` }), h('div', { class: 'sub', text: 'ohne Rezept, z. B. Essen gehen' }))) : null,
        ...recipes.map((r) => h('button', { class: 'list-row', type: 'button', onclick: () => add({ recipe_id: r.id, title: r.title, servings: r.servings }) },
          h('span', { class: 'emoji', text: recipeEmoji(r) }),
          h('span', { class: 'grow' }, h('div', { class: 'title', text: r.title }), h('div', { class: 'sub', text: [r.minutes ? `${r.minutes} Min.` : null, nutritionOf(r)?.kcal ? `${nutritionOf(r).kcal} kcal` : null].filter(Boolean).join(' · ') || ' ' })))),
        !recipes.length && !q.value.trim() ? h('p', { class: 'hint', style: { padding: '12px' }, text: 'Noch keine Rezepte – trag einfach einen Text ein.' }) : null,
        h('button', { class: 'list-row', type: 'button', onclick: () => { sheet.close(); k.showTab('ideen', { q: q.value.trim() }); } },
          h('span', { class: 'menu-ic' }, icon('pot')), h('span', { class: 'grow' }, h('div', { class: 'title', text: 'In den Rezeptideen suchen' }), h('div', { class: 'sub', text: 'Über 500 Gerichte mit Filtern' }))));
    };
    const add = ({ recipe_id = null, title, servings }) => {
      k.plan.insert({ day, slot: chosenSlot, recipe_id, title, servings: servings || 2, note: '' });
      sheet.close();
    };
    q.addEventListener('input', drawList);
    drawSlots();
    drawList();
    const sheet = openSheet({ title: dayLabel(day, { long: true }), body: [slotSeg, h('div', { style: { height: '10px' } }), q, h('div', { style: { height: '10px' } }), list] });
  }

  function shopWeek(entries) {
    const lists = entries.map((e) => {
      const r = k.recipes.get(e.recipe_id);
      return r ? { ingredients: parsedIngredients(r), factor: e.servings / (r.servings || 1) } : null;
    }).filter(Boolean);
    const lines = combineIngredients(lists);
    k.toShopping(lines, { title: entries.length === 1 ? '🛒 Zutaten' : `🛒 ${entries.length} Gerichte`, source: 'Wochenplan: ' });
  }

  return { el, draw, setWeek(iso) { week = weekStartISO(iso); } };
}
