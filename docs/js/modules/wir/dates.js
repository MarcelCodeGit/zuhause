// Date-Ideen: jede Woche 10 Vorschläge für Ulm, Memmingen und das Allgäu – passend zu Jahreszeit,
// Wetter am Wochenende und eurer Fahrzeit. Dazu Veranstaltungen der Woche (holt der Hintergrund-Job).
import { h, icon, toast, openSheet, confirmDialog, todayISO, fill, store } from '../../ui.js';
import { IDEAS, CATS, HOMES, SEASONS, OWN_EMOJIS, ownIdea } from './date-ideas.js';
import { dateOf, addDaysISO } from './common.js';
import { activeBlind, blindCard, openBlindEditor } from '../heute/blind.js';
import { openPropose } from '../heute/proposals.js';

// ---------- Rechnen ----------
export function isoWeek(iso = todayISO()) {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const year = date.getUTCFullYear();
  const week = Math.ceil(((date - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

function hash(str) {
  let h1 = 2166136261;
  for (let i = 0; i < str.length; i++) { h1 ^= str.charCodeAt(i); h1 = Math.imul(h1, 16777619); }
  return ((h1 >>> 0) % 100000) / 100000;
}

export function driveMinutes(from, to) {
  if (!from || !to) return 0;
  const R = 6371;
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(to[0] - from[0]);
  const dLon = rad(to[1] - from[1]);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(from[0])) * Math.cos(rad(to[0])) * Math.sin(dLon / 2) ** 2;
  const km = 2 * R * Math.asin(Math.sqrt(a)) * 1.3; // Luftlinie → Straße
  return Math.round(km / 70 * 60 + 5);
}

// Wochenend-Wetter aus Open-Meteo-Tagesdaten
export function weekendWeather(daily, today = todayISO()) {
  if (!daily?.time) return null;
  const days = daily.time.map((d, i) => ({ day: d, wd: dateOf(d).getDay(), max: daily.temperature_2m_max?.[i], rain: daily.precipitation_probability_max?.[i], code: daily.weathercode?.[i] }))
    .filter((d) => d.day >= today);
  const wk = days.filter((d) => d.wd === 6 || d.wd === 0).slice(0, 2);
  if (!wk.length) return { days: [], rainy: false, hot: false, cold: false };
  const rainy = wk.filter((d) => (d.rain ?? 0) >= 60).length >= Math.ceil(wk.length / 2);
  const maxT = Math.max(...wk.map((d) => d.max ?? 0));
  return { days: wk, rainy, hot: maxT >= 26, cold: maxT <= 3 };
}

export function pickWeek({ week, seed = '', today = todayISO(), log = [], weather = null, home = HOMES.memmingen.ll, maxMin = 90, events = [], ideas = IDEAS, count = 10 }) {
  const month = Number(today.slice(5, 7));
  const nope = new Set(log.filter((l) => l.status === 'nope').map((l) => l.idea_key));
  const liked = new Set(log.filter((l) => l.status === 'like').map((l) => l.idea_key));
  const recent = new Set(log.filter((l) => l.status === 'done' && l.done_on && l.done_on >= addDaysISO(today, -120)).map((l) => l.idea_key));
  const scored = ideas
    .filter((it) => (!it.m || it.m.includes(month)) && !nope.has(it.key) && !recent.has(it.key))
    .map((it) => ({ ...it, min: it.ll ? driveMinutes(home, it.ll) : 0 }))
    .filter((it) => it.min <= maxMin)
    .map((it) => {
      let s = hash(`${week}|${seed}|${it.key}`);
      if (liked.has(it.key)) s += 0.12;
      if (weather?.rainy) s += it.i ? 0.35 : -0.3;
      if (weather?.hot && /baden|see|wasser|sup|kanu|beach/i.test(`${it.key} ${it.t}`)) s += 0.3;
      if (weather?.cold && it.i) s += 0.15;
      if (it.m && it.m.length <= 4) s += 0.12; // Saisonales bevorzugen
      if (it.own) s += 0.15; // eigene Ideen kommen öfter dran
      return { ...it, score: s };
    })
    .sort((a, b) => b.score - a.score);
  const picked = [];
  const perCat = {};
  const evs = events.slice(0, 3).map((e) => ({ ...e, c: 'event', key: `event:${e.id}` }));
  const slots = count - evs.length;
  const take = (it) => { picked.push(it); perCat[it.c] = (perCat[it.c] || 0) + 1; };
  // Eure eigenen Ideen: jede Woche mindestens eine (wenn passende da sind)
  const own = scored.find((x) => x.own);
  if (own && picked.length < slots) take(own);
  // Mischung absichern: je ein Vorschlag für zu Hause, draußen und Kultur/Genuss
  for (const want of [['zuhause'], ['natur', 'sport', 'aktiv'], ['kultur', 'genuss']]) {
    const it = scored.find((x) => want.includes(x.c) && !picked.includes(x));
    if (it && picked.length < slots) take(it);
  }
  for (const it of scored) {
    if (picked.length >= slots) break;
    if (picked.includes(it) || (perCat[it.c] || 0) >= 2) continue;
    take(it);
  }
  for (const it of scored) { if (picked.length >= slots) break; if (!picked.includes(it)) take(it); }
  return [...evs, ...picked.sort((a, b) => b.score - a.score)];
}

// ---------- Wetter laden (Open-Meteo, kostenlos, ohne Schlüssel) ----------
async function loadWeather(ll) {
  const key = `zuhause:weather:${ll.join(',')}`;
  const hit = store.get(key, null);
  if (hit && Date.now() - hit.at < 3 * 3600e3) return hit.data;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${ll[0]}&longitude=${ll[1]}&daily=weathercode,temperature_2m_max,precipitation_probability_max&timezone=Europe%2FBerlin&forecast_days=8`;
  const r = await fetch(url);
  if (!r.ok) throw new Error('Wetter');
  const data = (await r.json()).daily;
  try { store.set(key, { at: Date.now(), data }); } catch { /* egal */ }
  return data;
}
const WMO = (c, rain) => (c >= 71 && c <= 77 ? '❄️' : c >= 95 ? '⛈️' : (rain ?? 0) >= 60 || (c >= 51 && c <= 82) ? '🌧️' : c >= 45 && c <= 48 ? '🌫️' : c >= 2 ? '⛅' : '☀️');

// ---------- Oberfläche ----------
export function datesView(w) {
  const el = h('div', { class: 'dates' });
  let tab = 'woche';
  let weather = null;
  let weatherFailed = false;

  const settings = () => ({ home: 'memmingen', maxMin: 90, ...(w.ctx.household.settings?.dates || {}) });
  const ownIdeas = () => w.dateIdeas.all().slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).map(ownIdea);
  const allIdeas = () => [...IDEAS, ...ownIdeas()];
  const findIdea = (key) => allIdeas().find((x) => x.key === key);
  const authorName = (id) => (!id ? '' : id === w.ctx.user.id ? 'dir' : (w.ctx.members || []).find((m) => m.user_id === id)?.display_name || 'deinem Schatz');
  const homeLL = () => (HOMES[settings().home] || HOMES.memmingen).ll;
  const week = () => isoWeek();
  const saltKey = () => `zuhause:dates:salt:${w.ctx.household.id}:${week()}`;

  async function refreshWeather() {
    try { weather = weekendWeather(await loadWeather(homeLL())); weatherFailed = false; } catch { weatherFailed = true; }
    draw();
  }

  function draw() {
    const log = w.dateLog.all();
    const events = w.dateEvents.all().filter((e) => e.week === week());
    const own = ownIdeas();
    const list = pickWeek({ week: week(), seed: `${w.ctx.household.id}|${store.get(saltKey(), 0)}`, log, weather, home: homeLL(), maxMin: settings().maxMin, events, ideas: [...IDEAS, ...own.filter((o) => o.rot)] });
    const likes = log.filter((l) => l.status === 'like');
    const done = log.filter((l) => l.status === 'done').sort((a, b) => String(b.done_on).localeCompare(String(a.done_on)));
    fill(el,
      h('div', { class: 'dates-hero' },
        h('div', { class: 'dh-top' },
          h('div', {}, h('div', { class: 'dh-kicker', text: `KW ${week().slice(-2)} · ab ${HOMES[settings().home]?.label || 'Memmingen'}` }), h('div', { class: 'dh-title', text: '10 Ideen für euch' })),
          h('button', { class: 'icon-btn light', type: 'button', 'aria-label': 'Einstellungen für Date-Ideen', onclick: openSettings }, icon('filter'))),
        h('div', { class: 'dh-weather' },
          weather?.days?.length ? weather.days.map((d) => h('span', { class: 'wx' }, h('b', { text: dateOf(d.day).toLocaleDateString('de-DE', { weekday: 'short' }) }), ` ${WMO(d.code, d.rain)} ${Math.round(d.max)}°`, d.rain != null ? h('small', { text: ` ${d.rain} %` }) : null))
            : h('span', { class: 'wx', text: weatherFailed ? 'Wetter gerade nicht verfügbar' : 'Wetter wird geladen …' }),
          weather?.rainy ? h('span', { class: 'wx hint-wx', text: 'Regen am Wochenende → mehr Ideen für drinnen' }) : null),
        h('div', { class: 'dh-actions' },
          h('button', { class: 'btn small light', type: 'button', onclick: () => { store.set(saltKey(), store.get(saltKey(), 0) + 1); draw(); } }, icon('shuffle'), 'Neu mischen'),
          h('button', { class: 'btn small light ghosty', type: 'button', onclick: () => editOwn() }, icon('plus'), 'Eigene Idee'),
          h('button', { class: 'btn small light ghosty', type: 'button', onclick: () => openBlindEditor(w.ctx) }, icon('key'), 'Blind Date'))),
      h('div', { class: 'blind-list' }, activeBlind(w.ctx.collection('blind_dates').all()).map((b) => blindCard(w.ctx, b))),
      h('div', { class: 'subtabs small', role: 'tablist' }, [['woche', 'Woche'], ['eigene', `Eigene${own.length ? ` (${own.length})` : ''}`], ['gemerkt', `Gemerkt${likes.length ? ` (${likes.length})` : ''}`], ['erlebt', `Erlebt${done.length ? ` (${done.length})` : ''}`]].map(([id, label]) =>
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(id === tab), text: label, onclick: () => { tab = id; draw(); } }))),
      tab === 'woche' ? h('div', { class: 'idea-list' }, list.map((it) => (it.c === 'event' ? eventCard(it) : ideaCard(it, log)))) : null,
      tab === 'eigene' ? h('div', { class: 'own-ideas' },
        h('button', { class: 'btn block', type: 'button', onclick: () => editOwn() }, icon('plus'), 'Eigene Idee aufschreiben'),
        own.length ? h('div', { class: 'idea-list' }, own.map((it) => ideaCard(it, log)))
          : h('div', { class: 'empty' }, h('div', { class: 'big', text: '✍️' }), h('strong', { text: 'Eure eigene Ideen-Sammlung' }), h('span', { text: 'Das Restaurant, von dem ihr gehört habt, der Film, den ihr sehen wollt, der Kochabend mit Ramen … Schreibt es auf – eigene Ideen tauchen dann auch in den 10 Wochen-Vorschlägen auf.' }))) : null,
      tab === 'gemerkt' ? (likes.length ? h('div', { class: 'idea-list' }, likes.map((l) => {
        const it = findIdea(l.idea_key);
        return it ? ideaCard({ ...it, min: it.ll ? driveMinutes(homeLL(), it.ll) : 0 }, log) : null;
      })) : h('div', { class: 'empty' }, h('div', { class: 'big', text: '💛' }), h('strong', { text: 'Noch nichts gemerkt' }), h('span', { text: 'Tippt bei einer Idee auf das Herz – hier sammelt sich eure Wunschliste.' }))) : null,
      tab === 'erlebt' ? (done.length ? h('div', { class: 'memories' }, done.map(memoryRow))
        : h('div', { class: 'empty' }, h('div', { class: 'big', text: '📸' }), h('strong', { text: 'Eure Date-Erinnerungen' }), h('span', { text: 'Habt ihr eine Idee umgesetzt? „Gemacht“ antippen, Sterne vergeben – so entsteht euer gemeinsames Album.' }))) : null,
      h('p', { class: 'hint source-note', text: 'Wetter: Open-Meteo. Öffnungszeiten und Preise bitte vorher kurz prüfen. Veranstaltungen kommen montags dazu, wenn der Preiswächter eingerichtet ist.' }));
  }

  function meta(it) {
    return [it.p, it.ll && it.min != null ? `${it.min < 15 ? 'unter 15' : it.min} Min. Fahrt` : null, ['gratis', '€', '€€', '€€€'][it.b ?? 1], it.h ? `${it.h} Std.` : null, it.i ? 'drinnen' : null].filter(Boolean).join(' · ');
  }

  function ideaCard(it, log) {
    const liked = log.some((l) => l.status === 'like' && l.idea_key === it.key);
    const maps = it.q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${it.q}${it.p && !it.q.includes(it.p.split(' ')[0]) ? ` ${it.p.split(' / ')[0]}` : ''}`)}` : null;
    const cat = CATS[it.c] || CATS.genuss;
    return h('article', { class: `idea-card cat-${it.c}`, dataset: { key: it.key } },
      h('div', { class: 'ic-emoji', text: it.e }),
      h('div', { class: 'ic-body' },
        h('div', { class: 'ic-cat' }, `${cat.label}`, it.own ? h('span', { class: 'ic-own', text: `Eigene Idee${it.by ? ` von ${authorName(it.by)}` : ''}` }) : null, it.own && !it.rot ? h('span', { class: 'ic-own muted', text: 'nicht in der Wochenauswahl' }) : null),
        h('h3', { class: 'ic-title', text: it.t }),
        meta(it) ? h('div', { class: 'ic-meta', text: meta(it) }) : null,
        it.x ? h('p', { class: 'ic-desc', text: it.x }) : null,
        h('div', { class: 'ic-actions' },
          h('button', { class: `icon-btn like-btn${liked ? ' on' : ''}`, type: 'button', 'aria-pressed': String(liked), 'aria-label': liked ? 'Nicht mehr merken' : 'Merken', onclick: () => toggleLike(it, liked) }, icon('heart')),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Nicht unser Ding', title: 'Nicht unser Ding', onclick: () => nope(it) }, icon('close')),
          maps ? h('a', { class: 'icon-btn', href: maps, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'In Google Maps öffnen' }, icon('pin')) : null,
          it.link ? h('a', { class: 'icon-btn', href: it.link, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Link öffnen' }, icon('external')) : null,
          it.own ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Idee bearbeiten', onclick: () => editOwn(w.dateIdeas.get(it.id)) }, icon('edit')) : null,
          h('span', { class: 'grow' }),
          h('button', { class: 'btn small secondary', type: 'button', onclick: () => openPropose(w.ctx, it.t) }, 'Vorschlagen'),
          h('button', { class: 'icon-btn done-btn', type: 'button', 'aria-label': 'Gemacht', title: 'Gemacht', onclick: () => markDone(it) }, icon('check')))));
  }

  function eventCard(e) {
    const link = /^https:\/\//.test(e.link || '') ? e.link : null;
    return h('article', { class: 'idea-card cat-event' },
      e.thumbnail ? h('img', { class: 'ic-thumb', src: e.thumbnail, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: (x) => x.target.remove() }) : h('div', { class: 'ic-emoji', text: '🎟️' }),
      h('div', { class: 'ic-body' },
        h('div', { class: 'ic-cat', text: 'Diese Woche' }),
        h('h3', { class: 'ic-title', text: e.title }),
        h('div', { class: 'ic-meta', text: [e.when_text, e.venue].filter(Boolean).join(' · ') }),
        e.address ? h('p', { class: 'ic-desc', text: e.address }) : null,
        h('div', { class: 'ic-actions' },
          h('span', { class: 'grow' }),
          link ? h('a', { class: 'btn small secondary', href: link, target: '_blank', rel: 'noopener noreferrer' }, icon('external'), 'Infos') : null,
          h('button', { class: 'btn small secondary', type: 'button', onclick: () => markDone({ key: `event:${e.title}`.slice(0, 120), t: e.title }) }, icon('check'), 'Gemacht'))));
  }

  function toggleLike(it, liked) {
    if (liked) w.dateLog.all().filter((l) => l.status === 'like' && l.idea_key === it.key).forEach((l) => w.dateLog.remove(l.id));
    else { w.dateLog.insert({ idea_key: it.key, title: it.t.slice(0, 160), status: 'like', rating: null, note: '', done_on: null }); toast('Gemerkt'); }
  }

  function nope(it) {
    const row = w.dateLog.insert({ idea_key: it.key, title: it.t.slice(0, 160), status: 'nope', rating: null, note: '', done_on: null });
    toast(`„${it.t}“ kommt nicht mehr`, { actionLabel: 'Rückgängig', onAction: () => w.dateLog.remove(row.id) });
  }

  function markDone(it) {
    let rating = 5;
    const stars = h('div', { class: 'stars', role: 'radiogroup', 'aria-label': 'Bewertung' });
    const drawStars = () => fill(stars, [1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', class: n <= rating ? 'on' : '', 'aria-label': `${n} Sterne`, onclick: () => { rating = n; drawStars(); } }, icon('star'))));
    drawStars();
    const dayIn = h('input', { class: 'input', type: 'date', value: todayISO(), max: todayISO() });
    const noteIn = h('textarea', { class: 'input', rows: '3', maxlength: '500', placeholder: 'Was war schön? Was nehmt ihr mit?' });
    const sheet = openSheet({
      title: it.t,
      body: [h('div', { class: 'field' }, h('span', { text: 'Wie war’s?' }), stars), h('label', { class: 'field' }, h('span', { text: 'Wann?' }), dayIn), h('label', { class: 'field' }, h('span', { text: 'Erinnerung' }), noteIn)],
      footer: [h('button', { class: 'btn block', type: 'button', text: 'Speichern', onclick: () => {
        w.dateLog.insert({ idea_key: it.key, title: it.t.slice(0, 160), status: 'done', rating, note: noteIn.value.trim().slice(0, 500), done_on: dayIn.value || todayISO() });
        w.dateLog.all().filter((l) => l.status === 'like' && l.idea_key === it.key).forEach((l) => w.dateLog.remove(l.id));
        sheet.close();
        toast('Schön! In „Erlebt“ gespeichert');
      } })],
    });
  }

  function memoryRow(l) {
    const it = findIdea(l.idea_key);
    return h('div', { class: 'memory' },
      h('div', { class: 'mem-emoji', text: it?.e || '🎟️' }),
      h('div', { class: 'grow' },
        h('div', { class: 'mem-title', text: l.title || it?.t || 'Date' }),
        h('div', { class: 'mem-meta' }, h('span', { class: 'mem-stars', text: '★'.repeat(l.rating || 0) + '☆'.repeat(5 - (l.rating || 0)) }), l.done_on ? ` · ${dateOf(l.done_on).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''),
        l.note ? h('p', { class: 'mem-note', text: l.note }) : null),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Erinnerung löschen', onclick: () => { w.dateLog.remove(l.id); toast('Gelöscht', { actionLabel: 'Rückgängig', onAction: () => { const { id: _i, ...rest } = l; w.dateLog.insert(rest); } }); } }, icon('trash')));
  }

  // ---------- Eigene Idee anlegen / bearbeiten ----------
  function editOwn(row = null) {
    let emoji = row?.emoji || '💡';
    let cat = row?.category || 'genuss';
    let budget = row?.budget ?? 1;
    let season = row?.season || 'all';
    const titleIn = h('input', { class: 'input', value: row?.title || '', maxlength: '120', placeholder: 'z. B. Ramen-Abend bei Ippudo' });
    const placeIn = h('input', { class: 'input', value: row?.place || '', maxlength: '80', placeholder: 'Ort (optional), z. B. München oder zu Hause' });
    const descIn = h('textarea', { class: 'input', rows: '3', maxlength: '500', placeholder: 'Was habt ihr vor? Tipps, Reservierung, wer hat die Idee …' });
    descIn.value = row?.description || '';
    const linkIn = h('input', { class: 'input', type: 'url', inputmode: 'url', value: row?.link || '', maxlength: '500', placeholder: 'https://… (optional)' });
    const hoursIn = h('input', { class: 'input', type: 'number', inputmode: 'decimal', min: '0.5', max: '72', step: '0.5', value: row?.hours != null ? String(row.hours) : '', placeholder: 'z. B. 2' });
    const indoorIn = h('input', { type: 'checkbox', class: 'switch', checked: Boolean(row?.indoor) });
    const rotIn = h('input', { type: 'checkbox', class: 'switch', checked: row ? row.in_rotation !== false : true });
    const emojiRow = h('div', { class: 'emoji-pick' });
    const catSeg = h('div', { class: 'segmented wrap' });
    const budSeg = h('div', { class: 'segmented' });
    const seaSeg = h('div', { class: 'segmented wrap' });
    const drawPick = () => {
      fill(emojiRow, [...new Set([emoji, ...OWN_EMOJIS])].map((e) => h('button', { type: 'button', 'aria-pressed': String(e === emoji), text: e, onclick: () => { emoji = e; drawPick(); } })));
      fill(catSeg, Object.entries(CATS).filter(([k]) => k !== 'event').map(([k, v]) => h('button', { type: 'button', 'aria-pressed': String(k === cat), text: `${v.label}`, onclick: () => { cat = k; drawPick(); } })));
      fill(budSeg, ['gratis', '€', '€€', '€€€'].map((l, i) => h('button', { type: 'button', 'aria-pressed': String(i === budget), text: l, onclick: () => { budget = i; drawPick(); } })));
      fill(seaSeg, Object.entries(SEASONS).map(([k, v]) => h('button', { type: 'button', 'aria-pressed': String(k === season), text: v.label, onclick: () => { season = k; drawPick(); } })));
    };
    drawPick();
    const sheet = openSheet({
      title: row ? 'Idee bearbeiten' : 'Eigene Date-Idee',
      body: [
        h('label', { class: 'field' }, h('span', { text: 'Was wollt ihr machen?' }), titleIn),
        h('div', { class: 'field' }, h('span', { text: 'Symbol' }), emojiRow),
        h('div', { class: 'field' }, h('span', { text: 'Art' }), catSeg),
        h('label', { class: 'field' }, h('span', { text: 'Wo?' }), placeIn),
        h('label', { class: 'field' }, h('span', { text: 'Beschreibung' }), descIn),
        h('label', { class: 'field' }, h('span', { text: 'Link' }), linkIn),
        h('div', { class: 'field' }, h('span', { text: 'Kosten' }), budSeg),
        h('label', { class: 'field' }, h('span', { text: 'Dauer in Stunden (optional)' }), hoursIn),
        h('div', { class: 'field' }, h('span', { text: 'Wann passt es?' }), seaSeg),
        h('div', { class: 'list' },
          h('label', { class: 'list-row' }, h('span', { class: 'menu-ic' }, icon('home')), h('span', { class: 'grow' }, h('div', { class: 'title', text: 'Drinnen' }), h('div', { class: 'sub', text: 'wird bei Regen bevorzugt' })), indoorIn),
          h('label', { class: 'list-row' }, h('span', { class: 'menu-ic' }, icon('shuffle')), h('span', { class: 'grow' }, h('div', { class: 'title', text: 'In die Wochenauswahl aufnehmen' }), h('div', { class: 'sub', text: 'taucht dann ab und zu bei den 10 Ideen auf' })), rotIn)),
      ],
      footer: [
        row ? h('button', { class: 'btn danger', type: 'button', onclick: async () => {
          if (!await confirmDialog(`„${row.title}“ löschen?`, { ok: 'Löschen', danger: true })) return;
          w.dateIdeas.remove(row.id); sheet.close();
          toast('Idee gelöscht', { actionLabel: 'Rückgängig', onAction: () => { const { id: _i, ...rest } = row; w.dateIdeas.insert(rest); } });
        } }, icon('trash'), 'Löschen') : h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
        h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
          const title = titleIn.value.trim().slice(0, 120);
          if (!title) { toast('Bitte kurz beschreiben, was ihr machen wollt.'); titleIn.focus(); return; }
          let link = linkIn.value.trim();
          if (link && !/^https:\/\//i.test(link)) link = /^[\w.-]+\.[a-z]{2,}/i.test(link) ? `https://${link.replace(/^http:\/\//i, '')}` : '';
          const hours = Number(String(hoursIn.value).replace(',', '.'));
          const data = { title, emoji, category: cat, place: placeIn.value.trim().slice(0, 80), description: descIn.value.trim().slice(0, 500), link: link ? link.slice(0, 500) : null, budget, hours: hours > 0 ? Math.min(72, Math.round(hours * 10) / 10) : null, indoor: indoorIn.checked, season, in_rotation: rotIn.checked };
          if (row) w.dateIdeas.patch(row.id, data); else { w.dateIdeas.insert({ ...data, created_by: w.ctx.user.id }); tab = 'eigene'; }
          sheet.close();
          toast(row ? 'Gespeichert' : 'Idee gespeichert');
        } }),
      ],
    });
    if (!row) titleIn.focus();
  }

  function openSettings() {
    const s = settings();
    let home = s.home;
    let maxMin = s.maxMin;
    const pushOn = w.mySettings()?.settings?.push?.dates === true;
    const homeSeg = h('div', { class: 'segmented compact wrap' });
    const minSeg = h('div', { class: 'segmented compact' });
    const pushSw = h('input', { type: 'checkbox', class: 'switch', checked: pushOn, 'aria-label': 'Montags benachrichtigen' });
    const drawSeg = () => {
      fill(homeSeg, Object.entries(HOMES).map(([k, v]) => h('button', { type: 'button', 'aria-pressed': String(k === home), text: v.label, onclick: () => { home = k; drawSeg(); } })));
      fill(minSeg, [45, 60, 90, 120].map((m) => h('button', { type: 'button', 'aria-pressed': String(m === maxMin), text: `${m} Min.`, onclick: () => { maxMin = m; drawSeg(); } })));
    };
    drawSeg();
    const sheet = openSheet({
      title: 'Date-Ideen einstellen',
      body: [
        h('div', { class: 'field' }, h('span', { text: 'Wo wohnt ihr?' }), homeSeg),
        h('div', { class: 'field' }, h('span', { text: 'Höchstens so weit fahren' }), minSeg),
        h('div', { class: 'list' }, h('label', { class: 'list-row' }, h('span', { class: 'menu-ic' }, icon('bell')), h('span', { class: 'grow' }, h('div', { class: 'title', text: 'Montags benachrichtigen' }), h('div', { class: 'sub', text: '„10 neue Date-Ideen“ – nur für dich' })), pushSw)),
      ],
      footer: [h('button', { class: 'btn block', type: 'button', text: 'Speichern', onclick: async () => {
        sheet.close();
        const cur = w.mySettings()?.settings?.push || {};
        if (pushSw.checked !== pushOn) w.saveSettings({ push: { ...cur, dates: pushSw.checked } });
        if (home !== s.home || maxMin !== s.maxMin) {
          const hh = w.ctx.household;
          const settingsObj = { ...(hh.settings || {}), dates: { home, maxMin } };
          try { await w.ctx.backend.update('households', { id: hh.id }, { settings: settingsObj }); hh.settings = settingsObj; } catch (e) { toast(e.message); }
          refreshWeather();
        }
      } })],
    });
  }

  return { el, draw, refreshWeather };
}
