// Vorlieben: Was kommt auf den Tisch, was nicht? Und alle passenden Gerichte zum Durchgehen und Streichen.
import { h, icon, openSheet, toast } from '../../ui.js';
import { norm } from '../shopping/catalog.js';
import { ALLERGIE, badMeat, blocked, GERICHTE, HACK_TEXT, isHack, KUECHEN, MERKMAL, NICHT_GRUPPEN, SORTEN, ZEITEN, ZIELE } from './gerichte.js';
import { factsOf, openDish, pic } from './gericht.js';

const chips = (all, picked, onChange) => {
  const row = h('div', { class: 'chip-row wrap' });
  row.append(...Object.entries(all).map(([id, label]) => {
    const b = h('button', { class: 'chip-btn small', type: 'button', 'aria-pressed': String(picked.has(id)), text: label, onclick: () => {
      if (picked.has(id)) picked.delete(id); else picked.add(id);
      b.setAttribute('aria-pressed', String(picked.has(id)));
      onChange?.();
    } });
    return b;
  }));
  return row;
};
const segment = (options, value, onPick) => {
  const row = h('div', { class: 'segmented wrap' });
  const draw = (v) => row.replaceChildren(...options.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(id === v), text: label, onclick: () => { onPick(id); draw(id); } })));
  draw(value);
  return row;
};
const part = (title, hint, ...rest) => h('section', { class: 'an-part' }, h('h3', { text: title }), hint ? h('p', { class: 'hint', text: hint }) : null, ...rest);

const labels = (ids) => Object.fromEntries(ids.map((id) => [id, MERKMAL[id]]));
// Viele Zutaten, nach Gruppen zum Aufklappen. Zugeklappt steht da, was gewählt ist
const groups = (all, picked, onChange, open) => h('div', { class: 'an-nos' }, Object.entries(all).map(([title, ids], i) => {
  const chosen = h('small');
  const show = () => { const l = ids.filter((id) => picked.has(id)).map((id) => MERKMAL[id]); chosen.textContent = l.join(', '); chosen.hidden = !l.length; };
  show();
  return h('details', { class: 'an-group', open: open && !i }, h('summary', {}, h('span', { class: 'grow' }, title, chosen), h('span', { class: 'an-n', text: String(ids.length) })), chips(labels(ids), picked, () => { show(); onChange(); }));
}));

export function openTaste(s, { onSaved } = {}) {
  const t = s.taste();
  const first = !s.tasteSet();
  const meat = new Set(t.fleisch || []);
  const no = new Set(t.nicht);
  const cuisine = new Set(t.kueche);
  const goals = new Set(t.ziele);
  let { hack, zeit } = t;
  const text = h('input', { class: 'input', type: 'text', maxlength: '300', value: t.text, placeholder: 'Noch etwas? z. B. Artischocken', 'aria-label': 'Weitere Zutaten, die ihr nicht mögt' });
  const hackPart = part('Rinderhack', 'So oft steckt es in den Vorschlägen für eine Woche.', segment(Object.entries(HACK_TEXT), hack, (v) => { hack = v; }));
  const count = h('p', { class: 'hint an-count', role: 'status' });
  const collect = () => ({ fleisch: [...meat], hack, nicht: [...no], text: text.value.trim(), kueche: [...cuisine], ziele: [...goals], zeit, nie: t.nie, gern: t.gern, fertig: true });
  const update = () => {
    hackPart.hidden = !meat.has('hack');
    const now = collect();
    const n = GERICHTE.filter((d) => !blocked(d, now)).length;
    count.textContent = `${n} ${n === 1 ? 'Gericht passt' : 'Gerichte passen'} zu euch.${meat.size ? '' : ' Alle ohne Fleisch und Fisch.'}`;
  };
  text.addEventListener('input', update);
  const store = async (then) => {
    const v = collect();
    s.saveTaste(() => ({ fleisch: v.fleisch, hack: v.hack, nicht: v.nicht, text: v.text, kueche: v.kueche, ziele: v.ziele, zeit: v.zeit, fertig: true }));
    sheet.close();
    onSaved?.();
    then?.();
  };
  const sheet = openSheet({
    title: 'Was schmeckt euch?', wide: true,
    body: [
      part('Fleisch und Fisch', 'Tippt an, was ihr esst. Alles andere kommt nie in die Vorschläge.', chips(SORTEN, meat, update)),
      hackPart,
      part('Mögen wir nicht', 'Gerichte und Angebote damit werden nicht mehr vorgeschlagen.', groups(NICHT_GRUPPEN, no, update, first), text),
      part('Vertragen wir nicht', 'Die App prüft nur die Namen der Zutaten. Bei Allergien bitte immer die Packung lesen.', chips(labels(ALLERGIE), no, update)),
      part('Kochen wir gern', null, chips(KUECHEN, cuisine)),
      part('Unter der Woche höchstens', null, segment(ZEITEN.map((z) => [z, z === 90 ? 'Egal' : `${z} Min.`]), zeit, (v) => { zeit = v; })),
      part('Ist uns wichtig', null, chips(ZIELE, goals)),
      count],
    footer: [
      h('button', { class: 'btn secondary', type: 'button', text: 'Gerichte durchgehen', onclick: () => store(() => openDishes(s, { onSaved })) }),
      h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => store(() => toast(first ? 'Gemerkt. Vorschläge kommen jetzt nur noch passend.' : 'Gespeichert')) })],
  });
  update();
}

// Alle passenden Gerichte: streichen, was euch nicht schmeckt, oder öfter vorschlagen lassen
export function openDishes(s, { onSaved } = {}) {
  const q = h('input', { class: 'input', type: 'search', placeholder: 'Gericht oder Zutat suchen', 'aria-label': 'Gerichte durchsuchen' });
  const list = h('div', { class: 'an-dishes' });
  const sum = h('p', { class: 'hint', role: 'status' });
  const nie = new Set(s.taste().nie);
  const gern = new Set(s.taste().gern);
  let timer = null;
  let dirty = false;
  const flush = () => { clearTimeout(timer); if (!dirty) return; dirty = false; s.saveTaste(() => ({ nie: [...nie], gern: [...gern] })); };
  const later = () => { dirty = true; clearTimeout(timer); timer = setTimeout(flush, 1200); count(); };
  const taste = { ...s.taste(), nie: [] };
  const fit = GERICHTE.filter((d) => !badMeat(d.traits, taste) && !blocked(d, taste));
  const count = () => { sum.textContent = `${fit.filter((d) => !nie.has(d.id)).length} im Topf${nie.size ? `, ${nie.size} gestrichen` : ''}. Tippt auf ein Gericht, um Zutaten und Zubereitung zu sehen.`; };
  const row = (d) => {
    const like = h('button', { class: 'icon-btn', type: 'button' }, icon('heart'));
    const drop = h('button', { class: 'icon-btn', type: 'button' });
    const el = h('div', { class: 'list-row an-dish' },
      h('button', { class: 'an-open', type: 'button', onclick: () => openDish(s, d) }, h('span', { class: 'emoji', text: pic(d) }), h('span', { class: 'grow' }, h('span', { class: 'title', text: d.title }), h('span', { class: 'sub', text: factsOf(d) }))),
      like, drop);
    const draw = () => {
      el.classList.toggle('out', nie.has(d.id));
      like.hidden = nie.has(d.id);
      like.setAttribute('aria-pressed', String(gern.has(d.id)));
      like.setAttribute('aria-label', gern.has(d.id) ? `${d.title} nicht mehr öfter vorschlagen` : `${d.title} öfter vorschlagen`);
      drop.replaceChildren(icon(nie.has(d.id) ? 'undo' : 'close'));
      drop.setAttribute('aria-label', nie.has(d.id) ? `${d.title} wieder aufnehmen` : `${d.title} streichen`);
    };
    like.addEventListener('click', () => { if (gern.has(d.id)) gern.delete(d.id); else gern.add(d.id); draw(); later(); });
    drop.addEventListener('click', () => { if (nie.has(d.id)) nie.delete(d.id); else { nie.add(d.id); gern.delete(d.id); } draw(); later(); });
    draw();
    return el;
  };
  const cold = (d) => d.traits.has('rohschinken') || d.traits.has('salami');
  const animal = (d) => Object.keys(SORTEN).some((x) => d.traits.has(x));
  const main = (test) => (d) => d.kurs === 'h' && test(d);
  const GROUPS = [
    ['Vorspeisen', (d) => d.kurs === 'v'],
    ['Mit Rinderhack', main(isHack)], ['Mit Serrano, Parma oder Salami', main((d) => !isHack(d) && cold(d))], ['Mit anderem Fleisch oder Fisch', main((d) => !isHack(d) && !cold(d) && animal(d))],
    ...Object.entries(KUECHEN).map(([id, label]) => [`Vegetarisch: ${label}`, main((d) => !animal(d) && d.cuisine === id)]),
    ['Nachtische', (d) => d.kurs === 'n'],
  ];
  const draw = () => {
    const w = norm(q.value);
    const hits = fit.filter((d) => !w || norm(d.title).includes(w) || d.ingredients.some((i) => norm(i.name).includes(w)));
    list.replaceChildren(...GROUPS.map(([title, test]) => [title, hits.filter(test).sort((a, b) => a.title.localeCompare(b.title, 'de'))]).filter(([, l]) => l.length).map(([title, l]) => {
      const inner = h('div', { class: 'list' });
      const fillIn = () => { if (!inner.childElementCount) inner.append(...l.map(row)); }; // Zeilen erst beim Aufklappen bauen
      const el = h('details', { class: 'an-group', open: Boolean(w) }, h('summary', {}, h('span', { class: 'grow', text: title }), h('span', { class: 'an-n', text: String(l.length) })), inner);
      if (w) fillIn();
      el.addEventListener('toggle', () => { if (el.open) fillIn(); });
      return el;
    }));
    if (!hits.length) list.append(h('p', { class: 'hint', text: 'Dazu passt gerade nichts.' }));
  };
  q.addEventListener('input', draw);
  count();
  draw();
  openSheet({ title: 'Eure Gerichte', wide: true, body: [sum, q, list], onClose: () => { flush(); onSaved?.(); } });
}
