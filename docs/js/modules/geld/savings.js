// „Sparen & Depot“: Notgroschen, Sparziele, Depots und das Altersvorsorgedepot – mit Rechnern.
// Nur Zahlen, die ihr selbst eintragt. Keine Konten, keine Kurse, keine Anlageberatung.
import { h, icon, toast, openSheet, confirmDialog, todayISO, fill } from '../../ui.js';
import { euro } from '../wir/common.js';
import { monthlyEquivalent } from '../wir/costs.js';
import { sparplan, monthlyNeeded, avZulage, goalStatus, etaLabel, AV } from './calc.js';

export const KINDS = {
  notgroschen: { label: 'Notgroschen', emoji: '🛟', rate: 2, hint: 'Für Unvorhergesehenes, auf einem Tagesgeldkonto. Faustregel: 3–6 Monatsausgaben.' },
  ziel: { label: 'Sparziel', emoji: '🎯', rate: 2, hint: 'Urlaub, Auto, Umzug, Hochzeit … mit Zielbetrag und Datum.' },
  depot: { label: 'Depot / ETF', emoji: '📈', rate: 5, hint: 'Langfristig mit Sparplan. Zins = erwartete Rendite für die Prognose (keine Garantie).' },
  av: { label: 'Altersvorsorgedepot', emoji: '🧓', rate: 5, hint: 'Neu ab 2027 mit staatlicher Zulage. Die App rechnet die Zulage zu deinem Beitrag aus.' },
};
const EMOJIS = ['🛟', '🎯', '📈', '🧓', '✈️', '🚗', '🏡', '💍', '🎓', '🎁', '💻', '🚲', '👶', '🐶', '🏔️'];
const TAGESGELD_LINKS = [
  ['Finanztip: Tagesgeld-Vergleich', 'https://www.finanztip.de/tagesgeld/'],
  ['Stiftung Warentest: Tagesgeld-Vergleich (teils kostenpflichtig)', 'https://www.test.de/Tagesgeld-Die-besten-Zinsen-4196794-0/'],
];
const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0;

export function savingsView(g) {
  const el = h('div', { class: 'savings' });
  const ownerName = (id) => {
    if (!id) return 'Gemeinsam';
    if (id === g.me) return 'Du';
    return g.ctx.members?.find((m) => m.user_id === id)?.display_name || 'Partner/in';
  };
  const goals = () => g.goals.all().slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || String(a.created_at).localeCompare(String(b.created_at)));
  const monthlyNeed = () => g.costs.all().filter((c) => c.active !== false).reduce((s, c) => s + monthlyEquivalent(c), 0);

  function draw() {
    const list = goals();
    const today = todayISO();
    const total = list.reduce((s, x) => s + num(x.balance), 0);
    const monthly = list.reduce((s, x) => s + num(x.monthly) + (x.kind === 'av' ? avZulage(num(x.monthly) * 12).grund / 12 : 0), 0);
    const by = {};
    for (const x of list) by[ownerName(x.owner_id)] = (by[ownerName(x.owner_id)] || 0) + num(x.balance);
    const in10 = list.reduce((s, x) => {
      const m = num(x.monthly) + (x.kind === 'av' ? avZulage(num(x.monthly) * 12).grund / 12 : 0);
      return s + sparplan({ start: num(x.balance), monthly: m, years: 10, rate: num(x.rate) }).final;
    }, 0);

    const hero = h('section', { class: 'cost-hero money-hero' },
      h('div', { class: 'ch-top' },
        h('div', {}, h('div', { class: 'ch-label', text: 'Gespart & angelegt' }), h('div', { class: 'ch-big', text: euro(total) })),
        h('div', { class: 'ch-right' }, h('div', { class: 'ch-label', text: 'pro Monat' }), h('div', { class: 'ch-mid', text: `+${euro(monthly)}` }))),
      h('div', { class: 'mh-split' }, Object.entries(by).map(([k, v]) => h('span', { class: 'mh-pill' }, h('b', { text: k }), ` ${euro(v)}`))),
      list.length ? h('p', { class: 'ch-msg', text: `Mit euren Raten und Zinsannahmen wären es in 10 Jahren etwa ${euro(Math.round(in10 / 100) * 100)} – davon ${euro(Math.round((in10 - total - monthly * 120) / 100) * 100)} Zinsen und Erträge.` })
        : h('p', { class: 'ch-msg', text: 'Legt euren Notgroschen, Sparziele und Depots an. Ihr seht dann, ob ihr auf Kurs seid und was daraus werden kann.' }),
      h('div', { class: 'ch-actions' },
        h('button', { class: 'btn light small', type: 'button', onclick: () => editGoal({ kind: 'ziel' }) }, icon('plus'), 'Ziel anlegen'),
        h('button', { class: 'btn light ghosty small', type: 'button', onclick: () => sparplanSheet() }, icon('chart'), 'Sparplan-Rechner')));

    const ng = list.find((x) => x.kind === 'notgroschen');
    const need = monthlyNeed();
    const ngCard = ng ? null : h('section', { class: 'card ng-suggest' },
      h('div', { class: 'ngs-head' }, h('span', { class: 'emoji', text: '🛟' }), h('div', { class: 'grow' },
        h('strong', { text: 'Erst der Notgroschen' }),
        h('p', { class: 'hint', text: need > 0 ? `Eure gemeinsamen Fixkosten liegen bei ca. ${euro(need)} im Monat. Ein Puffer von 3–6 Monaten wären ${euro(need * 3)} bis ${euro(need * 6)} – dazu kommt das, was jede/r privat braucht.` : 'Faustregel: 3–6 Monatsausgaben auf einem Tagesgeldkonto, bevor ihr langfristig anlegt.' }))),
      h('button', { class: 'btn small', type: 'button', onclick: () => editGoal({ kind: 'notgroschen', name: 'Notgroschen', emoji: '🛟', target: need > 0 ? Math.ceil((need * 3) / 100) * 100 : null }) }, icon('plus'), 'Notgroschen anlegen'));

    const cards = list.map((x) => goalCard(x, today, need));
    const calcs = h('section', { class: 'card calc-list' },
      h('h3', { class: 'section-title', text: 'Rechner' }),
      calcRow('📈', 'Sparplan-Rechner', 'Was wird aus einer monatlichen Rate? Mit Inflation und Dynamik.', () => sparplanSheet()),
      calcRow('🎯', 'Wie viel pro Monat?', 'Zielbetrag bis Datum – welche Rate braucht es?', () => rateSheet()),
      calcRow('🧓', 'Altersvorsorgedepot 2027', 'Wie viel Zulage bekommst du für deinen Beitrag?', () => avSheet()),
      calcRow('🏦', 'Tagesgeld vergleichen', 'Aktuelle Zinsen – auf deutsche Einlagensicherung achten.', () => tagesgeldSheet()));

    fill(el, hero, ngCard, cards.length ? h('h3', { class: 'section-title', text: 'Eure Töpfe' }) : null, cards,
      list.length ? h('button', { class: 'btn secondary block', type: 'button', style: { marginTop: '12px' }, onclick: () => editGoal({ kind: 'ziel' }) }, icon('plus'), 'Weiteres Ziel oder Depot') : null,
      calcs,
      h('p', { class: 'hint small-print', text: 'Prognosen rechnen mit festen Annahmen und sind keine Garantie. Keine Anlageberatung – nur eure eigenen Zahlen, übersichtlich gerechnet.' }));
  }

  function calcRow(emoji, title, sub, onclick) {
    return h('button', { class: 'list-row', type: 'button', onclick },
      h('span', { class: 'emoji', text: emoji }), h('span', { class: 'grow' }, h('div', { class: 'title', text: title }), h('div', { class: 'sub', text: sub })), icon('right'));
  }

  function goalCard(x, today, need) {
    const st = goalStatus(x, today);
    const k = KINDS[x.kind] || KINDS.ziel;
    const zul = x.kind === 'av' ? avZulage(num(x.monthly) * 12) : null;
    let line = '';
    let tone = '';
    if (st.hasTarget) {
      if (st.status === 'done') { line = 'Ziel erreicht 🎉'; tone = 'ok'; }
      else if (st.status === 'ontrack') { line = `Auf Kurs – nötig sind ${euro(st.need)}/Monat bis ${etaLabel(st.months, today)}.`; tone = 'ok'; }
      else if (st.status === 'behind') { line = `Für ${etaLabel(st.months, today)} fehlen ${euro(Math.ceil(st.need - st.monthly))}/Monat (nötig: ${euro(st.need)}).`; tone = 'warn'; }
      else if (st.status === 'open') line = `Mit ${euro(st.monthly)}/Monat erreicht ca. ${etaLabel(st.eta, today)}.`;
      else line = `Noch ${euro(st.missing)} – trag eine Monatsrate ein, dann siehst du, wann.`;
    } else if (x.kind === 'depot' || x.kind === 'av') {
      const m = num(x.monthly) + (zul ? zul.grund / 12 : 0);
      const p = sparplan({ start: num(x.balance), monthly: m, years: 10, rate: num(x.rate) });
      line = m > 0 ? `In 10 Jahren ca. ${euro(Math.round(p.final / 100) * 100)} bei ${String(num(x.rate)).replace('.', ',')} % p. a.` : 'Trag eine Sparrate ein für die Prognose.';
    }
    if (x.kind === 'notgroschen' && need > 0) {
      const months = num(x.balance) / need;
      line = `${line ? line + ' ' : ''}Reicht für ca. ${months.toFixed(1).replace('.', ',')} Monate Fixkosten.`;
    }
    const hist = (x.history || []).slice(-24);
    return h('article', { class: `card goal-card kind-${x.kind}` },
      h('button', { class: 'gc-head', type: 'button', onclick: () => editGoal(x) },
        h('span', { class: 'gc-emoji', text: x.emoji || k.emoji }),
        h('span', { class: 'grow' }, h('div', { class: 'gc-name', text: x.name }), h('div', { class: 'gc-sub', text: [k.label, ownerName(x.owner_id), num(x.rate) ? `${String(num(x.rate)).replace('.', ',')} %` : ''].filter(Boolean).join(' · ') })),
        h('span', { class: 'gc-amt' }, h('strong', { text: euro(num(x.balance)) }), st.hasTarget ? h('span', { text: `von ${euro(st.target)}` }) : null)),
      st.hasTarget ? h('div', { class: 'gc-bar', role: 'progressbar', 'aria-valuenow': String(Math.round(st.progress * 100)), 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('span', { style: { width: `${Math.round(st.progress * 100)}%` } })) : null,
      hist.length > 1 ? sparkline(hist) : null,
      zul && num(x.monthly) ? h('div', { class: 'gc-zulage' }, icon('sparkle'), h('span', { text: zul.grund ? `Staat legt ca. ${euro(zul.grund)} im Jahr drauf (${Math.round(zul.quote * 100)} % auf deine ${euro(zul.eigen)}).` : `Mindestens ${euro(AV.minEigen)} im Jahr für die Zulage.` })) : null,
      line ? h('p', { class: `gc-line ${tone}`, text: line }) : null,
      h('div', { class: 'gc-actions' },
        h('button', { class: 'btn small', type: 'button', onclick: () => updateBalance(x) }, icon('plus'), 'Stand aktualisieren'),
        h('span', { class: 'gc-rate', text: num(x.monthly) ? `+${euro(num(x.monthly))}/Monat` : 'keine Rate' })));
  }

  function sparkline(hist) {
    const vals = hist.map((p) => num(p.v));
    const min = Math.min(...vals); const max = Math.max(...vals);
    const W = 300; const H = 36;
    const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * W},${H - 3 - ((v - min) / (max - min || 1)) * (H - 6)}`).join(' ');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'gc-spark');
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `Verlauf von ${euro(vals[0])} auf ${euro(vals[vals.length - 1])}`);
    svg.innerHTML = `<polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>`;
    return svg;
  }

  function updateBalance(x) {
    let mode = 'add';
    const inp = h('input', { class: 'input', type: 'number', inputmode: 'decimal', step: '0.01', placeholder: '0,00' });
    const seg = h('div', { class: 'segmented' });
    const info = h('p', { class: 'hint' });
    const drawSeg = () => {
      fill(seg, [['add', 'Einzahlung +'], ['sub', 'Entnahme −'], ['set', 'Neuer Stand']].map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(id === mode), text: label, onclick: () => { mode = id; drawSeg(); } })));
      const v = num(inp.value);
      const next = mode === 'set' ? v : num(x.balance) + (mode === 'add' ? v : -v);
      info.textContent = inp.value ? `Neuer Stand: ${euro(next, 2)}` : `Aktuell: ${euro(num(x.balance), 2)}${x.kind === 'depot' || x.kind === 'av' ? ' – bei Depots am besten ab und zu den Depotwert als „Neuer Stand“ eintragen.' : ''}`;
    };
    inp.addEventListener('input', drawSeg);
    drawSeg();
    const sheet = openSheet({
      title: `${x.emoji || ''} ${x.name}`.trim(),
      body: [seg, h('label', { class: 'field', style: { marginTop: '14px' } }, h('span', { text: 'Betrag (€)' }), inp), info],
      footer: [
        h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
        h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
          const v = num(inp.value);
          if (!inp.value || (mode !== 'set' && !(v > 0))) { toast('Bitte einen Betrag eingeben.'); inp.focus(); return; }
          const next = Math.round((mode === 'set' ? v : num(x.balance) + (mode === 'add' ? v : -v)) * 100) / 100;
          const history = [...(x.history || []), { d: todayISO(), v: next }].slice(-150);
          g.goals.patch(x.id, { balance: next, history });
          sheet.close();
          toast(`${x.name}: ${euro(next)}`);
        } }),
      ],
    });
    inp.focus();
  }

  function editGoal(base) {
    const it = base?.id ? base : null;
    let kind = base.kind || 'ziel';
    let emoji = base.emoji || KINDS[kind].emoji;
    let owner = it ? it.owner_id || null : null;
    const nameIn = h('input', { class: 'input', value: base.name || '', maxlength: '80', placeholder: 'z. B. Urlaub Japan' });
    const balIn = h('input', { class: 'input', type: 'number', inputmode: 'decimal', step: '0.01', value: it ? String(it.balance) : '', placeholder: '0' });
    const targetIn = h('input', { class: 'input', type: 'number', inputmode: 'decimal', min: '0', step: '50', value: base.target != null ? String(base.target) : '', placeholder: 'optional' });
    const dateIn = h('input', { class: 'input', type: 'date', value: base.target_date || '' });
    const monthlyIn = h('input', { class: 'input', type: 'number', inputmode: 'decimal', min: '0', step: '5', value: it ? String(it.monthly) : '', placeholder: '0' });
    const rateIn = h('input', { class: 'input', type: 'number', inputmode: 'decimal', step: '0.1', min: '-20', max: '20', value: String(it ? num(it.rate) : KINDS[kind].rate) });
    const noteIn = h('input', { class: 'input', value: it?.note || '', maxlength: '200', placeholder: 'z. B. Bank, ETF-Name' });
    const kindSeg = h('div', { class: 'segmented compact' });
    const ownSeg = h('div', { class: 'segmented compact' });
    const emojiRow = h('div', { class: 'emoji-pick' });
    const hint = h('p', { class: 'hint' });
    const calcInfo = h('p', { class: 'hint calc-inline' });
    const rateLabel = h('span');
    const targetWrap = h('div', { class: 'row' }, h('label', { class: 'field' }, h('span', { text: 'Zielbetrag (€)' }), targetIn), h('label', { class: 'field' }, h('span', { text: 'Bis wann?' }), dateIn));
    const members = g.ctx.members || [];
    const drawAll = () => {
      fill(kindSeg, Object.entries(KINDS).map(([id, k]) => h('button', { type: 'button', 'aria-pressed': String(id === kind), text: `${k.emoji} ${k.label}`, onclick: () => {
        if (!rateIn.dataset.touched) rateIn.value = String(KINDS[id].rate);
        if (emoji === KINDS[kind].emoji) emoji = KINDS[id].emoji;
        kind = id; drawAll();
      } })));
      fill(ownSeg, [[null, 'Gemeinsam'], ...members.map((m) => [m.user_id, m.user_id === g.me ? 'Nur ich' : m.display_name || 'Partner/in'])].map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(id === owner), text: label, onclick: () => { owner = id; drawAll(); } })));
      fill(emojiRow, [...new Set([emoji, ...EMOJIS])].slice(0, 15).map((e) => h('button', { type: 'button', 'aria-pressed': String(e === emoji), text: e, onclick: () => { emoji = e; drawAll(); } })));
      hint.textContent = KINDS[kind].hint;
      rateLabel.textContent = kind === 'depot' || kind === 'av' ? 'Erwartete Rendite (% p. a.)' : 'Zins (% p. a.)';
      targetWrap.style.display = kind === 'depot' || kind === 'av' ? 'none' : '';
      const t = num(targetIn.value);
      const months = dateIn.value ? Math.max(1, (Number(dateIn.value.slice(0, 4)) - Number(todayISO().slice(0, 4))) * 12 + Number(dateIn.value.slice(5, 7)) - Number(todayISO().slice(5, 7))) : null;
      if (kind === 'av') {
        const z = avZulage(num(monthlyIn.value) * 12);
        calcInfo.textContent = num(monthlyIn.value) ? `Zulage: ca. ${euro(z.grund)} im Jahr. Für die volle Grundzulage (540 €) reichen 150 €/Monat.` : 'Für die volle Grundzulage (540 €/Jahr) reichen 150 €/Monat.';
      } else if (t && months && kind !== 'depot') {
        calcInfo.textContent = `Dafür nötig: ${euro(monthlyNeeded({ target: t, current: num(balIn.value), months, rate: num(rateIn.value) }), 2)} pro Monat (${months} Monate).`;
      } else calcInfo.textContent = '';
    };
    [targetIn, dateIn, balIn, monthlyIn, rateIn].forEach((i) => i.addEventListener('input', drawAll));
    rateIn.addEventListener('input', () => { rateIn.dataset.touched = '1'; });
    drawAll();
    const sheet = openSheet({
      title: it ? 'Topf bearbeiten' : 'Neuer Topf',
      body: [
        kindSeg, hint, emojiRow, h('div', { style: { height: '10px' } }),
        h('label', { class: 'field' }, h('span', { text: 'Name' }), nameIn),
        h('div', { class: 'field' }, h('span', { text: 'Wem gehört es?' }), ownSeg),
        h('div', { class: 'row' }, h('label', { class: 'field' }, h('span', { text: 'Aktueller Stand (€)' }), balIn), h('label', { class: 'field' }, h('span', { text: 'Sparrate pro Monat (€)' }), monthlyIn)),
        targetWrap,
        h('label', { class: 'field' }, rateLabel, rateIn),
        calcInfo,
        h('label', { class: 'field' }, h('span', { text: 'Notiz' }), noteIn),
      ],
      footer: [
        it ? h('button', { class: 'btn danger', type: 'button', onclick: async () => {
          if (!await confirmDialog(`„${it.name}“ löschen? Der Verlauf geht dabei verloren.`, { ok: 'Löschen', danger: true })) return;
          g.goals.remove(it.id); sheet.close();
        } }, icon('trash'), 'Löschen') : h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
        h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
          const name = nameIn.value.trim().slice(0, 80) || KINDS[kind].label;
          const balance = Math.round(num(balIn.value) * 100) / 100;
          const target = kind === 'depot' || kind === 'av' || !targetIn.value ? null : Math.round(num(targetIn.value) * 100) / 100;
          const rate = Math.max(-20, Math.min(20, Math.round(num(rateIn.value) * 100) / 100));
          const data = { kind, name, emoji, owner_id: owner, balance, target, target_date: target && dateIn.value ? dateIn.value : null, monthly: Math.max(0, Math.round(num(monthlyIn.value) * 100) / 100), rate, note: noteIn.value.trim().slice(0, 200) };
          if (it) {
            if (balance !== num(it.balance)) data.history = [...(it.history || []), { d: todayISO(), v: balance }].slice(-150);
            g.goals.patch(it.id, data);
          } else g.goals.insert({ ...data, history: [{ d: todayISO(), v: balance }], position: goals().length });
          sheet.close();
        } }),
      ],
    });
    if (!it) nameIn.focus();
  }

  // ---------- Rechner ----------
  function numField(label, value, opts = {}) {
    const inp = h('input', { class: 'input', type: 'number', inputmode: 'decimal', step: opts.step || '1', min: opts.min ?? '0', value: String(value) });
    return { inp, el: h('label', { class: 'field' }, h('span', { text: label }), inp) };
  }

  function sparplanSheet() {
    const start = numField('Startkapital (€)', 0, { step: '100' });
    const monthly = numField('Rate pro Monat (€)', 150, { step: '25' });
    const years = numField('Jahre', 20);
    const rate = numField('Rendite p. a. (%)', 6, { step: '0.5', min: '-10' });
    const infl = numField('Inflation p. a. (%)', 2, { step: '0.5' });
    const dyn = numField('Rate jährlich erhöhen (%)', 0, { step: '1' });
    const out = h('div', { class: 'calc-out' });
    const draw = () => {
      const r = sparplan({ start: num(start.inp.value), monthly: num(monthly.inp.value), years: Math.min(60, num(years.inp.value)), rate: num(rate.inp.value), inflation: num(infl.inp.value), dynamic: num(dyn.inp.value) });
      const max = Math.max(1, ...r.rows.map((x) => x.value));
      const step = Math.max(1, Math.ceil(r.rows.length / 20));
      const bars = r.rows.filter((x, i) => (i + 1) % step === 0 || i === r.rows.length - 1);
      fill(out,
        h('div', { class: 'calc-big' }, h('span', { text: 'Endwert' }), h('strong', { text: euro(r.final) })),
        h('div', { class: 'calc-grid' },
          h('div', {}, h('span', { text: 'Eingezahlt' }), h('b', { text: euro(r.paid) })),
          h('div', {}, h('span', { text: 'Erträge' }), h('b', { class: 'pos', text: euro(r.gain) })),
          h('div', {}, h('span', { text: 'Kaufkraft heute' }), h('b', { text: euro(r.real) }))),
        h('div', { class: 'calc-bars', role: 'img', 'aria-label': 'Verlauf: eingezahlt und Erträge je Jahr' }, bars.map((x) => h('div', { class: 'cb-col', title: `Jahr ${x.year}: ${euro(x.value)}` },
          h('div', { class: 'cb-gain', style: { height: `${((x.value - x.paid) / max) * 100}%` } }),
          h('div', { class: 'cb-paid', style: { height: `${(x.paid / max) * 100}%` } })))),
        h('div', { class: 'calc-legend' }, h('span', { class: 'lg-paid', text: 'Eingezahlt' }), h('span', { class: 'lg-gain', text: 'Erträge' })),
        h('p', { class: 'hint', text: 'Vor Steuern und Kosten. Breit gestreute Aktien-ETFs (z. B. MSCI World) brachten langfristig im Schnitt etwa 6–7 % im Jahr – mit starken Schwankungen. Abgeltungsteuer auf Erträge über dem Sparerpauschbetrag (1.000 € pro Person/Jahr) ist nicht abgezogen.' }));
    };
    [start, monthly, years, rate, infl, dyn].forEach((f) => f.inp.addEventListener('input', draw));
    draw();
    openSheet({ title: 'Sparplan-Rechner', wide: true, body: [h('div', { class: 'row' }, start.el, monthly.el), h('div', { class: 'row' }, years.el, rate.el), h('div', { class: 'row' }, infl.el, dyn.el), out] });
  }

  function rateSheet() {
    const target = numField('Zielbetrag (€)', 5000, { step: '100' });
    const cur = numField('Schon da (€)', 0, { step: '100' });
    const months = numField('In wie vielen Monaten?', 24);
    const rate = numField('Zins p. a. (%)', 2, { step: '0.25', min: '-5' });
    const out = h('div', { class: 'calc-out' });
    const draw = () => {
      const n = Math.max(1, num(months.inp.value));
      const p = monthlyNeeded({ target: num(target.inp.value), current: num(cur.inp.value), months: n, rate: num(rate.inp.value) });
      const paid = num(cur.inp.value) + p * n;
      fill(out,
        h('div', { class: 'calc-big' }, h('span', { text: 'Nötige Rate' }), h('strong', { text: `${euro(p, 2)} / Monat` })),
        h('p', { class: 'hint', text: p > 0 ? `Ihr zahlt ${euro(paid)} ein, ${euro(Math.max(0, num(target.inp.value) - paid))} kommen über Zinsen dazu. Zu zweit: je ${euro(p / 2, 2)}.` : 'Das Ziel ist schon erreicht.' }));
    };
    [target, cur, months, rate].forEach((f) => f.inp.addEventListener('input', draw));
    draw();
    openSheet({ title: 'Wie viel pro Monat?', body: [h('div', { class: 'row' }, target.el, cur.el), h('div', { class: 'row' }, months.el, rate.el), out] });
  }

  function avSheet() {
    const monthly = numField('Dein Beitrag pro Monat (€)', 150, { step: '10' });
    const years = numField('Jahre bis zur Rente', 39);
    const rate = numField('Rendite p. a. (%)', 5, { step: '0.5', min: '-5' });
    const out = h('div', { class: 'calc-out' });
    const draw = () => {
      const m = num(monthly.inp.value);
      const z = avZulage(m * 12);
      const n = Math.min(60, num(years.inp.value));
      const withZ = sparplan({ monthly: (z.eigen + z.grund) / 12, years: n, rate: num(rate.inp.value) });
      const without = sparplan({ monthly: m, years: n, rate: num(rate.inp.value) });
      fill(out,
        h('div', { class: 'calc-big' }, h('span', { text: 'Zulage pro Jahr' }), h('strong', { text: euro(z.grund) })),
        h('div', { class: 'calc-grid' },
          h('div', {}, h('span', { text: 'Dein Beitrag/Jahr' }), h('b', { text: euro(z.eigen) })),
          h('div', {}, h('span', { text: 'Förderquote' }), h('b', { class: 'pos', text: `${Math.round(z.quote * 100)} %` })),
          h('div', {}, h('span', { text: `Nach ${n} Jahren` }), h('b', { text: euro(Math.round(withZ.final / 100) * 100) }))),
        h('p', { class: 'hint', text: z.missing ? `Unter ${euro(AV.minEigen)} im Jahr gibt es keine Zulage.` : `Ohne Zulage wären es ca. ${euro(Math.round(without.final / 100) * 100)} – die Förderung bringt also rund ${euro(Math.round((withZ.final - without.final) / 100) * 100)} mehr.` }),
        h('ul', { class: 'av-rules' },
          h('li', { text: '50 % Zulage auf die ersten 360 € im Jahr (= 30 €/Monat), 25 % auf alles bis 1.800 €. Höchstens 540 € Grundzulage.' }),
          h('li', { text: 'Die höchste Förderquote (50 %) gibt es bis 30 €/Monat, die volle Zulage ab 150 €/Monat.' }),
          h('li', { text: 'Jede/r von euch kann ein eigenes Depot haben und bekommt die Zulage selbst. Für Kinder gibt es zusätzlich eine Kinderzulage.' }),
          h('li', { text: 'Ausgezahlt wird ab Rentenbeginn; die Auszahlung wird dann versteuert. Beiträge können zusätzlich steuerlich absetzbar sein (Günstigerprüfung).' }),
          h('li', { text: 'Stand: Dezember 2026 – Details (Produkte, Kosten) vor Abschluss beim Anbieter prüfen.' })));
    };
    [monthly, years, rate].forEach((f) => f.inp.addEventListener('input', draw));
    draw();
    openSheet({ title: 'Altersvorsorgedepot (ab 2027)', body: [h('div', { class: 'row' }, monthly.el, years.el), rate.el, out] });
  }

  function tagesgeldSheet() {
    openSheet({
      title: 'Tagesgeld vergleichen',
      body: [
        h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Zinsen ändern sich ständig und es gibt keine kostenlose, verlässliche Quelle, die die App automatisch abfragen könnte. Deshalb hier die zwei besten Vergleiche – dort seht ihr die aktuellen Top-Zinsen.' }),
        ...TAGESGELD_LINKS.map(([label, url]) => h('a', { class: 'list-row', href: url, target: '_blank', rel: 'noopener' }, h('span', { class: 'emoji', text: '🔗' }), h('span', { class: 'grow' }, h('div', { class: 'title', text: label }), h('div', { class: 'sub', text: new URL(url).hostname })), icon('right'))),
        h('h3', { class: 'section-title', text: 'Darauf achten' }),
        h('ul', { class: 'av-rules' },
          h('li', { text: 'Deutsche Einlagensicherung: Bank mit Sitz in Deutschland – dann sind 100.000 € pro Person und Bank gesetzlich abgesichert (Entschädigungseinrichtung deutscher Banken), viele Banken zusätzlich über einen freiwilligen Fonds.' }),
          h('li', { text: 'Lockzinsen: Viele Top-Zinsen gelten nur 3–6 Monate für Neukunden, danach fällt der Zins deutlich. Schaut auf den Zins nach der Aktion.' }),
          h('li', { text: 'Den Zins könnt ihr beim Notgroschen als „Zins“ eintragen – dann rechnet die App damit.' })),
      ],
    });
  }

  return { el, draw };
}
