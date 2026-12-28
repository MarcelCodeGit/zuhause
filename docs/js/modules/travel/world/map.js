// Kartenmotor der Weltkarte: Kugel, Kameraflüge, Berge in 3D, Umkreis, Nadeln. Kennt keine Reisedaten.
import { worldStyle, repaint, placesGeo, namesGeo, bordersGeo, PALETTES } from './style.js';
import { distanceKm, circle, zoomFor, globeZoom } from './geo.js';

const BASE = new URL('../../../../', import.meta.url).href;
const rad = Math.PI / 180;

// Satellitenbilder von EOX (Sentinel-2 cloudless, frei für private Nutzung). Einzelne Bilder kommen manchmal erst beim zweiten Mal
const satUrl = (z, x, y, year) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-${year}_3857/default/g/${z}/${y}/${x}.jpg`;
async function satTile({ url }, abort) {
  const [z, x, y] = url.split('/').slice(-3);
  for (let n = 0; ; n++) {
    try {
      const r = await fetch(satUrl(z, x, y, n < 2 ? 2025 : 2024), { signal: abort.signal });
      if (r.ok && /^image\//.test(r.headers.get('content-type') || '')) return { data: await r.arrayBuffer() };
      throw new Error(`Satellit ${r.status}`);
    } catch (e) { if (abort.signal.aborted || n > 1) throw e; await new Promise((ok) => { setTimeout(ok, 450 + n * 900); }); }
  }
}

let lib = null;
const equip = (gl) => { gl.addProtocol('satellit', satTile); gl.setMaxParallelImageRequests?.(24); return gl; };
function loadLib() {
  if (window.maplibregl) return Promise.resolve(equip(window.maplibregl));
  lib ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = `${BASE}vendor/maplibre-gl.js`;
    s.onload = () => (window.maplibregl ? ok(equip(window.maplibregl)) : no(new Error('Karte')));
    s.onerror = () => { lib = null; no(new Error('Die Karte konnte nicht geladen werden.')); };
    document.head.append(s);
  });
  return lib;
}
let geo = null;
const loadGeo = () => (geo ||= Promise.all(['places', 'names', 'borders'].map((f) => fetch(`${BASE}data/${f}.json`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); })))
  .then(([p, n, b]) => ({ list: p, places: placesGeo(p), names: namesGeo(n), borders: bordersGeo(b) })).catch((e) => { geo = null; throw e; }));
const loadFonts = () => Promise.all(['500 48px "Geist Medium"', '600 48px "Geist Semibold"', 'italic 400 48px "Geist Italic"'].map((f) => document.fonts.load(f, 'Aäşčğ').catch(() => {})));

const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

// ---------- Kleine Symbole selbst zeichnen ----------
function drawIcon(id) {
  const px = 3; const s = id === 'gipfel' ? 13 : 15; const c = document.createElement('canvas'); c.width = c.height = s * px;
  const g = c.getContext('2d'); g.scale(px, px); g.lineWidth = 2; g.strokeStyle = '#141617'; g.fillStyle = id === 'sonne' ? '#FFC85C' : '#fff';
  g.beginPath();
  if (id === 'gipfel') { g.fillStyle = '#4a3d28'; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1.6; g.lineJoin = 'round'; g.moveTo(6.5, 1.8); g.lineTo(11.6, 11); g.lineTo(1.4, 11); g.closePath(); g.stroke(); g.fill(); } else {
    if (id === 'haupt') g.rect(3.9, 3.9, 7.2, 7.2); else g.arc(7.5, 7.5, 3.6, 0, 7);
    g.fill(); g.stroke();
  }
  return g.getImageData(0, 0, c.width, c.height);
}

// Zufällig verteilte Sterne (ein Raster aus CSS-Punkten sieht nach Tapete aus)
function drawStars() {
  const c = document.createElement('canvas'); c.width = c.height = 640; const g = c.getContext('2d');
  for (let i = 0; i < 260; i++) {
    const big = Math.random() ** 5; g.globalAlpha = 0.25 + Math.random() * 0.65; g.fillStyle = ['#fff', '#fff', '#dbe8ff', '#ffeccb'][i % 4];
    g.beginPath(); g.arc(Math.random() * 640, Math.random() * 640, 0.45 + big * 1.5, 0, 7); g.fill();
  }
  return `url(${c.toDataURL()})`;
}

export async function createWorld(el, { palette = 'satellit', threeD = true, calm = false, ratio = 3, onTap, onMove, onGrab, onSlow, onRatio, onError } = {}) {
  const [gl] = await Promise.all([loadLib(), loadFonts()]);
  const size = () => ({ w: el.clientWidth, h: el.clientHeight });
  const homeCam = () => { const { w, h } = size(); const lat = 30; return { center: [8, lat], zoom: globeZoom(Math.min(w * 0.43, h * 0.31), h, lat), pitch: 0, bearing: 0, padding: { top: 0, bottom: Math.round(h * 0.07), left: 0, right: 0 } }; };
  const cam = homeCam();
  const dpr = window.devicePixelRatio || 1; const data = navigator.connection || {}; const thrifty = Boolean(data.saveData) || /2g/.test(data.effectiveType || '');
  let flat = Boolean(PALETTES[palette]?.flat);
  const map = new gl.Map({
    container: el, style: worldStyle({ base: BASE, palette, fine: dpr > 1.4 && !thrifty }), center: cam.center, zoom: cam.zoom, minZoom: Math.min(cam.zoom - 0.5, 0.4), maxZoom: 17.5, maxPitch: 72,
    attributionControl: false, pixelRatio: Math.min(dpr, 3, ratio), fadeDuration: calm ? 0 : 260, maxTileCacheSize: 80, renderWorldCopies: false,
    canvasContextAttributes: { antialias: false, powerPreference: 'high-performance' }, dragRotate: true, pitchWithRotate: true, touchPitch: true, clickTolerance: 6, locale: { 'Map.Title': 'Weltkarte. Tippen öffnet einen Ort.' },
  });
  map.setPadding(cam.padding);
  map.touchZoomRotate?.enableRotation?.();
  // Bei Weltsicht von oben schauen, erst nah darf man kippen
  map.transformCameraUpdate = ({ zoom, pitch }) => (pitch > 0 && flat ? { pitch: 0 } : pitch > 0 && zoom < 6.2 ? { pitch: Math.min(pitch, Math.max(0, (zoom - 4.2) * 36)) } : {});
  // Rand der Kugel: Schatten, Lufthülle und Weltraum. Verdeckt auch Namen, die über den Rand ragen
  const space = document.createElement('div'); space.className = 'wk-space'; space.style.setProperty('--stars', drawStars()); map.getCanvas().after(space);
  let spaceKey = '';
  function drawSpace() {
    const t = map.transform; const { w, h } = size(); const R = (512 * 2 ** map.getZoom()) / (2 * Math.PI * Math.cos(map.getCenter().lat * rad)); const d = t.cameraToCenterDistance || 1.5 * h;
    const r = (d * R) / Math.sqrt((R + d) ** 2 - R * R); const pad = map.getPadding(); const x = w / 2 + (pad.left - pad.right) / 2; const y = h / 2 + (pad.top - pad.bottom) / 2;
    const reach = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)); const off = r * 0.74 > reach || map.getPitch() > 1;
    const key = off ? 'off' : `${r.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    if (key === spaceKey) return; spaceKey = key; space.hidden = off;
    if (!off) { space.style.setProperty('--r', `${r.toFixed(1)}px`); space.style.setProperty('--x', `${x.toFixed(1)}px`); space.style.setProperty('--y', `${y.toFixed(1)}px`); }
  }
  map.on('move', drawSpace); map.on('resize', drawSpace); drawSpace();
  map.on('styleimagemissing', (e) => { if (!map.hasImage(e.id)) map.addImage(e.id, drawIcon(e.id), { pixelRatio: 3 }); });

  let alive = true; let world = true; let touched = 0; let spinning = !calm; let list = [];
  let planetOk = false; let fellBack = false; let satOk = 0; let satBad = 0; let photos = true;
  const run = (f) => { if (alive) try { f(); } catch (e) { console.warn('Weltkarte:', e.message); } };
  const ready = new Promise((ok) => { if (map.isStyleLoaded()) ok(); else map.once('style.load', ok); });

  const loaded = loadGeo().then(async (g) => { await ready; run(() => { list = g.list; map.getSource('names').setData(g.names); map.getSource('borders').setData(g.borders); map.getSource('places').setData(g.places); }); }).catch(() => onError?.('names'));

  // Fällt der Kartendienst aus, zeigen wir unsere eigene Ortsliste auch nah. Ohne Satellitenbilder hilft die gezeichnete Karte aus
  map.on('data', (e) => { if (!e.tile) return; if (e.sourceId === 'planet') planetOk = true; else if (e.sourceId === 'satellit') satOk++; });
  map.on('error', (e) => {
    if (e.sourceId === 'planet' && !planetOk && !fellBack && (flat || map.getZoom() > 4)) { fellBack = true; run(alone); onError?.('planet'); }
    if (e.sourceId === 'satellit' && photos && ++satBad > 7 && satBad > satOk * 0.6) { photos = false; setLook(palette); onError?.('satellit'); }
  });
  function alone() {
    map.setLayerZoomRange('ort', 0, 24); map.setFilter('ort', ['<=', ['get', 'a'], ['+', ['zoom'], 0.35]]); map.setPaintProperty('grund', 'background-color', '#1f6a92');
    map.setLayoutProperty('erde', 'visibility', 'visible'); map.setPaintProperty('erde', 'raster-opacity', 1);
  }

  // ---------- Ansicht wechseln: Satellit, Natur, Schlicht (flach, ohne Berge) oder Grau ----------
  function setLook(next) {
    palette = PALETTES[next] ? next : 'satellit'; flat = Boolean(PALETTES[palette].flat);
    run(() => repaint(palette, photos).forEach((l) => {
      if (!map.getLayer(l.id)) return;
      map.setLayoutProperty(l.id, 'visibility', l.visible ? 'visible' : 'none'); map.setLayerZoomRange(l.id, l.min, l.max); l.paint.forEach(([k, val]) => map.setPaintProperty(l.id, k, val));
    }));
    if (fellBack) run(alone);
    if (flat) { terrain(false, 420); if ((map.getPitch() > 0 || map.getBearing()) && !map.isMoving()) map.easeTo({ pitch: 0, bearing: 0, duration: calm ? 1 : 500, essential: true }); }
  }

  // ---------- Schärfe: immer die volle Auflösung des Handys. Ist es zu langsam, zeichnen wir in Bewegung gröber und im Stand wieder scharf ----------
  let beat = 0; let beats = []; let spent = 0;
  const sharp = Math.min(dpr, 3); const quick = () => Math.min(dpr, ratio);
  // Der offizielle Weg (setPixelRatio) würde eine laufende Fingerbewegung abbrechen. „now“: sofort neu zeichnen, sonst blitzt es kurz
  function setRatio(r, now) {
    if (!alive || Math.abs(r - map.getPixelRatio()) < 0.05) return; const { w, h } = size();
    run(() => { map._overridePixelRatio = r; map._resizeCanvas(w, h, r); map.painter.resize(w, h, r); if (now) map.redraw(); else map.triggerRepaint(); });
  }
  map.on('movestart', () => { beat = 0; if (quick() < sharp) setRatio(quick()); });
  map.on('idle', () => { if (quick() < sharp) requestAnimationFrame(() => { if (alive && !map.isMoving()) setRatio(sharp, true); }); });
  map.on('render', () => {
    const t = performance.now(); if (!map.isMoving()) { beat = 0; return; }
    if (beat) { beats.push(t - beat); spent += t - beat; } beat = t;
    if (spent < 2200 || beats.length < 8) return; // alle gut zwei Sekunden Bewegung einmal nachrechnen
    const mid = beats.sort((a, b) => a - b)[beats.length >> 1]; beats = []; spent = 0;
    if (mid > 45 && quick() > 1.3) { ratio = quick() > 2 ? 2 : quick() > 1.5 ? 1.5 : 1.25; requestAnimationFrame(() => { if (alive && map.isMoving()) setRatio(quick(), true); }); onRatio?.(ratio); }
  });

  // ---------- Berge in 3D: wachsen beim Ankommen aus der Karte ----------
  let tall = 0; let growId = 0;
  function terrain(on, ms = 1100) {
    if (!alive || !map.isStyleLoaded() && !map.getSource('heights3d')) return;
    cancelAnimationFrame(growId);
    const goal = on && threeD && !flat ? 1.45 : 0;
    if (goal && !map.getTerrain()) { run(() => map.setTerrain({ source: 'heights3d', exaggeration: 0.01 })); tall = 0.01; }
    if (!map.getTerrain() || Math.abs(goal - tall) < 0.01) return;
    const start = tall; const t0 = performance.now(); const time = calm ? 1 : ms;
    const step = (t) => {
      if (!alive || !map.terrain) return;
      const a = Math.min(1, (t - t0) / time); tall = start + (goal - start) * easeInOut(a);
      map.terrain.exaggeration = Math.max(0.01, tall); map.triggerRepaint(); lift();
      if (a < 1) growId = requestAnimationFrame(step); else if (!goal) run(() => map.setTerrain(null));
    };
    growId = requestAnimationFrame(step);
  }

  // Nadeln mit dem Gelände anheben, sonst sitzen sie am Fuß statt auf dem Gipfel
  const lift = () => { for (const m of [...dots, ...pins, label]) m?.setLngLat(m.getLngLat()); };

  // ---------- Umkreis und Zeiger ----------
  let area = null; let km = 0; let hot = null; let areaId = 0;
  function drawArea() {
    const src = map.getSource('area'); if (!src) return;
    const f = [];
    if (area) {
      f.push({ type: 'Feature', properties: { k: 'kreis' }, geometry: { type: 'Polygon', coordinates: [circle(area, Math.max(km, 0.25))] } });
      if (hot && distanceKm(area, hot) > 0.4) f.push({ type: 'Feature', properties: { k: 'linie' }, geometry: { type: 'LineString', coordinates: [[area.lon, area.lat], [hot.lon, hot.lat]] } });
    }
    src.setData({ type: 'FeatureCollection', features: f });
  }
  function setArea(c, to, ms = 750) {
    cancelAnimationFrame(areaId);
    if (!c) { area = null; km = 0; ready.then(() => run(drawArea)); return; }
    const from = area && area.lat === c.lat && area.lon === c.lon ? km : 0.25; area = c;
    const t0 = performance.now(); const time = calm ? 1 : ms;
    const step = (t) => { if (!alive || area !== c) return; const a = Math.min(1, Math.max(0, (t - t0) / time)); km = from + (to - from) * easeInOut(a); run(drawArea); if (a < 1) areaId = requestAnimationFrame(step); };
    ready.then(() => { areaId = requestAnimationFrame(step); });
  }

  // ---------- Nadeln (HTML, damit sie antippbar und vorlesbar sind) ----------
  const marker = (node, p, opt = {}) => new gl.Marker({ element: node, anchor: 'center', opacityWhenCovered: '0', ...opt }).setLngLat([p.lon, p.lat]).addTo(map);
  let dots = []; let pins = []; let label = null; let hotText = ''; let ringEl = null;
  const clear = (l) => { l.forEach((m) => m.remove()); return []; };
  function setDots(items, onPick) {
    dots = clear(dots);
    dots = items.map((it, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'wk-dot'; b.style.setProperty('--i', String(Math.min(i, 24))); b.setAttribute('aria-label', it.name); b.append(document.createElement('i'));
      b.addEventListener('click', (e) => { e.stopPropagation(); onPick(it); });
      const m = marker(b, it); m.key = it.key; return m;
    });
    setHot(hot, hotText);
  }
  function setHot(p, text) {
    hot = p; hotText = text || ''; run(drawArea);
    dots.forEach((m) => m.getElement().classList.toggle('on', Boolean(p) && m.key === p.key));
    label?.remove(); label = null;
    if (p && text) { const d = document.createElement('div'); d.className = 'wk-tag'; d.textContent = text; label = marker(d, p, { anchor: 'bottom', offset: [0, -14] }); tidyTag(); }
  }
  // Schild am Bildrand nach innen schieben
  function tidyTag() {
    if (!label) return; const { x } = map.project(label.getLngLat()); const half = label.getElement().offsetWidth / 2; const l = map.getPadding().left || 0;
    const dx = Math.min(0, size().w - 10 - x - half) + Math.max(0, l + 10 - x + half); if (Math.abs(dx) < 400) label.setOffset([Math.round(dx), -14]);
  }
  function setPins(items, onPick) {
    pins = clear(pins);
    pins = items.map((it) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = `wk-pin ${it.kind}`; b.setAttribute('aria-label', it.label);
      const s = document.createElement('span'); s.textContent = it.label; b.append(document.createElement('i'), s);
      b.addEventListener('click', (e) => { e.stopPropagation(); onPick(it); });
      const m = marker(b, it); m.item = it; return m;
    });
    tidyPins();
  }
  // Schilder so drehen, dass sie sich nicht überdecken
  function tidyPins() {
    const wide = size().w; const seen = pins.filter((m) => m.getElement().style.opacity !== '0').map((m) => ({ el2: m.getElement(), p: map.project(m.getLngLat()) }));
    const used = seen.map(({ p }) => [p.x - 8, p.y - 8, p.x + 8, p.y + 8]); // Schilder sollen auch keine Punkte verdecken
    for (const { el2, p } of seen) { const w = (el2.lastChild.offsetWidth || 90) + 8;
      const spots = [['or', 4, -34], ['ul', -w - 4, 6], ['ur', 4, 6], ['ol', -w - 4, -34], ['o', -w / 2, -42], ['u', -w / 2, 14]];
      const hit = spots.find(([, x, y]) => p.x + x > 6 && p.x + x + w < wide - 2 && !used.some((u) => p.x + x < u[2] && p.x + x + w > u[0] && p.y + y < u[3] && p.y + y + 28 > u[1]))  || null;
      el2.classList.toggle('bare', !hit); if (!hit) continue;
      for (const [k] of spots) el2.classList.toggle(k, k === hit[0]);
      used.push([p.x + hit[1], p.y + hit[2], p.x + hit[1] + w, p.y + hit[2] + 28]);
    }
  }
  function pulse(p, delay = 0) {
    ringEl?.remove(); if (calm) return;
    const d = document.createElement('div'); d.className = 'wk-ring'; d.style.setProperty('--d', `${delay}ms`); d.append(document.createElement('i'), document.createElement('i'));
    ringEl = marker(d, p); const mine = ringEl; setTimeout(() => mine.remove(), delay + 1700);
  }

  // ---------- Kamera ----------
  const PITCH = [[1, 60], [10, 58], [20, 54], [30, 50], [50, 42], [1e9, 30]];
  function placeCam(c, k, view) {
    const left = view.left || 0; const w = size().w - left; const above = !threeD || flat; // von oben statt schräg
    const pitch = above ? 0 : PITCH.find(([m]) => k <= m)[1];
    const room = view.bottom - view.top;
    const px = Math.min(w * (above ? 0.38 : 0.41), (room / 2) * (above ? 0.88 : 1.12));
    return { center: [c.lon, c.lat], zoom: zoomFor(Math.max(k, 1.6), px, c.lat), pitch, padding: { top: view.top, bottom: size().h - view.bottom, left, right: 0 } };
  }
  // Das Gelände hebt sich beim Laden, dabei rutscht der Ort aus der Mitte: nachführen, solange niemand die Karte anfasst
  let aim = null;
  const target = (c, view) => { const l = view.left || 0; aim = { c, x: l + (size().w - l) / 2, y: (view.top + view.bottom) / 2, t: performance.now() }; };
  function settle(n = 4) {
    const a = aim; if (!alive || !a || n <= 0) return Promise.resolve();
    return new Promise((ok) => {
      let done = false;
      const look = () => {
        if (done) return; done = true; if (!alive || aim !== a || touched > a.t || map.isMoving()) { ok(); return; }
        const p = map.project([a.c.lon, a.c.lat]); const dx = p.x - a.x; const dy = p.y - a.y;
        if (Math.hypot(dx, dy) < 14 || Math.hypot(dx, dy) > 3000) { ok(); return; }
        map.once('moveend', () => { settle(n - 1).then(ok); }); map.panBy([dx, dy], { duration: calm ? 1 : 420, essential: true });
      };
      map.once('idle', look); setTimeout(look, 1500);
    });
  }
  function openPlace(c, k, view, first) {
    world = false; touched = performance.now(); target(c, view); const to = placeCam(c, k, view);
    const far = distanceKm({ lat: map.getCenter().lat, lon: map.getCenter().lng }, c);
    const ms = calm ? 1 : first ? Math.min(4200, 2300 + far * 0.22) : Math.min(3200, 1200 + far * 1.4);
    if (first) terrain(false, 1);
    pulse(c, calm ? 0 : ms * 0.72);
    let frames = 0; const fine = quick() > 2; const count = () => { frames++; }; map.on('render', count);
    map.flyTo({ ...to, bearing: threeD && !flat && !calm ? (first ? -18 : map.getBearing() + 24) : 0, duration: ms, curve: 1.5, essential: true, easing: easeInOut });
    return new Promise((ok) => { let done = false; const end = () => { if (done) return; done = true; map.off('render', count); if (!calm && ms > 1000 && frames / (ms / 1000) < 13 && !fine) onSlow?.(); terrain(true); setTimeout(() => settle().then(ok), calm ? 60 : 1150); }; map.once('moveend', end); setTimeout(end, ms + 1500); });
  }
  // Nach der Landung langsam um den Ort schwenken, bis jemand die Karte anfasst
  function orbit() { if (calm || !threeD || flat || map.isMoving()) return; map.easeTo({ bearing: map.getBearing() + 30, duration: 11000, easing: (t) => t * (2 - t), essential: false }); }
  function reframe(c, k, view, ms = 800) { target(c, view); map.easeTo({ ...placeCam(c, k, view), duration: calm ? 1 : ms, essential: true }); setTimeout(() => terrain(true), calm ? 0 : ms * 0.5); setTimeout(() => settle(), calm ? 80 : ms + 700); }
  function goHome() {
    world = true; aim = null; touched = performance.now(); setArea(null); setHot(null); dots = clear(dots); terrain(false, 500);
    const h = homeCam(); map.flyTo({ ...h, center: [map.getCenter().lng, h.center[1]], duration: calm ? 1 : 2200, curve: 1.3, essential: true });
  }
  function zoomBy(d) { touched = performance.now(); map.easeTo({ zoom: Math.min(17, map.getZoom() + d), duration: calm ? 1 : 420, essential: true }); }
  function goCloser(p, z) { touched = performance.now(); pulse(p); map.flyTo({ center: [p.lon, p.lat], zoom: z, pitch: threeD && !flat && z > 7 ? 45 : 0, duration: calm ? 1 : 1500, essential: true }); if (z > 7) map.once('moveend', () => terrain(true)); }

  // ---------- Langsam drehen, solange niemand tippt ----------
  let last = 0; let spinId = 0;
  const spin = (t) => {
    if (!alive) return;
    const dt = Math.min(60, t - last); last = t;
    if (spinning && world && !document.hidden && map.getZoom() < homeZoom + 0.6 && t - touched > 2600 && t - touched < 75000 && !map.isMoving()) {
      const c = map.getCenter(); map.jumpTo({ center: [c.lng + dt * 0.0032, c.lat] });
    }
    spinId = requestAnimationFrame(spin);
  };
  let homeZoom = cam.zoom;
  touched = performance.now() - 1500; spinId = requestAnimationFrame(spin);
  for (const ev of ['mousedown', 'touchstart', 'wheel']) map.on(ev, () => { touched = performance.now(); });
  for (const ev of ['dragstart', 'zoomstart', 'rotatestart', 'pitchstart']) map.on(ev, (e) => { if (e.originalEvent) onGrab?.(); });

  // ---------- Tippen ----------
  map.on('click', (e) => {
    touched = performance.now();
    const { x, y } = e.point; const box = (r) => [[x - r, y - r], [x + r, y + r]];
    const layers = ['ort', 'stadt', 'dorf', 'gipfel', 'n-gipfel', 'n-insel'].filter((l) => map.getLayer(l));
    const hits = map.queryRenderedFeatures(box(12), { layers });
    const at = (f) => ({ lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], name: f.properties['name:de'] || f.properties['name:latin'] || f.properties.n || f.properties.name, ele: Number(f.properties.ele || f.properties.e) || null, peak: /gipfel/.test(f.layer.id), island: f.layer.id === 'n-insel' });
    const f = hits.find((h) => h.geometry.type === 'Point');
    const p = { lat: e.lngLat.lat, lon: e.lngLat.lng };
    // In der Nähe des Fingers den nächsten beschrifteten Ort nennen („bei Ulm“)
    let near = null;
    if (!f) { const around = map.queryRenderedFeatures(box(130), { layers: layers.filter((l) => !/gipfel|insel/.test(l)) }).filter((h) => h.geometry.type === 'Point').map(at); near = around.map((a) => ({ ...a, km: distanceKm(a, p) })).sort((a, b) => a.km - b.km)[0] || null; }
    onTap?.({ point: p, hit: f ? at(f) : null, near, zoom: map.getZoom(), nearest: () => nearest(p) });
  });
  function nearest(p) {
    let best = null;
    for (const [n, lat, lon] of list) { if (Math.abs(lat - p.lat) > 3) continue; const d = distanceKm(p, { lat, lon }); if (!best || d < best.km) best = { name: n, lat, lon, km: d }; }
    return best;
  }
  map.on('move', () => onMove?.({ zoom: map.getZoom(), world, close: map.getZoom() > homeZoom + 0.9 }));
  let tidy = 0; map.on('move', () => { const t = performance.now(); if (t - tidy > 200) { tidy = t; if (pins.length) tidyPins(); tidyTag(); } });
  map.on('moveend', () => pins.length && tidyPins());

  const ro = new ResizeObserver(() => run(() => { map.resize(); drawSpace(); const h = homeCam(); homeZoom = h.zoom; map.setMinZoom(Math.min(h.zoom - 0.5, 0.4)); if (world && map.getZoom() < h.zoom + 0.6 && !map.isMoving()) map.jumpTo({ zoom: h.zoom, padding: h.padding }); }));
  ro.observe(el);

  return {
    map, ready, loaded, places: () => list, openPlace, orbit, reframe, goHome, zoomBy, goCloser, setArea, setDots, setHot, setPins, pulse, nearest,
    elevation: (p) => { try { const t = map.terrain; const e = t.getElevationForLngLatZoom(new gl.LngLat(p.lon, p.lat), map.transform.tileZoom); return e ? Math.round(e / t.exaggeration) : null; } catch { return null; } },
    setLook,
    set3d(on) { threeD = on; if (!on) terrain(false, 500); },
    setCalm(on) { calm = on; spinning = !on; },
    destroy() { alive = false; cancelAnimationFrame(spinId); cancelAnimationFrame(growId); cancelAnimationFrame(areaId); ro.disconnect(); map.remove(); },
  };
}
