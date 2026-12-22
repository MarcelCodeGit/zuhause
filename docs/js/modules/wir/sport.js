// Sport zusammen: Wochenziele für beide, Einheiten eintragen, gemeinsame Einheiten, Serien und Rückblick.
import { h, icon, toast, openSheet, confirmDialog, todayISO, fill } from '../../ui.js';

import { bodyComplete, activityOf, sessionKcal, stepsOf, stepsToKm, DEFAULT_STEP_GOAL } from '../body/energy.js';
import { bodyOf, openBody, openSteps } from '../body/profile.js';

// Download der Begleit-App: liegt als Release im selben GitHub-Repo wie die Web-App
export function syncAppUrl(loc) {
  const m = /^([\w-]+)\.github\.io$/i.exec(loc.hostname || '');
  const repo = (loc.pathname || '').split('/').filter(Boolean)[0];
  return m && repo ? `https://github.com/${m[1]}/${repo}/releases/download/zuhause-sync/zuhause-sync.apk` : null;
}

export const SPORTS = {
  laufen: { label: 'Laufen', emoji: '🏃', km: true },
  fussball: { label: 'Fußball', emoji: '⚽' },
  gym: { label: 'Gym', emoji: '🏋️' },
  rad: { label: 'Rad', emoji: '🚴', km: true },
  schwimmen: { label: 'Schwimmen', emoji: '🏊', km: true },
  wandern: { label: 'Wandern', emoji: '🥾', km: true },
  yoga: { label: 'Yoga', emoji: '🧘' },
  tennis: { label: 'Tennis & Padel', emoji: '🎾' },
  ski: { label: 'Ski', emoji: '⛷️' },
  sonstiges: { label: 'Sonstiges', emoji: '💪' },
};

const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const mondayOf = (iso) => addDays(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));

export function weekSummary(sessions, memberIds, monday) {
  const end = addDays(monday, 6);
  const inWeek = sessions.filter((s) => s.day >= monday && s.day <= end);
  const per = Object.fromEntries(memberIds.map((id) => [id, { n: 0, min: 0, km: 0 }]));
  for (const s of inWeek) {
    const p = per[s.user_id] || (per[s.user_id] = { n: 0, min: 0, km: 0 });
    p.n++; p.min += Number(s.minutes) || 0; p.km += Number(s.distance_km) || 0;
  }
  // gemeinsame Einheit zählt einmal, auch wenn beide sie eintragen (gleicher Tag + gleiche Sportart)
  const together = new Set(inWeek.filter((s) => s.together).map((s) => `${s.day}|${s.type}`)).size;
  return { per, together, sessions: inWeek };
}

export function goalMet(summary, memberIds, goals) {
  return memberIds.every((id) => (summary.per[id]?.n || 0) >= (goals.goals?.[id] ?? goals.default ?? 3))
    && summary.together >= (goals.together ?? 0);
}

// Wochen am Stück mit erreichtem Ziel; die laufende Woche zählt mit, sobald sie geschafft ist
export function streak(sessions, memberIds, goals, today) {
  let n = 0;
  let mon = mondayOf(today);
  if (!goalMet(weekSummary(sessions, memberIds, mon), memberIds, goals)) mon = addDays(mon, -7);
  for (let i = 0; i < 260; i++) {
    if (!goalMet(weekSummary(sessions, memberIds, mon), memberIds, goals)) break;
    n++; mon = addDays(mon, -7);
  }
  return n;
}

export function sportView(w) {
  const el = h('div', { class: 'sport' });
  const coll = w.sport;
  let showWeeks = false;
  const members = () => {
    const m = (w.ctx.members || []).map((x) => ({ id: x.user_id, name: x.user_id === w.me ? 'Du' : (x.display_name || 'Partner/in') }));
    return m.length ? m.sort((a, b) => (a.id === w.me ? -1 : b.id === w.me ? 1 : 0)) : [{ id: w.me, name: 'Du' }];
  };
  const goals = () => ({ default: 3, together: 1, ...(w.ctx.household.settings?.sport || {}) });
  const goalOf = (id) => goals().goals?.[id] ?? goals().default ?? 3;

  function draw() {
    const today = todayISO();
    const mon = mondayOf(today);
    const ms = members();
    const ids = ms.map((m) => m.id);
    const all = coll.all();
    const sum = weekSummary(all, ids, mon);
    const g = goals();
    const met = goalMet(sum, ids, g);
    const st = streak(all, ids, g, today);
    const missing = ms.map((m) => [m.name, Math.max(0, goalOf(m.id) - (sum.per[m.id]?.n || 0))]).filter(([, n]) => n > 0);
    const kw = isoWeekNo(today);
    const msg = met ? 'Woche geschafft – stark! 💪'
      : missing.length ? `Noch offen: ${missing.map(([n, k]) => `${n === 'Du' ? 'du' : n} ${k}×`).join(', ')}${sum.together < (g.together || 0) ? ` · ${g.together - sum.together}× zusammen` : ''}`
        : `Noch ${g.together - sum.together}× zusammen trainieren 💞`;

    fill(el,
      h('section', { class: `sport-hero${met ? ' met' : ''}` },
        h('div', { class: 'sh-top' },
          h('div', {}, h('div', { class: 'sh-label', text: `KW ${kw} · Wochenziel` }), h('div', { class: 'sh-msg', text: msg })),
          h('button', { class: 'icon-btn on-dark', type: 'button', 'aria-label': 'Ziele einstellen', onclick: editGoals }, icon('filter'))),
        h('div', { class: 'sh-people' }, ms.map((m) => {
          const p = sum.per[m.id] || { n: 0, min: 0, km: 0 };
          const goal = goalOf(m.id);
          return h('div', { class: 'sh-person' },
            h('div', { class: 'sh-name' }, h('span', { class: 'avatar sm', text: m.name.slice(0, 1).toUpperCase() }), h('span', { text: m.name })),
            h('div', { class: 'sh-dots' }, Array.from({ length: Math.max(goal, p.n) }, (_, i) => h('span', { class: i < p.n ? 'on' : '' }))),
            h('div', { class: 'sh-num', text: `${p.n}/${goal}${p.min ? ` · ${fmtMin(p.min)}` : ''}${p.km ? ` · ${fmtKm(p.km)}` : ''}` }));
        })),
        h('div', { class: 'sh-foot' },
          (g.together || 0) > 0 ? h('span', { class: 'sh-chip', text: `💞 zusammen ${sum.together}/${g.together}` }) : null,
          st ? h('span', { class: 'sh-chip', text: `🔥 ${st} ${st === 1 ? 'Woche' : 'Wochen'} in Folge` }) : null)),
      stepsCard(today),
      h('h3', { class: 'section-title', text: 'Eintragen' }),
      h('div', { class: 'sport-types' }, Object.entries(SPORTS).map(([k, v]) => h('button', { type: 'button', class: 'sport-type', onclick: () => edit({ type: k }) }, h('span', { class: 'st-e', text: v.emoji }), h('span', { text: v.label })))),
      h('h3', { class: 'section-title', text: 'Diese Woche' }),
      sum.sessions.length ? h('div', { class: 'card list-card sport-list' }, sum.sessions.slice().sort((a, b) => b.day.localeCompare(a.day) || String(b.created_at).localeCompare(String(a.created_at))).map((s) => sessionRow(s, ms)))
        : h('p', { class: 'hint', text: 'Noch nichts eingetragen – oben einfach die Sportart antippen.' }),
      monthReview(all, ms),
      h('button', { class: 'btn ghost small', type: 'button', onclick: () => { showWeeks = !showWeeks; draw(); } }, icon(showWeeks ? 'up' : 'down'), showWeeks ? 'Verlauf ausblenden' : 'Letzte 12 Wochen anzeigen'),
      showWeeks ? weeksChart(all, ms) : null);
  }

  // ---------- Schritte (nur die eigenen) ----------
  const stepRow = (d) => w.steps.all().find((r) => r.day === d && (!r.user_id || r.user_id === w.me));
  const de = (x) => Math.round(x).toLocaleString('de-DE');
  function stepsCard(today) {
    const body = bodyOf(w.mySettings());
    const ready = bodyComplete(body, today);
    const goal = body?.stepGoal || DEFAULT_STEP_GOAL;
    const row = stepRow(today);
    const steps = stepsOf(row);
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
    const vals = days.map((d) => stepsOf(stepRow(d)));
    const max = Math.max(goal, ...vals);
    const act = ready ? activityOf({ body, steps, sessions: coll.all().filter((s) => s.day === today && s.user_id === w.me) }) : null;
    const synced = w.steps.all().map((r) => r.synced_at).filter(Boolean).sort().pop();
    const url = syncAppUrl(window.location);
    const fixed = w.mySettings()?.settings?.goals?.kcal || 2000;
    return h('section', { class: 'card steps-card' },
      h('div', { class: 'stc-top' },
        h('div', {}, h('div', { class: 'stc-l', text: '👟 Schritte heute' }), h('div', { class: 'stc-big', text: de(steps) }),
          h('div', { class: 'hint', text: [`Ziel ${de(goal)}`, ready ? `${fmtKm(stepsToKm(steps, body))}` : '', ready ? `${de(act.walk)} kcal` : '', ready && act.sport ? `Sport ${de(act.sport)} kcal` : ''].filter(Boolean).join(' · ') })),
        h('button', { class: 'btn secondary small', type: 'button', onclick: () => openSteps({ coll: w.steps, me: w.me, day: today, row }) }, icon('edit'), 'Eintragen')),
      h('div', { class: 'gc-bar' }, h('span', { style: { width: `${Math.min(100, (steps / goal) * 100)}%` } })),
      h('div', { class: 'stc-week', role: 'img', 'aria-label': `Schritte der letzten 7 Tage: ${vals.map(de).join(', ')}` }, days.map((d, i) => h('div', { class: `stc-col${vals[i] >= goal ? ' met' : ''}` },
        h('div', { class: 'stc-bar' }, h('span', { style: { height: `${(vals[i] / max) * 100}%` } })), h('small', { text: new Date(`${d}T12:00`).toLocaleDateString('de-DE', { weekday: 'narrow' }) })))),
      h('div', { class: 'stc-foot' },
        h('button', { class: 'chip-btn', type: 'button', onclick: () => openBody({ mySettings: w.mySettings, saveSettings: w.saveSettings, fixedKcal: fixed }) }, ready ? 'Körperdaten' : 'Kalorien berechnen'),
        h('span', { class: 'hint grow', text: synced ? `Abgeglichen ${new Date(synced).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}` : 'Nur du siehst deine Schritte.' }),
        !synced && url && /android/i.test(navigator.userAgent) ? h('a', { class: 'chip-btn', href: url }, icon('download'), 'Automatisch zählen') : null));
  }

  function sessionRow(s, ms) {
    const sp = SPORTS[s.type] || SPORTS.sonstiges;
    const who = ms.find((m) => m.id === s.user_id)?.name || 'Partner/in';
    const mine = s.user_id === w.me;
    const inner = [
      h('span', { class: 'emoji', text: sp.emoji }),
      h('span', { class: 'grow' },
        h('div', { class: 'title', text: `${sp.label}${s.together ? ' 💞' : ''}` }),
        h('div', { class: 'sub', text: [dayLabel(s.day), who, s.minutes ? fmtMin(s.minutes) : '', s.distance_km ? fmtKm(s.distance_km) : '', mine && bodyComplete(bodyOf(w.mySettings()), s.day) && sessionKcal(s, bodyOf(w.mySettings())) ? `${de(sessionKcal(s, bodyOf(w.mySettings())))} kcal` : '', s.external_id ? '⌚' : '', s.note].filter(Boolean).join(' · ') })),
    ];
    return mine ? h('button', { class: 'list-row', type: 'button', onclick: () => edit(s) }, ...inner, icon('edit')) : h('div', { class: 'list-row' }, ...inner);
  }

  function monthReview(all, ms) {
    const ym = todayISO().slice(0, 7);
    const month = all.filter((s) => s.day.startsWith(ym));
    if (!month.length) return null;
    const label = new Date(`${ym}-15T12:00:00`).toLocaleDateString('de-DE', { month: 'long' });
    return h('section', { class: 'card sport-month' },
      h('h3', { class: 'section-title', text: `Rückblick ${label}` }),
      h('div', { class: 'sm-grid' }, ms.map((m) => {
        const mine = month.filter((s) => s.user_id === m.id);
        const byType = {};
        mine.forEach((s) => { byType[s.type] = (byType[s.type] || 0) + 1; });
        const top = Object.entries(byType).sort((a, b) => b[1] - a[1])[0];
        return h('div', { class: 'sm-person' },
          h('strong', { text: m.name }),
          h('span', { text: `${mine.length} Einheiten` }),
          h('span', { text: fmtMin(mine.reduce((a, s) => a + (Number(s.minutes) || 0), 0)) || '–' }),
          mine.some((s) => s.distance_km) ? h('span', { text: fmtKm(mine.reduce((a, s) => a + (Number(s.distance_km) || 0), 0)) }) : null,
          top ? h('span', { class: 'hint', text: `am liebsten ${SPORTS[top[0]]?.emoji || ''} ${SPORTS[top[0]]?.label || top[0]}` }) : null);
      })),
      h('p', { class: 'hint', text: `${new Set(month.filter((s) => s.together).map((s) => `${s.day}|${s.type}`)).size}× zusammen trainiert` }));
  }

  function weeksChart(all, ms) {
    const ids = ms.map((m) => m.id);
    const weeks = Array.from({ length: 12 }, (_, i) => mondayOf(addDays(todayISO(), -7 * (11 - i))));
    const data = weeks.map((mon) => weekSummary(all, ids, mon));
    const max = Math.max(4, ...data.flatMap((d) => ids.map((id) => d.per[id]?.n || 0)), ...ids.map(goalOf));
    return h('section', { class: 'card sport-weeks' },
      h('div', { class: 'sw-chart', role: 'img', 'aria-label': 'Einheiten pro Woche in den letzten 12 Wochen' },
        data.map((d, i) => h('div', { class: `sw-col${goalMet(d, ids, goals()) ? ' met' : ''}`, title: `KW ${isoWeekNo(weeks[i])}` },
          h('div', { class: 'sw-bars' }, ids.map((id, k) => h('span', { class: `p${k}`, style: { height: `${((d.per[id]?.n || 0) / max) * 100}%` } }))),
          h('small', { text: String(isoWeekNo(weeks[i])) })))),
      h('div', { class: 'calc-legend' }, ms.map((m, k) => h('span', { class: `sw-lg p${k}`, text: m.name })), h('span', { text: '✓ = Wochenziel erreicht' })));
  }

  function edit(s) {
    const it = s.id ? s : null;
    let type = s.type || 'laufen';
    let day = s.day || todayISO();
    let together = Boolean(s.together);
    const minIn = h('input', { class: 'input', type: 'number', inputmode: 'numeric', min: '1', max: '1440', value: s.minutes ? String(s.minutes) : '', placeholder: 'Minuten' });
    const kmIn = h('input', { class: 'input', type: 'number', inputmode: 'decimal', min: '0', step: '0.1', value: s.distance_km ? String(s.distance_km) : '', placeholder: 'km (optional)' });
    const noteIn = h('input', { class: 'input', maxlength: '300', value: s.note || '', placeholder: 'z. B. Intervalle, Spiel gegen …' });
    const dayIn = h('input', { class: 'input', type: 'date', value: day, max: todayISO() });
    const typeRow = h('div', { class: 'segmented wrap' });
    const dayRow = h('div', { class: 'segmented' });
    const minRow = h('div', { class: 'chip-row' });
    const kmField = h('label', { class: 'field' }, h('span', { text: 'Strecke (km)' }), kmIn);
    const togIn = h('input', { type: 'checkbox', class: 'switch', checked: together });
    togIn.addEventListener('change', () => { together = togIn.checked; });
    dayIn.addEventListener('change', () => { day = dayIn.value || todayISO(); drawP(); });
    const drawP = () => {
      fill(typeRow, Object.entries(SPORTS).map(([k, v]) => h('button', { type: 'button', 'aria-pressed': String(k === type), text: `${v.emoji} ${v.label}`, onclick: () => { type = k; drawP(); } })));
      fill(dayRow, [[0, 'Heute'], [-1, 'Gestern'], [-2, 'Vorgestern']].map(([d, l]) => { const iso = addDays(todayISO(), d); return h('button', { type: 'button', 'aria-pressed': String(iso === day), text: l, onclick: () => { day = iso; dayIn.value = iso; drawP(); } }); }));
      fill(minRow, [30, 45, 60, 90].map((m) => h('button', { class: 'chip-btn', type: 'button', 'aria-pressed': String(Number(minIn.value) === m), text: `${m} Min.`, onclick: () => { minIn.value = String(m); drawP(); } })));
      kmField.hidden = !SPORTS[type]?.km;
    };
    minIn.addEventListener('input', drawP);
    drawP();
    const sheet = openSheet({
      title: it ? 'Einheit bearbeiten' : 'Sport eintragen',
      body: [
        h('div', { class: 'field' }, h('span', { text: 'Was?' }), typeRow),
        h('div', { class: 'field' }, h('span', { text: 'Wann?' }), dayRow, dayIn),
        h('label', { class: 'field' }, h('span', { text: 'Wie lange?' }), minRow, minIn),
        kmField,
        h('div', { class: 'list' }, h('label', { class: 'list-row' }, h('span', { class: 'menu-ic', text: '💞' }), h('span', { class: 'grow' }, h('div', { class: 'title', text: 'Zusammen trainiert' }), h('div', { class: 'sub', text: 'zählt für euer gemeinsames Ziel' })), togIn)),
        h('label', { class: 'field', style: { marginTop: '12px' } }, h('span', { text: 'Notiz' }), noteIn),
      ],
      footer: [
        it ? h('button', { class: 'btn danger', type: 'button', onclick: async () => {
          if (!await confirmDialog('Einheit löschen?', { ok: 'Löschen', danger: true })) return;
          coll.remove(it.id); sheet.close();
        } }, icon('trash'), 'Löschen') : h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
        h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
          const minutes = Math.round(Number(minIn.value));
          const km = Number(String(kmIn.value).replace(',', '.'));
          const data = { type, day, minutes: minutes > 0 ? Math.min(1440, minutes) : null, distance_km: SPORTS[type]?.km && km > 0 ? Math.round(km * 100) / 100 : null, together, note: noteIn.value.trim().slice(0, 300) };
          if (it) coll.patch(it.id, data); else coll.insert({ ...data, user_id: w.me });
          sheet.close();
          if (!it) {
            const sum = weekSummary(coll.all(), members().map((m) => m.id), mondayOf(todayISO()));
            const mine = sum.per[w.me]?.n || 0;
            toast(mine === goalOf(w.me) ? `${SPORTS[type].emoji} Dein Wochenziel ist erreicht! 🎉` : `${SPORTS[type].emoji} Eingetragen – ${mine}/${goalOf(w.me)} diese Woche`);
          }
        } }),
      ],
    });
  }

  function editGoals() {
    const g = goals();
    const local = { goals: { ...(g.goals || {}) }, together: g.together ?? 1 };
    const rows = h('div');
    const drawG = () => fill(rows,
      members().map((m) => h('div', { class: 'field' }, h('span', { text: `${m.name}: Einheiten pro Woche` }),
        h('div', { class: 'segmented' }, [1, 2, 3, 4, 5, 6].map((n) => h('button', { type: 'button', 'aria-pressed': String((local.goals[m.id] ?? g.default ?? 3) === n), text: String(n), onclick: () => { local.goals[m.id] = n; drawG(); } }))))),
      h('div', { class: 'field' }, h('span', { text: 'Davon zusammen' }),
        h('div', { class: 'segmented' }, [0, 1, 2, 3].map((n) => h('button', { type: 'button', 'aria-pressed': String(local.together === n), text: n ? String(n) : 'kein Ziel', onclick: () => { local.together = n; drawG(); } })))));
    drawG();
    const sheet = openSheet({
      title: 'Wochenziele',
      body: [rows, h('p', { class: 'hint', text: 'Gilt für euch beide. Eine Woche zählt für die Serie 🔥, wenn alle Ziele erreicht sind.' })],
      footer: [h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
        h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: async () => {
          const hh = w.ctx.household;
          const settings = { ...(hh.settings || {}), sport: { default: 3, ...local } };
          try { await w.ctx.backend.update('households', { id: hh.id }, { settings }); hh.settings = settings; } catch (e) { toast(e.message); return; }
          sheet.close(); toast('Ziele gespeichert'); draw();
        } })],
    });
  }

  return { el, draw };
}

function isoWeekNo(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / 86400000 + 1) / 7);
}
const fmtMin = (m) => (!m ? '' : m < 60 ? `${m} Min.` : `${Math.floor(m / 60)} Std.${m % 60 ? ` ${m % 60} Min.` : ''}`);
const fmtKm = (k) => `${Number(k).toLocaleString('de-DE', { maximumFractionDigits: 1 })} km`;
function dayLabel(iso) {
  const t = todayISO();
  if (iso === t) return 'heute';
  if (iso === addDays(t, -1)) return 'gestern';
  return new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
}
