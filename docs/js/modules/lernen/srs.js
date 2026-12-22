// Wochenrhythmus und Wiederholung (Leitner-System) – reine Funktionen, getestet in dev-tests/js/lernen-test.mjs

export const BOX_DAYS = [1, 3, 7, 16, 35, 90]; // Box 1…6: so viele Tage bis zur nächsten Wiederholung

export function addDays(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Montag der Woche, in der iso liegt
export function mondayOf(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  const wd = (d.getUTCDay() + 6) % 7;
  return addDays(iso, -wd);
}

// Wievielte Lernwoche ist heute? (1 = Startwoche)
export function weekNumber(start, today) {
  if (!start) return 1;
  const a = Date.parse(`${mondayOf(start)}T12:00:00Z`);
  const b = Date.parse(`${mondayOf(today)}T12:00:00Z`);
  return Math.max(1, Math.floor((b - a) / (7 * 86400e3)) + 1);
}

// Welche Lektion ist „diese Woche“ dran? Die erste nicht erledigte, deren Woche erreicht ist
// – wer hinterher ist, holt nach; wer vorne liegt, wartet (oder zieht bewusst vor).
export function currentLesson(roadmap, ready, done, week) {
  const open = roadmap.filter((l) => ready.includes(l.id) && !done.has(l.id));
  const due = open.filter((l) => l.n <= week);
  return { lesson: due[0] || null, next: open.find((l) => l.n > week) || null, behind: Math.max(0, due.length - 1) };
}

// Karte bewerten: gewusst → eine Box höher, nicht gewusst → zurück in Box 1
export function reviewCard(state, knew, today) {
  const box = knew ? Math.min(BOX_DAYS.length, (state?.box || 0) + 1) : 1;
  return { box, due: addDays(today, BOX_DAYS[box - 1]) };
}

// Fällige Karten über alle erledigten Lektionen: [{ lesson, idx }]
export function dueCards(progressRows, today, limit = 20) {
  const out = [];
  for (const p of progressRows) {
    if (p.status !== 'done') continue;
    for (const [idx, st] of Object.entries(p.cards || {})) {
      if (st?.due && st.due <= today) out.push({ lesson: p.lesson, idx: Number(idx), due: st.due, box: st.box });
    }
  }
  return out.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.box - b.box)).slice(0, limit);
}

// Start-Karten nach Abschluss einer Lektion: alle in Box 1, fällig morgen
export function initialCards(count, today) {
  const cards = {};
  for (let i = 0; i < count; i++) cards[i] = { box: 0, due: addDays(today, 1) };
  return cards;
}

// Ergebnis der Übungen: Anteil richtig gelöster Aufgaben (beim ersten Versuch) in Prozent
export function scoreOf(answers, total) {
  if (!total) return null;
  const right = Object.values(answers || {}).filter((a) => a && a.ok === true).length;
  return Math.round((right / total) * 100);
}

// Lernserie: wie viele Wochen am Stück (bis zur aktuellen) wurde mindestens eine Lektion abgeschlossen?
export function streakWeeks(doneDates, today) {
  const weeks = new Set(doneDates.filter(Boolean).map((d) => mondayOf(d.slice(0, 10))));
  let n = 0;
  let w = mondayOf(today);
  if (!weeks.has(w)) w = addDays(w, -7); // laufende Woche darf noch offen sein
  while (weeks.has(w)) { n++; w = addDays(w, -7); }
  return n;
}
