// Rechnen auf der Kugel (ohne Oberfläche, damit alles prüfbar bleibt)
const EARTH = 6371;
const rad = Math.PI / 180;

export function distanceKm(a, b) {
  const p = (b.lat - a.lat) * rad; const l = (b.lon - a.lon) * rad;
  const s = Math.sin(p / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(l / 2) ** 2;
  return 2 * EARTH * Math.asin(Math.min(1, Math.sqrt(s)));
}
export function circle(c, km, n = 96) {
  const d = km / EARTH; const la = c.lat * rad; const lo = c.lon * rad; const out = [];
  for (let i = 0; i <= n; i++) {
    const b = (i / n) * 2 * Math.PI;
    const y = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(b));
    out.push([(lo + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(y))) / rad, y / rad]);
  }
  return out;
}
// Zoom, bei dem „km“ genau „px“ Bildpunkten entsprechen (MapLibre rechnet mit 512er-Kacheln)
export const zoomFor = (km, px, lat) => Math.log2((px * 40075.017 * Math.cos(lat * rad)) / (512 * km));
// Kugel so groß, dass ihr sichtbarer Rand „r“ Bildpunkte Radius hat (h = Höhe der Fläche, Blickwinkel von MapLibre)
export function globeZoom(r, h, lat) {
  const d = 1.5 * h; let lo = 10; let hi = 6000;
  for (let i = 0; i < 40; i++) { const R = (lo + hi) / 2; if ((d * R) / Math.sqrt((R + d) ** 2 - R * R) < r) lo = R; else hi = R; }
  return Math.log2((lo * 2 * Math.PI * Math.cos(lat * rad)) / 512);
}
