// Rezepte: Liste, Ansicht mit Portionen und Nährwerten, Bearbeiten, Import per Link.
import { h, icon, toast, openSheet, confirmDialog, todayISO, fill } from '../../ui.js';
import { norm } from '../shopping/catalog.js';
import { scaleIngredient } from './ingredients.js';
import { BLS_SOURCE, foodsLoaded, ownFoodFor } from './foods.js';
import { openIngredient } from './products.js';
import { openPlates } from './plates.js';
import {
  SLOTS, parsedIngredients, nutritionOf, badgesOf, recipeEmoji, proteinPer100, dayLabel, addDaysISO,
} from './common.js';

const FILTERS = [
  ['alle', 'Alle'], ['fav', 'Favoriten'], ['protein', 'Proteinreich'], ['leicht', 'Leicht'], ['schnell', 'Bis 30 Min.'],
];

export function safeHttp(url) {
  try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; }
}
const safeImg = (url) => (typeof url === 'string' && /^https:\/\//.test(url) ? url : null);

// ---------- Liste ----------
export function recipeList(k) {
  const state = { q: '', filter: 'alle' };
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Rezept suchen', 'aria-label': 'Rezept suchen' });
  const chips = h('div', { class: 'segmented compact', role: 'group', 'aria-label': 'Filter' });
  const grid = h('div', { class: 'recipe-grid' });
  const el = h('div', {},
    h('div', { class: 'row', style: { marginBottom: '10px' } },
      h('button', { class: 'btn', type: 'button', onclick: () => openImport(k) }, icon('link'), 'Link importieren'),
      h('button', { class: 'btn secondary', type: 'button', onclick: () => openEditor(k, null) }, icon('plus'), 'Selbst eintragen')),
    search, chips, grid);
  search.addEventListener('input', () => { state.q = search.value; draw(); });

  function draw() {
    chips.replaceChildren(...FILTERS.map(([id, label]) => h('button', {
      type: 'button', 'aria-pressed': String(state.filter === id), text: label, onclick: () => { state.filter = id; draw(); },
    })));
    const q = norm(state.q);
    const all = k.recipes.all().sort((a, b) => (b.favorite - a.favorite) || a.title.localeCompare(b.title, 'de'));
    const shown = all.filter((r) => {
      if (q && !norm(`${r.title} ${(r.tags || []).join(' ')} ${(r.ingredients || []).join(' ')}`).includes(q)) return false;
      if (state.filter === 'fav') return r.favorite;
      if (state.filter === 'schnell') return r.minutes && r.minutes <= 30;
      if (state.filter === 'protein') return badgesOf(r).includes('proteinreich');
      if (state.filter === 'leicht') return badgesOf(r).includes('leicht');
      return true;
    });
    if (!all.length) {
      grid.replaceChildren(h('div', { class: 'empty' },
        h('div', { class: 'big', text: '🍳' }),
        h('strong', { text: 'Noch keine Rezepte' }),
        h('span', { text: 'Link von Chefkoch, Instagram-Blog & Co. einfügen – oder auf dem Handy im Browser „Teilen → Zuhause“.' }),
        h('button', { class: 'btn', type: 'button', style: { marginTop: '10px' }, text: 'Rezeptideen ansehen', onclick: () => k.showTab('ideen') })));
      return;
    }
    if (!shown.length) {
      grid.replaceChildren(h('div', { class: 'empty' }, h('strong', { text: 'Keines eurer Rezepte passt' }), h('button', { class: 'btn secondary', type: 'button', text: q ? 'In den Rezeptideen suchen' : 'Rezeptideen ansehen', onclick: () => k.showTab('ideen', { q: state.q.trim() }) })));
      return;
    }
    grid.replaceChildren(...shown.map((r) => recipeCard(k, r)));
  }
  return { el, draw };
}

function recipeCard(k, r) {
  const n = nutritionOf(r);
  const img = safeImg(r.image_url);
  const meta = [r.minutes ? `${r.minutes} Min.` : null, n?.kcal ? `${n.kcal} kcal` : null, n?.protein ? `${Math.round(n.protein)} g Eiweiß` : null].filter(Boolean).join(' · ');
  return h('button', { class: 'recipe-card', type: 'button', onclick: () => openRecipe(k, r.id) },
    h('div', { class: 'rc-img' + (img ? '' : ' no-img') },
      img ? h('img', { src: img, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: (e) => { e.target.remove(); } }) : null,
      h('span', { class: 'rc-emoji', text: recipeEmoji(r) }),
      r.favorite ? h('span', { class: 'rc-fav', 'aria-label': 'Favorit' }, icon('heart')) : null),
    h('div', { class: 'rc-body' },
      h('div', { class: 'rc-title', text: r.title }),
      meta ? h('div', { class: 'rc-meta', text: meta }) : null,
      h('div', { class: 'rc-badges' }, badgesOf(r).map((b) => h('span', { class: 'pill ok', text: b })))));
}

// ---------- Nährwert-Box ----------
export function macroBars(n, { title = 'Pro Portion' } = {}) {
  if (!n) return h('p', { class: 'hint', text: foodsLoaded() ? 'Keine Nährwerte.' : 'Nährwerte werden geladen …' });
  const kcalFrom = { protein: n.protein * 4, carbs: n.carbs * 4, fat: n.fat * 9 };
  const total = kcalFrom.protein + kcalFrom.carbs + kcalFrom.fat || 1;
  const pct = (x) => Math.round((x / total) * 100);
  const bar = h('div', { class: 'macro-bar', role: 'img', 'aria-label': `Energie aus Eiweiß ${pct(kcalFrom.protein)} %, Kohlenhydraten ${pct(kcalFrom.carbs)} %, Fett ${pct(kcalFrom.fat)} %` },
    h('span', { class: 'm-p', style: { width: `${pct(kcalFrom.protein)}%` } }),
    h('span', { class: 'm-c', style: { width: `${pct(kcalFrom.carbs)}%` } }),
    h('span', { class: 'm-f', style: { width: `${pct(kcalFrom.fat)}%` } }));
  const cell = (cls, label, value) => h('div', { class: `macro ${cls}` }, h('strong', { text: value }), h('span', { text: label }));
  return h('div', { class: 'macro-box' },
    h('div', { class: 'macro-head' }, h('span', { text: title }), h('strong', { class: 'kcal', text: `${n.kcal} kcal` })),
    bar,
    h('div', { class: 'macro-grid' },
      cell('m-p', 'Eiweiß', `${Math.round(n.protein)} g`),
      cell('m-c', 'Kohlenhydr.', `${Math.round(n.carbs)} g`),
      cell('m-f', 'Fett', `${Math.round(n.fat)} g`),
      cell('m-x', 'Ballastst.', `${Math.round(n.fiber || 0)} g`)));
}

// ---------- Ansicht ----------
export function openRecipe(k, id, { servings: startServings } = {}) {
  const r0 = k.recipes.get(id);
  if (!r0) return;
  let servings = startServings || r0.servings || 2;
  const body = h('div', { class: 'recipe-view' });
  const favBtn = h('button', { class: 'icon-btn fav-btn', type: 'button' });
  const sheet = openSheet({
    title: r0.title, wide: true, body,
    footer: [
      h('button', { class: 'btn secondary', type: 'button', onclick: () => { sheet.close(); planPicker(k, id, servings); } }, icon('calendar'), 'In den Plan'),
      h('button', { class: 'btn', type: 'button', onclick: () => { sheet.close(); toShoppingFor(k, k.recipes.get(id), servings); } }, icon('cart'), 'Einkaufen'),
    ],
  });
  const unsubOwn = k.own.subscribe(() => setTimeout(() => { if (sheet.el.open) draw(); }, 0));
  const unsub = k.recipes.subscribe(() => { if (k.recipes.get(id)) draw(); else sheet.close(); });
  const closeOrig = sheet.close;
  sheet.el.addEventListener('close', () => { unsub?.(); unsubOwn?.(); });

  function draw() {
    const r = k.recipes.get(id);
    if (!r) return;
    const factor = servings / (r.servings || 1);
    const ings = parsedIngredients(r);
    const inPantry = new Set(k.pantry.all().map((p) => norm(p.name)));
    const n = nutritionOf(r);
    const img = safeImg(r.image_url);
    const src = safeHttp(r.source_url);
    favBtn.replaceChildren(icon('heart'));
    favBtn.setAttribute('aria-label', r.favorite ? 'Kein Favorit mehr' : 'Als Favorit merken');
    favBtn.setAttribute('aria-pressed', String(Boolean(r.favorite)));
    favBtn.onclick = () => k.recipes.patch(id, { favorite: !r.favorite });
    const stepper = h('div', { class: 'stepper' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Weniger Portionen', disabled: servings <= 1, onclick: () => { servings = Math.max(1, servings - 1); draw(); } }, icon('minus')),
      h('strong', { text: `${servings} ${servings === 1 ? 'Portion' : 'Portionen'}` }),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mehr Portionen', disabled: servings >= 50, onclick: () => { servings = Math.min(50, servings + 1); draw(); } }, icon('plus')));
    const density = proteinPer100(n);
    fill(body,
      img ? h('img', { class: 'rv-img', src: img, alt: '', referrerpolicy: 'no-referrer', onerror: (e) => e.target.remove() }) : null,
      h('div', { class: 'rv-top' },
        h('div', { class: 'grow' },
          h('div', { class: 'rv-meta' }, [r.minutes ? `⏱ ${r.minutes} Min.` : null, (r.tags || []).slice(0, 4).join(' · ') || null].filter(Boolean).join('   ')),
          h('div', { class: 'rc-badges' }, badgesOf(r).map((b) => h('span', { class: 'pill ok', text: b })))),
        favBtn,
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Weitere Aktionen', onclick: () => moreMenu(r) }, icon('dots'))),
      h('h3', { class: 'section-title', text: 'Zutaten' }),
      stepper,
      h('p', { class: 'hint ing-hint', text: 'Tippt auf eine Zutat, um ihre Nährwerte vom Foto zu übernehmen.' }),
      h('ul', { class: 'ing-list' }, ings.map((ing) => h('li', { class: inPantry.has(norm(ing.name)) ? 'have' : '' },
        h('button', { class: 'ing-btn grow', type: 'button', 'aria-label': `${ing.name}: Nährwerte`, onclick: () => openIngredient(k, ing) }, scaleIngredient(ing, factor)),
        ownFoodFor(ing.name) ? h('span', { class: 'pill ok', text: 'eigene Werte' }) : null,
        inPantry.has(norm(ing.name)) ? h('span', { class: 'pill', text: 'im Vorrat' }) : null))),
      r.steps?.length ? [h('h3', { class: 'section-title', text: 'Zubereitung' }),
        h('ol', { class: 'step-list' }, r.steps.map((s) => h('li', { text: s })))] : null,
      h('h3', { class: 'section-title', text: 'Nährwerte' }),
      macroBars(n),
      n ? h('p', { class: 'hint', style: { marginTop: '8px' } },
        density != null ? `${density} g Eiweiß pro 100 kcal${density >= 8 ? ' – sehr gut' : density >= 5 ? ' – gut' : ''}. ` : '',
        n.coverage < 100 ? `Geschätzt aus ${n.coverage} % der Zutaten. ` : 'Geschätzt. ',
        h('button', { class: 'link-btn', type: 'button', text: 'Zuordnung ansehen', onclick: () => showParts(k, n) })) : null,
      h('div', { class: 'row', style: { marginTop: '14px' } },
        h('button', { class: 'btn secondary', type: 'button', onclick: () => openPlates(k, r, servings) }, icon('pot'), 'Zwei Teller'),
        h('button', { class: 'btn secondary', type: 'button', onclick: () => { k.logRecipe(r, 1); } }, icon('check'), 'Gegessen'),
        src ? h('a', { class: 'btn secondary', href: src, target: '_blank', rel: 'noopener noreferrer' }, icon('external'), 'Original') : null),
    );
  }

  function moreMenu(r) {
    const row = (name, title, fn) => h('button', { class: 'list-row', type: 'button', onclick: () => { m.close(); fn(); } },
      h('span', { class: 'menu-ic' }, icon(name)), h('span', { class: 'grow title', text: title }));
    const m = openSheet({
      title: r.title,
      body: h('div', { class: 'list' },
        row('edit', 'Bearbeiten', () => { closeOrig(); openEditor(k, r); }),
        row('share', 'Teilen', () => shareRecipe(r, servings)),
        row('copy', 'Kopie anlegen', () => { const { id: _i, created_at: _c, updated_at: _u, household_id: _h, ...rest } = r; const c = k.recipes.insert({ ...rest, title: `${r.title} (Kopie)`.slice(0, 120), favorite: false }); closeOrig(); openEditor(k, c); }),
        row('trash', 'Löschen', async () => {
          if (await confirmDialog(`„${r.title}“ löschen? Einträge im Wochenplan bleiben als Text stehen.`, { ok: 'Löschen', danger: true })) { closeOrig(); k.recipes.remove(r.id); toast('Rezept gelöscht'); }
        })),
    });
  }
  draw();
}

function showParts(k, n) {
  const sheet = openSheet({
    title: 'So wurde gerechnet',
    body: [
      h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Jede Zutat wird einem Lebensmittel aus dem Bundeslebensmittelschlüssel zugeordnet. Eure eigenen Produkte haben Vorrang. Gewürze und Wasser zählen nicht. Zum Ändern antippen.' }),
      h('div', { class: 'list' }, n.parts.map((p) => h('button', { class: 'list-row', type: 'button', onclick: () => { sheet.close(); openIngredient(k, { name: p.name }); } },
        h('span', { class: 'grow' }, h('div', { class: 'title', text: p.name }), h('div', { class: 'sub', text: p.food ? `→ ${p.food}${p.own ? ' (eigene Werte)' : ''}` : '→ nicht gefunden' })),
        h('span', { class: 'hint', text: p.grams ? `${p.grams} g` : '–' })))),
      h('p', { class: 'hint', text: `Quelle: ${BLS_SOURCE}. Karlsruhe.` }),
    ],
  });
}

async function shareRecipe(r, servings) {
  const factor = servings / (r.servings || 1);
  const lines = [r.title, '', `Zutaten für ${servings} ${servings === 1 ? 'Portion' : 'Portionen'}:`, ...parsedIngredients(r).map((i) => `• ${scaleIngredient(i, factor)}`)];
  if (r.steps?.length) lines.push('', 'Zubereitung:', ...r.steps.map((s, i) => `${i + 1}. ${s}`));
  const src = safeHttp(r.source_url);
  if (src) lines.push('', src);
  const text = lines.join('\n');
  try {
    if (navigator.share) { await navigator.share({ title: r.title, text }); return; }
  } catch (e) { if (e?.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Rezept kopiert – jetzt einfach einfügen.'); } catch { toast('Teilen hat auf diesem Gerät nicht geklappt.'); }
}

export function toShoppingFor(k, r, servings) {
  if (!r) return;
  const factor = servings / (r.servings || 1);
  const lines = parsedIngredients(r).map((i) => scaleIngredient(i, factor));
  k.toShopping(lines, { title: `${r.title}`, source: `${r.title}: ` });
}

// ---------- In den Plan ----------
export function planPicker(k, recipeId, servings) {
  const r = k.recipes.get(recipeId);
  const days = Array.from({ length: 14 }, (_, i) => addDaysISO(todayISO(), i));
  let day = days[0];
  let slot = new Date().getHours() < 14 ? 'mittag' : 'abend';
  const dayWrap = h('div', { class: 'day-pick' });
  const slotWrap = h('div', { class: 'segmented' });
  const draw = () => {
    dayWrap.replaceChildren(...days.map((d) => h('button', { type: 'button', 'aria-pressed': String(d === day), onclick: () => { day = d; draw(); } },
      h('span', { text: dayLabel(d).replace(/,.*/, '') }))));
    slotWrap.replaceChildren(...['fruehstueck', 'mittag', 'abend', 'snack'].map((s) => h('button', { type: 'button', 'aria-pressed': String(s === slot), text: SLOTS[s], onclick: () => { slot = s; draw(); } })));
  };
  draw();
  const sheet = openSheet({
    title: `${r?.title || 'Rezept'} planen`,
    body: [h('div', { class: 'field' }, h('span', { text: 'Tag' }), dayWrap), h('div', { class: 'field' }, h('span', { text: 'Mahlzeit' }), slotWrap)],
    footer: [
      h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
      h('button', { class: 'btn', type: 'button', text: 'Eintragen', onclick: () => {
        k.plan.insert({ day, slot, recipe_id: recipeId, title: r?.title || '', servings: servings || r?.servings || 2, note: '' });
        sheet.close();
        toast(`${dayLabel(day)}, ${SLOTS[slot]}: ${r?.title}`, { actionLabel: 'Zum Plan', onAction: () => k.showTab('plan', { week: day }) });
      } }),
    ],
  });
}

// ---------- Bearbeiten ----------
export function openEditor(k, recipe, { prefill = null } = {}) {
  const base = recipe || prefill || {};
  const titleIn = h('input', { class: 'input', value: base.title || '', maxlength: '120', placeholder: 'z. B. Käsespätzle' });
  const servIn = h('input', { class: 'input', type: 'number', min: '1', max: '50', inputmode: 'numeric', value: String(base.servings || 2) });
  const minIn = h('input', { class: 'input', type: 'number', min: '0', max: '2880', inputmode: 'numeric', value: base.minutes ? String(base.minutes) : '', placeholder: 'optional' });
  const ingIn = h('textarea', { class: 'input', rows: '8', placeholder: 'Eine Zutat pro Zeile:\n250 g Spaghetti\n2 Zehen Knoblauch\n1 Dose gehackte Tomaten' });
  ingIn.value = (base.ingredients || []).join('\n');
  const stepIn = h('textarea', { class: 'input', rows: '6', placeholder: 'Ein Schritt pro Zeile' });
  stepIn.value = (base.steps || []).join('\n');
  const tagIn = h('input', { class: 'input', value: (base.tags || []).join(', '), maxlength: '200', placeholder: 'z. B. vegetarisch, schnell' });
  const imgIn = h('input', { class: 'input', type: 'url', value: base.image_url || base.image || '', placeholder: 'https://… (optional)' });
  const srcIn = h('input', { class: 'input', type: 'url', value: base.source_url || base.source || '', placeholder: 'https://… (optional)' });
  const save = () => {
    const title = titleIn.value.trim().slice(0, 120);
    const ingredients = ingIn.value.split('\n').map((l) => l.trim().slice(0, 200)).filter(Boolean).slice(0, 80);
    if (!title) { toast('Bitte einen Namen eingeben.'); titleIn.focus(); return; }
    if (!ingredients.length) { toast('Bitte mindestens eine Zutat eintragen.'); ingIn.focus(); return; }
    const img = imgIn.value.trim();
    const src = srcIn.value.trim();
    if (img && !/^https:\/\//.test(img)) { toast('Bild-Link muss mit https:// beginnen.'); imgIn.focus(); return; }
    if (src && !safeHttp(src)) { toast('Der Link zum Original ist ungültig.'); srcIn.focus(); return; }
    const data = {
      title, ingredients,
      servings: Math.min(50, Math.max(1, Math.round(Number(servIn.value) || 2))),
      minutes: minIn.value ? Math.min(2880, Math.max(0, Math.round(Number(minIn.value)))) : null,
      steps: stepIn.value.split('\n').map((l) => l.trim().slice(0, 1000)).filter(Boolean).slice(0, 60),
      tags: tagIn.value.split(',').map((t) => t.trim().slice(0, 30)).filter(Boolean).slice(0, 8),
      image_url: img ? img.slice(0, 800) : null,
      source_url: src ? src.slice(0, 800) : null,
    };
    let id = recipe?.id;
    if (id) k.recipes.patch(id, data); else id = k.recipes.insert({ ...data, favorite: false }).id;
    sheet.close();
    k.showTab('rezepte');
    openRecipe(k, id);
  };
  const sheet = openSheet({
    title: recipe ? 'Rezept bearbeiten' : 'Neues Rezept', wide: true,
    body: [
      h('label', { class: 'field' }, h('span', { text: 'Name' }), titleIn),
      h('div', { class: 'row' },
        h('label', { class: 'field' }, h('span', { text: 'Portionen' }), servIn),
        h('label', { class: 'field' }, h('span', { text: 'Minuten' }), minIn)),
      h('label', { class: 'field' }, h('span', { text: 'Zutaten' }), ingIn,
        h('span', { class: 'hint', text: 'Mengen wie „200 g“, „2 EL“ oder „1 Dose“ werden für Portionen und Nährwerte erkannt.' })),
      h('label', { class: 'field' }, h('span', { text: 'Zubereitung' }), stepIn),
      h('label', { class: 'field' }, h('span', { text: 'Stichworte' }), tagIn),
      h('label', { class: 'field' }, h('span', { text: 'Bild-Link' }), imgIn),
      h('label', { class: 'field' }, h('span', { text: 'Link zum Original' }), srcIn),
    ],
    footer: [
      h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
      h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: save }),
    ],
  });
  if (!base.title) titleIn.focus();
}

// ---------- Import per Link ----------
export function openImport(k, initialUrl = '') {
  const urlIn = h('input', { class: 'input', type: 'url', inputmode: 'url', placeholder: 'https://www.chefkoch.de/rezepte/…', value: initialUrl, 'aria-label': 'Link zum Rezept' });
  const status = h('p', { class: 'hint', text: 'Funktioniert mit fast allen Rezeptseiten (Chefkoch, Lecker, Kitchen Stories, Blogs …).' });
  const go = h('button', { class: 'btn', type: 'button', text: 'Rezept holen' });
  const pasteBtn = navigator.clipboard?.readText ? h('button', { class: 'btn secondary', type: 'button', onclick: async () => {
    try { const t = await navigator.clipboard.readText(); const m = t.match(/https?:\/\/\S+/); if (m) urlIn.value = m[0]; else toast('In der Zwischenablage ist kein Link.'); } catch { toast('Einfügen bitte per langem Tippen ins Feld.'); }
  } }, icon('paste'), 'Einfügen') : null;
  const sheet = openSheet({
    title: 'Rezept per Link',
    body: [
      h('div', { class: 'row', style: { alignItems: 'center' } }, urlIn, pasteBtn ? h('div', { style: { flex: 'none' } }, pasteBtn) : null),
      status,
      h('details', { class: 'hint-box' }, h('summary', { text: 'Tipp: direkt vom iPhone oder Android teilen' }),
        h('p', { text: 'Android: Im Browser auf „Teilen“ → „Zuhause“ tippen (die App muss installiert sein).' }),
        h('p', { text: 'iPhone: Link kopieren (Teilen → Kopieren), Zuhause öffnen, hier „Einfügen“ tippen. Apple erlaubt Web-Apps leider keinen eigenen Eintrag im Teilen-Menü.' })),
    ],
    footer: [h('button', { class: 'btn secondary', type: 'button', text: 'Selbst eintragen', onclick: () => { sheet.close(); openEditor(k, null, { prefill: { source_url: safeHttp(urlIn.value.trim()) || '' } }); } }), go],
  });
  const run = async () => {
    const url = (urlIn.value.match(/https?:\/\/\S+/) || [''])[0];
    if (!safeHttp(url)) { toast('Bitte einen Link einfügen.'); urlIn.focus(); return; }
    go.disabled = true;
    go.textContent = 'Wird geholt …';
    status.textContent = 'Die Seite wird gelesen …';
    try {
      const rec = await k.ctx.backend.importRecipe(url);
      sheet.close();
      openEditor(k, null, { prefill: { ...rec, image_url: rec.image, source_url: rec.source || url } });
      toast('Rezept gefunden – kurz prüfen und speichern.');
    } catch (e) {
      status.textContent = e?.network ? 'Keine Verbindung. Bitte später nochmal versuchen.' : (e?.message || 'Das hat nicht geklappt.');
      go.disabled = false;
      go.textContent = 'Nochmal versuchen';
    }
  };
  go.onclick = run;
  urlIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
  if (initialUrl) run(); else urlIn.focus();
}
