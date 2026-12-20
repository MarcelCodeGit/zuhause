// „Wir“: gemeinsamer Kalender (mit Müllplan) und Date-Ideen (das Kostenradar wohnt seit 1.8 unter „Geld“)
import { h, toast } from '../../ui.js';
import { calendarView } from './calendar.js';
import { datesView } from './dates.js';

const TABS = [['kalender', 'Kalender'], ['dates', 'Date-Ideen']];

export default {
  async mount(root, ctx) {
    const me = ctx.user.id;
    const w = {
      ctx, me,
      events: ctx.collection('calendar_events'),
      dateLog: ctx.collection('date_log'),
      dateEvents: ctx.collection('date_events'),
      settings: ctx.collection('user_settings'),
    };
    w.mySettings = () => w.settings.all().find((s) => s.user_id === me) || w.settings.all().find((s) => !s.user_id) || null;
    w.saveSettings = (patch) => {
      const row = w.mySettings();
      if (row) w.settings.patch(row.id, { settings: { ...(row.settings || {}), ...patch } });
      else w.settings.insert({ user_id: me, settings: patch });
      toast('Gespeichert');
    };

    let tab = ctx.backend.mode === 'demo' ? 'kalender' : (localStorage.getItem('zuhause:wirTab') || 'kalender');
    if (!TABS.some(([id]) => id === tab)) tab = 'kalender';
    let visible = true;
    const views = { kalender: calendarView(w), dates: datesView(w) };
    const tabBar = h('div', { class: 'subtabs', role: 'tablist', 'aria-label': 'Wir' });
    const content = h('div', { class: 'wir-body' });
    root.append(h('header', { class: 'mod-head' }, h('h1', { class: 'grow', text: 'Wir' })), tabBar, content);

    function show(id) {
      if (!views[id]) return;
      tab = id;
      try { localStorage.setItem('zuhause:wirTab', id); } catch { /* egal */ }
      render();
    }
    function render() {
      if (!visible) return;
      tabBar.replaceChildren(...TABS.map(([id, label]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(id === tab), text: label, onclick: () => show(id) })));
      const v = views[tab];
      if (content.firstChild !== v.el) content.replaceChildren(v.el);
      v.draw();
    }

    // Sheets nicht unter der Hand neu zeichnen – nur die Ansicht dahinter
    const unsubs = [w.events, w.dateLog, w.dateEvents, w.settings].map((c) => c.subscribe(() => render()));
    await Promise.all(['calendar_events', 'date_log', 'date_events', 'user_settings'].map((t) => ctx.collectionReady(t)));
    render();
    views.dates.refreshWeather();

    return {
      show(params) {
        visible = true;
        const t = params?.get?.('tab');
        if (t === 'kosten') { ctx.navigate?.('#/geld?tab=konto'); return; }
        if (t && views[t]) { show(t); window.history.replaceState(null, '', '#/wir'); } else render();
      },
      hide() { visible = false; },
      destroy() { unsubs.forEach((u) => u()); },
    };
  },
};
