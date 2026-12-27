// Häufige Flughäfen (IATA-Code – Name) als Eingabehilfe.
// Andere Codes kann man trotzdem direkt eintippen, z. B. "BGY".
export const AIRPORTS = [
  // Deutschland, Österreich, Schweiz
  ['FRA', 'Frankfurt'], ['MUC', 'München'], ['BER', 'Berlin'], ['HAM', 'Hamburg'], ['DUS', 'Düsseldorf'],
  ['CGN', 'Köln/Bonn'], ['STR', 'Stuttgart'], ['HAJ', 'Hannover'], ['NUE', 'Nürnberg'], ['LEJ', 'Leipzig/Halle'],
  ['DRS', 'Dresden'], ['BRE', 'Bremen'], ['DTM', 'Dortmund'], ['FMM', 'Memmingen'], ['HHN', 'Frankfurt-Hahn'],
  ['FKB', 'Karlsruhe/Baden-Baden'], ['PAD', 'Paderborn'], ['FMO', 'Münster/Osnabrück'], ['SCN', 'Saarbrücken'],
  ['NRN', 'Weeze'], ['FDH', 'Friedrichshafen'], ['BSL', 'Basel/Mulhouse'], ['ZRH', 'Zürich'], ['GVA', 'Genf'],
  ['VIE', 'Wien'], ['SZG', 'Salzburg'], ['INN', 'Innsbruck'], ['LUX', 'Luxemburg'],
  // Spanien & Inseln
  ['PMI', 'Palma de Mallorca'], ['IBZ', 'Ibiza'], ['MAH', 'Menorca'], ['AGP', 'Málaga'], ['ALC', 'Alicante'],
  ['VLC', 'Valencia'], ['BCN', 'Barcelona'], ['MAD', 'Madrid'], ['SVQ', 'Sevilla'], ['LPA', 'Gran Canaria'],
  ['TFS', 'Teneriffa Süd'], ['TFN', 'Teneriffa Nord'], ['ACE', 'Lanzarote'], ['FUE', 'Fuerteventura'], ['SPC', 'La Palma'],
  // Portugal
  ['LIS', 'Lissabon'], ['OPO', 'Porto'], ['FAO', 'Faro (Algarve)'], ['FNC', 'Madeira'], ['PDL', 'Azoren (Ponta Delgada)'],
  // Italien, Malta
  ['FCO', 'Rom'], ['NAP', 'Neapel'], ['VCE', 'Venedig'], ['MXP', 'Mailand'], ['BLQ', 'Bologna'], ['FLR', 'Florenz'],
  ['PSA', 'Pisa'], ['CTA', 'Catania (Sizilien)'], ['PMO', 'Palermo (Sizilien)'], ['OLB', 'Olbia (Sardinien)'],
  ['CAG', 'Cagliari (Sardinien)'], ['BRI', 'Bari'], ['MLA', 'Malta'],
  // Frankreich & Benelux
  ['CDG', 'Paris'], ['NCE', 'Nizza'], ['MRS', 'Marseille'], ['BIA', 'Biarritz'], ['AMS', 'Amsterdam'], ['BRU', 'Brüssel'],
  // Griechenland, Zypern, Türkei
  ['ATH', 'Athen'], ['HER', 'Heraklion (Kreta)'], ['CHQ', 'Chania (Kreta)'], ['RHO', 'Rhodos'], ['KGS', 'Kos'],
  ['CFU', 'Korfu'], ['JTR', 'Santorini'], ['JMK', 'Mykonos'], ['ZTH', 'Zakynthos'], ['SKG', 'Thessaloniki'],
  ['LCA', 'Larnaka'], ['PFO', 'Paphos'], ['AYT', 'Antalya'], ['DLM', 'Dalaman'], ['BJV', 'Bodrum'], ['IST', 'Istanbul'],
  // Kroatien, Balkan, Osteuropa
  ['SPU', 'Split'], ['DBV', 'Dubrovnik'], ['ZAD', 'Zadar'], ['PUY', 'Pula'], ['TIV', 'Tivat (Montenegro)'],
  ['PRG', 'Prag'], ['BUD', 'Budapest'], ['KRK', 'Krakau'],
  // Nord- & Westeuropa
  ['LHR', 'London Heathrow'], ['LGW', 'London Gatwick'], ['STN', 'London Stansted'], ['EDI', 'Edinburgh'], ['DUB', 'Dublin'],
  ['CPH', 'Kopenhagen'], ['ARN', 'Stockholm'], ['OSL', 'Oslo'], ['HEL', 'Helsinki'], ['KEF', 'Reykjavík'],
  // Fern
  ['HRG', 'Hurghada'], ['RMF', 'Marsa Alam'], ['SSH', 'Sharm el-Sheikh'], ['RAK', 'Marrakesch'], ['DXB', 'Dubai'],
  ['JFK', 'New York JFK'], ['EWR', 'New York Newark'], ['MIA', 'Miami'], ['LAX', 'Los Angeles'], ['SFO', 'San Francisco'],
  ['CUN', 'Cancún'], ['PUJ', 'Punta Cana'], ['BKK', 'Bangkok'], ['HKT', 'Phuket'], ['DPS', 'Bali'], ['SIN', 'Singapur'],
  ['MLE', 'Malediven'], ['MRU', 'Mauritius'], ['SEZ', 'Seychellen'], ['CPT', 'Kapstadt'], ['HND', 'Tokio Haneda'],
];

export const AIRPORT_NAME = Object.fromEntries(AIRPORTS);

// Eure Heimatflughäfen: bei neuen Flug- und „Überall hin“-Wächtern vorausgewählt.
// Google Flights sucht alle auf einmal (1 Suche), Skyscanner wechselt reihum.
export const HOME_AIRPORTS = ['MUC', 'STR', 'FMM', 'FDH'];

// "FRA, hhn" → "FRA,HHN"
export function cleanCodes(value) {
  return String(value || '')
    .toUpperCase()
    .split(/[\s,;/]+/)
    .map((c) => c.replace(/[^A-Z]/g, ''))
    .filter(Boolean)
    .join(',');
}

export function codesValid(value) {
  const codes = cleanCodes(value).split(',').filter(Boolean);
  return codes.length > 0 && codes.length <= 7 && codes.every((c) => /^[A-Z]{3}$/.test(c));
}

// „Madeira“, „Funchal (Madeira)“ oder „FNC“ → „FNC“
export function toCodes(value) {
  const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  return cleanCodes(String(value || '').split(/[,;/]+/).map((part) => {
    const t = part.trim();
    const inner = t.match(/\(([A-Z]{3})\)/);
    if (inner) return inner[1];
    if (/^[a-z]{3}$/i.test(t) && AIRPORT_NAME[t.toUpperCase()]) return t;
    const k = norm(t);
    if (k.length < 3) return t;
    const hit = AIRPORTS.find(([, name]) => norm(name) === k) || AIRPORTS.find(([, name]) => norm(name).startsWith(k)) || AIRPORTS.find(([, name]) => norm(name).includes(k));
    return hit ? hit[0] : t;
  }).join(','));
}

// Bis zu zwei Flughäfen mit Namen („München / Stuttgart“), mehr als kurze Codes („MUC/STR/FMM/FDH“)
export function placeLabel(codes) {
  const list = cleanCodes(codes).split(',').filter(Boolean);
  if (list.length > 2) return list.join('/');
  return list.map((c) => AIRPORT_NAME[c] || c).join(' / ');
}
