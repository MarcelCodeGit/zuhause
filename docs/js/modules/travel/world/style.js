// Aussehen der Weltkarte (MapLibre-Stil). Reine Daten, damit man sie ohne Browser prüfen kann.
// Ebenen: eigene Reliefbilder (nah: OpenFreeMap-Vektoren + Höhendaten von Mapterhorn), darüber Namen aus docs/data.
// Beschriftung ohne Schriftserver: Fehlt „glyphs“, zeichnet MapLibre die Buchstaben mit den Schriften der App.
export const TILES = 'https://tiles.openfreemap.org/planet';
export const HEIGHTS = 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp';
export const F = { text: ['Geist Medium'], bold: ['Geist Semibold'], italic: ['Geist Italic'] };

// Zwei Farbwelten: „natur“ und „grau“ (ruhig, schwarz-weiß)
export const PALETTES = {
  natur: {
    sea: '#1f6a92', land: '#b7c795', water: '#2b7ba6', shore: 'rgba(150,226,224,.55)', wood: '#4f8549', grass: '#9dbb74', farm: '#d3d3a0', ice: '#f5f9fb', sand: '#ecdcae', rock: '#b8b0a0', wet: '#8db8a4', town: '#dcd3c3',
    shadow: 'rgba(28,34,20,.85)', light: 'rgba(255,250,226,.55)', accent: 'rgba(40,46,28,.35)', road: '#fffdf6', roadEdge: 'rgba(96,82,56,.55)', main: '#ffe9ae', path: '#8a4b2a', build: '#d8cdbb', border: 'rgba(24,28,32,.5)', saturation: 0, contrast: 0, bright: [0, 1],
    seaText: '#eaf7fb', seaHalo: 'rgba(16,72,104,.75)', hillText: '#4a3d28', natureText: '#2f4a2c',
  },
  grau: {
    sea: '#161d28', land: '#dfe3e2', water: '#1d2736', shore: 'rgba(255,255,255,.12)', wood: '#cdd4d1', grass: '#d8dddb', farm: '#e2e5e3', ice: '#fbfcfc', sand: '#e8e8e3', rock: '#cdcfce', wet: '#d2d8d8', town: '#cfd3d2',
    shadow: 'rgba(20,24,30,.8)', light: 'rgba(255,255,255,.6)', accent: 'rgba(20,24,30,.25)', road: '#ffffff', roadEdge: 'rgba(60,66,72,.4)', main: '#ffffff', path: '#5f6568', build: '#c5c9c8', border: 'rgba(20,22,23,.45)', saturation: -1, contrast: .12, bright: [.05, .95],
    seaText: '#b9c3cc', seaHalo: 'rgba(16,20,28,.8)', hillText: '#4b5054', natureText: '#4b5054',
  },
};

const name = ['coalesce', ['get', 'name:de'], ['get', 'name:latin'], ['get', 'name']];
const at = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops];
const grow = (...stops) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops];
const is = (...cls) => ['match', ['get', 'class'], cls, true, false];
const halo = (c = 'rgba(255,255,255,.92)', w = 1.6) => ({ 'text-halo-color': c, 'text-halo-width': w });
const from = (k) => ['all', ['==', ['get', 'k'], k], ['<=', ['get', 'a'], ['+', ['zoom'], .35]], ['>', ['get', 'b'], ['zoom']]];

export function worldStyle({ base = './', palette = 'natur', data = {}, relief = 'on' } = {}) {
  const c = PALETTES[palette];
  const empty = { type: 'FeatureCollection', features: [] };
  const v = (id, layer, type, rest) => ({ id, type, source: 'planet', 'source-layer': layer, ...rest });
  const line = (id, layer, filter, min, color, width, more = {}) => v(id, layer, 'line', { minzoom: min, filter, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width, ...more } });
  const road = (id, cls, min, w) => [
    line(`${id}-rand`, 'transportation', ['all', is(...cls), ['!=', ['get', 'brunnel'], 'tunnel']], min, c.roadEdge, grow(...w.map((x, i) => (i % 2 ? x * 1.28 + 1 : x))), { 'line-opacity': at(min, 0, min + .8, .8) }),
    line(id, 'transportation', ['all', is(...cls), ['!=', ['get', 'brunnel'], 'tunnel']], min, id === 'str-haupt' ? c.main : c.road, grow(...w), { 'line-opacity': at(min, 0, min + .6, 1) }),
  ];
  return {
    version: 8,
    name: 'Zuhause Weltkarte',
    projection: { type: 'globe' },
    sky: { 'sky-color': '#7db8dd', 'horizon-color': '#e6f1f4', 'fog-color': '#dbe9ef', 'fog-ground-blend': .72, 'horizon-fog-blend': .55, 'sky-horizon-blend': .75, 'atmosphere-blend': at(0, 1, 4.5, .9, 7, 0) },
    sources: {
      earth: { type: 'raster', tiles: [`${base}data/earth/{z}/{x}/{y}.webp`], tileSize: 512, maxzoom: 4, attribution: 'NASA, Natural Earth, NOAA' },
      planet: { type: 'vector', url: TILES },
      heights: { type: 'raster-dem', tiles: [HEIGHTS], encoding: 'terrarium', tileSize: 512, maxzoom: 12 },
      heights3d: { type: 'raster-dem', tiles: [HEIGHTS], encoding: 'terrarium', tileSize: 512, maxzoom: 12 },
      borders: { type: 'geojson', data: data.borders || empty, tolerance: .5 },
      names: { type: 'geojson', data: data.names || empty },
      places: { type: 'geojson', data: data.places || empty, maxzoom: 11 },
      area: { type: 'geojson', data: empty, tolerance: 0 },
    },
    layers: [
      { id: 'grund', type: 'background', paint: { 'background-color': at(5.5, c.sea, 7.5, c.land) } },
      { id: 'erde', type: 'raster', source: 'earth', paint: { 'raster-opacity': at(7, 1, 9, .8, 11.5, .5, 15, .3), 'raster-saturation': c.saturation, 'raster-contrast': c.contrast, 'raster-brightness-min': c.bright[0], 'raster-brightness-max': c.bright[1], 'raster-fade-duration': 250, 'raster-resampling': 'linear' } },
      // ---- Bodenbedeckung (erst nah, davor trägt das Reliefbild)
      v('acker', 'landcover', 'fill', { minzoom: 8, filter: is('farmland'), paint: { 'fill-color': c.farm, 'fill-opacity': at(8, 0, 10, .35), 'fill-antialias': false } }),
      v('wiese', 'landcover', 'fill', { minzoom: 8, filter: is('grass'), paint: { 'fill-color': c.grass, 'fill-opacity': at(8, 0, 10, .4), 'fill-antialias': false } }),
      v('wald', 'landcover', 'fill', { minzoom: 7, filter: is('wood'), paint: { 'fill-color': c.wood, 'fill-opacity': at(7, 0, 9.5, .38, 13, .45), 'fill-antialias': false } }),
      v('sumpf', 'landcover', 'fill', { minzoom: 9, filter: is('wetland'), paint: { 'fill-color': c.wet, 'fill-opacity': .4, 'fill-antialias': false } }),
      v('fels', 'landcover', 'fill', { minzoom: 8, filter: is('rock'), paint: { 'fill-color': c.rock, 'fill-opacity': at(8, 0, 10, .55), 'fill-antialias': false } }),
      v('sand', 'landcover', 'fill', { minzoom: 9, filter: is('sand'), paint: { 'fill-color': c.sand, 'fill-opacity': .9 } }),
      v('eis', 'landcover', 'fill', { minzoom: 6, filter: is('ice'), paint: { 'fill-color': c.ice, 'fill-opacity': at(6, .3, 9, .85), 'fill-antialias': false } }),
      v('ort-flaeche', 'landuse', 'fill', { minzoom: 9, filter: is('residential', 'suburb', 'neighbourhood', 'commercial', 'industrial', 'retail'), paint: { 'fill-color': c.town, 'fill-opacity': at(9, 0, 10.5, .62, 15, .5) } }),
      // ---- Berge und Täler
      { id: 'relief', type: 'hillshade', source: 'heights', minzoom: 4.4, layout: { visibility: relief === 'on' ? 'visible' : 'none' }, paint: { 'hillshade-exaggeration': at(4.4, 0, 5.6, .32, 8, .5, 11, .55, 14, .4), 'hillshade-shadow-color': c.shadow, 'hillshade-highlight-color': c.light, 'hillshade-accent-color': c.accent, 'hillshade-illumination-direction': 315, 'hillshade-illumination-anchor': 'map', 'hillshade-method': 'standard' } },
      // ---- Wasser
      v('wasser', 'water', 'fill', { minzoom: 4.5, filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': c.water, 'fill-opacity': at(4.5, 0, 5.8, .55, 7.5, .92, 9, 1), 'fill-antialias': true } }),
      v('ufer', 'water', 'line', { minzoom: 7, filter: ['all', ['==', ['get', 'class'], 'ocean']], paint: { 'line-color': c.shore, 'line-width': at(7, 2, 12, 7), 'line-blur': at(7, 1.5, 12, 6), 'line-opacity': at(7, 0, 8, 1) } }),
      line('fluss', 'waterway', ['all', is('river', 'canal'), ['!=', ['get', 'brunnel'], 'tunnel']], 6, c.water, grow(6, .5, 10, 1.4, 16, 7), { 'line-opacity': at(6, 0, 7, .9) }),
      line('bach', 'waterway', ['all', is('stream', 'ditch', 'drain'), ['!=', ['get', 'brunnel'], 'tunnel']], 12, c.water, grow(12, .5, 17, 3), { 'line-opacity': .8 }),
      v('schutz', 'park', 'line', { minzoom: 8, filter: is('national_park', 'nature_reserve'), paint: { 'line-color': c.natureText, 'line-opacity': .35, 'line-width': 1.2, 'line-dasharray': [3, 2] } }),
      // ---- Grenzen
      { id: 'grenze-fern', type: 'line', source: 'borders', maxzoom: 5.4, paint: { 'line-color': c.border, 'line-width': at(1, .5, 5, 1.1), 'line-opacity': at(1, .55, 4.9, .9, 5.4, 0) } },
      line('grenze', 'boundary', ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], 4.9, c.border, at(5, 1.1, 10, 2.2), { 'line-opacity': at(4.9, 0, 5.4, .9) }),
      // ---- Wege und Straßen
      line('weg', 'transportation', ['all', is('path'), ['!=', ['get', 'brunnel'], 'tunnel']], 12.5, c.path, grow(12.5, .7, 17, 2.2), { 'line-dasharray': [2, 1.6], 'line-opacity': at(12.5, 0, 13.2, .75) }),
      ...road('str-klein', ['minor', 'service', 'track'], 12.2, [12.2, .5, 14, 2, 18, 13]),
      ...road('str-mittel', ['secondary', 'tertiary'], 9.6, [9.6, .5, 13, 2.4, 18, 17]),
      ...road('str-haupt', ['motorway', 'trunk', 'primary'], 7.2, [7.2, .6, 10, 1.7, 13, 3.6, 18, 21]),
      line('bahn', 'transportation', is('rail'), 11, c.border, grow(11, .6, 16, 2), { 'line-dasharray': [4, 2] }),
      v('haus', 'building', 'fill-extrusion', { minzoom: 14.2, filter: ['!=', ['get', 'hide_3d'], true], paint: { 'fill-extrusion-color': c.build, 'fill-extrusion-height': at(14.2, 0, 15, ['coalesce', ['get', 'render_height'], 5]), 'fill-extrusion-base': at(14.2, 0, 15, ['coalesce', ['get', 'render_min_height'], 0]), 'fill-extrusion-opacity': .85 } }),
      // ---- Umkreis
      { id: 'umkreis', type: 'fill', source: 'area', filter: ['==', ['get', 'k'], 'kreis'], paint: { 'fill-color': '#FFC85C', 'fill-opacity': .1 } },
      { id: 'umkreis-rand', type: 'line', source: 'area', filter: ['==', ['get', 'k'], 'kreis'], paint: { 'line-color': '#FFC85C', 'line-width': 2.6 } },
      { id: 'zeiger-rand', type: 'line', source: 'area', filter: ['==', ['get', 'k'], 'linie'], paint: { 'line-color': 'rgba(20,22,23,.8)', 'line-width': 6.5 }, layout: { 'line-cap': 'round' } },
      { id: 'zeiger', type: 'line', source: 'area', filter: ['==', ['get', 'k'], 'linie'], paint: { 'line-color': '#FFC85C', 'line-width': 3.2 }, layout: { 'line-cap': 'round' } },
      // ---- Namen: Meere, Gebirge, Inseln, Länder
      ...['ozean', 'meer'].map((k) => ({ id: `n-${k}`, type: 'symbol', source: 'names', filter: from(k), layout: { 'text-field': ['get', 'n'], 'text-font': F.italic, 'text-size': k === 'ozean' ? at(0, 12, 4, 19) : at(2, 11, 7, 16), 'text-letter-spacing': .12, 'text-max-width': 7, 'text-padding': 6 }, paint: { 'text-color': c.seaText, ...halo(c.seaHalo, 1.1) } })),
      v('n-see', 'water_name', 'symbol', { minzoom: 7.5, filter: ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false], layout: { 'text-field': name, 'text-font': F.italic, 'text-size': at(7.5, 11, 12, 14), 'text-max-width': 7, 'text-letter-spacing': .06 }, paint: { 'text-color': c.seaText, ...halo(c.seaHalo, 1.1) } }),
      { id: 'n-berg', type: 'symbol', source: 'names', filter: from('berg'), layout: { 'text-field': ['upcase', ['get', 'n']], 'text-font': F.bold, 'text-size': at(1, 9.5, 5, 12, 8, 14), 'text-letter-spacing': .2, 'text-max-width': 9, 'text-padding': 8 }, paint: { 'text-color': c.hillText, ...halo('rgba(255,255,255,.8)', 1.4) } },
      { id: 'n-natur', type: 'symbol', source: 'names', filter: from('natur'), layout: { 'text-field': ['get', 'n'], 'text-font': F.italic, 'text-size': at(2, 11, 6, 14), 'text-letter-spacing': .1, 'text-max-width': 8, 'text-padding': 8 }, paint: { 'text-color': c.natureText, ...halo('rgba(255,255,255,.75)', 1.3) } },
      { id: 'n-insel', type: 'symbol', source: 'names', filter: from('insel'), layout: { 'text-field': ['get', 'n'], 'text-font': F.italic, 'text-size': at(3, 11, 8, 16), 'text-max-width': 8, 'text-padding': 4 }, paint: { 'text-color': '#141617', ...halo() } },
      // ---- Orte: nah aus OpenStreetMap, davor eigene Liste (Urlaubsorte mit gelbem Punkt)
      v('strassenname', 'transportation_name', 'symbol', { minzoom: 13.2, layout: { 'symbol-placement': 'line', 'text-field': name, 'text-font': F.text, 'text-size': 12, 'text-rotation-alignment': 'map' }, paint: { 'text-color': '#3c4042', ...halo('rgba(255,255,255,.85)', 1.4) } }),
      v('dorf', 'place', 'symbol', { minzoom: 10, filter: is('village', 'hamlet', 'suburb', 'quarter', 'neighbourhood', 'isolated_dwelling', 'island'), layout: { 'text-field': name, 'text-font': F.text, 'text-size': at(10, 11.5, 14, 14), 'text-max-width': 8, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20], 'text-padding': 5 }, paint: { 'text-color': '#2a2e30', ...halo() } }),
      v('stadt', 'place', 'symbol', { minzoom: 8, filter: is('city', 'town'), layout: { 'icon-image': 'punkt', 'icon-allow-overlap': false, 'text-field': name, 'text-font': F.bold, 'text-size': ['interpolate', ['linear'], ['zoom'], 8, ['match', ['get', 'class'], 'city', 14.5, 12.5], 13, ['match', ['get', 'class'], 'city', 20, 16]], 'text-anchor': 'left', 'text-offset': [.55, 0], 'text-justify': 'left', 'text-max-width': 9, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20] }, paint: { 'text-color': '#141617', ...halo() } }),
      { id: 'n-gipfel', type: 'symbol', source: 'names', maxzoom: 7.2, filter: from('gipfel'), layout: { 'icon-image': 'gipfel', 'icon-anchor': 'bottom', 'text-field': ['format', ['get', 'n'], { 'font-scale': 1 }, '\n', {}, ['get', 'h'], { 'font-scale': .88 }], 'text-font': F.text, 'text-size': at(3, 10.5, 7, 12), 'text-anchor': 'top', 'text-offset': [0, .15], 'text-max-width': 8, 'text-optional': false, 'symbol-sort-key': ['-', 0, ['get', 'e']] }, paint: { 'text-color': c.hillText, ...halo() } },
      v('gipfel', 'mountain_peak', 'symbol', { minzoom: 7, filter: ['all', ['has', 'ele'], is('peak', 'volcano')], layout: { 'icon-image': 'gipfel', 'icon-anchor': 'bottom', 'text-field': ['format', name, { 'font-scale': 1 }, '\n', {}, ['concat', ['number-format', ['get', 'ele'], { locale: 'de', 'max-fraction-digits': 0 }], ' m'], { 'font-scale': .88 }], 'text-font': F.text, 'text-size': at(7, 11, 13, 13), 'text-anchor': 'top', 'text-offset': [0, .15], 'text-max-width': 8, 'symbol-sort-key': ['-', ['*', ['coalesce', ['get', 'rank'], 9], 10000], ['get', 'ele']], 'text-padding': 8 }, paint: { 'text-color': c.hillText, ...halo() } }),
      { id: 'ort', type: 'symbol', source: 'places', maxzoom: 10, filter: ['all', ['<=', ['get', 'a'], ['+', ['zoom'], .35]], ['any', ['<', ['zoom'], 8], ['>', ['get', 's'], 0]]], layout: { 'icon-image': ['get', 'i'], 'icon-size': at(1, .8, 6, 1), 'text-field': ['get', 'n'], 'text-font': ['case', ['get', 'f'], ['literal', F.bold], ['literal', F.text]], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, ['case', ['get', 'f'], 12.5, 11.5], 6, ['case', ['get', 'f'], 14.5, 12.5], 9, ['case', ['get', 'f'], 16, 13.5]], 'text-anchor': 'left', 'text-offset': [.6, 0], 'text-justify': 'left', 'text-max-width': 10, 'symbol-sort-key': ['get', 'r'], 'text-padding': 3 }, paint: { 'text-color': '#141617', ...halo() } },
      { id: 'n-land', type: 'symbol', source: 'names', filter: from('land'), layout: { 'text-field': ['get', 'n'], 'text-font': F.bold, 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 11.5, 4, ['case', ['<', ['get', 'a'], 3.6], 15, 11.5], 7, ['case', ['<', ['get', 'a'], 3.6], 21, 13]], 'text-letter-spacing': .04, 'text-max-width': 7, 'text-padding': 4 }, paint: { 'text-color': '#141617', 'text-opacity': at(1, .9, 5.5, .8, 7, .45), ...halo('rgba(255,255,255,.82)', 1.7) } },
    ],
  };
}

// Farbwelt wechseln, ohne die Karte neu zu laden: [Ebene, Eigenschaft, Wert]
export function repaint(palette) {
  const s = worldStyle({ palette });
  return s.layers.flatMap((l) => Object.entries(l.paint || {}).map(([k, val]) => [l.id, k, val]));
}

// Orte und Namen aus docs/data in GeoJSON umwandeln
// Mindest-Zoom nach Einwohnern (Tausend); bekannte Urlaubsorte zählen wie Städte mit 600, weitere wie 130
const STEPS = [[9000, 0], [5000, 1.2], [2500, 1.8], [1000, 2.4], [450, 3.1], [200, 3.8], [100, 4.6], [40, 5.4], [15, 6.2], [0, 7]];
export function placesGeo(list) {
  return { type: 'FeatureCollection', features: list.map(([n, lat, lon, k, cap, h], i) => {
    const p = Math.max(k, h === 2 ? 600 : h * 130) * (cap ? 2.4 : 1);
    const a = STEPS.find(([min]) => p >= min)[1];
    return { type: 'Feature', id: i + 1, geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { n, a, r: -p, s: h, f: Boolean(cap || h === 2 || k >= 400), i: cap ? 'haupt' : h ? 'sonne' : 'punkt' } };
  }) };
}
export function namesGeo(list) {
  const nf = new Intl.NumberFormat('de-DE');
  return { type: 'FeatureCollection', features: list.map(([k, n, lat, lon, a, b, e]) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { k, n, a, b, ...(e ? { e, h: `${nf.format(e)} m` } : {}) } })) };
}
export const bordersGeo = (lines) => ({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: lines } }] });
