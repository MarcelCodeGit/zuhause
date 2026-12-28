// Weltkarte („Reisen“ → „Weltkarte“): die Oberfläche über dem Kartenmotor.
// Kugel mit Suche, Preisen und Herzen. Ein Tipp öffnet einen Ort: Umkreis, zehn Bilder, Aktivitäten, fünf Orte in der Nähe.
import { h, icon, toast, openSheet, store, fmtPrice, debounce, fill } from '../../../ui.js';
import { createWorld } from './map.js';
import { PALETTES } from './style.js';
import { distanceKm } from './geo.js';
import { KM, CATS, KIND_NAME, loadPlace, activities, mixed, nearby, choosePhotos, aboutPlace, findPlaces, islandOf } from './data.js';
import { AIRPORTS, AIRPORT_POS } from '../airports.js';
import { HOME, nearestAirport } from '../goals.js';
import { travellers, isPast, placeOfAirport } from '../common.js';

const KEY = 'zuhause:karte';
const BOX = 'Weltkarte'; // Herzen liegen als Merkzettel in trip_spots, so sehen sie beide
const WIDE = window.matchMedia('(min-width: 900px), (min-width: 640px) and (max-height: 540px)');
// Ansichten der Karte: Name und ein Satz, was man bekommt
const LOOKS = {
  satellit: ['Satellit', 'Echte Bilder aus dem All, auch nah gestochen scharf.'],
  natur: ['Natur', 'Sanft gezeichnet, mit Bergen und Tälern.'],
  schlicht: ['Schlicht', 'Flach und hell, ohne Berge und Höhen. Braucht am wenigsten Daten.'],
  grau: ['Grau', 'Ganz ruhig in Grautönen, mit Bergen.'],
};
const HEART = 'M12 20.5S3.5 15.6 3.5 9.4A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.4c0 6.2-8.5 11.1-8.5 11.1Z';

const plain = (s) => String(s || '').toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const num = (n) => new Intl.NumberFormat('de-DE').format(n);
const away = (d) => (d < 1 ? 'genau hier' : `${num(Math.round(d))} km`);
const upper = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const mapsUrl = (p, name = p.name) => (name ? `https://www.google.com/maps/search/${encodeURIComponent(name)}/@${p.lat.toFixed(5)},${p.lon.toFixed(5)},14z` : `https://www.google.com/maps/search/?api=1&query=${p.lat.toFixed(5)},${p.lon.toFixed(5)}`);
const out = (href, props, ...kids) => h('a', { href, target: '_blank', rel: 'noopener noreferrer', ...props }, ...kids);
// Kurze Namen für Schilder und Knöpfe
const SHORT = { PMI: 'Mallorca', TFS: 'Teneriffa', TFN: 'Teneriffa', JFK: 'New York', EWR: 'New York', PDL: 'Azoren' };
const cityOf = (code) => SHORT[code] || placeOfAirport(code);
const CODE_OF = Object.fromEntries([...AIRPORTS].reverse().map(([c]) => [plain(placeOfAirport(c)), c])); // der erste Eintrag gewinnt

let current = null;
export function openWorldMap(opts) {
  current ||= build(opts, () => { current = null; });
  if (opts.start) current.start(opts.start);
  return current;
}

function build({ ctx, watches, openForm, showWatch, openPlan }, onGone) {
  const { palette: old, ...kept } = store.get(KEY, {}); // bis 2.8 gab es nur die Farben „natur“ und „grau“
  const set = { look: old === 'grau' ? 'grau' : 'satellit', threeD: true, calm: null, ratio: 3, step: 2, hidden: [], last: [], ...kept };
  if (!LOOKS[set.look]) set.look = 'satellit';
  const save = () => store.set(KEY, { ...set, hidden: set.hidden.slice(-300), last: set.last.slice(0, 8) });
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const calm = () => set.calm ?? (still || (navigator.deviceMemory || 8) <= 2);
  const spots = ctx.collection('trip_spots');
  const uid = String(ctx.user?.id || 'ich').replace(/-/g, '').slice(-8);
  const partner = (ctx.members || []).find((m) => m.user_id !== ctx.user?.id)?.display_name || '';

  // ---------- Zurück-Taste: jede Ebene (Karte, Ort, Bild, Suche) ist ein Schritt im Verlauf ----------
  const stack = []; let after = null; let alive = true;
  const enter = (undo) => { stack.push(undo); window.history.pushState({ wk: stack.length }, ''); };
  const onPop = (e) => {
    const to = Math.min(stack.length, Number(e.state?.wk) || 0);
    while (stack.length > to) stack.pop()();
    const f = after; after = null; f?.();
  };
  const back = (n = 1, then = null) => { after = then; if (stack.length) window.history.go(-Math.min(n, stack.length)); else { after = null; then?.(); } };
  const leave = (then) => back(stack.length, then);
  const onHash = () => { if (!window.location.hash.startsWith('#/reisen')) destroy(); };
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { e.preventDefault(); back(); } };

  // ---------- Gerüst ----------
  let root = null; let world = null; let queued = null; let place = null; let data = null; let km = KM[set.step]; let loadId = 0; let visit = 0; let at = 'off';
  let cat = 'Alles'; let all = false; let shots = []; let hot = -1;
  const mapEl = h('div', { class: 'wk-map' });
  const round = (label, ic, onclick, cls = '') => h('button', { class: `wk-round ${cls}`, type: 'button', 'aria-label': label, title: label, onclick }, typeof ic === 'string' ? icon(ic) : ic);
  const backBtn = h('button', { class: 'wk-pill wk-back', type: 'button', onclick: () => back() }, icon('globe'), 'Weltkugel');
  const title = h('h2', { class: 'wk-title' }, 'Wohin als', h('br'), 'Nächstes?');
  const top = h('div', { class: 'wk-top' }, title, backBtn, h('div', { class: 'wk-tools' }, round('Ansicht der Karte', 'layers', openLook), round('Weltkarte schließen', 'close', () => leave())));
  const zoom = h('div', { class: 'wk-zoom' }, round('Näher heran', 'plus', () => world?.zoomBy(1.1)), round('Weiter weg', 'minus', () => world?.zoomBy(-1.1)));
  const findBtn = h('button', { class: 'wk-find', type: 'button', onclick: openSearch }, icon('search'), 'Ort suchen, z. B. Paris');
  const quick = h('div', { class: 'wk-go' });
  const credit = h('button', { class: 'wk-credit', type: 'button', onclick: openLook });
  const paintCredit = () => { const flat = PALETTES[set.look].flat; credit.textContent = `© ${flat ? '' : 'EOX, '}OpenStreetMap, OpenFreeMap${flat ? '' : ', Mapterhorn'}`; root?.setAttribute('data-look', set.look); };
  const foot = h('div', { class: 'wk-foot' }, findBtn, quick);

  const nameEl = h('h2', { tabindex: '-1' }); const subEl = h('p', { class: 'wk-sub' });
  const heartBtn = h('button', { class: 'wk-hearts', type: 'button', onclick: toggleHeart });
  const grip = h('div', { class: 'wk-grip' }, h('i', { class: 'wk-bar' }), h('div', { class: 'wk-head' }, h('div', {}, nameEl, subEl), heartBtn));
  const kmText = h('b'); const range = h('input', { class: 'wk-range', type: 'range', min: '0', max: String(KM.length - 1), step: '1', 'aria-label': 'Umkreis in Kilometern' });
  const ticks = h('div', { class: 'wk-ticks' }, KM.map((k, i) => h('button', { type: 'button', text: String(k), 'aria-label': `${k} Kilometer`, onclick: () => setStep(i) })));
  const picInfo = h('span', { class: 'wk-small' }); const pics = h('div', { class: 'wk-pics' });
  const filters = h('div', { class: 'wk-fil', role: 'group', 'aria-label': 'Art der Aktivität' }); const actList = h('div', { class: 'wk-acts' });
  const nearTitle = h('h3'); const nearList = h('div', { class: 'wk-near' });
  const nearSec = h('section', {}, h('div', { class: 'wk-sect' }, nearTitle), nearList);
  const flight = h('section'); const about = h('section');
  const body = h('div', { class: 'wk-body' },
    h('section', { class: 'wk-km' }, h('div', { class: 'wk-sect' }, h('h3', { text: 'Umkreis' }), kmText), range, ticks),
    h('section', {}, h('div', { class: 'wk-sect' }, h('h3', { text: 'Bilder' }), picInfo), pics),
    h('section', {}, h('div', { class: 'wk-sect' }, h('h3', { text: 'Was ihr dort machen könnt' })), filters, actList),
    nearSec, flight, about,
    h('p', { class: 'wk-small wk-src', text: 'Bilder: Wikimedia Commons und Foto-Dienste, Name und Quelle stehen am großen Bild. Orte: Wikidata. Wege: OpenStreetMap-Mitwirkende. Tipps: Wikivoyage (CC BY-SA).' }));
  const sheet = h('section', { class: 'wk-sheet', 'aria-label': 'Ort', inert: true }, grip, body);

  const rail = h('div', { class: 'wk-rail' }); const vText = h('div', { class: 'wk-vtext' });
  const viewer = h('div', { class: 'wk-viewer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Bild groß', hidden: true }, rail, vText, round('Bild schließen', 'close', () => back(), 'wk-vclose'));
  const input = h('input', { class: 'wk-input', type: 'search', placeholder: 'Stadt, Insel, Berg …', 'aria-label': 'Ort suchen', autocomplete: 'off', enterkeyhint: 'search' });
  const hits = h('div', { class: 'wk-hits' });
  const search = h('div', { class: 'wk-search', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Ort suchen', hidden: true }, h('div', { class: 'wk-sbar' }, icon('search'), input, h('button', { type: 'button', text: 'Abbrechen', onclick: () => back() })), hits);
  const wait = h('div', { class: 'wk-wait', 'aria-hidden': 'true' }, h('i'));
  root = h('div', { class: 'wk', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Weltkarte', dataset: { mode: 'world', state: 'load' } }, wait, mapEl, credit, top, zoom, foot, sheet, viewer, search);

  const app = document.getElementById('app'); const theme = document.querySelector('meta[name="theme-color"]'); const oldTheme = theme?.content;
  if (app) app.inert = true; if (theme) theme.content = '#0B0D10';
  document.documentElement.classList.add('wk-open');
  document.body.append(root);
  enter(destroy);
  window.addEventListener('popstate', onPop); window.addEventListener('hashchange', onHash); window.addEventListener('keydown', onKey);
  root.toggleAttribute('data-calm', calm()); paintCredit();
  findBtn.focus({ preventScroll: true });

  // ---------- Kartenmotor starten ----------
  (async () => {
    try {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) throw new Error('webgl');
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      const w = await createWorld(mapEl, { palette: set.look, threeD: set.threeD, calm: calm(), ratio: set.ratio, onRatio: (r) => { set.ratio = r; save(); }, onTap, onMove: (m) => { root.classList.toggle('near', m.close); }, onGrab: () => { if (at === 'peek' && !WIDE.matches) setSheet('mini'); }, onSlow, onError });
      if (!alive) { w.destroy(); return; }
      world = w; await w.ready;
      if (!alive) return;
      root.dataset.state = 'ready';
      if (queued) { const q = queued; queued = null; start(q); } else paintPins();
    } catch (e) { console.warn('Weltkarte:', e); if (alive) broken(); }
  })();
  function broken() {
    root.dataset.state = 'broken'; foot.hidden = true; zoom.hidden = true;
    fill(mapEl, h('div', { class: 'wk-broken' }, h('p', { text: navigator.onLine === false ? 'Ohne Internet kann die Karte beim ersten Mal nicht starten.' : 'Dieses Gerät kann die Karte leider nicht zeichnen. Die Reiseziele funktionieren trotzdem.' }), h('button', { class: 'wk-pill', type: 'button', text: 'Zu den Reisezielen', onclick: () => leave(() => openPlan?.('', false)) })));
  }
  let told = false;
  function onError(what) {
    if (told || (what !== 'planet' && what !== 'satellit')) return; told = true;
    toast(what === 'planet' ? 'Der Kartendienst antwortet gerade nicht. Ihr seht die einfache Karte.' : 'Die Satellitenbilder kommen gerade nicht an. Ihr seht so lange die gezeichnete Karte.');
  }
  function onSlow() {
    if (set.calm !== null) return; set.calm = true; save(); world.setCalm(true); root.toggleAttribute('data-calm', true);
    toast('Die Karte läuft jetzt ruhiger, damit nichts ruckelt.', { actionLabel: 'Rückgängig', onAction: () => { set.calm = false; save(); world?.setCalm(false); root.toggleAttribute('data-calm', false); }, duration: 6000 });
  }

  // ---------- Weltsicht: Schnellwahl, Preise, Herzen ----------
  const toPlace = ([name, lat, lon, k, cap, hol]) => ({ name, lat, lon, pop: k, cap, hol });
  function byAirport(code) {
    const a = AIRPORT_POS[code]; if (!a) return null; const p = { lat: a[0], lon: a[1] }; const label = placeOfAirport(code); let best = null; let score = -1;
    for (const x of world?.places() || []) {
      if (Math.abs(x[1] - p.lat) > 0.6) continue; const d = distanceKm(p, { lat: x[1], lon: x[2] }); if (d > 48) continue;
      const s = ((plain(x[0]) === plain(label) ? 5000 : 0) + x[3] + x[5] * 400 + 5) / (1 + d / 18); if (s > score) { score = s; best = x; }
    }
    return best ? toPlace(best) : { name: label, ...p };
  }
  const activeFlights = () => watches.all().filter((w) => w.kind === 'flight' && w.active && !isPast(w));
  const codeOf = (w) => String(w.params?.to || '').split(',')[0].trim().toUpperCase();
  const each = (w, price) => (price == null ? null : Math.round(Number(price) / travellers(w)));
  // Günstigste Funde: eigene Flugwächter und „Überall hin“, Preis pro Person
  function finds() {
    const by = new Map();
    for (const w of activeFlights()) { const code = codeOf(w); if (AIRPORT_POS[code] && !by.has(code)) by.set(code, { code, name: cityOf(code), price: each(w, w.last_price), watch: w }); }
    for (const w of watches.all().filter((x) => x.kind === 'explore' && x.active && !isPast(x))) {
      for (const d of (Array.isArray(w.last_result?.destinations) ? w.last_result.destinations : []).slice(0, 14)) {
        const code = AIRPORT_POS[d.code] ? d.code : CODE_OF[plain(d.name)]; const price = each(w, d.price);
        if (code && !by.has(code)) by.set(code, { code, name: cityOf(code), price, found: true });
      }
    }
    return [...by.values()];
  }
  function paintPins() {
    if (!world || place) return;
    const items = finds().map((f) => ({ lat: AIRPORT_POS[f.code][0], lon: AIRPORT_POS[f.code][1], kind: 'preis', label: f.price ? `${f.name} ${fmtPrice(f.price)}` : f.name, go: () => byAirport(f.code) }));
    for (const g of hearts()) if (g.mine && g.theirs) items.unshift({ lat: g.lat, lon: g.lon, kind: 'herz', label: g.name, go: () => g });
    world.setPins(items, (it) => go(it.go()));
    paintQuick();
  }
  function paintQuick() {
    const names = []; const add = (label, get) => { if (names.length < 2 && !names.some((n) => plain(n.label) === plain(label))) names.push({ label, get }); };
    for (const f of finds().filter((x) => x.watch)) add(f.name, () => byAirport(f.code));
    if (set.last[0]) add(set.last[0].name, () => set.last[0]);
    add('Madeira', () => byAirport('FNC')); add('Mallorca', () => byAirport('PMI'));
    fill(quick, names.map((n) => h('button', { type: 'button', text: n.label, onclick: () => go(n.get()) })), h('button', { class: 'wk-dice', type: 'button', 'aria-label': 'Zufälliges Urlaubsziel', title: 'Zufälliges Urlaubsziel', onclick: surprise }, icon('shuffle')));
  }
  function surprise() { const l = (world?.places() || []).filter((x) => x[5] === 2 && distanceKm(HOME, { lat: x[1], lon: x[2] }) > 150); if (l.length) go(toPlace(l[Math.floor(Math.random() * l.length)])); }

  // Ziel von außen (Link, Preiswächter): Flughafen-Kürzel, Name oder fertiger Ort
  async function start(s) {
    if (!world) { queued = s; return; }
    if (s.lat != null) { go(s); return; }
    await world.loaded; if (!alive) return;
    if (s.code && AIRPORT_POS[s.code]) { go(byAirport(s.code)); return; }
    const q = plain(s.name); const own = q && world.places().find((x) => plain(x[0]) === q);
    if (own) { go(toPlace(own)); return; }
    const found = await findPlaces(s.name).catch(() => []);
    if (found[0]) go(found[0]); else toast(`„${s.name}“ ist nicht dabei. Versucht es über die Suche.`);
  }

  // ---------- Tippen auf die Karte ----------
  function onTap({ point, hit, near, zoom: z, nearest }) {
    if (hit) { go({ name: hit.name, lat: hit.lat, lon: hit.lon, ele: hit.ele, kind: hit.peak ? 'berg' : hit.island ? 'insel' : 'ort' }); return; }
    if (z < 5.3) { world.goCloser(point, Math.max(z + 2.2, 4.6)); return; }
    const n = near && near.km < 25 ? near : nearest();
    go({ ...point, anon: true, name: n && n.km < 120 ? `Bei ${n.name}` : 'Dieser Punkt' });
  }

  // ---------- Ort öffnen ----------
  const view = () => {
    const W = root.clientWidth; const H = root.clientHeight;
    if (WIDE.matches) return { top: 16, bottom: H - 16, left: Math.min(W * 0.5, sheet.offsetWidth + 24) };
    return { top: 66, bottom: H - (at === 'mini' ? grip.offsetHeight + 12 : sheet.offsetHeight * 0.57) - 6 };
  };
  function go(p) {
    if (!world) { queued = p; return; }
    const was = place; const my = ++visit; place = { ...p }; data = null; cat = 'Alles'; all = false; shots = []; hot = -1;
    if (p.kind === 'insel' && set.step < 4) set.step = 4;
    km = KM[set.step];
    if (!p.anon) { set.last = [{ name: p.name, lat: p.lat, lon: p.lon, key: p.key, text: p.text, kind: p.kind }, ...set.last.filter((l) => plain(l.name) !== plain(p.name))].slice(0, 8); save(); }
    if (!was) enter(home);
    root.dataset.mode = 'place'; root.classList.remove('near'); foot.inert = true;
    world.setPins([]); world.setDots([]); world.setHot(null);
    body.scrollTop = 0; paintRange(); paintHead(); paintWaiting(); paintFlight(); fill(about);
    if (was) { setSheet('peek'); sheet.animate?.([{ opacity: 0.35 }, { opacity: 1 }], { duration: calm() ? 1 : 420, easing: 'ease-out' }); }
    const landed = world.openPlace(p, km, was || WIDE.matches ? view() : { top: 66, bottom: root.clientHeight - sheet.offsetHeight * 0.57 - 6 }, !was);
    world.setArea(p, km);
    if (!was) setTimeout(() => { if (my === visit) { setSheet('peek'); nameEl.focus({ preventScroll: true }); } }, calm() ? 30 : 1250);
    load();
    landed.then(() => { if (my !== visit) return; if (!data?.self?.ele && !place.ele) { place.ground = world.elevation(p); paintHead(); } world.orbit(); });
  }
  function home() {
    loadId++; visit++; place = null; data = null; setSheet('off'); root.dataset.mode = 'world'; foot.inert = false;
    world?.goHome(); setTimeout(() => { if (alive) paintPins(); }, calm() ? 0 : 1500); findBtn.focus({ preventScroll: true });
  }
  async function load() {
    const my = ++loadId; const p = place; if (!p) return;
    pics.classList.add('busy');
    try {
      await loadPlace(p, km, { hint: islandOf(p), ask: (l) => ctx.backend.placePhotos?.(l) || [], on: (what, st) => {
        if (my !== loadId) return; data = st;
        if (what === 'places') { paintHead(); paintNear(); paintAbout(); }
        if (what === 'photos') { paintPhotos(); paintNear(); paintDots(); }
        if (what === 'done') { paintActs(); paintNear(); } else paintActsSoon();
      } });
    } catch (e) { console.warn('Weltkarte:', e); if (my === loadId) { data ||= { places: [], paths: [], tips: [], photos: [], failed: ['orte'], done: true }; paintPhotos(); paintActs(); } }
  }
  const loadSoon = debounce(load, 380);
  const paintActsSoon = debounce(() => { if (place && data) paintActs(); }, 700);

  // ---------- Karte von unten: klein, halb, ganz ----------
  function setSheet(to) {
    at = to; sheet.dataset.at = to; root.dataset.sheet = to; sheet.inert = to === 'off'; sheet.style.transform = '';
    root.style.setProperty('--grip', `${grip.offsetHeight}px`);
  }
  const snap = () => { const H = sheet.offsetHeight; return { full: 0, peek: H * 0.43, mini: H - grip.offsetHeight - 10 }; };
  let drag = null;
  const dragStart = (y) => { if (WIDE.matches || at === 'off') return; drag = { y, m: 0, from: snap()[at], t: performance.now(), v: 0 }; sheet.classList.add('drag'); };
  const dragMove = (y) => { if (!drag) return; const m = y - drag.y; const t = performance.now(); drag.v = (m - drag.m) / Math.max(1, t - drag.t); drag.m = m; drag.t = t; sheet.style.transform = `translateY(${Math.max(0, drag.from + m)}px)`; };
  const dragEnd = () => {
    if (!drag) return; const { m, from, v } = drag; drag = null; sheet.classList.remove('drag');
    if (Math.abs(m) < 7) { setSheet(at === 'peek' ? 'full' : 'peek'); return; }
    const goal = from + m + v * 160; const to = Object.entries(snap()).sort((a, b) => Math.abs(a[1] - goal) - Math.abs(b[1] - goal))[0][0];
    const was = at; setSheet(to); if (place && to !== 'full' && was !== to) world.reframe(place, km, view());
  };
  grip.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; try { grip.setPointerCapture(e.pointerId); } catch { /* egal */ } dragStart(e.clientY); });
  grip.addEventListener('pointermove', (e) => dragMove(e.clientY));
  grip.addEventListener('pointerup', dragEnd); grip.addEventListener('pointercancel', dragEnd);
  // Ganz oben im Inhalt nach unten ziehen klappt die Karte wieder ein
  let pull = null;
  body.addEventListener('touchstart', (e) => { pull = body.scrollTop <= 0 && !e.target.closest('input') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, on: false } : null; }, { passive: true });
  body.addEventListener('touchmove', (e) => {
    if (!pull) return; const dx = e.touches[0].clientX - pull.x; const dy = e.touches[0].clientY - pull.y;
    if (!pull.on) { if (Math.abs(dx) > 10 || dy < -6) { pull = null; return; } if (dy < 10) return; pull.on = true; dragStart(pull.y); }
    e.preventDefault(); dragMove(e.touches[0].clientY);
  }, { passive: false });
  for (const ev of ['touchend', 'touchcancel']) body.addEventListener(ev, () => { if (pull?.on) dragEnd(); pull = null; });
  body.addEventListener('scroll', () => { if (body.scrollTop > 40 && at === 'peek' && !WIDE.matches) setSheet('full'); }, { passive: true });

  // ---------- Inhalt ----------
  function paintHead() {
    if (!place) return; const me = data?.self; if (data?.land) place.land = data.land; const land = place.land || ''; const ele = place.ele || me?.ele || place.ground || null; const kind = me?.kind || place.kind;
    nameEl.textContent = place.name;
    const text = upper(me?.text || place.text || (kind && kind !== 'ort' ? KIND_NAME[kind] : ''));
    const high = ele && ele > (kind === 'berg' ? 0 : 150) ? (kind === 'berg' ? `${num(ele)} m hoch` : `auf ${num(ele)} m Höhe`) : '';
    subEl.textContent = [text, land && !text.includes(land) ? land : '', high].filter(Boolean).join(', ') || (data ? '' : ' ');
    paintHearts();
  }
  function paintRange() {
    range.value = String(set.step); range.style.setProperty('--p', `${(set.step / (KM.length - 1)) * 100}%`); range.setAttribute('aria-valuetext', km ? `${km} Kilometer` : 'Nur dieser Ort');
    kmText.textContent = km ? `${km} km` : 'Nur hier'; [...ticks.children].forEach((b, i) => b.classList.toggle('on', i === set.step));
  }
  function setStep(i) {
    if (!place || i === set.step) return; set.step = i; km = KM[i]; save(); paintRange();
    world.setArea(place, km); world.reframe(place, km, view());
    if (data) { paintPhotos(); paintNear(); paintActs(); paintDots(); } // sofort mit dem weiter, was schon da ist
    loadSoon();
  }
  range.addEventListener('input', () => setStep(Number(range.value)));

  function paintWaiting() {
    picInfo.textContent = ''; pics.classList.add('busy'); pics.scrollLeft = 0;
    fill(pics, [0, 1, 2].map(() => h('span', { class: 'wk-pic wk-skel' })));
    fill(filters); fill(actList, [0, 1, 2, 3].map(() => h('span', { class: 'wk-line wk-skel' })));
    nearSec.hidden = false; nearTitle.textContent = 'Schöne Orte in der Nähe'; fill(nearList, [0, 1, 2].map(() => h('span', { class: 'wk-line wk-skel' })));
  }
  const inside = (d) => d <= Math.max(km, 1.5) * 1.05;
  const again = (text) => h('div', { class: 'wk-none' }, h('p', { text }), h('button', { class: 'wk-pill', type: 'button', text: 'Nochmal versuchen', onclick: () => { paintWaiting(); load(); } }));
  function paintPhotos() {
    const keep = shots[hot]?.id; const old = shots.map((s) => s.id).join();
    shots = choosePhotos(data.photos.filter((p) => inside(p.place.km)), { km, hidden: set.hidden });
    pics.classList.remove('busy');
    if (shots.length && shots.map((s) => s.id).join() === old && pics.querySelector('button')) return;
    const n = new Set(shots.map((s) => s.place.key)).size;
    picInfo.textContent = shots.length ? (n > 1 ? `${shots.length} aus ${n} Orten` : `${shots.length}`) : '';
    if (!shots.length) {
      hot = -1; world.setHot(null);
      const failed = data.failed.includes('orte') && data.failed.includes('staedte');
      fill(pics, failed ? again(navigator.onLine === false ? 'Ihr seid offline. Schon besuchte Orte gehen trotzdem.' : 'Die Ortsdaten antworten gerade nicht.') : h('div', { class: 'wk-none' }, h('p', { text: navigator.onLine === false ? 'Ohne Internet gibt es keine Bilder.' : km < 50 ? 'Hier gibt es noch kein schönes Bild. Stellt den Umkreis größer.' : 'Hier gibt es noch kein schönes Bild.' })));
      return;
    }
    fill(pics, shots.map((s, i) => h('button', { class: 'wk-pic', type: 'button', style: `--i:${Math.min(i, 4)}`, 'aria-label': `${s.place.name}, ${away(s.place.km)}, Bild öffnen`, onclick: () => openViewer(i) },
      h('img', { src: s.src, alt: '', loading: i < 3 ? 'eager' : 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', onload: (e) => e.target.classList.add('ok'), onerror: () => lost(s) }),
      h('span', { class: 'wk-cap' }, h('b', { text: s.place.name }), h('small', { text: s.place.km < 1 ? 'Genau hier' : `${away(s.place.km)} entfernt` })))));
    const stay = Math.max(0, shots.findIndex((s) => s.id === keep)); pics.scrollLeft = stay ? pics.children[stay].offsetLeft - pics.children[0].offsetLeft : 0;
    hot = -1; followPhotos();
  }
  const gone = new Set();
  function lost(s) { if (gone.has(s.id) || !data) return; gone.add(s.id); data.photos = data.photos.filter((p) => p.id !== s.id); if (viewer.hidden) paintPhotos(); }
  // Das Bild in der Mitte zeigt auf der Karte, wo es ist
  function followPhotos() {
    const cards = [...pics.querySelectorAll('button.wk-pic')]; if (!cards.length || !place) return;
    const mid = pics.scrollLeft + pics.clientWidth / 2 + pics.offsetLeft; let best = 0;
    cards.forEach((c, i) => { if (Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid) < Math.abs(cards[best].offsetLeft + cards[best].offsetWidth / 2 - mid)) best = i; });
    if (pics.scrollLeft < 8) best = 0;
    if (best !== hot) { hot = best; const s = shots[best]; if (s) world.setHot(s.place, s.place.km < 1 ? s.place.name : `${s.place.name}, ${away(s.place.km)}`); }
  }
  let ticking = false;
  pics.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; followPhotos(); }); } }, { passive: true });
  const toPhoto = (i) => { const c = pics.children; if (c[i]) pics.scrollTo({ left: c[i].offsetLeft - c[0].offsetLeft, behavior: calm() ? 'auto' : 'smooth' }); };

  const five = () => nearby((data?.places || []).filter((p) => p.km <= Math.max(km, 30)), km);
  function paintNear() {
    if (!data) return; const list = five(); nearSec.hidden = !list.length && Boolean(data.places.length || data.done);
    if (!list.length) return;
    nearTitle.textContent = list.length > 1 ? `${list.length} schöne Orte in der Nähe` : 'Ein schöner Ort in der Nähe';
    fill(nearList, list.map((p, i) => {
      const pic = data.photos.filter((x) => x.place.key === p.key).sort((a, b) => b.base - a.base)[0];
      return h('button', { type: 'button', style: `--i:${i}`, onclick: () => go(p) },
        h('span', { class: 'wk-thumb' }, pic ? h('img', { src: pic.small, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: (e) => e.target.remove() }) : null),
        h('span', { class: 'grow' }, h('b', { text: p.name }), h('small', { text: [upper(p.text) || KIND_NAME[p.kind], away(p.km)].filter(Boolean).join(', ') })), icon('right'));
    }));
  }
  function paintDots() {
    const seen = new Set(); const items = [];
    for (const p of [...shots.map((s) => s.place), ...five()]) if (!seen.has(p.key) && p.km >= 0.4) { seen.add(p.key); items.push(p); }
    world.setDots(items, (p) => { const i = shots.findIndex((s) => s.place.key === p.key); if (i >= 0) { if (at === 'mini') setSheet('peek'); body.scrollTop = 0; toPhoto(i); } else go(p); });
  }

  // ---------- Aktivitäten ----------
  function paintActs() {
    if (!data || !place) return;
    const list = activities(data, km); const have = CATS.filter((c) => c === 'Alles' || c === 'Essen' || list.some((a) => a.cat === c));
    if (!have.includes(cat)) cat = 'Alles';
    if (!list.length && !data.done) return;
    fill(filters, list.length ? have.map((c) => h('button', { type: 'button', 'aria-pressed': String(c === cat), text: c, onclick: () => { cat = c; all = false; paintActs(); } })) : null);
    const rows = cat === 'Alles' ? mixed(list) : list.filter((a) => a.cat === cat); const show = rows.slice(0, all ? 60 : 8);
    fill(actList, show.map((a, i) => h('button', { class: 'wk-act', type: 'button', style: `--i:${Math.min(i, 9)}`, onclick: () => openAct(a) },
      h('span', { class: 'grow' }, h('b', { text: a.name }), h('small', { text: a.sub || a.cat })),
      h('em', { text: a.ele ? `${num(a.ele)} m` : away(a.km) }))),
    rows.length > show.length ? h('button', { class: 'wk-more', type: 'button', text: `Alle ${rows.length} zeigen`, onclick: () => { all = true; paintActs(); } }) : null,
    cat === 'Essen' ? [['Restaurants', 'Restaurants bei Google Maps'], ['Cafés', 'Cafés bei Google Maps']].map(([q, label]) => out(`https://www.google.com/maps/search/${encodeURIComponent(q)}/@${place.lat.toFixed(5)},${place.lon.toFixed(5)},14z`, { class: 'wk-act' }, h('span', { class: 'grow' }, h('b', { text: label }), h('small', { text: 'Mit Bewertungen und Öffnungszeiten' })), icon('external'))) : null,
    !rows.length && cat !== 'Essen' ? h('p', { class: 'wk-small', text: km < 50 ? 'Hier ist nichts eingetragen. Stellt den Umkreis größer.' : 'Hier ist nichts eingetragen.' }) : null);
  }
  const GUIDE_CAT = { Wandern: 'natur', Strand: 'strand' };
  function openAct(a) {
    const key = String(a.key).slice(0, 80); const planned = () => spots.all().find((s) => s.place === place.name.slice(0, 80) && s.item_key === key);
    const pic = a.place && data.photos.find((p) => p.place.key === a.place.key); const text = h('p', { class: 'wk-long', text: a.text || a.sub || '' });
    const more = a.url || a.place?.article;
    const dlg = openSheet({
      title: a.name,
      body: [pic ? h('img', { class: 'rv-img', src: pic.src, alt: '', referrerpolicy: 'no-referrer', onerror: (e) => e.target.remove() }) : null,
        h('p', { class: 'hint', text: [a.cat, a.km < 1 ? 'genau hier' : `${away(a.km)} entfernt`, a.ele ? `${num(a.ele)} m hoch` : ''].filter(Boolean).join(', ') }), text,
        h('div', { class: 'wk-btns' },
          h('button', { class: 'btn secondary', type: 'button', onclick: () => { dlg.close(); body.scrollTop = 0; setSheet(WIDE.matches ? 'peek' : 'mini'); world.setHot({ key: a.key, lat: a.lat, lon: a.lon }, a.name); world.reframe(place, km, view()); } }, icon('pin'), 'Auf der Karte'),
          out(mapsUrl(a), { class: 'btn secondary' }, icon('external'), 'Google Maps'),
          more ? out(more, { class: 'btn secondary' }, icon('external'), a.url?.includes('waymarked') ? 'Weg ansehen' : a.url ? 'Wikivoyage' : 'Wikipedia') : null)],
      footer: [h('button', { class: 'btn', type: 'button', onclick: () => {
        const p = planned(); dlg.close();
        if (p) { spots.remove(p.id); toast('Aus dem Plan genommen'); return; }
        spots.insert({ place: place.name.slice(0, 80), item_key: key, name: a.name.slice(0, 120), category: GUIDE_CAT[a.cat] || 'highlights', lat: a.lat, lon: a.lon, day: null, position: Math.min(999, spots.all().filter((s) => s.place === place.name.slice(0, 80)).length), note: '', image_url: pic && pic.src.length <= 800 ? pic.src : null });
        const n = place.name; toast(`Im Plan für ${n}`, { actionLabel: 'Zum Plan', onAction: () => leave(() => openPlan?.(n, true)) });
      } }, icon(planned() ? 'check' : 'plus'), planned() ? 'Ist im Plan' : 'In unseren Plan')],
    });
    if (a.place?.article) aboutPlace(a.place.article).then((t) => { if (t?.text) text.textContent = t.text; }).catch(() => {});
  }

  // ---------- Flug oder Auto ----------
  function paintFlight() {
    if (!place) return; const far = distanceKm(HOME, place); const air = nearestAirport(place);
    const card = (big, small, action) => fill(flight, h('div', { class: 'wk-cta' }, h('div', {}, h('b', { text: big }), h('small', { text: small })), action));
    if (far < 420) { card(`Etwa ${num(Math.max(5, Math.round((far * 1.28) / 5) * 5))} km`, 'mit dem Auto ab Ulm oder Memmingen', out(`https://www.google.com/maps/dir/?api=1&destination=${place.lat.toFixed(5)},${place.lon.toFixed(5)}`, { class: 'wk-pill' }, 'Route')); return; }
    if (!air || air.km > 230) { card('Hinfliegen', 'Flughafen direkt bei Google suchen', out(`https://www.google.com/travel/flights?hl=de&gl=de&curr=EUR&q=${encodeURIComponent(`Flights from MUC to ${place.name}`)}`, { class: 'wk-pill' }, 'Flüge')); return; }
    const f = finds().find((x) => x.code === air.code || (x.watch && String(x.watch.params?.to || '').includes(air.code))); const to = cityOf(air.code);
    if (f?.watch) { card(f.price ? fmtPrice(f.price) : to, f.price ? `pro Person nach ${to}, euer Preiswächter` : 'Wird beobachtet, der erste Preis kommt bald', h('button', { class: 'wk-pill', type: 'button', text: 'Ansehen', onclick: () => leave(() => showWatch?.(f.watch.id)) })); return; }
    card(f?.price ? `ab ${fmtPrice(f.price)}` : `Flug nach ${to}`, f?.price ? `pro Person nach ${to}, aus „Überall hin“` : `Flughafen ${air.km < 5 ? 'direkt hier' : `${away(air.km)} entfernt`}`, h('button', { class: 'wk-pill', type: 'button', text: 'Preis beobachten', onclick: () => openForm?.(null, null, { from: 'MUC,STR', to: air.code }) }));
  }

  function paintAbout() {
    const url = data?.self?.article; fill(about); if (!url) return; const my = loadId;
    aboutPlace(url).then((t) => { if (my !== loadId || !t?.text) return; fill(about, h('div', { class: 'wk-sect' }, h('h3', { text: 'Kurz erklärt' })), h('p', { class: 'wk-long', text: t.text }), out(t.url, { class: 'wk-link' }, 'Mehr bei Wikipedia')); }).catch(() => {});
  }

  // ---------- Herzen ----------
  function hearts() {
    const groups = [];
    for (const s of spots.all()) {
      if (s.place !== BOX || s.lat == null) continue; const mine = String(s.item_key).startsWith(`karte:${uid}:`);
      let g = groups.find((x) => plain(x.name) === plain(s.name) && distanceKm(x, s) < 40); if (!g) { g = { name: s.name, lat: s.lat, lon: s.lon, text: s.note || '' }; groups.push(g); }
      if (mine) g.mine = s; else g.theirs = s;
    }
    return groups;
  }
  const heartOf = (p) => hearts().find((g) => plain(g.name) === plain(p.name) && distanceKm(g, p) < 40);
  function paintHearts() {
    const g = place && heartOf(place); const mine = Boolean(g?.mine); const theirs = Boolean(g?.theirs);
    const svg = (on) => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}" aria-hidden="true"><path d="${HEART}"/></svg>`;
    if (heartBtn.dataset.is !== `${mine}${theirs}`) { heartBtn.dataset.is = `${mine}${theirs}`; heartBtn.innerHTML = svg(mine) + (partner || theirs ? svg(theirs) : ''); }
    heartBtn.classList.toggle('both', mine && theirs); heartBtn.setAttribute('aria-pressed', String(mine));
    heartBtn.setAttribute('aria-label', `${mine ? 'Herz entfernen' : 'Herz geben'}${theirs ? `, ${partner || 'die andere Person'} hat schon ein Herz gegeben` : ''}`);
  }
  function toggleHeart() {
    if (!place) return; const p = place; const g = heartOf(p);
    if (g?.mine) { spots.remove(g.mine.id); paintHearts(); toast('Herz entfernt'); return; }
    const pic = shots.find((s) => s.place.km < 3) || shots[0];
    spots.insert({ place: BOX, item_key: `karte:${uid}:${plain(p.name).slice(0, 36)}:${p.lat.toFixed(1)},${p.lon.toFixed(1)}`.slice(0, 80), name: p.name.slice(0, 120), category: 'karte', lat: p.lat, lon: p.lon, day: null, position: 0, note: (subEl.textContent || '').trim().slice(0, 200), image_url: pic && pic.small.length <= 800 ? pic.small : null });
    paintHearts();
    if (g?.theirs) toast('Passt euch beiden.', { actionLabel: 'Auf die Bucket List', onAction: () => toBucket(p), duration: 7000 });
    else toast(partner ? `Gemerkt. Jetzt fehlt noch das Herz von ${partner}.` : 'Gemerkt');
  }
  function toBucket(p) {
    const list = ctx.collection('bucket_items');
    if (list.all().some((b) => plain(b.title) === plain(p.name))) { toast('Steht schon auf der Bucket List'); return; }
    list.insert({ title: p.name.slice(0, 120), emoji: '🌍', category: 'reisen', description: (p.text || data?.self?.text || '').slice(0, 800), steps: [], status: 'open', created_by: ctx.user?.id, position: 0 }); toast('Auf die Bucket List gesetzt');
  }

  // ---------- Bild groß ----------
  let shown = -1;
  function openViewer(i) {
    const card = pics.children[i]; if (!card) return; const r = card.getBoundingClientRect();
    drawRail(); viewer.hidden = false; rail.scrollLeft = i * rail.clientWidth; shown = -1; slide();
    const box = `inset(${r.top}px ${root.clientWidth - r.right}px ${root.clientHeight - r.bottom}px ${r.left}px round 24px)`;
    viewer.animate?.([{ clipPath: box }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: calm() ? 1 : 460, easing: 'cubic-bezier(.2,.9,.2,1)' });
    if (!calm()) rail.children[i]?.lastChild.animate?.([{ transform: 'scale(1.1)' }, { transform: 'none' }], { duration: 1100, easing: 'cubic-bezier(.2,.8,.2,1)' });
    sheet.inert = true; viewer.querySelector('.wk-vclose').focus({ preventScroll: true });
    enter(closeViewer);
  }
  function drawRail() { fill(rail, shots.map((s) => h('figure', {}, h('img', { class: 'wk-blur', src: s.small, alt: '', referrerpolicy: 'no-referrer' }), h('img', { class: 'wk-full', src: s.src, alt: s.place.name, referrerpolicy: 'no-referrer', dataset: { big: s.big } })))); }
  function slide() {
    const i = Math.round(rail.scrollLeft / Math.max(1, rail.clientWidth)); if (i === shown || !shots[i]) return; shown = i; const s = shots[i];
    const img = rail.children[i]?.lastChild; if (img?.dataset.big && img.dataset.big !== img.src) { const big = new Image(); big.referrerPolicy = 'no-referrer'; big.onload = () => { img.src = big.src; }; big.src = img.dataset.big; img.dataset.big = ''; }
    fill(vText, h('span', { class: 'wk-count', text: `${i + 1} von ${shots.length}` }), h('h3', { text: s.place.name }), h('p', { text: [upper(s.place.text) || (s.place.kind ? KIND_NAME[s.place.kind] : ''), s.place.km < 1 ? '' : `${away(s.place.km)} entfernt`].filter(Boolean).join(', ') }),
      h('div', { class: 'wk-vrow' }, out(mapsUrl(s.place), { class: 'wk-pill' }, 'Google Maps'), h('button', { class: 'wk-pill ghost', type: 'button', text: 'Passt nicht', onclick: () => dislike(s) })),
      h('p', { class: 'wk-by' }, 'Foto: ', s.byLink ? out(s.byLink, {}, s.by) : s.by, ', ', out(s.link, {}, [s.license, s.source].filter(Boolean).join(', '))));
  }
  rail.addEventListener('scroll', () => requestAnimationFrame(slide), { passive: true });
  function dislike(s) {
    const i = shots.indexOf(s); set.hidden.push(s.id); save(); paintPhotos();
    toast('Das Bild kommt nicht wieder', { actionLabel: 'Rückgängig', onAction: () => { set.hidden = set.hidden.filter((x) => x !== s.id); save(); if (data) paintPhotos(); } });
    if (!shots.length) { back(); return; }
    drawRail(); shown = -1; rail.scrollLeft = Math.min(i, shots.length - 1) * rail.clientWidth; slide();
  }
  function closeViewer() {
    const i = Math.max(0, shown); sheet.inert = false; const c = pics.children; if (c[i] && c[0]) pics.scrollLeft = c[i].offsetLeft - c[0].offsetLeft; followPhotos();
    const r = c[i]?.getBoundingClientRect(); const done = () => { viewer.hidden = true; fill(rail); c[i]?.focus?.({ preventScroll: true }); };
    if (!r || calm() || !viewer.animate) { done(); return; }
    viewer.animate([{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: `inset(${r.top}px ${root.clientWidth - r.right}px ${Math.max(0, root.clientHeight - r.bottom)}px ${r.left}px round 24px)` }], { duration: 320, easing: 'cubic-bezier(.3,.7,.2,1)' }).onfinish = done;
  }

  // ---------- Suche ----------
  let ideas = null; let askId = 0;
  function openSearch() { search.hidden = false; input.value = ''; foot.inert = true; top.inert = true; paintHits(''); input.focus(); enter(closeSearch); }
  function closeSearch() { search.hidden = true; input.blur(); foot.inert = Boolean(place); top.inert = false; }
  const pick = (p) => back(1, () => go(p));
  const row = (p, sub, ic = 'pin') => h('button', { type: 'button', onclick: () => pick(p) }, icon(ic), h('span', { class: 'grow' }, h('b', { text: p.name }), sub ? h('small', { text: sub }) : null));
  const subOf = (p) => p.text || (p.hol ? 'Urlaubsort' : p.pop >= 5 ? `${num(p.pop * 1000)} Einwohner` : '');
  function paintHits(q) {
    const my = ++askId; const s = plain(q);
    if (!s) {
      ideas ||= (world?.places() || []).filter((x) => x[5] === 2 && distanceKm(HOME, { lat: x[1], lon: x[2] }) > 200).sort(() => Math.random() - 0.5).slice(0, 6).map(toPlace);
      const both = hearts(); const group = (name, rows) => (rows.length ? [h('h3', { text: name }), rows] : null);
      fill(hits, group('Eure Herzen', both.map((g) => row(g, g.mine && g.theirs ? 'Passt euch beiden' : g.mine ? 'Dein Herz' : `Herz von ${partner || 'der anderen Person'}`, 'heart'))), group('Zuletzt angesehen', set.last.map((l) => row(l, l.text, 'clock'))), group('Ideen', ideas.map((p) => row(p, 'Urlaubsort', 'sun'))));
      return;
    }
    const scored = []; for (const x of world?.places() || []) { const n = plain(x[0]); const i = n.indexOf(s); if (i < 0) continue; scored.push([(n === s ? 3e6 : i === 0 ? 1e6 : 0) + x[3] + x[5] * 900, x]); }
    const own = scored.sort((a, b) => b[0] - a[0]).slice(0, 7).map(([, x]) => toPlace(x));
    fill(hits, own.map((p) => row(p, subOf(p))), own.length ? null : h('p', { class: 'wk-small', text: 'Ich suche weltweit …' }));
    if (q.trim().length < 3) return;
    askSoon(q.trim(), my, own);
  }
  const askSoon = debounce(async (q, my, own) => {
    if (my !== askId) return; let more = null; try { more = await findPlaces(q); } catch { /* nur eigene Liste */ }
    if (my !== askId) return; const list = own.map((p) => ({ ...p })); const extra = [];
    for (const m of more || []) { const same = list.find((p) => plain(p.name) === plain(m.name) && distanceKm(p, m) < 40); if (same) { same.text ||= m.text; same.key = m.key; } else extra.push(m); }
    const rows = [...list.slice(0, extra.length ? 5 : 7), ...extra.slice(0, 5)];
    fill(hits, rows.map((p) => row(p, subOf(p))), rows.length ? null : h('p', { class: 'wk-small', text: more ? 'Nichts gefunden. Schreibweise prüfen?' : 'Die weltweite Suche antwortet gerade nicht.' }));
  }, 320);
  input.addEventListener('input', () => paintHits(input.value));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); hits.querySelector('button')?.click(); } });

  // ---------- Ansicht: Kartenart, Berge, Ruhe, Quellen ----------
  function openLook() {
    const box = h('input', { type: 'checkbox' }); const tall = h('span', { class: 'hint' });
    const row = (input, label, hint) => h('label', { class: 'check-row' }, input, h('span', {}, h('strong', { text: label }), hint));
    const about2 = h('p', { class: 'hint', 'aria-live': 'polite' }); const cards = h('div', { class: 'wk-looks', role: 'group', 'aria-label': 'Kartenart' });
    const paint = () => {
      const flat = Boolean(PALETTES[set.look].flat); about2.textContent = LOOKS[set.look][1];
      [...cards.children].forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.look === set.look)));
      box.disabled = flat; box.checked = set.threeD && !flat; tall.textContent = flat ? 'In „Schlicht“ bleibt die Karte flach.' : 'Zwei Finger nach oben schieben kippt die Karte, drehen dreht sie.';
      box.closest('.check-row')?.classList.toggle('off', flat);
    };
    cards.append(...Object.entries(LOOKS).map(([k, [label]]) => h('button', { type: 'button', dataset: { look: k }, onclick: () => pickLook(k, paint) }, h('img', { src: `data/ansicht/${k}.webp`, alt: '', width: '96', height: '96' }), label)));
    box.addEventListener('change', () => { set.threeD = box.checked; save(); world?.set3d(set.threeD); if (place) world?.reframe(place, km, view()); });
    const still2 = h('input', { type: 'checkbox', checked: calm(), onchange: (e) => { set.calm = e.target.checked; save(); world?.setCalm(set.calm); root.toggleAttribute('data-calm', set.calm); } });
    openSheet({ title: 'Ansicht', body: [
      cards, about2, row(box, 'Berge in 3D', tall), row(still2, 'Ruhige Karte', h('span', { class: 'hint', text: 'Weniger Bewegung, gut für ältere Handys.' })),
      h('p', { class: 'hint wk-credits' }, 'Satellitenbilder: ', out('https://cloudless.eox.at', {}, 'EOxCloudless'), ' von EOX IT Services GmbH (enthält veränderte Copernicus-Sentinel-Daten 2025), ', out('https://creativecommons.org/licenses/by-nc-sa/4.0/deed.de', {}, 'CC BY-NC-SA 4.0'), '. Karte: ', out('https://www.openstreetmap.org/copyright', {}, '© OpenStreetMap-Mitwirkende'), ', ', out('https://openfreemap.org', {}, 'OpenFreeMap'), ', © OpenMapTiles. Höhen: ', out('https://mapterhorn.com/attribution', {}, 'Mapterhorn'), '. Erde: NASA Blue Marble, NOAA, Natural Earth. Orte: ', out('https://www.wikidata.org', {}, 'Wikidata'), ', GeoNames.'),
    ] });
    paint();
  }
  function pickLook(k, done) {
    if (k === set.look) return; const tilt = Boolean(PALETTES[set.look].flat) !== Boolean(PALETTES[k].flat);
    set.look = k; save(); paintCredit(); world?.setLook(k); if (place && tilt) world?.reframe(place, km, view()); done?.();
  }

  // ---------- Neues von der anderen Person oder vom Preiswächter ----------
  const offSpots = spots.subscribe(() => { if (place) paintHearts(); else if (root.dataset.state === 'ready') paintPins(); });
  const offWatches = watches.subscribe(() => { if (place) paintFlight(); else if (root.dataset.state === 'ready') paintPins(); });
  const onResize = debounce(() => { if (place && world) world.reframe(place, km, view(), 1); }, 220);
  window.addEventListener('resize', onResize);

  function destroy() {
    if (!alive) return; alive = false; loadId++;
    offSpots?.(); offWatches?.(); window.removeEventListener('resize', onResize); window.removeEventListener('hashchange', onHash); window.removeEventListener('keydown', onKey);
    setTimeout(() => window.removeEventListener('popstate', onPop), 0);
    if (app) app.inert = false; if (theme && oldTheme) theme.content = oldTheme; document.documentElement.classList.remove('wk-open');
    const end = () => { world?.destroy(); root.remove(); };
    if (calm() || !root.animate) end(); else root.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.04)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' }).onfinish = end;
    onGone();
  }
  return { start, close: leave };
}
