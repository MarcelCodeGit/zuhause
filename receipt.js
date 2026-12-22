// Kassenbon / Rechnung aus OCR-Text lesen: Betrag, Datum, Händler, passende Kostenart (nur Vorschlag)

const AMOUNT = /(?<![\d.,])(\d{1,3}(?:[.\s]\d{3})*|\d+)[,.](\d{2})(?!\d)/g;
const TOTAL_WORDS = /(gesamt|summe|zu zahlen|total|endbetrag|rechnungsbetrag|betrag|zahlbetrag|bar|ec[- ]?karte|kartenzahlung|girocard|visa|mastercard)/i;
const STRONG_TOTAL = /(gesamt|summe|zu zahlen|total|endbetrag|rechnungsbetrag|zahlbetrag)/i;
const NOT_TOTAL = /(mwst|ust|steuer|netto|rückgeld|gegeben|zurück|rabatt|pfand)/i;

const toNum = (int, dec) => Number(`${int.replace(/[.\s]/g, '')}.${dec}`);

export function parseReceipt(text, { today = new Date().toISOString().slice(0, 10) } = {}) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  // Betrag
  const cands = [];
  lines.forEach((line, i) => {
    for (const m of line.matchAll(AMOUNT)) {
      const v = toNum(m[1], m[2]);
      if (!(v > 0 && v < 100000)) continue;
      let score = 0;
      if (STRONG_TOTAL.test(line)) score += 3; else if (TOTAL_WORDS.test(line)) score += 1;
      if (NOT_TOTAL.test(line)) score -= 3;
      if (/€|eur/i.test(line)) score += 0.5;
      cands.push({ v, score, i });
    }
  });
  let amount = null;
  if (cands.length) {
    const best = cands.slice().sort((a, b) => b.score - a.score || b.v - a.v)[0];
    amount = best.score > 0 ? best.v : Math.max(...cands.filter((c) => c.score >= 0).map((c) => c.v), 0) || null;
  }
  // Datum
  let day = null;
  const [ty] = today.split('-').map(Number);
  for (const line of lines) {
    let m = line.match(/(?<!\d)(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})(?!\d)/);
    let y; let mo; let d;
    if (m) { d = +m[1]; mo = +m[2]; y = +m[3]; if (y < 100) y += 2000; }
    else if ((m = line.match(/(?<!\d)(20\d{2})-(\d{2})-(\d{2})(?!\d)/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    if (m && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y >= ty - 7 && y <= ty) {
      const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (iso <= today) { day = iso; break; }
    }
  }
  // Händler: erste Zeile mit genug Buchstaben, die nicht nach Adresse/Datum/Beleg aussieht
  const merchantLine = lines.slice(0, 6).find((l) => (l.match(/[a-zäöüß]/gi) || []).length >= 3
    && !/^(datum|uhrzeit|beleg|bon|kasse|tel|fax|www|ust|st\.?-?nr|steuer)/i.test(l) && !/\d{5}\s/.test(l) && !/str(\.|aße)/i.test(l));
  const merchant = merchantLine ? merchantLine.replace(/[^\p{L}\d&.\-' ]/gu, '').trim().slice(0, 60) : '';
  return { amount, day, merchant, category: suggestCategory(text) };
}

const RULES = [
  ['semester', /(studierendenwerk|studentenwerk|semesterbeitrag|rückmeldung|universität|hochschule|studiengebühr|prüfungsgebühr|promotionsgebühr)/i],
  ['reisen', /(hotel|übernachtung|hostel|tagungsgebühr|konferenz|kongress|congress|summer school|airbnb|booking\.com|teilnahmegebühr)/i],
  ['oepnv', /(deutschlandticket|semesterticket|monatskarte|ding|swu|mvv|vvs|abo-?ticket)/i],
  ['arbeitsmittel', /(media ?markt|saturn|apple|cyberport|alternate|notebook|laptop|monitor|tastatur|maus|drucker|software|microsoft|lenovo|dell|tablet|ipad|headset|ssd|usb)/i],
  ['literatur', /(thalia|hugendubel|osiander|mayersche|buchhandlung|fachbuch|springer|copy|kopie|druck|bindung|papier|schreibwaren|mcpaper|toner|patrone)/i],
  ['mitglied', /(mitgliedsbeitrag|mitgliedschaft|gesellschaft für|verband|gewerkschaft|verein)/i],
  ['bewerbung', /(bewerbungsfoto|passbild|fotostudio|bewerbungsmappe)/i],
];
export function suggestCategory(text) {
  for (const [cat, re] of RULES) if (re.test(text || '')) return cat;
  return 'sonstiges';
}

// Welches Feld der Kostenart bekommt den Betrag?
export function prefillMeta(category, amount, text = '') {
  if (amount == null) return {};
  switch (category) {
    case 'arbeitsmittel': return { price: amount, kind: /(media ?markt|saturn|apple|notebook|laptop|tablet|ipad|software|microsoft|lenovo|dell|monitor|drucker)/i.test(text) ? 'computer' : 'other', share: 100 };
    case 'reisen': return /(hotel|übernachtung|hostel|airbnb|booking)/i.test(text) ? { hotel: amount } : /(gebühr|konferenz|kongress|summer school)/i.test(text) ? { fees: amount } : { tickets: amount };
    case 'bewerbung': return { other: amount };
    default: return { amount };
  }
}
