// Gemeinsamer Zugang zu SerpApi (https://serpapi.com) und kleine Helfer für alle Preisquellen.
// Eine Quelle (siehe src/sources/) baut nur die Suchparameter und wertet die Antwort aus.

const ENDPOINT = 'https://serpapi.com/search.json';
export const MIN_RATING = { 7: 3.5, 8: 4.0, 9: 4.5 }; // App-Wert → Sterne (von 5)

export class ProviderError extends Error {
  constructor(message, { status = 0, fatal = false, quota = false, retry = false } = {}) {
    super(message);
    this.status = status;
    this.fatal = fatal;   // z. B. falscher API-Schlüssel → Lauf abbrechen
    this.quota = quota;   // Kontingent bei SerpApi aufgebraucht → Lauf abbrechen
    this.retry = retry;   // vorübergehend → bald nochmal versuchen
  }
}

export class BudgetError extends Error {
  constructor() {
    super('Gratis-Suchen für diesen Monat aufgebraucht – geht am 1. weiter.');
    this.budget = true;
  }
}

// Eine Anfrage an SerpApi. Rückgabe: { json, empty } – empty = keine Treffer (kein Fehler).
export async function callSerpApi(params, { apiKey, fetchImpl = fetch, timeoutMs = 60000 } = {}) {
  const query = Object.entries({ ...params, api_key: apiKey })
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => [k, String(v)]);
  const url = `${ENDPOINT}?${new URLSearchParams(query)}`;
  let res;
  try {
    res = await fetchImpl(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    throw new ProviderError(`SerpApi nicht erreichbar (${e.name === 'TimeoutError' ? 'Zeitüberschreitung' : e.message})`, { retry: true });
  }
  let json;
  try { json = await res.json(); } catch {
    throw new ProviderError(`SerpApi hat keine gültige Antwort geschickt (HTTP ${res.status})`, { status: res.status, retry: true });
  }
  if (json.error) {
    const msg = String(json.error);
    if (/hasn.?t returned any results|no results|returned no results/i.test(msg)) return { json, empty: true };
    if (res.status === 401 || /invalid api key/i.test(msg)) {
      throw new ProviderError('SerpApi-Schlüssel ist ungültig (GitHub-Secret SERPAPI_KEY prüfen).', { status: res.status, fatal: true });
    }
    if (res.status === 429 || /run out of searches|searches per (month|hour)|upgrade your plan/i.test(msg)) {
      throw new ProviderError('SerpApi-Kontingent ist aufgebraucht.', { status: res.status, quota: true });
    }
    throw new ProviderError(`Suche fehlgeschlagen: ${msg.slice(0, 160)}`, { status: res.status, retry: res.status >= 500 });
  }
  if (!res.ok) throw new ProviderError(`SerpApi-Fehler (HTTP ${res.status})`, { status: res.status, retry: res.status >= 500 });
  return { json, empty: false };
}

// ---------- Helfer ----------
export function nightsBetween(a, b) {
  if (!a || !b) return 1;
  return Math.max(1, Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000));
}
export function clock(text) {
  const m = String(text || '').match(/(\d{1,2}):(\d{2})/);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : '';
}
export function duration(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h} Std.${m ? ` ${m} Min.` : ''}` : `${m} Min.`;
}
export function round2(n) { return Math.round(n * 100) / 100; }
export function httpsOrNull(u) { return typeof u === 'string' && /^https:\/\//.test(u) ? u : null; }
export function money(n, currency = 'EUR') {
  const digits = n >= 100 || Number.isInteger(n) ? 0 : 2;
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}
export function childAges(count) {
  return count ? Array.from({ length: count }, () => 8).join(',') : undefined;
}
export function firstCode(codes) {
  return String(codes || '').toUpperCase().split(/[\s,;/]+/).find((c) => /^[A-Z]{3}$/.test(c)) || '';
}
export function stopsLabel(stops) {
  return stops === 0 ? 'direkt' : `${stops} ${stops === 1 ? 'Stopp' : 'Stopps'}`;
}
// App-Einstellung "Umstiege" → höchstens so viele Stopps pro Strecke (null = egal)
export function maxStops(params) {
  return { 1: 0, 2: 1 }[params?.stops] ?? null;
}
export const VILLA_RE = /villa|finca|chalet/i;

// Uhrzeit "2027-07-01 06:10" / "2027-07-01T06:10:00" → Minuten seit Mitternacht (oder null)
export function minutesOf(text) {
  const m = String(text || '').match(/(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
// Zeitfenster aus der App: von/bis in vollen Stunden (0 … 24). Ohne Einschränkung → null
export function hourWindow(from, to) {
  const a = Number.isInteger(from) ? from : 0;
  const b = Number.isInteger(to) ? to : 24;
  return a <= 0 && b >= 24 ? null : [Math.max(0, a), Math.min(24, b)];
}
// Liegt die Abflugzeit im Fenster? (unbekannte Zeit → ja)
export function inWindow(time, win) {
  if (!win) return true;
  const min = minutesOf(time);
  return min == null || (min >= win[0] * 60 && min <= win[1] * 60);
}
// Für Google: "4,18" = Abflug zwischen 4:00 und 18:59 Uhr
export function googleHours(win) {
  return win ? `${win[0]},${Math.max(win[0], win[1] - 1)}` : undefined;
}
// "2027-05-12" + "2027-05-19" → "12.–19.05." bzw. "28.05.–04.06."
export function dayRange(a, b) {
  const d = (x) => String(x || '').match(/^\d{4}-(\d{2})-(\d{2})/);
  const s = d(a);
  const e = d(b);
  if (!s) return '';
  if (!e) return `${s[2]}.${s[1]}.`;
  return s[1] === e[1] ? `${s[2]}.–${e[2]}.${e[1]}.` : `${s[2]}.${s[1]}.–${e[2]}.${e[1]}.`;
}
