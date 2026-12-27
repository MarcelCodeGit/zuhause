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
  ['CDG', 'Paris'], ['NCE', 'Nizza'], ['MRS', 'Marseille'], ['AMS', 'Amsterdam'], ['BRU', 'Brüssel'],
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
  // Mehr Mitteleuropa
  ['GRZ', 'Graz'], ['LNZ', 'Linz'], ['KLU', 'Klagenfurt'], ['BRN', 'Bern'], ['BZO', 'Bozen'], ['BTS', 'Bratislava'], ['LJU', 'Ljubljana'],
  ['WAW', 'Warschau'], ['GDN', 'Danzig'], ['WRO', 'Breslau'], ['SXB', 'Straßburg'],
  // Mehr Spanien und Portugal
  ['BIO', 'Bilbao'], ['SCQ', 'Santiago de Compostela'], ['GRX', 'Granada'], ['XRY', 'Jerez'], ['LEI', 'Almería'], ['GRO', 'Girona'],
  ['SDR', 'Santander'], ['GMZ', 'La Gomera'], ['VDE', 'El Hierro'], ['PXO', 'Porto Santo'], ['TER', 'Terceira'],
  // Mehr Italien
  ['BGY', 'Bergamo'], ['VRN', 'Verona'], ['TSF', 'Treviso'], ['TRN', 'Turin'], ['GOA', 'Genua'], ['TRS', 'Triest'], ['RMI', 'Rimini'],
  ['AOI', 'Ancona'], ['PSR', 'Pescara'], ['PEG', 'Perugia'], ['BDS', 'Brindisi'], ['SUF', 'Lamezia Terme (Kalabrien)'], ['AHO', 'Alghero (Sardinien)'],
  ['TPS', 'Trapani (Sizilien)'], ['LMP', 'Lampedusa'],
  // Mehr Frankreich
  ['BIQ', 'Biarritz'], ['AJA', 'Ajaccio (Korsika)'], ['FSC', 'Figari (Korsika)'], ['CLY', 'Calvi (Korsika)'], ['BIA', 'Bastia (Korsika)'],
  ['BOD', 'Bordeaux'], ['LYS', 'Lyon'], ['NTE', 'Nantes'], ['TLS', 'Toulouse'], ['MPL', 'Montpellier'], ['BES', 'Brest (Bretagne)'],
  // Mehr Griechenland und Türkei
  ['EFL', 'Kefalonia'], ['PVK', 'Preveza'], ['KLX', 'Kalamata'], ['KVA', 'Kavala (Thasos)'], ['SMI', 'Samos'], ['MJT', 'Lesbos'], ['JSI', 'Skiathos'],
  ['AOK', 'Karpathos'], ['JNX', 'Naxos'], ['PAS', 'Paros'], ['MLO', 'Milos'], ['ADB', 'Izmir'], ['ASR', 'Kayseri (Kappadokien)'],
  ['NAV', 'Nevşehir (Kappadokien)'],
  // Mehr Balkan und Osteuropa
  ['ZAG', 'Zagreb'], ['RJK', 'Rijeka'], ['TGD', 'Podgorica'], ['TIA', 'Tirana'], ['OHD', 'Ohrid'], ['SKP', 'Skopje'], ['BEG', 'Belgrad'],
  ['SJJ', 'Sarajevo'], ['SOF', 'Sofia'], ['VAR', 'Warna'], ['BOJ', 'Burgas'], ['OTP', 'Bukarest'], ['VNO', 'Vilnius'], ['RIX', 'Riga'],
  ['TLL', 'Tallinn'], ['TBS', 'Tiflis'], ['EVN', 'Jerewan'],
  // Mehr Norden und Westen
  ['BGO', 'Bergen'], ['SVG', 'Stavanger'], ['TRD', 'Trondheim'], ['AES', 'Ålesund'], ['BOO', 'Bodø'], ['EVE', 'Harstad-Narvik (Lofoten)'],
  ['TOS', 'Tromsø'], ['ALF', 'Alta'], ['LYR', 'Spitzbergen'], ['RVN', 'Rovaniemi (Lappland)'], ['KTT', 'Kittilä (Lappland)'],
  ['KRN', 'Kiruna (Lappland)'], ['GOT', 'Göteborg'], ['BLL', 'Billund'], ['AAL', 'Aalborg'], ['FAE', 'Färöer'], ['AEY', 'Akureyri'],
  ['MAN', 'Manchester'], ['BRS', 'Bristol'], ['NCL', 'Newcastle'], ['GLA', 'Glasgow'], ['INV', 'Inverness'], ['BFS', 'Belfast'], ['SNN', 'Shannon'],
  ['ORK', 'Cork'], ['JER', 'Jersey'],
  // Mehr Afrika und Naher Osten
  ['NBE', 'Enfidha (Tunesien)'], ['TUN', 'Tunis'], ['DJE', 'Djerba'], ['AGA', 'Agadir'], ['ESU', 'Essaouira'], ['FEZ', 'Fès'], ['CMN', 'Casablanca'],
  ['CAI', 'Kairo'], ['LXR', 'Luxor'], ['AUH', 'Abu Dhabi'], ['DOH', 'Doha'], ['MCT', 'Maskat (Oman)'], ['AMM', 'Amman'], ['AQJ', 'Akaba'],
  ['TLV', 'Tel Aviv'], ['SID', 'Sal (Kap Verde)'], ['BVC', 'Boa Vista (Kap Verde)'], ['ZNZ', 'Sansibar'], ['JRO', 'Kilimandscharo'],
  ['NBO', 'Nairobi'], ['MBA', 'Mombasa'], ['WDH', 'Windhoek'], ['JNB', 'Johannesburg'], ['DUR', 'Durban'], ['VFA', 'Victoriafälle'],
  ['RUN', 'La Réunion'], ['TNR', 'Antananarivo (Madagaskar)'], ['NOS', 'Nosy Be'],
  // Mehr Amerika
  ['BOS', 'Boston'], ['ORD', 'Chicago'], ['IAD', 'Washington'], ['LAS', 'Las Vegas'], ['SEA', 'Seattle'], ['SAN', 'San Diego'], ['DEN', 'Denver'],
  ['MCO', 'Orlando'], ['EYW', 'Key West'], ['MSY', 'New Orleans'], ['SLC', 'Salt Lake City'], ['PHX', 'Phoenix'], ['HNL', 'Honolulu (Hawaii)'],
  ['OGG', 'Kahului (Maui)'], ['YYZ', 'Toronto'], ['YVR', 'Vancouver'], ['YUL', 'Montreal'], ['YYC', 'Calgary'], ['YHZ', 'Halifax'],
  ['MEX', 'Mexiko-Stadt'], ['HAV', 'Havanna'], ['VRA', 'Varadero'], ['MBJ', 'Montego Bay (Jamaika)'], ['POP', 'Puerto Plata'], ['BGI', 'Barbados'],
  ['CUR', 'Curaçao'], ['AUA', 'Aruba'], ['SJO', 'San José (Costa Rica)'], ['PTY', 'Panama-Stadt'], ['BOG', 'Bogotá'], ['CTG', 'Cartagena'],
  ['LIM', 'Lima'], ['CUZ', 'Cusco'], ['GPS', 'Baltra (Galápagos)'], ['UIO', 'Quito'], ['GIG', 'Rio de Janeiro'], ['GRU', 'São Paulo'],
  ['IGU', 'Foz do Iguaçu'], ['SSA', 'Salvador da Bahia'], ['EZE', 'Buenos Aires'], ['SCL', 'Santiago de Chile'], ['USH', 'Ushuaia'],
  // Mehr Asien und Ozeanien
  ['CMB', 'Colombo (Sri Lanka)'], ['DEL', 'Delhi'], ['BOM', 'Mumbai'], ['GOI', 'Goa'], ['KTM', 'Kathmandu'], ['HAN', 'Hanoi'],
  ['SGN', 'Ho-Chi-Minh-Stadt'], ['DAD', 'Da Nang'], ['PQC', 'Phu Quoc'], ['SAI', 'Siem Reap'], ['PNH', 'Phnom Penh'], ['CNX', 'Chiang Mai'],
  ['KBV', 'Krabi'], ['USM', 'Ko Samui'], ['KUL', 'Kuala Lumpur'], ['LGK', 'Langkawi'], ['LOP', 'Lombok'], ['CGK', 'Jakarta'], ['MNL', 'Manila'],
  ['CEB', 'Cebu'], ['PPS', 'Puerto Princesa (Palawan)'], ['HKG', 'Hongkong'], ['TPE', 'Taipeh'], ['PEK', 'Peking'], ['PVG', 'Shanghai'],
  ['ICN', 'Seoul'], ['KIX', 'Osaka (Kyoto)'], ['CTS', 'Sapporo'], ['OKA', 'Okinawa'], ['SYD', 'Sydney'], ['MEL', 'Melbourne'], ['BNE', 'Brisbane'],
  ['CNS', 'Cairns'], ['PER', 'Perth'], ['AKL', 'Auckland'], ['CHC', 'Christchurch'], ['ZQN', 'Queenstown'], ['NAN', 'Nadi (Fidschi)'],
  ['PPT', 'Papeete (Tahiti)'], ['BOB', 'Bora Bora'], ['TAS', 'Taschkent'], ['SKD', 'Samarkand'],
];

export const AIRPORT_NAME = Object.fromEntries(AIRPORTS);

// Eure Heimatflughäfen: bei neuen Flug- und „Überall hin“-Wächtern vorausgewählt.
// Google Flights sucht alle auf einmal (1 Suche), Skyscanner wechselt reihum.
export const HOME_AIRPORTS = ['MUC', 'STR', 'FMM', 'FDH'];

// Länder und Regionen → Flughafen, der am ehesten passt. Im Formular lässt er sich jederzeit ändern
export const REGIONS = 'Island KEF|Norwegen OSL|Schweden ARN|Finnland HEL|Dänemark CPH|Irland DUB|Schottland EDI|England LHR|London LHR|Nordirland BFS|Wales BRS|Niederlande AMS|Belgien BRU|Frankreich CDG|Bretagne BES|Provence MRS|Côte d\'Azur NCE|Normandie CDG|Portugal LIS|Algarve FAO|Funchal FNC|Spanien MAD|Andalusien AGP|Katalonien BCN|Baskenland BIO|Jakobsweg SCQ|Mallorca PMI|Balearen PMI|Kanaren TFS|Kanarische Inseln TFS|Teneriffa TFS|Azoren PDL|Italien FCO|Toskana FLR|Cinque Terre PSA|Amalfiküste NAP|Amalfi NAP|Capri NAP|Pompeji NAP|Apulien BRI|Kalabrien SUF|Sizilien CTA|Sardinien OLB|Korsika AJA|Dolomiten VRN|Gardasee VRN|Griechenland ATH|Kreta HER|Santorin JTR|Peloponnes KLX|Zypern LCA|Türkei AYT|Kappadokien ASR|Kroatien SPU|Istrien PUY|Montenegro TIV|Albanien TIA|Slowenien LJU|Serbien BEG|Bosnien SJJ|Bulgarien BOJ|Rumänien OTP|Transsilvanien OTP|Ungarn BUD|Tschechien PRG|Polen KRK|Baltikum RIX|Lettland RIX|Litauen VNO|Estland TLL|Georgien TBS|Armenien EVN|Usbekistan TAS|Lappland RVN|Lofoten EVE|Nordkap ALF|Spitzbergen LYR|Färöer FAE|Ägypten HRG|Rotes Meer HRG|Pyramiden CAI|Nil LXR|Marokko RAK|Sahara RAK|Tunesien NBE|Kapverden SID|Namibia WDH|Südafrika CPT|Krüger-Nationalpark JNB|Kenia NBO|Tansania JRO|Serengeti JRO|Kilimanjaro JRO|Madagaskar TNR|Oman MCT|Jordanien AMM|Petra AMM|Israel TLV|Jerusalem TLV|Katar DOH|USA JFK|New York JFK|Kalifornien LAX|Florida MIA|Hawaii HNL|Grand Canyon LAS|Yellowstone SLC|Yosemite SFO|Kanada YYZ|Niagarafälle YYZ|Rocky Mountains YYC|Mexiko CUN|Yucatán CUN|Karibik PUJ|Dominikanische Republik PUJ|Kuba HAV|Jamaika MBJ|Costa Rica SJO|Panama PTY|Kolumbien BOG|Peru LIM|Machu Picchu CUZ|Ecuador UIO|Galápagos GPS|Brasilien GIG|Rio GIG|Argentinien EZE|Patagonien USH|Antarktis USH|Chile SCL|Thailand BKK|Vietnam HAN|Kambodscha PNH|Angkor Wat SAI|Indonesien DPS|Malaysia KUL|Philippinen MNL|Japan HND|Tokio HND|Tokyo HND|Kyoto KIX|Südkorea ICN|Korea ICN|China PEK|Chinesische Mauer PEK|Taiwan TPE|Indien DEL|Taj Mahal DEL|Nepal KTM|Himalaya KTM|Mount Everest KTM|Sri Lanka CMB|Malediven MLE|Seychellen SEZ|Mauritius MRU|Réunion RUN|Australien SYD|Great Barrier Reef CNS|Neuseeland AKL|Fidschi NAN|Südsee PPT|Polynesien PPT|Tahiti PPT'.split('|').map((x) => [x.slice(0, -4), x.slice(-3)]);
// Namen vergleichbar machen: „Tromsø“ = „tromso“, „Sri Lanka“ = „srilanka“
const LETTERS = { ø: 'o', æ: 'ae', œ: 'oe', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i', ß: 'ss' };
export const nameKey = (s) => String(s || '').toLowerCase().replace(/[øæœłđðþıß]/g, (c) => LETTERS[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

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
  return cleanCodes(String(value || '').split(/[,;/]+/).map((part) => {
    const t = part.trim();
    const inner = t.match(/\(([A-Z]{3})\)/);
    if (inner) return inner[1];
    const k = nameKey(t);
    const base = (n) => n.replace(/\s*\(.*$/, ''); const region = (n) => n.match(/\(([^)]+)\)/)?.[1] || '';
    const exact = AIRPORTS.find(([, n]) => nameKey(n) === k) || AIRPORTS.find(([, n]) => nameKey(base(n)) === k) || AIRPORTS.find(([, n]) => nameKey(region(n)) === k);
    // Drei Buchstaben: groß geschrieben immer ein Code, sonst gewinnt der Ortsname („Goa“ ist nicht Genua)
    if (/^[a-z]{3}$/i.test(t) && AIRPORT_NAME[t.toUpperCase()] && (t === t.toUpperCase() || !exact)) return t;
    if (k.length < 3) return t;
    const land = REGIONS.find(([n]) => nameKey(n) === k);
    const hit = exact || (land ? [land[1]] : null) || AIRPORTS.find(([, n]) => nameKey(n).startsWith(k)) || AIRPORTS.find(([, n]) => nameKey(n).includes(k));
    return hit ? hit[0] : t;
  }).join(','));
}

// Bis zu zwei Flughäfen mit Namen („München / Stuttgart“), mehr als kurze Codes („MUC/STR/FMM/FDH“)
export function placeLabel(codes) {
  const list = cleanCodes(codes).split(',').filter(Boolean);
  if (list.length > 2) return list.join('/');
  return list.map((c) => AIRPORT_NAME[c] || c).join(' / ');
}

// Lage [Breite, Länge] für Weltkarte und „nächster Flughafen“ (Quelle: OurAirports, gemeinfrei)
export const AIRPORT_POS = {"FRA":[50.03,8.56],"MUC":[48.35,11.79],"BER":[52.36,13.5],"HAM":[53.63,9.99],"DUS":[51.29,6.77],"CGN":[50.87,7.14],"STR":[48.69,9.22],"HAJ":[52.46,9.69],"NUE":[49.5,11.08],"LEJ":[51.42,12.23],"DRS":[51.13,13.77],"BRE":[53.05,8.79],"DTM":[51.52,7.61],"FMM":[47.99,10.24],"HHN":[49.95,7.26],"FKB":[48.78,8.08],"PAD":[51.61,8.62],"FMO":[52.13,7.69],"SCN":[49.21,7.11],"NRN":[51.6,6.14],"FDH":[47.67,9.51],"BSL":[47.6,7.52],"ZRH":[47.46,8.55],"GVA":[46.24,6.11],"VIE":[48.11,16.57],"SZG":[47.79,13.0],"INN":[47.26,11.34],"LUX":[49.63,6.21],"PMI":[39.55,2.74],"IBZ":[38.87,1.37],"MAH":[39.86,4.22],"AGP":[36.68,-4.5],"ALC":[38.28,-0.56],"VLC":[39.49,-0.48],"BCN":[41.3,2.08],"MAD":[40.49,-3.57],"SVQ":[37.42,-5.89],"LPA":[27.93,-15.39],"TFS":[28.04,-16.57],"TFN":[28.48,-16.34],"ACE":[28.95,-13.61],"FUE":[28.45,-13.86],"SPC":[28.63,-17.76],"LIS":[38.78,-9.14],"OPO":[41.25,-8.68],"FAO":[37.02,-7.97],"FNC":[32.7,-16.77],"PDL":[37.74,-25.7],"FCO":[41.8,12.25],"NAP":[40.89,14.29],"VCE":[45.51,12.35],"MXP":[45.63,8.73],"BLQ":[44.54,11.29],"FLR":[43.81,11.2],"PSA":[43.68,10.39],"CTA":[37.47,15.07],"PMO":[38.18,13.09],"OLB":[40.9,9.52],"CAG":[39.25,9.05],"BRI":[41.14,16.76],"MLA":[35.85,14.49],"CDG":[49.01,2.55],"NCE":[43.66,7.22],"MRS":[43.44,5.21],"AMS":[52.31,4.76],"BRU":[50.9,4.48],"ATH":[37.94,23.94],"HER":[35.34,25.18],"CHQ":[35.53,24.15],"RHO":[36.41,28.09],"KGS":[36.79,27.09],"CFU":[39.6,19.91],"JTR":[36.4,25.48],"JMK":[37.44,25.35],"ZTH":[37.75,20.88],"SKG":[40.52,22.97],"LCA":[34.88,33.62],"PFO":[34.72,32.49],"AYT":[36.9,30.8],"DLM":[36.71,28.79],"BJV":[37.25,27.66],"IST":[41.27,28.73],"SPU":[43.54,16.3],"DBV":[42.56,18.27],"ZAD":[44.1,15.35],"PUY":[44.89,13.92],"TIV":[42.4,18.72],"PRG":[50.1,14.26],"BUD":[47.43,19.26],"KRK":[50.08,19.78],"LHR":[51.47,-0.46],"LGW":[51.15,-0.19],"STN":[51.88,0.23],"EDI":[55.95,-3.37],"DUB":[53.43,-6.26],"CPH":[55.62,12.66],"ARN":[59.65,17.93],"OSL":[60.19,11.1],"HEL":[60.32,24.96],"KEF":[63.99,-22.61],"HRG":[27.18,33.8],"RMF":[25.56,34.59],"SSH":[27.98,34.39],"RAK":[31.6,-8.04],"DXB":[25.25,55.37],"JFK":[40.64,-73.78],"EWR":[40.69,-74.17],"MIA":[25.8,-80.29],"LAX":[33.94,-118.41],"SFO":[37.62,-122.37],"CUN":[21.04,-86.87],"PUJ":[18.57,-68.36],"BKK":[13.68,100.75],"HKT":[8.11,98.32],"DPS":[-8.75,115.17],"SIN":[1.35,103.99],"MLE":[4.19,73.53],"MRU":[-20.43,57.68],"SEZ":[-4.67,55.52],"CPT":[-33.97,18.6],"HND":[35.55,139.79],"GRZ":[46.99,15.44],"LNZ":[48.24,14.19],"KLU":[46.64,14.34],"BRN":[46.91,7.5],"BZO":[46.46,11.33],"BTS":[48.17,17.21],"LJU":[46.22,14.46],"WAW":[52.17,20.97],"GDN":[54.38,18.47],"WRO":[51.1,16.88],"SXB":[48.54,7.63],"BIO":[43.3,-2.91],"SCQ":[42.9,-8.42],"GRX":[37.19,-3.78],"XRY":[36.74,-6.06],"LEI":[36.84,-2.37],"GRO":[41.9,2.76],"SDR":[43.43,-3.82],"GMZ":[28.03,-17.21],"VDE":[27.81,-17.89],"PXO":[33.07,-16.35],"TER":[38.76,-27.09],"BGY":[45.67,9.71],"VRN":[45.39,10.89],"TSF":[45.65,12.19],"TRN":[45.2,7.65],"GOA":[44.41,8.84],"TRS":[45.83,13.47],"RMI":[44.02,12.61],"AOI":[43.62,13.36],"PSR":[42.43,14.18],"PEG":[43.1,12.51],"BDS":[40.66,17.95],"SUF":[38.91,16.25],"AHO":[40.63,8.29],"TPS":[37.91,12.49],"LMP":[35.5,12.62],"BIQ":[43.47,-1.52],"AJA":[41.92,8.8],"FSC":[41.5,9.1],"CLY":[42.53,8.79],"BIA":[42.55,9.48],"BOD":[44.83,-0.72],"LYS":[45.73,5.09],"NTE":[47.15,-1.61],"TLS":[43.63,1.36],"MPL":[43.58,3.96],"BES":[48.45,-4.42],"EFL":[38.12,20.5],"PVK":[38.93,20.77],"KLX":[37.07,22.03],"KVA":[40.91,24.62],"SMI":[37.69,26.91],"MJT":[39.06,26.6],"JSI":[39.18,23.5],"AOK":[35.42,27.15],"JNX":[37.08,25.37],"PAS":[37.02,25.11],"MLO":[36.7,24.48],"ADB":[38.29,27.16],"ASR":[38.77,35.5],"NAV":[38.77,34.53],"ZAG":[45.74,16.07],"RJK":[45.22,14.57],"TGD":[42.36,19.25],"TIA":[41.41,19.72],"OHD":[41.18,20.74],"SKP":[41.96,21.62],"BEG":[44.82,20.31],"SJJ":[43.82,18.33],"SOF":[42.7,23.42],"VAR":[43.23,27.83],"BOJ":[42.57,27.52],"OTP":[44.57,26.1],"VNO":[54.63,25.29],"RIX":[56.92,23.97],"TLL":[59.41,24.83],"TBS":[41.67,44.95],"EVN":[40.15,44.4],"BGO":[60.29,5.22],"SVG":[58.88,5.64],"TRD":[63.46,10.92],"AES":[62.56,6.11],"BOO":[67.27,14.37],"EVE":[68.49,16.68],"TOS":[69.68,18.92],"ALF":[69.98,23.37],"LYR":[78.25,15.47],"RVN":[66.56,25.83],"KTT":[67.7,24.85],"KRN":[67.82,20.34],"GOT":[57.66,12.28],"BLL":[55.74,9.16],"AAL":[57.09,9.85],"FAE":[62.06,-7.28],"AEY":[65.66,-18.07],"MAN":[53.35,-2.28],"BRS":[51.38,-2.72],"NCL":[55.04,-1.69],"GLA":[55.87,-4.43],"INV":[57.54,-4.05],"BFS":[54.66,-6.22],"SNN":[52.7,-8.92],"ORK":[51.84,-8.49],"JER":[49.21,-2.2],"NBE":[36.08,10.44],"TUN":[36.85,10.23],"DJE":[33.88,10.78],"AGA":[30.32,-9.41],"ESU":[31.4,-9.68],"FEZ":[33.93,-4.98],"CMN":[33.37,-7.59],"CAI":[30.11,31.4],"LXR":[25.67,32.71],"AUH":[24.44,54.65],"DOH":[25.27,51.61],"MCT":[23.6,58.29],"AMM":[31.72,35.99],"AQJ":[29.61,35.02],"TLV":[32.01,34.89],"SID":[16.74,-22.95],"BVC":[16.14,-22.89],"ZNZ":[-6.22,39.22],"JRO":[-3.43,37.07],"NBO":[-1.32,36.93],"MBA":[-4.03,39.59],"WDH":[-22.48,17.47],"JNB":[-26.14,28.25],"DUR":[-29.61,31.12],"VFA":[-18.1,25.84],"RUN":[-20.89,55.52],"TNR":[-18.8,47.48],"NOS":[-13.31,48.31],"BOS":[42.36,-71.01],"ORD":[41.98,-87.9],"IAD":[38.94,-77.46],"LAS":[36.08,-115.15],"SEA":[47.45,-122.31],"SAN":[32.73,-117.19],"DEN":[39.86,-104.67],"MCO":[28.43,-81.31],"EYW":[24.56,-81.76],"MSY":[29.99,-90.26],"SLC":[40.79,-111.98],"PHX":[33.44,-112.01],"HNL":[21.32,-157.93],"OGG":[20.9,-156.43],"YYZ":[43.68,-79.63],"YVR":[49.19,-123.18],"YUL":[45.47,-73.74],"YYC":[51.12,-114.01],"YHZ":[44.88,-63.51],"MEX":[19.44,-99.07],"HAV":[22.99,-82.41],"VRA":[23.03,-81.44],"MBJ":[18.5,-77.91],"POP":[19.76,-70.57],"BGI":[13.07,-59.49],"CUR":[12.19,-68.96],"AUA":[12.5,-70.01],"SJO":[9.99,-84.21],"PTY":[9.07,-79.38],"BOG":[4.7,-74.15],"CTG":[10.44,-75.51],"LIM":[-12.02,-77.11],"CUZ":[-13.54,-71.94],"GPS":[-0.45,-90.27],"UIO":[-0.13,-78.35],"GIG":[-22.81,-43.25],"GRU":[-23.43,-46.47],"IGU":[-25.59,-54.49],"SSA":[-12.91,-38.32],"EZE":[-34.82,-58.54],"SCL":[-33.39,-70.79],"USH":[-54.84,-68.3],"CMB":[7.18,79.88],"DEL":[28.56,77.1],"BOM":[19.09,72.87],"GOI":[15.38,73.83],"KTM":[27.7,85.36],"HAN":[21.22,105.81],"SGN":[10.82,106.65],"DAD":[16.04,108.2],"PQC":[10.17,103.99],"SAI":[13.37,104.22],"PNH":[11.55,104.84],"CNX":[18.77,98.96],"KBV":[8.1,98.99],"USM":[9.55,100.06],"KUL":[2.75,101.71],"LGK":[6.33,99.73],"LOP":[-8.76,116.28],"CGK":[-6.13,106.66],"MNL":[14.51,121.02],"CEB":[10.31,123.98],"PPS":[9.74,118.76],"HKG":[22.31,113.91],"TPE":[25.08,121.23],"PEK":[40.08,116.6],"PVG":[31.14,121.81],"ICN":[37.47,126.45],"KIX":[34.43,135.24],"CTS":[42.77,141.69],"OKA":[26.19,127.64],"SYD":[-33.95,151.18],"MEL":[-37.67,144.84],"BNE":[-27.38,153.12],"CNS":[-16.88,145.75],"PER":[-31.94,115.97],"AKL":[-37.01,174.79],"CHC":[-43.49,172.53],"ZQN":[-45.02,168.75],"NAN":[-17.76,177.44],"PPT":[-17.55,-149.61],"BOB":[-16.44,-151.75],"TAS":[41.26,69.28],"SKD":[39.7,66.98]};
