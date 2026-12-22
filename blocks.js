// Bausteine einer Lektion: Text, Merkkasten, Quiz, Reihenfolge, Zuordnen, Aufgabe mit Lösung, Abbildung, Widget
import { h, icon, fill } from '../../ui.js';
import { WIDGETS } from './widgets.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function inline(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
}
// Mini-Markdown: Absätze, Aufzählungen (- / 1.), **fett**, *kursiv*, `code`
export function md(text) {
  const out = [];
  for (const block of String(text || '').trim().split(/\n\s*\n/)) {
    let para = []; let list = null; let kind = null;
    const flushPara = () => { if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; };
    const flushList = () => { if (list) out.push(`<${kind}>${list.map((l) => `<li>${inline(l)}</li>`).join('')}</${kind}>`); list = null; kind = null; };
    for (const line of block.split('\n')) {
      const ul = line.match(/^\s*-\s+(.*)$/);
      const ol = line.match(/^\s*\d+\.\s+(.*)$/);
      if (ul || ol) {
        const k = ul ? 'ul' : 'ol';
        flushPara();
        if (kind && kind !== k) flushList();
        kind = k; list = list || []; list.push((ul || ol)[1]);
      } else { flushList(); para.push(line); }
    }
    flushPara(); flushList();
  }
  const el = h('div', { class: 'md' });
  el.innerHTML = out.join('');
  return el;
}

const shuffleSeeded = (arr, seed) => {
  const a = arr.map((x, i) => [x, i]);
  let s = [...String(seed)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  for (let i = a.length - 1; i > 0; i--) { s = (s * 1103515245 + 12345) >>> 0; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

// Interaktive Bausteine zählen für das Ergebnis. ctx: { answers, record(id, value), lessonId }
export const INTERACTIVE = new Set(['quiz', 'order', 'match']);

export function renderBlock(b, id, ctx) {
  const prev = ctx.answers?.[id];
  switch (b.type) {
    case 'text': return h('section', { class: 'lb-text' }, b.h ? h('h2', { text: b.h }) : null, md(b.md));
    case 'callout': return h('aside', { class: `lb-callout ${b.tone || 'tip'}` }, h('div', { class: 'lb-ct', text: b.title || ({ tip: 'Merke', warn: 'Achtung', key: 'Kernidee', example: 'Beispiel', practice: 'Aus der Praxis' }[b.tone || 'tip']) }), md(b.md));
    case 'figure': {
      const fig = h('figure', { class: 'lb-figure' });
      const box = h('div', { class: 'lb-svg', role: 'img', 'aria-label': b.alt || b.caption || '' });
      box.innerHTML = b.svg; // eigene, statische Abbildung aus der Lektionsdatei
      fig.append(box, b.caption ? h('figcaption', { text: b.caption }) : '');
      return fig;
    }
    case 'code': return h('pre', { class: 'lb-code' }, h('code', { text: b.code }));
    case 'quiz': return quiz(b, id, prev, ctx);
    case 'order': return order(b, id, prev, ctx);
    case 'match': return match(b, id, prev, ctx);
    case 'reveal': return reveal(b, id, prev, ctx);
    case 'widget': {
      const w = WIDGETS[b.name];
      return h('section', { class: 'lb-widget' }, b.title ? h('div', { class: 'lb-wt' }, icon('sparkle'), h('span', { text: b.title })) : null, b.intro ? md(b.intro) : null, w ? w(b) : h('p', { class: 'hint', text: 'Widget fehlt.' }));
    }
    default: return null;
  }
}

function feedback(ok, explain) {
  return h('div', { class: `lb-fb ${ok ? 'ok' : 'no'}` }, h('strong', { text: ok ? 'Richtig. ' : 'Nicht ganz. ' }), explain ? md(explain) : null);
}

function quiz(b, id, prev, ctx) {
  const el = h('section', { class: 'lb-quiz' });
  const opts = shuffleSeeded(b.options, `${ctx.lessonId}-${id}`);
  const draw = (picked) => {
    fill(el, 
      h('div', { class: 'lb-q' }, h('span', { class: 'lb-badge', text: 'Quiz' }), md(b.q)),
      h('div', { class: 'lb-opts' }, opts.map(([text, i]) => {
        const state = picked == null ? '' : i === b.correct ? ' right' : i === picked ? ' wrong' : ' dim';
        return h('button', { class: `lb-opt${state}`, type: 'button', disabled: picked != null, onclick: () => {
          const ok = i === b.correct;
          if (!prev) ctx.record(id, { ok, v: i });
          prev = prev || { ok, v: i };
          draw(i);
        } }, h('span', { text }), picked != null && i === b.correct ? icon('check') : null);
      })),
      picked != null ? feedback(picked === b.correct, b.explain) : null,
      picked != null ? h('button', { class: 'btn ghost small', type: 'button', onclick: () => draw(null) }, icon('refresh'), 'Nochmal') : null);
  };
  draw(prev ? prev.v : null);
  return el;
}

function order(b, id, prev, ctx) {
  const el = h('section', { class: 'lb-order' });
  const pool = shuffleSeeded(b.items, `${ctx.lessonId}-${id}`).map(([t, i]) => ({ t, i }));
  let picked = [];
  let checked = null;
  const draw = () => {
    const rest = pool.filter((p) => !picked.includes(p));
    fill(el, 
      h('div', { class: 'lb-q' }, h('span', { class: 'lb-badge', text: 'Reihenfolge' }), md(b.prompt)),
      h('ol', { class: 'lb-seq' }, picked.map((p, k) => h('li', { class: checked ? (p.i === k ? 'right' : 'wrong') : '' },
        h('span', { text: p.t }),
        checked ? null : h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Zurücklegen', onclick: () => { picked = picked.filter((x) => x !== p); draw(); } }, icon('close'))))),
      rest.length ? h('div', { class: 'lb-pool' }, h('span', { class: 'hint', text: picked.length ? 'Weiter antippen …' : 'Tippe die Schritte in der richtigen Reihenfolge an:' }),
        rest.map((p) => h('button', { class: 'chip-btn', type: 'button', text: p.t, onclick: () => { picked.push(p); draw(); } }))) : null,
      !checked && !rest.length ? h('button', { class: 'btn small', type: 'button', onclick: () => {
        checked = true;
        const ok = picked.every((p, k) => p.i === k);
        if (!prev) { prev = { ok }; ctx.record(id, { ok }); }
        draw();
      } }, icon('check'), 'Prüfen') : null,
      checked ? feedback(picked.every((p, k) => p.i === k), `${picked.every((p, k) => p.i === k) ? '' : `Richtig ist: ${b.items.map((t, k) => `${k + 1}. ${t}`).join(' · ')}\n\n`}${b.explain || ''}`) : null,
      checked ? h('button', { class: 'btn ghost small', type: 'button', onclick: () => { picked = []; checked = null; draw(); } }, icon('refresh'), 'Nochmal') : null);
  };
  if (prev) { picked = b.items.map((t, i) => pool.find((p) => p.i === i)); checked = true; }
  draw();
  return el;
}

function match(b, id, prev, ctx) {
  const el = h('section', { class: 'lb-match' });
  const right = shuffleSeeded(b.pairs.map((p) => p[1]), `${ctx.lessonId}-${id}`);
  let sel = null;
  let links = {}; // linker Index → rechter Index (Originalindex)
  let checked = false;
  const draw = () => {
    const usedR = new Set(Object.values(links));
    fill(el, 
      h('div', { class: 'lb-q' }, h('span', { class: 'lb-badge', text: 'Zuordnen' }), md(b.prompt)),
      h('div', { class: 'lb-mgrid' },
        h('div', { class: 'lb-mcol' }, b.pairs.map(([l], i) => h('button', { type: 'button', class: `lb-mi left${sel === i ? ' sel' : ''}${links[i] != null ? ' linked' : ''}${checked ? (links[i] === i ? ' right' : ' wrong') : ''}`, disabled: checked, onclick: () => { if (links[i] != null) { delete links[i]; } sel = i; draw(); } },
          h('span', { text: l }), links[i] != null ? h('span', { class: 'lb-mnum', text: String(Object.keys(links).indexOf(String(i)) + 1) }) : null))),
        h('div', { class: 'lb-mcol' }, right.map(([r, j]) => {
          const li = Object.keys(links).find((k) => links[k] === j);
          return h('button', { type: 'button', class: `lb-mi${li != null ? ' linked' : ''}${checked && li != null ? (Number(li) === j ? ' right' : ' wrong') : ''}`, disabled: checked || (sel == null && li == null), onclick: () => {
            if (li != null) { delete links[li]; draw(); return; }
            if (sel == null) return;
            links[sel] = j; sel = null; draw();
          } }, h('span', { text: r }), li != null ? h('span', { class: 'lb-mnum', text: String(Object.keys(links).indexOf(li) + 1) }) : null);
        }))),
      !checked ? h('p', { class: 'hint', text: sel == null ? 'Links antippen, dann rechts das Passende.' : 'Jetzt rechts das Passende antippen.' }) : null,
      !checked && Object.keys(links).length === b.pairs.length ? h('button', { class: 'btn small', type: 'button', onclick: () => {
        checked = true;
        const ok = b.pairs.every((_, i) => links[i] === i);
        if (!prev) { prev = { ok }; ctx.record(id, { ok }); }
        draw();
      } }, icon('check'), 'Prüfen') : null,
      checked ? feedback(b.pairs.every((_, i) => links[i] === i), `${b.pairs.every((_, i) => links[i] === i) ? '' : `Richtig: ${b.pairs.map(([l, r]) => `${l} → ${r}`).join(' · ')}\n\n`}${b.explain || ''}`) : null,
      checked ? h('button', { class: 'btn ghost small', type: 'button', onclick: () => { links = {}; sel = null; checked = false; draw(); } }, icon('refresh'), 'Nochmal') : null);
    void usedR;
  };
  if (prev) { b.pairs.forEach((_, i) => { links[i] = i; }); checked = true; }
  draw();
  return el;
}

function reveal(b, id, prev, ctx) {
  let open = Boolean(prev?.seen);
  const el = h('section', { class: 'lb-task' });
  const note = h('textarea', { class: 'input', rows: '4', placeholder: 'Deine Lösung / Notizen (bleiben nur bei dir)', maxlength: '1500' });
  note.value = prev?.text || '';
  note.addEventListener('change', () => ctx.record(id, { seen: open, text: note.value.slice(0, 1500) }));
  const draw = () => fill(el, 
    h('div', { class: 'lb-q' }, h('span', { class: 'lb-badge task', text: b.badge || 'Praxisaufgabe' }), b.title ? h('h3', { text: b.title }) : null, md(b.task)),
    b.minutes ? h('p', { class: 'hint', text: `ca. ${b.minutes} Min.` }) : null,
    note,
    open ? h('div', { class: 'lb-solution' }, h('div', { class: 'lb-ct', text: 'Musterlösung' }), md(b.solution))
      : h('button', { class: 'btn secondary small', type: 'button', onclick: () => { open = true; ctx.record(id, { seen: true, text: note.value.slice(0, 1500) }); draw(); } }, icon('down'), 'Musterlösung zeigen'));
  draw();
  return el;
}
