// Eigene Produkte: Nährwerttabelle fotografieren → Werte prüfen → gilt in Tagebuch und Rezepten.
// Die Texterkennung läuft auf dem Gerät, das Foto wird nicht gespeichert.
import { h, icon, toast, openSheet, confirmDialog, fill } from '../../ui.js';
import { recognize } from '../wir/ocr.js';
import { parseLabel, plausible } from './label.js';
import { matchFood, ownFoodFor, ownFoods, setOwnFoods, foodByCode } from './foods.js';
import { round1 } from './common.js';

const de = (x) => String(round1(x)).replace('.', ',');
const FIELDS = [['kcal', 'Kalorien (kcal)', 950], ['protein', 'Eiweiß (g)', 100], ['carbs', 'Kohlenhydrate (g)', 100], ['fat', 'Fett (g)', 100], ['fiber', 'Ballaststoffe (g)', 100]];
const splitNames = (t) => [...new Set(String(t || '').split(',').map((x) => x.trim().slice(0, 60)).filter(Boolean))].slice(0, 20);

// Zeile „Nährwerte“ für andere Dialoge (z. B. Vorrat)
export function ingredientRow(k, name, before = () => {}) {
  const f = matchFood(name);
  return h('button', { class: 'list-row ing-food', type: 'button', onclick: () => { before(); openIngredient(k, { name }); } },
    h('span', { class: 'grow' }, h('div', { class: 'title', text: 'Nährwerte' }), h('div', { class: 'sub', text: f ? `${Math.round(f.kcal)} kcal je 100 g · ${f.own ? 'eigene Werte' : f.name}` : 'noch keine, Foto machen' })), icon('camera'));
}

// Eine Zutat: womit wird gerechnet, und wie ändere ich das?
export function openIngredient(k, ing) {
  const f = matchFood(ing.name);
  const own = ownFoodFor(ing.name);
  const others = ownFoods().filter((o) => o !== own);
  const link = (o) => {
    for (const r of k.own.all()) if ((r.aliases || []).includes(ing.name) && r.id !== o.id) k.own.patch(r.id, { aliases: r.aliases.filter((a) => a !== ing.name) });
    const row = k.own.get(o.id);
    k.own.patch(o.id, { aliases: [...new Set([...(row.aliases || []), ing.name])].slice(0, 20) });
    setOwnFoods(k.own.all());
    sheet.close();
    toast(`${ing.name} rechnet jetzt mit „${o.name}“`);
  };
  const sheet = openSheet({
    title: ing.name,
    body: [
      f ? h('div', { class: 'food-now' },
        h('div', { class: 'title', text: f.name }),
        h('div', { class: 'sub', text: `${own ? 'Eigene Werte' : 'Durchschnittswert'} · je 100 g: ${Math.round(f.kcal)} kcal, ${de(f.protein)} g Eiweiß, ${de(f.carbs)} g Kohlenhydrate, ${de(f.fat)} g Fett` }))
        : h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Diese Zutat ist noch keinem Lebensmittel zugeordnet und fehlt deshalb in den Nährwerten.' }),
      own ? null : h('p', { class: 'hint', text: 'Mit einem Foto der Nährwerttabelle rechnet die App genau mit eurem Produkt, und zwar in allen Rezepten.' }),
      others.length ? h('div', { class: 'list-head', text: 'Oder ein vorhandenes Produkt nehmen' }) : null,
      others.length ? h('div', { class: 'list' }, others.slice(0, 30).map((o) => h('button', { class: 'list-row', type: 'button', onclick: () => link(o) },
        h('span', { class: 'grow' }, h('div', { class: 'title', text: o.name }), h('div', { class: 'sub', text: `${Math.round(o.kcal)} kcal je 100 g` })), icon('link')))) : null,
    ],
    footer: own
      ? [h('button', { class: 'btn secondary', type: 'button', onclick: () => {
        const row = k.own.get(own.id);
        const left = (row?.aliases || []).filter((a) => a !== ing.name);
        if (row && left.length !== (row.aliases || []).length) { k.own.patch(own.id, { aliases: left }); setOwnFoods(k.own.all()); }
        sheet.close();
        toast(ownFoodFor(ing.name) ? 'Das Produkt heißt genauso wie die Zutat. Bitte dort den Namen ändern.' : `${ing.name} rechnet wieder mit dem Durchschnitt`);
      } }, 'Durchschnitt nehmen'),
      h('button', { class: 'btn', type: 'button', onclick: () => { sheet.close(); openProduct(k, k.own.get(own.id)); } }, icon('edit'), 'Werte ändern')]
      : [h('button', { class: 'btn', type: 'button', onclick: () => { sheet.close(); openProduct(k, null, { prefill: { name: ing.name, aliases: [ing.name] }, photo: true }); } }, icon('camera'), 'Nährwerte fotografieren')],
  });
}

// Produkt anlegen oder ändern
export function openProduct(k, row, { prefill = {}, photo = false, onSaved = null } = {}) {
  const base = row || prefill;
  const text = (value, placeholder, maxlength) => h('input', { class: 'input', value: value || '', placeholder, maxlength: String(maxlength) });
  const nameIn = text(base.name, 'z. B. Skyr Natur', 120);
  const brandIn = text(base.brand, 'optional', 60);
  const aliasIn = text((base.aliases || []).join(', '), 'z. B. Skyr, Magerquark', 400);
  const pieceIn = h('input', { class: 'input', inputmode: 'decimal', value: base.piece_g ? de(base.piece_g) : '', placeholder: 'optional, in g' });
  const val = (el) => { const t = el.value.trim().replace(',', '.'); return t === '' ? null : Number(t); };
  const inputs = Object.fromEntries(FIELDS.map(([key]) => [key, h('input', { class: 'input', inputmode: 'decimal', value: base[key] != null ? de(base[key]) : '', oninput: () => check() })]));
  const extra = { sugar: base.sugar ?? null, salt: base.salt ?? null };
  const fileIn = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const status = h('div', { class: 'ocr-status', hidden: true });
  const preview = h('div', { class: 'label-preview', hidden: true });
  const hint = h('p', { class: 'hint label-check', role: 'status' });
  let url = null;

  function check() {
    const ok = plausible(Object.fromEntries(FIELDS.map(([key]) => [key, val(inputs[key]) ?? (key === 'fiber' ? 0 : NaN)])));
    hint.className = `hint label-check${ok === false ? ' warn' : ok ? ' ok' : ''}`;
    hint.textContent = ok === false ? 'Kalorien und Nährstoffe passen nicht zusammen. Bitte mit der Packung vergleichen (Alkohol oder Süßungsmittel können der Grund sein).'
      : ok ? 'Kalorien und Nährstoffe passen zusammen.' : 'Alle Werte je 100 g oder 100 ml.';
  }

  fileIn.addEventListener('change', async () => {
    const file = fileIn.files?.[0];
    fileIn.value = '';
    if (!file) return;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(file);
    preview.hidden = false;
    fill(preview, h('img', { src: url, alt: 'Euer Foto der Nährwerttabelle zum Vergleichen' }));
    status.hidden = false;
    fill(status, h('div', { class: 'spinner' }), h('span', { text: 'Tabelle wird gelesen … (beim ersten Mal etwa 20 Sekunden)' }));
    try {
      const r = parseLabel(await recognize(file, (p) => { if (status.lastChild) status.lastChild.textContent = `Tabelle wird gelesen … ${p} %`; }, { table: true }));
      for (const [key] of FIELDS) {
        if (r[key] != null) inputs[key].value = de(r[key]);
        inputs[key].classList.toggle('missing', r[key] == null && key !== 'fiber');
      }
      extra.sugar = r.sugar ?? extra.sugar; extra.salt = r.salt ?? extra.salt;
      const msg = r.found === 4 ? 'Gelesen. Bitte kurz mit dem Foto vergleichen.' : r.found ? 'Nur teilweise lesbar. Bitte die leeren Felder ergänzen.' : 'Leider nichts erkannt. Bitte näher ran, gerade und ohne Spiegelung, oder die Werte eintippen.';
      fill(status, h('span', { text: r.found && !r.has100 ? `${msg} „Je 100 g“ war nicht zu erkennen, prüft die Spalte.` : msg }));
    } catch (e) {
      fill(status, h('span', { class: 'form-error', text: e.message || 'Das hat nicht geklappt.' }));
    }
    check();
  });

  const save = () => {
    const name = nameIn.value.trim().slice(0, 120);
    if (!name) { toast('Bitte einen Namen eingeben.'); nameIn.focus(); return; }
    const data = { name, brand: brandIn.value.trim().slice(0, 60), aliases: splitNames(aliasIn.value), barcode: base.barcode || null, ...extra };
    for (const [key, label, max] of FIELDS) {
      const v = val(inputs[key]);
      if (v == null && key === 'fiber') { data.fiber = 0; continue; }
      if (v == null || !(v >= 0 && v <= max)) { toast(`Bitte ${label.replace(/ \(.*/, '')} je 100 g prüfen (0 bis ${max}).`); inputs[key].focus(); return; }
      data[key] = round1(v);
    }
    const piece = val(pieceIn);
    if (piece != null && !(piece > 0 && piece <= 5000)) { toast('Das Gewicht pro Stück passt nicht.'); pieceIn.focus(); return; }
    data.piece_g = piece;
    // Eine Zutat gehört immer nur zu einem Produkt
    for (const r of k.own.all()) if (r.id !== row?.id && (r.aliases || []).some((a) => data.aliases.includes(a))) k.own.patch(r.id, { aliases: r.aliases.filter((a) => !data.aliases.includes(a)) });
    const id = row ? (k.own.patch(row.id, data), row.id) : k.own.insert(data).id;
    setOwnFoods(k.own.all());
    sheet.close();
    if (onSaved) onSaved(foodByCode(`own:${id}`));
    else toast(data.aliases.length ? `Gespeichert. Gilt ab jetzt in allen Rezepten mit ${data.aliases.slice(0, 2).join(', ')}.` : 'Gespeichert');
  };

  const sheet = openSheet({
    title: row ? 'Produkt ändern' : 'Neues Produkt', wide: true,
    onClose: () => { if (url) URL.revokeObjectURL(url); },
    body: [
      h('button', { class: `btn wide${photo ? '' : ' secondary'}`, type: 'button', onclick: () => fileIn.click() }, icon('camera'), 'Nährwerttabelle fotografieren'),
      fileIn, preview, status,
      h('label', { class: 'field' }, h('span', { text: 'Name' }), nameIn),
      h('div', { class: 'row label-grid' }, FIELDS.map(([key, label]) => h('label', { class: 'field' }, h('span', { text: label }), inputs[key]))),
      hint,
      h('label', { class: 'field' }, h('span', { text: 'Gilt in Rezepten für diese Zutaten' }), aliasIn, h('span', { class: 'hint', text: 'Mit Komma trennen. Leer lassen, wenn es nur fürs Tagebuch ist.' })),
      h('div', { class: 'row' },
        h('label', { class: 'field' }, h('span', { text: 'Marke' }), brandIn),
        h('label', { class: 'field' }, h('span', { text: 'Gewicht pro Stück' }), pieceIn)),
      h('p', { class: 'hint', text: 'Das Foto wird auf deinem Gerät gelesen und nicht gespeichert. Die Werte seht ihr beide.' }),
    ],
    footer: [
      row ? h('button', { class: 'btn danger', type: 'button', onclick: async () => {
        if (!(await confirmDialog(`„${row.name}“ löschen? Rezepte rechnen dann wieder mit dem Durchschnitt. Das Tagebuch bleibt unverändert.`, { ok: 'Löschen', danger: true }))) return;
        k.own.remove(row.id); setOwnFoods(k.own.all()); sheet.close(); toast('Produkt gelöscht');
      } }, icon('trash'), 'Löschen') : h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
      h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: save }),
    ],
  });
  check();
}

// Liste aller eigenen Produkte
export function openProducts(k) {
  const list = h('div', {});
  const sheet = openSheet({
    title: 'Eure Produkte', wide: true, body: list,
    footer: [h('button', { class: 'btn', type: 'button', onclick: () => { sheet.close(); openProduct(k, null, { photo: true }); } }, icon('camera'), 'Neues Produkt')],
  });
  const rows = k.own.all().sort((a, b) => a.name.localeCompare(b.name, 'de'));
  fill(list, rows.length ? h('div', { class: 'list' }, rows.map((r) => h('button', { class: 'list-row', type: 'button', onclick: () => { sheet.close(); openProduct(k, r); } },
    h('span', { class: 'grow' }, h('div', { class: 'title', text: [r.name, r.brand].filter(Boolean).join(' – ') }),
      h('div', { class: 'sub', text: [`${Math.round(r.kcal)} kcal · ${de(r.protein)} g Eiweiß je 100 g`, (r.aliases || []).length ? `für ${r.aliases.join(', ')}` : null].filter(Boolean).join(' · ') })), icon('edit'))))
    : h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Fotografiert die Nährwerttabelle eines Produkts. Danach rechnen Tagebuch und Rezepte genau mit diesen Werten statt mit dem Durchschnitt.' }));
}
