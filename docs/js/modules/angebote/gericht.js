// Ein Gericht ansehen, einplanen, Zutaten auf die Liste, und die ganze Woche auf einmal füllen.
import { h, icon, openSheet, toast, todayISO } from '../../ui.js';
import { norm } from '../shopping/catalog.js';
import { combineIngredients, parseIngredient } from '../kitchen/ingredients.js';
import { asLine } from '../shopping/mengen.js';
import { addDaysISO, dayLabel, nutritionOf, weekStartISO } from '../kitchen/common.js';
import { couponsIn, dealsFrom, euro, fits, istVegetarisch, KUECHEN, KURSE, keysOf, kursIm, offerBlocked, offerNote, offersFor } from './gerichte.js';
import { couponLabel, untilText } from './coupons.js';
import { openAuswahl, together } from './auswahl.js';
import { productFor } from './marke.js';

// „Burger & Co.“ passt nicht zu Brownies
export const factsOf = (d) => [`${d.minutes} Min.`, d.cuisine === 'us' && d.kurs !== 'h' ? 'Amerikanisch' : KUECHEN[d.cuisine], d.own ? 'euer Rezept' : ''].filter(Boolean).join(' · ');
export const pic = (d) => d.emoji || (/salat/i.test(d.title) ? '🥗' : /suppe|eintopf/i.test(d.title) ? '🍲' : /pasta|nudel|spaghetti/i.test(d.title) ? '🍝' : '🍽️');

// Nährwerte pro Portion, geschätzt. null, solange die Lebensmitteldaten nicht geladen sind (das macht die Küche)
const asRecipe = new Map();
export function naehrwerte(d) {
  if (!asRecipe.has(d)) asRecipe.set(d, { ingredients: d.ingredients.map((i) => i.text), servings: d.servings });
  return nutritionOf(asRecipe.get(d));
}

// Zeichen für REWE Bonus
export const bonusMark = () => h('span', { class: 'an-b', role: 'img', 'aria-label': 'mit Bonus', title: 'REWE Bonus', text: 'B' });

const savedAs = (s, d) => s.c.recipes.all().find((r) => r.id === d.recipeId || norm(r.title) === norm(d.title)) || null;
// Als eigenes Rezept ablegen, damit „Woche einkaufen“, Portionen und Nährwerte damit funktionieren
function ensureRecipe(s, d) {
  const hit = savedAs(s, d);
  if (hit || d.recipeId) return { id: hit?.id || d.recipeId, isNew: false };
  const row = s.c.recipes.insert({
    title: d.title, servings: d.servings, minutes: d.minutes, ingredients: d.ingredients.map((i) => i.text), steps: d.steps,
    tags: ['Idee', d.cuisine === 'us' ? 'Amerikanisch' : KUECHEN[d.cuisine], KURSE[d.kurs], istVegetarisch(d) ? 'vegetarisch' : ''].filter(Boolean), image_url: null, source_url: null, nutrition: null, favorite: false,
  });
  return { id: row.id, isNew: true };
}
function plan(s, day, d) {
  const recipe = ensureRecipe(s, d);
  const entry = s.c.meal_plan.insert({ day, slot: 'abend', recipe_id: recipe.id, title: d.title, servings: 2, note: '' });
  return () => { s.c.meal_plan.remove(entry.id); if (recipe.isNew) s.c.recipes.remove(recipe.id); };
}
// Nur Angebote, die zu euch passen: Hähnchen-Patties sind kein Preis für euren Burger
const usedIn = (s, d, offers) => { const taste = s.taste(); return offersFor(d, offers.filter((o) => !offerBlocked(o, taste)), taste); };
// Zutaten auf die Liste, mit Marke und Preis aus dem Prospekt: „2 Dosen Mais (Bonduelle Goldmais 1,11 €)“. list: [{ dish, leaflet, used }], used = im Gericht gewählte Angebote
export function shop(s, list) {
  const dishes = list.map((x) => x.dish);
  const notes = new Map();
  for (const { dish, leaflet, used } of list) for (const u of used ? [...used].map(([ingredient, offer]) => ({ ingredient, offer })) : leaflet ? usedIn(s, dish, s.offers(leaflet)) : []) {
    const key = norm(u.ingredient.name);
    if (!notes.has(key)) notes.set(key, offerNote(u.offer, u.ingredient.name, { soon: leaflet.valid_from > todayISO() }));
  }
  const lines = combineIngredients(dishes.map((d) => ({ ingredients: d.ingredients.map((i) => parseIngredient(i.text)).filter(Boolean), factor: 1 }))).map((l) => asLine(l, notes.get(norm(parseIngredient(l).name))));
  s.ctx.handoff.set('shopping:bulk', { text: lines.join('\n'), title: dishes.length === 1 ? 'Zutaten' : `Zutaten für ${dishes.length} Gerichte`, source: dishes.length === 1 ? `${dishes[0].title}: ` : 'Wochenplan: ' });
  s.ctx.navigate('#/einkauf?bulk=1');
}
const daysOf = (leaflet) => {
  const today = todayISO();
  const start = leaflet && leaflet.valid_from > today ? leaflet.valid_from : today;
  const end = addDaysISO(weekStartISO(leaflet?.valid_from || today), 6);
  return Array.from({ length: 7 }, (_, i) => addDaysISO(start, i)).filter((d) => d <= end || !leaflet);
};
const nameOf = (s, m) => s.c.recipes.get(m.recipe_id)?.title || m.title;
// Was steht abends schon fest? Vorspeise und Nachtisch zählen nicht als Abendessen
const evening = (s, day) => s.c.meal_plan.all().find((m) => m.day === day && m.slot === 'abend' && kursIm(nameOf(s, m), s.c.recipes.get(m.recipe_id)) === 'h');

export function openPlan(s, d, leaflet) {
  const sheet = openSheet({
    title: d.kurs === 'n' ? 'Wann gibt es das?' : 'Wann kocht ihr das?',
    body: h('div', { class: 'list' }, daysOf(leaflet).map((day) => {
      const there = evening(s, day);
      return h('button', { class: 'list-row', type: 'button', onclick: () => {
        const undo = plan(s, day, d);
        sheet.close();
        toast(`${dayLabel(day)}: ${d.title}`, { actionLabel: 'Rückgängig', onAction: undo });
      } }, h('span', { class: 'grow' }, h('div', { class: 'title', text: dayLabel(day, { long: true }) }), h('div', { class: 'sub', text: there ? `${d.kurs === 'h' ? 'Schon geplant' : 'Dazu gibt es'}: ${nameOf(s, there)}` : 'Abend ist frei' })), there && d.kurs === 'h' ? null : icon('plus'));
    })),
  });
}

// Freie Abende füllen. weeks: je Prospekt { leaflet, picks, more }
export function openWeek(s, weeks) {
  const rows = weeks.flatMap(({ leaflet, picks, more }) => daysOf(leaflet).filter((day) => !evening(s, day)).slice(0, picks.length).map((day, i) => ({ day, dish: picks[i], on: true, more, leaflet })));
  if (!rows.length) { toast(weeks.length > 1 ? 'In beiden Wochen ist jeder Abend schon verplant.' : 'In dieser Woche ist jeder Abend schon verplant.'); return; }
  const list = h('div', { class: 'list' });
  const go = h('button', { class: 'btn', type: 'button', onclick: () => {
    const chosen = rows.filter((r) => r.on);
    const undos = chosen.map((r) => plan(s, r.day, r.dish));
    sheet.close();
    toast(`${chosen.length} ${chosen.length === 1 ? 'Abend' : 'Abende'} geplant`, { actionLabel: 'Zutaten kaufen', onAction: () => shop(s, chosen), duration: 8000 });
    s.undoWeek = () => undos.forEach((u) => u());
  } });
  const draw = () => {
    const n = rows.filter((r) => r.on).length;
    go.textContent = n ? `${n} eintragen` : 'Eintragen';
    go.disabled = !n;
    list.replaceChildren(...rows.map((r) => {
      const box = h('input', { type: 'checkbox', checked: r.on, 'aria-label': `${dayLabel(r.day)} einplanen`, onchange: (e) => { r.on = e.target.checked; draw(); } });
      return h('div', { class: `list-row an-day${r.on ? '' : ' off'}` }, box,
        h('span', { class: 'grow' }, h('div', { class: 'sub', text: dayLabel(r.day, { long: true }) }), h('div', { class: 'title', text: r.dish.title })),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Anderes Gericht für ${dayLabel(r.day)}`, onclick: () => { const next = r.more(rows.map((x) => x.dish.id)); if (next) { r.dish = next; draw(); } else toast('Mehr passende Gerichte habe ich gerade nicht.'); } }, icon('shuffle')));
    }));
  };
  const both = weeks.length > 1;
  const sheet = openSheet({ title: both ? 'Beide Wochen füllen' : 'Woche füllen', body: [h('p', { class: 'hint', text: both ? 'Freie Abende in beiden Wochen. Bereits Geplantes bleibt stehen.' : 'Freie Abende dieser Woche. Bereits Geplantes bleibt stehen.' }), list], footer: go });
  draw();
}

// free = aus den Rezeptideen geöffnet: einplanen geht dann für die nächsten sieben Tage, nicht nur in der Woche des Prospekts
export function openDish(s, d, { leaflet = null, offers = [], onTaste, free = false } = {}) {
  const coupons = new Map(couponsIn(d, s.couponsFor(leaflet)).map((x) => [x.ingredient, x.coupon]));
  const matches = usedIn(s, d, offers);
  const used = new Map(matches.map((u) => [u.ingredient, u.offer]));
  const choices = new Map(matches.map((u) => [u.ingredient, dealsFrom(u.hit.list, u.ingredient.name)]));
  const pantry = s.c.pantry_items.all();
  const have = (i) => pantry.some((p) => fits(keysOf([p.name]), i.name));
  const likes = () => s.taste().gern.includes(d.id);
  const like = h('button', { class: 'chip-btn', type: 'button', onclick: () => {
    s.saveTaste((t) => ({ gern: t.gern.includes(d.id) ? t.gern.filter((x) => x !== d.id) : [...t.gern, d.id], nie: t.nie.filter((x) => x !== d.id) }));
    drawLike(); onTaste?.();
  } });
  const drawLike = () => { like.setAttribute('aria-pressed', String(likes())); like.replaceChildren(icon('heart'), likes() ? 'Kommt öfter' : 'Öfter vorschlagen'); };
  drawLike();
  // In eure Rezepte übernehmen. Dort lassen sich Portionen, Zutaten und Bild ändern
  const keep = h('button', { class: 'chip-btn', type: 'button', onclick: () => {
    const there = savedAs(s, d);
    const open = (id) => { sheet.close(); s.ctx.navigate(`#/kueche?rezept=${id}`); };
    if (there) { open(there.id); return; }
    const { id } = ensureRecipe(s, d);
    drawKeep(); onTaste?.();
    toast('Steht jetzt bei euren Rezepten', { actionLabel: 'Ansehen', duration: 5000, onAction: () => open(id) });
  } });
  const drawKeep = () => { const there = Boolean(savedAs(s, d)); keep.setAttribute('aria-pressed', String(there)); keep.replaceChildren(icon(there ? 'check' : 'plus'), there ? 'In euren Rezepten' : 'Zu euren Rezepten'); };
  drawKeep();
  const n = naehrwerte(d);
  const sheet = openSheet({
    title: d.title,
    body: [
      h('p', { class: 'an-facts', text: `${factsOf(d)} · für ${d.servings}` }),
      n ? h('p', { class: 'hint an-kcal', text: `Pro Portion etwa ${n.kcal} kcal, ${Math.round(n.protein)} g Eiweiß, ${Math.round(n.carbs)} g Kohlenhydrate, ${Math.round(n.fat)} g Fett` }) : null,
      h('h3', { class: 'section-title', text: 'Zutaten' }),
      h('ul', { class: 'an-ing' }, d.ingredients.map(function line(i) {
        const o = used.get(i);
        const all = choices.get(i) || [];
        const cp = coupons.get(i);
        // Passt mehr als eine Marke? Tippen zeigt alle, die Wahl kommt mit auf die Einkaufsliste
        const more = all.length > 1 ? h('button', { class: 'an-more', type: 'button', text: `+${all.length - 1} weitere`, 'aria-label': `${all.length - 1} weitere Angebote für ${i.name}`, onclick: () => openAuswahl({ name: i.name, deals: all, current: all.find((x) => x.offer === o)?.key, onPick: (x) => { used.set(i, x.offer); const next = line(i); el.replaceWith(next); next.querySelector('.an-more')?.focus({ preventScroll: true }); } }) }) : null;
        const el = h('li', {}, h('span', { class: 'grow' }, i.text, o ? h('small', { text: together([productFor(o, i.name, 60) || o.n, o.q, o.b ? `${euro(o.b)} Bonus` : ''].filter(Boolean).join(' · ')) }) : null, cp ? h('small', { class: 'an-cp', text: `${couponLabel(cp, { item: i.name, offer: o })}, ${cp.on === true ? untilText(cp, todayISO()) : 'noch aktivieren'}` }) : null, more), o ? h('span', { class: 'pill deal' }, o.p != null ? euro(o.p) : o.b ? 'Bonus' : 'Angebot', o.b ? bonusMark() : null) : have(i) ? h('span', { class: 'pill ok', text: 'da' }) : null);
        return el;
      })),
      h('h3', { class: 'section-title', text: 'So geht’s' }),
      h('ol', { class: 'an-steps' }, d.steps.map((t) => h('li', { text: t }))),
      h('div', { class: 'chip-row' }, d.own ? null : keep, like,
        h('button', { class: 'chip-btn', type: 'button', onclick: () => {
          s.saveTaste((t) => ({ nie: [...new Set([...t.nie, d.id])], gern: t.gern.filter((x) => x !== d.id) }));
          sheet.close(); onTaste?.();
          toast(`${d.title} kommt nicht mehr`, { actionLabel: 'Rückgängig', onAction: () => { s.saveTaste((t) => ({ nie: t.nie.filter((x) => x !== d.id) })); onTaste?.(); } });
        } }, icon('close'), 'Nicht unser Ding')),
    ],
    footer: [
      h('button', { class: 'btn secondary', type: 'button', onclick: () => { sheet.close(); shop(s, [{ dish: d, leaflet, used: leaflet ? used : null }]); } }, icon('cart'), 'Zutaten'),
      h('button', { class: 'btn', type: 'button', onclick: () => { sheet.close(); openPlan(s, d, free ? null : leaflet); } }, icon('calendar'), 'Einplanen')],
  });
}
