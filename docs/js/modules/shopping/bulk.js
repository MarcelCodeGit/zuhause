// Mehrere Artikel auf einmal: Zutatenliste aus einem Rezept einfügen oder per Sprache diktieren.
import { norm, parseEntry, resolveEntry, resolveItem } from './catalog.js';
import { addSpecs, isNote, joinNotes, splitCommas } from './mengen.js';

// Was die meisten ohnehin im Haus haben – beim Rezept-Import erst mal abgewählt
const STAPLES = new Set(['salz', 'pfeffer', 'wasser', 'leitungswasser', 'salz und pfeffer']);
const FILLERS = /\b(?:etwas|evtl\.?|eventuell|optional|nach belieben|nach geschmack|n\.\s?b\.|zum (?:bestreuen|garnieren|servieren|braten|anbraten)|frisch gemahlen(?:er|es)?)\b/gi;
const BULLET = /^\s*(?:[-–—•*·▪●◦✓✔☐]|\[\s?[xX✓]?\s?\]|\d+[.)](?=\s))\s*/;

// Eine Zeile aus einem Rezept → ein oder mehrere Einträge ("Salz und Pfeffer" → 2)
export function splitLine(line, { known = () => false } = {}) {
  let s = String(line || '').replace(BULLET, '').replace(FILLERS, ' ').replace(/\s+/g, ' ').replace(/^[\s.,;:]+/, '').trim();
  if (!s || /:$/.test(s) || /^(?:zutaten|zubereitung|für \d|für die|für den|für das)\b/i.test(s)) return [];
  // Klammern schützen: "1 Zitrone (Saft und Abrieb)" bleibt ein Eintrag mit Notiz, "Zwiebel(n)" ist keine Notiz
  const notes = [];
  s = s.replace(/([a-zäöüß])\((-?(?:nen|en|er|n|e|s))\)/gi, '$1/$2');
  s = s.replace(/\(([^)]*)\)/g, (_, inner) => { notes.push(inner.trim()); return ` §${notes.length - 1}§ `; });
  // Kommas: Liste ("Salz, Pfeffer") oder Notiz ("200 g Mehl, gesiebt")?
  // „Abrieb und Saft“ ist eine Notiz, „Salz und Pfeffer“ sind zwei Artikel
  s = s.replace(/(abrieb|saft|schale)\s+(?:und|&)\s+(?=(?:abrieb|saft|schale)(?![a-zäöüß]))/gi, '$1\u2064');
  const commaParts = splitCommas(s);
  const isList = commaParts.length > 1 && commaParts.every((p) => !isNote(p) && known(parseEntry(p.replace(/§\d+§/g, '')).name));
  const chunks = isList ? commaParts : [s];
  const out = [];
  for (const chunk of chunks) {
    for (const part of chunk.split(/\s+(?:und|&|sowie)\s+|\s*\+\s*/i)) {
      const extra = [];
      const text = part.replace(/§(\d+)§/g, (_, i) => { if (notes[i]) extra.push(notes[i]); return ''; }).replace(/\u2064/g, ' und ').replace(/\s+/g, ' ').trim();
      if (!text || text === ',') continue;
      out.push(extra.length ? `${text.replace(/,\s*$/, '')}, ${extra.join(', ')}` : text);
    }
  }
  return out;
}

// Ganzer eingefügter Text → Einträge
export function splitText(text, opts = {}) {
  const lines = String(text || '').replace(/\r/g, '').split(/\n|;/);
  if (lines.filter((l) => l.trim()).length > 1) return lines.flatMap((l) => splitLine(l, opts));
  // Eine Zeile (z. B. aus einem Chat): Kommas trennen, nur Mengen und Notizen bleiben beim Artikel davor
  // („800 g Kartoffeln, festkochend“: nach einer Menge gehört auch dazu, was kein Artikel ist)
  const { known = () => false } = opts;
  const nothing = (p) => { const { name, spec } = parseEntry(p.replace(/\([^)]*\)/g, ' ')); return !spec && !known(name) && resolveItem(name).category === 'sonstiges'; };
  return joinNotes(splitCommas(text), (p, last) => Boolean(parseEntry(last).spec) && nothing(p)).flatMap((p) => splitLine(p, opts));
}

// Gesprochenes ("Milch Eier und zwei Liter Wasser") → Einträge
const NUMBERS = { ein: 1, eine: 1, einen: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zwölf: 12 };
export function splitSpeech(text, { known = () => false } = {}) {
  const spoken = String(text || '')
    .replace(/(\d)\.(?=\d)/g, '$1,') // „1.5 Liter“
    .replace(/[.!?]/g, ', ')
    .replace(/\b(?:ich brauche|wir brauchen|bitte|noch|außerdem|dann|und dann)\b/gi, ',')
    .replace(/(^|\s)(ein|eine|einen|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|zwölf)(?=\s+(?!paar\b|halbe|bisschen|wenig)\S)/gi, (_, a, w) => a + NUMBERS[w.toLowerCase()]);
  // „1 Dose Mais 2 Becher Joghurt“ ohne Pause gesprochen: vor jeder neuen Menge beginnt ein Artikel
  const parts = joinNotes(splitCommas(spoken).flatMap((p) => p.split(/\s+(?:und|sowie)\s+/i)).flatMap((p) => p.split(/(?<=[a-zäöüß])(?<!(?:^|\s)eine?[nrs]?)\s+(?=(?:\d|[½¼¾]|(?:eine\s+)?halbe[rsn]?\s|anderthalb\s|ein paar\s))/i)).map((p) => p.trim()).filter(Boolean));
  const out = [];
  for (const part of parts) {
    // Ohne Kommas diktiert: "Milch Eier Brot" → drei Artikel, "Wiener Würstchen Senf" → zwei –
    // aber nur, wenn sich der ganze Teil restlos in bekannte Artikel zerlegen lässt
    const words = part.split(' ');
    const pieces = words.length > 1 && !/\d/.test(part) && !known(part) ? segment(words, known) : null;
    if (pieces && pieces.length > 1) out.push(...pieces);
    else out.push(part);
  }
  return out;
}

// Zerlegt Wörter in möglichst lange bekannte Artikel (bis 4 Wörter). null, wenn ein Rest übrig bleibt.
function segment(words, known) {
  const out = [];
  for (let i = 0; i < words.length;) {
    let j = Math.min(words.length, i + 4);
    while (j > i && !known(words.slice(i, j).join(' '))) j--;
    if (j === i) return null;
    out.push(words.slice(i, j).join(' '));
    i = j;
  }
  return out;
}

// Einträge → Vorschau mit Bild, Abteilung, Menge
export function previewEntries(entries, { overrides = new Map(), onList = new Set() } = {}) {
  const seen = new Map();
  const out = [];
  for (const raw of entries) {
    const { name, spec } = parseEntry(raw);
    const key = norm(name);
    if (!key || key.length < 2) continue;
    // Kommt derselbe Artikel noch einmal, zählen die Mengen zusammen: 1 Dose + 1 Dose = 2 Dosen
    if (seen.has(key)) { const first = seen.get(key); first.spec = addSpecs(first.spec, spec).slice(0, 60); first.category = resolveEntry(first, overrides).category; continue; }
    const item = resolveEntry({ name, spec }, overrides);
    const already = onList.has(key);
    out.push({
      key, name, spec, emoji: item.emoji, category: item.category, already,
      selected: !already && !STAPLES.has(key),
      staple: STAPLES.has(key),
    });
    seen.set(key, out[out.length - 1]);
  }
  return out;
}

// ---------- Spracheingabe ----------
export function speechSupported() {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

// Startet das Zuhören. Rückgabe: Funktion zum Abbrechen.
export function listen({ onResult, onEnd, onError }) {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new Rec();
  rec.lang = 'de-DE';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.continuous = false;
  let done = false;
  rec.onresult = (e) => {
    const text = [...e.results].map((r) => r[0]?.transcript || '').join(' ').trim();
    if (text) onResult(text);
  };
  rec.onerror = (e) => {
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    onError?.(e.error === 'not-allowed' || e.error === 'service-not-allowed'
      ? 'Mikrofon ist für diese App nicht erlaubt (Browser-Einstellungen).'
      : 'Spracheingabe hat nicht geklappt.');
  };
  rec.onend = () => { if (!done) { done = true; onEnd?.(); } };
  try { rec.start(); } catch { done = true; onError?.('Spracheingabe konnte nicht starten.'); onEnd?.(); }
  return () => { try { rec.abort(); } catch { /* schon beendet */ } };
}
