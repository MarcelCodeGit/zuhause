// Gemeinsame Helfer für „Wir“: Müllarten, Serien, Datum
import { isoOf, dateOf, addDaysISO } from '../kitchen/common.js';

export { isoOf, dateOf, addDaysISO };

export const WASTE = {
  rest: { label: 'Restmüll', short: 'Rest', emoji: '⚫', color: '#4B5563' },
  bio: { label: 'Biotonne', short: 'Bio', emoji: '🟤', color: '#92591F' },
  papier: { label: 'Papier', short: 'Papier', emoji: '🔵', color: '#2563EB' },
  gelb: { label: 'Gelber Sack', short: 'Gelb', emoji: '🟡', color: '#D4A10A' },
  glas: { label: 'Glas', short: 'Glas', emoji: '🟢', color: '#16A34A' },
  gruen: { label: 'Grüngut', short: 'Grün', emoji: '🌿', color: '#65A30D' },
  sonder: { label: 'Problemstoffe', short: 'Problem', emoji: '☣️', color: '#DC2626' },
};
export const WASTE_ORDER = ['rest', 'bio', 'papier', 'gelb', 'glas', 'gruen', 'sonder'];

export const REPEAT = [
  { id: 'none', label: 'Einmalig' },
  { id: 'w1', label: 'Jede Woche', weeks: 1 },
  { id: 'w2', label: 'Alle 2 Wochen', weeks: 2 },
  { id: 'w3', label: 'Alle 3 Wochen', weeks: 3 },
  { id: 'w4', label: 'Alle 4 Wochen', weeks: 4 },
  { id: 'm1', label: 'Jeden Monat', months: 1 },
  { id: 'y1', label: 'Jedes Jahr', months: 12 },
];

export function addMonthsISO(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1 + n, 1, 12);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d, last));
  return isoOf(target);
}

// Termine einer Serie: Start, Wiederholung, bis (inkl.), höchstens max Termine
export function seriesDates(start, repeatId, until, max = 120) {
  const rep = REPEAT.find((r) => r.id === repeatId) || REPEAT[0];
  if (rep.id === 'none') return [start];
  const out = [];
  let i = 0;
  let cur = start;
  while (cur <= until && out.length < max) {
    out.push(cur);
    i++;
    cur = rep.weeks ? addDaysISO(start, rep.weeks * 7 * i) : addMonthsISO(start, rep.months * i);
  }
  return out;
}

export function uuid() {
  return crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function monthLabel(y, m) {
  return new Date(y, m, 1, 12).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
}

export const euro = (x, digits = 0) => `${Number(x || 0).toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits })} €`;
