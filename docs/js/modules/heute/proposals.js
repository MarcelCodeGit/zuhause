// „Hast du Lust?“ – Vorschläge, bei denen beide zusagen. Sagen alle Ja, steht es im Kalender.
import { h, icon, toast, openSheet, todayISO } from '../../ui.js';

export const answerOf = (p, uid) => p.votes?.[uid] || null;
export const isOpen = (p, today = todayISO()) => p.status === 'open' && p.day >= today;
export function outcome(p, memberIds) {
  const v = memberIds.map((id) => answerOf(p, id));
  if (v.includes('no')) return 'no';
  return v.every((x) => x === 'yes') ? 'yes' : 'open';
}
export const whenText = (p) => {
  const [y, m, d] = p.day.split('-').map(Number);
  const s = new Date(y, m - 1, d, 12).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'numeric' });
  return p.time ? `${s} um ${p.time.replace(':00', '')} Uhr` : s;
};

export function vote(ctx, p, answer) {
  const coll = ctx.collection('proposals');
  const fresh = coll.get(p.id) || p;
  const votes = { ...(fresh.votes || {}), [ctx.user.id]: answer };
  const ids = (ctx.members || []).map((m) => m.user_id);
  const res = outcome({ votes }, ids.length ? ids : [ctx.user.id]);
  if (res === 'yes') {
    ctx.collection('calendar_events').insert({ kind: 'termin', waste: null, title: fresh.title, day: fresh.day, time: fresh.time || null, note: '', series_id: null });
    coll.patch(p.id, { votes, status: 'yes' });
    toast(`Steht im Kalender: ${fresh.title}`);
  } else {
    coll.patch(p.id, { votes, status: res });
    toast(answer === 'no' ? 'Okay, dann nicht.' : 'Zugesagt');
  }
}

export function propose(ctx, { title, day, time = null }) {
  const me = ctx.user.id;
  const alone = (ctx.members || []).length < 2;
  if (alone) {
    ctx.collection('calendar_events').insert({ kind: 'termin', waste: null, title, day, time, note: '', series_id: null });
    toast('Steht im Kalender');
    return;
  }
  ctx.collection('proposals').insert({ title: title.slice(0, 120), day, time, votes: { [me]: 'yes' }, status: 'open', created_by: me });
  toast('Vorgeschlagen. Sobald beide zugesagt haben, steht es im Kalender.');
}

export function openPropose(ctx, title = '') {
  const t = h('input', { class: 'input', value: title.slice(0, 120), maxlength: '120', placeholder: 'z. B. Eislaufen' });
  const next = (() => { const d = new Date(); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
  const d = h('input', { class: 'input', type: 'date', value: next, min: todayISO() });
  const z = h('input', { class: 'input', type: 'time', value: '19:00' });
  const sheet = openSheet({
    title: 'Hast du Lust?',
    body: [h('label', { class: 'field' }, h('span', { text: 'Was' }), t), h('div', { class: 'row' }, h('label', { class: 'field' }, h('span', { text: 'Tag' }), d), h('label', { class: 'field' }, h('span', { text: 'Uhrzeit' }), z)),
      h('p', { class: 'hint', text: 'Erscheint auf der Startseite der anderen Person. Sagen beide zu, steht es im Kalender.' })],
    footer: [h('button', { class: 'btn', type: 'button', onclick: () => {
      if (!t.value.trim()) { t.focus(); return; }
      if (!d.value || d.value < todayISO()) { toast('Bitte einen Tag ab heute wählen.'); return; }
      sheet.close();
      propose(ctx, { title: t.value.trim(), day: d.value, time: z.value || null });
    } }, icon('heart'), 'Vorschlagen')],
  });
}
