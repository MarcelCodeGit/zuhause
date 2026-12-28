// Inhalte der Weltkarte: Orte, Wanderwege, Reisetipps und Bilder. Alles kostenlos und ohne Schlüssel im Browser.
// Orte: Wikidata (über QLever, ein schneller offener Spiegel der Uni Freiburg; Reserve: Wikidata selbst).
// Wege, Aussichtspunkte, Strände: OpenStreetMap (ebenfalls über QLever). Reisetipps: deutsches Wikivoyage.
// Bilder: Wikimedia Commons (ausgezeichnete zuerst), dazu Unsplash, Pexels, Pixabay über unsere eigene Funktion „place-photos“.
import { distanceKm } from './geo.js';

export const KM = [0, 10, 20, 30, 50, 100];
const QL = 'https://qlever.dev/api/wikidata';
const QL_OSM = 'https://qlever.dev/api/osm-planet';
const WDQS = 'https://query.wikidata.org/sparql';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const VOYAGE = 'https://de.wikivoyage.org/w/api.php';

// ---------- Arten von Orten (Wikidata-Klassen) ----------
const CLASSES = {
  schloss: 'Q23413 Q16560 Q751876 Q57821 Q57831 Q1785071', ruine: 'Q17715832 Q839954 Q109607', kirche: 'Q2977 Q163687 Q120560 Q16970 Q317557 Q44539 Q32815 Q34627 Q5393308 Q842402', kloster: 'Q44613 Q160742',
  museum: 'Q33506 Q207694 Q17431399', denkmal: 'Q4989906 Q5003624', turm: 'Q12518 Q1440300 Q200334 Q11303', leuchtturm: 'Q39715', bruecke: 'Q12280 Q1068842', platz: 'Q174782', buehne: 'Q153562 Q24354',
  park: 'Q22698 Q1107656 Q167346', freizeit: 'Q43501 Q2281788 Q194195 Q2416723 Q740326', altstadt: 'Q676050',
  berg: 'Q8502 Q8072 Q207326 Q133056', wasserfall: 'Q34038', see: 'Q23397 Q131681', quelle: 'Q124714 Q177380', hoehle: 'Q35509', schlucht: 'Q150784', kueste: 'Q107679 Q185113 Q39594 Q31615 Q45776', strand: 'Q40080', insel: 'Q23442 Q207524', natur: 'Q46169 Q179049 Q25391 Q35666',
  aussicht: 'Q6017969', sehenswert: 'Q570116',
};
const TOWNS = 'Q515 Q3957 Q532 Q1549591 Q747074 Q2074737 Q484170 Q262166 Q42744322 Q22865 Q667509 Q70208 Q13217644 Q486972 Q15284 Q5119 Q1637706 Q4946461 Q1093829 Q200250 Q174844 Q208511 Q51929311 Q108178728 Q925381 Q13218391 Q13218690';
// Hier auch die direkten Unterarten mitnehmen („Gletschersee“, „Wasserburg“ …)
const DEEP = 'Q23397 Q8502 Q40080 Q34038 Q23413 Q16560 Q35509 Q150784';
const KIND_OF = Object.fromEntries(Object.entries(CLASSES).flatMap(([k, l]) => l.split(' ').map((q) => [q, k])));
// Genaueres gewinnt: ein Wasserfall, der auch „Sehenswürdigkeit“ ist, bleibt ein Wasserfall
const ORDER = ['wasserfall', 'schlucht', 'hoehle', 'strand', 'aussicht', 'leuchtturm', 'schloss', 'berg', 'see', 'quelle', 'kueste', 'kloster', 'ruine', 'altstadt', 'kirche', 'insel', 'bruecke', 'turm', 'freizeit', 'park', 'natur', 'museum', 'buehne', 'platz', 'denkmal', 'sehenswert', 'ort'];
// Wie gern man so etwas als Ausflug und auf Bildern sieht
const WEIGHT = { wasserfall: 1.4, schlucht: 1.35, strand: 1.35, aussicht: 1.25, schloss: 1.35, berg: 1.15, see: 1.2, quelle: 1.1, kueste: 1.2, kloster: 1, ruine: 1, altstadt: 1.2, kirche: 0.9, insel: 1.1, bruecke: 0.9, turm: 0.85, hoehle: 1.05, leuchtturm: 1.15, freizeit: 0.85, park: 1.05, natur: 1.15, museum: 0.55, buehne: 0.6, platz: 0.8, denkmal: 0.75, sehenswert: 1.05, ort: 0.74 };
export const KIND_NAME = { wasserfall: 'Wasserfall', schlucht: 'Schlucht', strand: 'Strand', aussicht: 'Aussichtspunkt', schloss: 'Schloss oder Burg', berg: 'Berg', see: 'See', quelle: 'Quelle', kueste: 'Küste', kloster: 'Kloster', ruine: 'Ruine', altstadt: 'Altstadt', kirche: 'Kirche', insel: 'Insel', bruecke: 'Brücke', turm: 'Turm', hoehle: 'Höhle', leuchtturm: 'Leuchtturm', freizeit: 'Erlebnis', park: 'Park oder Garten', natur: 'Naturgebiet', museum: 'Museum', buehne: 'Bühne', platz: 'Platz', denkmal: 'Denkmal', sehenswert: 'Sehenswürdigkeit', ort: 'Ort' };
export const CATS = ['Alles', 'Wandern', 'Strand', 'Aussicht', 'Kultur', 'Erleben', 'Essen'];
const CAT_OF = { wasserfall: 'Wandern', schlucht: 'Wandern', natur: 'Wandern', berg: 'Aussicht', strand: 'Strand', kueste: 'Strand', see: 'Strand', aussicht: 'Aussicht', leuchtturm: 'Aussicht', turm: 'Aussicht', schloss: 'Kultur', kloster: 'Kultur', ruine: 'Kultur', altstadt: 'Kultur', kirche: 'Kultur', museum: 'Kultur', buehne: 'Kultur', platz: 'Kultur', denkmal: 'Kultur', bruecke: 'Kultur', hoehle: 'Erleben', freizeit: 'Erleben', park: 'Erleben', quelle: 'Erleben', insel: 'Erleben', sehenswert: 'Erleben' };

// ---------- Länder: Wikidata-Nummer → ISO-Kürzel, den Namen kennt der Browser ----------
const ISO = new Map('16CA 17JP 20NO 27IE 28HU 29ES 30US 31BE 32LU 33FI 34SE 35DK 36PL 37LT 38IT 39CH 40AT 41GR 43TR 45PT 77UY 79EG 96MX 114KE 115ET 117GH 142FR 145GB 148CN 155BR 159RU 183DE 184BY 189IS 191EE 211LV 212UA 213CZ 214SK 215SI 217MD 218RO 219BG 221MK 222AL 223GL 224HR 225BA 227AZ 228AD 229CY 230GE 232KZ 233MT 235MC 236ME 237VA 238SM 241CU 242BZ 244BB 252ID 258ZA 262DZ 265UZ 298CL 334SG 347LI 398BH 399AM 403RS 408AU 414AR 419PE 423KP 424KH 574TL 657TD 664NZ 668IN 672TV 678TO 683WS 685SB 686VU 691PG 695PW 697NR 702FM 709MH 710KI 711MN 712FJ 717VE 730SR 733PY 734GY 736EC 739CO 750BO 754TT 757VC 760LC 763KN 766JM 769GD 774GT 778BS 781AG 783HN 784DM 785JE 786DO 790HT 792SV 794IR 796IQ 800CR 801IL 804PA 805YE 810JO 811NI 813KG 817KW 819LA 822LB 826MV 833MY 836MM 837NP 842OM 843PK 846QA 851SA 854LK 858SY 863TJ 865TW 869TH 874TM 878AE 881VN 884KR 889AF 902BD 912ML 916AO 917BT 921BN 924TZ 928PH 929CF 945TG 948TN 953ZM 954ZW 958SS 962BJ 963BW 965BF 967BI 970KM 971CG 974CD 977DJ 983GQ 986ER 1000GA 1005GM 1006GN 1007GW 1008CI 1009CM 1011CV 1013LS 1014LR 1016LY 1019MG 1020MW 1025MR 1027MU 1028MA 1029MZ 1030NA 1032NE 1033NG 1036UG 1037RW 1039ST 1041SN 1042SC 1044SL 1045SO 1049SD 1050SZ 1183PR 1246XK 1410GI 4628FO 8646HK 9676IM 14773MO 17012GP 17054MQ 17070RE 21203AW 25230GG 25279CW 29999NL 55NL 30971PF 33788NC 219060PS'.split(' ').map((x) => [`Q${x.slice(0, -2)}`, x.slice(-2)]));
const regions = {};
export function landName(q, lang = 'de') {
  const c = ISO.get(q); if (!c) return '';
  try { return (regions[lang] ||= new Intl.DisplayNames([lang], { type: 'region' })).of(c) || ''; } catch { return ''; }
}

// Inseln, die als Region taugen: für die Foto-Suche und damit die Insel selbst nicht als Ausflugsziel auftaucht
const ISLES = 'Madeira 32.75 -17 32|Porto Santo 33.07 -16.35 10|Mallorca 39.6 2.95 55|Menorca 39.97 4.1 25|Ibiza 38.98 1.42 25|Formentera 38.7 1.45 10|Teneriffa 28.27 -16.6 45|Gran Canaria 27.96 -15.6 30|Fuerteventura 28.36 -14.05 50|Lanzarote 29.04 -13.63 30|La Palma 28.66 -17.87 25|La Gomera 28.1 -17.2 14|El Hierro 27.74 -18.03 14|Rhodos 36.2 28 40|Kos 36.8 27.1 22|Korfu 39.6 19.85 32|Zakynthos 37.8 20.8 20|Kefalonia 38.2 20.57 25|Santorin 36.4 25.43 10|Naxos 37.05 25.5 18|Paros 37.08 25.2 12|Mykonos 37.45 25.37 9|Thasos 40.7 24.7 15|Elba 42.77 10.25 15|Malta 35.9 14.4 16|Sylt 54.9 8.33 18|Rügen 54.43 13.42 28|Usedom 53.95 14.05 20|São Miguel 37.78 -25.5 34|Bali -8.37 115.1 75|Phuket 7.95 98.34 25|Mauritius -20.25 57.55 35|La Réunion -21.13 55.53 38|Djerba 33.8 10.9 22|Hvar 43.15 16.7 30|Krk 45.07 14.6 18'.split('|').map((x) => { const [, name, lat, lon, r] = x.match(/^(.+) ([-\d.]+) ([-\d.]+) (\d+)$/); return { name, lat: Number(lat), lon: Number(lon), r: Number(r) }; }).sort((a, b) => a.r - b.r);
export const islandOf = (p) => ISLES.find((i) => distanceKm(p, i) < i.r)?.name || '';

// ---------- Netz: mit Zeitgrenze und Speicher auf dem Gerät ----------
async function get(url, { ms = 14000, ...opt } = {}) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { ...opt, signal: c.signal }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.json(); } finally { clearTimeout(t); }
}
const STORE = 'zuhause-karte';
export async function kept(key, days, load) {
  const url = `https://karte.local/${encodeURIComponent(key)}`; let c = null;
  try { c = await caches.open(STORE); const hit = await c.match(url); if (hit) { const j = await hit.json(); if (Date.now() - j.at < days * 864e5) return j.data; } } catch { /* kein Speicher: einfach laden */ }
  const data = await load();
  try { if (c) { await c.put(url, new Response(JSON.stringify({ at: Date.now(), data }))); const keys = await c.keys(); for (const k of keys.slice(0, Math.max(0, keys.length - 500))) await c.delete(k); } } catch { /* voll */ }
  return data;
}
const form = (q) => ({ method: 'POST', body: `query=${encodeURIComponent(q)}`, headers: { Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' } });

// ---------- Orte aus Wikidata ----------
const PREFIX = 'PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX p: <http://www.wikidata.org/prop/> PREFIX psv: <http://www.wikidata.org/prop/statement/value/> PREFIX psn: <http://www.wikidata.org/prop/statement/value-normalized/> PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX schema: <http://schema.org/> PREFIX geo: <http://www.opengis.net/ont/geosparql#> PREFIX geof: <http://www.opengis.net/def/function/geosparql/> PREFIX bd: <http://www.bigdata.com/rdf#> ';
const wd = (l) => l.split(' ').map((q) => `wd:${q}`).join(' ');
const ALL = Object.values(CLASSES).join(' ');
const MIN = { sights: { 0: 1, 10: 1, 20: 2, 30: 2, 50: 4, 100: 7 }, towns: { 0: 3, 10: 4, 20: 7, 30: 12, 50: 20, 100: 32 } };
const DETAILS = ['OPTIONAL { ?item rdfs:label ?n1 . FILTER(LANG(?n1) = "de") }', 'OPTIONAL { ?item rdfs:label ?n2 . FILTER(LANG(?n2) = "mul") }', 'OPTIONAL { ?item rdfs:label ?en . FILTER(LANG(?en) = "en") }', 'OPTIONAL { ?item schema:description ?desc . FILTER(LANG(?desc) = "de") }', 'OPTIONAL { ?item wdt:P18 ?img }', 'OPTIONAL { ?item wdt:P17 ?ct }', 'OPTIONAL { ?article schema:about ?item . ?article schema:isPartOf <https://de.wikipedia.org/> }', 'OPTIONAL { ?item p:P2044/psn:P2044/wikibase:quantityAmount ?ele }'].join(' ');

export function placesQuery({ lat, lon, name = '', anon = false }, km, what = 'sights', engine = 'qlever') {
  const r = Math.max(km, 1.5); const min = MIN[what][km] ?? 3; const limit = what === 'sights' ? 150 : 45; const at = `${lon.toFixed(4)} ${lat.toFixed(4)}`;
  const near = (who, links, reach) => (engine === 'qlever'
    ? `${who} ?item wikibase:sitelinks ?links . FILTER(?links >= ${links}) ?item wdt:P625 ?pt . FILTER(geof:distance(?pt, "POINT(${at})"^^geo:wktLiteral) < ${reach})`
    : `SERVICE wikibase:around { ?item wdt:P625 ?pt . bd:serviceParam wikibase:center "Point(${at})"^^geo:wktLiteral ; wikibase:radius "${reach}" . } ${who} ?item wikibase:sitelinks ?links . FILTER(?links >= ${links})`);
  let where = near(what === 'towns' ? `VALUES ?c { ${wd(TOWNS)} } ?item wdt:P31 ?c .` : engine === 'qlever' ? `{ VALUES ?c { ${wd(ALL)} } ?item wdt:P31 ?c . } UNION { VALUES ?c { ${wd(DEEP)} } ?item wdt:P31/wdt:P279 ?c . }` : `VALUES ?c { ${wd(ALL)} } ?item wdt:P31 ?c .`, min, r);
  // Den gesuchten Ort selbst immer mitnehmen, auch wenn seine Art nicht in der Liste steht (Lissabon und Paris sind in Wikidata keine „Stadt“)
  const own = what === 'towns' && !anon ? String(name).replace(/[\\"\n]/g, '').trim().slice(0, 80) : '';
  if (own) where = `{ ${where} } UNION { ${near(`VALUES ?own { "${own}"@de "${own}"@mul "${own}"@en } ?item rdfs:label ?own .`, 2, Math.max(r, 20))} }`;
  return `${PREFIX}SELECT * WHERE { { SELECT ?item ?links (MIN(STR(?pt)) AS ?at) (GROUP_CONCAT(DISTINCT STR(?c); separator=" ") AS ?cls) WHERE { ${where} } GROUP BY ?item ?links ORDER BY DESC(?links) LIMIT ${limit} } ${DETAILS} }`;
}

const fileOf = (url) => { const f = String(url || '').split('/Special:FilePath/')[1]; try { return f ? decodeURIComponent(f).replace(/_/g, ' ') : null; } catch { return null; } };
export function parsePlaces(json, center, km, town = false) {
  const seen = new Map();
  for (const b of json?.results?.bindings || []) {
    const g = (k) => b[k]?.value; const key = g('item')?.split('/').pop(); if (!key) continue;
    const old = seen.get(key); if (old) { if (!old.ele && g('ele')) old.ele = Math.round(Number(g('ele'))); continue; }
    const name = g('n1') || g('n2') || g('en'); if (!name || /^Q\d+$/.test(name)) continue;
    const at = String(g('at') || '').match(/POINT\s*\(([-\d.eE]+) ([-\d.eE]+)\)/i); if (!at) continue; const lon = Number(at[1]); const lat = Number(at[2]);
    const d = distanceKm(center, { lat, lon }); if (d > Math.max(km, 1.5) * 1.02 && !(d < 21 && !center.anon && center.name && plain(name) === plain(center.name))) continue;
    const kinds = town ? ['ort'] : [...new Set(((g('cls') || '').match(/Q\d+/g) || []).map((c) => KIND_OF[c]).filter(Boolean))].sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y));
    const file = fileOf(g('img'));
    seen.set(key, { key, name, en: g('en') || name, text: g('desc') || '', lat, lon, km: d, links: Number(g('links')) || 0, kind: kinds[0] || 'sehenswert', kinds, file: file && !/\.(svg|pdf|webm|ogv|gif|tiff?)$/i.test(file) ? file : null, article: g('article') || null, ele: g('ele') ? Math.round(Number(g('ele'))) : null, land: g('ct')?.split('/').pop() || '' });
  }
  return [...seen.values()].map((i) => ({ ...i, score: scoreOf(i) })).sort((a, b) => b.score - a.score);
}
// Bekanntheit × Art, mit Bild und Artikel etwas höher
export const scoreOf = (i) => (WEIGHT[i.kind] || 0.8) * Math.log2((i.links || 0) + 2) + (i.file ? 1.1 : 0) + (i.article ? 0.25 : 0);

async function loadPlaces(c, km, what) {
  const id = `${what}:${c.lat.toFixed(2)},${c.lon.toFixed(2)}:${km}${what === 'towns' && !c.anon ? `:${plain(c.name || '')}` : ''}`;
  return kept(`orte5:${id}`, 14, async () => {
    try { return parsePlaces(await get(QL, { ...form(placesQuery(c, km, what)), ms: 13000 }), c, km, what === 'towns'); } catch {
      const near = Math.min(km, 30); // der große Dienst ist langsamer, dort höchstens 30 km auf einmal
      return parsePlaces(await get(`${WDQS}?format=json&query=${encodeURIComponent(placesQuery(c, near, what, 'wdqs'))}`, { headers: { Accept: 'application/sparql-results+json' }, ms: 26000 }), c, km, what === 'towns');
    }
  });
}

// ---------- Wege, Aussichtspunkte, Strände aus OpenStreetMap ----------
const OSM_PREFIX = 'PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:> PREFIX geo: <http://www.opengis.net/ont/geosparql#> PREFIX geof: <http://www.opengis.net/def/function/geosparql/> ';
export function pathsQuery({ lat, lon }, km) {
  const kinds = [['weg', 'route "hiking"'], ['strand', 'natural "beach"'], ['wasserfall', 'waterway "waterfall"'], ['aussicht', 'tourism "viewpoint"']];
  return `${OSM_PREFIX}SELECT ?x ?k ?name ?d ?net ?ele ?wd (geof:centroid(?g) AS ?c) WHERE { ${kinds.map(([k, f]) => `{ ?x osmkey:${f} . BIND("${k}" AS ?k) }`).join(' UNION ')} ?x osmkey:name ?name . ?x geo:hasGeometry/geo:asWKT ?g . FILTER(geof:distance(geof:centroid(?g), "POINT(${lon} ${lat})"^^geo:wktLiteral) < ${Math.max(2, Math.min(km, 30))}) OPTIONAL { ?x osmkey:distance ?d } OPTIONAL { ?x osmkey:network ?net } OPTIONAL { ?x osmkey:ele ?ele } OPTIONAL { ?x osmkey:wikidata ?wd } } LIMIT 700`;
}
const NET = { iwn: 0.4, nwn: 0.9, rwn: 1.6, lwn: 1.2 };
export function parsePaths(json, center) {
  const seen = new Set(); const out = [];
  for (const b of json?.results?.bindings || []) {
    const g = (k) => b[k]?.value; const m = String(g('c') || '').match(/POINT\s*\(([-\d.]+) ([-\d.]+)\)/i); const name = String(g('name') || '').trim(); const kind = g('k');
    if (!m || name.length < 3 || name.length > 90) continue;
    const lat = Number(m[2]); const lon = Number(m[1]); const id = `${kind}:${name.toLowerCase()}`; if (seen.has(id)) continue; seen.add(id);
    const len = Number(String(g('d') || '').replace(',', '.').replace(/[^\d.]/g, '')) || null; const km = distanceKm(center, { lat, lon });
    // Tagestouren vor Fernwegen, markierte Wege mit Nummer vor namenlosen Verbindungen
    const s = kind === 'weg' ? (NET[g('net')] || 0.7) + (len ? (len >= 2 && len <= 22 ? 1.4 : len > 45 ? -2 : 0.2) : 0) + (/^(PR|GR|SL|\d+)\b/i.test(name) ? 0.5 : 0) + (/zubringer|verbindung|ligação|variante|alternative|abstecher|umleitung/i.test(name) ? -1.5 : 0) : (g('wd') ? 2.2 : 0) + (/^(miradouro|mirador|aussicht|belvedere|panorama)/i.test(name) ? 0.8 : 0);
    out.push({ key: `osm:${String(g('x')).split('/').slice(-2).join('/')}`, name, kind, lat, lon, km, len, ele: Math.round(Number(g('ele'))) || null, wd: g('wd')?.split('/').pop() || null, score: s - km * 0.035 });
  }
  return out.sort((a, b) => b.score - a.score);
}
const loadPaths = (c, km) => kept(`wege2:${c.lat.toFixed(2)},${c.lon.toFixed(2)}:${Math.min(km, 30)}`, 14, async () => parsePaths(await get(QL_OSM, { ...form(pathsQuery(c, km)), ms: 13000 }), c).slice(0, 160));

// ---------- Reisetipps aus Wikivoyage ----------
const V_SKIP = /hotel|hostel|camp|sleep|guest|apart|pension|motel|airport|^bus|train|ferry|station|taxi|rental|consul|embass|hospital|clinic|pharma|doctor|police|post|bank|park.?ing|tourist.?info|information|wifi|library|laundry|fuel|travel.?agen|harbour|marina|group|office|school|university|subway|tram/i;
const V_CATS = [['Essen', /restaurant|caf|bak|ice.?cream|^bar|pub|brew|winer|wine|fast.?food|market|^food|eat|drink|beer|tavern|bistro|tea|confection|deli|club|food/i], ['Strand', /beach|swim|pool|div|snorkel|surf|bath/i], ['Wandern', /hik|trail|climb|nature|gorge|waterfall/i], ['Aussicht', /view|lighthouse|tower|cable|funicular|summit|mountain|observ/i], ['Kultur', /museum|church|cathedral|castle|palace|fort|monument|theat|galler|archaeo|monaster|ruin|building|square|temple|mosque|synagog|chapel|memorial|statue|bridge|gate|cemetery|house|town.?hall|see|sight|abbey|villa|architecture/i], ['Erleben', /./]];
export function cleanWiki(s) {
  return String(s || '').replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, '').replace(/\{\{[^{}]*\}\}/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\[https?:\S+\s+([^\]]+)\]/g, '$1').replace(/\[https?:\S+\]/g, '').replace(/'{2,}/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1').trim();
}
const short = (s, n = 170) => { if (s.length <= n) return s; const cut = s.slice(0, n); const dot = cut.lastIndexOf('. '); return dot > 60 ? cut.slice(0, dot + 1) : `${cut.slice(0, cut.lastIndexOf(' '))} …`; };
// Vorlagen {{vCard | name = … }} samt verschachtelter Klammern herauslösen
export function vcards(text) {
  const out = []; const re = /\{\{\s*vCard/gi; let m;
  while ((m = re.exec(text))) {
    let i = m.index + 2; let d = 1; while (i < text.length && d > 0) { if (text.startsWith('{{', i)) { d++; i += 2; } else if (text.startsWith('}}', i)) { d--; i += 2; } else i++; }
    const body = text.slice(m.index + m[0].length, i - 2); const f = {}; let depth = 0; let part = ''; const parts = [];
    for (let j = 0; j < body.length; j++) { const two = body.substr(j, 2); if (two === '{{' || two === '[[') { depth++; part += two; j++; } else if (two === '}}' || two === ']]') { depth--; part += two; j++; } else if (body[j] === '|' && depth === 0) { parts.push(part); part = ''; } else part += body[j]; }
    parts.push(part);
    for (const x of parts) { const e = x.indexOf('='); if (e > 0) f[x.slice(0, e).trim().toLowerCase()] = x.slice(e + 1).trim(); }
    out.push(f); re.lastIndex = i;
  }
  return out;
}
export function parseVoyage(wikitext, page, center) {
  return vcards(wikitext).map((f, i) => {
    const type = String(f.type || '').split(',')[0].trim(); const name = cleanWiki(f.name); if (!name || !type || V_SKIP.test(type)) return null;
    const lat = Number(f.lat); const lon = Number(f.long || f.lon); const exact = Number.isFinite(lat) && Number.isFinite(lon) && f.lat && (f.long || f.lon); const p = exact ? { lat, lon } : { lat: page.lat, lon: page.lon };
    const text = short(cleanWiki(f.description || f.before || '')); const [cat] = V_CATS.find(([, re]) => re.test(type));
    return { key: `wv:${page.title}:${i}`, name: name.slice(0, 90), text, cat, type, ...p, exact: Boolean(exact), km: distanceKm(center, p), page: page.title, url: `https://de.wikivoyage.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`, score: (text.length > 40 ? 1.5 : 0) + (exact ? 0.6 : 0) + (f.image ? 0.8 : 0) };
  }).filter(Boolean);
}
const api = (base, p) => `${base}?${new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...p })}`;
const loadVoyage = (c, km) => kept(`tipps2:${c.lat.toFixed(2)},${c.lon.toFixed(2)}:${Math.min(km, 10)}`, 14, async () => {
  const s = await get(api(VOYAGE, { action: 'query', list: 'geosearch', gscoord: `${c.lat}|${c.lon}`, gsradius: String(Math.min(10000, Math.max(4000, km * 1000))), gslimit: '4' }));
  const pages = (s.query?.geosearch || []).slice(0, 3);
  const got = await Promise.allSettled(pages.map((p) => get(api(VOYAGE, { action: 'parse', pageid: String(p.pageid), prop: 'wikitext' })).then((j) => parseVoyage(j.parse?.wikitext || '', p, c))));
  return got.flatMap((g) => (g.status === 'fulfilled' ? g.value : []));
});

// ---------- Aktivitäten: alles zusammenführen ----------
const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
export function activities({ places = [], paths = [], tips = [] }, km) {
  const max = Math.max(km, 1.5); const out = []; const seen = new Set();
  const add = (a) => { const k = plain(a.name); if (a.km > max * 1.05 || seen.has(k)) return; seen.add(k); out.push(a); };
  for (const t of tips) if (t.text || t.cat === 'Essen') add({ ...t, sub: t.text || t.page, rank: 3.2 + t.score });
  for (const p of places) if (p.kind !== 'ort' && CAT_OF[p.kind]) add({ key: p.key, name: p.name, sub: p.text || KIND_NAME[p.kind], cat: CAT_OF[p.kind], lat: p.lat, lon: p.lon, km: p.km, ele: p.kind === 'berg' || p.kind === 'aussicht' ? p.ele : null, place: p, rank: p.score });
  const count = {};
  for (const w of paths) {
    const cat = { weg: 'Wandern', strand: 'Strand', wasserfall: 'Wandern', aussicht: 'Aussicht' }[w.kind]; const cap = { weg: 16, strand: 12, wasserfall: 6, aussicht: 8 }[w.kind];
    if ((count[w.kind] || 0) >= cap || (w.kind === 'aussicht' && w.score < 0)) continue; count[w.kind] = (count[w.kind] || 0) + 1;
    add({ key: w.key, name: w.name, sub: w.kind === 'weg' ? `Wanderweg${w.len ? `, ${String(w.len).replace('.', ',')} km lang` : ''}` : KIND_NAME[w.kind], cat, lat: w.lat, lon: w.lon, km: w.km, ele: w.ele, url: w.kind === 'weg' ? `https://hiking.waymarkedtrails.org/#route?id=${w.key.split('/').pop()}` : null, rank: 2.4 + w.score });
  }
  return out.sort((a, b) => b.rank - a.rank);
}
// „Alles“ bunt mischen, statt zehn Kirchen hintereinander
export function mixed(list) {
  const by = CATS.slice(1).map((c) => list.filter((a) => a.cat === c)); const out = [];
  for (let i = 0; out.length < list.length; i++) for (const l of by) if (l[i]) out.push(l[i]);
  return out;
}
// Fünf schöne Orte in der Nähe, möglichst verschiedene
export function nearby(places, km, n = 5) {
  const used = {}; const pool = places.filter((p) => p.km >= 1 && p.km <= Math.max(km, 30) && p.file && p.kind !== 'museum' && p.kind !== 'denkmal'); const out = [];
  while (out.length < n && pool.length) {
    let bi = 0; let bs = -1e9; pool.forEach((p, i) => { const s = p.score - (used[p.kind] || 0) * 1.6 - p.km * 0.012 - (out.some((o) => distanceKm(o, p) < 1) ? 3 : 0); if (s > bs) { bs = s; bi = i; } });
    const [p] = pool.splice(bi, 1); used[p.kind] = (used[p.kind] || 0) + 1; out.push(p);
  }
  return out;
}

// ---------- Bilder ----------
const AWARD = [['poty', 3.6], ['potd', 3.2], ['featured', 3], ['quality', 2.1], ['valued', 1.3]];
const NO_PHOTO = /\b(map|karte|plan|logo|flag|flagge|wappen|coat of arms|brasão|escudo|diagram|chart|locator|relief|schild|sign|plaque|info(tafel|board)?|timetable|stamp|briefmarke|aerial photo 19\d\d|openstreetmap|osm|radar|portrait of)\b/i;
const textOf = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
export function parseCommons(json) {
  return (json?.query?.pages || []).map((p) => {
    const i = p.imageinfo?.[0]; if (!i?.thumburl) return null; const m = i.extmetadata || {}; const awards = String(m.Assessments?.value || '').split('|'); const name = p.title.replace(/^File:/, ''); const src = i.thumburl.split('?')[0]; const c = p.coordinates?.[0];
    return { id: `c:${name}`, name, src, big: i.width >= 1920 ? src.replace(/\/\d+px-/, '/1920px-') : i.width >= 1280 ? src.replace(/\/\d+px-/, '/1280px-') : src, small: src.replace(/\/\d+px-/, '/250px-'), w: i.width, h: i.height, by: (textOf(m.Artist?.value) || 'Wikimedia Commons').slice(0, 60), license: textOf(m.LicenseShortName?.value), link: i.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`, source: 'Wikimedia', award: (AWARD.find(([a]) => awards.includes(a)) || [null, 0])[1], lat: c?.lat, lon: c?.lon };
  }).filter((p) => p && /\.jpe?g$/i.test(p.name));
}
const IMAGE = { prop: 'imageinfo|coordinates', iiprop: 'url|size|extmetadata', iiurlwidth: '960', iiextmetadatafilter: 'Artist|LicenseShortName|Assessments', colimit: '50' };
const usable = (p) => p.w >= 1100 && p.w / p.h > 0.55 && p.w / p.h < 2.9 && !NO_PHOTO.test(p.name.replace(/[_-]/g, ' '));

async function placePhotos(items) {
  const list = items.filter((i) => i.file).slice(0, 45); if (!list.length) return [];
  const got = await kept(`bild2:${list.map((i) => i.key).join()}`, 30, async () => parseCommons(await get(api(COMMONS, { action: 'query', titles: list.map((i) => `File:${i.file}`).join('|'), ...IMAGE }))));
  const by = new Map(got.map((p) => [plain(p.name), p]));
  return list.map((i) => { const p = by.get(plain(i.file)); return p && p.w >= 700 && !NO_PHOTO.test(p.name.replace(/[_-]/g, ' ')) ? { ...p, place: i, base: i.score * 0.6 + p.award + 0.8 } : null; }).filter(Boolean);
}
// Ausgezeichnete Bilder, auf denen genau dieser Ort zu sehen ist (Angabe „zeigt“ bei Wikimedia)
const SHOWS = (q, only) => ({ action: 'query', generator: 'search', gsrsearch: `haswbstatement:P180=${q}${only ? ' haswbstatement:P6731=Q63348049|P6731=Q63348069' : ''}`, gsrnamespace: '6', gsrlimit: only ? '12' : '50', ...IMAGE });
const named = (p, i) => { const t = plain(p.name); return `${i.name} ${i.en || ''}`.split(/[\s\-/()]+/).map(plain).some((w) => w.length > 3 && t.includes(w)); };
async function awardPhotos(items, only = true) {
  const list = items.filter((i) => /^Q\d+$/.test(i.key));
  const got = await Promise.all(list.map((i) => kept(`${only ? 'preis' : 'zeigt'}:${i.key}`, 30, async () => parseCommons(await get(api(COMMONS, SHOWS(i.key, only)))).filter(usable)).catch(() => [])));
  return got.flatMap((l, n) => l.map((p) => ({ ...p, place: list[n], base: list[n].score * (only ? 0.6 : 0.42) + p.award + (only || p.award ? 0.5 : -1) + (named(p, list[n]) ? 0.3 : -0.7) })));
}
async function aroundPhotos(c, km, items, self) {
  const r = Math.min(10000, Math.max(1200, km * 1000));
  const got = await kept(`umbild2:${c.lat.toFixed(3)},${c.lon.toFixed(3)}:${r}`, 30, async () => parseCommons(await get(api(COMMONS, { action: 'query', generator: 'geosearch', ggscoord: `${c.lat}|${c.lon}`, ggsradius: String(r), ggsnamespace: '6', ggslimit: '50', ...IMAGE }))).filter(usable));
  const known = [{ ...self, score: 3 }, ...items];
  return got.map((p) => {
    const at = p.lat != null ? p : c; let near = null;
    for (const i of known) { const d = distanceKm(at, i); const lim = i.kind === 'ort' || i.key === self.key ? 3 : 1.4; if (d < lim && (!near || d / lim < near.r)) near = { i, r: d / lim }; }
    if (!near) return null;
    return { ...p, place: { ...near.i, lat: at.lat, lon: at.lon, km: distanceKm(c, at) }, base: (near.i.score || 2) * 0.42 + p.award - (p.award ? 0 : 1.6) };
  }).filter(Boolean);
}
const stockPhotos = async (items, ask) => {
  if (!ask) return [];
  const list = items.slice(0, 8); const wish = list.map((i) => ({ name: i.name, en: i.en || i.name, area: i.hint || landName(i.land, 'en'), known: (i.links || 0) >= 40 }));
  const got = await kept(`foto1:${wish.map((w) => w.name).join()}`, 0.8, async () => { const l = await ask(wish); if (!l?.length) throw new Error('leer'); return l; }).catch(() => []);
  return got.map((p) => { const i = list[p.place]; return i ? { ...p, place: i, base: i.score * 0.6 + ({ Unsplash: 3, Pexels: 2.5, Pixabay: 1.7 }[p.source] || 1) - (p.rank || 0) * 0.5 } : null; }).filter(Boolean);
};
// Reserve ohne Schlüssel; der Dienst lässt nicht jeden Zugriff durch, dann eben ohne
async function openverse(item) {
  try {
    const j = await kept(`ov:${item.key || item.name}`, 30, () => get(`https://api.openverse.org/v1/images/?${new URLSearchParams({ q: `${item.en || item.name} ${item.hint || ''}`.trim(), page_size: '8', license_type: 'all', extension: 'jpg', aspect_ratio: 'wide' })}`, { ms: 6000 }));
    const word = plain(item.name).slice(0, 5);
    return (j.results || []).filter((r) => plain(r.title || '').includes(word) && /^https:/.test(r.url || '')).map((r, n) => ({ id: `o:${r.id}`, name: r.title, src: r.thumbnail || r.url, big: r.url, small: r.thumbnail || r.url, w: r.width || 1200, h: r.height || 800, by: (r.creator || 'Unbekannt').slice(0, 60), license: `CC ${String(r.license || '').toUpperCase()}`, link: r.foreign_landing_url, source: r.source === 'flickr' ? 'Flickr' : 'Openverse', award: 0, place: item, base: 0.4 - n * 0.1 }));
  } catch { return []; }
}
// Die zehn schönsten: gute Bilder zuerst, aber nicht zehnmal derselbe Ort
export function choosePhotos(all, { km = 20, hidden = [], n = 10 } = {}) {
  const hide = new Set(hidden); const seen = new Set(); const pool = all.filter((p) => { const k = plain(p.id); if (hide.has(p.id) || seen.has(k)) return false; seen.add(k); return true; });
  const places = {}; const kinds = {}; const out = []; const again = km <= 1 ? 0.35 : km <= 10 ? 1.5 : 3.4;
  while (out.length < n && pool.length) {
    let bi = 0; let bs = -1e9;
    pool.forEach((p, i) => { const s = p.base - (places[p.place.key] || 0) * again - (kinds[p.place.kind] || 0) * (p.place.kind === 'ort' ? 0.9 : 0.45) + (p.w > p.h ? 0.25 : 0); if (s > bs) { bs = s; bi = i; } });
    const [p] = pool.splice(bi, 1); places[p.place.key] = (places[p.place.key] || 0) + 1; kinds[p.place.kind] = (kinds[p.place.kind] || 0) + 1; out.push(p);
  }
  return out;
}

// ---------- Alles für einen Ort laden. „on“ bekommt Teilergebnisse, sobald sie da sind ----------
export async function loadPlace(center, km, { on, ask, hint = '' } = {}) {
  const state = { places: [], paths: [], tips: [], photos: [], failed: [], self: null, land: '', done: false };
  const soft = (name, p, fb = []) => Promise.resolve(p).then((v) => v ?? fb).catch(() => { state.failed.push(name); return fb; });
  const sights = soft('orte', loadPlaces(center, km, 'sights')); const towns = soft('staedte', loadPlaces(center, km, 'towns'));
  const jobs = [
    Promise.all([sights, towns]).then(([a, b]) => {
      const keys = new Set(b.map((x) => x.key));
      const all = [...a.filter((x) => !keys.has(x.key) || x.kind !== 'sehenswert'), ...b.filter((x) => !a.some((y) => y.key === x.key && y.kind !== 'sehenswert'))].map((x) => ({ ...x, hint })).sort((x, y) => y.score - x.score);
      // Der Ort selbst und die Insel, auf der er liegt, sind kein Ausflugsziel
      state.self = all.find((p) => p.key === center.key) || (center.anon ? null : all.find((p) => p.km < (p.kind === 'insel' ? 45 : p.links >= 40 ? 21 : 6) && plain(p.name) === plain(center.name || ''))) || null;
      state.land = landName((state.self?.land ? state.self : [...all].filter((p) => p.land).sort((x, y) => x.km - y.km)[0])?.land);
      const twin = state.self ? plain(state.self.name) : null; // „Lissabon“ gibt es auch als Bezirk, das ist kein Ausflug
      state.places = all.filter((p) => p !== state.self && !(p.kind === 'ort' && plain(p.name) === twin) && !(p.kind === 'insel' && (plain(p.name) === plain(hint) || p.links > 100)));
      on?.('places', state);
    }),
    soft('wege', loadPaths(center, km)).then((v) => { state.paths = v; on?.('paths', state); }),
    soft('tipps', loadVoyage(center, km)).then((v) => { state.tips = v; on?.('tips', state); }),
  ];
  await jobs[0];
  // Bilder: vom Ort selbst, von den besten Orten im Umkreis und – nah – direkt aus der Umgebung
  const me = state.self; const near = km <= 1;
  const self = { ...(me || {}), name: center.name, en: me?.en || center.en || center.name, lat: center.lat, lon: center.lon, key: me?.key || center.key || 'mitte', kind: me?.kind || center.kind || 'ort', km: 0, score: Math.max(5.2, me?.score || 0), hint };
  const inside = state.places.filter((p) => p.km <= Math.max(km, 1.5)); const top = inside.filter((p) => p.kind !== 'museum').slice(0, 40);
  const best = [...(me ? [self] : []), ...top];
  const stock = soft('foto-dienste', stockPhotos((center.anon ? top : [self, ...top]).slice(0, near ? 3 : 8), ask));
  const own = await Promise.all([
    soft('bilder', placePhotos(best)), soft('preise', awardPhotos(best.slice(0, near ? 5 : 12))),
    near && me ? soft('motive', awardPhotos([self], false)) : [], km <= 20 ? soft('umgebung', aroundPhotos(center, km, inside, self)) : [],
  ]);
  // Die Foto-Dienste dürfen etwas länger brauchen, aber nicht alles aufhalten
  const more = await Promise.race([stock, new Promise((ok) => { setTimeout(() => ok([]), 2600); })]);
  state.photos = [...more, ...own.flat()];
  if (state.photos.length < 6 && !center.anon) state.photos.push(...await openverse(self));
  on?.('photos', state);
  await Promise.all(jobs); state.done = true; on?.('done', state);
  return state;
}

// Kurztext aus der deutschen Wikipedia
export const aboutPlace = (article) => kept(`text:${article}`, 30, async () => { const t = decodeURIComponent(String(article).split('/wiki/')[1] || ''); const j = await get(`https://de.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t)}`, { ms: 9000 }); return j.type === 'disambiguation' ? null : { text: j.extract || '', url: j.content_urls?.mobile?.page || article }; });
// Ortssuche für alles, was nicht in unserer Liste steht
export const findPlaces = async (q) => {
  const s = await get(`https://www.wikidata.org/w/api.php?${new URLSearchParams({ action: 'wbsearchentities', search: q, language: 'de', uselang: 'de', type: 'item', limit: '7', format: 'json', origin: '*' })}`, { ms: 8000 });
  const ids = (s.search || []).map((x) => x.id); if (!ids.length) return [];
  const e = await get(`https://www.wikidata.org/w/api.php?${new URLSearchParams({ action: 'wbgetentities', ids: ids.join('|'), props: 'claims', format: 'json', origin: '*' })}`, { ms: 8000 });
  return (s.search || []).map((x) => { const v = e.entities?.[x.id]?.claims?.P625?.[0]?.mainsnak?.datavalue?.value; return v ? { key: x.id, name: x.label || x.id, text: x.description || '', lat: v.latitude, lon: v.longitude } : null; }).filter(Boolean);
};
