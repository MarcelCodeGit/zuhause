// „Blind Date“: eine Person plant, die andere sieht bis zum Auflösen nur Tag, Uhrzeit, Tipp und freigegebene Hinweise.
// Geheim heißt hier wirklich geheim: Plan (blind_secrets) und Hinweise (blind_hints) liegen in eigenen Tabellen,
// die der Server der anderen Person erst nach dem Auflösen bzw. am Hinweis-Tag ausliefert (siehe schema.sql, Abschnitt 15).
import { h, icon, toast, openSheet, confirmDialog, todayISO, fill } from '../../ui.js';
import { addDaysISO, dateOf, uuid } from '../wir/common.js';

const colls = (ctx) => ({ dates: ctx.collection('blind_dates'), secrets: ctx.collection('blind_secrets'), hints: ctx.collection('blind_hints'), notes: ctx.collection('blind_notes') });
export const BLIND_TABLES = ['blind_dates', 'blind_secrets', 'blind_hints', 'blind_notes'];
export const startOf = (b) => { const [y, m, d] = b.day.split('-').map(Number); const [hh, mm] = (b.time || '18:00').split(':').map(Number); return new Date(y, m - 1, d, hh, mm); };
export const isRevealed = (b, now = Date.now()) => Boolean(b.revealed || (b.reveal_at && Date.parse(b.reveal_at) <= now));
export const activeBlind = (list, today = todayISO()) => list.filter((b) => b.day >= addDaysISO(today, -7)).sort((a, b) => a.day.localeCompare(b.day));

export function countdown(b, now = Date.now()) {
  const min = Math.round((startOf(b).getTime() - now) / 60000);
  if (min <= 0) return min > -240 ? 'Es geht los' : 'Vorbei';
  const d = Math.floor(min / 1440); const hr = Math.floor((min % 1440) / 60); const m = min % 60;
  const p = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  if (d) return `Noch ${p(d, 'Tag', 'Tage')}${hr ? ` und ${p(hr, 'Stunde', 'Stunden')}` : ''}`;
  if (hr) return `Noch ${p(hr, 'Stunde', 'Stunden')}${m ? ` und ${m} Min.` : ''}`;
  return `Noch ${p(m, 'Minute', 'Minuten')}`;
}
export const whenOf = (b) => `${dateOf(b.day).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}${b.time ? ` um ${b.time.replace(':00', '')} Uhr` : ''}`;
const nameOf = (ctx, uid) => (ctx.members || []).find((m) => m.user_id === uid)?.display_name || 'deinem Schatz';

// Freigegebenes vom Server nachladen (diese Tabellen kommen absichtlich nicht live)
let last = 0;
export function refreshBlind(ctx, force = false) {
  if (!force && Date.now() - last < 20000) return;
  last = Date.now();
  const c = colls(ctx);
  c.secrets.refresh(); c.hints.refresh();
}

// Karte für „Heute“ und „Dates“
export function blindCard(ctx, b) {
  const c = colls(ctx);
  const mine = b.created_by === ctx.user.id;
  const secret = c.secrets.get(b.id);
  const open = isRevealed(b);
  if (open && !secret && !mine) refreshBlind(ctx);
  const hints = c.hints.all().filter((x) => x.blind_id === b.id && x.show_on <= todayISO()).sort((x, y) => y.show_on.localeCompare(x.show_on));
  const sub = open && secret ? [secret.title, secret.place].filter(Boolean).join(', ') : mine ? `${secret?.title || 'Dein Plan'}, geheim` : hints[0] ? `Hinweis: ${hints[0].text}` : b.tip || `${nameOf(ctx, b.created_by)} hat etwas vor.`;
  return h('button', { class: `blind-card${open ? ' open' : ''}`, type: 'button', onclick: () => openBlind(ctx, b.id) },
    h('span', { class: 'blind-top' }, h('span', { text: mine ? 'Dein Blind Date' : 'Blind Date' }), h('span', { text: countdown(b) })),
    h('strong', { text: open && secret ? secret.title : `${dateOf(b.day).toLocaleDateString('de-DE', { weekday: 'long' })}${b.time ? `, ${b.time.replace(':00', '')} Uhr` : ''}` }),
    h('span', { class: 'blind-sub', text: open && secret ? `${whenOf(b)}${secret.place ? `, ${secret.place}` : ''}` : sub }));
}

export function openBlind(ctx, id) {
  const c = colls(ctx);
  const body = h('div', { class: 'blind-view' });
  const foot = h('div', { class: 'blind-foot' });
  let was = null;
  const draw = () => {
    const b = c.dates.get(id);
    if (!b) { sheet.close(); return; }
    const mine = b.created_by === ctx.user.id;
    const open = isRevealed(b);
    const secret = c.secrets.get(id);
    if (open && !secret && !mine) refreshBlind(ctx);
    const today = todayISO();
    const hints = c.hints.all().filter((x) => x.blind_id === id && (mine || x.show_on <= today)).sort((x, y) => x.show_on.localeCompare(y.show_on));
    const locked = Math.max(0, (b.hints_total || 0) - hints.length);
    const show = secret && (mine || open);
    const pop = !mine && show && was === false;
    was = Boolean(show);
    fill(body,
      h('div', { class: 'blind-count', role: 'timer', text: countdown(b) }),
      h('p', { class: 'blind-when', text: whenOf(b) }),
      mine && !open ? h('p', { class: 'blind-note' }, icon('key'), b.reveal_at ? `Geheim bis ${new Date(b.reveal_at).toLocaleString('de-DE', { weekday: 'long', hour: '2-digit', minute: '2-digit' })} Uhr` : 'Geheim, bis du auflöst') : null,
      show ? h('div', { class: `blind-plan${pop ? ' pop' : ''}` }, h('h3', { text: secret.title }),
        secret.place ? h('a', { href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(secret.place)}`, target: '_blank', rel: 'noopener noreferrer' }, icon('pin'), secret.place) : null,
        mine && c.notes.get(id)?.notes ? h('p', { class: 'hint', text: `Nur für dich: ${c.notes.get(id).notes}` }) : null) : null,
      !show && !mine ? h('div', { class: 'blind-secret', 'aria-label': 'Noch geheim' }, h('i'), h('i'), h('i')) : null,
      !show && !mine ? h('p', { class: 'hint', text: open ? 'Wird aufgelöst … dafür brauchst du kurz Internet.' : `${nameOf(ctx, b.created_by)} hat etwas geplant. Mehr wird nicht verraten.` }) : null,
      b.tip ? h('div', { class: 'blind-row' }, h('span', { class: 'hint', text: 'Gut zu wissen' }), h('strong', { text: b.tip })) : null,
      hints.map((x, i) => h('div', { class: 'blind-row' }, h('span', { class: 'hint', text: `Hinweis ${i + 1}${mine ? `, ab ${dateOf(x.show_on).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })}` : ''}` }), h('strong', { text: x.text }))),
      !mine && !open && locked ? h('p', { class: 'hint', text: locked === 1 ? 'Ein Hinweis kommt noch.' : `${locked} Hinweise kommen noch.` }) : null);
    const over = startOf(b).getTime() < Date.now() - 2 * 3600e3;
    fill(foot,
      mine && !open ? h('button', { class: 'btn secondary', type: 'button', onclick: () => { sheet.close(); openBlindEditor(ctx, b); } }, 'Ändern') : null,
      mine && !open ? h('button', { class: 'btn', type: 'button', onclick: async () => {
        if (await confirmDialog('Der ganze Plan wird sofort sichtbar.', { title: 'Jetzt auflösen?', ok: 'Auflösen' })) { c.dates.patch(id, { revealed: true }); toast('Aufgelöst'); }
      } }, 'Jetzt auflösen') : null,
      open && over && show ? h('button', { class: 'btn', type: 'button', onclick: () => { sheet.close(); remember(ctx, b, secret); } }, icon('star'), 'Zu den Erinnerungen') : null,
      open && !over ? h('button', { class: 'btn', type: 'button', text: 'Ich freu mich', onclick: () => sheet.close() }) : null,
      !mine && !open ? h('button', { class: 'btn', type: 'button', text: 'Ich bin gespannt', onclick: () => sheet.close() }) : null);
  };
  const sheet = openSheet({ title: 'Blind Date', body, footer: [foot], onClose: () => { clearInterval(t); offs.forEach((f) => f()); } });
  const offs = [c.dates, c.secrets, c.hints].map((x) => x.subscribe(draw));
  const t = setInterval(draw, 15000);
  draw();
  if (c.dates.get(id)?.created_by !== ctx.user.id) refreshBlind(ctx, true);
}

function remember(ctx, b, secret) {
  let rating = 5;
  const stars = h('div', { class: 'stars', role: 'radiogroup', 'aria-label': 'Bewertung' });
  const draw = () => fill(stars, [1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', class: n <= rating ? 'on' : '', 'aria-label': `${n} Sterne`, onclick: () => { rating = n; draw(); } }, icon('star'))));
  draw();
  const note = h('textarea', { class: 'input', rows: '3', maxlength: '500', placeholder: 'Was war schön?' });
  const sheet = openSheet({ title: secret.title, body: [h('div', { class: 'field' }, h('span', { text: 'Wie war’s?' }), stars), h('label', { class: 'field' }, h('span', { text: 'Erinnerung' }), note)],
    footer: [h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
      ctx.collection('date_log').insert({ idea_key: `blind:${b.id}`, title: secret.title.slice(0, 160), status: 'done', rating, note: note.value.trim(), done_on: b.day });
      sheet.close(); toast('Steht bei euren Erinnerungen unter „Erlebt“');
    } })] });
}

export function openBlindEditor(ctx, b = null) {
  const c = colls(ctx);
  const s = b ? c.secrets.get(b.id) : null;
  const txt = (v, ph, max) => h('input', { class: 'input', value: v || '', placeholder: ph, maxlength: String(max) });
  const other = (ctx.members || []).find((m) => m.user_id !== ctx.user.id)?.display_name || 'Die andere Person';
  const title = txt(s?.title, 'z. B. Ramen und Kino', 120);
  const place = txt(s?.place, 'z. B. Xinedome Ulm', 160);
  const notes = h('textarea', { class: 'input', rows: '2', maxlength: '500', placeholder: 'Reservierung, Tickets, Geschenk …' }); const n0 = b ? c.notes.get(b.id) : null; notes.value = n0?.notes || '';
  const tip = txt(b?.tip, 'z. B. Zieh dich warm an', 120);
  const fri = addDaysISO(todayISO(), ((5 - dateOf(todayISO()).getDay() + 7) % 7) || 7);
  const day = h('input', { class: 'input', type: 'date', value: b?.day || fri, min: todayISO(), onchange: () => draw() });
  const time = h('input', { class: 'input', type: 'time', value: b?.time || '19:00' });
  let reveal = b ? (b.reveal_at ? (Date.parse(b.reveal_at) < startOf(b).getTime() ? 'hour' : 'start') : 'hand') : 'start';
  const old = b ? c.hints.all().filter((x) => x.blind_id === b.id) : [];
  let hints = old.length ? old.sort((x, y) => x.show_on.localeCompare(y.show_on)).map((x) => ({ text: x.text, on: x.show_on })) : [];
  const seg = h('div', { class: 'segmented' });
  const list = h('div', {});
  function draw() {
    fill(seg, [['start', 'Zur Startzeit'], ['hour', 'Eine Stunde vorher'], ['hand', 'Ich löse selbst auf']].map(([id, l]) => h('button', { type: 'button', 'aria-pressed': String(reveal === id), text: l, onclick: () => { reveal = id; draw(); } })));
    fill(list, hints.map((x, i) => h('div', { class: 'blind-hint-edit' },
      h('input', { class: 'input', value: x.text, maxlength: '160', placeholder: `Hinweis ${i + 1}`, 'aria-label': `Hinweis ${i + 1}`, oninput: (e) => { x.text = e.target.value; } }),
      h('input', { class: 'input', type: 'date', value: x.on, min: todayISO(), max: day.value, 'aria-label': `Hinweis ${i + 1} sichtbar ab`, onchange: (e) => { x.on = e.target.value || x.on; } }),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Hinweis ${i + 1} entfernen`, onclick: () => { hints.splice(i, 1); draw(); } }, icon('close')))),
    hints.length < 5 ? h('button', { class: 'btn secondary small', type: 'button', onclick: () => {
      const left = Math.max(0, Math.round((dateOf(day.value || fri) - dateOf(todayISO())) / 864e5));
      hints.push({ text: '', on: addDaysISO(todayISO(), Math.min(left, hints.length + 1)) }); draw();
    } }, icon('plus'), 'Hinweis') : null);
  }
  draw();
  const field = (l, el, hint) => h('label', { class: 'field' }, h('span', { text: l }), el, hint ? h('span', { class: 'hint', text: hint }) : null);
  const sheet = openSheet({
    title: b ? 'Blind Date ändern' : 'Blind Date planen', wide: true,
    body: [
      h('div', { class: 'section-title', style: { marginTop: 0 }, text: 'Nur für dich' }),
      field('Was habt ihr vor?', title), field('Wo?', place), field('Notizen', notes, 'Bleiben immer bei dir, auch nach dem Auflösen.'),
      h('div', { class: 'section-title', text: `Das sieht ${other}` }),
      h('div', { class: 'row' }, field('Tag', day), field('Uhrzeit', time)),
      field('Gut zu wissen', tip, 'Zum Beispiel Kleidung, Hunger mitbringen, Ausweis einstecken.'),
      h('div', { class: 'field' }, h('span', { text: 'Hinweise nach und nach' }), list),
      h('div', { class: 'field' }, h('span', { text: 'Auflösen' }), seg)],
    footer: [
      b ? h('button', { class: 'btn danger', type: 'button', onclick: async () => {
        if (!(await confirmDialog('Es verschwindet bei euch beiden, auch aus dem Kalender.', { title: 'Blind Date absagen?', ok: 'Absagen', danger: true }))) return;
        old.forEach((x) => c.hints.remove(x.id)); c.secrets.remove(b.id); if (n0) c.notes.remove(b.id); c.dates.remove(b.id);
        if (b.event_id) ctx.collection('calendar_events').remove(b.event_id);
        sheet.close(); toast('Abgesagt');
      } }, 'Absagen') : null,
      h('button', { class: 'btn', type: 'button', onclick: save }, icon('check'), b ? 'Speichern' : 'Geheim planen')],
  });
  function save() {
    if (!title.value.trim()) { toast('Bitte eintragen, was ihr vorhabt.'); title.focus(); return; }
    if (!day.value || !time.value) { toast('Bitte Tag und Uhrzeit wählen.'); return; }
    const start = startOf({ day: day.value, time: time.value });
    if (start.getTime() < Date.now()) { toast('Der Termin liegt in der Vergangenheit.'); return; }
    const good = hints.map((x) => ({ text: x.text.trim(), on: x.on > day.value ? day.value : x.on })).filter((x) => x.text);
    const id = b?.id || uuid();
    const at = reveal === 'hand' ? null : new Date(start.getTime() - (reveal === 'hour' ? 3600e3 : 0)).toISOString();
    const cal = ctx.collection('calendar_events');
    let event_id = b?.event_id;
    if (event_id && cal.get(event_id)) cal.patch(event_id, { day: day.value, time: time.value });
    else event_id = cal.insert({ kind: 'termin', waste: null, title: 'Blind Date', day: day.value, time: time.value, note: '', series_id: null }).id;
    const pub = { day: day.value, time: time.value, tip: tip.value.trim(), reveal_at: at, hints_total: good.length, event_id };
    const priv = { title: title.value.trim(), place: place.value.trim() };
    const memo = notes.value.trim();
    if (n0) c.notes.patch(id, { notes: memo }); else if (memo) c.notes.insert({ id, created_by: ctx.user.id, notes: memo });
    // Erst das Geheime, dann das Sichtbare
    if (s) c.secrets.patch(id, priv); else c.secrets.insert({ id, created_by: ctx.user.id, ...priv });
    old.forEach((x) => c.hints.remove(x.id));
    good.forEach((x) => c.hints.insert({ blind_id: id, created_by: ctx.user.id, text: x.text, show_on: x.on }));
    if (b) c.dates.patch(id, pub); else c.dates.insert({ id, created_by: ctx.user.id, revealed: false, ...pub });
    sheet.close();
    toast(b ? 'Geändert' : `Geplant. ${other} sieht nur Tag, Uhrzeit und deinen Tipp.`);
  }
}
