// Kalorien aus Körperdaten, Schritten und Sport – reine Funktionen (Tests: dev-tests/js/energy-test.mjs).
// Alles „netto“, also ohne den Ruheumsatz, der schon im Grundbedarf steckt. Sonst zählt Bewegung doppelt.
//  · Ruheumsatz: Mifflin-St Jeor (1990)
//  · Gehen/Laufen: ACSM-Gleichungen, waagerechter Anteil 0,1 bzw. 0,2 ml O2/kg/m ≈ 0,5 bzw. 1,0 kcal je kg und km
//  · Sport: (MET − 1) × kg × Stunden, MET-Werte aus dem Compendium of Physical Activities 2024

export const SITTING = 1.2; // Alltag im Sitzen, ohne Schritte und Sport
export const WALK_NET = 0.5;
export const RUN_NET = 1.0;
export const DEFAULT_STEP_GOAL = 8000;

export const MET = { laufen: 7.5, fussball: 7.0, gym: 3.5, rad: 7.0, schwimmen: 5.8, wandern: 6.0, yoga: 2.3, tennis: 6.8, ski: 6.3, sonstiges: 4.0 };
// Schritte pro Minute während einer Einheit (nur geschätzt, wenn die Uhr nichts gemessen hat)
const STEPS_PER_MIN = { laufen: 160, wandern: 100, fussball: 90, tennis: 60 };

const n = (x) => Number(x) || 0;

export function ageOn(birth, day) {
  if (!birth) return null;
  const [y, m, d] = birth.split('-').map(Number);
  const [y2, m2, d2] = day.split('-').map(Number);
  return y2 - y - (m2 < m || (m2 === m && d2 < d) ? 1 : 0);
}

export function bodyComplete(b, day) {
  const age = ageOn(b?.birth, day);
  return Boolean(b && b.kg >= 30 && b.kg <= 250 && b.cm >= 120 && b.cm <= 230 && age >= 18 && age <= 100 && (b.sex === 'm' || b.sex === 'w'));
}

export function restingKcal(b, day) {
  return 10 * b.kg + 6.25 * b.cm - 5 * ageOn(b.birth, day) + (b.sex === 'm' ? 5 : -161);
}
export const baseKcal = (b, day) => Math.round(restingKcal(b, day) * SITTING);

export const strideM = (b) => (b.cm / 100) * (b.sex === 'w' ? 0.413 : 0.415);
export const stepsToKm = (steps, b) => (n(steps) * strideM(b)) / 1000;
export const walkKcal = (steps, b) => stepsToKm(steps, b) * b.kg * WALK_NET;

export function metOf(s) {
  if (s.type === 'rad' && n(s.minutes) && n(s.distance_km)) {
    const v = n(s.distance_km) / (n(s.minutes) / 60);
    return v < 16 ? 5.8 : v < 19 ? 6.8 : v < 22.5 ? 8 : 10;
  }
  return MET[s.type] ?? MET.sonstiges;
}

export function sessionKcal(s, b) {
  if (s.type === 'laufen' && n(s.distance_km)) return n(s.distance_km) * b.kg * RUN_NET;
  if (n(s.minutes)) return (metOf(s) - 1) * b.kg * (n(s.minutes) / 60);
  if (s.type === 'wandern' && n(s.distance_km)) return n(s.distance_km) * b.kg * WALK_NET;
  return 0;
}

// Schritte, die schon in einer Sporteinheit stecken
export function sessionSteps(s, b) {
  if (s.steps != null) return n(s.steps);
  if (n(s.minutes)) return n(s.minutes) * (STEPS_PER_MIN[s.type] || 0);
  if (n(s.distance_km) && s.type === 'laufen') return (n(s.distance_km) * 1000) / (strideM(b) * 1.35);
  if (n(s.distance_km) && s.type === 'wandern') return (n(s.distance_km) * 1000) / strideM(b);
  return 0;
}

export const stepsOf = (row) => (row ? (row.steps_manual ?? row.steps ?? 0) : 0);

export function activityOf({ body, steps = 0, sessions = [] }) {
  const inSport = Math.min(n(steps), Math.round(sessions.reduce((a, s) => a + sessionSteps(s, body), 0)));
  const walkSteps = n(steps) - inSport;
  const walk = Math.round(walkKcal(walkSteps, body));
  const sport = Math.round(sessions.reduce((a, s) => a + sessionKcal(s, body), 0));
  return { steps: n(steps), inSport, walkSteps, km: stepsToKm(steps, body), walk, sport, total: walk + sport };
}

// Tagesziel: Grundlage (berechnet oder eigenes Ziel) + angerechneter Anteil der Bewegung
export function dayTarget({ body, fixed, day, steps = 0, sessions = [] }) {
  if (!bodyComplete(body, day)) return { kcal: fixed, base: fixed, aim: 0, added: 0, auto: false, ready: false };
  const auto = body.mode !== 'fix';
  const rest = Math.round(restingKcal(body, day));
  const aim = auto ? n(body.aim) : 0;
  const base = auto ? Math.max(rest, baseKcal(body, day) + aim) : fixed; // nie unter dem Ruheumsatz
  const act = activityOf({ body, steps, sessions });
  const share = body.share ?? 1;
  const added = Math.round(act.total * share);
  return { kcal: base + added, base, aim, rest, added, share, act, auto, ready: true };
}
