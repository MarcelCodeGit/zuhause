// Aussehen der Weltkarte (MapLibre-Stil). Reine Daten, damit man sie ohne Browser prüfen kann.
// Ebenen von unten: eigenes Weltbild (weit weg), Satellitenbilder (nah, gestochen scharf), OpenFreeMap-Vektoren
// (Wasser, Straßen, Häuser) und Höhen von Mapterhorn, darüber Namen aus docs/data.
// Beschriftung ohne Schriftserver: Fehlt „glyphs“, zeichnet MapLibre die Buchstaben mit den Schriften der App.
export const TILES = 'https://tiles.openfreemap.org/planet';
export const HEIGHTS = 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp';
export const SATELLITE = 'satellit://{z}/{x}/{y}'; // holt map.js bei EOX (Sentinel-2, 10 m je Bildpunkt), mit neuem Versuch bei Fehlern
export const F = { text: ['Geist Medium'], bold: ['Geist Semibold'], italic: ['Geist Italic'] };

// Vier Ansichten: „satellit“ (echte Bilder), „natur“ (gezeichnet, mit Bergen), „schlicht“ (flach, ohne Berge und Höhen) und „grau“
const NATUR = {
    sea: '#1f6a92', land: '#b7c795', water: '#2b7ba6', shore: 'rgba(150,226,224,.55)', wood: '#4f8549', grass: '#9dbb74', farm: '#d3d3a0', ice: '#f5f9fb', sand: '#ecdcae', rock: '#b8b0a0', wet: '#8db8a4', town: '#dcd3c3',
    shadow: 'rgba(28,34,20,.85)', light: 'rgba(255,250,226,.55)', accent: 'rgba(40,46,28,.35)', road: '#fffdf6', roadEdge: 'rgba(96,82,56,.55)', main: '#ffe9ae', path: '#8a4b2a', build: '#d8cdbb', border: 'rgba(24,28,32,.5)', saturation: 0, contrast: 0, bright: [0, 1],
    seaText: '#eaf7fb', seaHalo: 'rgba(16,72,104,.75)', hillText: '#4a3d28', natureText: '#2f4a2c',
};
export const PALETTES = {
  // photo: Ton der Satellitenbilder unter der Karte. „natur“ und „grau“ nehmen sie blass, damit auch die gezeichnete Karte scharf bleibt
  satellit: { ...NATUR, sat: true, border: 'rgba(255,255,255,.72)', photo: { gain: 1.55, lift: .085, color: -.06, opacity: 1 } },
  natur: { ...NATUR, photo: { gain: .84, lift: .43, color: .25, opacity: .88 } },
  schlicht: {
    flat: true, sea: '#a9d0e6', land: '#f3f1ea', water: '#a9d0e6', shore: 'rgba(255,255,255,0)', wood: '#dbe8d0', grass: '#e6eedb', farm: '#f3f1ea', ice: '#ffffff', sand: '#f6ecd2', rock: '#f3f1ea', wet: '#dfeae2', town: '#e8e4db',
    shadow: 'rgba(0,0,0,0)', light: 'rgba(0,0,0,0)', accent: 'rgba(0,0,0,0)', road: '#ffffff', roadEdge: 'rgba(168,160,144,.6)', main: '#ffe3a3', path: '#a08d74', build: '#dfdad0', border: 'rgba(70,74,80,.55)', saturation: 0, contrast: 0, bright: [0, 1],
    seaText: '#3f7797', seaHalo: 'rgba(255,255,255,.6)', hillText: '#4b5054', natureText: '#5b7752',
  },
  grau: {
    photo: { gain: .5, lift: .6, color: -1, opacity: .9 },
    sea: '#161d28', land: '#dfe3e2', water: '#1d2736', shore: 'rgba(255,255,255,.12)', wood: '#cdd4d1', grass: '#d8dddb', farm: '#e2e5e3', ice: '#fbfcfc', sand: '#e8e8e3', rock: '#cdcfce', wet: '#d2d8d8', town: '#cfd3d2',
    shadow: 'rgba(20,24,30,.8)', light: 'rgba(255,255,255,.6)', accent: 'rgba(20,24,30,.25)', road: '#ffffff', roadEdge: 'rgba(60,66,72,.4)', main: '#ffffff', path: '#5f6568', build: '#c5c9c8', border: 'rgba(20,22,23,.45)', saturation: -1, contrast: .12, bright: [.05, .95],
    seaText: '#b9c3cc', seaHalo: 'rgba(16,20,28,.8)', hillText: '#4b5054', natureText: '#4b5054',
  },
};

// Satellitenbilder sind von Haus aus sehr dunkel. MapLibre kennt kein „heller“, aber Mindesthelligkeit und Kontrast
// zusammen ergeben genau das: Farbe × gain + lift
const tone = (gain, lift) => { const min = 2 * lift - 1 + gain; return { 'raster-brightness-min': min, 'raster-contrast': 1 - (1 - min) / gain }; };

const name = ['coalesce', ['get', 'name:de'], ['get', 'name:latin'], ['get', 'name']];
const at = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops];
const grow = (...stops) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops];
const is = (...cls) => ['match', ['get', 'class'], cls, true, false];
const halo = (c = 'rgba(255,255,255,.92)', w = 1.6) => ({ 'text-halo-color': c, 'text-halo-width': w });
const from = (k) => ['all', ['==', ['get', 'k'], k], ['<=', ['get', 'a'], ['+', ['zoom'], .35]], ['>', ['get', 'b'], ['zoom']]];

// „fine“: Bilder in doppelter Auflösung für Handys mit hoher Pixeldichte
// „photos: false“: Der Satellitendienst antwortet nicht, dann nur die gezeichnete Karte
export function worldStyle({ base = './', palette = 'satellit', data = {}, fine = false, photos = true } = {}) {
  const c = PALETTES[photos || palette !== 'satellit' ? palette : 'natur'] || PALETTES.satellit; const { flat } = c; const sat = c.sat && photos; const photo = photos && c.photo;
  const show = (on) => ({ visibility: on ? 'visible' : 'none' });
  const soil = photo ? 11.8 : 0; // unter den Satellitenbildern lohnt sich gezeichneter Boden erst ganz nah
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
      earth: { type: 'raster', tiles: [`${base}data/earth/{z}/{x}/{y}.webp`], tileSize: fine ? 256 : 512, maxzoom: 4, attribution: 'NASA, Natural Earth, NOAA' },
      satellit: { type: 'raster', tiles: [SATELLITE], tileSize: fine ? 128 : 256, maxzoom: 14, attribution: 'EOxCloudless 2025, EOX IT Services GmbH' },
      planet: { type: 'vector', url: TILES },
      heights: { type: 'raster-dem', tiles: [HEIGHTS], encoding: 'terrarium', tileSize: 512, maxzoom: 12 },
      heights3d: { type: 'raster-dem', tiles: [HEIGHTS], encoding: 'terrarium', tileSize: 512, maxzoom: 12 },
      borders: { type: 'geojson', data: data.borders || empty, tolerance: .5 },
      names: { type: 'geojson', data: data.names || empty },
      places: { type: 'geojson', data: data.places || empty, maxzoom: 11 },
      area: { type: 'geojson', data: empty, tolerance: 0 },
    },
    layers: [
      { id: 'grund', type: 'background', paint: { 'background-color': flat ? c.land : at(5.5, c.sea, 7.5, c.land) } },
      { id: 'erde', type: 'raster', source: 'earth', layout: show(!flat), paint: { 'raster-opacity': at(7, 1, 9, .8, 11.5, .5, 15, .3), 'raster-saturation': c.saturation, 'raster-contrast': c.contrast, 'raster-brightness-min': c.bright[0], 'raster-brightness-max': c.bright[1], 'raster-fade-duration': 250, 'raster-resampling': 'linear' } },
      // ---- Bodenbedeckung (erst nah, davor trägt das Reliefbild)
      v('acker', 'landcover', 'fill', { minzoom: Math.max(8, soil), layout: show(!flat), filter: is('farmland'), paint: { 'fill-color': c.farm, 'fill-opacity': at(8, 0, 10, .35), 'fill-antialias': false } }),
      v('wiese', 'landcover', 'fill', { minzoom: Math.max(8, soil), filter: is('grass'), paint: { 'fill-color': c.grass, 'fill-opacity': at(8, 0, 10, flat ? 1 : .4), 'fill-antialias': false } }),
      v('wald', 'landcover', 'fill', { minzoom: Math.max(7, soil), filter: is('wood'), paint: { 'fill-color': c.wood, 'fill-opacity': flat ? at(7, 0, 8.5, 1) : at(7, 0, 9.5, .38, 13, .45), 'fill-antialias': false } }),
      v('sumpf', 'landcover', 'fill', { minzoom: Math.max(9, soil), filter: is('wetland'), paint: { 'fill-color': c.wet, 'fill-opacity': .4, 'fill-antialias': false } }),
      v('fels', 'landcover', 'fill', { minzoom: Math.max(8, soil), layout: show(!flat), filter: is('rock'), paint: { 'fill-color': c.rock, 'fill-opacity': at(8, 0, 10, .55), 'fill-antialias': false } }),
      v('sand', 'landcover', 'fill', { minzoom: Math.max(9, soil), filter: is('sand'), paint: { 'fill-color': c.sand, 'fill-opacity': .9 } }),
      v('eis', 'landcover', 'fill', { minzoom: flat ? 0 : Math.max(6, soil), maxzoom: flat ? 6 : 24, filter: is('ice'), paint: { 'fill-color': c.ice, 'fill-opacity': flat ? at(4.6, 1, 5.8, 0) : at(6, .3, 9, .85), 'fill-antialias': false } }),
      v('ort-flaeche', 'landuse', 'fill', { minzoom: Math.max(9, soil), filter: is('residential', 'suburb', 'neighbourhood', 'commercial', 'industrial', 'retail'), paint: { 'fill-color': c.town, 'fill-opacity': flat ? at(9, 0, 10.5, 1) : at(9, 0, 10.5, .62, 15, .5) } }),
      // ---- Satellitenbilder: nah bis zur Stadt, danach übernimmt die gezeichnete Karte mit Straßen und Häusern
      { id: 'satellit', type: 'raster', source: 'satellit', minzoom: 3.2, maxzoom: 13.8, layout: show(photo), paint: { 'raster-opacity': at(3.2, 0, 4.6, photo ? photo.opacity : 1, 12.2, photo ? photo.opacity : 1, 13.7, 0), ...tone(photo ? photo.gain : 1, photo ? photo.lift : 0), 'raster-saturation': photo ? photo.color : 0, 'raster-fade-duration': 260, 'raster-resampling': 'linear' } },
      // ---- Berge und Täler
      { id: 'relief', type: 'hillshade', source: 'heights', minzoom: 4.4, layout: show(!flat), paint: { 'hillshade-exaggeration': sat ? at(4.4, 0, 6, .16, 11, .2, 12.6, .25, 14, .4) : at(4.4, 0, 5.6, .32, 8, .5, 11, .55, 14, .4), 'hillshade-shadow-color': c.shadow, 'hillshade-highlight-color': c.light, 'hillshade-accent-color': c.accent, 'hillshade-illumination-direction': 315, 'hillshade-illumination-anchor': 'map', 'hillshade-method': 'standard' } },
      // ---- Wasser
      v('wasser', 'water', 'fill', { minzoom: flat ? 0 : sat ? 3.2 : 4.2, filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': c.water, 'fill-opacity': flat ? 1 : sat ? at(3.2, 0, 4.6, .5, 12.2, .5, 13.7, 1) : at(4.2, 0, 5.4, .8, 7, 1), 'fill-antialias': true } }),
      v('ufer', 'water', 'line', { minzoom: 7, layout: show(!flat && !sat), filter: ['all', ['==', ['get', 'class'], 'ocean']], paint: { 'line-color': c.shore, 'line-width': at(7, 2, 12, 7), 'line-blur': at(7, 1.5, 12, 6), 'line-opacity': at(7, 0, 8, 1) } }),
      line('fluss', 'waterway', ['all', is('river', 'canal'), ['!=', ['get', 'brunnel'], 'tunnel']], 6, c.water, grow(6, .5, 10, 1.4, 16, 7), { 'line-opacity': at(6, 0, 7, .9) }),
      line('bach', 'waterway', ['all', is('stream', 'ditch', 'drain'), ['!=', ['get', 'brunnel'], 'tunnel']], 12, c.water, grow(12, .5, 17, 3), { 'line-opacity': .8 }),
      v('schutz', 'park', 'line', { minzoom: 8, layout: show(!flat), filter: is('national_park', 'nature_reserve'), paint: { 'line-color': c.natureText, 'line-opacity': .35, 'line-width': 1.2, 'line-dasharray': [3, 2] } }),
      // ---- Grenzen
      { id: 'grenze-fern', type: 'line', source: 'borders', maxzoom: 5.4, paint: { 'line-color': sat ? at(3.4, NATUR.border, 4.4, c.border) : c.border, 'line-width': at(1, .5, 5, 1.1), 'line-opacity': at(1, .55, 4.9, .9, 5.4, 0) } },
      line('grenze', 'boundary', ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], 4.9, c.border, at(5, 1.1, 10, 2.2), { 'line-opacity': at(4.9, 0, 5.4, .9) }),
      // ---- Wege und Straßen
      line('weg', 'transportation', ['all', is('path'), ['!=', ['get', 'brunnel'], 'tunnel']], flat ? 14 : 12.5, c.path, grow(12.5, .7, 17, 2.2), { 'line-dasharray': [2, 1.6], 'line-opacity': flat ? at(14, 0, 15, .5) : at(12.5, 0, 13.2, .75) }),
      ...road('str-klein', ['minor', 'service', 'track'], 12.2, [12.2, .5, 14, 2, 18, 13]),
      ...road('str-mittel', ['secondary', 'tertiary'], 9.6, [9.6, .5, 13, 2.4, 18, 17]),
      ...road('str-haupt', ['motorway', 'trunk', 'primary'], 7.2, [7.2, .6, 10, 1.7, 13, 3.6, 18, 21]),
      line('bahn', 'transportation', is('rail'), 11, sat ? NATUR.border : c.border, grow(11, .6, 16, 2), { 'line-dasharray': [4, 2] }),
      v('haus', 'building', 'fill-extrusion', { minzoom: 14.2, filter: ['!=', ['get', 'hide_3d'], true], paint: { 'fill-extrusion-color': c.build, 'fill-extrusion-height': flat ? 0 : at(14.2, 0, 15, ['coalesce', ['get', 'render_height'], 5]), 'fill-extrusion-base': flat ? 0 : at(14.2, 0, 15, ['coalesce', ['get', 'render_min_height'], 0]), 'fill-extrusion-opacity': .85 } }),
      // ---- Umkreis
      { id: 'umkreis', type: 'fill', source: 'area', filter: ['==', ['get', 'k'], 'kreis'], paint: { 'fill-color': '#FFC85C', 'fill-opacity': flat ? .16 : .1 } },
      { id: 'umkreis-rand', type: 'line', source: 'area', filter: ['==', ['get', 'k'], 'kreis'], paint: { 'line-color': flat ? '#E09A22' : '#FFC85C', 'line-width': 2.6 } },
      { id: 'zeiger-rand', type: 'line', source: 'area', filter: ['==', ['get', 'k'], 'linie'], paint: { 'line-color': 'rgba(20,22,23,.8)', 'line-width': 6.5 }, layout: { 'line-cap': 'round' } },
      { id: 'zeiger', type: 'line', source: 'area', filter: ['==', ['get', 'k'], 'linie'], paint: { 'line-color': '#FFC85C', 'line-width': 3.2 }, layout: { 'line-cap': 'round' } },
      // ---- Namen: Meere, Gebirge, Inseln, Länder
      ...['ozean', 'meer'].map((k) => ({ id: `n-${k}`, type: 'symbol', source: 'names', filter: from(k), layout: { 'text-field': ['get', 'n'], 'text-font': F.italic, 'text-size': k === 'ozean' ? at(0, 12, 4, 19) : at(2, 11, 7, 16), 'text-letter-spacing': .12, 'text-max-width': 7, 'text-padding': 6 }, paint: { 'text-color': c.seaText, ...halo(c.seaHalo, 1.1) } })),
      v('n-see', 'water_name', 'symbol', { minzoom: 7.5, filter: ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false], layout: { 'text-field': name, 'text-font': F.italic, 'text-size': at(7.5, 11, 12, 14), 'text-max-width': 7, 'text-letter-spacing': .06 }, paint: { 'text-color': c.seaText, ...halo(c.seaHalo, 1.1) } }),
      { id: 'n-berg', type: 'symbol', source: 'names', filter: from('berg'), layout: { ...show(!flat), 'text-field': ['upcase', ['get', 'n']], 'text-font': F.bold, 'text-size': at(1, 9.5, 5, 12, 8, 14), 'text-letter-spacing': .2, 'text-max-width': 9, 'text-padding': 8 }, paint: { 'text-color': c.hillText, ...halo('rgba(255,255,255,.8)', 1.4) } },
      { id: 'n-natur', type: 'symbol', source: 'names', filter: from('natur'), layout: { ...show(!flat), 'text-field': ['get', 'n'], 'text-font': F.italic, 'text-size': at(2, 11, 6, 14), 'text-letter-spacing': .1, 'text-max-width': 8, 'text-padding': 8 }, paint: { 'text-color': c.natureText, ...halo('rgba(255,255,255,.75)', 1.3) } },
      { id: 'n-insel', type: 'symbol', source: 'names', filter: from('insel'), layout: { 'text-field': ['get', 'n'], 'text-font': F.italic, 'text-size': at(3, 11, 8, 16), 'text-max-width': 8, 'text-padding': 4 }, paint: { 'text-color': '#141617', ...halo() } },
      // ---- Orte: nah aus OpenStreetMap, davor eigene Liste (Urlaubsorte mit gelbem Punkt)
      v('strassenname', 'transportation_name', 'symbol', { minzoom: 13.2, layout: { 'symbol-placement': 'line', 'text-field': name, 'text-font': F.text, 'text-size': 12, 'text-rotation-alignment': 'map' }, paint: { 'text-color': '#3c4042', ...halo('rgba(255,255,255,.85)', 1.4) } }),
      v('dorf', 'place', 'symbol', { minzoom: 10, filter: is('village', 'hamlet', 'suburb', 'quarter', 'neighbourhood', 'isolated_dwelling', 'island'), layout: { 'text-field': name, 'text-font': F.text, 'text-size': at(10, 11.5, 14, 14), 'text-max-width': 8, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20], 'text-padding': 5 }, paint: { 'text-color': '#2a2e30', ...halo() } }),
      v('stadt', 'place', 'symbol', { minzoom: 8, filter: is('city', 'town'), layout: { 'icon-image': 'punkt', 'icon-allow-overlap': false, 'text-field': name, 'text-font': F.bold, 'text-size': ['interpolate', ['linear'], ['zoom'], 8, ['match', ['get', 'class'], 'city', 14.5, 12.5], 13, ['match', ['get', 'class'], 'city', 20, 16]], 'text-anchor': 'left', 'text-offset': [.55, 0], 'text-justify': 'left', 'text-max-width': 9, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20] }, paint: { 'text-color': '#141617', ...halo() } }),
      { id: 'n-gipfel', type: 'symbol', source: 'names', maxzoom: 7.2, filter: from('gipfel'), layout: { ...show(!flat), 'icon-image': 'gipfel', 'icon-anchor': 'bottom', 'text-field': ['format', ['get', 'n'], { 'font-scale': 1 }, '\n', {}, ['get', 'h'], { 'font-scale': .88 }], 'text-font': F.text, 'text-size': at(3, 10.5, 7, 12), 'text-anchor': 'top', 'text-offset': [0, .15], 'text-max-width': 8, 'text-optional': false, 'symbol-sort-key': ['-', 0, ['get', 'e']] }, paint: { 'text-color': c.hillText, ...halo() } },
      v('gipfel', 'mountain_peak', 'symbol', { minzoom: 7, filter: ['all', ['has', 'ele'], is('peak', 'volcano')], layout: { ...show(!flat), 'icon-image': 'gipfel', 'icon-anchor': 'bottom', 'text-field': ['format', name, { 'font-scale': 1 }, '\n', {}, ['concat', ['number-format', ['get', 'ele'], { locale: 'de', 'max-fraction-digits': 0 }], ' m'], { 'font-scale': .88 }], 'text-font': F.text, 'text-size': at(7, 11, 13, 13), 'text-anchor': 'top', 'text-offset': [0, .15], 'text-max-width': 8, 'symbol-sort-key': ['-', ['*', ['coalesce', ['get', 'rank'], 9], 10000], ['get', 'ele']], 'text-padding': 8 }, paint: { 'text-color': c.hillText, ...halo() } }),
      { id: 'ort', type: 'symbol', source: 'places', maxzoom: 10, filter: ['all', ['<=', ['get', 'a'], ['+', ['zoom'], .35]], ['any', ['<', ['zoom'], 8], ['>', ['get', 's'], 0]]], layout: { 'icon-image': ['get', 'i'], 'icon-size': at(1, .8, 6, 1), 'text-field': ['get', 'n'], 'text-font': ['case', ['get', 'f'], ['literal', F.bold], ['literal', F.text]], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, ['case', ['get', 'f'], 12.5, 11.5], 6, ['case', ['get', 'f'], 14.5, 12.5], 9, ['case', ['get', 'f'], 16, 13.5]], 'text-anchor': 'left', 'text-offset': [.6, 0], 'text-justify': 'left', 'text-max-width': 10, 'symbol-sort-key': ['get', 'r'], 'text-padding': 3 }, paint: { 'text-color': '#141617', ...halo() } },
      { id: 'n-land', type: 'symbol', source: 'names', filter: from('land'), layout: { 'text-field': ['get', 'n'], 'text-font': F.bold, 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 11.5, 4, ['case', ['<', ['get', 'a'], 3.6], 15, 11.5], 7, ['case', ['<', ['get', 'a'], 3.6], 21, 13]], 'text-letter-spacing': .04, 'text-max-width': 7, 'text-padding': 4 }, paint: { 'text-color': '#141617', 'text-opacity': at(1, .9, 5.5, .8, 7, .45), ...halo('rgba(255,255,255,.82)', 1.7) } },
    ],
  };
}

// Ansicht wechseln, ohne die Karte neu zu laden: je Ebene Sichtbarkeit, Zoombereich und Farben
export function repaint(palette, photos) {
  return worldStyle({ palette, photos }).layers.map((l) => ({ id: l.id, visible: l.layout?.visibility !== 'none', min: l.minzoom ?? 0, max: l.maxzoom ?? 24, paint: Object.entries(l.paint || {}) }));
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
