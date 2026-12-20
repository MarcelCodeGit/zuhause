// Steuer-Wissen für den Studienkosten-Sammler: was zählt, wie es gerechnet wird, wo es in WISO hingehört.
// Stand: Steuerjahr 2026 (ältere Jahre mit den damaligen Sätzen). Keine Steuerberatung – im Zweifel WISO-Hilfe
// oder Lohnsteuerhilfeverein fragen. Pfade in WISO können je nach Version leicht anders heißen:
// oben in WISO über die Suche (Lupe) nach dem Stichwort suchen.

export const WISO_BASE = 'Arbeitnehmer, Betriebsrentner und Pensionäre → Ausgaben (Werbungskosten)';

export const PROFILES = {
  master: { label: 'Masterstudium (Zweitstudium)', short: 'Master', emoji: '🎓',
    intro: 'Der Master gilt als Zweitstudium. Alle Kosten dafür sind Werbungskosten – in unbegrenzter Höhe, auch ohne eigenes Einkommen. Was die Einnahmen übersteigt, stellt das Finanzamt als Verlust fest und zieht ihn im ersten Berufsjahr von deinem Einkommen ab.' },
  promotion_job: { label: 'Promotion mit Stelle (z. B. wiss. Mitarbeiterin)', short: 'Promotion', emoji: '🔬',
    intro: 'Mit Stelle sind alle beruflich veranlassten Kosten Werbungskosten – dazu zählt auch die Promotion nach dem Master. Sie wirken sich aus, sobald alles zusammen den Arbeitnehmer-Pauschbetrag übersteigt (2026: 1.230 €), denn den zieht das Finanzamt sowieso automatisch ab.' },
  promotion_stip: { label: 'Promotion mit Stipendium', short: 'Promotion', emoji: '🔬',
    intro: 'Die Promotion nach dem Master ist keine Erstausbildung. Kosten sind deshalb Werbungskosten und können – wie im Master – als Verlust in spätere Jahre mitgenommen werden. Ein steuerfreies Stipendium kann die absetzbaren Kosten mindern, wenn es dieselben Kosten abdeckt.' },
  job: { label: 'Angestellt', short: 'Job', emoji: '💼',
    intro: 'Werbungskosten senken die Steuer erst, wenn sie zusammen über dem Arbeitnehmer-Pauschbetrag liegen (2026: 1.230 €). Die App zeigt dir, wie weit du darüber liegst.' },
};

// ---------- Sätze je Steuerjahr ----------
export function pendlerPerDay(year, km) {
  const k = Math.max(0, Math.floor(Number(km) || 0));
  if (year >= 2026) return k * 0.38;
  if (year >= 2022) return Math.min(k, 20) * 0.30 + Math.max(0, k - 20) * 0.38;
  if (year === 2021) return Math.min(k, 20) * 0.30 + Math.max(0, k - 20) * 0.35;
  return k * 0.30;
}
export function homeofficeRule(year) {
  if (year >= 2023) return { perDay: 6, maxDays: 210 };
  if (year >= 2020) return { perDay: 5, maxDays: 120 };
  return { perDay: 0, maxDays: 0 };
}
export function pauschbetrag(year) {
  if (year >= 2023) return 1230;
  if (year === 2022) return 1200;
  return 1000;
}
export const KM_REISE = 0.30; // Dienst-/Studienreisen mit eigenem Auto, je gefahrenem Kilometer
export const VMA = { short: 14, full: 28 }; // Verpflegungspauschalen Inland (An-/Abreisetag bzw. > 8 Std. / 24 Std.)
const GWG_BRUTTO = 952; // 800 € netto

const r2 = (x) => Math.round((Number(x) || 0) * 100) / 100;
const num = (x) => Math.max(0, Number(String(x ?? '').replace(',', '.')) || 0);

// ---------- Kategorien ----------
// fields: id, label, type (money|int|km|pct|select|bool), hint, options
export const CATEGORIES = [
  {
    id: 'fahrt', emoji: '🚆', label: 'Fahrten zur Uni / zum Institut', short: 'Fahrten zur Uni',
    wiso: `${WISO_BASE} → Wege zwischen Wohnung und erster Tätigkeitsstätte`,
    what: [
      'Die Hochschule bzw. dein Institut ist bei einem Vollzeitstudium deine „erste Tätigkeitsstätte“.',
      'Es zählt nur die einfache Strecke (kürzeste Straßenverbindung), egal ob Auto, Rad, zu Fuß oder Bahn.',
      'Nur Tage, an denen du wirklich hingefahren bist – nicht die Homeoffice-Tage.',
    ],
    how: 'Ab 2026: 0,38 € × Kilometer × Tage. Bis 2025: 0,30 € für die ersten 20 km, 0,38 € ab dem 21. km. Sind die echten Bahnkosten (Semesterticket, Deutschlandticket) höher, trägst du stattdessen diese ein – siehe „Bahnticket“.',
    fields: [
      { id: 'km', label: 'Einfache Strecke (km)', type: 'km' },
      { id: 'days', label: 'Fahrtage im Jahr', type: 'int', hint: 'z. B. 3 Tage × 40 Wochen = 120' },
    ],
    calc: (m, year) => r2(pendlerPerDay(year, m.km) * num(m.days)),
    for: ['master', 'promotion_job', 'promotion_stip', 'job'],
    single: true,
  },
  {
    id: 'oepnv', emoji: '🎫', label: 'Bahnticket (wenn teurer als die Pauschale)', short: 'Bahnticket',
    wiso: `${WISO_BASE} → Wege zwischen Wohnung und erster Tätigkeitsstätte → Aufwendungen für öffentliche Verkehrsmittel`,
    what: [
      'Semesterticket-Anteil am Semesterbeitrag, Deutschlandticket oder Monatskarten für den Weg zur Uni.',
      'Nur sinnvoll, wenn der Betrag höher ist als die Entfernungspauschale – das Finanzamt nimmt das Günstigere für dich nur, wenn du beides angibst.',
      'Den Semesterticket-Anteil dann NICHT nochmal beim Semesterbeitrag eintragen.',
    ],
    how: 'Tatsächliche Ticketkosten. WISO vergleicht automatisch mit der Pauschale und nimmt den höheren Wert.',
    fields: [{ id: 'amount', label: 'Ticketkosten im Jahr (€)', type: 'money' }],
    calc: (m) => r2(num(m.amount)),
    for: ['master', 'promotion_job', 'promotion_stip', 'job'],
  },
  {
    id: 'semester', emoji: '🏛️', label: 'Semesterbeitrag & Gebühren',
    wiso: `${WISO_BASE} → Fortbildungskosten (Studium)`,
    what: [
      'Semesterbeitrag bzw. Rückmeldegebühr, Studiengebühren, Prüfungs- und Promotionsgebühren.',
      'Gebühren für Kurse, Repetitorien, Bibliotheksausweis.',
      'Wenn du das Bahnticket separat ansetzt: Semesterticket-Anteil hier abziehen.',
    ],
    how: 'Voller Betrag im Jahr der Zahlung (Zahlungsbestätigung der Uni als Beleg).',
    fields: [{ id: 'amount', label: 'Betrag (€)', type: 'money' }],
    calc: (m) => r2(num(m.amount)),
    for: ['master', 'promotion_job', 'promotion_stip'],
  },
  {
    id: 'arbeitsmittel', emoji: '💻', label: 'Arbeitsmittel (Laptop, Tablet, Software, Schreibtisch …)', short: 'Arbeitsmittel',
    wiso: `${WISO_BASE} → Arbeitsmittel`,
    what: [
      'Computer, Laptop, Tablet, Software, Drucker: dürfen seit 2021 im Kaufjahr komplett abgesetzt werden (Nutzungsdauer 1 Jahr) – egal wie teuer.',
      'Andere Dinge (Schreibtisch, Stuhl, Lampe, Taschenrechner) bis 952 € inkl. MwSt. (800 € netto) sofort, teurere über mehrere Jahre.',
      'Nutzt du es auch privat, nur den Studien-/Berufsanteil (z. B. 70 %). Bis 10 % Privatnutzung wird meist nicht gekürzt.',
      'Smartphones zählen nicht als Computer – bei Mitnutzung nur anteilig und ggf. über mehrere Jahre.',
    ],
    how: 'Kaufpreis × beruflicher Anteil. Bei teuren Nicht-Computern: Preis ÷ Nutzungsdauer, im Kaufjahr nur ab dem Kaufmonat.',
    fields: [
      { id: 'price', label: 'Kaufpreis inkl. MwSt. (€)', type: 'money' },
      { id: 'kind', label: 'Art', type: 'select', options: [['computer', 'Computer / Tablet / Software'], ['other', 'Anderes (Möbel, Zubehör …)']] },
      { id: 'share', label: 'Anteil fürs Studium/Job (%)', type: 'pct', def: 100 },
      { id: 'years', label: 'Nutzungsdauer (Jahre, nur teure Nicht-Computer)', type: 'int', def: 13, hint: 'Schreibtisch/Stuhl 13 Jahre laut AfA-Tabelle' },
    ],
    calc: (m, year, day) => {
      const price = num(m.price);
      const share = Math.min(100, num(m.share ?? 100) || 100) / 100;
      if (m.kind !== 'other' || price <= GWG_BRUTTO) return r2(price * share);
      const years = Math.max(1, num(m.years) || 13);
      const month = day ? Number(String(day).slice(5, 7)) : 1;
      return r2((price / years) * ((13 - month) / 12) * share);
    },
    for: ['master', 'promotion_job', 'promotion_stip', 'job'],
  },
  {
    id: 'literatur', emoji: '📚', label: 'Fachliteratur, Druck & Büromaterial', short: 'Fachliteratur & Druck',
    wiso: `${WISO_BASE} → Fortbildungskosten (Studium) – bei Angestellten: Arbeitsmittel`,
    what: [
      'Fachbücher, E-Books, Fachzeitschriften, Online-Kurse fürs Fach.',
      'Kopien, Druckerpatronen, Papier, Ordner, Bindung der Master- oder Doktorarbeit.',
      'Publikationsgebühren oder Poster-Druck, wenn du sie selbst zahlst.',
    ],
    how: 'Voller Betrag. Kleinbeträge sammeln, Belege aufbewahren.',
    fields: [{ id: 'amount', label: 'Betrag (€)', type: 'money' }],
    calc: (m) => r2(num(m.amount)),
    for: ['master', 'promotion_job', 'promotion_stip', 'job'],
  },
  {
    id: 'homeoffice', emoji: '🏠', label: 'Homeoffice-Pauschale (Lernen/Schreiben zu Hause)', short: 'Homeoffice-Pauschale',
    wiso: `${WISO_BASE} → Homeoffice-Pauschale (Tagespauschale)`,
    what: [
      'Für jeden Tag, an dem du überwiegend zu Hause für Studium oder Job arbeitest – auch ohne eigenes Arbeitszimmer.',
      'An diesen Tagen keine Fahrt zur Uni ansetzen (sonst doppelt).',
      'Zusätzlich möglich: Arbeitsmittel, Telefon/Internet.',
    ],
    how: 'Seit 2023: 6 € pro Tag, höchstens 210 Tage = 1.260 € im Jahr (2020–2022: 5 €, max. 600 €).',
    fields: [{ id: 'days', label: 'Tage zu Hause im Jahr', type: 'int', hint: 'z. B. 2 Tage × 45 Wochen = 90' }],
    calc: (m, year) => { const r = homeofficeRule(year); return r2(Math.min(num(m.days), r.maxDays) * r.perDay); },
    for: ['master', 'promotion_job', 'promotion_stip', 'job'],
    single: true,
  },
  {
    id: 'reisen', emoji: '🧳', label: 'Exkursionen, Konferenzen, Fortbildungen', short: 'Konferenzen & Exkursionen',
    wiso: `${WISO_BASE} → Reisekosten (Auswärtstätigkeit) bzw. Fortbildungskosten`,
    what: [
      'Studienreisen, Exkursionen, Tagungen, Summer Schools, Konferenzen – soweit nichts erstattet wird.',
      'Fahrt mit eigenem Auto: 0,30 € je gefahrenem Kilometer (Hin und Rück), sonst Ticketpreis.',
      'Übernachtung, Teilnahmegebühren, Verpflegungspauschale: 14 € für An-/Abreisetag bzw. > 8 Std. weg, 28 € je vollem Tag (Inland).',
      'Erstattungen von Uni/Arbeitgeber abziehen.',
    ],
    how: 'Summe aus Fahrt + Übernachtung + Gebühren + Verpflegung – Erstattung.',
    fields: [
      { id: 'km', label: 'Mit dem Auto gefahrene km (gesamt)', type: 'km' },
      { id: 'tickets', label: 'Tickets (€)', type: 'money' },
      { id: 'hotel', label: 'Übernachtung (€)', type: 'money' },
      { id: 'fees', label: 'Teilnahmegebühren (€)', type: 'money' },
      { id: 'short_days', label: 'Tage > 8 Std. / An- & Abreisetage', type: 'int' },
      { id: 'full_days', label: 'Volle 24-Std.-Tage', type: 'int' },
      { id: 'refund', label: 'Davon erstattet (€)', type: 'money' },
    ],
    calc: (m) => r2(Math.max(0, num(m.km) * KM_REISE + num(m.tickets) + num(m.hotel) + num(m.fees) + num(m.short_days) * VMA.short + num(m.full_days) * VMA.full - num(m.refund))),
    for: ['master', 'promotion_job', 'promotion_stip', 'job'],
  },
  {
    id: 'bewerbung', emoji: '📨', label: 'Bewerbungen',
    wiso: `${WISO_BASE} → Bewerbungskosten`,
    what: [
      'Bewerbungen auf Praktika, Werkstudentenjobs, die erste Stelle nach Master oder Promotion (z. B. Pharma).',
      'Pauschal anerkannt werden meist 2,50 € je Online- und 8,50 € je Postbewerbung – höhere echte Kosten mit Belegen.',
      'Fahrten zu Vorstellungsgesprächen: 0,30 € je gefahrenem km, plus Übernachtung und Verpflegung, wenn nicht erstattet.',
    ],
    how: 'Anzahl × Pauschale + Kosten für Vorstellungsgespräche.',
    fields: [
      { id: 'online', label: 'Online-Bewerbungen', type: 'int' },
      { id: 'post', label: 'Postbewerbungen', type: 'int' },
      { id: 'km', label: 'Gefahrene km zu Gesprächen', type: 'km' },
      { id: 'other', label: 'Sonstiges (Fotos, Übernachtung …) (€)', type: 'money' },
    ],
    calc: (m) => r2(num(m.online) * 2.5 + num(m.post) * 8.5 + num(m.km) * KM_REISE + num(m.other)),
    for: ['master', 'promotion_job', 'promotion_stip', 'job'],
  },
  {
    id: 'telefon', emoji: '📶', label: 'Telefon & Internet (Anteil)', short: 'Telefon & Internet',
    wiso: `${WISO_BASE} → Telekommunikation / Telefon und Internet`,
    what: [
      'Ohne Einzelnachweis akzeptiert das Finanzamt meist 20 % deiner Handy-/Internetrechnung, höchstens 20 € im Monat.',
      'Bei gemeinsamem Vertrag nur den Teil, den du selbst zahlst.',
    ],
    how: 'Monatliche Kosten × 20 % (max. 20 €) × Monate.',
    fields: [{ id: 'monthly', label: 'Deine Kosten pro Monat (€)', type: 'money' }, { id: 'months', label: 'Monate', type: 'int', def: 12 }],
    calc: (m) => r2(Math.min(num(m.monthly) * 0.2, 20) * (num(m.months ?? 12) || 12)),
    for: ['master', 'promotion_job', 'promotion_stip', 'job'],
    single: true,
  },
  {
    id: 'konto', emoji: '🏦', label: 'Kontoführungspauschale',
    wiso: `${WISO_BASE} → Kontoführungsgebühren`,
    what: ['16 € im Jahr pauschal, ohne Nachweis – für Arbeitnehmer üblicherweise anerkannt (bei reinen Studierenden ohne Lohn meist nicht).'],
    how: 'Fest 16 €.',
    fields: [],
    calc: () => 16,
    for: ['promotion_job', 'job'],
    single: true,
  },
  {
    id: 'mitglied', emoji: '🤝', label: 'Fachgesellschaften & Gewerkschaft', short: 'Mitgliedsbeiträge',
    wiso: `${WISO_BASE} → Beiträge zu Berufsverbänden`,
    what: ['Mitgliedsbeiträge z. B. Fachgesellschaften (Biochemie, Molekularbiologie …), Berufsverbände, Gewerkschaft.'],
    how: 'Jahresbeitrag.',
    fields: [{ id: 'amount', label: 'Beitrag (€)', type: 'money' }],
    calc: (m) => r2(num(m.amount)),
    for: ['promotion_job', 'promotion_stip', 'job', 'master'],
  },
  {
    id: 'sonstiges', emoji: '🧾', label: 'Weitere Kosten',
    wiso: `${WISO_BASE} → Weitere Werbungskosten`,
    what: [
      'Zinsen eines Studienkredits (nicht die Tilgung).',
      'Umzug wegen Studium oder Stelle, Auslandssemester-Kosten, Sprachkurse fürs Fach.',
      'Doppelte Haushaltsführung (Zweitwohnung am Studienort) – nur, wenn du woanders eine eigene Wohnung hast; dann besser in WISO den eigenen Assistenten nutzen.',
    ],
    how: 'Tatsächliche Kosten mit Beleg.',
    fields: [{ id: 'amount', label: 'Betrag (€)', type: 'money' }],
    calc: (m) => r2(num(m.amount)),
    for: ['master', 'promotion_job', 'promotion_stip', 'job'],
  },
];
export const CAT_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export function amountOf(item) {
  const c = CAT_BY_ID[item.category];
  if (!c) return Number(item.amount) || 0;
  return c.calc(item.meta || {}, item.year, item.day);
}

// Zusammenfassung je Jahr: Summe je Kategorie, Wirkung, Spickzettel für WISO
export function summarize(items, { year, profile = 'master', marginal = [0.25, 0.30] } = {}) {
  const mine = items.filter((i) => i.year === year);
  const byCat = new Map();
  for (const it of mine) {
    const v = amountOf(it);
    const cur = byCat.get(it.category) || { total: 0, items: [] };
    cur.total = r2(cur.total + v);
    cur.items.push({ ...it, value: v });
    byCat.set(it.category, cur);
  }
  // Fahrten: Pauschale vs. Ticket – das Höhere zählt (WISO vergleicht genauso)
  const fahrt = byCat.get('fahrt')?.total || 0;
  const oepnv = byCat.get('oepnv')?.total || 0;
  const wegeUsed = Math.max(fahrt, oepnv);
  let total = 0;
  for (const [id, v] of byCat) { if (id !== 'fahrt' && id !== 'oepnv') total += v.total; }
  total = r2(total + wegeUsed);
  const employed = profile === 'promotion_job' || profile === 'job';
  const pausch = pauschbetrag(year);
  const effective = employed ? Math.max(0, total - pausch) : total;
  return {
    year, total, wegeUsed, fahrt, oepnv, byCat, employed, pausch, effective,
    saving: [r2(effective * marginal[0]), r2(effective * marginal[1])],
    missingReceipts: mine.filter((i) => !i.has_receipt && i.category !== 'fahrt' && i.category !== 'homeoffice' && i.category !== 'konto' && i.category !== 'telefon').length,
  };
}
