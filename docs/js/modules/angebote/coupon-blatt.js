// Fenster rund um eure Coupons aus der REWE App: Screenshot einlesen, prüfen, ansehen, abhaken.
// s braucht nur { ctx, coupons(), saveCoupons(change) }, siehe speicher.js
import { picture } from '../../art.js';
import { fill, h, icon, openSheet, toast, todayISO } from '../../ui.js';
import { classify } from './waren.js';
import { articlesOf, isTotal, mergeCoupons, untilText, valueText } from './coupons.js';

const euros = (v) => `${Number.isInteger(v) ? v : v.toFixed(2).replace('.', ',')}\u00a0€`;
const newId = () => Math.random().toString(36).slice(2, 9);
const plural = (n) => `${n} ${n === 1 ? 'Coupon' : 'Coupons'}`;
export const couponPicture = (c) => (isTotal(c) ? picture('emoji', 'Einkauf', '🛒') : picture('emoji', c.for[0], classify(c.for[0]).emoji));
const whose = (s, c) => (c.by && c.by !== s.ctx.user.id ? s.ctx.members.find((m) => m.user_id === c.by)?.display_name || '' : '');
// „bis Samstag · ab 50 € Einkauf · noch aktivieren“
export function couponFacts(s, c, { state = true } = {}) {
  const who = whose(s, c);
  return [untilText(c, todayISO()), c.min ? `ab ${euros(c.min)} Einkauf` : '', c.n === 0 ? 'mehrfach' : c.n > 1 ? `${c.n}-mal` : '', state ? (c.on === true ? 'aktiviert' : 'noch aktivieren') : '', who ? `von ${who}` : ''].filter(Boolean).join(' · ');
}

// ---------- Ein Coupon ----------
// onDone(geänderter Coupon), onRemove()
export function editCoupon(c, { title = 'Coupon', onDone, onRemove = null } = {}) {
  const what = h('input', { class: 'input', type: 'text', maxlength: '80', value: c.for.join(', '), placeholder: 'z. B. Eisbergsalat' });
  const value = h('input', { class: 'input', type: 'text', inputmode: 'decimal', maxlength: '6', value: c.v == null ? '' : String(c.v).replace('.', ','), placeholder: 'z. B. 10' });
  const until = h('input', { class: 'input', type: 'date', value: c.to || '' });
  const min = h('input', { class: 'input', type: 'text', inputmode: 'decimal', maxlength: '6', value: c.min ? String(c.min).replace('.', ',') : '', placeholder: 'ohne' });
  const on = h('input', { class: 'switch', type: 'checkbox', checked: c.on === true });
  let unit = c.u === '€' ? '€' : '%';
  const units = h('div', { class: 'segmented equal', role: 'group', 'aria-label': 'Prozent oder Euro' });
  const drawUnits = () => fill(units, ['%', '€'].map((u) => h('button', { type: 'button', 'aria-pressed': String(u === unit), text: u === '%' ? 'Prozent' : 'Euro', onclick: () => { unit = u; drawUnits(); } })));
  drawUnits();
  const num = (el) => { const n = Number(el.value.trim().replace(',', '.')); return el.value.trim() && n > 0 && n < 1000 ? n : null; };
  const done = () => {
    const list = articlesOf(what.value.trim());
    if (value.value.trim() && num(value) == null) { toast('Der Bonus muss eine Zahl sein, z. B. 10 oder 0,50.'); value.focus(); return; }
    if (!/^\d{4}-\d\d-\d\d$/.test(until.value)) { toast('Bitte eintragen, wie lange der Coupon gilt.'); until.focus(); return; }
    const same = what.value.trim() === c.for.join(', ');
    const v = num(value);
    sheet.close();
    onDone({ ...c, for: same ? c.for : list, t: same && c.t ? c.t : list.length ? list.join(' & ') : 'Ganzer Einkauf', v, u: v == null ? '' : c.u === 'x' && v === c.v && unit === '%' ? 'x' : unit, to: until.value, min: num(min), on: on.checked });
  };
  const sheet = openSheet({
    title,
    body: [
      h('label', { class: 'field' }, h('span', { text: 'Gilt für' }), what, h('span', { class: 'hint', text: 'Mehrere Artikel mit Komma trennen. Leer heißt: für den ganzen Einkauf.' })),
      h('div', { class: 'row' }, h('label', { class: 'field' }, h('span', { text: 'Bonus' }), value), h('div', { class: 'field' }, h('span', { text: 'in' }), units)),
      h('div', { class: 'row' }, h('label', { class: 'field' }, h('span', { text: 'Gültig bis' }), until), h('label', { class: 'field' }, h('span', { text: 'Ab Einkaufswert (€)' }), min)),
      h('label', { class: 'an-switch' }, h('span', { class: 'grow', text: 'In der REWE App aktiviert' }), on),
    ],
    footer: [onRemove ? h('button', { class: 'btn danger', type: 'button', onclick: () => { sheet.close(); onRemove(); } }, icon('trash'), 'Entfernen') : null, h('button', { class: 'btn', type: 'button', text: 'Übernehmen', onclick: done })],
  });
}
const blank = () => ({ t: '', v: null, u: '%', min: null, from: null, to: '', n: 1, on: null, for: [] });

// ---------- Übersicht ----------
// only = nur diese Coupons (im Einkaufsmodus), sonst alle gültigen
export function openCoupons(s, { onSaved = () => {}, only = null, title = 'Eure Coupons' } = {}) {
  const box = h('div', { class: 'an-coupons' });
  const patch = async (id, change) => { const p = s.saveCoupons((list) => list.map((c) => (c.id === id ? { ...c, ...change } : c))); draw(); onSaved(); await p; };
  const remove = (c) => {
    s.saveCoupons((list) => list.filter((x) => x.id !== c.id));
    draw(); onSaved();
    toast(`${c.t} entfernt`, { actionLabel: 'Rückgängig', onAction: () => { s.saveCoupons((list) => [...list.filter((x) => x.id !== c.id), c]); draw(); onSaved(); } });
  };
  const row = (c) => h('div', { class: 'list-row an-coupon' },
    h('button', { class: 'an-check', type: 'button', role: 'checkbox', 'aria-checked': String(c.on === true), 'aria-label': `${valueText(c)} auf ${c.t} ist aktiviert`, onclick: () => patch(c.id, { on: c.on !== true }) }, icon('check')),
    h('button', { class: 'an-open', type: 'button', onclick: () => editCoupon(c, { onDone: (next) => patch(c.id, next), onRemove: () => remove(c) }) },
      couponPicture(c), h('span', { class: 'grow' }, h('span', { class: 'title', text: c.t }), h('span', { class: 'sub', text: couponFacts(s, c, { state: false }) })), h('strong', { class: 'an-value', text: valueText(c) })));
  function draw() {
    const day = todayISO();
    const all = s.coupons().filter((c) => c.to >= day && (!only || only.has(c.id))).sort((a, b) => isTotal(b) - isTotal(a) || a.to.localeCompare(b.to) || a.t.localeCompare(b.t, 'de'));
    const live = all.filter((c) => !c.used);
    const open = live.filter((c) => c.on !== true);
    const ready = live.filter((c) => c.on === true);
    const used = all.filter((c) => c.used);
    if (!all.length) {
      fill(box, h('ol', { class: 'an-steps' }, h('li', { text: 'Öffnet in der REWE App „Bonus“ und dort „Coupons“.' }), h('li', { text: 'Macht Screenshots, bis jeder Coupon einmal ganz zu sehen war. Ein langer Bildlauf-Screenshot geht auch.' }), h('li', { text: 'Wählt die Bilder hier aus oder teilt sie direkt an Zuhause.' })),
        h('p', { class: 'hint', text: 'Gelesen wird auf dem Handy, die Bilder werden nicht hochgeladen. Danach zählen die Coupons bei den Gerichten mit und stehen auf der Einkaufsliste.' }));
      return;
    }
    fill(box,
      open.length ? [h('h3', { class: 'section-title', text: 'In der REWE App noch aktivieren' }), h('div', { class: 'list' }, open.map(row)), h('p', { class: 'hint', text: 'Das geht nur in der REWE App. Hakt sie danach hier ab.' })] : null,
      ready.length ? [h('h3', { class: 'section-title', text: 'Aktiviert' }), h('div', { class: 'list' }, ready.map(row))] : null,
      used.length ? h('details', { class: 'hint-box' }, h('summary', { text: `${plural(used.length)} eingelöst` }), h('div', { class: 'list' }, used.map((c) => h('div', { class: 'list-row' }, h('span', { class: 'grow' }, h('span', { class: 'title', text: c.t }), h('span', { class: 'sub', text: valueText(c) })), h('button', { class: 'chip-btn', type: 'button', text: 'Doch nicht', onclick: () => patch(c.id, { used: null }) }))))) : null);
  }
  draw();
  const sheet = openSheet({
    title, body: box,
    footer: only ? null : [
      h('button', { class: 'btn secondary', type: 'button', onclick: () => editCoupon(blank(), { title: 'Coupon eintragen', onDone: (c) => { const one = { ...c, id: newId(), by: s.ctx.user.id }; s.saveCoupons((list) => [...list.filter((x) => x.id !== one.id), one]); draw(); onSaved(); } }) }, icon('plus'), 'Von Hand'),
      h('button', { class: 'btn', type: 'button', onclick: () => pickShots(s, { onSaved, before: () => sheet.close() }) }, icon('camera'), 'Screenshots')],
  });
  return sheet;
}

// ---------- Einlesen ----------
export function pickShots(s, { onSaved, before = () => {} } = {}) {
  const input = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  input.addEventListener('change', () => { const files = [...input.files]; input.remove(); if (files.length) { before(); importShots(s, files, { onSaved }); } });
  ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(input);
  input.click();
}

export async function importShots(s, files, { onSaved = () => {} } = {}) {
  const bar = h('span', { style: { width: '4%' } });
  const status = h('p', { class: 'hint', role: 'status', text: 'Beim ersten Mal lädt die Texterkennung. Das dauert bis zu 20 Sekunden.' });
  let closed = false;
  const sheet = openSheet({ title: 'Coupons lesen', body: [h('div', { class: 'trip-progress an-progress' }, bar), status], onClose: () => { closed = true; } });
  try {
    const { readShots } = await import('./coupon-bild.js');
    const found = await readShots(files, todayISO(), ({ n, of, pct }) => { bar.style.width = `${Math.max(4, pct)}%`; if (pct) status.textContent = of > 1 ? `Bild ${n} von ${of} wird gelesen …` : 'Das Bild wird gelesen …'; });
    if (closed) return;
    sheet.close();
    // Ein alter Screenshot: was abgelaufen ist, gar nicht erst anbieten
    const live = found.coupons.filter((c) => c.to >= todayISO());
    if (live.length) review(s, { ...found, coupons: live, old: found.coupons.length - live.length }, { onSaved }); else nothing(s, { onSaved, old: found.coupons.length });
  } catch (e) { if (!closed) fill(status, h('span', { class: 'form-error', text: e.message || 'Das hat nicht geklappt.' })); }
}

function nothing(s, { onSaved, old = 0 }) {
  const sheet = openSheet({
    title: old ? 'Schon abgelaufen' : 'Keine Coupons gefunden',
    body: h('p', { text: old ? 'Alle Coupons auf dem Bild sind abgelaufen. Macht in der REWE App unter „Bonus“ und „Coupons“ einen neuen Screenshot.' : 'Auf dem Bild muss jeder Coupon ganz zu sehen sein, von „Einmal anwendbar“ bis „Noch 5 Tage gültig“. Ihr findet sie in der REWE App unter „Bonus“ und „Coupons“.' }),
    footer: [h('button', { class: 'btn secondary', type: 'button', text: 'Alle ansehen', onclick: () => { sheet.close(); openCoupons(s, { onSaved }); } }), h('button', { class: 'btn', type: 'button', onclick: () => pickShots(s, { onSaved, before: () => sheet.close() }) }, icon('camera'), 'Anderes Bild')],
  });
}

// Prüfen: abwählen, ändern, übernehmen
function review(s, { coupons, cut, old }, { onSaved }) {
  const rows = coupons.map((c) => ({ c: { ...c, id: newId() }, on: true }));
  const list = h('div', { class: 'list' });
  const go = h('button', { class: 'btn', type: 'button', onclick: () => {
    const fresh = rows.filter((r) => r.on).map((r) => r.c);
    const by = s.ctx.user.id;
    const day = todayISO();
    const { added, known } = mergeCoupons(s.coupons(), fresh, { day, by });
    s.saveCoupons((old) => mergeCoupons(old, fresh, { day, by }).list);
    sheet.close(); onSaved();
    const todo = fresh.filter((c) => c.on !== true).length;
    toast([added ? `${plural(added)} übernommen.` : `${plural(known)} aufgefrischt.`, todo ? `${todo} davon noch in der REWE App aktivieren.` : ''].filter(Boolean).join(' '), { duration: 6000 });
  } });
  const draw = () => {
    const n = rows.filter((r) => r.on).length;
    go.textContent = n ? `${plural(n)} übernehmen` : 'Übernehmen';
    go.disabled = !n;
    fill(list, rows.map((r) => h('div', { class: `list-row an-day an-coupon${r.on ? '' : ' off'}` },
      h('input', { type: 'checkbox', checked: r.on, 'aria-label': `${r.c.t} übernehmen`, onchange: (e) => { r.on = e.target.checked; draw(); } }),
      h('button', { class: 'an-open', type: 'button', 'aria-label': `${r.c.t} ändern`, onclick: () => editCoupon(r.c, { onDone: (c) => { r.c = c; r.on = true; draw(); } }) },
        couponPicture(r.c), h('span', { class: 'grow' }, h('span', { class: 'title', text: r.c.t }), h('span', { class: 'sub', text: couponFacts(s, r.c) })), h('strong', { class: 'an-value', text: valueText(r.c) })))));
  };
  const sheet = openSheet({
    title: `${plural(rows.length)} erkannt`,
    body: [h('p', { class: 'hint', text: 'Kurz prüfen. Antippen zum Ändern.' }), list,
      cut ? h('p', { class: 'hint', style: { margin: '12px 4px 0' }, text: `${plural(cut)} ${cut === 1 ? 'war' : 'waren'} am Rand abgeschnitten. ${cut === 1 ? 'Er kommt' : 'Sie kommen'} mit dem nächsten Screenshot dazu.` }) : null,
      old ? h('p', { class: 'hint', style: { margin: '12px 4px 0' }, text: `${plural(old)} ${old === 1 ? 'ist' : 'sind'} schon abgelaufen und ${old === 1 ? 'fehlt' : 'fehlen'} hier.` }) : null],
    footer: go,
  });
  draw();
}
