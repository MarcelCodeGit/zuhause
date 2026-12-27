// „Wir“: Kalender (mit Müllplan), Date-Ideen, Bucket List und Sport (das Kostenradar wohnt seit 1.8 unter „Geld“)
import { h, toast } from '../../ui.js';
import { calendarView } from './calendar.js';
import { datesView } from './dates.js';
import { bucketView } from './bucket.js';
import { sportView } from './sport.js';

const TABS = [['kalender', 'Kalender'], ['dates', 'Dates'], ['bucket', 'Bucket List'], ['sport', 'Sport']];

export default {
  async mount(root, ctx) {
    const me = ctx.user.id;
    const w = {
      ctx, me,
      events: ctx.collection('calendar_events'),
      dateLog: ctx.collection('date_log'),
      dateEvents: ctx.collection('date_events'),
      dateIdeas: ctx.collection('date_ideas'),
      bucket: ctx.collection('bucket_items'),
      watches: ctx.collection('travel_watches'),
      sport: ctx.collection('sport_sessions'),
      steps: ctx.collection('activity_days'),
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
    const views = { kalender: calendarView(w), dates: datesView(w), bucket: bucketView(w), sport: sportView(w) };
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
    const unsubs = [w.events, w.dateLog, w.dateEvents, w.dateIdeas, w.bucket, w.watches, w.sport, w.steps, w.settings, ...['blind_dates', 'blind_secrets', 'blind_hints', 'blind_notes'].map((t) => ctx.collection(t))].map((c) => c.subscribe(() => render()));
    await Promise.all(['calendar_events', 'date_log', 'date_events', 'date_ideas', 'bucket_items', 'sport_sessions', 'activity_days', 'user_settings', 'blind_dates', 'blind_secrets', 'blind_hints', 'blind_notes'].map((t) => ctx.collectionReady(t)));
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
