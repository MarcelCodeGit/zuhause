// „Wie viel kommt zurück?“: Lohn einlesen, Erstattung, Maximum und Steuer-Check. Rechnung in tax-calc.js, Lesen in lohn-lesen.js.
// Lohn liegt als Eintrag { category: 'lohn', meta } in tax_items, „Trifft nicht zu“ als { category: 'antworten', meta: { punkt: 'nein' } }.
// Beides ist damit privat je Person wie die übrigen Steuer-Einträge.
import { h, icon, toast, openSheet, confirmDialog, fill, todayISO } from '../../ui.js';
import { euro } from '../wir/common.js';
import { CAT_BY_ID, amountOf, kurz, wasZaehlt } from './tax-rules.js';
import { aufsJahr, bringt, jahresLohn, LETZTER_TARIF, ueberblick } from './tax-calc.js';

const KURZ = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const zahl = (v) => { const s = String(v ?? '').trim(); if (!s) return null; const n = Number(/,\d{0,2}$/.test(s) ? s.replace(/[.\s]/g, '').replace(',', '.') : s.replace(/\.(?=\d{3}(\D|$))/g, '').replace(/\s/g, '')); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null; };
const schreib = (n) => (n == null ? '' : Number(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const plus = (n) => `${n > 0 ? '+' : ''}${euro(n)}`;
// Ein paar Euro Nachzahlung sind Rundung zwischen Lohnsteuer und Einkommensteuer
const glatt = (n) => (n > -20 && n < 0 ? 0 : n);
const standText = (n) => (glatt(n) < 0 ? `Nachzahlung ${euro(-n)}` : euro(glatt(n)));

// ---------- Daten eines Jahres ----------
export function stand(items, year, profile) {
  const rows = items.filter((i) => i.year === year);
  const lohnRows = rows.filter((i) => i.category === 'lohn');
  const nein = Object.assign({}, ...rows.filter((i) => i.category === 'antworten').map((i) => i.meta || {}));
  const lohn = jahresLohn(lohnRows, year, profile);
  const kosten = rows.filter((i) => CAT_BY_ID[i.category]);
  return { rows, lohnRows, lohn, nein, kosten, u: lohn ? ueberblick({ year, profile, lohn, items: kosten, nein }) : null };
}

// Was bringt dieser Eintrag? → [Betrag oder '', Satz]
export function wirkung(c, st, year, meta, day, statt) {
  const wert = amountOf({ category: c.id, year, meta, day });
  if (!st.lohn) return c.art === 'abzug' && wert ? ['', `20 % davon gehen direkt von der Steuer ab: ${euro(Math.min(c.max, wert * 0.2), 2)}`] : null;
  if (!wert) return null;
  const b = bringt({ year, lohn: st.lohn, items: st.kosten, neu: { category: c.id, year, meta, day }, statt });
  if (b.mehr >= 0.5) return [plus(b.mehr), b.verlust > 0 ? `Dazu ${euro(b.verlust)} mehr Verlust für später` : ''];
  if (b.verlust > 0) return ['', `Du bekommst schon die ganze Steuer zurück. Das hier erhöht deinen Verlustvortrag um ${euro(b.verlust)}.`];
  if (c.id === 'krank') return ['', `Wirkt erst, was über ${euro(b.mit.zumutbar)} liegt. Das ist deine zumutbare Belastung.`];
  if (!c.art && b.mit.bisPauschbetrag > 0) return ['', `Wirkt erst ab ${euro(b.mit.pausch)} Werbungskosten im Jahr. Dir fehlen noch ${euro(b.mit.bisPauschbetrag)}.`];
  if (b.mit.zurueck >= b.mit.obergrenze - 0.5) return ['', 'Du bekommst schon die ganze Steuer zurück.'];
  return ['', 'Bringt in diesem Jahr nichts zusätzlich.'];
}

// ---------- Kopf und Listen ----------
// t: { g, year, profile, P, st, felder, erklaere, bearbeiten, kategorie, scannen, spickzettel, profilWechseln }
export function rueckHero(t) {
  const { jetzt, max, offen, gesamt } = t.st.u;
  const wert = glatt(jetzt.zurueck);
  const nochOffen = offen === 1 ? 'Ein Punkt ist noch offen.' : `${offen === gesamt ? `Alle ${offen} Punkte` : `${offen} von ${gesamt} Punkten`} sind noch offen.`;
  const ziel = Math.max(max.zurueck, wert);
  const alles = jetzt.obergrenze > 0 && wert >= jetzt.obergrenze - 1;
  const mehr = ziel - wert;
  const satz = !jetzt.obergrenze ? 'Dir wurde keine Steuer abgezogen, also kommt auch keine zurück.'
    : alles ? 'Mehr geht nicht: Du bekommst die ganze abgezogene Steuer zurück.'
    : !offen ? `Das ist dein Maximum. Alle ${gesamt} Punkte sind geprüft.`
    : mehr >= 5 ? `Maximum etwa ${euro(Math.round(ziel / 5) * 5)}. ${nochOffen}`
    : nochOffen;
  const skala = Math.max(ziel, 1);
  const teil = (x) => `${Math.max(0, Math.min(100, (x / skala) * 100)).toFixed(1)}%`;
  return h('section', { class: 'cost-hero tax-hero tax-back' },
    h('div', { class: 'ch-top' },
      h('div', {}, h('div', { class: 'ch-label', text: `${wert < 0 ? 'Nachzahlung' : 'Erstattung'} ${t.year}, geschätzt` }), h('div', { class: 'ch-big', text: euro(Math.abs(wert)) })),
      h('button', { class: 'tax-profile', type: 'button', onclick: t.profilWechseln }, h('span', { text: t.P.short }), icon('edit'))),
    wert >= 0 && !alles && jetzt.obergrenze ? h('div', { class: 'ch-bar tax-bar', role: 'img', 'aria-label': `${euro(wert)} von etwa ${euro(ziel)}` }, h('span', { style: { width: teil(wert) } }), mehr >= 5 ? h('i', { style: { width: teil(mehr) } }) : null) : null,
    h('p', { class: 'ch-msg', text: satz }),
    wert < 0 ? h('p', { class: 'hint', text: t.st.lohn.ersatz > 410 ? 'Mit mehr als 410 € Eltern-, Kranken- oder Kurzarbeitergeld musst du eine Erklärung abgeben.' : 'Wer nicht abgeben muss, kann es in so einem Jahr auch lassen.' }) : null,
    jetzt.verlustNeu > 0 ? h('p', { class: 'hint', text: `Dazu ${euro(jetzt.verlustNeu)} Verlust, den das Finanzamt feststellt. Er senkt deine Steuer im ersten Jahr mit mehr Einkommen.` }) : null,
    h('div', { class: 'ch-actions' },
      offen ? h('button', { class: 'btn light small', type: 'button', onclick: () => steuerCheck(t) }, icon('check'), 'Steuer-Check') : h('button', { class: 'btn light small', type: 'button', onclick: t.eintragen }, icon('plus'), 'Kosten eintragen'),
      h('button', { class: `btn light small${offen ? ' ghosty' : ''}`, type: 'button', onclick: t.scannen }, icon('camera'), 'Beleg scannen'),
      h('button', { class: 'btn light ghosty small', type: 'button', onclick: t.spickzettel }, icon('list'), 'WISO-Spickzettel')));
}

export function rueckFakten(t) {
  const { jetzt, je100 } = t.st.u;
  const { lohnRows, lohn } = t.st;
  const eins = lohnRows.length === 1 ? lohnRows[0] : null;
  const fact = (label, wert, sub, onclick) => h(onclick ? 'button' : 'div', { class: 'tax-fact', ...(onclick ? { type: 'button', onclick } : {}) }, h('span', { text: label }), h('strong', { text: wert }), h('small', { text: sub }));
  return h('div', { class: 'tax-facts' },
    fact('Obergrenze', euro(jetzt.obergrenze), 'so viel Steuer wurde dir abgezogen'),
    fact('Je 100 €', je100 ? `+${euro(je100)}` : '0 €', 'bringen weitere Kosten'),
    fact('Lohn', euro(lohn.brutto), eins ? `${eins.title}${lohn.hoch ? ', hochgerechnet' : ''}` : `${lohnRows.length} Bescheinigungen`, () => (eins ? lohnForm(t, { row: eins }) : lohnListe(t))));
}

const ueblich = (c, meta, year) => {
  if (c.id === 'konto') return 'Pauschale ohne Nachweis';
  const w = { fahrt: () => `${meta.days} Tage, ${meta.km} km`, homeoffice: () => `${meta.days} Tage`, telefon: () => `Vertrag für ${meta.monthly} € im Monat` }[c.id];
  return `z. B. ${w ? w() : euro(amountOf({ category: c.id, year, meta }))}`;
};

export function rueckPunkte(t) {
  const { punkte, jetzt } = t.st.u;
  const nachWert = (a, b) => (b.wirkung ?? (b.c.id === 'verlust' ? 9999 : -1)) - (a.wirkung ?? (a.c.id === 'verlust' ? 9999 : -1));
  const offen = punkte.filter((p) => p.stand === 'offen').sort(nachWert);
  const ja = punkte.filter((p) => p.stand === 'ja').sort((a, b) => b.wirkung - a.wirkung);
  const nein = punkte.filter((p) => p.stand === 'nein');
  // An einem Tag zählt Fahrt oder Homeoffice, mehr als rund 230 Arbeitstage hat kein Jahr
  const tage = t.st.kosten.reduce((s, i) => s + (i.category === 'fahrt' || i.category === 'homeoffice' ? Number(i.meta?.days) || 0 : 0), 0);
  const zeile = (p, sub, rechts, onclick, cls = '') => h('button', { class: `list-row tax-row${cls}`, type: 'button', onclick },
    h('span', { class: 'emoji', text: p.c.emoji }), h('span', { class: 'grow' }, h('div', { class: 'title', text: kurz(p.c, t.profile) }), sub ? h('div', { class: 'sub', text: sub }) : null), h('span', { class: 'cost-amt' }, h('strong', { text: rechts })));
  const offenZeile = (p) => zeile(p, p.typ ? ueblich(p.c, p.typ.meta, t.year) : p.c.id === 'krank' ? `lohnt ab ${euro(jetzt.zumutbar)}` : p.c.id === 'verlust' ? 'bringt oft am meisten' : '', p.wirkung >= 0.5 ? `+${euro(p.wirkung)}` : 'prüfen', () => steuerCheck(t, p.c.id), ' is-open');
  const haeufig = offen.filter((p) => p.typ || p.c.id === 'verlust');
  const selten = offen.filter((p) => !haeufig.includes(p));
  const unter = (p) => {
    if (p.wirkung >= 0.5) return `Absetzbar ${euro(p.wert)}`;
    if (p.c.id === 'krank') return `${euro(p.wert)}, zählt erst über ${euro(jetzt.zumutbar)}`;
    if (!p.c.art && jetzt.bisPauschbetrag > 0) return `${euro(p.wert)}, noch unter dem Pauschbetrag`;
    return `${euro(p.wert)}, bringt nichts extra`;
  };
  return [
    !jetzt.verlustNeu && jetzt.bisPauschbetrag > 0 && ja.some((p) => !p.c.art) ? h('p', { class: 'tax-private' }, icon('clock'), h('span', { text: `Werbungskosten bisher ${euro(jetzt.echt)}. Ab ${euro(jetzt.pausch)} bringt jeder weitere Euro etwas, dir fehlen noch ${euro(jetzt.bisPauschbetrag)}.` })) : null,
    tage > 235 ? h('p', { class: 'tax-warn' }, icon('clock'), h('span', { text: `Fahrten und Homeoffice ergeben zusammen ${tage} Tage. Üblich sind höchstens etwa 230 Arbeitstage im Jahr. Bitte nachsehen.` })) : null,
    offen.length ? h('section', { class: 'card tax-cats tax-open' }, h('h3', { class: 'section-title', text: `Noch offen (${offen.length})` }),
      haeufig.some((p) => p.typ) ? h('p', { class: 'hint', text: 'Geschätzt mit üblichen Werten. Tipp an und trag deine ein.' }) : null,
      haeufig.map(offenZeile),
      selten.length ? h('details', { open: !haeufig.length }, h('summary', { text: `Kommt seltener vor (${selten.length})` }), selten.map(offenZeile)) : null) : null,
    ja.length ? h('section', { class: 'card tax-cats tax-done' }, h('h3', { class: 'section-title', text: `Eingetragen (${ja.length})` }), ja.map((p) => zeile(p, unter(p), p.wirkung >= 0.5 ? `+${euro(p.wirkung)}` : '0 €', () => t.kategorie(p.c), p.wirkung >= 0.5 ? '' : ' muted'))) : null,
    nein.length ? h('details', { class: 'card tax-intro tax-nein' }, h('summary', { text: `Trifft nicht zu (${nein.length})` }), nein.map((p) => zeile(p, 'Doch? Antippen', '', () => steuerCheck(t, p.c.id)))) : null,
    rechenweg(t),
  ];
}

function rechenweg(t) {
  const r = t.st.u.jetzt; const L = t.st.lohn;
  const z = (label, wert, cls = '') => h('div', { class: `tax-step ${cls}` }, h('span', { text: label }), h('b', { text: wert }));
  const minus = (label, n) => (n > 0 ? z(label, `− ${euro(n)}`) : null);
  return h('details', { class: 'card tax-intro tax-way' }, h('summary', { text: 'So rechnet die App' }),
    z('Bruttolohn', euro(r.brutto)),
    minus(r.echt > r.pausch ? 'Werbungskosten' : 'Arbeitnehmer-Pauschbetrag', r.wk - r.gewerkschaft), minus('Gewerkschaft', r.gewerkschaft), minus('Verlustvortrag', r.verlust),
    minus('Rentenversicherung', r.rente), minus('Kranken- und Pflegeversicherung', r.kranken), minus(r.sonder > 36 ? 'Kirchensteuer und Spenden' : 'Sonderausgaben-Pauschbetrag', r.sonder),
    minus('Krankheitskosten über der Grenze', r.krank), minus('Pauschbetrag bei Behinderung', r.behinderung),
    z('Zu versteuern', euro(r.zve), 'sum'), z('Steuer darauf', euro(r.tarif)), minus('Handwerker und Haushalt (20 %)', r.abzug),
    r.steuer.soli ? z('Soli', euro(r.steuer.soli)) : null, r.steuer.kist ? z('Kirchensteuer', euro(r.steuer.kist)) : null,
    z('Schon gezahlt', euro(r.bezahlt.lst + r.bezahlt.soli + r.bezahlt.kist)), r.kap ? z('Zu viel Steuer auf Zinsen und Fonds', euro(r.kap)) : null,
    z(r.zurueck < 0 ? 'Nachzahlung' : 'Erstattung', euro(Math.abs(r.zurueck)), 'sum'),
    h('p', { class: 'hint', text: ['Gerechnet für eine Einzelveranlagung ohne Kinder.', L.geschaetzt.length ? 'Fehlende Versicherungsbeiträge sind aus dem Lohn geschätzt.' : '', L.hoch ? 'Der Lohn ist bis Jahresende hochgerechnet.' : '', t.year > LETZTER_TARIF ? `Für ${t.year} gilt vorerst der Tarif ${LETZTER_TARIF}. Eine Änderung ist geplant, aber noch nicht beschlossen.` : '', 'Das Finanzamt kann etwas anders rechnen. Keine Steuerberatung.'].filter(Boolean).join(' ') }));
}

// Noch kein Lohn eingetragen: Einladung
export function lohnEinladung(t) {
  return h('section', { class: 'card tax-invite' },
    h('h3', { text: 'Wie viel bekommst du zurück?' }),
    h('p', { class: 'hint', text: 'Lies die Lohnsteuerbescheinigung ein oder die letzte Abrechnung des Jahres. Dann siehst du deine Erstattung, was jeder Punkt bringt und was höchstens drin ist.' }),
    h('div', { class: 'ch-actions' },
      h('button', { class: 'btn small', type: 'button', onclick: () => waehleDatei(t) }, icon('camera'), 'PDF oder Foto'),
      h('button', { class: 'btn small secondary', type: 'button', onclick: () => lohnForm(t, {}) }, icon('edit'), 'Von Hand')),
    h('p', { class: 'hint small-print', text: 'Gelesen wird nur auf deinem Gerät. Gespeichert werden nur die Zahlen, und nur du siehst sie.' }));
}

// ---------- Steuer-Check: ein Punkt nach dem anderen ----------
export function steuerCheck(t, nur = null) {
  const { g } = t;
  const start = stand(t.alle(), t.year, t.profile);
  const wert = (p) => p.wirkung ?? (p.c.id === 'verlust' ? 9999 : -1);
  const liste = nur ? [CAT_BY_ID[nur]] : start.u.punkte.filter((p) => p.stand === 'offen').sort((a, b) => wert(b) - wert(a)).map((p) => p.c);
  if (!liste.length) return;
  let i = 0;
  const body = h('div', { class: 'tax-check' });
  const foot = h('div', { class: 'tax-check-foot' });
  const jetzt = () => stand(t.alle(), t.year, t.profile);
  const weiter = () => { i++; if (nur || i >= liste.length) ende(); else zeig(); };
  const antwort = (id, v) => {
    const row = t.alle().find((x) => x.year === t.year && x.category === 'antworten');
    const meta = { ...(row?.meta || {}) };
    if (v) meta[id] = v; else delete meta[id];
    if (row) g.tax.patch(row.id, { meta }); else if (v) g.tax.insert({ year: t.year, category: 'antworten', title: '', amount: 0, meta, day: null, has_receipt: false, note: '', user_id: g.me });
  };
  function zeig() {
    const c = liste[i];
    const st = jetzt();
    const f = t.felder(c, {}, () => update());
    const vorschau = h('div', { class: 'tax-preview', role: 'status' });
    const beleg = h('input', { type: 'checkbox' });
    const update = () => {
      const m = f.lesen();
      const w = wirkung(c, st, t.year, m, null);
      if (!w) { fill(vorschau, h('span', { text: c.fields.length ? 'Trag etwas ein, dann siehst du, was es bringt.' : '' })); return; }
      fill(vorschau, h('span', { text: w[0] ? 'Bringt dir' : 'Gut zu wissen' }), w[0] ? h('strong', { text: w[0] }) : null, w[1] ? h('small', { text: w[1] }) : null);
    };
    fill(body,
      nur ? null : h('div', { class: 'tax-check-top' }, h('span', { text: `${i + 1} von ${liste.length}` }), h('span', { text: `Stand jetzt: ${standText(st.u.jetzt.zurueck)}` })),
      nur ? null : h('div', { class: 'ch-bar', 'aria-hidden': 'true' }, h('span', { style: { width: `${(i / liste.length) * 100}%` } })),
      h('div', { class: 'tax-frage' }, h('span', { class: 'emoji', text: c.emoji }), h('h3', { text: c.frage })),
      h('details', { class: 'tax-explain-box' }, h('summary', { text: 'Was zählt dazu?' }), h('ul', {}, wasZaehlt(c, t.profile).map((x) => h('li', { text: x })))),
      f.els, vorschau,
      c.single || !c.fields.length ? null : h('label', { class: 'check-row' }, beleg, h('span', { text: 'Beleg vorhanden' })),
      nur ? null : h('button', { class: 'link-btn tax-later', type: 'button', text: 'Weiß ich gerade nicht, später', onclick: weiter }));
    fill(foot,
      h('button', { class: 'btn secondary', type: 'button', text: 'Trifft nicht zu', onclick: () => { antwort(c.id, 'nein'); weiter(); } }),
      h('button', { class: 'btn', type: 'button', text: 'Übernehmen', onclick: () => {
        const meta = f.lesen();
        const amount = amountOf({ category: c.id, year: t.year, meta });
        if (!(amount > 0)) { toast(c.id === 'verlust' || c.id === 'behinderung' ? 'Bitte etwas auswählen oder „Trifft nicht zu“ antippen.' : 'Bitte die Angaben ausfüllen oder „Trifft nicht zu“ antippen.'); return; }
        const da = c.single ? t.alle().find((x) => x.year === t.year && x.category === c.id) : null;
        const data = { year: t.year, category: c.id, title: '', amount, meta, day: null, has_receipt: c.single ? false : beleg.checked, note: '' };
        if (da) g.tax.patch(da.id, data); else g.tax.insert({ ...data, user_id: g.me });
        if (st.nein[c.id]) antwort(c.id, null);
        weiter();
      } }));
    update();
    body.parentElement?.scrollTo?.(0, 0);
  }
  function ende() {
    const u = jetzt().u;
    if (nur) { sheet.close(); toast(`Stand jetzt: ${standText(u.jetzt.zurueck)}`); return; }
    const dazu = u.jetzt.zurueck - start.u.jetzt.zurueck;
    fill(body, h('div', { class: 'tax-fertig' },
      h('div', { class: 'ch-label', text: u.offen ? `Stand jetzt, ${u.offen} ${u.offen === 1 ? 'Punkt ist' : 'Punkte sind'} noch offen` : 'Dein Maximum' }),
      h('div', { class: 'ch-big', text: standText(u.jetzt.zurueck) }),
      h('p', { text: dazu >= 1 ? `Der Check hat dir ${euro(dazu)} mehr gebracht.` : 'Mehr ist mit deinen Angaben nicht dazugekommen.' }),
      h('p', { class: 'hint', text: u.offen ? 'Die offenen Punkte warten auf der Steuerseite auf dich.' : 'Alle üblichen Punkte sind geprüft. Der WISO-Spickzettel sagt dir, was wohin gehört.' })));
    fill(foot, h('button', { class: 'btn', type: 'button', text: 'Fertig', onclick: () => sheet.close() }));
  }
  const sheet = openSheet({ title: nur ? kurz(CAT_BY_ID[nur], t.profile) : `Steuer-Check ${t.year}`, body, footer: foot });
  zeig();
}

// ---------- Lohn: lesen, prüfen, speichern ----------
export function waehleDatei(t) {
  const file = h('input', { type: 'file', accept: 'application/pdf,image/*', multiple: true, hidden: true });
  document.body.append(file);
  file.addEventListener('change', () => { const f = [...(file.files || [])]; file.remove(); if (f.length) leseDateien(t, f); });
  file.click();
}

const fragePasswort = (falsch) => new Promise((resolve) => {
  let pw = null;
  const inp = h('input', { class: 'input', type: 'password', autocomplete: 'off', onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } } });
  const ok = () => { pw = inp.value; s.close(); };
  const s = openSheet({
    title: 'PDF ist geschützt',
    body: [h('p', { class: 'hint', text: falsch ? 'Das war nicht das richtige Kennwort. Bitte nochmal.' : 'Dein Arbeitgeber hat die Datei mit einem Kennwort versehen, oft Geburtsdatum oder Personalnummer. Die App merkt es sich nicht.' }), h('label', { class: 'field' }, h('span', { text: 'Kennwort der PDF' }), inp)],
    footer: [h('button', { class: 'btn', type: 'button', text: 'Öffnen', onclick: ok })], onClose: () => resolve(pw || null),
  });
  inp.focus();
});

export async function leseDateien(t, files) {
  const bar = h('div', { class: 'ocr-progress' }, h('i'));
  const wait = openSheet({ title: 'Wird gelesen', body: [h('p', { class: 'hint', text: 'Das passiert nur auf deinem Gerät. Ein Foto dauert ein paar Sekunden länger als eine PDF.' }), bar] });
  let r;
  try {
    const L = await import('./lohn-lesen.js');
    r = await L.leseLohnDateien(files, { onProgress: (p) => { bar.firstChild.style.width = `${p}%`; }, passwort: fragePasswort });
  } catch (e) { wait.close(); if (!e.abbruch) toast(e.message || 'Das Lesen hat nicht geklappt.'); return; }
  wait.close();
  lohnForm(t, { gelesen: r });
}

function lohnListe(t) {
  const s = openSheet({
    title: `Lohn ${t.year}`,
    body: t.st.lohnRows.map((r) => h('button', { class: 'list-row', type: 'button', onclick: () => { s.close(); lohnForm(t, { row: r }); } }, h('span', { class: 'emoji', text: '📄' }), h('span', { class: 'grow' }, h('div', { class: 'title', text: r.title }), h('div', { class: 'sub', text: `${euro(r.meta.brutto)} brutto, ${euro(r.meta.lst || 0)} Lohnsteuer` })), icon('right'))),
    footer: [h('button', { class: 'btn', type: 'button', onclick: () => { s.close(); waehleDatei(t); } }, icon('plus'), 'Weitere einlesen')],
  });
}

const FELDER = [ // [Feld, Beschriftung, Zeile auf der Bescheinigung]
  ['brutto', 'Bruttolohn', '3'], ['lst', 'Lohnsteuer', '4'], ['soli', 'Soli', '5'], ['kist', 'Kirchensteuer', '6'],
  ['rvAN', 'Rente, dein Anteil', '23'], ['rvAG', 'Rente, Arbeitgeber', '22'], ['kv', 'Krankenversicherung', '25'], ['pv', 'Pflegeversicherung', '26'], ['av', 'Arbeitslosenvers.', '27'],
  ['ersatz', 'Elterngeld, Krankengeld, Kurzarbeit', '15'], ['fahrt17', 'Fahrtzuschuss steuerfrei', '17'], ['fahrt18', 'Fahrtzuschuss pauschal', '18']];

export function lohnForm(t, { row = null, gelesen = null }) {
  const { g } = t;
  let sheet = null;
  const heute = Number(todayISO().slice(0, 4));
  const jahre = [heute - 4, heute - 3, heute - 2, heute - 1, heute];
  const alt = row?.meta;
  const v = { art: alt?.art ?? gelesen?.art ?? 'lstb', von: alt?.von ?? gelesen?.von ?? 1, bis: alt?.bis ?? gelesen?.bis ?? 12, einzel: alt?.einzel ?? gelesen?.einzel ?? false, hoch: alt?.hoch ?? true };
  if (v.art === 'hand') v.art = 'lstb';
  if (gelesen?.jahr && !jahre.includes(gelesen.jahr)) toast(`Das Dokument ist von ${gelesen.jahr}. Bitte prüfe das Jahr.`);
  let jahr = row?.year ?? (jahre.includes(gelesen?.jahr) ? gelesen.jahr : t.year);
  const inputs = {};
  const hinweise = {};
  const pruefen = new Set(gelesen?.pruefen || []);
  const feld = ([id, label, zeile]) => {
    const start = alt ? alt[id] : gelesen?.werte?.[id];
    const inp = h('input', { class: 'input', type: 'text', inputmode: 'decimal', value: schreib(start), placeholder: '0,00', autocomplete: 'off', oninput: () => { pruefen.delete(id); zeichne(); } });
    inputs[id] = inp; hinweise[id] = h('span', { class: 'hint' });
    return h('label', { class: 'field' }, h('span', {}, label, h('small', { class: 'tax-zeile', text: ` Zeile ${zeile}` })), inp, hinweise[id]);
  };
  const haupt = FELDER.slice(0, 4).map(feld);
  const vers = FELDER.slice(4, 9).map(feld);
  const rest = FELDER.slice(9).map(feld);
  const paare = (a) => { const out = []; for (let i = 0; i < a.length; i += 2) out.push(a[i + 1] ? h('div', { class: 'row' }, a[i], a[i + 1]) : a[i]); return out; };
  const art = h('div', { class: 'segmented equal' });
  const zeit = h('div', { class: 'tax-zeit' });
  const ersetzen = h('input', { type: 'checkbox', checked: true });
  const ersetzt = h('label', { class: 'check-row' }, ersetzen, h('span'));
  const jahrWahl = h('select', { class: 'input', onchange: (e) => { jahr = Number(e.target.value); zeichne(); } }, jahre.map((y) => h('option', { value: String(y), text: String(y), selected: y === jahr })));
  const monat = (k) => h('select', { class: 'input', onchange: (e) => { v[k] = Number(e.target.value); if (v.bis < v.von) v[k === 'von' ? 'bis' : 'von'] = v[k]; bauZeit(); zeichne(); } }, KURZ.map((m, i) => h('option', { value: String(i + 1), text: m, selected: v[k] === i + 1 })));
  const lies = () => { const m = { art: v.art, von: v.von, bis: v.bis }; if (v.art === 'slip') { m.einzel = v.einzel; m.hoch = v.hoch && v.bis < 12; } for (const [id] of FELDER) { const x = zahl(inputs[id].value); if (x != null) m[id] = x; } return m; };
  const titel = () => (v.art === 'lstb' ? 'Lohnsteuerbescheinigung' : `Abrechnung ${MONATE[v.bis - 1]}`);
  const andere = () => t.alle().filter((x) => x.year === jahr && x.category === 'lohn' && x.id !== row?.id);
  // Eine Bescheinigung ersetzt die Abrechnungen des Jahres, eine neuere Abrechnung die ältere. Zwei Bescheinigungen = zwei Arbeitgeber
  const alteWerte = () => andere().filter((x) => x.meta?.art === 'slip' || (x.meta?.art === 'lstb' && v.art === 'lstb' && x.meta.brutto === zahl(inputs.brutto.value) && x.meta.lst === zahl(inputs.lst.value)));

  function bauArt() {
    fill(art, [['lstb', 'Jahresbescheinigung'], ['slip', 'Abrechnung']].map(([id, l]) => h('button', { type: 'button', 'aria-pressed': String(v.art === id), text: l, onclick: () => { v.art = id; bauArt(); bauZeit(); zeichne(); } })));
  }
  function bauZeit() {
    const wahl = (opts, k) => h('div', { class: 'segmented wrap' }, opts.map(([x, l]) => h('button', { type: 'button', 'aria-pressed': String(v[k] === x), text: l, onclick: () => { v[k] = x; bauZeit(); zeichne(); } })));
    fill(zeit, h('div', { class: 'row tax-dreier' }, h('label', { class: 'field' }, h('span', { text: 'Jahr' }), jahrWahl), h('label', { class: 'field' }, h('span', { text: v.art === 'slip' ? 'Angestellt ab' : 'Von' }), monat('von')), h('label', { class: 'field' }, h('span', { text: v.art === 'slip' ? 'Abrechnung' : 'Bis' }), monat('bis'))),
      v.art !== 'slip' ? null : [
        v.bis > v.von ? h('div', { class: 'field' }, h('span', { text: 'Die Beträge sind' }), wahl([[false, 'Summe im Jahr'], [true, 'nur dieser Monat']], 'einzel')) : null,
        v.bis < 12 ? h('div', { class: 'field' }, h('span', { text: 'Bis Dezember' }), wahl([[true, 'läuft es gleich weiter'], [false, 'kommt nichts mehr']], 'hoch')) : null]);
  }
  function zeichne() {
    sheet?.el.classList.toggle('ist-abrechnung', v.art === 'slip');
    const m = lies();
    const j = aufsJahr(m, jahr, { werk: t.profile === 'master' || t.profile === 'promotion_stip' });
    for (const [id] of FELDER) {
      const leer = zahl(inputs[id].value) == null;
      const text = pruefen.has(id) ? 'Bitte nachsehen, passt nicht zu den anderen' : leer && j.geschaetzt.includes(id) ? `leer: etwa ${euro(j[id])} im Jahr geschätzt` : '';
      hinweise[id].textContent = text; hinweise[id].hidden = !text;
      hinweise[id].classList.toggle('warn', pruefen.has(id));
    }
    const a = alteWerte();
    ersetzt.hidden = !a.length;
    ersetzt.lastChild.textContent = `Ersetzt: ${a.map((x) => x.title).join(', ')}`;
  }
  bauArt(); bauZeit();
  const n = gelesen?.gefunden || 0;
  const fehlt = gelesen?.bild && gelesen.art === 'lstb' ? FELDER.filter(([id]) => gelesen.werte[id] == null).map(([, , z]) => Number(z)).sort((a, b) => a - b) : [];
  const oben = !gelesen ? (row ? null : 'Trag mindestens Bruttolohn und Lohnsteuer ein. Bei einer Abrechnung nimm die Jahressummen, sie stehen meist unten unter „Verdienstbescheinigung“ oder „Jahreswerte“.')
    : n < 2 || gelesen.werte.brutto == null ? 'Leider kaum etwas erkannt. Bitte die Werte von Hand eintragen, die Zeilen stehen dabei. Ein Foto klappt am besten flach, gerade und bei gutem Licht.'
      : `${gelesen.art === 'lstb' ? 'Lohnsteuerbescheinigung' : `Abrechnung ${gelesen.bis ? MONATE[gelesen.bis - 1] : ''}`} erkannt, ${n} Werte gefunden. Bitte kurz vergleichen.${fehlt.length ? ` Nichts gelesen in Zeile ${fehlt.join(', ')}. Steht dort etwas, trag es ein.` : ''}`;
  sheet = openSheet({
    title: row ? `Lohn ${row.year}` : gelesen ? 'Stimmt das so?' : 'Lohn eintragen',
    body: [
      oben ? h('p', { class: 'hint tax-oben', text: oben }) : null,
      art, zeit, paare(haupt),
      h('details', { class: 'tax-explain-box', open: vers.length && [...pruefen].some((x) => ['rvAN', 'kv'].includes(x)) }, h('summary', { text: 'Versicherungen' }), h('p', { class: 'hint', text: 'Leere Felder schätzt die App aus dem Lohn. „0“ eintragen, wenn nichts abgezogen wurde.' }), paare(vers)),
      h('details', { class: 'tax-explain-box', open: rest.length && Boolean(gelesen?.werte?.ersatz || gelesen?.werte?.fahrt17 || gelesen?.werte?.fahrt18 || alt?.ersatz) }, h('summary', { text: 'Lohnersatz und Fahrtzuschüsse' }), paare(rest)),
      ersetzt],
    footer: [
      row ? h('button', { class: 'btn danger', type: 'button', onclick: async () => { if (!await confirmDialog('Diese Lohndaten löschen?', { ok: 'Löschen', danger: true })) return; g.tax.remove(row.id); sheet.close(); } }, icon('trash'), 'Löschen')
        : h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
      h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
        const meta = lies();
        if (!(meta.brutto > 0)) { toast('Bitte den Bruttolohn eintragen.'); inputs.brutto.focus(); return; }
        if (meta.lst == null) { toast('Bitte die Lohnsteuer eintragen, 0 wenn keine abgezogen wurde.'); inputs.lst.focus(); return; }
        if (meta.brutto >= 1e6 || meta.lst > meta.brutto) { toast('Die Beträge passen nicht zusammen. Bitte nachsehen.'); return; }
        const weg = ersetzt.hidden || !ersetzen.checked ? [] : alteWerte();
        const data = { year: jahr, category: 'lohn', title: titel(), amount: meta.brutto, meta, day: null, has_receipt: true, note: '' };
        if (row) g.tax.patch(row.id, data); else g.tax.insert({ ...data, user_id: g.me });
        weg.forEach((x) => g.tax.remove(x.id));
        sheet.close();
        t.gespeichert(jahr);
      } })],
  });
  zeichne();
}
