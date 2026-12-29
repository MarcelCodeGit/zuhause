// Rezeptideen: alle Gerichte aus angebote/gerichte-liste.js zum Stöbern und Filtern.
// Sie liegen fest in der App. In eure Rezepte kommt nur, was ihr übernehmt oder einplant.
import { fill, h, icon, todayISO } from '../../ui.js';
import { norm } from '../shopping/catalog.js';
import { weekStartISO } from './common.js';
import { blocked, couponsIn, GERICHTE, isHack, istVegan, istVegetarisch, KUECHEN, KURSE, offerBlocked, offersFor, SORTEN } from '../angebote/gerichte.js';
import { naehrwerte, openDish, pic } from '../angebote/gericht.js';
import { openTaste } from '../angebote/geschmack.js';
import { createStand } from '../angebote/stand.js';

const PAGE = 30;
const LAND = { ...KUECHEN, us: 'Amerikanisch' };
const fishy = (d) => d.traits.has('fisch') || d.traits.has('meer');
const meaty = (d) => Object.keys(SORTEN).some((t) => t !== 'fisch' && t !== 'meer' && d.traits.has(t));
const inSeason = (d, month) => { if (!d.months) return true; const [a, b] = d.months; return a <= b ? month >= a && month <= b : month >= a || month <= b; };
const hash = (s) => { let x = 2166136261; for (const c of s) { x ^= c.codePointAt(0); x = Math.imul(x, 16777619); } return ((x >>> 0) % 1000) / 1000; };

// Suche in Titel, Zutaten, Land und Gang. Alle Wörter müssen vorkommen
const hay = new Map(GERICHTE.map((d) => [d, norm([d.title, ...d.ingredients.map((i) => i.name), LAND[d.cuisine], KURSE[d.kurs], istVegetarisch(d) ? 'vegetarisch' : '', istVegan(d) ? 'vegan' : ''].join(' '))]));

const SORT = { bunt: 'Gemischt', schnell: 'Schnellste', angebot: 'Viele Angebote', kcal: 'Wenig Kalorien', az: 'A bis Z' };

export function ideaList(k) {
  const s = createStand(k.ctx);
  const f = { q: '', kurs: '', land: new Set(), an: new Set(s.tasteSet() ? ['passt'] : []), sort: 'bunt' };
  let limit = PAGE;
  let shown = [];

  // Was gerade gilt: Prospekt, Coupons, Vorrat, Geschmack. Neu gerechnet wird nur, wenn sich davon etwas ändert
  let now = { key: '' };
  function state() {
    const { now: a, next: b } = s.leaflets();
    const leaflet = a || b;
    const key = JSON.stringify([leaflet && [leaflet.id, leaflet.version], s.coupons(), s.raw(), todayISO()]);
    if (key === now.key) return now;
    const taste = s.taste();
    const coupons = s.couponsFor(leaflet);
    now = { key, leaflet, taste, coupons, offers: leaflet ? s.offers(leaflet).filter((o) => !offerBlocked(o, taste)) : [], index: new Map(), deals: new Map(), fits: new Map() };
    return now;
  }
  // Wie viele Zutaten gibt es gerade mit Angebot oder Coupon?
  function deals(d) {
    const n = state();
    if (!n.deals.has(d)) {
      const used = offersFor(d, n.offers, n.taste, n.index);
      const extra = couponsIn(d, n.coupons);
      const all = new Set([...used, ...extra].map((u) => u.ingredient));
      n.deals.set(d, { n: all.size, main: [...all].some((i) => i.main) });
    }
    return n.deals.get(d);
  }
  const fits = (d) => { const n = state(); if (!n.fits.has(d)) n.fits.set(d, !blocked(d, n.taste)); return n.fits.get(d); };
  const pantry = () => new Set(k.pantry.all().map((p) => norm(p.name)));
  let have = new Set();

  // Filter: [Beschriftung, Prüfung, Gruppe]. Aus einer Gruppe gilt immer nur einer
  const FILTER = {
    passt: ['Passt zu euch', fits],
    veg: ['Vegetarisch', istVegetarisch, 'art'],
    vegan: ['Vegan', istVegan, 'art'],
    angebot: ['Im Angebot', (d) => { const x = deals(d); return x.main || x.n > 1; }],
    t20: ['Bis 20 Min.', (d) => d.minutes <= 20, 'zeit'],
    t30: ['Bis 30 Min.', (d) => d.minutes <= 30, 'zeit'],
    hack: ['Mit Hackfleisch', isHack, 'art'],
    fleisch: ['Mit Fleisch', meaty, 'art'],
    fisch: ['Mit Fisch', fishy, 'art'],
    kcal: ['Bis 600 kcal', (d) => naehrwerte(d)?.kcal <= 600],
    eiweiss: ['Ab 30 g Eiweiß', (d) => naehrwerte(d)?.protein >= 30],
    guenstig: ['Günstig', (d) => d.flags.has('g')],
    topf: ['Ein Topf', (d) => d.flags.has('t')],
    ofen: ['Aus dem Ofen', (d) => d.flags.has('o')],
    saison: ['Nur jetzt Saison', (d) => Boolean(d.months) && inSeason(d, Number(todayISO().slice(5, 7)))],
    vorrat: ['Vorrat nutzen', (d) => d.ingredients.some((i) => i.main && (have.has(i.raw) || have.has(i.key)))],
  };
  const usable = (id) => (id === 'passt' ? s.tasteSet() : id === 'kcal' || id === 'eiweiss' ? Boolean(naehrwerte(GERICHTE[0])) : id === 'angebot' ? Boolean(state().leaflet || state().coupons.count) : id === 'vorrat' ? have.size > 0 : true);

  const words = () => norm(f.q).split(' ').filter(Boolean);
  // skip = diese Reihe außer Acht lassen, um zu zählen, was ein weiterer Filter brächte
  function select({ kurs = f.kurs, land = f.land, an = f.an } = {}) {
    const w = words();
    const tests = [...an].filter(usable).map((id) => FILTER[id][1]);
    return GERICHTE.filter((d) => (!kurs || d.kurs === kurs) && (!land.size || land.has(d.cuisine)) && w.every((x) => hay.get(d).includes(x)) && tests.every((t) => t(d)));
  }
  function sorted(list) {
    const week = weekStartISO();
    const month = Number(todayISO().slice(5, 7));
    const liked = new Set(state().taste.gern);
    const q = norm(f.q);
    const az = (a, b) => a.title.localeCompare(b.title, 'de');
    const mix = new Map(list.map((d) => [d, hash(week + d.id) + (inSeason(d, month) ? 0 : 1) - (liked.has(d.id) ? 1 : 0)]));
    const by = {
      bunt: (a, b) => mix.get(a) - mix.get(b),
      schnell: (a, b) => a.minutes - b.minutes || az(a, b),
      angebot: (a, b) => deals(b).n - deals(a).n || mix.get(a) - mix.get(b),
      kcal: (a, b) => (naehrwerte(a)?.kcal ?? 9e9) - (naehrwerte(b)?.kcal ?? 9e9) || az(a, b),
      az,
    }[f.sort === 'bunt' && f.an.has('angebot') ? 'angebot' : f.sort];
    const inTitle = (d) => (q && norm(d.title).includes(q) ? 0 : 1);
    return [...list].sort((a, b) => (q ? inTitle(a) - inTitle(b) : 0) || by(a, b));
  }

  // ---------- Oberfläche ----------
  const search = h('input', { class: 'input', type: 'search', placeholder: `${GERICHTE.length} Ideen durchsuchen`, 'aria-label': 'Rezeptideen durchsuchen' });
  let timer = null;
  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { f.q = search.value; changed(); }, 120); });
  const row = (label, cls = '') => h('div', { class: `segmented compact idea-row ${cls}`, role: 'group', 'aria-label': label });
  const chip = (id, label, onclick) => h('button', { type: 'button', dataset: { k: id }, onclick }, h('span', { text: label }), h('small'));
  const kurse = row('Gang');
  kurse.append(chip('', 'Alle', () => { f.kurs = ''; changed(); }), ...Object.entries(KURSE).map(([id, label]) => chip(id, label, () => { f.kurs = f.kurs === id ? '' : id; changed(); })));
  const laender = row('Küche');
  laender.append(...Object.entries(LAND).map(([id, label]) => [id, label, GERICHTE.filter((d) => d.cuisine === id).length]).sort((a, b) => b[2] - a[2]).map(([id, label]) => chip(id, label, () => { if (!f.land.delete(id)) f.land.add(id); changed(); })));
  const filter = row('Filter');
  filter.append(...Object.entries(FILTER).map(([id, [label, , group]]) => chip(id, label, () => {
    if (!f.an.delete(id)) { if (group) for (const x of [...f.an]) if (FILTER[x][2] === group) f.an.delete(x); f.an.add(id); }
    changed();
  })));
  const count = h('strong', { role: 'status' });
  const reset = h('button', { class: 'link-btn', type: 'button', text: 'Zurücksetzen', onclick: () => { f.q = ''; search.value = ''; f.kurs = ''; f.land.clear(); f.an = new Set(s.tasteSet() ? ['passt'] : []); changed(); } });
  const dice = h('button', { class: 'icon-btn filled', type: 'button', 'aria-label': 'Zufälliges Gericht', title: 'Zufälliges Gericht', onclick: () => { if (shown.length) show(shown[Math.floor(Math.random() * shown.length)]); } }, icon('shuffle'));
  const sort = h('select', { class: 'input idea-sort', 'aria-label': 'Sortieren', onchange: () => { f.sort = sort.value; changed(); } }, Object.entries(SORT).map(([id, label]) => h('option', { value: id, text: label })));
  const note = h('span');
  const taste = h('button', { class: 'link-btn', type: 'button', onclick: () => { const first = !s.tasteSet(); openTaste(s, { onSaved: () => { if (first) f.an.add('passt'); changed(); } }); } });
  const hint = h('p', { class: 'hint idea-hint' }, note, ' ', taste);
  const grid = h('div', { class: 'idea-grid' });
  const more = h('button', { class: 'btn secondary block idea-more', type: 'button', onclick: () => { limit += PAGE; drawGrid(true); } });
  const el = h('div', { class: 'ideas' }, h('div', { class: 'idea-search' }, search, dice), kurse, laender, filter, h('div', { class: 'idea-line' }, h('span', { class: 'grow' }, count, reset), sort), hint, grid, more);
  // Weiter unten lädt es von selbst nach
  if ('IntersectionObserver' in window) new IntersectionObserver((e) => { if (e[0].isIntersecting && !more.hidden) more.click(); }, { rootMargin: '600px' }).observe(more);

  const saved = () => new Set(k.recipes.all().map((r) => norm(r.title)));
  function show(d) {
    const n = state();
    openDish(s, d, { leaflet: n.leaflet, offers: n.leaflet ? s.offers(n.leaflet) : [], free: true, onTaste: () => draw() });
  }
  function card(d, mine) {
    const n = naehrwerte(d);
    const x = deals(d);
    const own = mine.has(norm(d.title));
    return h('button', { class: 'idea-card', type: 'button', onclick: () => show(d) },
      h('span', { class: 'idea-top' }, h('span', { class: 'emoji', 'aria-hidden': 'true', text: pic(d) }),
        istVegetarisch(d) ? h('span', { class: 'idea-mark', role: 'img', 'aria-label': 'vegetarisch', title: 'Vegetarisch' }, icon('leaf')) : null,
        own ? h('span', { class: 'idea-mark own', role: 'img', 'aria-label': 'in euren Rezepten', title: 'In euren Rezepten' }, icon('check')) : null),
      h('span', { class: 'title', text: d.title }),
      h('span', { class: 'sub', text: [`${d.minutes} Min.`, n ? `${n.kcal} kcal` : ''].filter(Boolean).join(' · ') }),
      h('span', { class: 'sub', text: [LAND[d.cuisine], d.kurs === 'h' ? '' : KURSE[d.kurs]].filter(Boolean).join(' · ') }),
      x.n ? h('span', { class: 'pill deal', text: `${x.n} im Angebot` }) : null);
  }
  function drawGrid(add = false) {
    const mine = saved();
    if (add) grid.append(...shown.slice(grid.childElementCount, limit).map((d) => card(d, mine)));
    else fill(grid, shown.length ? shown.slice(0, limit).map((d) => card(d, mine)) : h('div', { class: 'empty' }, h('div', { class: 'big', text: '🍽️' }), h('strong', { text: 'Dazu passt nichts' }), h('span', { text: 'Nehmt einen Filter weg oder sucht nach einer anderen Zutat.' })));
    more.hidden = shown.length <= limit;
    more.textContent = `${Math.min(PAGE, shown.length - limit)} weitere`;
  }
  function drawChips() {
    const set = (b, on, n) => { b.setAttribute('aria-pressed', String(on)); b.disabled = !on && !n; b.lastChild.textContent = n == null ? '' : String(n); };
    for (const b of kurse.children) set(b, b.dataset.k === f.kurs, select({ kurs: b.dataset.k }).length);
    const all = select({ land: new Set() });
    for (const b of laender.children) set(b, f.land.has(b.dataset.k), all.filter((d) => d.cuisine === b.dataset.k).length);
    for (const b of filter.children) {
      const id = b.dataset.k;
      b.hidden = !usable(id);
      if (b.hidden) continue;
      const group = FILTER[id][2];
      set(b, f.an.has(id), select({ an: new Set([...[...f.an].filter((x) => !group || FILTER[x][2] !== group), id]) }).length);
    }
  }
  function changed() { limit = PAGE; draw(); }
  function draw() {
    have = pantry();
    const out = f.an.has('passt') && usable('passt') ? select({ an: new Set([...f.an].filter((x) => x !== 'passt')) }).length : 0;
    shown = sorted(select());
    count.textContent = `${shown.length} ${shown.length === 1 ? 'Gericht' : 'Gerichte'}`;
    reset.hidden = !(f.q || f.kurs || f.land.size || [...f.an].some((x) => x !== 'passt') || (s.tasteSet() && !f.an.has('passt')));
    const veggie = f.an.has('veg') || f.an.has('vegan');
    const set = s.tasteSet();
    const less = out - shown.length;
    note.textContent = [veggie ? 'Bei Käse, Currypaste und Fertigteig entscheidet die Packung.' : '', !set ? (veggie ? '' : 'Mögt ihr etwas nicht?') : less > 0 ? `${less} ausgeblendet, weil ${less === 1 ? 'es' : 'sie'} nicht zu euch ${less === 1 ? 'passt' : 'passen'}.` : ''].filter(Boolean).join(' ');
    taste.textContent = set ? 'Vorlieben ändern' : 'Vorlieben festlegen';
    taste.hidden = set ? less <= 0 : veggie;
    hint.hidden = !note.textContent;
    drawChips();
    drawGrid();
  }
  for (const t of ['leaflets', 'leaflet_status']) k.ctx.collectionReady(t).then(() => { if (el.isConnected) draw(); });
  return { el, draw, search(q) { search.value = q; f.q = q; f.kurs = ''; f.land.clear(); limit = PAGE; draw(); } };
}
