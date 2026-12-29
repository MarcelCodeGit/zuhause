// Foto vom Abfuhrkalender → Termine. Texterkennung (Tesseract) läuft komplett im Browser,
// das Bild verlässt das Gerät nicht. Danach prüft ihr die Liste, bevor etwas gespeichert wird.
import { isoOf } from './common.js';

const MONTHS = {
  januar: 1, jan: 1, jänner: 1, februar: 2, feb: 2, märz: 3, maerz: 3, mär: 3, mar: 3, april: 4, apr: 4, mai: 5,
  juni: 6, jun: 6, juli: 7, jul: 7, august: 8, aug: 8, september: 9, sept: 9, sep: 9, oktober: 10, okt: 10,
  november: 11, nov: 11, dezember: 12, dez: 12,
};
const MONTH_RE = 'januar|jänner|februar|märz|maerz|april|mai|juni|juli|august|september|oktober|november|dezember|jan|feb|mär|mar|apr|jun|jul|aug|sept|sep|okt|nov|dez';

const KEYWORDS = [
  ['gelb', /gelb|wertstoff|leichtverpack|\blvp\b|verpackung/i],
  ['papier', /papier|altpapier|blaue?\s*tonne|pappe|karton|\bpap\b/i],
  ['bio', /\bbio|biotonne|biom[üu]ll|braune?\s*tonne|kompost/i],
  ['gruen', /gr[üu]n(gut|schnitt|abfall)|garten|baum|strauch|laub/i],
  ['glas', /\bglas|altglas/i],
  ['sonder', /schadstoff|problem(stoff|m[üu]ll)|sonderm[üu]ll|giftm[üu]ll|umweltmobil/i],
  ['rest', /rest(m[üu]ll|abfall|tonne)?\b|hausm[üu]ll|graue?\s*tonne|schwarze?\s*tonne/i],
];

// Kalender mit Buchstaben-Kürzeln (z. B. Alb-Donau-Kreis: R, B, G, P)
const LETTER_DEFAULTS = { R: 'rest', B: 'bio', G: 'gelb', P: 'papier', W: 'gelb', A: 'papier', S: 'sonder', Z: 'gruen' };
const WD = { mo: 1, di: 2, mi: 3, do: 4, fr: 5, sa: 6, so: 0 };

function legendLetters(text) {
  const map = { ...LETTER_DEFAULTS };
  for (const m of String(text).matchAll(/(?:^|\s)([A-Z])\s+([A-Za-zÄÖÜäöüß][^\n]{2,40})/g)) {
    const w = detectWaste(m[2]);
    if (w && !/\d/.test(m[2].slice(0, 6))) map[m[1]] = w;
  }
  return map;
}

// Raster-Kalender (Monate als Spalten, Zeilen „4. Mo R“): Texterkennung liest oft zeilenweise
// über alle Monate. Der Wochentag verrät den Monat: „4. Mo“ passt 2027 nur zu bestimmten Monaten.
export function parseGridPlan(text, { today = isoOf(new Date()) } = {}) {
  const raw = String(text || '');
  const lower = raw.toLowerCase();
  const years = [...raw.matchAll(/\b(20[2-4]\d)\b/g)].map((m) => Number(m[1]));
  const year = years[0] || Number(today.slice(0, 4));
  const monthsOnPage = [...new Set([...lower.matchAll(new RegExp(`\\b(${MONTH_RE})\\b`, 'g'))].map((m) => MONTHS[m[1]]))].sort((a, b) => a - b);
  const pool = monthsOnPage.length >= 2 ? monthsOnPage : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const letters = legendLetters(raw);
  const out = new Map();
  const entryRe = /(\d{1,2})\s?\.\s?(mo|di|mi|do|fr|sa|so)\b\.?\s*([A-Z](?![a-zäöü]))?/gi;
  for (const line of raw.split(/\r?\n/)) {
    const entries = [...line.matchAll(entryRe)];
    if (!entries.length) continue;
    let prev = 0;
    for (const m of entries) {
      const day = Number(m[1]);
      const wd = WD[m[2].toLowerCase()];
      const cands = pool.filter((mon) => {
        const d = new Date(year, mon - 1, day, 12);
        return d.getMonth() === mon - 1 && d.getDay() === wd;
      });
      const mon = cands.find((c) => c > prev) ?? cands[0];
      if (!mon) continue;
      prev = mon;
      const letter = m[3] ? m[3].toUpperCase() : null;
      const waste = letter ? letters[letter] || null : null;
      if (!waste) continue; // Tage ohne Kürzel sind keine Abholung
      const iso = validDate(year, mon, day);
      if (iso) out.set(`${iso}|${waste}`, { day: iso, waste });
    }
  }
  return [...out.values()].sort((a, b) => a.day.localeCompare(b.day));
}

export function detectWaste(text) {
  for (const [id, re] of KEYWORDS) if (re.test(text)) return id;
  return null;
}

function validDate(y, m, d) {
  if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const dt = new Date(y, m - 1, d, 12);
  if (dt.getMonth() !== m - 1) return null;
  return isoOf(dt);
}

// Text (aus der Texterkennung) → [{ day, waste }]
export function parseWastePlan(text, opts = {}) {
  const list = parseListPlan(text, opts);
  const grid = parseGridPlan(text, opts);
  return grid.length > list.filter((x) => x.waste).length ? grid : list;
}

function parseListPlan(text, { today = isoOf(new Date()) } = {}) {
  const raw = String(text || '').replace(/[|¦]/g, ' ').replace(/[‐-–—]/g, '-');
  const years = [...raw.matchAll(/\b(20[2-4]\d)\b/g)].map((m) => Number(m[1]));
  const ty = Number(today.slice(0, 4));
  const baseYear = years.length ? years.sort((a, b) => years.filter((y) => y === b).length - years.filter((y) => y === a).length)[0] : ty;
  const out = new Map();
  let section = null;
  let monthCtx = null;
  let lastMonth = 0;
  let yearOffset = 0;

  const add = (iso, waste) => {
    if (!iso) return;
    const key = `${iso}|${waste || ''}`;
    if (!out.has(key)) out.set(key, { day: iso, waste });
  };

  for (const line0 of raw.split(/\r?\n/)) {
    const line = line0.trim();
    if (!line) continue;
    const lower = line.toLowerCase();
    const kw = detectWaste(line);

    // Monatsüberschrift wie „Januar 2027“
    const mh = lower.match(new RegExp(`^(${MONTH_RE})\\.?\\s*(20\\d{2})?\\s*$`));
    if (mh) {
      monthCtx = MONTHS[mh[1]];
      if (mh[2]) { yearOffset = Number(mh[2]) - baseYear; }
      else if (monthCtx < lastMonth) yearOffset++;
      lastMonth = monthCtx;
      continue;
    }

    const found = [];
    // 05.01.2027 / 5.1.27 / 05.01.
    for (const m of line.matchAll(/(?<![\d.])(\d{1,2})\s?\.\s?(\d{1,2})\s?\.(?:\s?(\d{4})(?![\d.])|(\d{2})(?![\d.]))?/g)) {
      const yy = m[3] || (m[4] ? `20${m[4]}` : null);
      let y = yy ? Number(yy) : baseYear;
      m[3] = yy;
      if (!m[3] && years.length < 2 && Number(m[2]) < 6 && baseYear === ty && today.slice(5, 7) >= '10') y = ty + 1;
      found.push(validDate(y, Number(m[2]), Number(m[1])));
    }
    // 5. Januar (2027)
    for (const m of lower.matchAll(new RegExp(`(\\d{1,2})\\.\\s*(${MONTH_RE})\\.?(?:\\s*(20\\d{2}))?`, 'g'))) {
      const y = m[3] ? Number(m[3]) : baseYear + yearOffset;
      found.push(validDate(y, MONTHS[m[2]], Number(m[1])));
    }
    // Raster unter einer Monatsüberschrift: „Di 06 Rest“
    if (!found.length && monthCtx) {
      for (const m of line.matchAll(/\b(mo|di|mi|do|fr|sa|so)\.?\s+(\d{1,2})\b/gi)) {
        found.push(validDate(baseYear + yearOffset, monthCtx, Number(m[2])));
      }
    }

    if (!found.filter(Boolean).length) {
      if (kw) section = kw; // Überschrift einer Müllart
      continue;
    }
    if (kw) section = kw;
    for (const iso of found) add(iso, kw || section);
  }
  return [...out.values()].filter((x) => x.day).sort((a, b) => a.day.localeCompare(b.day) || String(a.waste).localeCompare(String(b.waste)));
}

// ---------- Texterkennung ----------
let loading = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
      s.crossOrigin = 'anonymous';
      s.onload = () => (window.Tesseract ? resolve(window.Tesseract) : reject(new Error('Texterkennung nicht verfügbar')));
      s.onerror = () => { loading = null; reject(new Error('Die Texterkennung konnte nicht geladen werden. Bitte mit Internet erneut versuchen.')); };
      document.head.append(s);
    });
  }
  return loading;
}

// Bild verkleinern (schneller, genauer) und in Graustufen mit mehr Kontrast
async function prepareImage(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const g = c.getContext('2d');
  g.filter = 'grayscale(1) contrast(1.35)';
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

// Ein Leser für mehrere Bilder oder Ausschnitte. Danach reader.terminate()
export async function openReader(onProgress = () => {}) {
  const T = await loadTesseract();
  return T.createWorker('deu', 1, { logger: (m) => { if (m.status === 'recognizing text') onProgress(Math.round(m.progress * 100)); } });
}

export async function recognize(file, onProgress = () => {}, { table = false } = {}) {
  if (window.__ZUHAUSE_OCR_MOCK) return window.__ZUHAUSE_OCR_MOCK(file);
  const T = await loadTesseract();
  const img = await prepareImage(file).catch(() => file);
  const logger = (m) => { if (m.status === 'recognizing text') onProgress(Math.round(m.progress * 100)); };
  if (table) { // Nährwerttabelle: als ein Block lesen, damit Bezeichnung und Zahl in einer Zeile bleiben
    const worker = await T.createWorker('deu', 1, { logger });
    try {
      await worker.setParameters({ tessedit_pageseg_mode: '6' });
      return (await worker.recognize(img))?.data?.text || '';
    } finally { worker.terminate(); }
  }
  const res = await T.recognize(img, 'deu', { logger });
  return res?.data?.text || '';
}
