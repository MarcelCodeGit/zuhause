// Kostenradar fürs gemeinsame Konto: wiederkehrende Kosten, Einzahlungen je Person, 12-Monats-Vorschau.
// Keine Kontodaten – den Kontostand könnt ihr freiwillig eintragen, damit die Vorschau „Ebbe“ erkennt.
import { h, icon, toast, openSheet, confirmDialog, todayISO, fill } from '../../ui.js';
import { addMonthsISO, dateOf, euro } from './common.js';

export const INTERVALS = [
  { m: 1, label: 'monatlich' }, { m: 2, label: 'alle 2 Monate' }, { m: 3, label: 'vierteljährlich' },
  { m: 4, label: 'alle 4 Monate' }, { m: 6, label: 'halbjährlich' }, { m: 12, label: 'jährlich' }, { m: 24, label: 'alle 2 Jahre' }, { m: 0, label: 'einmalig' },
];
export const COST_PRESETS = [
  ['🏠', 'Miete'], ['⚡', 'Strom'], ['🔥', 'Heizung/Gas'], ['🌐', 'Internet'], ['📱', 'Handy'], ['📺', 'Rundfunkbeitrag'],
  ['🎬', 'Streaming'], ['🛡️', 'Haftpflicht'], ['🏡', 'Hausrat'], ['🚗', 'Auto'], ['🛒', 'Lebensmittel'], ['✈️', 'Urlaub'], ['🎁', 'Geschenke'],
];
const MAX_OCC = 400;

// ---------- Rechnen (rein, ohne Oberfläche – siehe Tests) ----------
export function monthlyEquivalent(item, today = todayISO()) {
  if (!item.active || !item.every_months) return 0;
  if (item.end_date && item.end_date < today) return 0;
  return Number(item.amount) / item.every_months;
}

// Nächste Fälligkeit ab heute (vergangene Termine einer Serie werden übersprungen)
export function nextDue(item, today = todayISO()) {
  let d = item.next_due;
  if (!item.every_months) return d >= today ? d : null;
  let i = 0;
  while (d < today && i++ < MAX_OCC) d = addMonthsISO(d, item.every_months);
  if (item.end_date && d > item.end_date) return null;
  return d;
}

export function occurrences(item, from, to) {
  if (!item.active) return [];
  const out = [];
  let d = item.next_due;
  let i = 0;
  while (d <= to && i++ < MAX_OCC) {
    if (item.end_date && d > item.end_date) break;
    if (d >= from) out.push(d);
    if (!item.every_months) break;
    d = addMonthsISO(d, item.every_months);
  }
  return out;
}

// Vorschau: Monat für Monat Ausgaben, Einzahlung und (falls Kontostand bekannt) Kontostand am Monatsende
export function projection(items, { today = todayISO(), months = 12, contribution = 0, balance = null } = {}) {
  const start = `${today.slice(0, 7)}-01`;
  const rows = [];
  let bal = balance == null ? null : Number(balance);
  for (let k = 0; k < months; k++) {
    const mStart = addMonthsISO(start, k);
    const mEnd = addMonthsISO(start, k + 1);
    const from = k === 0 ? today : mStart;
    const lines = [];
    for (const it of items) {
      for (const d of occurrences(it, from, mEnd)) if (d < mEnd) lines.push({ item: it, day: d });
    }
    const out = lines.reduce((s, l) => s + Number(l.item.amount), 0);
    const inn = k === 0 ? 0 : contribution; // diesen Monat ist die Einzahlung meist schon drauf
    if (bal != null) bal = bal + inn - out;
    rows.push({ month: mStart.slice(0, 7), out, in: inn, balance: bal, lines: lines.sort((a, b) => a.day.localeCompare(b.day)) });
  }
  return rows;
}

export function advice(items, { split = {}, balance = null, today = todayISO() } = {}) {
  const need = items.reduce((s, it) => s + monthlyEquivalent(it, today), 0);
  const contribution = Object.values(split).reduce((s, v) => s + (Number(v) || 0), 0);
  const rows = projection(items, { today, contribution, balance });
  const low = balance == null ? null : rows.reduce((m, r) => (r.balance < m.balance ? r : m), rows[0]);
  const gap = need - contribution;
  // Vorschlag: gleiche Verteilung wie bisher, nur passend hochgerechnet (auf 5 € gerundet)
  const factor = contribution > 0 ? need / contribution : null;
  const suggestion = {};
  for (const [k, v] of Object.entries(split)) suggestion[k] = factor ? Math.ceil((Number(v) * factor) / 5) * 5 : null;
  return { need, contribution, gap, rows, low, suggestion };
}

// ---------- Oberfläche ----------
export function costsView(w) {
  const el = h('div', { class: 'costs' });
  let showAll = false;

  const cfg = () => w.ctx.household.settings?.cost || {};
  const members = () => w.ctx.members || [];
  const nameOf = (uid) => {
    const m = members().find((x) => x.user_id === uid);
    return uid === w.ctx.user.id ? `Du${m?.display_name ? ` (${m.display_name})` : ''}` : m?.display_name || 'Partner/in';
  };

  async function saveCfg(patch) {
    const hh = w.ctx.household;
    const settings = { ...(hh.settings || {}), cost: { ...cfg(), ...patch } };
    try {
      await w.ctx.backend.update('households', { id: hh.id }, { settings });
      hh.settings = settings;
      await w.ctx.reloadHousehold?.();
      draw();
    } catch (e) { toast(e.message || 'Speichern hat nicht geklappt.'); }
  }

  function draw() {
    const items = w.costs.all().filter((x) => x.active !== false);
    const split = cfg().split || {};
    const bal = cfg().balance;
    const a = advice(items, { split, balance: bal ? bal.amount : null });
    const today = todayISO();
    const max = Math.max(1, ...a.rows.map((r) => r.out), a.contribution);
    const status = !Object.keys(split).length ? 'setup' : a.gap > 0.5 ? 'short' : a.low && a.low.balance < 0 ? 'dip' : 'ok';
    const soon = items.map((it) => ({ it, d: nextDue(it, today) })).filter((x) => x.d && x.d <= addMonthsISO(today, 2)).sort((x, y) => x.d.localeCompare(y.d));

    fill(el,
      // ----- Überblick -----
      h('div', { class: `cost-hero ${status}` },
        h('div', { class: 'ch-top' },
          h('div', {}, h('div', { class: 'ch-label', text: 'Monatlich nötig' }), h('div', { class: 'ch-big', text: euro(a.need) })),
          h('div', { class: 'ch-right' }, h('div', { class: 'ch-label', text: 'Ihr zahlt ein' }), h('div', { class: 'ch-mid', text: euro(a.contribution) }))),
        h('div', { class: 'ch-bar' }, h('span', { style: { width: `${Math.min(100, a.contribution ? (a.need / Math.max(a.need, a.contribution)) * 100 : 100)}%` } })),
        h('p', { class: 'ch-msg' }, statusText(status, a)),
        h('div', { class: 'ch-actions' },
          h('button', { class: 'btn small light', type: 'button', onclick: editSplit }, icon('wallet'), Object.keys(split).length ? 'Einzahlung anpassen' : 'Einzahlung festlegen'),
          h('button', { class: 'btn small light ghosty', type: 'button', onclick: editBalance }, bal ? `Kontostand: ${euro(bal.amount)}` : 'Kontostand (optional)'))),
      // ----- 12 Monate -----
      h('div', { class: 'section-title', text: 'Die nächsten 12 Monate' }),
      h('div', { class: 'card cost-chart-card' },
        h('div', { class: 'cost-chart', role: 'img', 'aria-label': 'Ausgaben je Monat' },
          a.rows.map((r) => {
            const hi = r.out > a.contribution * 1.15 && a.contribution > 0;
            return h('button', { class: `cc-col${hi ? ' hi' : ''}${r.out === max && r.out > a.need ? ' top' : ''}${r.balance != null && r.balance < 0 ? ' neg' : ''}`, type: 'button', title: `${monthName(r.month)}: ${euro(r.out)}`, onclick: () => openMonth(r) },
              h('span', { class: 'cc-val', text: r.out ? shortEuro(r.out) : '' }),
              h('span', { class: 'cc-bar', style: { height: `${Math.max(3, (r.out / max) * 100)}%` } }),
              h('span', { class: 'cc-m', text: monthName(r.month, true) }));
          }),
          a.contribution ? h('span', { class: 'cc-line', style: { bottom: `calc(19px + ${(a.contribution / max).toFixed(4)} * (100% - 34px))` } }, h('em', { text: `Einzahlung ${shortEuro(a.contribution)}` })) : null),
        bal ? h('div', { class: 'cost-balance' }, a.rows.map((r) => h('span', { class: r.balance < 0 ? 'neg' : '', text: shortEuro(r.balance) }))) : null,
        h('p', { class: 'hint', style: { margin: '10px 2px 0' }, text: 'Antippen zeigt, was in dem Monat fällig ist. Grau: mehr als eure Einzahlung, gelb: der teuerste Monat.' })),
      // ----- Bald fällig -----
      soon.length ? [h('div', { class: 'section-title', text: 'Bald fällig' }),
        h('div', { class: 'list' }, soon.slice(0, 6).map(({ it, d }) => costRow(it, d)))] : null,
      // ----- Alle Kosten -----
      h('div', { class: 'section-title' }, 'Alle Kosten', h('span', { class: 'grow' }), h('button', { class: 'chip-btn small', type: 'button', onclick: () => editCost(null) }, icon('plus'), 'Neu')),
      items.length ? h('div', { class: 'list' }, items.sort((x, y) => monthlyEquivalent(y) - monthlyEquivalent(x)).slice(0, showAll ? 999 : 12).map((it) => costRow(it, nextDue(it, today), true)))
        : h('div', { class: 'empty' }, h('div', { class: 'big', text: '💶' }), h('strong', { text: 'Noch keine Kosten' }),
          h('span', { text: 'Tragt ein, was vom gemeinsamen Konto abgeht – auch jährliche Beträge wie Versicherungen. Die App rechnet aus, wie viel ihr monatlich zurücklegen müsst.' }),
          h('div', { class: 'preset-row' }, COST_PRESETS.slice(0, 8).map(([e, n]) => h('button', { class: 'chip-btn small', type: 'button', onclick: () => editCost({ emoji: e, name: n }) }, `${e} ${n}`)))),
      items.length > 12 && !showAll ? h('button', { class: 'btn ghost', type: 'button', text: `Alle ${items.length} zeigen`, onclick: () => { showAll = true; draw(); } }) : null,
      h('p', { class: 'hint source-note', text: 'Einmalige Kosten (z. B. Urlaub) zählen nicht zum monatlichen Bedarf, erscheinen aber in der Vorschau. Kontostand nur, wenn ihr wollt – die App verbindet sich mit keiner Bank.' }));
  }

  function statusText(status, a) {
    if (status === 'setup') return 'Legt fest, wie viel jede/r monatlich aufs gemeinsame Konto überweist – dann zeigt die App, ob es reicht.';
    if (status === 'short') {
      const s = Object.entries(a.suggestion).map(([k, v]) => `${nameOf(k).split(' ')[0]} ${euro(v)}`).join(', ');
      return `Es fehlen im Schnitt ${euro(a.gap)} pro Monat. Vorschlag bei gleicher Aufteilung: ${s}.`;
    }
    if (status === 'dip') return `Im Schnitt reicht es, aber im ${monthName(a.low.month)} rutscht das Konto auf ${euro(a.low.balance)} – rechtzeitig ${euro(-a.low.balance)} nachlegen oder vorher etwas mehr einzahlen.`;
    const plus = a.contribution - a.need;
    return plus > 1 ? `Passt! Im Schnitt bleiben ${euro(plus)} pro Monat als Puffer übrig.` : 'Passt genau – ohne Puffer.';
  }

  function costRow(it, d, showMonthly = false) {
    const iv = INTERVALS.find((x) => x.m === it.every_months)?.label || '';
    const days = d ? Math.round((dateOf(d) - dateOf(todayISO())) / 864e5) : null;
    return h('button', { class: 'list-row', type: 'button', onclick: () => editCost(it) },
      h('span', { class: 'emoji', text: it.emoji || '💶' }),
      h('span', { class: 'grow' },
        h('div', { class: 'title', text: it.name }),
        h('div', { class: 'sub', text: [iv, d ? (days === 0 ? 'heute' : days === 1 ? 'morgen' : days <= 31 ? `in ${days} Tagen` : dateOf(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: '2-digit' })) : 'abgelaufen'].filter(Boolean).join(' · ') })),
      h('span', { class: 'cost-amt' },
        h('strong', { text: euro(it.amount, Number(it.amount) % 1 ? 2 : 0) }),
        showMonthly && it.every_months > 1 ? h('span', { text: `${euro(monthlyEquivalent(it))}/Mon.` }) : null));
  }

  function openMonth(r) {
    openSheet({
      title: monthName(r.month),
      body: [
        h('p', { class: 'hint', style: { marginTop: 0 }, text: `Fällig: ${euro(r.out, 2)}${r.in ? ` · Einzahlung ${euro(r.in)}` : ''}${r.balance != null ? ` · Kontostand danach ca. ${euro(r.balance)}` : ''}` }),
        r.lines.length ? h('div', { class: 'list' }, r.lines.map((l) => h('div', { class: 'list-row' },
          h('span', { class: 'emoji', text: l.item.emoji || '💶' }),
          h('span', { class: 'grow' }, h('div', { class: 'title', text: l.item.name }), h('div', { class: 'sub', text: dateOf(l.day).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' }) })),
          h('strong', { text: euro(l.item.amount, 2) })))) : h('p', { text: 'Nichts fällig.' }),
      ],
    });
  }

  function editCost(base) {
    const it = base?.id ? base : null;
    let every = it ? it.every_months : 1;
    let emoji = base?.emoji || '💶';
    const nameIn = h('input', { class: 'input', value: base?.name || '', maxlength: '80', placeholder: 'z. B. Haftpflicht' });
    const amtIn = h('input', { class: 'input', type: 'number', inputmode: 'decimal', min: '0', step: '0.01', value: it ? String(it.amount) : '', placeholder: '0,00' });
    const dueIn = h('input', { class: 'input', type: 'date', value: it ? nextDue(it) || it.next_due : todayISO() });
    const endIn = h('input', { class: 'input', type: 'date', value: it?.end_date || '' });
    const noteIn = h('input', { class: 'input', value: it?.note || '', maxlength: '200', placeholder: 'optional' });
    const ivSeg = h('div', { class: 'segmented wrap iv-seg' });
    const emojiRow = h('div', { class: 'emoji-pick' });
    const monthly = h('p', { class: 'hint' });
    const drawIv = () => {
      fill(ivSeg, INTERVALS.map((x) => h('button', { type: 'button', 'aria-pressed': String(x.m === every), text: x.label, onclick: () => { every = x.m; drawIv(); } })));
      const amt = Number(String(amtIn.value).replace(',', '.')) || 0;
      monthly.textContent = every > 1 && amt ? `Entspricht ${euro(amt / every, 2)} pro Monat.` : '';
    };
    const drawEmoji = () => fill(emojiRow, [...new Set([emoji, ...COST_PRESETS.map((p) => p[0]), '💶'])].slice(0, 15).map((e) => h('button', { type: 'button', 'aria-pressed': String(e === emoji), text: e, onclick: () => { emoji = e; const p = COST_PRESETS.find((x) => x[0] === e); if (p && !nameIn.value.trim()) nameIn.value = p[1]; drawEmoji(); } })));
    amtIn.addEventListener('input', drawIv);
    drawIv(); drawEmoji();
    const sheet = openSheet({
      title: it ? 'Kosten bearbeiten' : 'Neue Kosten',
      body: [
        emojiRow, h('div', { style: { height: '12px' } }),
        h('div', { class: 'row' }, h('label', { class: 'field', style: { flex: '2' } }, h('span', { text: 'Name' }), nameIn), h('label', { class: 'field' }, h('span', { text: 'Betrag (€)' }), amtIn)),
        h('div', { class: 'field' }, h('span', { text: 'Wie oft?' }), ivSeg, monthly),
        h('div', { class: 'row' }, h('label', { class: 'field' }, h('span', { text: 'Nächste Abbuchung' }), dueIn), h('label', { class: 'field' }, h('span', { text: 'Endet am (optional)' }), endIn)),
        h('label', { class: 'field' }, h('span', { text: 'Notiz' }), noteIn),
      ],
      footer: [
        it ? h('button', { class: 'btn danger', type: 'button', onclick: async () => {
          if (!await confirmDialog(`„${it.name}“ löschen?`, { ok: 'Löschen', danger: true })) return;
          w.costs.remove(it.id); sheet.close();
        } }, icon('trash'), 'Löschen') : h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
        h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
          const name = nameIn.value.trim().slice(0, 80);
          const amount = Math.round((Number(String(amtIn.value).replace(',', '.')) || 0) * 100) / 100;
          if (!name) { toast('Bitte einen Namen eingeben.'); nameIn.focus(); return; }
          if (!(amount > 0 && amount < 1000000)) { toast('Bitte einen Betrag eingeben.'); amtIn.focus(); return; }
          if (!dueIn.value) { toast('Wann wird abgebucht?'); return; }
          if (endIn.value && endIn.value < dueIn.value) { toast('Das Ende liegt vor der nächsten Abbuchung.'); return; }
          const data = { name, emoji, amount, every_months: every, next_due: dueIn.value, end_date: endIn.value || null, note: noteIn.value.trim().slice(0, 200), active: true };
          if (it) w.costs.patch(it.id, data); else w.costs.insert(data);
          sheet.close();
        } }),
      ],
    });
    if (!base?.name) nameIn.focus(); else if (!it) amtIn.focus();
  }

  function editSplit() {
    const split = { ...(cfg().split || {}) };
    const list = members();
    const inputs = list.map((m) => {
      const inp = h('input', { class: 'input', type: 'number', inputmode: 'decimal', min: '0', step: '5', value: split[m.user_id] != null ? String(split[m.user_id]) : '', placeholder: 'z. B. 200' });
      return { m, inp };
    });
    const sheet = openSheet({
      title: 'Monatliche Einzahlung',
      body: [
        h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Wie viel überweist jede Person pro Monat aufs gemeinsame Konto? Gleich oder unterschiedlich – ganz wie ihr es macht.' }),
        inputs.map(({ m, inp }) => h('label', { class: 'field' }, h('span', { text: nameOf(m.user_id) }), inp)),
        h('div', { class: 'row', style: { flexWrap: 'wrap' } }, [150, 200, 250, 300].map((v) => h('button', { class: 'chip-btn small', type: 'button', text: `Je ${v} €`, onclick: () => inputs.forEach(({ inp }) => { inp.value = String(v); }) }))),
      ],
      footer: [
        h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
        h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
          const next = {};
          for (const { m, inp } of inputs) {
            const v = Number(String(inp.value).replace(',', '.'));
            if (inp.value !== '' && !(v >= 0 && v < 100000)) { toast('Bitte gültige Beträge eingeben.'); inp.focus(); return; }
            if (inp.value !== '') next[m.user_id] = Math.round(v * 100) / 100;
          }
          sheet.close();
          saveCfg({ split: next });
        } }),
      ],
    });
  }

  function editBalance() {
    const cur = cfg().balance;
    const inp = h('input', { class: 'input', type: 'number', inputmode: 'decimal', step: '0.01', value: cur ? String(cur.amount) : '', placeholder: 'z. B. 850' });
    const sheet = openSheet({
      title: 'Kontostand (optional)',
      body: [
        h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Nur eine Zahl, keine Kontodaten. Damit erkennt die Vorschau, in welchem Monat das Konto knapp wird. Ab und zu aktualisieren reicht.' }),
        h('label', { class: 'field' }, h('span', { text: 'Aktueller Stand (€)' }), inp),
        cur ? h('p', { class: 'hint', text: `Zuletzt eingetragen am ${dateOf(cur.date).toLocaleDateString('de-DE')}.` }) : null,
      ],
      footer: [
        cur ? h('button', { class: 'btn secondary', type: 'button', text: 'Entfernen', onclick: () => { sheet.close(); saveCfg({ balance: null }); } }) : null,
        h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
          const v = Number(String(inp.value).replace(',', '.'));
          if (inp.value === '' || !(Math.abs(v) < 10000000)) { toast('Bitte eine Zahl eingeben.'); return; }
          sheet.close();
          saveCfg({ balance: { amount: Math.round(v * 100) / 100, date: todayISO() } });
        } }),
      ],
    });
    inp.focus();
  }

  return { el, draw };
}

function monthName(ym, short = false) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1, 12).toLocaleDateString('de-DE', short ? { month: 'short' } : { month: 'long', year: 'numeric' }).replace('.', '');
}
function shortEuro(x) {
  if (x == null) return '';
  const v = Math.round(x);
  return Math.abs(v) >= 10000 ? `${Math.round(v / 1000)}k` : `${v.toLocaleString('de-DE')}`;
}
