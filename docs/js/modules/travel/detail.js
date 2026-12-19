// Detailansicht eines Preiswächters: großer Preisverlauf, Zahlen, alle Quellen, Aktionen
import { h, icon, toast, openSheet, confirmDialog, fmtPrice, relTime } from '../../ui.js';
import { KINDS, SOURCES, viaText, subtitle, insightBox, destinationList, offerText, safeLink, sourcesOf } from './common.js';
import { shareText } from '../shopping/trip.js';

const NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, String(v));
  for (const c of children.flat()) if (c) el.append(c);
  return el;
}

// Großer Verlauf mit Achsen-Beschriftung und Schwelle
export function priceChart(rows, w) {
  const pts = rows.filter((r) => r.price != null).map((r) => ({ t: Date.parse(r.checked_at), v: Number(r.price) }));
  if (pts.length < 2) return h('p', { class: 'hint chart-empty', text: pts.length ? 'Nach der nächsten Suche erscheint hier der Verlauf.' : 'Noch keine Preise – die erste Suche kommt bald.' });
  const W = 340; const H = 170; const L = 52; const R = 10; const T = 12; const B = 26;
  const threshold = Number(w.threshold);
  const vals = pts.map((p) => p.v);
  let min = Math.min(...vals, threshold);
  let max = Math.max(...vals, threshold);
  const pad = Math.max(1, (max - min) * 0.08);
  min -= pad; max += pad;
  const t0 = pts[0].t; const t1 = pts[pts.length - 1].t || t0 + 1;
  const x = (t) => L + ((t - t0) / Math.max(1, t1 - t0)) * (W - L - R);
  const y = (v) => T + (H - T - B) * (1 - (v - min) / (max - min));
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(t1).toFixed(1)},${H - B} L${x(t0).toFixed(1)},${H - B} Z`;
  const best = pts.reduce((a, b) => (b.v < a.v ? b : a));
  const last = pts[pts.length - 1];
  const day = (t) => new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit' }).format(new Date(t));
  const ticks = [max - pad, (max + min) / 2, min + pad];
  return svg('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Preisverlauf: ${pts.length} Prüfungen, zuletzt ${fmtPrice(last.v, w.currency)}, am günstigsten ${fmtPrice(best.v, w.currency)}` },
    ...ticks.map((v) => svg('g', {},
      svg('line', { class: 'grid', x1: L, x2: W - R, y1: y(v).toFixed(1), y2: y(v).toFixed(1) }),
      svg('text', { class: 'axis', x: L - 6, y: (y(v) + 4).toFixed(1), 'text-anchor': 'end' }, document.createTextNode(fmtPrice(Math.round(v), w.currency))))),
    svg('path', { class: 'area', d: area }),
    svg('line', { class: 'thr', x1: L, x2: W - R, y1: y(threshold).toFixed(1), y2: y(threshold).toFixed(1) }),
    svg('text', { class: 'thr-label', x: L + 6, y: (y(threshold) - 6).toFixed(1) }, document.createTextNode(`Schwelle ${fmtPrice(threshold, w.currency)}`)),
    svg('path', { class: 'line', d: line }),
    svg('circle', { class: 'best', cx: x(best.t).toFixed(1), cy: y(best.v).toFixed(1), r: 4.5 }),
    svg('circle', { class: 'now', cx: x(last.t).toFixed(1), cy: y(last.v).toFixed(1), r: 5 }),
    svg('text', { class: 'axis', x: L, y: H - 6 }, document.createTextNode(day(t0))),
    svg('text', { class: 'axis', x: W - R, y: H - 6, 'text-anchor': 'end' }, document.createTextNode(day(t1))));
}

function stats(rows, w) {
  const vals = rows.filter((r) => r.price != null).map((r) => Number(r.price));
  const items = [
    ['Aktuell', w.last_price != null ? fmtPrice(w.last_price, w.currency) : '–'],
    ['Bestpreis', w.best_price != null ? fmtPrice(w.best_price, w.currency) : '–'],
    ['Höchster', vals.length ? fmtPrice(Math.max(...vals), w.currency) : '–'],
    ['Schnitt', vals.length ? fmtPrice(Math.round(vals.reduce((a, b) => a + b, 0) / vals.length), w.currency) : '–'],
  ];
  return h('div', { class: 'stats' }, items.map(([label, value]) => h('div', { class: 'stat' }, h('span', { class: 'stat-v', text: value }), h('span', { class: 'stat-l', text: label }))));
}

function sourceRows(w) {
  const r = w.last_result;
  const list = Array.isArray(r?.sources) && r.sources.length ? r.sources : null;
  if (!list) return null;
  return h('div', { class: 'compare', role: 'list', 'aria-label': 'Preise je Quelle' },
    [...list].sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity)).map((x) => {
      const isBest = x.source === r.source && x.price != null;
      const content = [
        h('span', { class: 'cmp-src' }, SOURCES[x.source]?.label || x.source,
          x.title ? h('span', { class: 'cmp-via', text: [x.title, viaText(x.via)].filter(Boolean).join(' · ') }) : x.via ? h('span', { class: 'cmp-via', text: viaText(x.via) }) : null),
        isBest && list.length > 1 ? h('span', { class: 'pill deal', text: 'günstigste' }) : null,
        h('span', { class: 'cmp-price', text: x.error ? 'nicht erreichbar' : x.price == null ? 'nichts gefunden' : fmtPrice(x.price, w.currency) }),
        safeLink(x.link) ? icon('external') : null,
      ];
      return safeLink(x.link)
        ? h('a', { class: `cmp-row${isBest ? ' best' : ''}`, role: 'listitem', href: x.link, target: '_blank', rel: 'noopener noreferrer' }, content)
        : h('div', { class: `cmp-row${x.error ? ' err' : ''}`, role: 'listitem', title: x.error || '' }, content);
    }));
}

// actions: { edit(w), copy(w), loadPoints(w, limit) }
export async function openWatchDetail(w, { watches, edit, copy, loadPoints, toggleActive }) {
  const chartSlot = h('div', { class: 'chart-slot' }, h('p', { class: 'hint chart-empty', text: 'Verlauf wird geladen …' }));
  const statsSlot = h('div');
  const r = w.last_result;
  const link = safeLink(r?.link);
  const checked = [
    w.last_checked_at ? `zuletzt geprüft ${relTime(w.last_checked_at)}` : 'noch nicht geprüft',
    `sucht bei ${sourcesOf(w).map((id) => SOURCES[id]?.label || id).join(', ')}`,
    w.params?.alert_low ? 'meldet auch neue Tiefstpreise' : null,
  ].filter(Boolean).join(' · ');

  const sheet = openSheet({
    title: `${KINDS[w.kind]?.emoji || ''} ${w.title}`,
    wide: true,
    body: [
      h('p', { class: 'muted', style: { margin: '0 0 12px' }, text: subtitle(w) }),
      chartSlot,
      statsSlot,
      insightBox(w),
      w.kind === 'explore' ? h('div', { class: 'section-title', text: 'Günstigste Ziele' }) : null,
      w.kind === 'explore' ? destinationList(w, 8) || h('p', { class: 'hint', text: 'Noch keine Ziele gefunden.' }) : null,
      w.kind !== 'explore' && r?.title ? h('div', { class: 'watch-offer' },
        r.source && SOURCES[r.source] ? h('div', { class: 'o-src', text: `Günstigstes Angebot · ${SOURCES[r.source].label}${r.via ? ` ${viaText(r.via)}` : ''}` }) : null,
        h('div', { class: 'o-title', text: r.title }),
        r.detail ? h('div', { class: 'muted', text: r.detail }) : null) : null,
      w.kind !== 'explore' ? sourceRows(w) : null,
      h('p', { class: 'hint', style: { margin: '14px 2px 4px' }, text: checked }),
      h('div', { class: 'detail-actions' },
        link ? h('a', { class: 'btn small', href: link, target: '_blank', rel: 'noopener noreferrer' }, 'Angebot ansehen', icon('external')) : null,
        w.last_price != null ? h('button', { class: 'btn small secondary', type: 'button', onclick: share }, icon('share'), 'Teilen') : null,
        h('button', { class: 'btn small secondary', type: 'button', onclick: () => { sheet.close(); edit(w); } }, icon('edit'), 'Bearbeiten'),
        h('button', { class: 'btn small secondary', type: 'button', onclick: () => { sheet.close(); copy(w); } }, icon('copy'), 'Kopieren'),
        w.active ? h('button', { class: 'btn small secondary', type: 'button', onclick: soon }, icon('refresh'), 'Bald neu suchen') : null,
        h('button', { class: 'btn small secondary', type: 'button', onclick: () => { sheet.close(); toggleActive(w); } }, icon(w.active ? 'pause' : 'play'), w.active ? 'Pausieren' : 'Fortsetzen'),
        h('button', { class: 'btn small danger', type: 'button', onclick: remove }, icon('trash'), 'Löschen')),
    ],
  });

  try {
    const rows = await loadPoints(w, 120);
    chartSlot.replaceChildren(priceChart(rows, w));
    statsSlot.replaceChildren(stats(rows, w));
  } catch {
    chartSlot.replaceChildren(h('p', { class: 'hint chart-empty', text: 'Verlauf gerade nicht verfügbar (offline?).' }));
  }

  async function share() {
    const result = await shareText({ title: w.title, text: offerText(w), url: link || undefined });
    if (result === 'copied') toast('Angebot kopiert – jetzt einfach einfügen.');
    else if (result === 'failed') toast('Teilen hat auf diesem Gerät nicht geklappt.');
  }
  function soon() {
    watches.patch(w.id, { next_check_at: new Date().toISOString(), last_error: null });
    toast('Wird beim nächsten Lauf geprüft (spätestens in 3 Std.).');
  }
  async function remove() {
    if (await confirmDialog(`„${w.title}“ samt Preisverlauf löschen?`, { title: 'Preiswächter löschen', ok: 'Löschen', danger: true })) {
      watches.remove(w.id);
      sheet.close();
    }
  }
}
