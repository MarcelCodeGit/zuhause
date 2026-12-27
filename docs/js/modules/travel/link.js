// „Flug per Link“: Skyscanner-Link → genau diese Reise beobachten.
import { h, icon, toast, openSheet, todayISO, fmtPrice } from '../../ui.js';
import { AIRPORT_NAME, toCodes, codesValid } from './airports.js';
import { STOPS_ORDER, checkedChoices, tripText, searchesPerMonth, PLAN_LIMIT } from './common.js';

// Skyscanner benutzt für Städte eigene Kürzel
const CITY = { muni: 'MUC', stut: 'STR', fran: 'FRA', berl: 'BER', hamb: 'HAM', duss: 'DUS', koel: 'CGN', colo: 'CGN', lond: 'LHR', pari: 'CDG', mila: 'MXP', rome: 'FCO', nyca: 'JFK', tyoa: 'HND' };

// → { from, to, o, r, adults, children, direct } oder null, wenn es kein Skyscanner-Link ist.
// Kurzlinks aus der App enthalten keine Daten → { partial: true }
export function parseFlightLink(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (!/(^|\.)skyscanner\.[a-z.]+$|(^|\.)skyscanner\.app\.link$/.test(u.hostname)) return null;
  const code = (v) => { const c = String(v || '').toLowerCase(); return /^[a-z]{3}$/.test(c) ? c.toUpperCase() : CITY[c] || ''; };
  const day = (v) => { const m = String(v || '').match(/^(\d\d)(\d\d)(\d\d)$/); if (!m) return ''; const iso = `20${m[1]}-${m[2]}-${m[3]}`; return Number.isNaN(Date.parse(`${iso}T12:00:00Z`)) || new Date(`${iso}T12:00:00Z`).toISOString().slice(0, 10) !== iso ? '' : iso; };
  const m = u.pathname.match(/\/transport\/[^/]+\/([a-z]{3,4})\/([a-z]{3,4})(?:\/(\d{6}))?(?:\/(\d{6}))?/i);
  if (!m) return { partial: true, from: '', to: '', o: '', r: '', adults: 2, children: 0, direct: false };
  const q = u.searchParams;
  const adults = Number(q.get('adultsv2') || q.get('adults')) || 1;
  const kids = q.get('childrenv2');
  const children = kids ? kids.split(/[|,]/).filter(Boolean).length : Number(q.get('children')) || 0;
  const t = { from: code(m[1]), to: code(m[2]), o: day(m[3]), r: day(m[4]), adults: Math.min(9, adults), children: Math.min(8, children), direct: q.get('preferdirects') === 'true' };
  return { ...t, partial: !t.from || !t.to || !t.o };
}

export function openFlightLink({ watches, trip, title = 'Flug per Link', onSaved }) {
  const t = { ...(trip || {}) };
  let stops = t.direct ? 1 : 0; let checked = 0; let hours = 48;
  const field = (label, el, hint) => h('label', { class: 'field' }, h('span', { text: label }), el, hint || null);
  const seg = (options, get, set) => { const el = h('div', { class: 'segmented equal', role: 'group' }); const draw = () => el.replaceChildren(...options().map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(v === get()), text: l, onclick: () => { set(v); draw(); sync(); } }))); draw(); return { el, draw }; };
  const inp = (v, props) => h('input', { class: 'input', value: v ?? '', ...props, oninput: () => sync() });
  const from = inp(t.from, { placeholder: 'z. B. München', autocomplete: 'off' }); const to = inp(t.to, { placeholder: 'z. B. Madeira', autocomplete: 'off' });
  const o = inp(t.o, { type: 'date', min: todayISO(1) }); const r = inp(t.r, { type: 'date', min: todayISO(1) });
  const adults = inp(t.adults || 2, { type: 'number', min: '1', max: '9', inputmode: 'numeric' }); const children = inp(t.children || 0, { type: 'number', min: '0', max: '8', inputmode: 'numeric' });
  const limit = inp('', { type: 'number', min: '1', inputmode: 'decimal', placeholder: 'z. B. 380' });
  const people = () => ({ a: Math.max(1, Math.min(9, Number(adults.value) || 1)), c: Math.max(0, Math.min(8, Number(children.value) || 0)) });
  const head = h('div', { class: 'link-trip' });
  const total = h('span', { class: 'hint' });
  const cost = h('span', { class: 'hint' });
  const error = h('div', { class: 'form-error', role: 'alert' });
  const name = (v) => { const c = toCodes(v).split(',')[0]; return AIRPORT_NAME[c] || c || ''; };
  const auto = () => `${name(from.value)} nach ${name(to.value)}`.slice(0, 80);
  const stopSeg = seg(() => STOPS_ORDER, () => stops, (v) => { stops = v; });
  const bagSeg = seg(() => checkedChoices(people().a + people().c), () => checked, (v) => { checked = v; });
  const howSeg = seg(() => [[48, 'Alle 2 Tage'], [24, 'Täglich']], () => hours, (v) => { hours = v; });
  function sync() {
    const { a, c } = people(); const n = a + c; const v = Number(String(limit.value).replace(',', '.'));
    const ok = from.value && to.value && o.value;
    head.replaceChildren(h('strong', { text: ok ? auto() : 'Bitte die Reise ergänzen' }), h('span', { text: ok ? tripText(o.value, r.value) : 'Im Link standen nicht alle Angaben.' }), h('span', { text: [`${a} Erwachsene${a === 1 ? 'r' : ''}`, c ? `${c} Kind${c > 1 ? 'er' : ''}` : null].filter(Boolean).join(', ') }));
    total.textContent = v > 0 && n > 1 ? `Pro Person, gesamt ${fmtPrice(Math.round(v * n))}.` : n > 1 ? 'Preis pro Person.' : '';
    const mine = Math.ceil(720 / hours);
    const others = watches.all().filter((w) => w.active).reduce((s, w) => s + searchesPerMonth(w), 0);
    cost.textContent = `Etwa ${mine} Suchen im Monat${checked ? ', dazu einmal bis zu 3 für den Kofferpreis' : ''}. ${PLAN_LIMIT - mine - others >= 0 ? `Danach bleiben ${PLAN_LIMIT - mine - others} frei.` : 'Das ist mehr, als gratis geht.'}`;
  }
  for (const el of [adults, children]) el.addEventListener('input', () => { const n = people().a + people().c; if (checked > 1) checked = n; bagSeg.draw(); });
  const more = h('details', { class: 'more-filters', open: Boolean(t.partial) }, h('summary', {}, icon('edit'), 'Reise anpassen'),
    h('div', { class: 'row' }, field('Von', from), field('Nach', to)), h('div', { class: 'row' }, field('Hinflug', o), field('Rückflug', r)), h('div', { class: 'row' }, field('Erwachsene', adults), field('Kinder', children)));
  sync();
  const sheet = openSheet({ title, body: [head, more, h('div', { class: 'field' }, h('span', { text: 'Umstiege' }), stopSeg.el), h('div', { class: 'field' }, h('span', { text: 'Koffer zum Aufgeben' }), bagSeg.el), field('Melden unter (€)', limit, total), h('div', { class: 'field' }, h('span', { text: 'Wie oft?' }), howSeg.el, cost), error],
    footer: [h('button', { class: 'btn', type: 'button', text: 'Diesen Flug beobachten', onclick: save })] });
  function save() {
    const fail = (m) => { error.textContent = m; error.scrollIntoView({ block: 'nearest' }); };
    const f = toCodes(from.value).split(',')[0]; const z = toCodes(to.value).split(',')[0]; const { a, c } = people();
    if (!codesValid(f) || !codesValid(z)) { more.open = true; return fail('Bitte Abflug und Ziel eintragen, z. B. München und Madeira.'); }
    if (!o.value || o.value <= todayISO(0)) { more.open = true; return fail('Bitte einen Hinflug in der Zukunft wählen.'); }
    if (r.value && r.value < o.value) { more.open = true; return fail('Der Rückflug liegt vor dem Hinflug.'); }
    const v = Number(String(limit.value).replace(',', '.'));
    if (!(v > 0)) return fail('Bitte eintragen, unter welchem Preis pro Person ihr eine Nachricht wollt.');
    const twin = watches.all().find((w) => w.active && w.kind === 'flight' && w.params?.outbound === o.value && (w.params.return || '') === r.value && w.params.from === f && w.params.to === z);
    if (twin) { sheet.close(); toast('Diesen Flug beobachtet ihr schon'); onSaved?.(twin.id); return undefined; }
    const params = { from: f, to: z, outbound: o.value, return: r.value || null, stops, adults: a, children: c, sources: ['skyscanner'], link: true };
    if (checked) params.checked = checked;
    const id = watches.insert({ kind: 'flight', params, threshold: Math.round(v * (a + c) * 100) / 100, currency: 'EUR', title: auto(), check_every_hours: hours, active: true, next_check_at: new Date().toISOString(), last_error: null, last_notified_price: null, last_price: null, best_price: null, last_result: null, last_checked_at: null }).id;
    sheet.close(); toast('Läuft! Der erste Preis kommt in spätestens 3 Stunden.'); onSaved?.(id);
    return undefined;
  }
}

// Link von Hand einfügen (iPhone, PC)
export function openLinkPaste({ watches, onSaved }) {
  const input = h('input', { class: 'input', type: 'url', placeholder: 'https://www.skyscanner.de/transport/…', autocomplete: 'off' });
  const error = h('div', { class: 'form-error', role: 'alert' });
  const sheet = openSheet({ title: 'Flug per Link', body: [h('label', { class: 'field' }, h('span', { text: 'Skyscanner-Link' }), input, h('span', { class: 'hint', text: 'Den Flug im Browser suchen, die Adresse oben kopieren und hier einfügen.' })), error],
    footer: [h('button', { class: 'btn', type: 'button', text: 'Weiter', onclick: () => {
      const trip = parseFlightLink((input.value.match(/https?:\/\/\S+/) || [''])[0]);
      if (!trip) { error.textContent = 'Das ist kein Skyscanner-Link.'; return; }
      sheet.close(); openFlightLink({ watches, trip, onSaved });
    } })] });
  setTimeout(() => input.focus(), 50);
}
