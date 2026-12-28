// Eingabezeile auf „Heute“: ein Satz → Einkauf, Sport, Kosten, Termin, Frage oder Schritte.
// Feste Regeln, kein KI-Dienst: läuft offline und kostet nichts. Rein, ohne Oberfläche.
import { parseEntry } from '../shopping/catalog.js';
import { joinNotes } from '../shopping/mengen.js';

const SPORT = [
  ['laufen', /\b(laufen|gelaufen|joggen|gejoggt|lauf)\b/i], ['fussball', /\b(fu(ß|ss)ball|kicken|gekickt)(?!\w)/i],
  ['gym', /\b(gym|krafttraining|fitness|mcfit)\b/i], ['rad', /\b(radfahren|rad gefahren|fahrrad|radtour|rennrad|rad)\b/i],
  ['schwimmen', /\b(schwimmen|geschwommen)\b/i], ['wandern', /\b(wandern|gewandert|wanderung)\b/i], ['yoga', /\byoga\b/i],
  ['tennis', /\b(tennis|padel)\b/i], ['ski', /\b(ski|skifahren|snowboard)\b/i],
];
const WD = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];
const MON = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (today, off = 0) => { const [y, m, d] = today.split('-').map(Number); return new Date(y, m - 1, d + off, 12); };
const num = (t) => Number(String(t).replace(',', '.'));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Datum im Text finden: { day, rest, explicit }
export function findDay(text, today) {
  let day = null; let rest = text; let dom = null;
  const cut = (re) => { rest = rest.replace(re, ' '); };
  let m;
  if ((m = text.match(/\b(?:am\s+)?(\d{1,2})\.\s?(\d{1,2})\.?(\d{4}|\d{2})?(?!\d)/))) {
    let y = m[3] ? Number(m[3]) : at(today).getFullYear(); if (y < 100) y += 2000;
    let d = new Date(y, m[2] - 1, m[1], 12);
    if (!m[3] && iso(d) < today) d = new Date(y + 1, m[2] - 1, m[1], 12);
    if (d.getMonth() === m[2] - 1) { day = iso(d); cut(m[0]); }
  } else if ((m = text.match(new RegExp(`\\b(?:am\\s+)?(\\d{1,2})\\.\\s*(${MON.join('|')})(?:\\s+(\\d{4}))?`, 'i')))) {
    const mo = MON.indexOf(m[2].toLowerCase());
    let d = new Date(m[3] || at(today).getFullYear(), mo, m[1], 12);
    if (!m[3] && iso(d) < today) d = new Date(d.getFullYear() + 1, mo, m[1], 12);
    day = iso(d); cut(m[0]);
  } else if ((m = text.match(/\b(übermorgen|morgen|heute|gestern)\b(?:\s+(?:abend|früh|mittag))?/i))) {
    day = iso(at(today, { heute: 0, morgen: 1, 'übermorgen': 2, gestern: -1 }[m[1].toLowerCase()])); cut(m[0]);
  } else if ((m = text.match(new RegExp(`\\b(?:am\\s+|nächsten\\s+|diesen\\s+)?(${WD.join('|')})(?:abend|mittag)?\\b`, 'i')))) {
    const diff = (WD.indexOf(m[1].toLowerCase()) - at(today).getDay() + 7) % 7;
    day = iso(at(today, diff)); cut(m[0]);
  } else if ((m = text.match(/\bam\s+(\d{1,2})\.(?!\s?\d)/))) {
    const n = Number(m[1]);
    if (n >= 1 && n <= 28) { const d = at(today); if (d.getDate() > n) d.setMonth(d.getMonth() + 1, n); else d.setDate(n); day = iso(d); dom = n; cut(m[0]); }
  }
  return { day, rest: rest.replace(/\s+/g, ' ').trim(), dom };
}

function one(seg, today) {
  const raw = seg.trim();
  let m;
  if ((m = raw.match(/^([\d.]{3,7})\s*schritte\b/i))) {
    const steps = Number(m[1].replace(/\./g, ''));
    if (steps > 0 && steps <= 200000) return { type: 'steps', steps, title: `${steps.toLocaleString('de-DE')} Schritte` };
  }
  if ((m = raw.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:€|euro\b|eur\b)/i))) {
    const { day, rest, dom } = findDay(raw.replace(m[0], ' '), today);
    const iv = [[/\bviertelj(ä|ae)hrlich\b/i, 3], [/\bhalbj(ä|ae)hrlich\b/i, 6], [/\b(j(ä|ae)hrlich|im jahr|pro jahr)\b/i, 12], [/\b(monatlich|im monat|pro monat|jeden monat)\b/i, 1], [/\beinmalig\b/i, 0]].find(([re]) => re.test(rest));
    const name = cap((iv ? rest.replace(iv[0], ' ') : rest).replace(/\b(für|kostet|ab)\b/gi, ' ').replace(/\s+/g, ' ').trim()) || 'Ausgabe';
    return { type: 'cost', title: name.slice(0, 80), amount: num(m[1]), every: iv ? iv[1] : dom ? 1 : 0, day: day || today };
  }
  const sp = SPORT.find(([, re]) => re.test(raw));
  if (sp) {
    const min = raw.match(/(\d+)\s*(?:min|minuten)\b\.?/i); const std = raw.match(/(\d+(?:[.,]\d+)?)\s*(?:h|std|stunden?)\b\.?/i); const km = raw.match(/(\d+(?:[.,]\d+)?)\s*km\b/i);
    const { day, rest } = findDay(raw, today);
    const clock = /\b\d{1,2}(:\d{2})?\s*uhr\b/i.test(raw);
    const words = rest.replace(/[\d.,:]+\s*(min(uten)?|h|std|stunden?|km|uhr)?\b\.?/gi, ' ').trim().split(/\s+/).filter(Boolean);
    const future = day && day > today;
    if (!clock && !future && (min || std || km || words.length <= 2)) {
      return { type: 'sport', sport: sp[0], minutes: min ? Number(min[1]) : std ? Math.round(num(std[1]) * 60) : null, km: km ? num(km[1]) : null, day: day || today, together: /\b(zusammen|gemeinsam|zu zweit)\b/i.test(raw), title: cap(sp[0]) };
    }
  }
  const { day, rest } = findDay(raw, today);
  const tm = rest.match(/\b(?:um\s+)?(\d{1,2})(?::(\d{2}))?\s*uhr\b(?:\s*(\d{2}))?/i) || rest.match(/\b(?:um\s+)(\d{1,2}):(\d{2})\b/i);
  if (day || tm) {
    const title = cap((tm ? rest.replace(tm[0], ' ') : rest).replace(/\?+$/, '').replace(/\s+/g, ' ').trim());
    if (title && !(tm && Number(tm[1]) > 23)) return { type: /\?\s*$/.test(raw) ? 'ask' : 'event', title: title.slice(0, 120), day: day || today, time: tm ? `${pad(tm[1])}:${tm[2] || tm[3] || '00'}` : null };
  }
  const { name, spec } = parseEntry(raw);
  return name ? { type: 'shop', title: name, spec } : null;
}

export function parseQuick(text, today) {
  // „1.5 l“ ist eine Menge, kein 1. Mai. „400 g Mais, aus der Dose“ bleibt zusammen
  const lines = String(text || '').replace(/(\d)\.(\d+)(?=\s*(?:l|liter|kg|g|ml|cl)\b)/gi, '$1,$2').split(/\n|;|\s\+\s/);
  const segs = lines.flatMap((l) => joinNotes(l.split(/,(?!\d)/).map((p) => p.trim()).filter(Boolean))).flatMap((s) => {
    const r = one(s, today);
    return r?.type === 'shop' && /\s+und\s+/i.test(s) ? s.split(/\s+und\s+/i) : [s];
  });
  return segs.map((s) => s.trim()).filter(Boolean).map((s) => one(s, today)).filter(Boolean).slice(0, 40);
}

// Ein paar feste Fragen
export function parseQuestion(text, today) {
  const t = String(text || '').toLowerCase();
  if (/\b(was|wie viel|wieviel)\b.*\bkoste/.test(t)) {
    const mo = MON.findIndex((m) => t.includes(m));
    const [y, m] = today.split('-').map(Number);
    if (mo < 0 && !/nächste/.test(t)) return { q: 'cost', ym: `${y}-${pad(m)}` };
    const month = mo < 0 ? m : mo; // 0-basiert; „nächster Monat“ = m
    const year = y + (month < m - 1 || month > 11 ? 1 : 0);
    return { q: 'cost', ym: `${year}-${pad((month % 12) + 1)}` };
  }
  if (/\bwann\b/.test(t)) {
    const w = [['rest', /rest|müll/], ['bio', /bio/], ['papier', /papier/], ['gelb', /gelb/], ['glas', /glas/], ['gruen', /grün/]];
    const hit = w.slice(1).find(([, re]) => re.test(t)) || w.slice(0, 1).find(([, re]) => re.test(t));
    if (hit) return { q: 'waste', waste: hit[0] };
  }
  return null;
}
