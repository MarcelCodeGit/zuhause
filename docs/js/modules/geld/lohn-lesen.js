// Lohnsteuerbescheinigung oder Lohnabrechnung lesen: PDF (Text direkt) oder Foto (Texterkennung), alles auf dem Gerät.
// leseLohn(words) ist rein und bekommt Wörter mit Position: { t, x0, x1, y0, y1, p }. Test: dev-tests/js/lohn-test.mjs
// Erkannt werden: der amtliche Ausdruck der Lohnsteuerbescheinigung (Zeilen 1 bis 34) und Abrechnungen mit Jahreswerten
// (DATEV „Verdienstbescheinigung“, SAP/öffentlicher Dienst „Aufgelaufene Jahreswerte“, Spalten „Monat | Jahr“).

const MONATE = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };

// „45.210,12“, „45210,12“, „1.234,56-“ → Zahl. Auch „45.210.12“ und „45 210,12“, so liest die Texterkennung manchmal
export function betrag(t) {
  const s = String(t).replace(/[€|]/g, '').trim();
  const m = s.match(/^(-?)(\d{1,3}(?:[.\s]\d{3})+|\d{1,7})[.,](\d{2})(-?)$/);
  if (!m) return null;
  const v = Number(`${m[2].replace(/\D/g, '')}.${m[3]}`);
  return m[1] || m[4] ? -v : v;
}

// ---------- Wörter → Reihen mit Zellen (Text) und Beträgen ----------
export function reihen(words, { trennCent = false } = {}) {
  const ws = words.map((w) => { const t = String(w.t).trim(); return { ...w, t: /^[Oo0-9.,]*[Oo][Oo0-9.,]*$/.test(t) && t.length > 1 ? t.replace(/o/gi, '0') : t }; }).filter((w) => w.t && w.x1 > w.x0)
    .map((w) => ({ ...w, p: w.p || 0, m: (w.y0 + w.y1) / 2, h: Math.max(1, w.y1 - w.y0) }))
    .sort((a, b) => a.p - b.p || a.m - b.m);
  const H = med(ws.map((w) => w.h)) || 10;
  const rows = [];
  for (const w of ws) {
    const r = rows[rows.length - 1];
    if (r && r.p === w.p && Math.abs(w.m - r.m) < H * 0.5) { r.w.push(w); r.m = r.w.reduce((s, x) => s + x.m, 0) / r.w.length; } else rows.push({ p: w.p, m: w.m, w: [w] });
  }
  return rows.map((r) => {
    r.w.sort((a, b) => a.x0 - b.x0);
    const cells = [];
    for (let i = 0; i < r.w.length; i++) {
      const w = r.w[i];
      let v = betrag(w.t);
      let end = w;
      // Tausender durch Leerzeichen getrennt („45 210,12“)
      if (v == null && /^\d{1,3}$/.test(w.t) && r.w[i + 1] && /^\d{3}[.,]\d{2}$/.test(r.w[i + 1].t) && r.w[i + 1].x0 - w.x1 < H * 0.7) { v = betrag(`${w.t}.${r.w[i + 1].t}`); end = r.w[++i]; }
      // Amtlicher Ausdruck: Euro und Cent in zwei Spalten („45.210 | 12“)
      if (v == null && trennCent && /^\d{1,3}(\.\d{3})*$|^\d{1,6}$/.test(w.t)) {
        let k = i + 1;
        while (r.w[k] && /^[|,.I]$/.test(r.w[k].t)) k++;
        const c = r.w[k];
        // „144“ statt „44“: ein Rest der Trennlinie wird gern als 1 gelesen
        if (c && /^[|\][Il]?1?\d{2}[|\][Il]?$/.test(c.t) && c.x0 - w.x1 < H * 7) { v = Number(`${w.t.replace(/\D/g, '')}.${c.t.replace(/\D/g, '').slice(-2)}`); end = c; i = k; }
      }
      if (v != null) { cells.push({ v, x0: w.x0, x1: end.x1, h: w.h, m: w.m }); continue; }
      const last = cells[cells.length - 1];
      if (last && last.t != null && w.x0 - last.x1 < H * 1.15) { last.t += ` ${w.t}`; last.x1 = w.x1; } else cells.push({ t: w.t, x0: w.x0, x1: w.x1, h: w.h, m: w.m });
    }
    return { p: r.p, m: r.m, cells, text: cells.map((c) => c.t ?? c.v.toFixed(2).replace('.', ',')).join('  '), H };
  });
}

// ---------- Amtlicher Ausdruck der Lohnsteuerbescheinigung ----------
const ZEILEN = [
  ['brutto', 3, ''], ['lst', 4, ''], ['soli', 5, ''], ['kist', 6, ''],
  ['ersatz', 15, ''], ['fahrt17', 17, ''], ['fahrt18', 18, ''],
  ['rvAG', 22, 'a'], ['rvAG', 22, 'b'], ['rvAG', 22, ''], ['rvAN', 23, 'a'], ['rvAN', 23, 'b'], ['rvAN', 23, ''], // b) Versorgungswerk, z. B. Ärzte und Apotheker
  ['kv', 25, ''], ['pv', 26, ''], ['av', 27, ''],
];

function abstand(a, b) { // Levenshtein
  let z = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(n[j - 1] + 1, z[j] + 1, z[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); z = n; }
  return z[b.length];
}
// Auf Fotos wird aus „Bruttoarbeitslohn“ schon mal „Bruttcarbsisiohr“: der ähnlichste Wortlaut gewinnt. [Zeile, Unterpunkt, Text ohne Leerzeichen]
const WORTLAUT = [
  [3, '', 'bruttoarbeitslohneinschlsachbezüge'], [4, '', 'einbehaltenelohnsteuervon3'], [5, '', 'einbehaltenersolidaritätszuschlagvon3'], [6, '', 'einbehaltenekirchensteuerdesarbeitnehmersvon3'],
  [7, '', 'einbehaltenekirchensteuerdesehegattenlebenspartners'], [8, '', 'in3enthalteneversorgungsbezüge'], [9, '', 'versorgungsbezügefürmehrerekalenderjahre'], [10, '', 'arbeitslohnfürmehrerekalenderjahreentschädigungen'],
  [15, '', 'leistungendiedemprogressionsvorbehaltunterliegen'], [17, '', 'steuerfreiearbeitgeberleistungendieaufdie'], [18, '', 'pauschalmit15besteuertearbeitgeberleistungenfür'], [20, '', 'steuerfreieverpflegungszuschüssebeiauswärtstätigkeit'],
  [21, '', 'steuerfreiearbeitgeberleistungenbeidoppelter'], [25, '', 'arbeitnehmerbeiträgezurgesetzlichenkrankenversicherung'], [26, '', 'arbeitnehmerbeiträgezursozialenpflegeversicherung'], [27, '', 'arbeitnehmerbeiträgezurarbeitslosenversicherung'],
  [29, '', 'bemessungsgrundlagefürdenversorgungsfreibetrag'], [30, '', 'maßgebendeskalenderjahrdesversorgungsbeginns'],
  ['rv', 'a', 'zurgesetzlichenrentenversicherung'], ['vw', 'b', 'anberufsständischeversorgungs'], [24, 'a', 'zurgesetzlichenkrankenversicherung'], [24, 'b', 'zurprivatenkrankenversicherung'], [24, 'c', 'zurgesetzlichenpflegeversicherung'],
];
function aehnlich(teil) {
  const t = teil.toLowerCase().replace(/^\W*(?:\d{1,3}|[a-z0-9])\s?[.,)]\s*/, '').replace(/[^\p{L}\d]/gu, '');
  if (t.length < 12) return null;
  let best = null;
  for (const [nr, sub, w] of WORTLAUT) {
    const L = Math.min(t.length, w.length);
    if (L < w.length * 0.6) continue;
    const g = 1 - abstand(t.slice(0, L), w.slice(0, L)) / L;
    if (g > (best?.g ?? 0.66)) best = { nr, sub, g };
  }
  return best;
}

// Woran man eine Zeile erkennt, wenn die Nummer davor unleserlich ist (Reihenfolge zählt)
const ZEILE = [
  [11, /einbehaltene\s+lohnsteuer\s+von\s+9/i], [12, /solidarit\S*\s+von\s+9/i], [13, /arbeitn\S*\s+von\s+9/i], [14, /(?:ehegatten|lebenspartners)\S*\s+von\s+9/i],
  [3, /bruttoarbeitslohn/i], [4, /einbehaltene\s+lohnsteuer/i], [5, /einbehaltener?\s+solidarit/i], [6, /kirchensteuer\s+des\s+arbeitn/i], [7, /kirchensteuer\s+des\s+eheg/i],
  [8, /enthaltene\s+versorgungsbez/i], [9, /versorgungsbez\S*\s+f\S+r\s+mehrere/i], [10, /arbeitslohn\s+f\S+r\s+mehrere/i], [15, /progressionsvorbehalt|kurzarbeitergeld,/i],
  [17, /steuerfreie\s+arbeitgeberleistungen,?\s+die/i], [18, /^\W*(?:\d+\.\s*)?pauschal/i], [20, /verpflegungszusch/i], [21, /arbeitgeberleistungen\s+bei\s+dopp/i],
  [22, /arbeitgeberanteil\S*\s.*rentenvers/i], [23, /arbeitnehmeranteil\S*\s.*rentenvers/i],
  [25, /arbeitnehmerbeitr\S*\s+zur\s+gesetzl\S*\s+kranken/i], [26, /arbeitnehmerbeitr\S*\s+zur\s+(?:sozialen|gesetzl\S*)\s+pflege/i], [27, /arbeitnehmerbeitr\S*\s+zur\s+arbeitslos/i],
  [28, /beitr\S*\s+zur\s+privaten\s+kranken/i], [29, /bemessungsgrundlage/i], [30, /ma\S+gebendes\s+kalenderjahr/i], [34, /freibetrag\s+dba/i],
];

// Beschriftungen mit ihrer Lage, dann bekommt jede den Betrag, der ihr am nächsten steht. Reihenfolge allein reicht nicht:
// Im amtlichen Muster stehen Beträge mal höher, mal tiefer als der Text, und „a)“ steht über „23. Arbeitnehmer-“.
function bloecke(rows) {
  const H = rows[0]?.H || 10;
  // Links der Beschriftungen stehen Anschrift und Steuermerkmale
  const kanten = rows.flatMap((r) => r.cells).filter((c) => c.t && (ZEILE.some(([, re]) => re.test(c.t)) || aehnlich(c.t)?.sub === '')).map((c) => c.x0);
  const links = kanten.length ? med(kanten) - H * 4.5 : 0;
  const out = [];
  const zahlen = [];
  let nr = 0;
  let nummer = null; // „3.“ in eigener Spalte vor dem Text
  for (const r of rows) {
    for (const c of r.cells) {
      if (c.x0 < links) continue;
      if (c.t == null) { zahlen.push({ v: c.v, m: c.m, p: r.p, x: c.x0 }); continue; }
      let x = c.x0;
      for (const teil of c.t.split(/\s(?=[abc]\)\s?)/)) {
        const breite = (c.x1 - c.x0) * (teil.length / Math.max(1, c.t.length));
        const neu = (n, sub, text) => { const b = { nr: n, sub, text, x, m0: c.m, m1: c.m, p: r.p, v: null }; out.push(b); return b; };
        const s = teil.match(/^\W*([abc])\)\s*(.*)$/s);
        const aehn = ZEILE.some(([, re]) => re.test(teil)) ? null : aehnlich(teil);
        const m = teil.match(/^[^\p{L}\d]*(\d{1,2})\s?[.,]\s*(?=\D|$)(.*)$/su);
        const wort = ZEILE.find(([, re]) => re.test(teil))?.[0];
        const gilt = m && +m[1] >= 1 && +m[1] <= 34 && +m[1] >= nr ? +m[1] : 0;
        if (aehn?.sub) neu(aehn.nr, aehn.sub, teil);
        else if (s) neu(0, s[1], s[2]);
        else if (wort || (aehn && (aehn.g > 0.75 || !gilt))) { neu(wort || aehn.nr, '', teil); nr = Math.max(nr, wort || aehn.nr); nummer = null; }
        else if (gilt && !m[2].trim()) nummer = { n: gilt, m: c.m, p: r.p, x: c.x0 };
        else if (gilt) { neu(gilt, '', m[2]); nr = gilt; }
        else if (nummer && nummer.p === r.p && Math.abs(nummer.m - c.m) < H * 0.6 && nummer.n >= nr) { neu(nummer.n, '', teil); nr = nummer.n; nummer = null; }
        else { // Fortsetzung: gehört zur letzten Beschriftung in derselben Spalte
          const b = [...out].reverse().find((o) => o.p === r.p && Math.abs(o.x - x) < H * 3.5 && c.m - o.m1 < H * 2);
          if (b) { b.text += ` ${teil}`; b.m1 = Math.max(b.m1, c.m); }
        }
        x += breite;
      }
    }
    if (nummer && nummer.p === r.p && nummer.n >= nr && Math.abs(nummer.m - r.m) < H) { out.push({ nr: nummer.n, sub: '', text: '', x: nummer.x, m0: nummer.m, m1: nummer.m, p: r.p, v: null }); nr = nummer.n; }
    nummer = null;
  }
  // Unterpunkte nach ihrem Wortlaut: erst Arbeitgeber (22), dann Arbeitnehmer (23)
  const zaehler = {};
  for (const b of out) {
    if (!b.sub) continue;
    const art = b.nr === 'rv' || b.nr === 'vw' ? b.nr : /rentenvers/i.test(b.text) ? 'rv' : /berufsst|versorgungs/i.test(b.text) ? 'vw' : null;
    if (art) { zaehler[art] = (zaehler[art] || 0) + 1; b.nr = zaehler[art] === 1 ? 22 : 23; } else if (b.nr !== 24) b.nr = /doppelbest|auslandst/i.test(b.text) ? 16 : 24;
  }
  const felder = out.filter((b) => b.sub || !([16, 22, 23, 24].includes(b.nr) && !/rentenvers/i.test(b.text)));
  const weit = (b, z) => (b.p !== z.p || z.x < b.x ? Infinity : z.m < b.m0 ? b.m0 - z.m : z.m > b.m1 ? z.m - b.m1 : 0);
  const naechst = (liste, d) => liste.reduce((best, o) => (d(o) < (best ? d(best) : H * 2.4) ? o : best), null);
  for (const b of felder) { const z = naechst(zahlen, (o) => weit(b, o)); if (z && naechst(felder, (o) => weit(o, z)) === b) b.v = z.v; }
  return felder;
}

function leseLstb(rows, text) {
  const bl = bloecke(rows);
  const werte = {};
  for (const [feld, nr, sub] of ZEILEN) {
    const hit = bl.find((b) => b.v != null && b.nr === nr && b.sub === sub);
    if (hit && hit.v >= 0) werte[feld] = Math.round(((werte[feld] || 0) + hit.v) * 100) / 100;
  }
  // Arbeitgeber und Arbeitnehmer zahlen gleich viel in die Rente
  if (werte.rvAN == null && werte.rvAG != null) werte.rvAN = werte.rvAG; else if (werte.rvAG == null && werte.rvAN != null) werte.rvAG = werte.rvAN;
  const y = text.replace(/\s/g, '').match(/lohnsteuerbescheinigung(?:f\S{1,2}r)?(?:das)?(?:kalenderjahr)?(20\d\d)/i) || text.match(/(?:kalender)?jahr\s+(20\d\d)/i);
  const z = text.match(/(\d{2})\.\s?(\d{2})\.\s?(20\d\d)?\s*(?:-|–|—|bis)\s*(\d{2})\.\s?(\d{2})\.\s?(20\d\d)?/);
  const mon = (x) => Math.min(12, Math.max(1, Number(x) || 1));
  return { art: 'lstb', jahr: y ? +y[1] : z?.[6] ? +z[6] : z?.[3] ? +z[3] : null, von: z ? mon(z[2]) : 1, bis: z ? mon(z[5]) : 12, werte };
}

// ---------- Lohnabrechnung ----------
const KEIN = /klasse|merkmal|bescheinigung|frei|pausch|nummer|id-?nr|tage|arbeitgeber|ag-|gesamtkosten|kinder/i;
const LABEL = {
  brutto: /^(?:-?\s*davon\s+)?(?:lfd\.?\s*)?(?:steuer|st\.)-?\s?brutto|^(?:gesamter?\s+)?steuerpfl(?:ichtiger?|\.)\s*(?:bezug|brutto|arbeitslohn)/i,
  gesamt: /^gesamt-?\s?brutto/i,
  lst: /^(?:-?\s*davon\s+)?(?:lohnsteuer|lohnst\.|lst\b)/i,
  soli: /^(?:-?\s*davon\s+)?(?:solid|solz|soli\b|sol\.?-?z)/i,
  kist: /^(?:-?\s*davon\s+)?(?:kirchenst|kist\b|ki\.?-?steuer)/i,
  kv: /^(?:-?\s*davon\s+)?(?:kv-?\s?beitrag|krankenversicherung|kv\s*\(an\))/i,
  rv: /^(?:-?\s*davon\s+)?(?:rv-?\s?beitrag|rentenversicherung|rv\s*\(an\))/i,
  av: /^(?:-?\s*davon\s+)?(?:av-?\s?beitrag|arbeitslosenvers|av\s*\(an\))/i,
  pv: /^(?:-?\s*davon\s+)?(?:pv-?\s?beitrag|pflegeversicherung|pv\s*\(an\))/i,
};
const WORT = { lst: 'lohnsteuer', kist: 'kirchensteuer', soli: 'solidaritätszuschlag', brutto: 'steuer-brutto', gesamt: 'gesamt-brutto' };
const passtZu = (t, f) => LABEL[f].test(t) || (WORT[f] && Math.abs(t.length - WORT[f].length) <= 2 && abstand(t.toLowerCase(), WORT[f]) <= 2);
const istLabel = (t) => /[a-zäöü]{3}/i.test(t || '') || /^[A-Z]{2}-/.test(t || '');

function kandidaten(rows, f) {
  const out = [];
  rows.forEach((r, i) => r.cells.forEach((c, k) => {
    const t = c.t == null ? '' : c.t.replace(/^[^\p{L}-]+/u, '');
    if (!t || !passtZu(t, f) || KEIN.test(t.replace(LABEL[f], ''))) return;
    const rechts = [];
    for (let j = k + 1; j < r.cells.length; j++) { const x = r.cells[j]; if (x.t != null) { if (istLabel(x.t)) break; continue; } rechts.push(x.v); }
    if (rechts.length) { out.push(...rechts); return; }
    // Tabelle mit Überschriften: Betrag steht darunter, Spalten sind rechtsbündig
    const naechste = r.cells.slice(k + 1).find((x) => x.t != null);
    for (let d = 1; d <= 3 && rows[i + d] && rows[i + d].p === r.p; d++) {
      const hit = rows[i + d].cells.filter((x) => x.t == null && x.x1 > c.x0 && x.x0 < Math.max(c.x1, Math.min(naechste ? naechste.x0 : Infinity, c.x1 + r.H * 3)))
        .sort((a, b) => Math.abs(a.x1 - c.x1) - Math.abs(b.x1 - c.x1))[0];
      if (hit) { out.push(hit.v); break; }
      if (rows[i + d].cells.some((x) => x.t != null && istLabel(x.t) && x.x1 > c.x0 && x.x0 < c.x1)) break;
    }
  }));
  return out.filter((v) => v >= 0);
}

function leseAbrechnung(rows, text) {
  const alle = Object.fromEntries(Object.keys(LABEL).map((f) => [f, kandidaten(rows, f)]));
  // Jahreswerte sind nie kleiner als der Monat: der größte Betrag zählt
  const top = (f) => (alle[f].length ? Math.max(...alle[f]) : null);
  const werte = {};
  const brutto = top('brutto') ?? top('gesamt');
  if (brutto != null) werte.brutto = brutto;
  for (const [f, w] of [['lst', 'lst'], ['soli', 'soli'], ['kist', 'kist'], ['kv', 'kv'], ['rv', 'rvAN'], ['av', 'av'], ['pv', 'pv']]) if (top(f) != null) werte[w] = top(f);
  // Nur der Monatsbeitrag gefunden, aber das Jahresbrutto? Dann lieber schätzen als falsch rechnen
  const anteil = { rvAN: [0.045, 0.13], kv: [0.035, 0.12], pv: [0.008, 0.045], av: [0.006, 0.02] };
  for (const [f, [a, b]] of Object.entries(anteil)) if (brutto && werte[f] != null && werte[f] > 0 && (werte[f] / brutto < a || werte[f] / brutto > b)) delete werte[f];
  if (werte.rvAN != null) werte.rvAG = werte.rvAN;

  let bis = null; let jahr = null;
  const m = text.match(new RegExp(`(${MONATE.join('|')}|maerz)\\s*(20\\d\\d)`, 'i'));
  if (m) { bis = m[1].toLowerCase() === 'maerz' ? 3 : MONATE.indexOf(m[1].toLowerCase()) + 1; jahr = +m[2]; } else {
    const n = text.match(/(?:monat|zeitraum|abrechnung|für)\D{0,25}\b(0?[1-9]|1[0-2])\s?[./-]\s?(20\d\d)\b/i) || text.match(/\b(0[1-9]|1[0-2])[./](20\d\d)\b/);
    if (n) { bis = +n[1]; jahr = +n[2]; }
  }
  const verschieden = new Set(alle.brutto.map((v) => Math.round(v))).size > 1;
  const einzel = !verschieden && bis > 1 && brutto > 0 && brutto / bis < 450;
  return { art: 'slip', jahr, von: 1, bis: bis || 12, einzel, werte };
}

// → { art: 'lstb' | 'slip' | null, jahr, von, bis, einzel, werte, gefunden, pruefen: [Felder] }
export function leseLohn(words) {
  let rows = reihen(words);
  const text = rows.map((r) => r.text).join('\n');
  const eng = text.replace(/[\s-]/g, '');
  const lstb = /lohnsteuerbeschein|elektronischenlohnsteuer/i.test(eng) && (/bruttoarbeitslohn|einbehaltene/i.test(eng) || rows.filter((r) => r.cells.some((c) => c.t && aehnlich(c.t))).length > 3);
  let r;
  if (lstb) { rows = reihen(words, { trennCent: true }); r = leseLstb(rows, text); } else r = leseAbrechnung(rows, text);
  const w = r.werte;
  const gefunden = Object.keys(w).length;
  if (gefunden < 2 || w.brutto == null) return { ...r, art: gefunden ? r.art : null, gefunden, pruefen: Object.keys(w) };
  // Was nicht zusammenpasst, bitte ansehen
  const pruefen = [];
  if (w.lst != null && w.lst > w.brutto * 0.45) pruefen.push('lst');
  if (w.lst && w.kist && (w.kist / w.lst > 0.095 || w.kist / w.lst < 0.02)) pruefen.push('kist');
  if (w.lst && w.soli > w.lst * 0.056) pruefen.push('soli');
  if (w.rvAN && w.rvAN > w.brutto * 0.13) pruefen.push('rvAN');
  if (w.kv && w.kv > w.brutto * 0.13) pruefen.push('kv');
  return { ...r, gefunden, pruefen };
}
export const IST_LOHN = /lohnsteuer-?\s?bescheinigung|steuer-?\s?brutto|verdienstbescheinigung|abrechnung der brutto|bez[üu]gemitteilung|entgeltabrechnung|lohnabrechnung|gehaltsabrechnung/i;

// ---------- Dateien ----------
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/';
let pdfjs = null;
async function ladePdf() {
  if (!pdfjs) {
    const lib = await import(`${PDFJS}pdf.min.mjs`).catch(() => { throw new Error('Der PDF-Leser konnte nicht geladen werden. Bitte mit Internet erneut versuchen.'); });
    lib.GlobalWorkerOptions.workerSrc = `${PDFJS}pdf.worker.min.mjs`;
    pdfjs = lib;
  }
  return pdfjs;
}
export const istPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');

// Textstücke einer PDF-Seite → Wörter mit Position (Ursprung oben links)
export function woerterAusPdf(items, hoehe, p = 0) {
  const out = [];
  for (const it of items) {
    if (!it.str?.trim()) continue;
    const [a, b, c, d, x, y] = it.transform;
    if (Math.abs(b) > Math.abs(a)) continue; // senkrechter Randtext
    const h = Math.hypot(c, d) || it.height || 8;
    const je = it.width / it.str.length;
    for (const m of it.str.matchAll(/\S+/g)) out.push({ t: m[0], x0: x + m.index * je, x1: x + (m.index + m[0].length) * je, y0: hoehe - y - h * 0.75, y1: hoehe - y + h * 0.1, p });
  }
  return out;
}

// Texterkennung: Wörter mit Position, schiefe Fotos werden gerade gerechnet
export function woerterAusBild(data, p = 0) {
  const schief = med((data.lines || []).map((l) => l.baseline).filter((b) => b && b.x1 - b.x0 > 120).map((b) => (b.y1 - b.y0) / (b.x1 - b.x0)));
  return (data.words || []).filter((w) => w.confidence > 20 && w.text.trim()).map((w) => {
    const dy = schief * ((w.bbox.x0 + w.bbox.x1) / 2);
    return { t: w.text, x0: w.bbox.x0, x1: w.bbox.x1, y0: w.bbox.y0 - dy, y1: w.bbox.y1 - dy, p };
  });
}

// Tabellenlinien stören die Texterkennung („45.210|12“): lange dunkle Striche in die Farbe des Papiers umfärben.
// px: Graustufen (0–255), L: ab dieser Länge ist es eine Linie und kein Buchstabe
export function linienWeg(px, w, h, L, schatten = true) {
  // örtliche Helligkeit des Papiers (Kästchen von 32 px), damit Schatten auf Fotos nicht als Linie gelten
  const K = 32; const kw = Math.ceil(w / K); const kh = Math.ceil(h / K);
  const hell = new Float32Array(kw * kh);
  for (let ky = 0; ky < kh; ky++) for (let kx = 0; kx < kw; kx++) {
    const werte = [];
    for (let y = ky * K; y < Math.min(h, (ky + 1) * K); y += 3) for (let x = kx * K; x < Math.min(w, (kx + 1) * K); x += 3) werte.push(px[y * w + x]);
    werte.sort((a, b) => a - b);
    hell[ky * kw + kx] = werte[Math.floor(werte.length * 0.8)];
  }
  const papier = (x, y) => hell[Math.floor(y / K) * kw + Math.floor(x / K)];
  const dunkel = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[y * w + x] < papier(x, y) * 0.82) dunkel[y * w + x] = 1;
  const weg = new Uint8Array(w * h);
  const lauf = (n, m, idx) => { // n Bahnen, je m Punkte
    for (let i = 0; i < n; i++) {
      let start = -1; let luecke = 0;
      for (let j = 0; j <= m; j++) {
        const an = j < m && dunkel[idx(i, j)];
        if (an) { if (start < 0) start = j; luecke = 0; } else if (start >= 0 && (++luecke > 1 || j === m)) {
          if (j - luecke + 1 - start >= L) for (let k = start; k <= Math.min(m - 1, j); k++) weg[idx(i, k)] = 1;
          start = -1; luecke = 0;
        }
      }
    }
  };
  lauf(w, h, (x, y) => y * w + x);
  lauf(h, w, (y, x) => y * w + x);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (weg[y * w + x]) { const v = papier(x, y); px[y * w + x] = v; if (x) px[y * w + x - 1] = Math.max(px[y * w + x - 1], v * 0.96); }
  if (!schatten) return px;
  // Schatten ausgleichen: Papier überall gleich hell (Übergänge zwischen den Kästchen fließend)
  const an = (kx, ky) => hell[Math.min(kh - 1, Math.max(0, ky)) * kw + Math.min(kw - 1, Math.max(0, kx))];
  for (let y = 0; y < h; y++) {
    const fy = (y + 0.5) / K - 0.5; const y0 = Math.floor(fy); const ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = (x + 0.5) / K - 0.5; const x0 = Math.floor(fx); const tx = fx - x0;
      const p = (an(x0, y0) * (1 - tx) + an(x0 + 1, y0) * tx) * (1 - ty) + (an(x0, y0 + 1) * (1 - tx) + an(x0 + 1, y0 + 1) * tx) * ty;
      px[y * w + x] = Math.min(255, (px[y * w + x] / Math.max(40, p)) * 245);
    }
  }
  return px;
}

async function vorbereiten(quelle, anders) {
  const bmp = quelle instanceof HTMLCanvasElement ? quelle : await createImageBitmap(quelle).catch(() => { throw new Error('Dieses Bild lässt sich nicht öffnen. Bitte als JPG, PNG oder PDF versuchen.'); });
  const s = Math.min(2, 3000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0, c.width, c.height);
  try {
    const bild = g.getImageData(0, 0, c.width, c.height);
    const d = bild.data; const px = new Float32Array(c.width * c.height);
    for (let i = 0; i < px.length; i++) px[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    linienWeg(px, c.width, c.height, Math.round(c.height / 48), !anders);
    for (let i = 0; i < px.length; i++) { const v = Math.min(255, Math.max(0, (px[i] - 128) * 1.25 + 128)); d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; }
    g.putImageData(bild, 0, 0);
  } catch { /* dann eben mit Linien */ }
  return c;
}

// files: PDF und/oder Bilder. passwort(falsch) fragt nach dem Kennwort einer geschützten PDF (null = abbrechen)
export async function woerterAusDateien(files, { onProgress = () => {}, passwort = async () => null, anders = false } = {}) {
  if (window.__ZUHAUSE_LOHN_MOCK) return window.__ZUHAUSE_LOHN_MOCK(files);
  const words = [];
  const bilder = [];
  let p = 0;
  for (const f of files) {
    if (!istPdf(f)) { bilder.push({ quelle: f, p: p++ }); continue; }
    const lib = await ladePdf();
    const task = lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false });
    let abbruch = false;
    task.onPassword = async (weiter, grund) => { const pw = await passwort(grund === lib.PasswordResponses.INCORRECT_PASSWORD); if (pw) weiter(pw); else { abbruch = true; task.destroy(); } };
    let pdf;
    try { pdf = await task.promise; } catch (e) { throw abbruch ? Object.assign(new Error('Abgebrochen'), { abbruch: true }) : new Error('Diese PDF lässt sich nicht öffnen.'); }
    for (let n = 1; n <= Math.min(pdf.numPages, 4); n++) {
      const seite = await pdf.getPage(n);
      const vp = seite.getViewport({ scale: 1 });
      const text = woerterAusPdf((await seite.getTextContent()).items, vp.height, p);
      if (text.length > 25) words.push(...text); else { // eingescannt: Seite als Bild lesen
        const v2 = seite.getViewport({ scale: Math.min(3, 2400 / vp.height) });
        const c = document.createElement('canvas'); c.width = v2.width; c.height = v2.height;
        await seite.render({ canvasContext: c.getContext('2d'), viewport: v2 }).promise;
        bilder.push({ quelle: c, p });
      }
      p++;
      onProgress(Math.round((n / pdf.numPages) * (bilder.length ? 10 : 100)));
    }
    task.destroy();
  }
  if (bilder.length) {
    const { openReader } = await import('../wir/ocr.js');
    let fertig = 0;
    const reader = await openReader((x) => onProgress(Math.round((fertig * 100 + x) / bilder.length)));
    try {
      for (const b of bilder) { const { data } = await reader.recognize(await vorbereiten(b.quelle, anders)); words.push(...woerterAusBild(data, b.p)); fertig++; }
    } finally { reader.terminate(); }
  }
  words.bild = bilder.length > 0;
  return words;
}

// Lesen und auswerten. Fehlt auf einem Foto etwas Wichtiges, liest ein zweiter Durchgang das Bild anders aufbereitet
export async function leseLohnDateien(files, opts = {}) {
  const words = await woerterAusDateien(files, opts);
  const r = leseLohn(words);
  if (words.bild && (r.art !== 'slip' || r.gefunden < 4) && (r.werte.brutto == null || r.werte.lst == null || !r.jahr) && files.every((f) => !istPdf(f))) {
    const zwei = leseLohn(await woerterAusDateien(files, { ...opts, anders: true }));
    if (zwei.art && (!r.art || zwei.art === r.art)) {
      const besser = zwei.gefunden > r.gefunden ? [zwei, r] : [r, zwei];
      const werte = { ...besser[1].werte, ...besser[0].werte };
      const anders = Object.keys(werte).filter((f) => r.werte[f] != null && zwei.werte[f] != null && r.werte[f] !== zwei.werte[f]);
      return { ...besser[0], jahr: r.jahr || zwei.jahr, werte, gefunden: Object.keys(werte).length, pruefen: [...new Set([...besser[0].pruefen, ...anders])], bild: true };
    }
  }
  return { ...r, bild: words.bild };
}
