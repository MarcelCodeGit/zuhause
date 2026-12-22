// Darstellung: Hell, Dunkel, Automatisch (nur dieses Gerät). Logik: js/theme-init.js
import { h, icon, openSheet, fill } from '../../ui.js';

export function themeLabel() {
  const t = window.ZuhauseTheme.get();
  return t.mode === 'light' ? 'hell' : t.mode === 'dark' ? 'dunkel' : { system: 'wie das Gerät', sun: 'bei Sonnenuntergang', times: `${t.from} bis ${t.to}` }[t.when];
}
const mini = (bg, card, ink) => `<svg viewBox="0 0 92 124" aria-hidden="true"><rect width="92" height="124" fill="${bg}"/><rect x="9" y="12" width="44" height="7" rx="3.5" fill="${ink}"/><rect x="9" y="23" width="30" height="7" rx="3.5" fill="${ink}"/><rect x="9" y="38" width="74" height="40" rx="9" fill="${card}"/><circle cx="20" cy="49" r="5" fill="#FFC85C"/><rect x="30" y="47" width="34" height="4" rx="2" fill="${ink}"/><circle cx="20" cy="66" r="5" fill="#FFC85C"/><rect x="30" y="64" width="26" height="4" rx="2" fill="${ink}"/><rect x="9" y="84" width="34" height="30" rx="8" fill="${card}"/><rect x="49" y="84" width="34" height="30" rx="8" fill="${card}"/><path d="M15 107l7-6 6 3 9-8M56 106v-6M62 106v-11M68 106v-8M74 106v-13" stroke="${ink}" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`;
const L = mini('#ECEEED', '#FFFFFF', '#141617');
const D = mini('#0C0D0E', '#25282A', '#F4F5F5');
const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function openDisplay(after = () => {}) {
  const T = window.ZuhauseTheme;
  const box = h('div', { class: 'theme-box' });
  const set = (patch) => { T.set(patch); draw(); };
  function draw() {
    const t = T.get();
    const card = (mode, label, art) => h('button', { type: 'button', class: 'theme-opt', 'aria-pressed': String(t.mode === mode), onclick: () => set({ mode }) }, h('span', { class: 'theme-art', html: art }), label);
    const when = (id, label, sub, extra = null) => h('div', { class: 'list-row' }, h('label', { class: 'theme-when' }, h('span', { class: 'grow' }, h('div', { class: 'title', text: label }), h('div', { class: 'sub', text: sub })), h('input', { type: 'radio', name: 'theme-when', checked: t.when === id, onchange: () => set({ when: id }) })), extra);
    const s = T.sun(new Date(), 48.2, 10.05);
    const time = (key, label) => h('input', { class: 'input', type: 'time', value: t[key], 'aria-label': label, onchange: (e) => { if (e.target.value) set({ [key]: e.target.value }); } });
    fill(box,
      h('div', { class: 'theme-opts' }, card('light', 'Hell', L), card('dark', 'Dunkel', D), card('auto', 'Automatisch', `${L}<i>${D}</i>`)),
      t.mode === 'auto' ? [h('div', { class: 'section-title', text: 'Wann gewechselt wird' }), h('div', { class: 'list' },
        when('system', 'Wie das Gerät', 'folgt Android, iPhone oder Windows'),
        when('sun', 'Bei Sonnenuntergang', `heute ab ${hm(s.set)} Uhr, wieder hell ab ${hm(s.rise)} Uhr`),
        when('times', 'Feste Zeiten', `dunkel von ${t.from} bis ${t.to} Uhr`)),
      t.when === 'times' ? h('div', { class: 'row', style: { marginTop: '12px' } }, h('label', { class: 'field' }, h('span', { text: 'Dunkel ab' }), time('from', 'Dunkel ab')), h('label', { class: 'field' }, h('span', { text: 'Hell ab' }), time('to', 'Hell ab'))) : null] : null,
      h('div', { class: 'list', style: { marginTop: '14px' } }, h('div', { class: 'list-row' }, h('span', { class: 'grow' }, h('div', { class: 'title', text: 'Im Laden immer hell' }), h('div', { class: 'sub', text: 'Der Einkaufsmodus bleibt hell und gut lesbar' })),
        h('input', { type: 'checkbox', class: 'switch', role: 'switch', checked: t.shopLight, 'aria-label': 'Im Laden immer hell', onchange: (e) => set({ shopLight: e.target.checked }) }))));
  }
  draw();
  const sheet = openSheet({ title: 'Darstellung', body: [h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Gilt nur für dieses Gerät.' }), box], footer: [h('button', { class: 'btn', type: 'button', onclick: () => sheet.close() }, icon('check'), 'Fertig')], onClose: after });
}
