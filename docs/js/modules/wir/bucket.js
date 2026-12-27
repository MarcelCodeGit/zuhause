// Bucket List: große gemeinsame Ziele – mit Zwischenschritten, Zieljahr und Erinnerungen, wenn es geschafft ist.
import { h, icon, toast, openSheet, confirmDialog, todayISO, fill, fmtPrice, relTime } from '../../ui.js';
import { AIRPORTS, AIRPORT_NAME, nameKey, toCodes, codesValid } from '../travel/airports.js';
import { isPast, travellers, placeOfAirport, dayRange } from '../travel/common.js';
import { HOME, NEAR_KM, kmBetween, airportAt, nearestAirport, findGoal, themeOf, goalHits } from '../travel/goals.js';

export const BUCKET_CATS = {
  reisen: { label: 'Reisen', emoji: '✈️' },
  erleben: { label: 'Erleben', emoji: '✨' },
  abenteuer: { label: 'Abenteuer', emoji: '🧗' },
  lernen: { label: 'Lernen', emoji: '🎓' },
  zuhause: { label: 'Zuhause', emoji: '🏡' },
  sonstiges: { label: 'Sonstiges', emoji: '🌟' },
};
const EMOJIS = ['🌟', '🌌', '🏔️', '🎈', '🚂', '💃', '🍳', '🤿', '🏃', '🛶', '🏕️', '🗺️', '🎻', '🐋', '🌋', '🏝️', '🍷', '📚', '🚲', '🧗'];
export const STARTERS = [
  ['Nordlichter sehen', '🌌', 'reisen'], ['Zu Fuß über die Alpen (E5 Oberstdorf–Meran)', '🏔️', 'abenteuer'],
  ['Heißluftballon fahren', '🎈', 'erleben'], ['Mit dem Zug quer durch Europa (Interrail)', '🚂', 'reisen'],
  ['Zusammen einen Tanzkurs machen', '💃', 'lernen'], ['Halbmarathon gemeinsam laufen', '🏃', 'abenteuer'],
  ['Tauchschein machen', '🤿', 'lernen'], ['Wale beobachten', '🐋', 'reisen'],
];

// Fortschritt eines Eintrags: erledigt → 1, sonst Anteil erledigter Schritte (oder 0)
export function progressOf(item) {
  if (item.status === 'done') return 1;
  const st = Array.isArray(item.steps) ? item.steps : [];
  return st.length ? st.filter((s) => s.done).length / st.length : 0;
}

export function bucketView(w) {
  const el = h('div', { class: 'bucket' });
  let tab = 'offen';
  const coll = w.bucket;

  // ---------- Reiseziele: Ort erkennen, Preis zeigen, Wächter anlegen ----------
  const go = (hash) => w.ctx.navigate(hash);
  // Ort eines Ziels: zuerst Herzen von der Weltkarte (dort steht die genaue Lage), dann der Name im Titel
  function placeOf(b) {
    const heart = w.ctx.collection('trip_spots').all().find((s) => s.place === 'Weltkarte' && s.lat != null && nameKey(s.name) === nameKey(b.title));
    if (heart) { const a = nearestAirport(heart); return { name: heart.name, code: a.km < 230 ? a.code : null, far: kmBetween(HOME, heart) }; }
    const g = findGoal(b.title) || findGoal(b.description); const at = g && airportAt(g.code);
    return at ? { name: g.name, code: g.code, far: kmBetween(HOME, at) } : null;
  }
  const codes = (x) => String(x.params?.to || '').split(',').map((c) => c.trim());
  const watchOf = (b, p) => {
    const all = w.watches.all().filter((x) => x.kind === 'flight' && !isPast(x));
    return all.find((x) => x.params?.bucket === b.id && x.active) || all.find((x) => x.active && p?.code && codes(x).includes(p.code)) || all.find((x) => x.params?.bucket === b.id) || null;
  };
  // Günstigster Fund aus „Überall hin“, ganz ohne eigene Suche
  function foundFor(b) {
    let best = null;
    for (const x of w.watches.all().filter((y) => y.kind === 'explore' && y.active && !isPast(y))) {
      const hit = (x.last_result?.goals || []).find((g) => g.id === b.id) || goalHits([b], x.last_result?.destinations)[0];
      if (hit && (!best || hit.price / travellers(x) < best.each)) best = { ...hit, each: Math.round(hit.price / travellers(x)), watch: x };
    }
    return best;
  }
  const line = (big, small, pill, to) => h('button', { class: 'bc-price', type: 'button', onclick: () => go(to) }, icon('plane'), h('span', { class: 'grow' }, h('span', { class: 'bc-now' }, h('b', { text: big }), pill ? h('span', { class: 'pill deal', text: pill }) : null), h('small', { text: small })), icon('right'));
  function priceOf(b, p) {
    const x = watchOf(b, p);
    if (x) {
      const n = travellers(x); const each = x.last_price != null ? Math.round(Number(x.last_price) / n) : null; const limit = Math.round(Number(x.threshold) / n); const to = `nach ${placeOfAirport(codes(x)[0]) || codes(x)[0]}`;
      const big = !x.active ? 'Preiswächter pausiert' : each != null ? fmtPrice(each, x.currency) : 'Preis wird gesucht';
      const small = !x.active || each != null ? `${x.active && n > 1 ? 'pro Person ' : ''}${to}${x.last_checked_at ? `, geprüft ${relTime(x.last_checked_at)}` : ''}` : `${to}, der erste kommt in spätestens 3 Stunden`;
      return { watch: x, el: line(big, small, x.active && each != null && each <= limit ? `unter ${fmtPrice(limit, x.currency)}` : null, `#/reisen?watch=${x.id}`) };
    }
    const f = foundFor(b);
    return { watch: null, el: f ? line(`ab ${fmtPrice(f.each)}`, [`${travellers(f.watch) > 1 ? 'pro Person ' : ''}nach ${f.name}`, f.start ? dayRange(f.start, f.end) : null, 'aus „Überall hin“'].filter(Boolean).join(', '), null, `#/reisen?watch=${f.watch.id}`) : null };
  }
  async function openWatch(b, code) {
    const { openWatchForm } = await import('../travel/form.js');
    openWatchForm({ watches: w.watches, prefill: { from: 'MUC,STR', to: code, bucket: b.id }, onSaved: () => draw() });
  }
  function startWatch(b, p) { if (p?.code) openWatch(b, p.code); else askPlace(b); }
  // „Nordlichter sehen“ hat keinen Ort: einmal fragen, mit Vorschlägen
  function askPlace(b) {
    if (!document.getElementById('dl-airports')) document.body.append(h('datalist', { id: 'dl-airports' }, AIRPORTS.map(([c, n]) => h('option', { value: c, label: `${c} – ${n}` }))));
    const input = h('input', { class: 'input', list: 'dl-airports', placeholder: 'Stadt, Insel oder Land', autocomplete: 'off', 'aria-label': 'Wohin?' }); const error = h('p', { class: 'form-error', role: 'alert' });
    const next = () => { const c = toCodes(input.value).split(',')[0]; if (!codesValid(c) || !AIRPORT_NAME[c]) { error.textContent = 'Diesen Ort kenne ich nicht. Versucht es mit einer größeren Stadt in der Nähe.'; return; } sheet.close(); openWatch(b, c); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); next(); } });
    const tips = themeOf(`${b.title} ${b.description || ''}`);
    const sheet = openSheet({ title: 'Wohin soll es gehen?', body: [h('p', { class: 'hint', text: `Für „${b.title}“ steht noch kein Ort fest.` }),
      tips.length ? h('div', { class: 'field' }, h('span', { text: 'Dafür bekannt' }), h('div', { class: 'chip-row wrap' }, tips.map((c) => h('button', { class: 'chip-btn', type: 'button', text: placeOfAirport(c), onclick: () => { sheet.close(); openWatch(b, c); } })))) : null,
      h('label', { class: 'field' }, h('span', { text: tips.length ? 'Oder selbst wählen' : 'Ziel' }), input), error],
    footer: [h('button', { class: 'btn', type: 'button', text: 'Weiter', onclick: next })] });
  }
  // Ziel erreicht oder gelöscht: der zugehörige Wächter hört auf zu suchen und gibt seine Suchen frei
  function pauseWatches(b) { const l = w.watches.all().filter((x) => x.active && x.params?.bucket === b.id); l.forEach((x) => w.watches.patch(x.id, { active: false })); return l; }

  function draw() {
    const all = coll.all();
    const open = all.filter((b) => b.status !== 'done').sort((a, b) => (a.target_year || 9999) - (b.target_year || 9999) || progressOf(b) - progressOf(a) || String(a.created_at).localeCompare(String(b.created_at)));
    const done = all.filter((b) => b.status === 'done').sort((a, b) => String(b.done_on || '').localeCompare(String(a.done_on || '')));
    const year = Number(todayISO().slice(0, 4));
    const thisYear = open.filter((b) => b.target_year === year);
    const total = all.length;
    fill(el,
      h('section', { class: 'bucket-hero' },
        h('div', { class: 'bh-top' },
          h('div', {}, h('div', { class: 'bh-label', text: 'Eure Bucket List' }), h('div', { class: 'bh-big', text: total ? `${done.length} von ${total} erlebt` : 'Was wollt ihr erleben?' })),
          h('div', { class: 'bh-ring', style: { '--p': total ? done.length / total : 0 } }, h('span', { text: total ? `${Math.round((done.length / total) * 100)} %` : '🌟' }))),
        h('p', { class: 'bh-msg', text: thisYear.length ? `Für ${year} geplant: ${thisYear.map((b) => b.title).slice(0, 3).join(', ')}${thisYear.length > 3 ? ' …' : ''}` : total ? 'Tipp: Gebt einem Ziel ein Jahr – dann wird es konkreter.' : 'Große Ziele, kleine Schritte: Schreibt auf, was ihr zusammen erleben wollt.' }),
        h('button', { class: 'btn small light', type: 'button', onclick: () => edit({}) }, icon('plus'), 'Neues Ziel')),
      h('div', { class: 'subtabs small' },
        [['offen', `Offen${open.length ? ` (${open.length})` : ''}`], ['erlebt', `Erlebt${done.length ? ` (${done.length})` : ''}`]].map(([id, l]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === id), text: l, onclick: () => { tab = id; draw(); } }))),
      tab === 'offen' ? (open.length ? h('div', { class: 'bucket-list' }, open.map(card)) : null) : null,
      tab === 'offen' && !open.length ? h('section', { class: 'card bucket-starters' },
        h('strong', { text: 'Ein paar Ideen zum Start' }), h('p', { class: 'hint', text: 'Antippen übernimmt sie – danach könnt ihr alles anpassen.' }),
        h('div', { class: 'chip-row wrap' }, STARTERS.filter(([t]) => !all.some((b) => b.title === t)).map(([t, e, c]) => h('button', { class: 'chip-btn', type: 'button', text: `${e} ${t}`, onclick: () => { coll.insert({ title: t, emoji: e, category: c, steps: [], status: 'open', description: '', created_by: w.me, position: 0 }); toast('Auf die Liste gesetzt'); } })))) : null,
      tab === 'erlebt' ? (done.length ? h('div', { class: 'bucket-list' }, done.map(memory)) : h('div', { class: 'empty' }, h('div', { class: 'big', text: '🏆' }), h('strong', { text: 'Noch nichts abgehakt' }), h('span', { text: 'Wenn ihr ein Ziel erreicht, landet es hier – mit Datum, Sternen und euren Worten.' }))) : null);
  }

  function card(b) {
    const cat = BUCKET_CATS[b.category] || BUCKET_CATS.sonstiges;
    const steps = Array.isArray(b.steps) ? b.steps : [];
    const p = progressOf(b);
    const place = placeOf(b); const trip = b.category === 'reisen' || (place && place.far >= NEAR_KM); const flies = trip && (!place || place.far >= NEAR_KM); const price = flies ? priceOf(b, place) : null; const spot = place?.name || (price?.watch && placeOfAirport(codes(price.watch)[0])) || '';
    return h('article', { class: 'bucket-card' },
      h('button', { class: 'bc-head', type: 'button', onclick: () => edit(b) },
        h('span', { class: 'bc-emoji', text: b.emoji || cat.emoji }),
        h('span', { class: 'grow' }, h('div', { class: 'bc-title', text: b.title }), h('div', { class: 'bc-sub', text: [`${cat.label}`, b.target_year ? `Ziel: ${b.target_year}` : 'irgendwann'].join(' · ') }))),
      b.description ? h('p', { class: 'bc-desc', text: b.description }) : null,
      steps.length ? h('div', { class: 'bc-bar', role: 'progressbar', 'aria-valuenow': String(Math.round(p * 100)), 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('span', { style: { width: `${Math.round(p * 100)}%` } })) : null,
      steps.length ? h('ul', { class: 'bc-steps' }, steps.map((s, i) => h('li', {}, h('label', {},
        h('input', { type: 'checkbox', checked: Boolean(s.done), onchange: (e) => { const next = steps.map((x, k) => (k === i ? { ...x, done: e.currentTarget.checked } : x)); coll.patch(b.id, { steps: next }); } }),
        h('span', { text: s.t }))))) : null,
      price?.el || null,
      h('div', { class: 'bc-actions' },
        flies && !price.watch ? h('button', { class: 'chip-btn', type: 'button', onclick: () => startWatch(b, place) }, icon('plane'), 'Preis beobachten') : null,
        trip && spot ? h('button', { class: 'chip-btn', type: 'button', onclick: () => go(`#/reisen?karte=${encodeURIComponent(spot)}`) }, icon('globe'), 'Weltkarte') : null,
        h('button', { class: 'chip-btn', type: 'button', onclick: () => toDate(b) }, 'Als Date-Idee'),
        h('span', { class: 'grow' }),
        h('button', { class: 'btn small', type: 'button', onclick: () => complete(b) }, icon('check'), 'Erlebt!')));
  }

  function memory(b) {
    return h('article', { class: 'bucket-card done' },
      h('button', { class: 'bc-head', type: 'button', onclick: () => complete(b) },
        h('span', { class: 'bc-emoji', text: b.emoji || '🏆' }),
        h('span', { class: 'grow' }, h('div', { class: 'bc-title', text: b.title }),
          h('div', { class: 'bc-sub', text: [b.done_on ? new Date(`${b.done_on}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : '', b.rating ? '★'.repeat(b.rating) : ''].filter(Boolean).join(' · ') }))),
      b.done_note ? h('p', { class: 'bc-desc memo', text: `„${b.done_note}“` }) : null);
  }

  function toDate(b) {
    if (w.dateIdeas.all().some((d) => d.title === b.title)) { toast('Steht schon bei euren eigenen Date-Ideen'); return; }
    const map = { reisen: 'abenteuer', erleben: 'kultur', abenteuer: 'abenteuer', lernen: 'aktiv', zuhause: 'zuhause', sonstiges: 'genuss' };
    w.dateIdeas.insert({ title: b.title.slice(0, 120), emoji: b.emoji || '🌟', category: map[b.category] || 'genuss', place: '', description: (b.description || 'Von eurer Bucket List').slice(0, 500), link: null, budget: 2, hours: null, indoor: false, season: 'all', in_rotation: true, created_by: w.me });
    toast('Bei den eigenen Date-Ideen eingetragen');
  }

  function complete(b) {
    let rating = b.rating || 0;
    const dayIn = h('input', { class: 'input', type: 'date', value: b.done_on || todayISO(), max: todayISO() });
    const noteIn = h('textarea', { class: 'input', rows: '3', maxlength: '800', placeholder: 'Wie war es? Was bleibt euch in Erinnerung?' });
    noteIn.value = b.done_note || '';
    const stars = h('div', { class: 'stars' });
    const drawStars = () => fill(stars, [1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', class: n <= rating ? 'on' : '', 'aria-label': `${n} Sterne`, 'aria-pressed': String(n <= rating), text: n <= rating ? '★' : '☆', onclick: () => { rating = n; drawStars(); } })));
    drawStars();
    const sheet = openSheet({
      title: `${b.emoji || '🏆'} ${b.title}`,
      body: [h('label', { class: 'field' }, h('span', { text: 'Wann?' }), dayIn), h('div', { class: 'field' }, h('span', { text: 'Wie war’s?' }), stars), h('label', { class: 'field' }, h('span', { text: 'Erinnerung' }), noteIn)],
      footer: [
        b.status === 'done' ? h('button', { class: 'btn secondary', type: 'button', onclick: () => { coll.patch(b.id, { status: 'open', done_on: null }); sheet.close(); } }, 'Wieder offen') : h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
        h('button', { class: 'btn', type: 'button', onclick: () => {
          coll.patch(b.id, { status: 'done', done_on: dayIn.value || todayISO(), done_note: noteIn.value.trim().slice(0, 800), rating: rating || null });
          sheet.close();
          const paused = b.status !== 'done' ? pauseWatches(b) : [];
          if (b.status !== 'done') toast(paused.length ? 'Abgehakt! Der Preiswächter dazu ist pausiert.' : 'Abgehakt! Schön, dass ihr das erlebt habt.');
          tab = 'erlebt';
          draw();
        } }, icon('check'), 'Speichern'),
      ],
    });
  }

  function edit(b) {
    const it = b.id ? b : null;
    let emoji = b.emoji || '🌟';
    let cat = b.category || 'erleben';
    let year = b.target_year || null;
    const titleIn = h('input', { class: 'input', value: b.title || '', maxlength: '120', placeholder: 'z. B. Nordlichter in Lappland sehen' });
    const descIn = h('textarea', { class: 'input', rows: '2', maxlength: '800', placeholder: 'Warum, wie, mit wem … (optional)' });
    descIn.value = b.description || '';
    const stepsIn = h('textarea', { class: 'input', rows: '4', placeholder: 'Ein Schritt pro Zeile, z. B.\nBeste Reisezeit herausfinden\nUrlaub einreichen\nFlug + Hütte buchen' });
    stepsIn.value = (b.steps || []).map((s) => s.t).join('\n');
    const emojiRow = h('div', { class: 'emoji-pick' });
    const catRow = h('div', { class: 'segmented wrap' });
    const yearRow = h('div', { class: 'segmented wrap' });
    const now = Number(todayISO().slice(0, 4));
    const drawP = () => {
      fill(emojiRow, [...new Set([emoji, ...EMOJIS])].map((e) => h('button', { type: 'button', 'aria-pressed': String(e === emoji), text: e, onclick: () => { emoji = e; drawP(); } })));
      fill(catRow, Object.entries(BUCKET_CATS).map(([k, v]) => h('button', { type: 'button', 'aria-pressed': String(k === cat), text: `${v.label}`, onclick: () => { cat = k; drawP(); } })));
      fill(yearRow, [null, now, now + 1, now + 2, now + 3, now + 5].map((y) => h('button', { type: 'button', 'aria-pressed': String(y === year), text: y ? String(y) : 'Irgendwann', onclick: () => { year = y; drawP(); } })));
    };
    drawP();
    const sheet = openSheet({
      title: it ? 'Ziel bearbeiten' : 'Neues Ziel',
      body: [
        h('label', { class: 'field' }, h('span', { text: 'Was wollt ihr erleben?' }), titleIn),
        h('div', { class: 'field' }, h('span', { text: 'Symbol' }), emojiRow),
        h('div', { class: 'field' }, h('span', { text: 'Art' }), catRow),
        h('div', { class: 'field' }, h('span', { text: 'Bis wann?' }), yearRow),
        h('label', { class: 'field' }, h('span', { text: 'Beschreibung' }), descIn),
        h('label', { class: 'field' }, h('span', { text: 'Schritte dorthin' }), stepsIn),
      ],
      footer: [
        it ? h('button', { class: 'btn danger', type: 'button', onclick: async () => {
          if (!await confirmDialog(`„${it.title}“ von der Liste nehmen?`, { ok: 'Löschen', danger: true })) return;
          const paused = pauseWatches(it); coll.remove(it.id); sheet.close();
          toast(paused.length ? 'Gelöscht, der Preiswächter dazu ist pausiert' : 'Gelöscht', { actionLabel: 'Rückgängig', onAction: () => { const { id: _x, ...rest } = it; const back = coll.insert(rest); paused.forEach((x) => w.watches.patch(x.id, { active: true, params: { ...x.params, bucket: back?.id || it.id } })); } });
        } }, icon('trash'), 'Löschen') : h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
        h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
          const title = titleIn.value.trim().slice(0, 120);
          if (!title) { toast('Was ist das Ziel?'); titleIn.focus(); return; }
          const old = it?.steps || [];
          const steps = stepsIn.value.split('\n').map((t) => t.trim()).filter(Boolean).slice(0, 20).map((t) => ({ t: t.slice(0, 120), done: Boolean(old.find((o) => o.t === t)?.done) }));
          const data = { title, emoji, category: cat, target_year: year, description: descIn.value.trim().slice(0, 800), steps };
          if (it) coll.patch(it.id, data); else coll.insert({ ...data, status: 'open', created_by: w.me, position: 0 });
          sheet.close();
          tab = 'offen';
        } }),
      ],
    });
    if (!it) titleIn.focus();
  }

  return { el, draw };
}
