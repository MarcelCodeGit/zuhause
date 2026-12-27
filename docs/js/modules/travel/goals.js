// Ziele der Bucket List und Flüge: erkennt in „Nordlichter in Island sehen“ den Ort und den passenden Flughafen.
// Rechnet nur, ohne Oberfläche: App (wir/bucket.js, world/index.js) und Preiswächter-Dienst (worker/src/run.mjs) nutzen dieselbe Datei.
import { AIRPORTS, AIRPORT_POS, REGIONS, nameKey } from './airports.js';

export const HOME = { lat: 48.2, lon: 10.1 }; // zwischen Ulm und Memmingen: ab wann lohnt sich ein Flug?
export const NEAR_KM = 300;
const rad = Math.PI / 180;
export function kmBetween(a, b) {
  const s = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(s)));
}
export const airportAt = (code) => { const p = AIRPORT_POS[code]; return p ? { code, lat: p[0], lon: p[1] } : null; };
export const nearestAirport = (p) => Object.keys(AIRPORT_POS).map((code) => { const a = airportAt(code); return { ...a, km: kmBetween(p, a) }; }).sort((a, b) => a.km - b.km)[0];

// Name → Flughafen: Städte und Inseln aus der Flughafenliste, dazu Länder und Regionen. Der erste Eintrag gewinnt
const NAMES = new Map();
const add = (name, code, land = false) => { const k = nameKey(name); if (k.length > 2 && !NAMES.has(k)) NAMES.set(k, { name, code, land }); };
for (const [code, label] of AIRPORTS) {
  const inner = label.match(/\(([^)]+)\)/)?.[1]; const base = label.replace(/\s*\(.*$/, '').replace(/\s+(Süd|Nord|Heathrow|Gatwick|Stansted|JFK|Newark|Haneda)$/, '');
  add(base, code); if (inner) add(inner, code);
  if (base.includes('/')) for (const part of base.split('/')) add(part.trim(), code);
}
for (const [name, code] of REGIONS) add(name, code, true);

// Wörter, die auch etwas anderes heißen: nur nach „in“, „nach“, „auf“ … ein Ort („in Bergen“, aber nicht „in den Bergen“)
const TRICKY = new Set(['bergen', 'bari', 'alta', 'nil', 'wales', 'cork', 'sal', 'split', 'faro', 'essen', 'side']);
const BEFORE = /^(in|nach|auf|ab|bei|durch|um)$/i;
export function findGoal(text) {
  const words = String(text || '').split(/[^\p{L}\p{N}’']+/u).filter(Boolean);
  for (let n = Math.min(4, words.length); n >= 1; n--) {
    for (let i = 0; i + n <= words.length; i++) {
      const part = words.slice(i, i + n); if (!/^\p{Lu}/u.test(part[0]) && words.length > n) continue; // Eigennamen sind groß
      const k = nameKey(part.join('')); const hit = NAMES.get(k) || (k.length > 5 && k.endsWith('s') ? NAMES.get(k.slice(0, -1)) : null); // „Norwegens Fjorde“
      if (!hit || (TRICKY.has(k) && words.length > 1 && !BEFORE.test(words[i - 1] || ''))) continue;
      return { name: hit.name, code: hit.code, land: hit.land };
    }
  }
  return null;
}

// Kein Ort im Ziel? Dann Vorschläge, wo man so etwas gut erleben kann
const THEMES = [
  [/nordlicht|polarlicht/i, ['TOS', 'RVN', 'KEF']], [/\bwale?n?\b|walbeobacht/i, ['PDL', 'KEF', 'TFS']], [/safari|löwen|elefant|giraff/i, ['NBO', 'CPT', 'WDH']],
  [/tauch|schnorchel|korallen/i, ['HRG', 'MLE', 'MLA']], [/\bsurf|wellenreit/i, ['FAO', 'FUE', 'BIQ']], [/vulkan/i, ['KEF', 'CTA', 'TFS']], [/wüste|kamel/i, ['RAK', 'AQJ', 'DXB']],
  [/kirschbl/i, ['HND', 'KIX']], [/karneval/i, ['GIG', 'VCE']], [/schildkröt/i, ['ZTH', 'MCT', 'SJO']], [/pinguin/i, ['CPT', 'USH']], [/regenwald|dschungel/i, ['SJO', 'DPS']],
  [/fjord/i, ['BGO', 'SVG']], [/trek|bergsteig/i, ['KTM', 'FNC']], [/insel|strand|meer|hängematte/i, ['PMI', 'HER', 'FNC']], [/roadtrip|wohnmobil|camper/i, ['LAX', 'KEF', 'AKL']],
];
export const themeOf = (text) => THEMES.find(([re]) => re.test(String(text || '')))?.[1] || [];

// Welche offenen Ziele stecken in den Funden von „Überall hin“? Je Ziel der günstigste Fund
export function goalHits(goals, found) {
  const list = (found || []).filter((d) => d && Number(d.price) > 0 && d.name); const out = [];
  for (const g of goals || []) {
    if (!g?.title || g.status === 'done') continue;
    const at = findGoal(g.title) || findGoal(g.description); const words = ` ${String(g.title).split(/[^\p{L}\p{N}]+/u).map(nameKey).join(' ')} `;
    const fits = (d) => (at && d.code === at.code) || (at?.land && d.country && nameKey(d.country) === nameKey(at.name)) || (nameKey(d.name).length > 4 && words.includes(` ${nameKey(d.name)} `));
    const hit = list.filter(fits).sort((a, b) => a.price - b.price)[0];
    if (hit) out.push({ id: g.id, title: g.title, name: hit.name, code: hit.code || null, price: Number(hit.price), start: hit.start || null, end: hit.end || null, link: hit.link || null });
  }
  return out;
}
// Melden: beim ersten Auftauchen oder wenn es mindestens 15 % günstiger ist als beim letzten Mal
export function newHits(hits, before) {
  const old = new Map((Array.isArray(before) ? before : []).map((h) => [h.id, h]));
  return hits.map((h) => { const o = old.get(h.id); const tell = !o || !(o.said > 0) || h.price <= o.said * 0.85; return { ...h, said: tell ? h.price : o.said, tell }; });
}
