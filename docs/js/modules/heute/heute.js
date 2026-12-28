// „Heute“: was offen ist, persönliche Kacheln und eine Zeile zum Eintragen.
// Gemeinsames (Einkauf, Müll, Vorschläge) sehen beide, Schritte, Kalorien, Lernen und die Kachel-Auswahl nur man selbst.
import { h, icon, toast, openSheet, todayISO, fill, fmtPrice } from '../../ui.js';
import { norm } from '../shopping/catalog.js';
import { parsedIngredients, nutritionOf, addDaysISO, SLOTS } from '../kitchen/common.js';
import { loadFoods, setOwnFoods } from '../kitchen/foods.js';
import { dayTarget, stepsOf, DEFAULT_STEP_GOAL } from '../body/energy.js';
import { bodyOf } from '../body/profile.js';
import { WASTE, dateOf, euro } from '../wir/common.js';
import { advice, occurrences } from '../wir/costs.js';
import { SPORTS, mondayOf, weekSummary } from '../wir/sport.js';
import { progressOf } from '../wir/bucket.js';
import { READY, ROADMAP } from '../lernen/curriculum.js';
import { travellers, niceTitle } from '../travel/common.js';
import { parseQuick, parseQuestion } from './quick.js';
import { BLIND_TABLES, activeBlind, blindCard, refreshBlind, startOf } from './blind.js';
import { answerOf, isOpen, vote, whenText, propose } from './proposals.js';

const TABLES = ['shopping_lists', 'shopping_items', 'calendar_events', 'proposals', 'meal_plan', 'recipes', 'pantry_items', 'cost_items', 'travel_watches', 'sport_sessions', 'activity_days', 'user_settings', 'food_log', 'food_items', 'date_log', 'learn_progress', 'bucket_items', ...BLIND_TABLES];
export const TILES = [
  ['dinner', 'Essen', 'aus dem Wochenplan'], ['steps', 'Schritte', 'aus Zuhause Schritte'], ['money', 'Geld', 'Monat und Puffer'], ['travel', 'Reisen', 'bester Preis'],
  ['next', 'Nächster Termin', 'aus eurem Kalender'], ['training', 'Training', 'dein Ziel der Woche'], ['kcal', 'Kalorien', 'heute noch frei'], ['learn', 'Lernen', 'dein nächstes Thema'], ['bucket', 'Bucket List', 'als Nächstes'],
];
const AUTO = ['dinner', 'steps', 'money', 'travel', 'next', 'training'];
const NUM = ['Alles', 'Eine Sache', 'Zwei Dinge', 'Drei Dinge', 'Vier Dinge', 'Fünf Dinge', 'Sechs Dinge'];
const de = (x) => Math.round(x).toLocaleString('de-DE');

// ---------- Mini-Grafiken ----------
const svg = (inner) => h('div', { class: 'tile-art', 'aria-hidden': 'true', html: `<svg viewBox="0 0 138 44" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>` });
const barsArt = (vals, hot) => {
  const max = Math.max(1, ...vals); const step = 138 / vals.length; const w = Math.min(8, step * 0.55);
  return svg(vals.map((v, i) => { const b = Math.max(2, (v / max) * 42); return `<rect x="${(i * step + (step - w) / 2).toFixed(1)}" y="${(44 - b).toFixed(1)}" width="${w.toFixed(1)}" height="${b.toFixed(1)}" rx="${(w / 2).toFixed(1)}" fill="currentColor" stroke="none" opacity="${hot.includes(i) ? 1 : 0.22}"/>`; }).join(''));
};
const gaugeArt = (x) => svg(`<path d="M3 30H135" opacity=".2" stroke-width="5"/><path d="M3 30H${(3 + 132 * Math.min(1, Math.max(0.01, x))).toFixed(1)}" stroke-width="5"/>`);
const dotsArt = (n, of) => svg(Array.from({ length: Math.min(6, Math.max(of, n)) }, (_, i) => { const cx = 15 + i * 26; return i < n ? `<circle cx="${cx}" cy="25" r="11" fill="currentColor" stroke="none"/><path d="M${cx - 4} 25.5l3 3 5.5-6" stroke="var(--surface)"/>` : `<circle cx="${cx}" cy="25" r="11" fill="currentColor" stroke="none" opacity=".13"/>`; }).join(''));
const arcArt = () => svg(`<path d="M3 40H135" opacity=".2"/><path d="M6 40Q69 -26 ${116} 27"/><circle cx="117" cy="28" r="4" fill="var(--surface)"/>`);
const weekArt = (off) => svg(Array.from({ length: 7 }, (_, i) => `<circle cx="${10 + i * 19.6}" cy="26" r="${i === off ? 7 : 4}" fill="currentColor" stroke="none" opacity="${i === off ? 1 : 0.2}"/>`).join(''));

export default {
  async mount(root, ctx) {
    const me = ctx.user.id;
    const c = Object.fromEntries(TABLES.map((t) => [t, ctx.collection(t)]));
    const mine = (r) => !r.user_id || r.user_id === me;
    const row = () => c.user_settings.all().find((s) => s.user_id === me) || c.user_settings.all().find((s) => !s.user_id) || null;
    const nameOf = (uid) => (uid === me ? 'Du' : (ctx.members || []).find((m) => m.user_id === uid)?.display_name || 'Partner/in');
    const others = () => (ctx.members || []).filter((m) => m.user_id !== me);
    let visible = true;

    const kicker = h('div', { class: 'today-date' });
    const title = h('h1', { class: 'today-title' });
    const open = h('section', { class: 'card today-open', 'aria-label': 'Noch offen' });
    const blind = h('div', { class: 'blind-list' });
    const tiles = h('div', { class: 'today-tiles' });
    const input = h('input', { type: 'text', placeholder: 'Milch, Laufen 35 Min. …', enterkeyhint: 'done', autocomplete: 'off', maxlength: '1500', 'aria-label': 'Eintragen: Einkauf, Sport, Kosten, Termin oder Link' });
    const form = h('form', { class: 'today-line', onsubmit: (e) => { e.preventDefault(); submit(); } }, input,
      h('button', { class: 'icon-btn', type: 'submit', 'aria-label': 'Eintragen' }, icon('up')));
    root.classList.add('today');
    root.append(h('header', { class: 'mod-head today-head' }, h('div', { class: 'grow' }, kicker, title)), open, blind, tiles, form,
      h('p', { class: 'hint today-help' }, 'Auch „Strom 95 € am 10.“, „Kino am Freitag 19 Uhr“ oder „Eislaufen Samstag?“ zum gemeinsamen Zusagen.'));

    // ---------- Offene Dinge ----------
    function currentList() {
      const all = c.shopping_lists.all().filter((l) => !l.deleted).sort((a, b) => a.position - b.position || String(a.created_at).localeCompare(String(b.created_at)));
      let id = null; try { id = JSON.parse(localStorage.getItem(`zuhause:${ctx.household.id}:currentList`) || 'null'); } catch { /* egal */ }
      return all.find((l) => l.id === id) || all[0] || null;
    }
    const plannedToday = () => c.meal_plan.all().filter((e) => e.day === todayISO());

    function openThings(today) {
      const out = [];
      const list = currentList();
      const items = list ? c.shopping_items.all().filter((i) => i.list_id === list.id && !i.checked && !i.deleted) : [];
      if (items.length) {
        const keys = new Set(plannedToday().flatMap((e) => parsedIngredients(c.recipes.get(e.recipe_id)).map((i) => norm(i.name))));
        const t = items.filter((i) => keys.has(norm(i.name))).length;
        out.push({ ic: 'cart', t: `${items.length} Artikel einkaufen`, s: t ? `${t} davon für heute` : items.slice(0, 3).map((i) => i.name).join(', '), go: '#/einkauf', act: { ic: 'right', l: 'Zur Einkaufsliste', fn: () => ctx.navigate('#/einkauf') } });
      }
      for (const p of c.proposals.all().filter((x) => isOpen(x, today)).sort((a, b) => a.day.localeCompare(b.day))) {
        const yes = others().filter((m) => answerOf(p, m.user_id) === 'yes').map((m) => m.display_name || 'Partner/in');
        if (!answerOf(p, me)) out.push({ ic: 'heart', t: `${p.title}?`, s: `${whenText(p)}${yes.length ? `, ${yes[0]} ist dabei` : ''}`, fn: () => openProposal(p), act: { ic: 'check', l: `Zusagen: ${p.title}`, fn: () => vote(ctx, p, 'yes') } });
        else out.push({ ic: 'heart', done: true, t: `${p.title} zugesagt`, s: `${others().filter((m) => !answerOf(p, m.user_id)).map((m) => m.display_name || 'Partner/in')[0] || 'Die andere Person'} hat noch nicht geantwortet`, fn: () => openProposal(p) });
      }
      const hr = new Date().getHours();
      const wasteDays = [addDaysISO(today, 1), ...(hr < 10 ? [today] : [])];
      for (const e of c.calendar_events.all().filter((x) => x.kind === 'muell' && wasteDays.includes(x.day))) {
        const l = WASTE[e.waste]?.label || 'Müll';
        out.push({ ic: 'trash', done: Boolean(e.done), t: `${l} rausstellen`, s: e.done ? 'erledigt' : e.day === today ? 'Abholung heute' : 'Abholung morgen', act: { ic: e.done ? 'undo' : 'check', l: `${l} ${e.done ? 'wieder offen' : 'erledigt'}`, fn: () => c.calendar_events.patch(e.id, { done: !e.done }) } });
      }
      const old = c.pantry_items.all().filter((p) => p.best_before && p.best_before <= addDaysISO(today, 1));
      if (old.length) out.push({ ic: 'clock', t: old.length === 1 ? `${old[0].name} aufbrauchen` : `${old.length} Sachen aufbrauchen`, s: old.length === 1 ? (old[0].best_before < today ? 'abgelaufen, bitte prüfen' : 'hält nicht mehr lange') : old.slice(0, 3).map((p) => p.name).join(', '), act: { ic: 'right', l: 'Zum Vorrat', fn: () => ctx.navigate('#/kueche?tab=vorrat') } });
      // Nur für Leute, die ihr Essen eintragen
      const logs = c.food_log.all().filter(mine);
      if (hr >= 18 && logs.some((r) => r.day >= addDaysISO(today, -7) && r.day < today)) {
        for (const e of plannedToday().filter((x) => x.slot === 'abend' && c.recipes.get(x.recipe_id) && !logs.some((r) => r.day === today && r.recipe_id === x.recipe_id))) {
          out.push({ ic: 'pot', t: `${e.title || c.recipes.get(e.recipe_id).title} eintragen`, s: 'in dein Tagebuch', act: { ic: 'right', l: 'Rezept öffnen', fn: () => ctx.navigate(`#/kueche?rezept=${e.recipe_id}`) } });
        }
      }
      return out;
    }

    function openRow(o) {
      return h('div', { class: `today-row${o.done ? ' done' : ''}` },
        h('span', { class: 'today-ic' }, icon(o.done ? 'check' : o.ic)),
        h(o.go || o.fn ? 'button' : 'div', { class: 'today-txt', ...(o.go || o.fn ? { type: 'button', onclick: () => (o.fn ? o.fn() : ctx.navigate(o.go)) } : {}) }, h('span', { class: 't', text: o.t }), h('span', { class: 's', text: o.s })),
        o.act ? h('button', { class: 'today-act', type: 'button', 'aria-label': o.act.l, onclick: o.act.fn }, icon(o.act.ic)) : null);
    }

    function openProposal(p) {
      const sheet = openSheet({
        title: `${p.title}?`,
        body: [h('p', { style: { marginTop: 0 }, text: whenText(p) }), h('div', { class: 'list' }, (ctx.members || []).map((m) => h('div', { class: 'list-row' }, h('span', { class: 'grow title', text: nameOf(m.user_id) }), h('span', { class: 'hint', text: { yes: 'dabei', no: 'lieber nicht' }[answerOf(p, m.user_id)] || 'noch offen' }))))],
        footer: [
          h('button', { class: 'btn secondary', type: 'button', text: p.created_by === me ? 'Zurückziehen' : 'Lieber nicht', onclick: () => { sheet.close(); if (p.created_by === me) c.proposals.remove(p.id); else vote(ctx, p, 'no'); } }),
          answerOf(p, me) === 'yes' ? null : h('button', { class: 'btn', type: 'button', text: 'Bin dabei', onclick: () => { sheet.close(); vote(ctx, p, 'yes'); } })],
      });
    }

    // ---------- Kacheln ----------
    const T = {
      dinner(today) {
        const hr = new Date().getHours();
        const order = ['fruehstueck', 'mittag', 'snack', 'abend'];
        const from = hr < 10 ? 0 : hr < 14 ? 1 : 3;
        const e = plannedToday().filter((x) => order.indexOf(x.slot) >= from).sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot))[0];
        if (!e) return { l: 'Heute Abend', v: 'Noch offen', s: 'Etwas aussuchen', a: arcArt(), go: '#/kueche?tab=plan' };
        const r = c.recipes.get(e.recipe_id);
        const n = nutritionOf(r);
        return { l: e.slot === 'abend' ? 'Heute Abend' : `Heute, ${SLOTS[e.slot]}`, v: r?.title || e.title, s: [r?.minutes ? `${r.minutes} Min.` : null, n?.kcal ? `${de(n.kcal)} kcal` : null].filter(Boolean).join(', ') || 'geplant', a: arcArt(), go: r ? `#/kueche?rezept=${r.id}` : '#/kueche?tab=plan' };
      },
      steps(today) {
        const rows = c.activity_days.all().filter(mine);
        const at = (d) => stepsOf(rows.find((r) => r.day === d));
        const vals = Array.from({ length: 7 }, (_, i) => at(addDaysISO(today, i - 6)));
        if (!vals.some((v) => v > 0)) return null;
        const goal = bodyOf(row())?.stepGoal || DEFAULT_STEP_GOAL;
        return { l: 'Schritte', v: de(vals[6]), s: vals[6] >= goal ? 'Ziel erreicht' : `noch ${de(goal - vals[6])}`, a: barsArt(vals, [6]), go: '#/wir?tab=sport' };
      },
      money() {
        const items = c.cost_items.all().filter((x) => x.active !== false);
        if (!items.length) return null;
        const cost = ctx.household.settings?.cost || {};
        const a = advice(items, { split: cost.split || {}, balance: cost.balance?.amount ?? null });
        const dip = a.low && a.low.balance < 0;
        const setup = !Object.keys(cost.split || {}).length;
        return { l: 'Geld', v: setup ? `${euro(a.need)}` : a.gap > 0.5 ? `${euro(a.gap)} fehlen` : dip ? 'Wird knapp' : 'Gedeckt', s: setup ? 'im Monat nötig' : dip && a.gap <= 0.5 ? `im ${dateOf(`${a.low.month}-01`).toLocaleDateString('de-DE', { month: 'long' })}` : `${euro(a.need)} im Monat`, a: barsArt(a.rows.map((r) => r.out), [0]), go: '#/geld?tab=konto' };
      },
      travel() {
        const ws = c.travel_watches.all().filter((w) => w.active && w.last_price != null);
        if (!ws.length) return null;
        const w = ws.sort((a, b) => a.last_price / (a.threshold || 1e9) - b.last_price / (b.threshold || 1e9))[0];
        const n = w.kind === 'flight' ? travellers(w) : 1; // Flüge immer pro Person
        const diff = Math.round((Number(w.threshold) - Number(w.last_price)) / n);
        const name = niceTitle(w).split(/→| nach /).pop().trim();
        return { l: name, v: fmtPrice(n > 1 ? Math.round(w.last_price / n) : w.last_price, w.currency), s: !w.threshold ? 'aktueller Preis' : diff >= 0 ? `${fmtPrice(diff, w.currency)} unter der Grenze` : `${fmtPrice(-diff, w.currency)} über der Grenze`, a: gaugeArt(w.threshold ? Math.min(1, w.last_price / (w.threshold * 1.5)) : 0.5), go: '#/reisen' };
      },
      next(today) {
        const now = `${String(new Date().getHours()).padStart(2, '0')}:00`;
        const e = c.calendar_events.all().filter((x) => x.kind !== 'muell' && (x.day > today || (x.day === today && (!x.time || x.time >= now)))).sort((a, b) => a.day.localeCompare(b.day) || String(a.time || '').localeCompare(String(b.time || '')))[0];
        if (!e) return null;
        const off = Math.round((dateOf(e.day) - dateOf(today)) / 86400000);
        const d = off === 0 ? 'Heute' : off === 1 ? 'Morgen' : dateOf(e.day).toLocaleDateString('de-DE', off < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' });
        return { l: 'Nächster Termin', v: e.title || 'Termin', s: e.time ? `${d}, ${e.time.replace(':00', '')} Uhr` : d, a: off < 7 ? weekArt(off) : null, go: '#/wir?tab=kalender' };
      },
      training(today) {
        const g = { default: 3, ...(ctx.household.settings?.sport || {}) };
        const goal = g.goals?.[me] ?? g.default ?? 3;
        const n = weekSummary(c.sport_sessions.all(), [me], mondayOf(today)).per[me]?.n || 0;
        return { l: 'Training', v: `${n} von ${goal}`, s: n >= goal ? 'Wochenziel geschafft' : 'diese Woche', a: dotsArt(n, goal), go: '#/wir?tab=sport' };
      },
      kcal(today) {
        const s = row();
        const eaten = c.food_log.all().filter((r) => mine(r) && r.day === today).reduce((a, r) => a + (Number(r.kcal) || 0), 0);
        const t = dayTarget({ body: bodyOf(s), fixed: s?.settings?.goals?.kcal || 2000, day: today, steps: stepsOf(c.activity_days.all().find((r) => mine(r) && r.day === today)), sessions: c.sport_sessions.all().filter((x) => x.day === today && x.user_id === me) }).kcal;
        return { l: 'Kalorien', v: eaten <= t ? `${de(t - eaten)} frei` : `${de(eaten - t)} drüber`, s: `von ${de(t)} kcal`, a: gaugeArt(eaten / t), go: '#/kueche?tab=ernaehrung' };
      },
      learn() {
        const rows = c.learn_progress.all().filter(mine);
        const done = new Set(rows.filter((r) => r.status === 'done').map((r) => r.lesson));
        const id = READY.find((x) => !done.has(x));
        const i = READY.indexOf(id);
        const topic = ROADMAP.find((x) => x[0] === id);
        return { l: 'Lernen', v: id ? topic?.[2] || `Woche ${i + 1}` : 'Alles geschafft', s: id ? `Woche ${i + 1}, 30 Minuten` : `${READY.length} Themen`, a: gaugeArt(done.size / READY.length), go: '#/lernen' };
      },
      bucket() {
        const it = c.bucket_items.all().filter((b) => b.status !== 'done').sort((a, b) => progressOf(b) - progressOf(a))[0];
        if (!it) return null;
        return { l: 'Bucket List', v: it.title, s: 'als Nächstes', a: gaugeArt(Number(progressOf(it)) || 0), go: '#/wir?tab=bucket' };
      },
    };

    function drawTiles(today) {
      const chosen = row()?.settings?.home?.tiles;
      const make = (id) => { try { const t = T[id]?.(today); return t ? { id, ...t } : null; } catch (e) { console.warn('Kachel', id, e); return null; } };
      const list = Array.isArray(chosen) ? chosen.map(make).filter(Boolean) : AUTO.map(make).filter(Boolean).slice(0, 4);
      fill(tiles, list.map((t) => h('button', { class: 'today-tile', type: 'button', dataset: { tile: t.id }, onclick: () => ctx.navigate(t.go) },
        h('span', { class: 'l', text: t.l }), h('strong', { text: t.v }), h('span', { class: 's', text: t.s }), t.a)));
      tiles.hidden = !list.length;
    }

    function draw() {
      const today = todayISO();
      const things = openThings(today);
      const n = things.filter((x) => !x.done).length;
      ctx.setBadge('heute', 0);
      ctx.setBadge('wir', c.proposals.all().filter((p) => isOpen(p, today) && !answerOf(p, me)).length);
      if (!visible) return;
      setOwnFoods(c.food_items.all());
      kicker.textContent = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
      title.replaceChildren(...(n ? [NUM[n] || `${n} Dinge`, h('br'), n === 1 ? 'ist noch offen' : 'sind noch offen'] : ['Alles erledigt.', h('br'), new Date().getHours() >= 17 ? 'Schönen Abend.' : 'Schönen Tag.']));
      open.hidden = !things.length;
      fill(open, things.sort((a, b) => Boolean(a.done) - Boolean(b.done)).slice(0, 7).map(openRow));
      fill(blind, activeBlind(c.blind_dates.all(), today).filter((b) => startOf(b).getTime() > Date.now() - 30 * 3600e3 && !c.date_log.all().some((l) => l.idea_key === `blind:${b.id}`)).slice(0, 2).map((b) => blindCard(ctx, b)));
      drawTiles(today);
    }

    // ---------- Eingabezeile ----------
    function answer(q) {
      const today = todayISO();
      if (q.q === 'waste') {
        const e = c.calendar_events.all().filter((x) => x.kind === 'muell' && x.waste === q.waste && x.day >= today).sort((a, b) => a.day.localeCompare(b.day))[0];
        openSheet({ title: WASTE[q.waste].label, body: h('p', { class: 'answer', text: e ? dateOf(e.day).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Dafür steht noch nichts im Kalender.' }) });
        return;
      }
      const end = `${q.ym}-31`; const from = q.ym === today.slice(0, 7) ? today : `${q.ym}-01`;
      const lines = c.cost_items.all().filter((x) => x.active !== false).flatMap((it) => occurrences(it, from, end).filter((d) => d.startsWith(q.ym)).map((d) => ({ it, d }))).sort((a, b) => a.d.localeCompare(b.d));
      const sum = lines.reduce((s, l) => s + Number(l.it.amount), 0);
      openSheet({
        title: `${dateOf(`${q.ym}-01`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}${from === today ? ', ab heute' : ''}`,
        body: [h('div', { class: 'hero-num', text: euro(sum) }), h('p', { class: 'hint', text: 'Eingetragene Kosten vom gemeinsamen Konto' }),
          lines.length ? h('div', { class: 'list' }, lines.map((l) => h('div', { class: 'list-row' }, h('span', { class: 'grow title', text: l.it.name }), h('span', { class: 'hint', text: dateOf(l.d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }) }), h('strong', { text: euro(l.it.amount) })))) : null],
      });
    }

    const KIND = { shop: 'Einkauf', sport: 'Sport', cost: 'Kosten', event: 'Termin', ask: 'Zusammen zusagen', steps: 'Schritte' };
    const IC = { shop: 'cart', sport: 'heart', cost: 'wallet', event: 'calendar', ask: 'heart', steps: 'chart' };
    const EVERY = { 0: 'einmalig', 1: 'im Monat', 3: 'im Vierteljahr', 6: 'im Halbjahr', 12: 'im Jahr' };
    function describe(e) {
      const d = e.day ? (e.day === todayISO() ? 'heute' : dateOf(e.day).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })) : '';
      if (e.type === 'shop') return [e.spec ? `${e.title}, ${e.spec}` : e.title, 'auf die Einkaufsliste'];
      if (e.type === 'sport') return [[SPORTS[e.sport].label, e.minutes ? `${e.minutes} Min.` : null, e.km ? `${String(e.km).replace('.', ',')} km` : null].filter(Boolean).join(', '), `Sport, ${d}${e.together ? ', zusammen' : ''}`];
      if (e.type === 'cost') return [`${e.title}, ${euro(e.amount)} ${EVERY[e.every]}`, `Kosten, ${e.every ? 'ab ' : ''}${d}`];
      if (e.type === 'steps') return [e.title, 'heute'];
      return [e.title, `${KIND[e.type]}, ${d}${e.time ? ` um ${e.time} Uhr` : ''}`];
    }
    async function store(e) {
      if (e.type === 'shop') {
        const list = currentList();
        if (!list) throw new Error('Bitte zuerst eine Einkaufsliste anlegen.');
        const { resolveEntry } = await import('../shopping/catalog.js');
        await ctx.collectionReady('catalog_overrides');
        const ov = new Map(ctx.collection('catalog_overrides').all().map((o) => [o.key, o]));
        const r = resolveEntry({ name: e.title, spec: e.spec }, ov);
        const ex = c.shopping_items.all().find((i) => i.list_id === list.id && norm(i.name) === norm(e.title));
        if (ex) c.shopping_items.patch(ex.id, { checked: false, deleted: false, added_by: me, updated_by: me, spec: e.spec || (ex.checked || ex.deleted ? '' : ex.spec || '') });
        else c.shopping_items.insert({ list_id: list.id, name: e.title.slice(0, 60), emoji: r.emoji || '', category: r.category || 'sonstiges', spec: (e.spec || '').slice(0, 60), checked: false, deleted: false, buy_count: 0, added_by: me, updated_by: me });
      } else if (e.type === 'sport') c.sport_sessions.insert({ user_id: me, day: e.day, type: e.sport, minutes: e.minutes || null, distance_km: e.km || null, together: Boolean(e.together), note: '' });
      else if (e.type === 'cost') c.cost_items.insert({ name: e.title, emoji: '💶', amount: e.amount, every_months: e.every, next_due: e.day, end_date: null, category: 'sonstiges', note: '', active: true });
      else if (e.type === 'event') c.calendar_events.insert({ kind: 'termin', waste: null, title: e.title, day: e.day, time: e.time, note: '', series_id: null });
      else if (e.type === 'ask') propose(ctx, e);
      else if (e.type === 'steps') {
        const r = c.activity_days.all().find((x) => mine(x) && x.day === todayISO());
        if (r) c.activity_days.patch(r.id, { steps_manual: e.steps }); else c.activity_days.insert({ user_id: me, day: todayISO(), steps: 0, steps_manual: e.steps });
      }
    }
    async function submit() {
      const text = input.value.trim();
      if (!text) { input.focus(); return; }
      if (/https?:\/\/\S+/i.test(text)) { input.value = ''; (await import('../../share.js')).openShare(ctx, { text }); return; }
      const q = parseQuestion(text, todayISO());
      if (q) { input.value = ''; answer(q); return; }
      const entries = parseQuick(text, todayISO());
      if (!entries.length) { toast('Das habe ich nicht verstanden.'); return; }
      // Reine Einkäufe ohne Rückfrage
      if (entries.every((e) => e.type === 'shop')) { await saveAll(entries); return; }
      const on = entries.map(() => true);
      const list = h('div', { class: 'list quick-list' });
      const go = h('button', { class: 'btn', type: 'button' });
      const drawList = () => {
        fill(list, entries.map((e, i) => {
          const [t, s] = describe(e);
          return h('div', { class: `list-row${on[i] ? '' : ' off'}` }, h('span', { class: 'menu-ic' }, icon(IC[e.type])),
            h('span', { class: 'grow' }, h('div', { class: 'title', text: t }), h('div', { class: 'sub', text: s }),
              e.type !== 'shop' && on[i] ? h('button', { class: 'link-btn small', type: 'button', text: 'Lieber auf die Einkaufsliste', onclick: () => { entries[i] = { type: 'shop', title: e.title, spec: '' }; drawList(); } }) : null),
            h('button', { class: 'icon-btn', type: 'button', 'aria-label': on[i] ? `${t} weglassen` : `${t} wieder dazu`, onclick: () => { on[i] = !on[i]; drawList(); } }, icon(on[i] ? 'close' : 'undo')));
        }));
        const n = on.filter(Boolean).length;
        go.textContent = n === 1 ? 'Eintragen' : `Alle ${n} eintragen`;
        go.disabled = !n;
      };
      drawList();
      const sheet = openSheet({ title: 'Das wird eingetragen', body: list, footer: [go] });
      go.onclick = () => { sheet.close(); saveAll(entries.filter((_, i) => on[i])); };
    }
    async function saveAll(entries) {
      try {
        for (const e of entries) await store(e);
        input.value = '';
        if (!(entries.length === 1 && entries[0].type === 'ask')) toast(entries.length === 1 ? `${describe(entries[0])[0]} eingetragen` : `${entries.length} Einträge gespeichert`);
      } catch (err) { toast(err.message || 'Das hat nicht geklappt.'); }
    }

    const unsubs = TABLES.map((t) => c[t].subscribe(() => draw()));
    const offHH = ctx.onHouseholdChange(() => draw());
    const timer = setInterval(() => { if (visible) draw(); }, 60000);
    draw();
    loadFoods().then(() => draw()).catch(() => {});
    await Promise.all(TABLES.map((t) => ctx.collectionReady(t)));
    draw();
    return {
      show() { visible = true; draw(); if (c.blind_dates.all().some((b) => b.created_by !== me)) refreshBlind(ctx); },
      hide() { visible = false; },
      destroy() { unsubs.forEach((u) => u()); offHH(); clearInterval(timer); },
    };
  },
};

// „Meine Startseite“: Kacheln wählen und sortieren (nur für diese Person)
export async function openHomeSettings(ctx) {
  const coll = ctx.collection('user_settings');
  await ctx.collectionReady('user_settings');
  const row = () => coll.all().find((s) => s.user_id === ctx.user.id) || coll.all().find((s) => !s.user_id) || null;
  const chosen = row()?.settings?.home?.tiles;
  const auto = !Array.isArray(chosen);
  const start = auto ? AUTO.slice(0, 4) : chosen;
  let order = [...start, ...TILES.map(([id]) => id).filter((id) => !start.includes(id))];
  const on = new Set(start);
  const list = h('div', { class: 'list' });
  const save = () => {
    const home = { tiles: order.filter((id) => on.has(id)) };
    const r = row();
    if (r) coll.patch(r.id, { settings: { ...(r.settings || {}), home } }); else coll.insert({ user_id: ctx.user.id, settings: { home } });
  };
  const draw = () => fill(list, order.map((id, i) => {
    const [, label, sub] = TILES.find(([x]) => x === id);
    const move = (d) => { const j = i + d; [order[i], order[j]] = [order[j], order[i]]; save(); draw(); };
    return h('div', { class: 'list-row home-opt' },
      h('span', { class: 'home-move' },
        h('button', { class: 'icon-btn', type: 'button', disabled: i === 0, 'aria-label': `${label} nach oben`, onclick: () => move(-1) }, icon('up')),
        h('button', { class: 'icon-btn', type: 'button', disabled: i === order.length - 1, 'aria-label': `${label} nach unten`, onclick: () => move(1) }, icon('down'))),
      h('span', { class: 'grow' }, h('div', { class: 'title', text: label }), h('div', { class: 'sub', text: sub })),
      h('input', { type: 'checkbox', class: 'switch', role: 'switch', checked: on.has(id), 'aria-label': label, onchange: (e) => {
        if (e.target.checked) { on.add(id); order = order.filter((x) => x !== id); const last = order.reduce((m, x, k) => (on.has(x) ? k : m), -1); order.splice(last + 1, 0, id); } else on.delete(id);
        save(); draw();
      } }));
  }));
  draw();
  const sheet = openSheet({
    title: 'Meine Startseite', wide: true,
    body: [h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Gilt nur für dich. Kacheln ohne Daten bleiben unsichtbar, zum Beispiel Schritte, wenn du keine zählst.' }), list],
    footer: [
      h('button', { class: 'btn secondary', type: 'button', text: 'Automatisch', onclick: () => { const r = row(); if (r) { const { home: _h, ...rest } = r.settings || {}; coll.patch(r.id, { settings: rest }); } sheet.close(); toast('Die App wählt passende Kacheln aus.'); } }),
      h('button', { class: 'btn', type: 'button', text: 'Fertig', onclick: () => sheet.close() })],
  });
}
