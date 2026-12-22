// Interaktive Mini-Werkzeuge für Lektionen (ohne Audio, ohne Netz)
import { h, icon, fill } from '../../ui.js';

const fmt = (x, d = 2) => Number(x).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (x) => `${Math.round(x * 100)} %`;
const svgEl = (markup, cls = 'lw-svg') => { const d = h('div', { class: cls }); d.innerHTML = markup; return d; };
function slider(label, { min, max, step, value }, onInput) {
  const out = h('output', { text: String(value) });
  const inp = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
  inp.addEventListener('input', () => { out.textContent = String(inp.value).replace('.', ','); onInput(Number(inp.value)); });
  out.textContent = String(value).replace('.', ',');
  return h('label', { class: 'lw-slider' }, h('span', { text: label }), inp, out);
}

// ---------- 1. Temperatur beim Sampling ----------
function sampler(b) {
  const cands = b.candidates; // [[token, logit]]
  let T = 1;
  let draws = [];
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const probs = () => {
    const ex = cands.map(([, l]) => Math.exp(l / T));
    const s = ex.reduce((a, x) => a + x, 0);
    return ex.map((x) => x / s);
  };
  const bars = h('div', { class: 'lw-bars' });
  const drawn = h('p', { class: 'lw-draws' });
  const draw = () => {
    const p = probs();
    fill(bars, ...cands.map(([t], i) => h('div', { class: 'lw-bar' },
      h('span', { class: 'lw-bl', text: t }),
      h('span', { class: 'lw-bt' }, h('i', { style: { width: `${Math.max(1, p[i] * 100)}%` } })),
      h('span', { class: 'lw-bv', text: pct(p[i]) }))));
    drawn.textContent = draws.length ? `Gezogen: ${draws.join(' · ')}` : 'Noch nichts gezogen.';
  };
  const sample = (n) => {
    const p = probs();
    for (let k = 0; k < n; k++) {
      let r = rnd(); let i = 0;
      while (i < p.length - 1 && r > p[i]) { r -= p[i]; i++; }
      draws.push(cands[i][0]);
    }
    draws = draws.slice(-10);
    draw();
  };
  draw();
  return h('div', { class: 'lw' },
    h('p', { class: 'lw-prompt' }, h('span', { text: b.prompt }), h('b', { text: ' ___' })),
    slider('Temperatur', { min: 0.1, max: 2, step: 0.1, value: 1 }, (v) => { T = v; draw(); }),
    bars,
    h('div', { class: 'lw-row' }, h('button', { class: 'btn small', type: 'button', onclick: () => sample(1) }, 'Ein Wort ziehen'), h('button', { class: 'btn small secondary', type: 'button', onclick: () => sample(5) }, '5× ziehen'), h('button', { class: 'btn small ghost', type: 'button', onclick: () => { draws = []; draw(); } }, 'Leeren')),
    drawn);
}

// ---------- 2. Agenten-Schleife Schritt für Schritt ----------
const KIND = { goal: ['🎯', 'Auftrag'], think: ['💭', 'Überlegung'], act: ['🛠️', 'Werkzeug-Aufruf'], obs: ['👁️', 'Ergebnis'], answer: ['✅', 'Antwort'], warn: ['⚠️', 'Achtung'] };
function trace(b) {
  let n = 1;
  const list = h('ol', { class: 'lw-trace' });
  const btns = h('div', { class: 'lw-row' });
  const draw = () => {
    fill(list, ...b.steps.slice(0, n).map((s) => h('li', { class: `k-${s.kind}` },
      h('span', { class: 'lw-tk', text: `${KIND[s.kind][0]} ${KIND[s.kind][1]}` }), h('span', { class: 'lw-tt', text: s.text }))));
    fill(btns, 
      n < b.steps.length ? h('button', { class: 'btn small', type: 'button', onclick: () => { n++; draw(); } }, 'Nächster Schritt', icon('right')) : h('span', { class: 'hint', text: `Fertig nach ${b.steps.filter((s) => s.kind === 'act').length} Werkzeug-Aufrufen.` }),
      n > 1 ? h('button', { class: 'btn small ghost', type: 'button', onclick: () => { n = 1; draw(); } }, icon('refresh'), 'Von vorn') : null);
  };
  draw();
  return h('div', { class: 'lw' }, list, btns);
}

// ---------- 3. Schwellenwert & Confusion Matrix ----------
function confusion(b) {
  const data = b.data; // [[score 0..1, label 0/1]]
  let t = 0.5;
  const box = h('div');
  const draw = () => {
    let tp = 0; let fp = 0; let tn = 0; let fn = 0;
    for (const [s, y] of data) { const p = s >= t ? 1 : 0; if (p && y) tp++; else if (p && !y) fp++; else if (!p && !y) tn++; else fn++; }
    const prec = tp + fp ? tp / (tp + fp) : 0;
    const rec = tp + fn ? tp / (tp + fn) : 0;
    const f1 = prec + rec ? (2 * prec * rec) / (prec + rec) : 0;
    const acc = (tp + tn) / data.length;
    fill(box, 
      h('div', { class: 'lw-dots' }, data.map(([s, y]) => h('span', { class: `lw-dot ${y ? 'pos' : 'neg'}${s >= t ? ' flag' : ''}`, style: { left: `${s * 100}%` }, title: `Score ${fmt(s)} · ${y ? b.posLabel : b.negLabel}` })),
        h('span', { class: 'lw-thr', style: { left: `${t * 100}%` } })),
      h('div', { class: 'lw-legend' }, h('span', { class: 'pos', text: `● ${b.posLabel}` }), h('span', { class: 'neg', text: `● ${b.negLabel}` }), h('span', { text: '│ Schwelle: rechts davon = „positiv“ vorhergesagt' })),
      h('table', { class: 'lw-cm' },
        h('tr', {}, h('th', {}), h('th', { text: `vorhergesagt: ${b.posShort}` }), h('th', { text: `vorhergesagt: ${b.negShort}` })),
        h('tr', {}, h('th', { text: `wirklich ${b.posShort}` }), h('td', { class: 'good' }, h('b', { text: String(tp) }), ' TP'), h('td', { class: 'bad' }, h('b', { text: String(fn) }), ' FN')),
        h('tr', {}, h('th', { text: `wirklich ${b.negShort}` }), h('td', { class: 'bad' }, h('b', { text: String(fp) }), ' FP'), h('td', { class: 'good' }, h('b', { text: String(tn) }), ' TN'))),
      h('div', { class: 'lw-kpis' },
        kpi('Accuracy', acc, '(TP+TN) / alle'), kpi('Precision', prec, 'TP / (TP+FP)'), kpi('Recall', rec, 'TP / (TP+FN)'), kpi('F1', f1, 'harm. Mittel')));
  };
  draw();
  return h('div', { class: 'lw' }, slider('Schwelle', { min: 0.05, max: 0.95, step: 0.05, value: 0.5 }, (v) => { t = v; draw(); }), box);
}
const kpi = (l, v, f) => h('div', { class: 'lw-kpi' }, h('span', { text: l }), h('b', { text: pct(v) }), h('small', { text: f }));

// ---------- 4. Directly-Follows-Graph aus einem Eventlog ----------
export function directlyFollows(log) {
  const byCase = new Map();
  for (const [c, a] of log) { if (!byCase.has(c)) byCase.set(c, []); byCase.get(c).push(a); }
  const edges = new Map();
  const acts = new Map();
  const variants = new Map();
  for (const trace of byCase.values()) {
    const seq = ['▶', ...trace, '■'];
    variants.set(trace.join(' → '), (variants.get(trace.join(' → ')) || 0) + 1);
    trace.forEach((a) => acts.set(a, (acts.get(a) || 0) + 1));
    for (let i = 0; i < seq.length - 1; i++) { const k = `${seq[i]}|${seq[i + 1]}`; edges.set(k, (edges.get(k) || 0) + 1); }
  }
  return { cases: byCase.size, edges, acts, variants };
}
function dfg(b) {
  const r = directlyFollows(b.log);
  let min = 1;
  const pos = b.pos; // { Aktivität: [x, y] } in 0..100 / 0..H
  const H = b.height || 300;
  const box = h('div');
  const draw = () => {
    const shown = [...r.edges].filter(([, n]) => n >= min);
    const maxN = Math.max(...[...r.edges.values()]);
    const node = (a) => pos[a] || [50, 0];
    const lines = shown.map(([k, n]) => {
      const [a, c] = k.split('|');
      const [x1, y1] = node(a); const [x2, y2] = node(c);
      const back = y2 <= y1 && a !== c;
      const mx = (x1 + x2) / 2 + (back ? 26 : (x1 === x2 ? 0 : 0));
      const my = (y1 + y2) / 2;
      const path = back ? `M${x1},${y1} Q${mx + 18},${my} ${x2},${y2}` : `M${x1},${y1} L${x2},${y2}`;
      return `<path d="${path}" class="e" stroke-width="${1 + (n / maxN) * 4}" marker-end="url(#ah)"/><text x="${back ? mx + 12 : mx + 3}" y="${my}" class="n">${n}</text>`;
    }).join('');
    const nodes = Object.entries(pos).map(([a, [x, y]]) => {
      const start = a === '▶' || a === '■';
      const label = start ? (a === '▶' ? 'Start' : 'Ende') : `${a} (${r.acts.get(a) || 0})`;
      const w = start ? 18 : Math.max(48, label.length * 5.4);
      return start ? `<circle cx="${x}" cy="${y}" r="7" class="${a === '▶' ? 's' : 'f'}"/>` : `<rect x="${x - w / 2}" y="${y - 11}" width="${w}" height="22" rx="6" class="a"/><text x="${x}" y="${y + 4}" text-anchor="middle" class="l">${label}</text>`;
    }).join('');
    fill(box, 
      svgEl(`<svg viewBox="-10 -14 220 ${H + 28}" xmlns="http://www.w3.org/2000/svg"><defs><marker id="ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" class="ahf"/></marker></defs>${lines}${nodes}</svg>`, 'lw-svg lw-dfg'),
      h('p', { class: 'hint', text: `${r.cases} Fälle · ${r.variants.size} Varianten · zeigt Kanten ab ${min}× (${shown.length} von ${r.edges.size})` }),
      h('details', { class: 'lw-variants' }, h('summary', { text: 'Varianten anzeigen' }), h('ul', {}, [...r.variants].sort((a, c) => c[1] - a[1]).map(([v, n]) => h('li', { text: `${n}× ${v}` })))));
  };
  draw();
  const max = Math.max(...[...r.edges.values()]);
  return h('div', { class: 'lw' },
    h('details', { class: 'lw-log' }, h('summary', { text: `Eventlog ansehen (${b.log.length} Ereignisse)` }),
      h('table', { class: 'lw-table' }, h('tr', {}, h('th', { text: 'Fall' }), h('th', { text: 'Aktivität' }), h('th', { text: 'Zeit' })), b.log.map(([c, a, t]) => h('tr', {}, h('td', { text: c }), h('td', { text: a }), h('td', { text: t || '' }))))),
    slider('Seltene Pfade ausblenden: mindestens', { min: 1, max, step: 1, value: 1 }, (v) => { min = v; draw(); }),
    box);
}

// ---------- 5. Kosinus-Ähnlichkeit & semantische Suche ----------
export function cosine(a, b) {
  let d = 0; let na = 0; let nb = 0;
  for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? d / Math.sqrt(na * nb) : 0;
}
function semsearch(b) {
  let q = 0;
  const box = h('div');
  const draw = () => {
    const qv = b.queries[q][1];
    const ranked = b.docs.map(([t, v]) => [t, v, cosine(qv, v)]).sort((x, y) => y[2] - x[2]);
    fill(box, 
      h('div', { class: 'segmented wrap' }, b.queries.map(([t], i) => h('button', { type: 'button', 'aria-pressed': String(i === q), text: t, onclick: () => { q = i; draw(); } }))),
      h('p', { class: 'hint', text: `Anfrage-Vektor [${b.dims.join(', ')}] = [${qv.join(', ')}]` }),
      h('ol', { class: 'lw-rank' }, ranked.map(([t, v, s], i) => h('li', { class: i < (b.topK || 2) ? 'top' : '' },
        h('span', { class: 'lw-rt', text: t }), h('span', { class: 'lw-rv', text: `[${v.join(', ')}]` }), h('b', { text: fmt(s) })))),
      h('p', { class: 'hint', text: `Die obersten ${b.topK || 2} Treffer würden beim RAG als Kontext ins Prompt gegeben.` }));
  };
  draw();
  return h('div', { class: 'lw' }, box);
}

// ---------- 6. k-Means zum Mitklicken ----------
export function kmeansRun(points, k, init, maxIter = 50) {
  let cents = init.slice(0, k).map((c) => [...c]);
  let assign = [];
  const history = [];
  for (let it = 0; it < maxIter; it++) {
    const next = points.map((p) => { let bi = 0; let bd = Infinity; cents.forEach((c, i) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; });
    const moved = cents.map((c, i) => { const m = points.filter((_, j) => next[j] === i); return m.length ? [m.reduce((s, p) => s + p[0], 0) / m.length, m.reduce((s, p) => s + p[1], 0) / m.length] : c; });
    history.push({ assign: next, cents: moved });
    const same = next.every((a, j) => a === assign[j]);
    assign = next; cents = moved;
    if (same) break;
  }
  const sse = points.reduce((s, p, j) => s + (p[0] - cents[assign[j]][0]) ** 2 + (p[1] - cents[assign[j]][1]) ** 2, 0);
  return { assign, cents, sse, history };
}
const COLORS = ['#6C55E0', '#1B8A6B', '#D9642E', '#2F6FE0', '#C23B6B'];
function kmeans(b) {
  const pts = b.points;
  let k = 3; let step = 0;
  const box = h('div');
  const sseRow = h('div', { class: 'lw-elbow' });
  const draw = () => {
    const run = kmeansRun(pts, k, b.init);
    const st = step === 0 ? { assign: pts.map(() => -1), cents: b.init.slice(0, k) } : run.history[Math.min(step, run.history.length) - 1];
    const dots = pts.map((p, j) => `<circle cx="${p[0]}" cy="${p[1]}" r="2.6" fill="${st.assign[j] < 0 ? '#9aa3a0' : COLORS[st.assign[j]]}"/>`).join('');
    const cs = st.cents.map((c, i) => `<g transform="translate(${c[0]},${c[1]})"><path d="M-5,-5 L5,5 M5,-5 L-5,5" stroke="${COLORS[i]}" stroke-width="2.6" stroke-linecap="round"/></g>`).join('');
    const done = step >= run.history.length;
    fill(box, 
      svgEl(`<svg viewBox="0 0 100 70" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="70" rx="4" class="bg"/>${dots}${cs}</svg>`, 'lw-svg lw-km'),
      h('p', { class: 'hint', text: step === 0 ? 'Start: Die Zentren (✕) liegen zufällig. Noch ist kein Punkt zugeordnet.' : done ? `Fertig nach ${run.history.length} Runden – nichts ändert sich mehr. SSE = ${fmt(run.sse, 0)}` : `Runde ${step}: Jeder Punkt geht zum nächsten Zentrum, dann rückt jedes Zentrum in die Mitte seiner Punkte.` }),
      h('div', { class: 'lw-row' },
        !done ? h('button', { class: 'btn small', type: 'button', onclick: () => { step++; draw(); } }, 'Nächste Runde', icon('right')) : null,
        h('button', { class: 'btn small ghost', type: 'button', onclick: () => { step = 0; draw(); } }, icon('refresh'), 'Neu starten')));
    fill(sseRow, h('span', { class: 'hint', text: 'Elbow: Fehler (SSE) je k →' }), ...[1, 2, 3, 4, 5].map((kk) => h('span', { class: `lw-e${kk === k ? ' on' : ''}` }, h('b', { text: `k=${kk}` }), ` ${fmt(kmeansRun(pts, kk, b.init).sse, 0)}`)));
  };
  draw();
  return h('div', { class: 'lw' }, slider('Anzahl Cluster k', { min: 1, max: 5, step: 1, value: 3 }, (v) => { k = v; step = 0; draw(); }), box, sseRow);
}

// ---------- 7. Token durch ein BPMN-Modell schicken ----------
function token(b) {
  let c = null; let n = 0; let timer = null;
  const fig = svgEl(b.svg, 'lw-svg lw-bpmn');
  const info = h('p', { class: 'hint', text: 'Wähle einen Fall – der Token läuft durch das Modell.' });
  const run = (i) => {
    clearInterval(timer); c = i; n = 0;
    const path = b.cases[i].path;
    const tick = () => {
      fig.querySelectorAll('[data-id]').forEach((el) => el.classList.toggle('hl', path.slice(0, n).includes(el.dataset.id)));
      fig.querySelectorAll('[data-id]').forEach((el) => el.classList.toggle('now', path[n - 1] === el.dataset.id));
      info.textContent = n < path.length ? `${b.cases[i].label}: …` : `${b.cases[i].label}: ${b.cases[i].result}`;
      if (n >= path.length) clearInterval(timer);
      n++;
    };
    tick(); timer = setInterval(tick, 650);
    drawBtns();
  };
  const btns = h('div', { class: 'segmented wrap' });
  const drawBtns = () => fill(btns, ...b.cases.map((cs, i) => h('button', { type: 'button', 'aria-pressed': String(i === c), text: cs.label, onclick: () => run(i) })));
  drawBtns();
  return h('div', { class: 'lw' }, fig, btns, info);
}

export const WIDGETS = { sampler, trace, confusion, dfg, semsearch, kmeans, token };
