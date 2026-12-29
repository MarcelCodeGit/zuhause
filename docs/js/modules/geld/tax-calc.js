// Erstattung schätzen: Lohn (Lohnsteuerbescheinigung oder Abrechnung) + Einträge → wie viel Steuer kommt zurück?
// Rein, ohne Oberfläche (Test: dev-tests/js/steuer-test.mjs). Einzelveranlagung, ohne Kinder. Keine Steuerberatung.
// Grundlage: § 32a, 32b, 9a, 10, 10d, 33, 33b, 35a EStG und § 3, 4 SolZG, Stand 29.12.2026.
// 2027: Die Einkommensteuerreform ist noch nicht beschlossen, bis dahin gilt der Tarif 2026 weiter.
// Neues Jahr: Zeile in TARIF, SOLI_FREI und SOZIAL ergänzen, Sätze in tax-rules.js prüfen.
import { CATEGORIES, CAT_BY_ID, amountOf, pauschbetrag } from './tax-rules.js';

// [Grundfreibetrag, Ende Zone 2, Ende Zone 3, Ende Zone 4, Faktor Zone 2, Faktor Zone 3, Sockel Zone 3, Abzug 42 %, Abzug 45 %]
export const TARIF = {
  2022: [10347, 14926, 58596, 277825, 1088.67, 206.43, 869.32, 9336.45, 17671.20],
  2023: [10908, 15999, 62809, 277825, 979.18, 192.59, 966.53, 9972.98, 18307.73],
  2024: [11784, 17005, 66760, 277825, 954.80, 181.19, 991.21, 10636.31, 18971.06],
  2025: [12096, 17443, 68480, 277825, 932.30, 176.64, 1015.13, 10911.92, 19246.67],
  2026: [12348, 17799, 69878, 277825, 914.51, 173.10, 1034.87, 11135.63, 19470.38],
};
const SOLI_FREI = { 2022: 16956, 2023: 17543, 2024: 18130, 2025: 19950, 2026: 20350 };
export const LETZTER_TARIF = 2026;
const jahr = (y) => Math.min(LETZTER_TARIF, Math.max(2022, Number(y) || LETZTER_TARIF));

// Nur zum Schätzen, wenn auf der Abrechnung etwas fehlt: Beitragsbemessungsgrenzen und Arbeitnehmeranteile in % (kinderlos)
const SOZIAL = {
  2022: { rvMax: 84600, kvMax: 58050, kv: 7.95, pv: 1.875, av: 1.2 },
  2023: { rvMax: 87600, kvMax: 59850, kv: 8.1, pv: 2.09, av: 1.3 },
  2024: { rvMax: 90600, kvMax: 62100, kv: 8.15, pv: 2.3, av: 1.3 },
  2025: { rvMax: 96600, kvMax: 66150, kv: 8.55, pv: 2.4, av: 1.3 },
  2026: { rvMax: 101400, kvMax: 69750, kv: 8.75, pv: 2.4, av: 1.3 },
  2027: { rvMax: 106200, kvMax: 76500, kv: 8.75, pv: 2.7, av: 1.3 },
};
const RV = 9.3;

const r2 = (x) => Math.round((Number(x) || 0) * 100) / 100;
const cent = (x) => Math.floor(x * 100 + 1e-6) / 100;
const pos = (x) => Math.max(0, Number(x) || 0);

export function einkommensteuer(year, zve) {
  const [g, a, b, c, f2, f3, s3, k4, k5] = TARIF[jahr(year)];
  const x = Math.floor(pos(zve) + 1e-6);
  if (x <= g) return 0;
  const e = 1e-7; // gegen Rundungsfehler knapp unter vollen Euro
  if (x <= a) { const y = (x - g) / 10000; return Math.floor((f2 * y + 1400) * y + e); }
  if (x <= b) { const z = (x - a) / 10000; return Math.floor((f3 * z + 2397) * z + s3 + e); }
  if (x <= c) return Math.floor(0.42 * x - k4 + e);
  return Math.floor(0.45 * x - k5 + e);
}
// Elterngeld, Krankengeld & Co. sind steuerfrei, erhöhen aber den Satz für den Rest (§ 32b)
export function mitProgression(year, zve, ersatz) {
  const x = Math.floor(pos(zve) + 1e-6);
  if (!(ersatz > 0) || !x) return einkommensteuer(year, x);
  const satz = Math.floor((einkommensteuer(year, x + ersatz) / Math.floor(x + ersatz)) * 1e6) / 1e6;
  return Math.floor(x * satz + 1e-7);
}
export function soli(year, est) {
  const f = SOLI_FREI[jahr(year)];
  return est <= f ? 0 : cent(Math.min(est * 0.055, (est - f) * 0.119));
}
// Zumutbare Belastung ohne Kinder, stufenweise (§ 33 Abs. 3)
export function zumutbar(gde) {
  const x = pos(gde);
  return r2(Math.min(x, 15340) * 0.05 + Math.max(0, Math.min(x, 51130) - 15340) * 0.06 + Math.max(0, x - 51130) * 0.07);
}

// ---------- Lohn ----------
const FELDER = ['brutto', 'lst', 'soli', 'kist', 'rvAN', 'rvAG', 'kv', 'pv', 'av', 'ersatz', 'fahrt17', 'fahrt18'];

// Eine Bescheinigung oder Abrechnung → Jahreswerte. Fehlende Versicherungsbeiträge werden aus dem Brutto geschätzt.
// meta: { art: 'lstb'|'slip'|'hand', von, bis (Monate), einzel (Werte gelten für einen Monat), hoch (bis Jahresende weiterrechnen), Felder }
export function aufsJahr(meta, year, { werk = false } = {}) {
  const von = Math.min(12, Math.max(1, Number(meta.von) || 1));
  const bis = Math.min(12, Math.max(von, Number(meta.bis) || 12));
  const monate = meta.hoch && bis < 12 ? 13 - von : bis - von + 1;
  const faktor = meta.art === 'lstb' ? 1 : monate / (meta.einzel ? 1 : bis - von + 1);
  const v = {};
  const fehlt = [];
  for (const f of FELDER) { const x = meta[f]; if (x == null || x === '') fehlt.push(f); v[f] = r2(pos(x) * faktor); }
  const S = SOZIAL[year] || SOZIAL[year > 2027 ? 2027 : 2022];
  const teil = (meta.art === 'lstb' ? bis - von + 1 : monate) / 12;
  const rv = r2(Math.min(v.brutto, S.rvMax * teil) * RV / 100);
  const kvBasis = Math.min(v.brutto, S.kvMax * teil);
  const schaetz = { rvAN: rv, rvAG: v.rvAN && !fehlt.includes('rvAN') ? v.rvAN : rv, kv: werk ? 0 : r2(kvBasis * S.kv / 100), pv: werk ? 0 : r2(kvBasis * S.pv / 100), av: werk ? 0 : r2(Math.min(v.brutto, S.rvMax * teil) * S.av / 100) };
  const geschaetzt = [];
  for (const [f, w] of Object.entries(schaetz)) if (fehlt.includes(f) && v.brutto) { v[f] = w; if (w) geschaetzt.push(f); }
  return { ...v, hoch: meta.art !== 'lstb' && faktor > 1, geschaetzt };
}

export function jahresLohn(rows, year, profile) {
  if (!rows.length) return null;
  const werk = profile === 'master' || profile === 'promotion_stip';
  const out = Object.fromEntries(FELDER.map((f) => [f, 0]));
  let hoch = false;
  const geschaetzt = new Set();
  for (const r of rows) {
    const j = aufsJahr(r.meta || {}, year, { werk });
    for (const f of FELDER) out[f] = r2(out[f] + j[f]);
    hoch ||= j.hoch;
    j.geschaetzt.forEach((f) => geschaetzt.add(f));
  }
  return { ...out, hoch, geschaetzt: [...geschaetzt], anzahl: rows.length };
}
// 8 % in Baden-Württemberg und Bayern, sonst 9 %. Aus der Bescheinigung abgeleitet, 0 = keine Kirchensteuer
export const kirchensatz = (lohn) => (lohn && lohn.kist > 0 && lohn.lst > 0 ? (lohn.kist / lohn.lst > 0.085 ? 0.09 : 0.08) : lohn?.kist > 0 ? 0.08 : 0);

// ---------- Die Rechnung ----------
// items: Einträge eines Jahres ({ category, meta, year, day }). lohn: jahresLohn() oder null
export function rechne({ year, lohn, items }) {
  const L = lohn || Object.fromEntries(FELDER.map((f) => [f, 0]));
  const von = (id) => items.filter((i) => i.category === id);
  const sum = (id) => von(id).reduce((s, i) => s + amountOf(i), 0);

  // Werbungskosten: Fahrten = der höhere Wert aus Pauschale und Ticket, minus Zuschuss vom Arbeitgeber
  const wege = Math.max(0, Math.max(sum('fahrt'), sum('oepnv')) - L.fahrt17 - L.fahrt18);
  const gewerkschaft = year >= 2026 ? von('mitglied').filter((i) => i.meta?.kind === 'gewerkschaft').reduce((s, i) => s + amountOf(i), 0) : 0;
  let echt = wege - gewerkschaft;
  for (const c of CATEGORIES) if (!c.art && c.id !== 'fahrt' && c.id !== 'oepnv') echt += sum(c.id);
  echt = r2(echt);
  const pausch = Math.min(pauschbetrag(year), L.brutto);
  const wk = r2(Math.max(echt, pausch) + gewerkschaft);
  const einkuenfte = r2(L.brutto - wk);
  const gde = Math.max(0, einkuenfte);
  const verlustNeu = r2(Math.max(0, -einkuenfte));

  // Verlustvortrag, Vorsorge, Sonderausgaben, außergewöhnliche Belastungen
  const verlustAlt = sum('verlust');
  const verlust = Math.min(verlustAlt, gde);
  const quote = year >= 2023 ? 1 : 0.94;
  const rente = Math.max(0, Math.ceil(r2((L.rvAN + L.rvAG) * quote)) - L.rvAG);
  const basis = L.kv * 0.96 + L.pv + sum('kvselbst'); // 4 % der Krankenversicherung entfallen aufs Krankengeld
  const grenze = L.kv > 0 ? 1900 : 2800;
  const kranken = Math.max(basis, Math.min(grenze, basis + L.kv * 0.04 + L.av));
  const spenden = Math.min(sum('spenden'), gde * 0.2);
  const sonder = Math.max(36, L.kist + spenden);
  const selbst = zumutbar(gde);
  const krank = Math.max(0, sum('krank') - selbst);
  const zve = Math.floor(Math.max(0, gde - verlust - rente - kranken - sonder - krank - sum('behinderung')) + 1e-6);

  // Steuer, 20 % für Handwerker und haushaltsnahe Dienste direkt davon ab
  const tarif = mitProgression(year, zve, L.ersatz);
  const abzug = r2(Math.min(CAT_BY_ID.handwerker.max, sum('handwerker') * 0.2) + Math.min(CAT_BY_ID.haushalt.max, sum('haushalt') * 0.2));
  const est = Math.max(0, Math.ceil(tarif - abzug - 1e-6));
  const satz = kirchensatz(lohn);
  const steuer = { est, soli: soli(year, est), kist: cent(est * satz) };
  const bezahlt = { lst: L.lst, soli: L.soli, kist: L.kist, kap: 0 };
  let zurueck = r2(bezahlt.lst + bezahlt.soli + bezahlt.kist - steuer.est - steuer.soli - steuer.kist);

  // Zinsen und Fonds: voller Pauschbetrag oder der eigene Steuersatz, je nachdem, was weniger kostet
  let kap = 0;
  const konten = von('kapital'); // mehrere Banken teilen sich einen Pauschbetrag
  if (konten.length) {
    const drauf = Math.max(0, konten.reduce((s, i) => s + pos(i.meta?.ertrag), 0) - (year >= 2023 ? 1000 : 801));
    bezahlt.kap = r2(konten.reduce((s, i) => s + pos(i.meta?.steuer), 0));
    const flach = drauf * (satz ? (0.25 / (1 + satz / 4)) * (1 + 0.055 + satz) : 0.26375);
    const e2 = Math.max(0, Math.ceil(mitProgression(year, zve + drauf, L.ersatz) - abzug - 1e-6));
    const eigen = e2 - est + soli(year, e2) - steuer.soli + cent(e2 * satz) - steuer.kist;
    kap = Math.max(0, bezahlt.kap - Math.min(flach, eigen));
  }
  kap = r2(kap);
  zurueck = r2(zurueck + kap);
  const grenzeOben = r2(bezahlt.lst + bezahlt.soli + bezahlt.kist + bezahlt.kap);
  return {
    year, brutto: L.brutto, echt, pausch, gewerkschaft: r2(gewerkschaft), wk, wege, einkuenfte, verlust: r2(verlust), verlustNeu, rente: r2(rente), kranken: r2(kranken), spenden: r2(spenden), sonder: r2(sonder),
    zumutbar: selbst, krank: r2(krank), behinderung: sum('behinderung'), zve, tarif, abzug, steuer, bezahlt, kap, zurueck, obergrenze: grenzeOben,
    bisPauschbetrag: r2(Math.max(0, pausch - echt)), satz,
  };
}

// So viel bringen 100 € mehr, die voll abziehbar sind
export function je100(r, lohn) {
  if (!r.zve) return 0;
  const st = (z) => { const e = Math.max(0, mitProgression(r.year, z, lohn?.ersatz || 0) - r.abzug); return e + soli(r.year, e) + e * r.satz; };
  return Math.max(0, r2((st(r.zve) - st(Math.max(0, r.zve - 1000))) / 10));
}

// ---------- Übersicht: Stand jetzt, Maximum, Wirkung jedes Punktes ----------
// nein: { kategorie: 'nein' } = „Trifft nicht zu“
export function ueberblick({ year, profile, lohn, items, nein = {} }) {
  const cats = CATEGORIES.filter((c) => c.for.includes(profile));
  const erlaubt = new Set(cats.map((c) => c.id));
  const echte = items.filter((i) => erlaubt.has(i.category));
  const hat = (c) => echte.some((i) => (i.category === c.id || CAT_BY_ID[i.category].neben === c.id) && amountOf(i) > 0);
  const punkte = cats.filter((c) => c.frage).map((c) => ({ c, stand: hat(c) ? 'ja' : nein[c.id] === 'nein' ? 'nein' : 'offen' }));
  const offen = punkte.filter((p) => p.stand === 'offen');
  const typisch = offen.map((p) => { const meta = p.c.typ?.(year, profile); return meta ? { category: p.c.id, year, meta } : null; }).filter(Boolean);
  const alle = [...echte, ...typisch];
  const jetzt = rechne({ year, lohn, items: echte });
  const max = rechne({ year, lohn, items: alle });
  const ohne = (list, id) => list.filter((i) => i.category !== id && CAT_BY_ID[i.category].neben !== id);
  for (const p of punkte) {
    if (p.stand === 'nein') { p.wirkung = 0; continue; }
    if (p.stand === 'ja') { p.wirkung = r2(jetzt.zurueck - rechne({ year, lohn, items: ohne(echte, p.c.id) }).zurueck); p.wert = summe(p.c.id, echte); continue; }
    p.typ = typisch.find((i) => i.category === p.c.id) || null;
    p.wirkung = p.typ ? r2(max.zurueck - rechne({ year, lohn, items: ohne(alle, p.c.id) }).zurueck) : null;
  }
  return { jetzt, max, punkte, offen: offen.length, geprueft: punkte.length - offen.length, gesamt: punkte.length, je100: je100(max, lohn), basis: rechne({ year, lohn, items: [] }).zurueck };
}
const summe = (id, items) => r2(Math.max(items.filter((i) => i.category === id).reduce((s, i) => s + amountOf(i), 0), items.filter((i) => CAT_BY_ID[i.category].neben === id).reduce((s, i) => s + amountOf(i), 0)));

// Was bringt genau dieser Eintrag zusätzlich zu allem anderen?
export function bringt({ year, lohn, items, neu, statt = null }) {
  const rest = items.filter((i) => i.id !== statt || !statt);
  const ohne = rechne({ year, lohn, items: rest });
  const mit = rechne({ year, lohn, items: [...rest, neu] });
  return { mehr: r2(mit.zurueck - ohne.zurueck), verlust: r2(mit.verlustNeu - ohne.verlustNeu), mit, ohne };
}
