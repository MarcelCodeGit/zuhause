// „Geld“: Kostenradar fürs gemeinsame Konto, Sparen & Depot, Steuer (privat je Person)
import { h, toast } from '../../ui.js';
import { costsView } from '../wir/costs.js';
import { savingsView } from './savings.js';
import { taxView } from './tax.js';

const TABS = [['konto', 'Konto'], ['sparen', 'Sparen'], ['steuer', 'Steuer']];

export default {
  async mount(root, ctx) {
    const me = ctx.user.id;
    const g = {
      ctx, me,
      costs: ctx.collection('cost_items'),
      goals: ctx.collection('savings_goals'),
      tax: ctx.collection('tax_items'),
      settings: ctx.collection('user_settings'),
    };
    g.mySettings = () => g.settings.all().find((s) => s.user_id === me) || g.settings.all().find((s) => !s.user_id) || null;
    g.saveSettings = (patch) => {
      const row = g.mySettings();
      if (row) g.settings.patch(row.id, { settings: { ...(row.settings || {}), ...patch } });
      else g.settings.insert({ user_id: me, settings: patch });
      toast('Gespeichert');
    };

    let tab = localStorage.getItem('zuhause:geldTab') || 'konto';
    if (!TABS.some(([id]) => id === tab)) tab = 'konto';
    let visible = true;
    const views = { konto: costsView(g), sparen: savingsView(g), steuer: taxView(g) };
    const tabBar = h('div', { class: 'subtabs', role: 'tablist', 'aria-label': 'Geld' });
    const content = h('div', { class: 'geld-body' });
    root.append(h('header', { class: 'mod-head' }, h('h1', { class: 'grow', text: 'Geld' })), tabBar, content);

    function show(id) {
      if (!views[id]) return;
      tab = id;
      try { localStorage.setItem('zuhause:geldTab', id); } catch { /* egal */ }
      render();
    }
    function render() {
      if (!visible) return;
      tabBar.replaceChildren(...TABS.map(([id, label]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(id === tab), text: label, onclick: () => show(id) })));
      const v = views[tab];
      if (content.firstChild !== v.el) content.replaceChildren(v.el);
      v.draw();
    }

    const tables = ['cost_items', 'savings_goals', 'tax_items', 'user_settings'];
    const unsubs = [g.costs, g.goals, g.tax, g.settings].map((c) => c.subscribe(() => render()));
    await Promise.all(tables.map((t) => ctx.collectionReady(t)));
    render();

    return {
      show(params) {
        visible = true;
        const t = params?.get?.('tab');
        if (t && views[t]) { show(t); window.history.replaceState(null, '', '#/geld'); } else render();
        if (params?.get?.('lohn')) { // „Teilen → Zuhause“ mit einer Lohnsteuerbescheinigung
          const files = ctx.handoff.get('steuer:dateien');
          ctx.handoff.delete('steuer:dateien');
          if (files?.length) views.steuer.einlesen(files);
        }
      },
      hide() { visible = false; },
      destroy() { unsubs.forEach((u) => u()); },
    };
  },
};
