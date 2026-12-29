// Screenshot der Coupons aus der REWE App lesen. Alles läuft auf dem Gerät, kein Bild wird hochgeladen.
// Eine Karte: links das Produktbild mit Abzeichen („5%“, weiß auf grün), rechts der Text, darunter der Knopf („Aktiviert“ ist grün gefüllt).
import { openReader } from '../wir/ocr.js';
import { cardsFrom, couponOf, dayOf, readTitle, readValue, uniqueCoupons } from './coupons.js';

const WIDE = 1080; // Alle Maße beziehen sich auf diese Breite, egal wie groß der Screenshot ist
const SLICE = 2400; // Lange Bildlauf-Screenshots in Stücken lesen, sonst werden sie zu klein gerechnet
const OVERLAP = 340;

function draw(bmp, { x, y, w, h }, filter = '') {
  const k = bmp.width / WIDE;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext('2d', { willReadFrequently: true });
  if (filter) g.filter = filter;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, x * k, y * k, w * k, h * k, 0, 0, c.width, c.height);
  return c;
}

// Zeilen einer Spalte, von oben nach unten: [{ text, y, h }]
async function linesOf(reader, bmp, { x, w }, mode, tick) {
  await reader.setParameters({ tessedit_pageseg_mode: mode, tessedit_char_whitelist: '' });
  const H = (bmp.height * WIDE) / bmp.width;
  const out = [];
  for (let top = 0; top < H; top += SLICE - OVERLAP) {
    const h = Math.min(SLICE, H - top);
    tick(top / H);
    const { data } = await reader.recognize(draw(bmp, { x, y: top, w, h }, 'grayscale(1)'));
    for (const l of data.lines || []) {
      const cutOff = (top > 0 && l.bbox.y0 < 8) || (top + h < H && l.bbox.y1 > h - 8); // an der Schnittkante halbiert, steht im anderen Stück ganz
      const y = top + l.bbox.y0;
      if (cutOff || !l.text.trim()) continue;
      const twin = out.findIndex((o) => Math.abs(o.y - y) < 14);
      const line = { text: l.text.trim(), y, h: l.bbox.y1 - l.bbox.y0, sure: l.confidence };
      if (twin < 0) out.push(line); else if (out[twin].sure < line.sure) out[twin] = line;
    }
    if (top + h >= H) break;
  }
  return out.sort((a, b) => a.y - b.y);
}

// Das Abzeichen auf Höhe von „Einmal anwendbar“: nur das Weiße zwischen dem Grün ist Schrift → schwarz auf weiß. null = kein Abzeichen
function badgeOf(bmp, card) {
  const c = draw(bmp, { x: 0, y: card.y + card.h / 2 - 50, w: WIDE * 0.36, h: 88 });
  const g = c.getContext('2d', { willReadFrequently: true });
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  let found = 0;
  for (let y = 0; y < c.height; y++) {
    let a = -1; let b = -1; let n = 0;
    for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4;
      if (Math.abs(d[i] - 45) < 34 && Math.abs(d[i + 1] - 131) < 30 && Math.abs(d[i + 2] - 122) < 30) { if (a < 0) a = x; b = x; n++; }
    }
    found += n;
    for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4;
      const v = n > 12 && x > a && x < b ? 255 * (1 - Math.min(1, Math.max(0, (d[i] - 70) / 150))) : 255;
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
    }
  }
  if (found < 1500) return null;
  g.putImageData(img, 0, 0);
  return c;
}
async function readBadges(reader, bmp, cards) {
  const out = cards.map(() => '');
  const todo = cards.map((c, i) => ({ i, el: readTitle(c.title.join(' ')).v == null ? badgeOf(bmp, c) : null })).filter((x) => x.el);
  if (!todo.length) return out;
  const ROW = 160; // alle untereinander auf ein Bild: ein Durchgang statt vieler
  const all = document.createElement('canvas');
  all.width = Math.round(WIDE * 0.36 * 1.5) + 40;
  all.height = ROW * todo.length + 20;
  const g = all.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, all.width, all.height);
  todo.forEach(({ el }, n) => g.drawImage(el, 20, n * ROW + 20, el.width * 1.5, el.height * 1.5));
  await reader.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: '0123456789,%€' });
  const { data } = await reader.recognize(all);
  for (const l of data.lines || []) { const n = Math.floor(((l.bbox.y0 + l.bbox.y1) / 2 - 20) / ROW); if (todo[n] && readValue(l.text)) out[todo[n].i] = l.text.trim(); }
  return out;
}

// Ist der Knopf grün gefüllt? Dann ist der Coupon aktiviert, auch wenn etwas davor liegt
function isActive(bmp, card) {
  const H = (bmp.height * WIDE) / bmp.width;
  const y = card.end + 108;
  const h = Math.min(190, H - y);
  if (h < 20) return card.on;
  const c = draw(bmp, { x: WIDE * 0.56, y, w: WIDE * 0.34, h });
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
  let green = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 85 && d[i + 1] - d[i] > 50 && d[i + 1] - d[i + 2] > 28) green++;
  return green / (d.length / 4) > 0.15 ? true : card.on;
}

// Dateien → { coupons, cut: abgeschnittene Karten, empty: Bilder ohne Coupon }
export async function readShots(files, today, onProgress = () => {}) {
  if (window.__ZUHAUSE_COUPON_MOCK) return window.__ZUHAUSE_COUPON_MOCK(files, today);
  const reader = await openReader();
  const all = [];
  let cut = 0;
  let empty = 0;
  try {
    for (const [n, file] of files.entries()) {
      const tick = (part) => onProgress({ n: n + 1, of: files.length, pct: Math.round(((n + part) / files.length) * 100) });
      tick(0);
      const bmp = await createImageBitmap(file);
      const day = dayOf(file, today);
      let read = cardsFrom(await linesOf(reader, bmp, { x: WIDE * 0.525, w: WIDE * 0.44 }, '6', (p) => tick(p * 0.8)), day);
      // Anderer Aufbau als erwartet: das ganze Bild lesen
      if (!read.cards.length) read = cardsFrom(await linesOf(reader, bmp, { x: 0, w: WIDE }, '3', (p) => tick(0.4 + p * 0.4)), day);
      cut += read.cut;
      const cards = read.cards.filter((c) => !c.used);
      if (!read.cards.length) empty++;
      tick(0.85);
      const badges = await readBadges(reader, bmp, cards);
      all.push(...cards.map((c, i) => couponOf({ ...c, on: isActive(bmp, c) }, badges[i])));
      bmp.close?.();
    }
  } finally { reader.terminate(); }
  onProgress({ n: files.length, of: files.length, pct: 100 });
  return { coupons: uniqueCoupons(all), cut, empty };
}
