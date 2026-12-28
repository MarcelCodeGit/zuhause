// Vorrat: was ist zu Hause? Mit Ablaufdatum, „aufgebraucht“ legt es auf Wunsch wieder auf die Liste.
import { picture } from '../../art.js';
import { ingredientRow } from './products.js';
import { h, icon, toast, openSheet, todayISO } from '../../ui.js';
import { CATEGORY_BY_ID, norm, parseEntry, resolveEntry, searchCatalog, capitalize } from '../shopping/catalog.js';
import { asLine, tidySpec } from '../shopping/mengen.js';
import { daysUntil, dateOf } from './common.js';

export function pantryView(k) {
  const input = h('input', { class: 'input', placeholder: 'Was habt ihr da? z. B. Reis, 2 Dosen Tomaten', 'aria-label': 'Zum Vorrat hinzufügen', maxlength: '80', autocomplete: 'off' });
  const sugg = h('div', { class: 'pantry-sugg' });
  const listEl = h('div');
  const el = h('div', {},
    h('form', { class: 'row', style: { alignItems: 'center' }, onsubmit: (e) => { e.preventDefault(); addFromInput(input.value); } },
      input, h('button', { class: 'btn', type: 'submit', style: { flex: 'none' }, 'aria-label': 'Hinzufügen' }, icon('plus'))),
    sugg, listEl);
  input.addEventListener('input', () => {
    const q = input.value.trim();
    if (q.length < 2) { sugg.replaceChildren(); return; }
    const hits = searchCatalog(parseEntry(q).name).slice(0, 6);
    sugg.replaceChildren(...hits.map((it) => h('button', { class: 'chip-btn small', type: 'button', onclick: () => addFromInput(it.name + (parseEntry(q).spec ? `, ${parseEntry(q).spec}` : '')) },
      picture('', it.name, it.emoji), it.name)));
  });

  function addFromInput(text) {
    const parts = String(text).split(/[\n;]+/).map((t) => t.trim()).filter(Boolean);
    const have = new Set(k.pantry.all().map((p) => norm(p.name)));
    let added = 0;
    for (const part of parts) {
      const { name, spec } = parseEntry(part);
      if (!name || have.has(norm(name))) continue;
      const it = resolveEntry({ name, spec });
      k.pantry.insert({ name: capitalize(name).slice(0, 60), emoji: it.emoji || '', category: it.category || 'sonstiges', spec: (spec || '').slice(0, 60), best_before: null });
      have.add(norm(name));
      added++;
    }
    input.value = '';
    sugg.replaceChildren();
    if (!added && parts.length) toast('Ist schon im Vorrat.');
  }

  function draw() {
    const all = k.pantry.all();
    if (!all.length) {
      listEl.replaceChildren(h('div', { class: 'empty' },
        h('div', { class: 'big', text: '🥫' }),
        h('strong', { text: 'Der Vorrat ist leer' }),
        h('span', { text: 'Tragt ein, was ihr da habt – dann wird es bei Rezepten nicht mehr auf die Einkaufsliste vorgeschlagen. Tipp: Nach dem Einkauf „Gekauftes in den Vorrat“.' })));
      return;
    }
    const soon = all.filter((p) => p.best_before && daysUntil(p.best_before) <= 3).sort((a, b) => a.best_before.localeCompare(b.best_before));
    const rest = all.filter((p) => !soon.includes(p));
    const groups = new Map();
    for (const p of rest) {
      const cat = CATEGORY_BY_ID[p.category] ? p.category : 'sonstiges';
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat).push(p);
    }
    const sections = [];
    if (soon.length) sections.push(section('⏰ Bald aufbrauchen', soon, true));
    for (const [cat, items] of [...groups.entries()].sort((a, b) => (CATEGORY_BY_ID[a[0]]?.name || '').localeCompare(CATEGORY_BY_ID[b[0]]?.name || '', 'de'))) {
      sections.push(section(`${CATEGORY_BY_ID[cat]?.emoji || '🛍️'} ${CATEGORY_BY_ID[cat]?.name || 'Sonstiges'}`, items.sort((a, b) => a.name.localeCompare(b.name, 'de'))));
    }
    listEl.replaceChildren(h('p', { class: 'hint', style: { margin: '10px 2px' }, text: `${all.length} ${all.length === 1 ? 'Sache' : 'Sachen'} im Vorrat` }), ...sections);
  }

  function section(title, items, warn = false) {
    return h('div', { class: 'pantry-sec' + (warn ? ' warn' : '') },
      h('h3', { class: 'section-title', text: title }),
      h('div', { class: 'list' }, items.map((p) => row(p))));
  }

  function row(p) {
    const d = daysUntil(p.best_before);
    const mhd = p.best_before
      ? h('span', { class: `pill${d < 0 ? ' error' : d <= 3 ? ' warn' : ''}`, text: d < 0 ? `seit ${-d} T. abgelaufen` : d === 0 ? 'heute' : d === 1 ? 'morgen' : d <= 14 ? `noch ${d} T.` : dateOf(p.best_before).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', year: '2-digit' }) })
      : null;
    return h('div', { class: 'list-row' },
      picture('emoji', p.name, p.emoji || CATEGORY_BY_ID[p.category]?.emoji || '🛍️'),
      h('button', { class: 'grow plain-btn', type: 'button', onclick: () => edit(p) },
        h('div', { class: 'title', text: p.name }),
        p.spec ? h('div', { class: 'sub', text: p.spec }) : null),
      mhd,
      h('button', { class: 'btn small secondary', type: 'button', 'aria-label': `${p.name} aufgebraucht`, onclick: () => usedUp(p) }, 'Alle'));
  }

  function usedUp(p) {
    k.pantry.remove(p.id);
    toast(`${p.name} aufgebraucht`, {
      actionLabel: 'Auf die Liste', duration: 6000,
      onAction: () => k.toShopping([asLine(p.name, p.spec)], { title: 'Nachkaufen', source: '' }),
    });
  }

  function edit(p) {
    const nameIn = h('input', { class: 'input', value: p.name, maxlength: '60' });
    const specIn = h('input', { class: 'input', value: p.spec || '', maxlength: '60', placeholder: 'z. B. 2 Packungen, offen' });
    const dateIn = h('input', { class: 'input', type: 'date', value: p.best_before || '', min: '2020-01-01' });
    const quick = h('div', { class: 'segmented compact' }, [['+3 Tage', 3], ['+1 Woche', 7], ['+1 Monat', 30], ['+1 Jahr', 365]].map(([label, n]) =>
      h('button', { type: 'button', text: label, onclick: () => { const d = dateOf(todayISO()); d.setDate(d.getDate() + n); dateIn.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; } })));
    const sheet = openSheet({
      title: `${p.emoji || ''} ${p.name}`.trim(),
      body: [
        h('label', { class: 'field' }, h('span', { text: 'Name' }), nameIn),
        h('label', { class: 'field' }, h('span', { text: 'Menge / Notiz' }), specIn),
        h('label', { class: 'field' }, h('span', { text: 'Haltbar bis' }), dateIn, quick),
        ingredientRow(k, p.name, () => sheet.close()),
      ],
      footer: [
        h('button', { class: 'btn danger', type: 'button', onclick: () => { sheet.close(); usedUp(p); } }, icon('trash'), 'Aufgebraucht'),
        h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
          const name = nameIn.value.trim().slice(0, 60);
          if (!name) { nameIn.focus(); return; }
          k.pantry.patch(p.id, { name, spec: tidySpec(specIn.value).slice(0, 60), best_before: dateIn.value || null });
          sheet.close();
        } }),
      ],
    });
  }

  return { el, draw };
}
