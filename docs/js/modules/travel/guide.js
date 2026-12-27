// Reiseziel-Guide („Entdecken“): die bekanntesten Sehenswürdigkeiten, Orte, Wanderungen und Buchten
// rund um ein Reiseziel – plus Tagesplanung mit Route in Google Maps.
// Daten: Wikidata (sortiert nach Bekanntheit = Zahl der Wikipedia-Sprachversionen), Wikipedia-Kurztexte,
// Wanderwege aus OpenStreetMap (Overpass). Alles kostenlos und ohne Schlüssel, direkt aus dem Browser.
import { h, icon, toast, openSheet, store, fill, debounce } from '../../ui.js';
import { destinationOf, isPast } from './common.js';

const WD_API = 'https://www.wikidata.org/w/api.php';
const WD_SPARQL = 'https://query.wikidata.org/sparql';
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const CACHE_DAYS = 7;

export const CATEGORIES = [
  { id: 'highlights', label: 'Highlights', emoji: '⭐', classes: ['Q570116', 'Q23413', 'Q16560', 'Q2977', 'Q16970', 'Q44613', 'Q4989906', 'Q174782', 'Q12280', 'Q12518', 'Q39715', 'Q839954', 'Q22698', 'Q1107656', 'Q57821', 'Q1081138', 'Q2319498', 'Q24398318', 'Q1497375', 'Q35112127', 'Q33506', 'Q207694', 'Q483453', 'Q15243209', 'Q1440300', 'Q2232001'] },
  { id: 'orte', label: 'Orte', emoji: '🏘️', classes: ['Q515', 'Q3957', 'Q532', 'Q1549591', 'Q486972', 'Q15284', 'Q747074', 'Q2074737', 'Q13217644', 'Q484170', 'Q262166', 'Q5119', 'Q200250', 'Q1637706', 'Q123705', 'Q735428', 'Q5084', 'Q1093829', 'Q3184121', 'Q6501447', 'Q2989398'] },
  { id: 'natur', label: 'Natur & Wandern', emoji: '🥾', classes: ['Q2143825', 'Q8502', 'Q207326', 'Q34038', 'Q6017969', 'Q46169', 'Q179049', 'Q35509', 'Q150784', 'Q39816', 'Q473972', 'Q23397', 'Q54050', 'Q8072', 'Q1595289', 'Q4421', 'Q11444'], hikes: true },
  { id: 'strand', label: 'Strände & Buchten', emoji: '🏖️', classes: ['Q40080', 'Q39594', 'Q31615', 'Q185113', 'Q1322134', 'Q23442', 'Q1076486', 'Q131681', 'Q93352', 'Q2593848'] },
  { id: 'museen', label: 'Museen', emoji: '🏛️', classes: ['Q33506', 'Q207694', 'Q17431399', 'Q1007870', 'Q2772772', 'Q588140', 'Q1970365', 'Q756102', 'Q15206070', 'Q3329412'] },
];
const CAT_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
const DAY_COLORS = ['#0F7A62', '#2F7DE1', '#D2455C', '#E3A21A', '#7B5CD6', '#1E9AA8', '#C4600A', '#5A6761'];

// ---------- Rechnen ----------
export function distanceKm(a, b) {
  const R = 6371;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// Reihenfolge: immer zum nächstgelegenen Ort (einfach, für einen Tag völlig ausreichend)
export function nearestOrder(points, start = null) {
  const rest = points.filter((p) => p.lat != null && p.lon != null);
  const out = [];
  let cur = start || (rest.length ? rest.reduce((a, b) => (b.lon < a.lon ? b : a)) : null);
  if (!start && cur) { out.push(cur); rest.splice(rest.indexOf(cur), 1); }
  while (rest.length) {
    let best = 0;
    for (let i = 1; i < rest.length; i++) if (distanceKm(cur, rest[i]) < distanceKm(cur, rest[best])) best = i;
    cur = rest.splice(best, 1)[0];
    out.push(cur);
  }
  return [...out, ...points.filter((p) => p.lat == null || p.lon == null)];
}

// Auf Tage verteilen: nahe beieinander liegende Orte landen am selben Tag (k-means, feste Startpunkte)
export function splitIntoDays(points, days) {
  const pts = points.filter((p) => p.lat != null && p.lon != null);
  const n = Math.max(1, Math.min(days, pts.length || 1));
  if (!pts.length) return [points];
  // Startzentren: am weitesten voneinander entfernte Punkte
  const centers = [pts.reduce((a, b) => (b.lon < a.lon ? b : a))];
  while (centers.length < n) {
    let far = null; let farD = -1;
    for (const p of pts) {
      const d = Math.min(...centers.map((c) => distanceKm(c, p)));
      if (d > farD) { far = p; farD = d; }
    }
    centers.push(far);
  }
  let cs = centers.map((c) => ({ lat: c.lat, lon: c.lon }));
  let groups = [];
  for (let iter = 0; iter < 12; iter++) {
    groups = cs.map(() => []);
    for (const p of pts) {
      let bi = 0;
      for (let i = 1; i < cs.length; i++) if (distanceKm(p, cs[i]) < distanceKm(p, cs[bi])) bi = i;
      groups[bi].push(p);
    }
    cs = groups.map((g, i) => (g.length ? { lat: g.reduce((a, p) => a + p.lat, 0) / g.length, lon: g.reduce((a, p) => a + p.lon, 0) / g.length } : cs[i]));
  }
  groups = groups.filter((g) => g.length).map((g) => nearestOrder(g));
  // Tage von West nach Ost, damit die Reihenfolge nachvollziehbar ist
  groups.sort((a, b) => a[0].lon - b[0].lon);
  const noCoords = points.filter((p) => p.lat == null || p.lon == null);
  if (noCoords.length) groups[groups.length - 1].push(...noCoords);
  return groups;
}

// Google-Maps-Routen: auf dem Handy höchstens 3 Zwischenstopps → je Link max. 5 Orte, überlappend
export function mapsLinks(points, mode = 'driving') {
  const pts = points.filter((p) => p.lat != null && p.lon != null);
  if (!pts.length) return [];
  if (pts.length === 1) return [{ label: pts[0].name, url: `https://www.google.com/maps/search/?api=1&query=${pts[0].lat},${pts[0].lon}` }];
  const links = [];
  for (let i = 0; i < pts.length - 1; i += 4) {
    const part = pts.slice(i, i + 5);
    if (part.length < 2) break;
    const ll = (p) => `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;
    const way = part.slice(1, -1).map(ll).join('|');
    links.push({
      label: `${part[0].name} → ${part[part.length - 1].name}`,
      url: `https://www.google.com/maps/dir/?api=1&origin=${ll(part[0])}&destination=${ll(part[part.length - 1])}${way ? `&waypoints=${encodeURIComponent(way)}` : ''}&travelmode=${mode}`,
    });
  }
  return links;
}

export function commonsThumb(url, width = 400) {
  if (!url) return null;
  const file = decodeURIComponent(String(url).split('/Special:FilePath/')[1] || '');
  if (!file) return null;
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;
}

// ---------- Daten holen ----------
async function getJson(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
function cached(key, loader) {
  const hit = store.get(key, null);
  if (hit && Date.now() - hit.at < CACHE_DAYS * 864e5) return Promise.resolve(hit.data);
  return loader().then((data) => {
    try { store.set(key, { at: Date.now(), data }); } catch { /* Speicher voll: egal */ }
    return data;
  });
}

export async function searchPlaces(text) {
  const q = String(text || '').trim();
  if (q.length < 2) return [];
  const j = await getJson(`${WD_API}?action=wbsearchentities&search=${encodeURIComponent(q)}&language=de&uselang=de&type=item&limit=8&format=json&origin=*`);
  return (j.search || []).map((s) => ({ id: s.id, label: s.label || s.id, description: s.description || '' }));
}

const AREA_UNITS = { Q712226: 1, Q35852: 0.01, Q25343: 1e-6, Q232291: 2.58999 };
const CITY_TYPES = new Set(['Q515', 'Q1549591', 'Q1637706', 'Q200250', 'Q5119']);
const BIG_TYPES = new Set(['Q23442', 'Q1402592', 'Q82794', 'Q10864048', 'Q34876', 'Q35657', 'Q15284']);
export async function placeDetails(id) {
  return cached(`zuhause:guide:place:${id}`, async () => {
    const j = await getJson(`${WD_API}?action=wbgetentities&ids=${id}&props=claims|labels&languages=de|en&format=json&origin=*`);
    const e = j.entities?.[id];
    if (!e) throw new Error('Ort nicht gefunden');
    const coord = e.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
    if (!coord) throw new Error('Für diesen Ort sind keine Koordinaten bekannt.');
    const types = (e.claims?.P31 || []).map((c) => c.mainsnak?.datavalue?.value?.id).filter(Boolean);
    const areaV = e.claims?.P2046?.[0]?.mainsnak?.datavalue?.value;
    let areaKm2 = null;
    if (areaV) {
      const unit = String(areaV.unit || '').split('/').pop();
      if (AREA_UNITS[unit]) areaKm2 = Math.abs(Number(areaV.amount)) * AREA_UNITS[unit];
    }
    let radius = 15;
    if (areaKm2) radius = Math.sqrt(areaKm2 / Math.PI) * 1.15;
    else if (types.some((t) => CITY_TYPES.has(t))) radius = 8;
    else if (types.some((t) => BIG_TYPES.has(t))) radius = 35;
    radius = Math.round(Math.min(60, Math.max(4, radius)));
    return { id, label: e.labels?.de?.value || e.labels?.en?.value || id, lat: coord.latitude, lon: coord.longitude, radius };
  });
}

export function sparqlFor(place, cat) {
  const classes = CAT_BY_ID[cat].classes.map((c) => `wd:${c}`).join(' ');
  return `SELECT ?item ?itemLabel ?itemDescription ?coord ?img ?links ?article WHERE {
  SERVICE wikibase:around { ?item wdt:P625 ?coord . bd:serviceParam wikibase:center "Point(${place.lon} ${place.lat})"^^geo:wktLiteral . bd:serviceParam wikibase:radius "${place.radius}" . }
  VALUES ?cls { ${classes} }
  ?item wdt:P31 ?cls .
  ?item wikibase:sitelinks ?links .
  FILTER(?links >= 3)
  FILTER(?item != wd:${place.id})
  OPTIONAL { ?item wdt:P18 ?img }
  OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://de.wikipedia.org/> }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "de,en,es,pt,it,fr" }
} ORDER BY DESC(?links) LIMIT 80`;
}

export function parseSparql(json, place) {
  const seen = new Map();
  for (const b of json?.results?.bindings || []) {
    const id = b.item?.value?.split('/').pop();
    if (!id || seen.has(id)) continue;
    const m = String(b.coord?.value || '').match(/Point\(([-\d.]+) ([-\d.]+)\)/);
    if (!m) continue;
    const name = b.itemLabel?.value || id;
    if (/^Q\d+$/.test(name)) continue; // ohne lesbaren Namen
    const lat = Number(m[2]); const lon = Number(m[1]);
    seen.set(id, {
      key: id, name, description: b.itemDescription?.value || '', lat, lon,
      image: b.img?.value ? commonsThumb(b.img.value) : null,
      fame: Number(b.links?.value) || 0,
      article: b.article?.value || null,
      km: place ? Math.round(distanceKm(place, { lat, lon }) * 10) / 10 : null,
    });
  }
  return [...seen.values()].sort((a, b) => b.fame - a.fame).slice(0, 40);
}

export async function loadCategory(place, cat) {
  return cached(`zuhause:guide:${place.id}:${cat}:${place.radius}`, async () => {
    const j = await getJson(`${WD_SPARQL}?format=json&query=${encodeURIComponent(sparqlFor(place, cat))}`, { headers: { Accept: 'application/sparql-results+json' } });
    return parseSparql(j, place);
  });
}

export function parseOverpass(json, place) {
  const rank = { iwn: 4, nwn: 3, rwn: 2, lwn: 1 };
  return (json?.elements || [])
    .filter((e) => e.tags?.name && e.center)
    .map((e) => ({
      key: `osm:${e.id}`, name: e.tags.name, lat: e.center.lat, lon: e.center.lon,
      description: [e.tags.distance ? `${String(e.tags.distance).replace('.', ',')} km` : null, e.tags.description || e.tags.from && e.tags.to && `${e.tags.from} → ${e.tags.to}` || null].filter(Boolean).join(' · '),
      fame: (e.tags.wikidata || e.tags.wikipedia ? 10 : 0) + (rank[e.tags.network] || 0),
      osm: e.id, km: place ? Math.round(distanceKm(place, e.center) * 10) / 10 : null,
    }))
    .sort((a, b) => b.fame - a.fame || a.km - b.km)
    .slice(0, 30);
}

export async function loadHikes(place) {
  return cached(`zuhause:guide:${place.id}:hikes:${place.radius}`, async () => {
    const r = Math.min(place.radius, 40) * 1000;
    const q = `[out:json][timeout:25];relation["route"="hiking"]["name"](around:${r},${place.lat},${place.lon});out tags center 80;`;
    const j = await getJson(OVERPASS, { method: 'POST', body: `data=${encodeURIComponent(q)}`, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    return parseOverpass(j, place);
  });
}

async function wikiSummary(articleUrl) {
  const title = decodeURIComponent(String(articleUrl).split('/wiki/')[1] || '');
  if (!title) return null;
  return getJson(`https://de.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`).catch(() => null);
}

// Leaflet-Karte (nur wenn erreichbar; sonst ohne Karte)
let leafletLoading = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletLoading) {
    leafletLoading = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
      document.head.append(css);
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
      s.onload = () => (window.L ? resolve(window.L) : reject(new Error('Leaflet')));
      s.onerror = () => { leafletLoading = null; reject(new Error('Leaflet nicht erreichbar')); };
      document.head.append(s);
    });
  }
  return leafletLoading;
}

// ---------- Oberfläche ----------
export function createGuide(root, { ctx, watches }) {
  const spots = ctx.collection('trip_spots');
  let place = store.get('zuhause:guide:last', null);
  let cat = 'highlights';
  let view = 'entdecken'; // oder 'plan'
  let loadToken = 0;
  let map = null;

  const search = h('input', { class: 'input', type: 'search', placeholder: 'Reiseziel, z. B. Madeira, Barcelona, Gardasee', 'aria-label': 'Reiseziel suchen', autocomplete: 'off' });
  const results = h('div', { class: 'list guide-results', hidden: true });
  const quick = h('div', { class: 'segmented compact' });
  const head = h('div', { class: 'guide-head' });
  const body = h('div', { class: 'guide-body' });
  root.append(h('div', { class: 'guide-search' }, search, results), quick, head, body);

  search.addEventListener('input', debounce(async () => {
    const q = search.value.trim();
    if (q.length < 2) { results.hidden = true; return; }
    try {
      const found = await searchPlaces(q);
      results.hidden = !found.length;
      results.replaceChildren(...found.map((p) => h('button', { class: 'list-row', type: 'button', onclick: () => choose(p.id) },
        h('span', { class: 'emoji', text: '📍' }),
        h('span', { class: 'grow' }, h('div', { class: 'title', text: p.label }), p.description ? h('div', { class: 'sub', text: p.description }) : null))));
    } catch { results.hidden = true; toast('Die Ortssuche ist gerade nicht erreichbar.'); }
  }, 300));
  search.addEventListener('keydown', async (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const first = results.querySelector('button');
    if (first) first.click(); else await chooseByName(search.value);
  });

  async function chooseByName(name) {
    try {
      const found = await searchPlaces(name);
      if (!found.length) { toast(`„${name}“ nicht gefunden.`); return; }
      await choose(found[0].id);
    } catch { toast('Die Ortssuche ist gerade nicht erreichbar.'); }
  }

  async function choose(id) {
    results.hidden = true;
    search.value = '';
    search.blur();
    fill(body, h('p', { class: 'hint guide-loading', text: 'Ort wird geladen …' }));
    try {
      place = await placeDetails(id);
      store.set('zuhause:guide:last', place);
      view = 'entdecken';
      cat = 'highlights';
      draw();
    } catch (e) { fill(body, h('p', { class: 'hint', text: e.message || 'Das hat nicht geklappt.' })); }
  }

  function drawQuick() {
    const fromWatches = [...new Set(watches.all().filter((w) => w.kind === 'flight' && !isPast(w)).map(destinationOf).filter(Boolean))];
    const fromSpots = [...new Set(spots.all().map((s) => s.place))].filter((n) => n !== 'Weltkarte');
    const names = [...new Set([...fromSpots, ...fromWatches])].filter((n) => n !== place?.label).slice(0, 8);
    fill(quick, names.map((n) => h('button', { type: 'button', onclick: () => chooseByName(n) }, fromSpots.includes(n) ? '📌 ' : '✈️ ', n)));
  }

  const mySpots = () => (place ? spots.all().filter((s) => s.place === place.label) : []);

  function draw() {
    drawQuick();
    if (!place) {
      fill(head);
      fill(body, h('div', { class: 'empty' },
        h('div', { class: 'big', text: '🧭' }),
        h('strong', { text: 'Wohin geht’s?' }),
        h('span', { text: 'Sucht ein Reiseziel – die App zeigt die bekanntesten Sehenswürdigkeiten, Orte, Wanderungen und Buchten. Merkt euch, was euch gefällt, und plant daraus Tagesrouten.' })));
      return;
    }
    const saved = mySpots();
    fill(head,
      h('div', { class: 'guide-title' },
        h('div', { class: 'grow' }, h('h2', { text: place.label }), h('span', { class: 'hint', text: `Umkreis ${place.radius} km` })),
        h('div', { class: 'segmented' },
          h('button', { type: 'button', 'aria-pressed': String(view === 'entdecken'), onclick: () => { view = 'entdecken'; draw(); } }, 'Entdecken'),
          h('button', { type: 'button', 'aria-pressed': String(view === 'plan'), onclick: () => { view = 'plan'; draw(); } }, `Unser Plan${saved.length ? ` (${saved.length})` : ''}`))),
      view === 'entdecken' ? h('div', { class: 'segmented compact' }, CATEGORIES.map((c) => h('button', { type: 'button', 'aria-pressed': String(c.id === cat), onclick: () => { cat = c.id; draw(); } }, `${c.label}`))) : null);
    if (view === 'plan') drawPlan(); else drawList();
  }

  async function drawList() {
    const token = ++loadToken;
    const p = place;
    const c = cat;
    fill(body, h('div', { class: 'guide-loading' }, h('div', { class: 'spinner' }), h('span', { text: 'Suche die bekanntesten Ziele …' })));
    let items = [];
    let hikes = [];
    let failed = false;
    try { items = await loadCategory(p, c); } catch { failed = true; }
    if (CAT_BY_ID[c].hikes) { try { hikes = await loadHikes(p); } catch { /* Overpass ausgelastet */ } }
    if (token !== loadToken) return;
    if (failed && !hikes.length) {
      fill(body, h('div', { class: 'card' }, h('p', { text: 'Wikidata antwortet gerade nicht. Bitte gleich nochmal versuchen.' }),
        h('button', { class: 'btn small', type: 'button', onclick: () => drawList() }, icon('refresh'), 'Nochmal')));
      return;
    }
    const savedKeys = new Set(mySpots().map((s) => s.item_key));
    fill(body,
      items.length ? h('div', { class: 'spot-list' }, items.map((it, i) => spotCard(it, i + 1, savedKeys.has(it.key), c))) : (hikes.length ? null : h('p', { class: 'hint', text: 'Hier ist nichts Bekanntes eingetragen. Tipp: andere Kategorie oder einen größeren Ort wählen.' })),
      hikes.length ? [h('h3', { class: 'section-title', text: 'Wanderwege (OpenStreetMap)' }),
        h('div', { class: 'list' }, hikes.map((hk) => hikeRow(hk, savedKeys.has(hk.key))))] : null,
      h('p', { class: 'hint source-note', text: 'Sortiert nach Bekanntheit (Zahl der Wikipedia-Sprachversionen). Daten: Wikidata (CC0), Wikipedia, OpenStreetMap-Mitwirkende (ODbL).' }));
  }

  function spotCard(it, rank, saved, c) {
    const btn = h('button', { class: `icon-btn save-btn${saved ? ' on' : ''}`, type: 'button', 'aria-pressed': String(saved), 'aria-label': saved ? `${it.name} aus dem Plan nehmen` : `${it.name} merken` }, icon(saved ? 'check' : 'plus'));
    btn.onclick = (e) => { e.stopPropagation(); toggleSave(it, c); };
    return h('div', { class: 'spot-card', role: 'button', tabindex: '0', onclick: () => openSpot(it, c), onkeydown: (e) => { if (e.key === 'Enter') openSpot(it, c); } },
      h('div', { class: 'spot-img' + (it.image ? '' : ' no-img') },
        it.image ? h('img', { src: it.image, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: (e) => e.target.remove() }) : null,
        h('span', { class: 'spot-rank', text: String(rank) })),
      h('div', { class: 'spot-body' },
        h('div', { class: 'spot-name', text: it.name }),
        it.description ? h('div', { class: 'spot-desc', text: it.description }) : null,
        h('div', { class: 'spot-meta', text: it.km != null ? `${String(it.km).replace('.', ',')} km vom Zentrum` : '' })),
      btn);
  }

  function hikeRow(hk, saved) {
    const btn = h('button', { class: `icon-btn save-btn${saved ? ' on' : ''}`, type: 'button', 'aria-pressed': String(saved), 'aria-label': saved ? `${hk.name} aus dem Plan nehmen` : `${hk.name} merken` }, icon(saved ? 'check' : 'plus'));
    btn.onclick = () => toggleSave(hk, 'natur');
    return h('div', { class: 'list-row' },
      h('span', { class: 'emoji', text: '🥾' }),
      h('a', { class: 'grow plain-link', href: `https://hiking.waymarkedtrails.org/#route?id=${hk.osm}`, target: '_blank', rel: 'noopener noreferrer' },
        h('div', { class: 'title', text: hk.name }), h('div', { class: 'sub', text: [hk.description, hk.km != null ? `${String(hk.km).replace('.', ',')} km entfernt` : null].filter(Boolean).join(' · ') })),
      btn);
  }

  function toggleSave(it, c) {
    const existing = mySpots().find((s) => s.item_key === it.key);
    if (existing) { spots.remove(existing.id); toast(`${it.name} entfernt`); }
    else {
      spots.insert({
        place: place.label.slice(0, 80), item_key: it.key.slice(0, 80), name: it.name.slice(0, 120), category: c,
        lat: it.lat, lon: it.lon, day: null, position: mySpots().length, note: '', image_url: it.image && it.image.length <= 800 ? it.image : null,
      });
      toast(`${it.name} gemerkt`, { actionLabel: 'Zum Plan', onAction: () => { view = 'plan'; draw(); } });
    }
    if (view === 'entdecken') drawList();
  }

  async function openSpot(it, c) {
    const text = h('p', { class: 'spot-text', text: it.description || '' });
    const saved = mySpots().some((s) => s.item_key === it.key);
    const sheet = openSheet({
      title: it.name,
      body: [
        it.image ? h('img', { class: 'rv-img', src: it.image.replace(/width=\d+/, 'width=800'), alt: '', referrerpolicy: 'no-referrer', onerror: (e) => e.target.remove() }) : null,
        text,
        h('div', { class: 'row', style: { flexWrap: 'wrap' } },
          h('a', { class: 'btn secondary', href: `https://www.google.com/maps/search/?api=1&query=${it.lat},${it.lon}`, target: '_blank', rel: 'noopener noreferrer' }, icon('pin'), 'Karte'),
          it.article ? h('a', { class: 'btn secondary', href: it.article, target: '_blank', rel: 'noopener noreferrer' }, icon('external'), 'Wikipedia') : null),
      ],
      footer: [h('button', { class: 'btn', type: 'button', onclick: () => { sheet.close(); toggleSave(it, c); } }, icon(saved ? 'trash' : 'plus'), saved ? 'Aus dem Plan nehmen' : 'Merken')],
    });
    if (it.article) {
      const s = await wikiSummary(it.article);
      if (s?.extract) text.textContent = s.extract;
    }
  }

  // ---------- Plan ----------
  function drawPlan() {
    const saved = mySpots().sort((a, b) => (a.day ?? 99) - (b.day ?? 99) || a.position - b.position);
    if (!saved.length) {
      fill(body, h('div', { class: 'empty' }, h('div', { class: 'big', text: '📌' }), h('strong', { text: 'Noch nichts gemerkt' }),
        h('span', { text: 'Tippt bei Sehenswürdigkeiten auf ＋, dann könnt ihr hier Tage planen und die Route in Google Maps öffnen.' })));
      return;
    }
    const days = [...new Set(saved.map((s) => s.day).filter((d) => d != null))].sort((a, b) => a - b);
    const unplanned = saved.filter((s) => s.day == null);
    const mapEl = h('div', { class: 'guide-map', hidden: true });
    const sug = Math.min(7, Math.max(1, Math.round(saved.length / 4)));
    let nDays = days.length || sug;
    const nLabel = h('strong', { text: '' });
    const updN = () => { nLabel.textContent = `${nDays} ${nDays === 1 ? 'Tag' : 'Tage'}`; };
    updN();
    fill(body,
      mapEl,
      h('div', { class: 'card plan-tools' },
        h('div', { class: 'stepper' },
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Weniger Tage', onclick: () => { nDays = Math.max(1, nDays - 1); updN(); } }, icon('minus')),
          nLabel,
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mehr Tage', onclick: () => { nDays = Math.min(14, nDays + 1); updN(); } }, icon('plus'))),
        h('button', { class: 'btn', type: 'button', onclick: () => autoPlan(nDays) }, icon('route'), 'Auf Tage verteilen')),
      days.map((d) => dayBlock(d, saved.filter((s) => s.day === d))),
      unplanned.length ? dayBlock(null, unplanned) : null);
    drawMap(mapEl, saved);
  }

  function dayBlock(day, list) {
    const color = day != null ? DAY_COLORS[(day - 1) % DAY_COLORS.length] : 'var(--ink-2)';
    const links = day != null ? mapsLinks(list) : [];
    return h('div', { class: 'plan-day guide-day' },
      h('div', { class: 'pd-head' },
        h('span', { class: 'day-dot', style: { background: color } }),
        h('strong', { text: day != null ? `Tag ${day}` : 'Noch keinem Tag zugeordnet' }),
        day != null && list.length > 1 ? h('span', { class: 'hint', text: ` · ca. ${Math.round(list.slice(1).reduce((a, s, i) => a + (s.lat != null && list[i].lat != null ? distanceKm(list[i], s) : 0), 0) * 1.3)} km` }) : null),
      list.map((s, i) => h('div', { class: 'guide-stop' },
        h('span', { class: 'stop-n', style: { background: color }, text: day != null ? String(i + 1) : '•' }),
        h('button', { class: 'grow plain-btn', type: 'button', onclick: () => stopMenu(s) },
          h('div', { class: 'title', text: s.name }),
          h('div', { class: 'sub', text: [s.category === 'geteilt' ? '🔖 Geteilt' : `${CAT_BY_ID[s.category]?.emoji || '📍'} ${CAT_BY_ID[s.category]?.label || ''}`, String(s.note || '').replace(/https:\/\/\S+/, '').trim()].filter(Boolean).join(' · ') })),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': `${s.name} nach oben`, disabled: i === 0, onclick: () => move(list, i, -1) }, icon('up')),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': `${s.name} nach unten`, disabled: i === list.length - 1, onclick: () => move(list, i, 1) }, icon('down')))),
      links.length ? h('div', { class: 'route-links' }, links.map((l, i) => h('a', { class: 'btn small', href: l.url, target: '_blank', rel: 'noopener noreferrer' }, icon('route'), links.length > 1 ? `Route Teil ${i + 1}` : 'Route in Google Maps'))) : null);
  }

  function move(list, i, dir) {
    const arr = [...list];
    const [x] = arr.splice(i, 1);
    arr.splice(i + dir, 0, x);
    arr.forEach((s, idx) => { if (s.position !== idx) spots.patch(s.id, { position: idx }); });
    drawPlan();
  }

  function stopMenu(s) {
    const maxDay = Math.max(1, ...mySpots().map((x) => x.day || 0));
    const noteIn = h('input', { class: 'input', value: s.note || '', maxlength: '200', placeholder: 'z. B. früh hin, Parkplatz knapp' });
    const dayOpts = [...Array.from({ length: Math.min(14, maxDay + 1) }, (_, i) => i + 1), null];
    let chosen = s.day;
    const seg = h('div', { class: 'segmented compact' });
    const drawSeg = () => fill(seg, dayOpts.map((d) => h('button', { type: 'button', 'aria-pressed': String(d === chosen), onclick: () => { chosen = d; drawSeg(); } }, d == null ? 'Ohne Tag' : `Tag ${d}`)));
    drawSeg();
    const sheet = openSheet({
      title: s.name,
      body: [
        h('div', { class: 'field' }, h('span', { text: 'Tag' }), seg),
        h('label', { class: 'field' }, h('span', { text: 'Notiz' }), noteIn),
        /https:\/\/\S+/.test(s.note || '') ? h('a', { class: 'btn secondary', href: s.note.match(/https:\/\/\S+/)[0], target: '_blank', rel: 'noopener noreferrer' }, icon('external'), 'Seite öffnen') : null,
        s.lat != null ? h('a', { class: 'btn secondary', href: `https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lon}`, target: '_blank', rel: 'noopener noreferrer' }, icon('pin'), 'In Google Maps') : null,
      ],
      footer: [
        h('button', { class: 'btn danger', type: 'button', onclick: () => { spots.remove(s.id); sheet.close(); drawPlan(); } }, icon('trash'), 'Entfernen'),
        h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
          const patch = { note: noteIn.value.trim().slice(0, 200) };
          if (chosen !== s.day) { patch.day = chosen; patch.position = mySpots().filter((x) => x.day === chosen).length; }
          spots.patch(s.id, patch);
          sheet.close();
          drawPlan();
        } }),
      ],
    });
  }

  function autoPlan(n) {
    const groups = splitIntoDays(mySpots().filter((s) => s.category !== 'geteilt'), n);
    groups.forEach((g, gi) => g.forEach((s, i) => spots.patch(s.id, { day: gi + 1, position: i })));
    toast(`Auf ${groups.length} ${groups.length === 1 ? 'Tag' : 'Tage'} verteilt – nahe Orte am selben Tag.`);
    drawPlan();
  }

  async function drawMap(el, saved) {
    const pts = saved.filter((s) => s.lat != null);
    if (!pts.length) return;
    try {
      const L = await loadLeaflet();
      if (!el.isConnected) return;
      el.hidden = false;
      map?.remove();
      map = L.map(el, { zoomControl: false, attributionControl: true });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(map);
      const byDay = new Map();
      for (const s of pts) {
        const color = s.day != null ? DAY_COLORS[(s.day - 1) % DAY_COLORS.length] : '#5A6761';
        L.circleMarker([s.lat, s.lon], { radius: 8, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 }).bindTooltip(s.name).addTo(map);
        if (s.day != null) { if (!byDay.has(s.day)) byDay.set(s.day, []); byDay.get(s.day).push(s); }
      }
      for (const [d, list] of byDay) {
        const sorted = list.sort((a, b) => a.position - b.position);
        if (sorted.length > 1) L.polyline(sorted.map((s) => [s.lat, s.lon]), { color: DAY_COLORS[(d - 1) % DAY_COLORS.length], weight: 3, opacity: 0.7, dashArray: '6 6' }).addTo(map);
      }
      map.fitBounds(L.latLngBounds(pts.map((s) => [s.lat, s.lon])), { padding: [24, 24], maxZoom: 13 });
    } catch { el.hidden = true; }
  }

  const unsub = spots.subscribe(() => { if (view === 'plan' && !root.hidden && !document.querySelector('dialog.sheet')) drawPlan(); drawQuick(); });
  draw();

  return {
    async show(name, plan = false) {
      if (name && name !== place?.label) await chooseByName(name);
      if (plan && (!name || name === place?.label)) view = 'plan';
      draw();
    },
    destroy() { unsub(); map?.remove(); },
  };
}
