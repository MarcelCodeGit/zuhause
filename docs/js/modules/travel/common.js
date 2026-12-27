// Gemeinsame Bausteine des Preiswächters (Karten, Formular, Detailansicht).
import { h, icon, fmtPrice, fmtDate, todayISO, nightsBetween } from '../../ui.js';
import { placeLabel, AIRPORT_NAME } from './airports.js';

export const KINDS = {
  flight: { label: 'Flug', emoji: '✈️' },
  explore: { label: 'Überall hin', emoji: '🌍' },
  hotel: { label: 'Hotel', emoji: '🏨' },
  rental: { label: 'Ferienwohnung', emoji: '🏡' },
  villa: { label: 'Villa', emoji: '🏝️' },
};
// Preisquellen (müssen zu worker/src/sources/index.mjs passen)
// Alle suchen mit deutschem Markt. Booking.com, Expedia & Co. stecken in „Google Hotels“:
// Google vergleicht aus Deutschland alle diese Portale und nennt das günstigste.
export const SOURCES = {
  google_flights: { label: 'Google Flights', kinds: ['flight'] },
  skyscanner: { label: 'Skyscanner', kinds: ['flight'] },
  google_hotels: { label: 'Google Hotels', kinds: ['hotel', 'rental', 'villa'] },
  airbnb: { label: 'Airbnb', kinds: ['hotel', 'rental', 'villa'] },
  google_explore: { label: 'Google Flights (Entdecken)', kinds: ['explore'] },
  google_calendar: { label: 'Google Flights (flexibel)', kinds: ['flight'], auto: true }, // nur bei flexiblen Daten
};
// Neue Wächter: nur noch Flüge (Unterkünfte schwanken zu stark – dafür gibt es Links zu Booking & Airbnb)
export const NEW_KINDS = ['flight', 'explore'];
export const NIGHTS = [[0, 'nur Hinflug'], ...Array.from({ length: 21 }, (_, i) => i + 1).map((n) => [n, n === 1 ? '1 Nacht' : `${n} Nächte`])];
export const MAX_SPAN = 5; // höchstens so viele Nächte Unterschied (wie worker/src/sources/calendar.mjs)
export const nightsText = (f) => (!f?.nights ? 'nur Hinflug' : f.nights_max > f.nights ? `${f.nights}–${f.nights_max} Nächte` : f.nights === 1 ? '1 Nacht' : `${f.nights} Nächte`);
// Flughäfen × Reiselängen: So viele Kalender gibt es, pro Prüfung werden 1 (ab 5: 2) geholt
export function flexPlan(p) {
  const count = (v) => new Set(String(v || '').toUpperCase().match(/[A-Z]{3}/g) || []).size || 1;
  const lengths = p.flex?.nights_max > p.flex?.nights ? p.flex.nights_max - p.flex.nights + 1 : 1;
  const combos = count(p.from) * count(p.to) * lengths;
  return { combos, perCheck: lengths > 1 && combos > 4 ? 2 : 1 };
}
// „Wie genau suchen?“ (wie worker/src/sources/calendar.mjs): Stunden, Kalender, Skyscanner-Termine, Puffer für Kofferabfragen
export const PRECISION = { save: { label: 'Sparsam', h: 72, cal: 1, sky: 1, bag: 4 }, normal: { label: 'Normal', h: 72, cal: 2, sky: 2, bag: 5 }, deep: { label: 'Gründlich', h: 48, cal: 2, sky: 3, bag: 8 } };
export const PLAN_LIMIT = 235; // von 250, Rest: Reserve und Date-Ideen
export const LINK_COST = 15;
export const DEST_COST = 55;
export const travellers = (w) => (Number(w.params?.adults) || 1) + (Number(w.params?.children) || 0);
// „206 € pro Person“ – Vergleichsportale zeigen oft den Preis für eine Person, die App den für alle
export const perPerson = (w, price) => (price != null && travellers(w) > 1 ? `${fmtPrice(Math.round(Number(price) / travellers(w)), w.currency)} pro Person` : null);
export const BAGS = [[0, 'Kleines Handgepäck'], [1, 'Trolley für jeden']];
export const DEFAULT_SOURCES = {
  flight: ['google_flights', 'skyscanner'],
  explore: ['google_explore'],
  hotel: ['google_hotels'],
  rental: ['google_hotels', 'airbnb'],
  villa: ['google_hotels', 'airbnb'],
};
export const INTERVALS = [[6, 'alle 6 Stunden'], [12, 'alle 12 Stunden'], [24, '1× am Tag'], [48, 'alle 2 Tage'], [72, 'alle 3 Tage']];
export const FREE_SEARCHES = 250;
export const WORKER_EVERY_H = 3;
export const STOPS = [[0, 'Egal'], [1, 'Nur direkt'], [2, 'Max. 1 Stopp']];
export const STOPS_ORDER = [[1, 'Nur direkt'], [2, 'Max. 1'], [0, 'Egal']];
export const checkedChoices = (n) => [[0, 'Keiner'], [1, 'Einer'], ...(n > 1 ? [[n, n === 2 ? 'Für beide' : 'Für alle']] : [])];
export const RATINGS = [[0, 'Egal'], [7, '3,5+'], [8, '4,0+'], [9, '4,5+']];
export const DURATIONS = [['weekend', 'Wochenende'], ['week', '1 Woche'], ['two_weeks', '2 Wochen']];
export const INTERESTS = [['popular', 'Beliebt'], ['beach', 'Strand'], ['outdoors', 'Natur'], ['museums', 'Kultur'], ['history', 'Geschichte'], ['ski', 'Ski']];
export const MAX_HOURS = [[0, 'egal'], [2, 'bis 2 Std.'], [3, 'bis 3 Std.'], [4, 'bis 4 Std.'], [6, 'bis 6 Std.'], [8, 'bis 8 Std.'], [12, 'bis 12 Std.'], [16, 'bis 16 Std.']];
export const FROM_HOURS = [[0, 'egal'], [5, '5 Uhr'], [6, '6 Uhr'], [7, '7 Uhr'], [8, '8 Uhr'], [9, '9 Uhr'], [10, '10 Uhr'], [12, '12 Uhr'], [14, '14 Uhr'], [16, '16 Uhr'], [18, '18 Uhr']];
export const TO_HOURS = [[24, 'egal'], [10, '10 Uhr'], [12, '12 Uhr'], [14, '14 Uhr'], [16, '16 Uhr'], [18, '18 Uhr'], [20, '20 Uhr'], [22, '22 Uhr']];

export const viaText = (via) => (!via ? '' : via === 'direkt beim Anbieter' ? 'direkt beim Anbieter' : `über ${via}`);
export const isStay = (kind) => kind === 'hotel' || kind === 'rental' || kind === 'villa';
export const safeLink = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : null);

// Welche Quellen nutzt ein Wächter? (alte Wächter ohne Auswahl: nur Google)
export function sourcesOf(w) {
  if (w.kind === 'flight' && w.params?.flex) return ['google_calendar', ...(Array.isArray(w.params?.sources) && w.params.sources.includes('skyscanner') ? ['skyscanner'] : [])];
  const fits = (id) => SOURCES[id]?.kinds.includes(w.kind) && !SOURCES[id].auto;
  const list = Array.isArray(w.params?.sources) ? [...new Set(w.params.sources.filter(fits))] : [];
  return list.length ? list : [...(DEFAULT_SOURCES[w.kind] || ['google_hotels']).slice(0, 1)];
}
export const checksPerMonth = (hours) => Math.ceil(720 / Math.max(WORKER_EVERY_H, hours || 24));
// Flexible Daten: Kalender + genaue Prüfung des besten Termins = 2 Suchen
export const searchesPerCheck = (w) => {
  const pr = w.kind === 'flight' && w.params?.flex ? PRECISION[w.params.precision] : null;
  return pr ? Math.min(pr.cal, flexPlan(w.params).combos) + 1 + (sourcesOf(w).includes('skyscanner') ? pr.sky : 0) : oldPerCheck(w);
};
const oldPerCheck = (w) => (w.kind === 'flight' && w.params?.flex ? flexPlan(w.params).perCheck + sourcesOf(w).length : sourcesOf(w).length);
export const searchesPerMonth = (w) => checksPerMonth(w.check_every_hours) * searchesPerCheck(w)
  + (w.kind === 'flight' && w.params?.flex && w.params.checked > 0 ? PRECISION[w.params.precision]?.bag || 5 : 0);
// Was passt noch rein? free = freie Suchen
export function roomText(free) {
  if (free < 0) return 'Zu viel geplant. Pausiert ein Reiseziel oder stellt es auf „Sparsam“.';
  if (free < LINK_COST) return 'Voll verplant, mehr passt diesen Monat nicht.';
  const a = Math.floor(free / DEST_COST); const b = Math.floor((free - a * DEST_COST) / LINK_COST);
  const t = [a ? (a === 1 ? 'ein Reiseziel' : `${a} Reiseziele`) : null, b ? (b === 1 ? 'einen Flug per Link' : `${b} Flüge per Link`) : null].filter(Boolean).join(' und ');
  return `Noch Platz für ${t}.`;
}

// "Überall hin": wählbare Monate (Google schaut höchstens etwa 6 Monate voraus)
export function monthChoices(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth() + (now.getDate() > 20 ? 1 : 0), 1);
  const fmt = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' });
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
    return [`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, fmt.format(d)];
  });
}
export function lastDayOfMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m, 0));
  return d.toISOString().slice(0, 10);
}
export function monthText(p) {
  if (!p.ym) return 'nächste 6 Monate';
  const [y, m] = p.ym.split('-').map(Number);
  return new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
}

// Reisedatum vorbei? Dann gehört der Wächter ins Archiv.
export function isPast(w) {
  const p = w.params || {};
  const today = todayISO(0);
  if (w.kind === 'explore') return Boolean(p.until) && p.until < today;
  if (w.kind === 'flight' && p.flex) return Boolean(p.flex.end) && p.flex.end <= today;
  const start = w.kind === 'flight' ? p.outbound : p.checkin;
  return Boolean(start) && start <= today;
}

export function dayRange(a, b) {
  if (!a) return '';
  if (!b) return fmtDate(a, { year: false });
  const [, ma] = a.split('-');
  const [, mb] = b.split('-');
  return ma === mb ? `${a.slice(8, 10)}.–${fmtDate(b, { year: false })}` : `${fmtDate(a, { year: false })} – ${fmtDate(b, { year: false })}`;
}

export function subtitle(w) {
  const p = w.params || {};
  const people = [p.adults ? `${p.adults} Erw.` : null, p.children ? `${p.children} Kind${p.children > 1 ? 'er' : ''}` : null].filter(Boolean).join(', ');
  if (w.kind === 'flight') {
    const dates = p.flex
      ? `flexibel ${fmtDate(p.flex.start, { year: false })} – ${fmtDate(p.flex.end)}, ${nightsText(p.flex)}`
      : p.return ? `${fmtDate(p.outbound, { year: false })} – ${fmtDate(p.return)}` : `${fmtDate(p.outbound)} (nur Hinflug)`;
    const stops = { 1: 'nur direkt', 2: 'max. 1 Stopp' }[p.stops] || null;
    const n = (Number(p.adults) || 1) + (Number(p.children) || 0);
    const bags = [p.bags > 0 ? 'Trolley für jeden' : null, p.checked > 0 ? (p.checked >= n ? (n === 1 ? 'mit Koffer' : 'Koffer für alle') : p.checked === 1 ? 'ein Koffer' : `${p.checked} Koffer`) : null].filter(Boolean).join(' · ') || null;
    return [`${placeLabel(p.from)} → ${placeLabel(p.to)}`, dates, people, stops, bags, ...flightFilterTexts(p)].filter(Boolean).join(' · ');
  }
  if (w.kind === 'explore') {
    const duration = Object.fromEntries(DURATIONS)[p.duration] || '1 Woche';
    const interest = p.interest && p.interest !== 'popular' ? Object.fromEntries(INTERESTS)[p.interest] : null;
    const stops = { 1: 'nur direkt', 2: 'max. 1 Stopp' }[p.stops] || null;
    const hours = p.max_hours ? `Flug bis ${p.max_hours} Std.` : null;
    return [`ab ${placeLabel(p.from)}`, monthText(p), duration, interest, people, stops, hours].filter(Boolean).join(' · ');
  }
  const nights = nightsBetween(p.checkin, p.checkout);
  const rating = { 7: 'ab 3,5 ★', 8: 'ab 4,0 ★', 9: 'ab 4,5 ★' }[p.min_rating] || null;
  const rooms = p.bedrooms ? `≥ ${p.bedrooms} Schlafzimmer` : null;
  const extras = [p.pool ? 'Pool' : null, p.aircon ? 'Klimaanlage' : null, p.free_cancel ? 'kostenlos stornierbar' : null];
  return [p.destination, `${fmtDate(p.checkin, { year: false })} – ${fmtDate(p.checkout)} (${nights} ${nights === 1 ? 'Nacht' : 'Nächte'})`, people, rating, rooms, ...extras].filter(Boolean).join(' · ');
}

function flightFilterTexts(p) {
  const win = (from, to, label) => {
    const a = Number.isInteger(from) && from > 0 ? from : null;
    const b = Number.isInteger(to) && to < 24 ? to : null;
    if (a == null && b == null) return null;
    if (a != null && b != null) return `${label} ${a}–${b} Uhr`;
    return a != null ? `${label} ab ${a} Uhr` : `${label} bis ${b} Uhr`;
  };
  return [
    win(p.out_from, p.out_to, 'Hinflug'),
    p.return || p.flex?.nights ? win(p.back_from, p.back_to, 'Rückflug') : null,
    p.max_hours ? `max. ${p.max_hours} Std. Flug` : null,
  ];
}

// Googles Einschätzung zum Flugpreis
export function insightBox(w) {
  const i = w.last_result?.insight;
  if (!i || (!i.level && !i.low)) return null;
  const label = { low: 'Preis gerade niedrig', typical: 'Preis im üblichen Bereich', high: 'Preis gerade hoch' }[i.level];
  const range = i.low && i.high ? `üblich ${fmtPrice(i.low, w.currency)}–${fmtPrice(i.high, w.currency)}` : null;
  return h('div', { class: `insight ${i.level || ''}` },
    h('span', { class: 'i-dot', 'aria-hidden': 'true' }),
    h('span', {}, h('b', { text: 'Google: ' }), [label, range].filter(Boolean).join(' · ')));
}

// Ziele von "Überall hin"
export function destinationList(w, limit = 8) {
  const list = Array.isArray(w.last_result?.destinations) ? w.last_result.destinations : [];
  if (!list.length) return null;
  const rows = list.slice(0, limit).map((d) => {
    const deal = Number(d.price) <= Number(w.threshold);
    const content = [
      h('span', { class: 'd-main' },
        h('span', { class: 'd-name', text: d.name }),
        h('span', { class: 'd-sub', text: [
          d.country,
          d.start ? dayRange(d.start, d.end) : null,
          d.stops === 0 ? 'direkt' : d.stops ? `${d.stops} Stopp${d.stops > 1 ? 's' : ''}` : null,
          d.hotel ? `Hotel ab ${fmtPrice(d.hotel, w.currency)}/Nacht` : null,
        ].filter(Boolean).join(' · ') })),
      h('span', { class: `d-price${deal ? ' deal' : ''}`, text: fmtPrice(d.price, w.currency) }),
      safeLink(d.link) ? icon('external') : null,
    ];
    return safeLink(d.link)
      ? h('a', { class: 'dest-row', role: 'listitem', href: d.link, target: '_blank', rel: 'noopener noreferrer' }, content)
      : h('div', { class: 'dest-row', role: 'listitem' }, content);
  });
  return h('div', { class: 'dest-list', role: 'list', 'aria-label': 'Günstigste Ziele' }, rows);
}

// Text zum Teilen eines Angebots
export function offerText(w) {
  const r = w.last_result || {};
  const price = w.last_price != null ? fmtPrice(w.last_price, w.currency) : null;
  const src = r.source && SOURCES[r.source] ? SOURCES[r.source].label : '';
  return [
    `${KINDS[w.kind]?.emoji || '🔔'} ${w.title}${price ? `: ${price}` : ''}`,
    r.title ? `${r.title}${src ? ` (${src}${r.via ? ` ${viaText(r.via)}` : ''})` : ''}` : null,
    r.detail || null,
    subtitle(w),
  ].filter(Boolean).join('\n');
}

export function clampInt(value, min, max, fallback) {
  const n = parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

// ---------- Version 1.4: flexible Daten, Unterkunft-Links ----------
// Reisedaten eines Flugs: feste Daten oder der günstigste Termin aus dem Kalender
export function tripDates(w) {
  const p = w.params || {};
  if (p.flex) {
    const b = w.last_result?.best_dates;
    return b?.o ? { start: b.o, end: b.r || null } : null;
  }
  return p.outbound ? { start: p.outbound, end: p.return || null } : null;
}

// Ort für Unterkünfte/Entdecken aus dem Flughafen: „Heraklion (Kreta)“ → „Kreta“, „Teneriffa Süd“ → „Teneriffa“
export function placeOfAirport(code) {
  const name = AIRPORT_NAME[String(code || '').toUpperCase()] || '';
  if (!name) return '';
  const inner = name.match(/\(([^)]+)\)/);
  if (inner) return inner[1];
  return name.replace(/\s+(Süd|Nord|Heathrow|Gatwick|Stansted|JFK|Newark|Haneda)$/, '').replace(/\/.*$/, '').trim();
}
export const destinationOf = (w) => placeOfAirport(String(w.params?.to || '').split(',')[0]);

export function flightsUrl(from, to, o, r) {
  const q = `Flights from ${from} to ${to} on ${o}${r ? ` through ${r}` : ' one way'}`;
  return `https://www.google.com/travel/flights?hl=de&gl=de&curr=EUR&q=${encodeURIComponent(q)}`;
}

// Dieselbe Reise bei Skyscanner öffnen
export function skyscannerUrl({ from, to, o, r }, p = {}) {
  const d = (iso) => iso.slice(2).replace(/-/g, '');
  const q = new URLSearchParams({ adultsv2: String(p.adults || 1), cabinclass: 'economy', childrenv2: Array.from({ length: p.children || 0 }, () => 8).join('|'), rtn: r ? '1' : '0', preferdirects: String(String(p.stops) === '1') });
  return `https://www.skyscanner.de/transport/fluge/${from.toLowerCase()}/${to.toLowerCase()}/${d(o)}/${r ? `${d(r)}/` : ''}?${q}`;
}
// Günstigster gefundener Termin samt Flughäfen
export function foundTrip(w) {
  const r = w.last_result || {}; const p = w.params || {};
  const t = r.trip || {}; const d = tripDates(w);
  const route = String(r.best_dates?.route || '').split('-');
  const one = (v) => String(v || '').split(',')[0];
  const from = t.from || route[0] || one(p.from); const to = t.to || route[1] || one(p.to);
  return d?.start && from && to ? { ...t, from, to, o: t.o || d.start, r: t.o ? t.r : d.end } : null;
}
export const longDay = (iso) => new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'long' }).format(new Date(`${iso}T12:00:00`)).replace('.,', ',');
export const tripText = (o, r) => { if (!r) return `${longDay(o)}, nur Hinflug`; const n = nightsBetween(o, r); return `${longDay(o)} bis ${longDay(r)}, ${n} ${n === 1 ? 'Nacht' : 'Nächte'}`; };
export const orPlaces = (codes) => { const l = String(codes || '').split(',').filter(Boolean).map((c) => AIRPORT_NAME[c] || c); return l.length > 1 ? `${l.slice(0, -1).join(', ')} oder ${l.at(-1)}` : l[0] || ''; };
// „München nach Madeira“ oder bei mehreren Abflughäfen „Madeira im Mai“
export function flightTitle(p) {
  const f = String(p.from || '').split(',').filter(Boolean); const t = orPlaces(p.to) || 'Ziel';
  if (f.length === 1) return `${orPlaces(f[0])} nach ${t}`.slice(0, 80);
  const mon = (iso) => new Intl.DateTimeFormat('de-DE', { month: 'long' }).format(new Date(`${iso}T12:00:00`));
  const a = p.flex ? p.flex.start : p.outbound; const b = p.flex ? p.flex.end : a;
  return `${t}${!a || !b ? '' : mon(a) === mon(b) ? ` im ${mon(a)}` : ` ${mon(a)} bis ${mon(b)}`}`.slice(0, 80);
}
// Automatische Namen aus Versionen vor 2.6 („MUC/STR → Madeira“) werden nur schöner angezeigt
export const oldFlightTitle = (p) => `${placeLabel(p.from)} → ${placeLabel(p.to)}`;
export const niceTitle = (w) => (w.kind === 'flight' && w.params?.to && w.title === oldFlightTitle(w.params) ? flightTitle(w.params) : w.title);
// Koffertext: { chip, price } – price = Betrag, der im Gesamtpreis steckt
export function bagText(w) {
  const b = w.last_result?.bag;
  if (!(w.params?.checked > 0) || !b) return { chip: null, extra: 0 };
  if (b.state === 'free') return { chip: 'Koffer inklusive', extra: 0 };
  if (b.state === 'fee') return { chip: null, extra: b.fee * (b.count || 1), note: `+ ca. ${fmtPrice(b.fee, w.currency)} je Koffer` };
  return { chip: b.state === 'none' ? 'ohne Koffer' : 'Koffer unbekannt', extra: 0 };
}

// Unterkünfte für genau diese Reisetage (kostet keine Suche)
export function stayLinks(w) {
  const dates = tripDates(w);
  const place = destinationOf(w);
  if (!dates?.end || !place) return null;
  const p = w.params || {};
  const adults = p.adults || 2;
  const children = p.children || 0;
  const booking = `https://www.booking.com/searchresults.de.html?ss=${encodeURIComponent(place)}&checkin=${dates.start}&checkout=${dates.end}&group_adults=${adults}&group_children=${children}&no_rooms=1`;
  const airbnb = `https://www.airbnb.de/s/${encodeURIComponent(place)}/homes?checkin=${dates.start}&checkout=${dates.end}&adults=${adults}${children ? `&children=${children}` : ''}`;
  return h('div', { class: 'stay-links' },
    h('div', { class: 'section-title', text: `Unterkunft in ${place}, ${dayRange(dates.start, dates.end)}` }),
    h('div', { class: 'row-btns' },
      h('a', { class: 'btn small secondary', href: booking, target: '_blank', rel: 'noopener noreferrer' }, '🏨 Booking.com', icon('external')),
      h('a', { class: 'btn small secondary', href: airbnb, target: '_blank', rel: 'noopener noreferrer' }, '🏡 Airbnb', icon('external'))));
}

// Preise je Abflugtag (flexible Daten): günstigster Wert pro Tag über alle Strecken
export function calendarDays(w) {
  const cal = w.last_result?.calendar;
  if (!cal || typeof cal !== 'object') return [];
  const today = todayISO(0);
  const byDay = new Map();
  for (const [key, v] of Object.entries(cal)) {
    const route = key.split(':')[0]; // „MUC-FNC:8“ = 8 Nächte
    for (const e of v?.prices || []) {
      if (!e?.o || e.o <= today || typeof e.p !== 'number') continue;
      const prev = byDay.get(e.o);
      if (!prev || e.p < prev.p) byDay.set(e.o, { ...e, route });
    }
  }
  return [...byDay.values()].sort((a, b) => (a.o < b.o ? -1 : 1));
}
