// Reine Rechenfunktionen für „Sparen & Depot“ (ohne Oberfläche – siehe dev-tests/js/geld-test.mjs)

const r2 = (x) => Math.round(x * 100) / 100;

// Sparplan mit monatlicher Verzinsung. rate = Rendite p. a. in %, inflation in %, dynamic = jährliche Erhöhung der Rate in %
export function sparplan({ start = 0, monthly = 0, years = 10, rate = 5, inflation = 0, dynamic = 0 } = {}) {
  const r = Math.pow(1 + rate / 100, 1 / 12) - 1;
  let value = Number(start) || 0;
  let paid = value;
  let m = Number(monthly) || 0;
  const rows = [];
  const n = Math.max(0, Math.min(60, Math.round(years)));
  for (let y = 1; y <= n; y++) {
    for (let k = 0; k < 12; k++) { value = value * (1 + r) + m; paid += m; }
    const real = value / Math.pow(1 + inflation / 100, y);
    rows.push({ year: y, paid: r2(paid), value: r2(value), real: r2(real) });
    m *= 1 + dynamic / 100;
  }
  const last = rows[rows.length - 1] || { paid: r2(paid), value: r2(value), real: r2(value) };
  return { rows, final: last.value, paid: last.paid, gain: r2(last.value - last.paid), real: last.real };
}

// Welche Monatsrate braucht es, um target in months Monaten zu erreichen (bei Zins rate % p. a.)?
export function monthlyNeeded({ target, current = 0, months, rate = 0 }) {
  const n = Math.max(1, Math.round(months));
  const t = Number(target) || 0;
  const c = Number(current) || 0;
  const r = Math.pow(1 + rate / 100, 1 / 12) - 1;
  const grow = Math.pow(1 + r, n);
  const rest = t - c * grow;
  if (rest <= 0) return 0;
  const p = r === 0 ? rest / n : (rest * r) / (grow - 1);
  return r2(p);
}

// Wie viele Monate bis zum Ziel bei gegebener Rate? null = (fast) nie
export function monthsToGoal({ target, current = 0, monthly = 0, rate = 0 }) {
  const t = Number(target) || 0;
  let v = Number(current) || 0;
  if (v >= t) return 0;
  const r = Math.pow(1 + rate / 100, 1 / 12) - 1;
  if (!(monthly > 0) && !(r > 0 && v > 0)) return null;
  for (let i = 1; i <= 1200; i++) { v = v * (1 + r) + monthly; if (v >= t) return i; }
  return null;
}

// Altersvorsorgedepot ab 2027 (Stand Dez. 2026): 50 % Zulage auf die ersten 360 € Eigenbeitrag im Jahr,
// 25 % auf den Teil bis 1.800 €, mindestens 120 € Eigenbeitrag. Höchstens 540 € Grundzulage.
export const AV = { minEigen: 120, step1: 360, cap: 1800, q1: 0.5, q2: 0.25, maxGrund: 540 };
export function avZulage(eigenPerYear) {
  const e = Math.max(0, Number(eigenPerYear) || 0);
  if (e < AV.minEigen) return { grund: 0, quote: 0, eigen: e, total: e, missing: AV.minEigen - e };
  const grund = r2(Math.min(AV.maxGrund, AV.q1 * Math.min(e, AV.step1) + AV.q2 * Math.max(0, Math.min(e, AV.cap) - AV.step1)));
  return { grund, quote: e ? grund / e : 0, eigen: e, total: r2(e + grund), missing: 0 };
}

// Ziel-Status für eine Karte: wie viel fehlt, nötige Rate bis zum Datum, Prognose mit der aktuellen Rate
export function goalStatus(goal, today) {
  const target = goal.target == null ? null : Number(goal.target);
  const bal = Number(goal.balance) || 0;
  const monthly = Number(goal.monthly) || 0;
  const rate = Number(goal.rate) || 0;
  if (target == null || !(target > 0)) return { hasTarget: false, bal, monthly };
  const progress = Math.max(0, Math.min(1, bal / target));
  const missing = Math.max(0, target - bal);
  let months = null;
  let need = null;
  if (goal.target_date) {
    const [y1, m1] = today.split('-').map(Number);
    const [y2, m2] = goal.target_date.split('-').map(Number);
    months = Math.max(1, (y2 - y1) * 12 + (m2 - m1));
    need = monthlyNeeded({ target, current: bal, months, rate });
  }
  const eta = monthsToGoal({ target, current: bal, monthly, rate });
  const status = missing <= 0 ? 'done' : need == null ? (eta == null ? 'idle' : 'open') : monthly + 0.5 >= need ? 'ontrack' : 'behind';
  return { hasTarget: true, target, bal, monthly, progress, missing, months, need, eta, status };
}

export function etaLabel(months, today) {
  if (months == null) return null;
  if (months === 0) return 'erreicht';
  const [y, m] = today.split('-').map(Number);
  const d = new Date(y, m - 1 + months, 1);
  return d.toLocaleDateString('de-DE', { month: 'short', year: 'numeric' });
}
