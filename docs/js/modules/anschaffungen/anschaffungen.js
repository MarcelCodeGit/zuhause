// „Anschaffungen“: Dinge für die Wohnung, die man nicht im Supermarkt kauft – Must-have und Wishlist.
// Eigener Bereich ohne Tab; Umschalter „Alltag | Anschaffungen“ oben im Einkauf.
import { homeArt, homeEmoji, svg } from '../../art.js';
import { h, icon, toast, openSheet, confirmDialog, todayISO, fill } from '../../ui.js';

// Bild nach Name (Sofa, Lampe …), sonst das Symbol des Raums
function roomPic(title, r) {
  const key = homeArt(title);
  const el = h('span', { class: `wi-room${key ? ' art' : ''}`, title: r.label });
  if (key) el.innerHTML = svg(key); else el.textContent = homeEmoji(title) || r.emoji;
  return el;
}
export const ROOMS = {
  kueche: { label: 'Küche', emoji: '🍳' },
  wohnen: { label: 'Wohnzimmer', emoji: '🛋️' },
  schlafen: { label: 'Schlafzimmer', emoji: '🛏️' },
  bad: { label: 'Bad', emoji: '🛁' },
  arbeit: { label: 'Arbeitszimmer', emoji: '💻' },
  flur: { label: 'Flur', emoji: '🚪' },
  balkon: { label: 'Balkon & Garten', emoji: '🌿' },
  keller: { label: 'Keller & Abstellraum', emoji: '📦' },
  sonstiges: { label: 'Sonstiges', emoji: '✨' },
};
const KINDS = { must: { label: 'Must-have', emoji: '❗', hint: 'Fehlt wirklich – bald besorgen' }, wish: { label: 'Wishlist', emoji: '💫', hint: 'Wäre schön – irgendwann' } };
const euro = (n, d = 0) => `${Number(n || 0).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d })} €`;
const num = (v) => { const x = Number(String(v ?? '').replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(x) ? x : null; };

// Summen je Liste (offene Einträge) und gekauft im Jahr – rein, für Tests
export function totals(items, year) {
  const open = (k) => items.filter((i) => i.status !== 'bought' && i.kind === k);
  const sum = (arr, f) => Math.round(arr.reduce((s, i) => s + (Number(i[f]) || 0), 0) * 100) / 100;
  const bought = items.filter((i) => i.status === 'bought' && String(i.bought_at || '').startsWith(String(year)));
  return {
    must: { n: open('must').length, sum: sum(open('must'), 'price'), unpriced: open('must').filter((i) => i.price == null).length },
    wish: { n: open('wish').length, sum: sum(open('wish'), 'price'), unpriced: open('wish').filter((i) => i.price == null).length },
    bought: { n: bought.length, sum: Math.round(bought.reduce((s, i) => s + (Number(i.bought_price ?? i.price) || 0), 0) * 100) / 100 },
  };
}

export function switcher(ctx, active) {
  return h('div', { class: 'segmented shop-switch', role: 'tablist', 'aria-label': 'Einkauf' },
    h('button', { type: 'button', role: 'tab', 'aria-pressed': String(active === 'alltag'), onclick: () => active !== 'alltag' && ctx.navigate('#/einkauf') }, 'Alltag'),
    h('button', { type: 'button', role: 'tab', 'aria-pressed': String(active === 'anschaffungen'), onclick: () => active !== 'anschaffungen' && ctx.navigate('#/anschaffungen') }, 'Anschaffungen'));
}

export default {
  async mount(root, ctx) {
    const items = ctx.collection('wishlist_items');
    let tab = 'must';
    let room = 'alle';
    let visible = true;
    const memberName = (id) => (!id ? '' : id === ctx.user.id ? 'du' : (ctx.members || []).find((m) => m.user_id === id)?.display_name || 'Partner/in');

    const addIn = h('input', { type: 'text', placeholder: 'Was fehlt? z. B. Mixstab', maxlength: '120', enterkeyhint: 'done', 'aria-label': 'Anschaffung hinzufügen' });
    const addForm = h('form', { class: 'search wish-add', onsubmit: (e) => {
      e.preventDefault();
      const title = addIn.value.trim();
      if (!title) return;
      const kind = tab === 'bought' ? 'must' : tab;
      items.insert({ title: title.slice(0, 120), kind, room: room === 'alle' ? guessRoom(title) : room, status: 'open', wanted_by: ctx.user.id, created_by: ctx.user.id, note: '', position: 0 });
      addIn.value = '';
      toast(`${title} → ${KINDS[kind].label}`);
    } }, icon('plus'), addIn);
    const body = h('div', { class: 'wish' });
    root.append(
      h('header', { class: 'mod-head' }, h('h1', { class: 'grow', text: 'Anschaffungen' }), h('button', { class: 'btn small', type: 'button', onclick: () => edit({ kind: tab === 'bought' ? 'must' : tab, room: room === 'alle' ? 'sonstiges' : room }) }, icon('plus'), 'Neu')),
      switcher(ctx, 'anschaffungen'), addForm, body);

    function draw() {
      if (!visible) return;
      const all = items.all();
      const t = totals(all, todayISO().slice(0, 4));
      const inTab = all.filter((i) => (tab === 'bought' ? i.status === 'bought' : i.status !== 'bought' && i.kind === tab));
      const roomsUsed = [...new Set(inTab.map((i) => i.room))].filter((r) => ROOMS[r]);
      if (room !== 'alle' && !roomsUsed.includes(room)) room = 'alle';
      const list = inTab.filter((i) => room === 'alle' || i.room === room)
        .sort((a, b) => tab === 'bought' ? String(b.bought_at || '').localeCompare(String(a.bought_at || '')) : (Object.keys(ROOMS).indexOf(a.room) - Object.keys(ROOMS).indexOf(b.room)) || String(a.created_at).localeCompare(String(b.created_at)));
      addForm.hidden = tab === 'bought';
      const sumLine = (k) => `${t[k].n} ${t[k].n === 1 ? 'Sache' : 'Sachen'}${t[k].sum ? ` · ca. ${euro(t[k].sum)}` : ''}${t[k].unpriced && t[k].sum ? ` + ${t[k].unpriced} ohne Preis` : ''}`;
      fill(body,
        h('div', { class: 'wish-sum' },
          sumCard('must', 'Must-have', sumLine('must')),
          sumCard('wish', 'Wishlist', sumLine('wish')),
          sumCard('bought', 'Gekauft ✓', t.bought.n ? `${t.bought.n} dieses Jahr · ${euro(t.bought.sum)}` : 'Archiv')),
        roomsUsed.length > 1 ? h('div', { class: 'chip-row wish-rooms' },
          [['alle', 'Alle'], ...roomsUsed.map((r) => [r, `${ROOMS[r].label}`])].map(([id, l]) => h('button', { class: 'chip-btn', type: 'button', 'aria-pressed': String(room === id), text: l, onclick: () => { room = id; draw(); } }))) : null,
        list.length ? h('div', { class: 'wish-list' }, list.map((i) => (tab === 'bought' ? boughtRow(i) : itemRow(i))))
          : h('div', { class: 'empty' }, h('div', { class: 'big', text: tab === 'bought' ? '🧾' : tab === 'must' ? '🛋️' : '💫' }),
            h('strong', { text: tab === 'bought' ? 'Noch nichts gekauft' : tab === 'must' ? 'Nichts, was dringend fehlt' : 'Die Wunschliste ist leer' }),
            h('span', { text: tab === 'bought' ? 'Was ihr abhakt, landet hier – mit Datum und Preis.' : tab === 'must' ? 'Mixstab kaputt? Duschvorhang fehlt? Oben eintippen – getrennt vom Supermarkt-Einkauf.' : 'Neuer Esstisch, Siebträger, Pflanzenregal … sammelt hier, was schön wäre.' })));
    }

    function sumCard(id, label, sub) {
      return h('button', { class: `wish-card${tab === id ? ' on' : ''} k-${id}`, type: 'button', 'aria-pressed': String(tab === id), onclick: () => { tab = id; draw(); } },
        h('span', { class: 'wc-l', text: label }), h('span', { class: 'wc-s', text: sub }));
    }

    function itemRow(i) {
      const r = ROOMS[i.room] || ROOMS.sonstiges;
      const other = i.kind === 'must' ? 'wish' : 'must';
      return h('article', { class: 'wish-item' },
        h('button', { class: 'wi-main', type: 'button', onclick: () => edit(i) },
          roomPic(i.title, r),
          h('span', { class: 'grow' },
            h('div', { class: 'wi-title', text: i.title }),
            h('div', { class: 'wi-sub', text: [r.label, i.wanted_by ? `Wunsch von ${memberName(i.wanted_by)}` : '', i.note].filter(Boolean).join(' · ') })),
          i.price != null ? h('span', { class: 'wi-price', text: euro(i.price, i.price % 1 ? 2 : 0) }) : null),
        h('div', { class: 'wi-actions' },
          i.link ? h('a', { class: 'icon-btn', href: i.link, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Produkt-Link öffnen' }, icon('external')) : null,
          h('button', { class: 'chip-btn', type: 'button', onclick: () => { items.patch(i.id, { kind: other }); toast(`${i.title} → ${KINDS[other].label}`); } }, other === 'must' ? 'Wird Must-have' : 'Auf Wishlist'),
          h('button', { class: 'btn small', type: 'button', onclick: () => buy(i) }, icon('check'), 'Gekauft')));
    }

    function boughtRow(i) {
      const r = ROOMS[i.room] || ROOMS.sonstiges;
      const price = i.bought_price ?? i.price;
      return h('button', { class: 'list-row wish-bought', type: 'button', onclick: () => edit(i) },
        roomPic(i.title, r),
        h('span', { class: 'grow' }, h('div', { class: 'title', text: i.title }), h('div', { class: 'sub', text: [i.bought_at ? new Date(`${i.bought_at}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' }) : '', r.label].filter(Boolean).join(' · ') })),
        price != null ? h('span', { class: 'wi-price', text: euro(price, price % 1 ? 2 : 0) }) : null);
    }

    function buy(i) {
      const priceIn = h('input', { class: 'input', type: 'text', inputmode: 'decimal', value: i.price != null ? String(i.price).replace('.', ',') : '', placeholder: 'z. B. 39,99' });
      const dayIn = h('input', { class: 'input', type: 'date', value: todayISO(), max: todayISO() });
      const sheet = openSheet({
        title: `${i.title} gekauft`,
        body: [h('div', { class: 'row' }, h('label', { class: 'field' }, h('span', { text: 'Bezahlt (€)' }), priceIn), h('label', { class: 'field' }, h('span', { text: 'Am' }), dayIn)),
          h('p', { class: 'hint', text: 'Landet im Archiv „Gekauft“ – praktisch für Garantie und Hausratversicherung.' })],
        footer: [h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
          h('button', { class: 'btn', type: 'button', onclick: () => {
            const p = num(priceIn.value);
            items.patch(i.id, { status: 'bought', bought_at: dayIn.value || todayISO(), bought_price: p != null && p >= 0 ? Math.round(p * 100) / 100 : null });
            sheet.close();
            toast(`${i.title} abgehakt`, { actionLabel: 'Rückgängig', onAction: () => items.patch(i.id, { status: 'open', bought_at: null, bought_price: null }) });
          } }, icon('check'), 'Abhaken')],
      });
    }

    function edit(base) {
      const it = base?.id ? base : null;
      let kind = base.kind || 'must';
      let rm = base.room || 'sonstiges';
      let wanted = it ? it.wanted_by || null : ctx.user.id;
      const titleIn = h('input', { class: 'input', value: it?.title || '', maxlength: '120', placeholder: 'z. B. Esstisch Eiche 160 cm' });
      const priceIn = h('input', { class: 'input', type: 'text', inputmode: 'decimal', value: it?.price != null ? String(it.price).replace('.', ',') : '', placeholder: 'ca. € (optional)' });
      const linkIn = h('input', { class: 'input', type: 'url', inputmode: 'url', value: it?.link || '', maxlength: '500', placeholder: 'https://… (optional)' });
      const noteIn = h('textarea', { class: 'input', rows: '2', maxlength: '500', placeholder: 'Maße, Farbe, Modell, wo gesehen …' });
      noteIn.value = it?.note || '';
      const kindSeg = h('div', { class: 'segmented' });
      const roomRow = h('div', { class: 'chip-row wrap' });
      const whoSeg = h('div', { class: 'segmented wrap' });
      const draw2 = () => {
        fill(kindSeg, Object.entries(KINDS).map(([k, v]) => h('button', { type: 'button', 'aria-pressed': String(k === kind), text: `${v.label}`, onclick: () => { kind = k; draw2(); } })));
        fill(roomRow, Object.entries(ROOMS).map(([k, v]) => h('button', { class: 'chip-btn', type: 'button', 'aria-pressed': String(k === rm), text: `${v.label}`, onclick: () => { rm = k; draw2(); } })));
        fill(whoSeg, [[null, 'Beide'], ...(ctx.members || []).map((m) => [m.user_id, m.user_id === ctx.user.id ? 'Ich' : m.display_name || 'Partner/in'])].map(([id, l]) => h('button', { type: 'button', 'aria-pressed': String(id === wanted), text: l, onclick: () => { wanted = id; draw2(); } })));
      };
      draw2();
      const bought = it?.status === 'bought';
      const sheet = openSheet({
        title: it ? (bought ? 'Gekauft' : 'Anschaffung bearbeiten') : 'Neue Anschaffung',
        body: [
          h('label', { class: 'field' }, h('span', { text: 'Was?' }), titleIn),
          bought ? null : h('div', { class: 'field' }, h('span', { text: 'Liste' }), kindSeg),
          h('div', { class: 'field' }, h('span', { text: 'Raum' }), roomRow),
          h('label', { class: 'field' }, h('span', { text: bought ? 'Preis vorher geschätzt (€)' : 'Preis (€)' }), priceIn),
          h('label', { class: 'field' }, h('span', { text: 'Link' }), linkIn),
          h('label', { class: 'field' }, h('span', { text: 'Notiz' }), noteIn),
          h('div', { class: 'field' }, h('span', { text: 'Wer wünscht es sich?' }), whoSeg),
          bought ? h('button', { class: 'btn secondary block', type: 'button', onclick: () => { items.patch(it.id, { status: 'open', bought_at: null, bought_price: null }); sheet.close(); toast('Zurück auf die Liste'); } }, icon('refresh'), 'Doch nicht gekauft – zurück auf die Liste') : null,
        ],
        footer: [
          it ? h('button', { class: 'btn danger', type: 'button', onclick: async () => {
            if (!await confirmDialog(`„${it.title}“ löschen?`, { ok: 'Löschen', danger: true })) return;
            items.remove(it.id); sheet.close();
            toast('Gelöscht', { actionLabel: 'Rückgängig', onAction: () => { const { id: _x, ...rest } = it; items.insert(rest); } });
          } }, icon('trash'), 'Löschen') : h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
          h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
            const title = titleIn.value.trim().slice(0, 120);
            if (!title) { toast('Was soll angeschafft werden?'); titleIn.focus(); return; }
            let link = linkIn.value.trim();
            if (link && !/^https:\/\//i.test(link)) link = /^[\w.-]+\.[a-z]{2,}/i.test(link) ? `https://${link.replace(/^http:\/\//i, '')}` : '';
            const p = num(priceIn.value);
            const data = { title, kind, room: rm, price: p != null && p >= 0 ? Math.round(p * 100) / 100 : null, link: link ? link.slice(0, 500) : null, note: noteIn.value.trim().slice(0, 500), wanted_by: wanted };
            if (it) items.patch(it.id, data); else { items.insert({ ...data, status: 'open', created_by: ctx.user.id, position: 0 }); tab = kind; }
            sheet.close();
          } }),
        ],
      });
      if (!it) titleIn.focus();
    }

    const unsub = items.subscribe(() => draw());
    await ctx.collectionReady('wishlist_items');
    draw();
    return {
      show(params) { visible = true; const t = params?.get?.('tab'); if (t === 'must' || t === 'wish') { tab = t; window.history.replaceState(null, '', '#/anschaffungen'); } draw(); },
      hide() { visible = false; },
      destroy() { unsub(); },
    };
  },
};

// Raum grob aus dem Namen erraten (nur als Vorschlag beim Schnell-Hinzufügen)
const GUESS = [
  [/mix|topf|pfanne|messer|teller|tasse|glas|kaffee|toaster|wasserkocher|sieb|schneidebrett|mikrowelle|kühlschrank|herd|geschirr|besteck|siebträger/i, 'kueche'],
  [/bett|matratze|decke|bettwäsche|kleiderschrank|nachttisch|kommode|kissen/i, 'schlafen'],
  [/dusch|handtuch|bad|spiegel|klo|wc|zahnbürste|föhn|waschbecken/i, 'bad'],
  [/schreibtisch|monitor|bürostuhl|drucker|tastatur|maus|ladekabel|docking/i, 'arbeit'],
  [/sofa|couch|teppich|regal|lampe|tv|fernseh|vorhang|gardine|kissen|esstisch|stuhl|bild|vitrine|sideboard/i, 'wohnen'],
  [/schuh|garderobe|fußmatte|schlüssel/i, 'flur'],
  [/pflanze|balkon|grill|blume|erde|gießkanne|liegestuhl/i, 'balkon'],
  [/werkzeug|bohr|leiter|staubsauger|kiste|box|wäscheständer|bügel/i, 'keller'],
];
export function guessRoom(title) {
  for (const [re, r] of GUESS) if (re.test(title)) return r;
  return 'sonstiges';
}
