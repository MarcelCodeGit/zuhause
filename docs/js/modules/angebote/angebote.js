// „Angebote“: der REWE-Prospekt eures Marktes, sortiert nach euch. Erst eure Liste, dann Ideen zum Kochen, dann der Rest.
// Laden und Auslesen macht der Hintergrund-Job (worker/src/prospekt.mjs).
import { picture } from '../../art.js';
import { fill, h, icon, openSheet, relTime, store, toast, todayISO } from '../../ui.js';
import { CATEGORIES, CATEGORY_BY_ID, norm } from '../shopping/catalog.js';
import { dateOf } from '../kitchen/common.js';
import { switcher } from '../anschaffungen/anschaffungen.js';
import { classify } from './waren.js';
import { euro, matchList, OBEN, offerBlocked, offerNote } from './vorlieben.js';
import { KURSE, suggest } from './gerichte.js';
import { createStand } from './stand.js';
import { brandFor } from './marke.js';
import { bonusMark, factsOf, openDish, openWeek, pic } from './gericht.js';
import { openDishes, openTaste } from './geschmack.js';
import { appliesTo, couponFor, couponLabel, untilText, valueText } from './coupons.js';
import { openCoupons } from './coupon-blatt.js';

const day = (iso) => dateOf(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
const LOOK = new WeakMap(); // Angebot → Abteilung und Bild
const lookOf = (o) => { let l = LOOK.get(o); if (!l) { l = classify(o.n, o.d || ''); LOOK.set(o, l); } return l; };
// „1 kg = 14.90“ → „1 kg = 14,90 €“
const unit = (u) => (u ? `${u.replace(/(\d)[.](\d\d)$/, '$1,$2')} €`.replace(/ /g, '\u00a0') : ''); // bleibt in einer Zeile
const small = (o) => [o.q, unit(o.u), o.d].filter(Boolean).join(' · ');
const PAGE = 3; // so viele Ideen auf einmal
const STEP = 6; // so viele rechnet die App je Woche, und so viele kommen mit „Mehr Gerichte“ dazu

export default {
  async mount(root, ctx) {
    const s = createStand(ctx);
    let visible = true;
    const weekKey = `zuhause:${ctx.household.id}:prospektwochen`;
    let picked = new Set(store.get(weekKey, null) || ['now']); // Häkchen „Diese Woche“ und „Nächste Woche“
    let kurs = 'h'; // v Vorspeise, h Hauptspeise, n Nachtisch
    let skip = [];
    let shown6 = STEP; // Länge der Rangliste, wenn ein Häkchen gesetzt ist
    const source = new WeakMap(); // Angebot → Prospekt
    let two = false; // zählen gerade beide Prospekte?
    let query = '';
    let ideasFor = '';
    const ideasMemo = new Map();
    const openCats = new Set();
    const showAll = new Set(); // Abteilungen, in denen auch Unpassendes gezeigt wird
    const body = h('div', { class: 'angebote' });
    root.append(
      h('header', { class: 'mod-head' }, h('h1', { class: 'grow', text: 'Angebote' }),
        h('button', { class: 'icon-btn filled', type: 'button', 'aria-label': 'Markt und Vorlieben', title: 'Markt und Vorlieben', onclick: openMenu }, icon('dots'))),
      switcher(ctx, 'angebote'), body);

    function openMenu() {
      const row = (ic, title, sub, fn) => h('button', { class: 'list-row', type: 'button', onclick: () => { sheet.close(); fn(); } }, h('span', { class: 'menu-ic' }, icon(ic)), h('span', { class: 'grow' }, h('div', { class: 'title', text: title }), h('div', { class: 'sub', text: sub })));
      const sheet = openSheet({ title: 'Angebote', body: h('div', { class: 'list' },
        row('heart', 'Was schmeckt euch?', s.tasteSet() ? 'Vorlieben ändern' : 'Einmal festlegen, dann passen die Vorschläge', () => openTaste(s, { onSaved: refresh })),
        s.tasteSet() ? row('pot', 'Eure Gerichte', 'Durchgehen und streichen', () => openDishes(s, { onSaved: refresh })) : null,
        row('camera', 'Eure Coupons', 'Aus Screenshots der REWE App', () => openCoupons(s, { onSaved: refresh })),
        row('pin', 'Euer Markt', s.market() ? `Marktnummer ${s.market()}` : 'Noch nicht eingetragen', openMarket)) });
    }

    function openMarket() {
      const no = h('input', { class: 'input', type: 'text', inputmode: 'numeric', maxlength: '9', value: s.market(), placeholder: 'z. B. 123456' });
      const save = () => {
        const v = no.value.trim();
        if (!/^\d{3,9}$/.test(v)) { toast('Die Marktnummer besteht nur aus Ziffern.'); no.focus(); return; }
        s.saveMarket(v, 'REWE');
        sheet.close();
        toast('Gemerkt. Der Prospekt kommt mit dem nächsten Lauf, spätestens in 3 Stunden.', { duration: 6000 });
        draw();
      };
      const sheet = openSheet({
        title: 'Euer REWE-Markt',
        body: [h('label', { class: 'field' }, h('span', { text: 'Marktnummer' }), no),
          h('p', { class: 'hint', text: 'Ihr findet sie auf rewe.de: euren Markt wählen, „Angebote“ und dann den Prospekt öffnen. In der Adresse steht sie nach der Woche, zum Beispiel rewe_2027_wk05_123456_v1.' })],
        footer: [h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }), h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: save })],
      });
      no.focus();
    }

    const refresh = () => draw();
    const add = (name, o) => { const r = s.addToList(name, offerNote(o, name, { soon: isNext(o) })); toast(r.text, r.undo ? { actionLabel: 'Rückgängig', onAction: r.undo } : {}); };
    const price = (o) => h('span', { class: 'an-price' }, o.p != null ? h('strong', { text: euro(o.p) }) : h('small', { text: o.b ? 'Preis im Markt' : 'Preis im Prospekt' }), o.o ? h('s', { text: euro(o.o) }) : null, o.b ? h('small', { class: 'an-bonus', text: `${euro(o.b)} Bonus` }) : null);

    const isNext = (o) => source.get(o)?.valid_from > todayISO();
    const later2 = (o) => (two && isNext(o) ? 'Nächste Woche · ' : '');
    // hits: alle Angebote, die zum selben Artikel passen
    function openOffer(o, name, hits = []) {
      const l = lookOf(o);
      const leaflet = source.get(o);
      const target = name || l.names[0] || String(o.n).split(/ oder /)[0];
      const others = hits.filter((x) => x !== o);
      const listed = s.items().some((i) => !i.checked && norm(i.name) === norm(target));
      const link = leaflet.source_url && o.pg ? `${leaflet.source_url}page/${o.pg}` : leaflet.source_url;
      const sheet = openSheet({
        title: o.n,
        body: [h('div', { class: 'an-offer' }, picture('emoji', target, l.emoji), price(o)), small(o) ? h('p', { text: small(o) }) : null,
          h('p', { class: 'hint', text: `Gültig ${day(leaflet.valid_from)} bis ${day(leaflet.valid_to)} · Seite ${o.pg}. Preise ohne Gewähr, es gilt der Preis im Markt.` }),
          link ? h('a', { class: 'btn secondary block', href: link, target: '_blank', rel: 'noopener noreferrer' }, icon('external'), 'Im Prospekt ansehen') : null,
          others.length ? [h('h3', { class: 'section-title', text: `Passt auch zu ${target}` }), h('div', { class: 'list' }, others.map((x) => h('button', { class: 'list-row', type: 'button', onclick: () => { sheet.close(); openOffer(x, name, hits); } }, h('span', { class: 'grow' }, h('span', { class: 'title', text: x.n }), h('span', { class: 'sub', text: later2(x) + small(x) })), price(x))))] : null],
        footer: h('button', { class: 'btn', type: 'button', onclick: () => { sheet.close(); add(target, o); } }, icon(listed ? 'check' : 'plus'), listed ? 'Diese Marke kaufen' : `${target} auf die Liste`),
      });
    }

    // Zeile: Bild, Name, Kleingedrucktes, Preis, Plus
    function offerRow(o, { title, name, plus = true, hits = [], coupon = null } = {}) {
      const more = Math.max(0, hits.length - 1);
      const l = lookOf(o);
      const target = name || l.names[0] || String(o.n).split(/ oder /)[0];
      return h('div', { class: 'list-row an-row' },
        h('button', { class: 'an-open', type: 'button', onclick: () => openOffer(o, name, hits) },
          picture('emoji', target, l.emoji),
          h('span', { class: 'grow' }, h('span', { class: 'title', text: title || o.n }), h('span', { class: 'sub', text: later2(o) + (!title || norm(title) === norm(o.n) ? small(o) : `${[o.n, o.q].filter(Boolean).join(' · ')}${more ? ` (und ${more} ${more === 1 ? 'weiteres' : 'weitere'})` : ''}`) }), coupon ? h('span', { class: 'an-cp', text: couponLine(coupon, name, o) }) : null), price(o)),
        plus ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': `${target} auf die Liste`, onclick: () => add(target, o) }, icon('plus')) : null);
    }

    // „5 % Coupon, bis Samstag“
    const couponLine = (c, item, offer) => `${couponLabel(c, { item, offer })}, ${c.on === true ? untilText(c, todayISO()) : 'noch aktivieren'}`;
    const couponRow = (item, c) => h('div', { class: 'list-row an-row' }, h('button', { class: 'an-open', type: 'button', onclick: () => openCoupons(s, { onSaved: refresh, only: new Set([c.id]), title: item.name }) },
      picture('emoji', item.name, item.emoji), h('span', { class: 'grow' }, h('span', { class: 'title', text: item.name }), h('span', { class: 'an-cp', text: `Coupon${couponFor(c, { item: item.name }) ? ` für ${couponFor(c, { item: item.name })}` : ''}, ${c.on === true ? untilText(c, todayISO()) : 'noch aktivieren'}` })), h('span', { class: 'an-price' }, h('strong', { text: valueText(c) }), h('small', { text: 'Bonus' }))));

    function forYou(offers, coupons) {
      const { open, often } = matchList(offers, s.items(), s.raw());
      const seen = new Set([...open, ...often].map((x) => x.item.id));
      const only = s.items().filter((i) => !i.checked && !seen.has(i.id)).map((i) => ({ item: i, coupon: coupons.forItem(i.name) })).filter((x) => x.coupon);
      if (!open.length && !often.length && !only.length) return h('p', { class: 'hint an-none', text: 'Von eurer Einkaufsliste ist gerade nichts dabei.' });
      const rows = (list, plus) => h('div', { class: 'list' }, list.map(({ item, offers: hits }) => offerRow(hits[0], { title: item.name, name: item.name, plus, hits, coupon: coupons.forItem(item.name, hits[0].n) })), plus ? null : only.map((x) => couponRow(x.item, x.coupon)));
      return [
        open.length || only.length ? [h('h2', { class: 'section-title', text: 'Von eurer Liste im Angebot' }), rows(open, false)] : null,
        often.length ? [h('h2', { class: 'section-title', text: 'Kauft ihr öfter' }), rows(often.slice(0, 6), true)] : null];
    }

    // Häkchen: Was soll bei den Gerichten oben stehen? Gilt für euch beide, auch für die Nachricht am Samstag
    function setTop(id, on) {
      s.saveTaste((t) => ({ oben: on ? [...new Set([...t.oben, id])] : t.oben.filter((x) => x !== id) }));
      skip = [];
      shown6 = STEP;
      draw();
    }
    const topTicks = (top) => h('div', { class: 'an-ticks', role: 'group', 'aria-label': 'Welche Gerichte sollen oben stehen?' }, h('p', { class: 'hint', text: 'Welche Gerichte sollen oben stehen?' }),
      ...Object.entries(OBEN).map(([id, label]) => h('label', { class: 'an-tick' }, h('input', { type: 'checkbox', checked: top.includes(id), dataset: { k: id }, onchange: (e) => setTop(id, e.target.checked) }), h('span', { text: label }))));

    // „Mais von Bonduelle 1,11 €“
    const dealPill = ({ ingredient, offer }, coupon = null) => { const brand = brandFor(offer, ingredient.name); return h('span', { class: 'pill deal' }, h('span', { class: 'an-what', text: `${ingredient.name}${brand ? ` von ${brand}` : ''}` }), offer.p != null ? euro(offer.p) : null, coupon ? h('span', { class: 'an-plus', text: `+\u00a0${valueText(coupon)}` }) : null, offer.b ? bonusMark() : null); };

    const couponPill = ({ ingredient, coupon }) => { const what = couponFor(coupon, { item: ingredient.name }); return h('span', { class: 'pill coupon' }, h('span', { class: 'an-what', text: ingredient.name }), couponLabel(coupon, { item: norm(what) === norm(ingredient.name) ? '' : ingredient.name })); };

    // Beide Prospekte: jedes Gericht einmal, und zwar in der Woche, in der mehr davon im Angebot ist
    function merge(lists, count, ranked) {
      const best = new Map();
      for (const r of lists.flatMap((l) => l.map((x, i) => ({ ...x, i }))).sort((x, y) => (ranked ? y.rank - x.rank : 0) || x.i - y.i)) if (!best.has(r.dish.id)) best.set(r.dish.id, r);
      return [...best.values()].slice(0, count);
    }

    function dishes(leaflets) {
      const title = h('h2', { class: 'section-title', text: 'Das könnt ihr daraus kochen' });
      if (!s.tasteSet()) {
        return [title, h('div', { class: 'card an-ask' }, h('strong', { text: 'Erst euer Geschmack, dann die Vorschläge' }), h('p', { text: 'Ihr legt einmal fest, was auf den Tisch kommt. Alles andere schlägt die App nicht vor.' }),
          h('button', { class: 'btn', type: 'button', text: 'Festlegen', onclick: () => openTaste(s, { onSaved: refresh }) }))];
      }
      const top = s.taste().oben;
      const ranked = top.length > 0;
      const ticks = [h('div', { class: 'segmented an-kurs', role: 'group', 'aria-label': 'Gang' }, Object.entries(KURSE).map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(id === kurs), text: label, dataset: { k: `kurs-${id}` }, onclick: () => { kurs = id; skip = []; shown6 = STEP; draw(); } }))), topTicks(top)];
      const places = new Map(leaflets.map((l) => [l, s.context(l)]));
      // Dieselbe Lage, dieselben Ideen: nur neu rechnen, wenn sich etwas geändert hat
      const state = JSON.stringify([leaflets.map((l) => [l.id, l.version, places.get(l).hackPlanned]), s.raw(), s.coupons(), todayISO(), places.get(leaflets[0]).pantry, places.get(leaflets[0]).recent, s.c.recipes.all().map((r) => r.updated_at)]);
      if (state !== ideasFor) { ideasFor = state; ideasMemo.clear(); }
      const pick = (l, not, count = STEP, even = null) => { const k = `${l.id}|${kurs}|${count}|${even}|${not.join()}`; if (!ideasMemo.has(k)) ideasMemo.set(k, suggest({ ...places.get(l), offers: s.offers(l), coupons: s.couponsFor(l), skip: not, count, even, kurs }).map((r) => ({ ...r, leaflet: l }))); return ideasMemo.get(k); };
      const count = ranked ? shown6 : STEP;
      const find = () => merge(leaflets.map((l) => pick(l, skip, count)), count, ranked);
      let ideas = find();
      if (!ideas.length && skip.length) { skip = []; ideas = find(); }
      if (!ideas.length) return [title, ticks, h('p', { class: 'hint an-none', text: top.includes('beides') ? `Gerade gibt es ${kurs === 'h' ? 'kein passendes Gericht' : kurs === 'v' ? 'keine passende Vorspeise' : 'keinen passenden Nachtisch'} mit Rabatt und Bonus zugleich. Ohne das Häkchen seht ihr wieder alle.` : 'Dazu passt gerade kein Gericht. Unter „⋯“ könnt ihr eure Vorlieben lockern.' })];
      const none = ranked && !ideas[0].rank ? h('p', { class: 'hint an-none', text: `Gerade gibt es für kein passendes Gericht ${top.includes('bonus') ? 'einen Bonus' : 'ein Angebot'}. Hier die Ideen ohne.` }) : null;
      const why = ({ deals, used, extra }) => { const b = used.filter((u) => u.offer.b).length; const c = extra.length; return deals || b || c ? h('span', { class: 'an-why' }, [deals ? `${deals} im Angebot` : null, b ? `${b} mit Bonus` : null, c ? `${c} mit Coupon` : null].filter(Boolean).join(', '), b || c ? bonusMark() : null) : null; };
      const card = (r) => { const { dish: d, used, have, leaflet } = r;
        // Gilt der Coupon auch für das Angebot? Dann steht beides zusammen: „Kidneybohnen von Bonduelle 1,11 € + 12 %“
        const both = new Map(r.extra.filter((x) => used.some((u) => u.ingredient === x.ingredient && appliesTo(x.coupon, u.offer))).map((x) => [x.ingredient, x.coupon]));
        const extra = r.extra.filter((x) => !both.has(x.ingredient)); return h('button', { class: 'an-idea', type: 'button', onclick: () => openDish(s, d, { leaflet, offers: s.offers(leaflet), onTaste: refresh }) },
        h('span', { class: 'emoji', text: pic(d) }),
        h('span', { class: 'grow' }, h('span', { class: 'title', text: d.title }), h('span', { class: 'sub', text: [two ? (leaflet.valid_from > todayISO() ? 'Nächste Woche' : 'Diese Woche') : '', factsOf(d)].filter(Boolean).join(' · ') }), why(r),
          h('span', { class: 'an-tags' }, [...used].sort((x, y) => (ranked && !top.includes('rabatt') ? Boolean(y.offer.b) - Boolean(x.offer.b) : 0) || Boolean(y.ingredient.main) - Boolean(x.ingredient.main)).slice(0, ranked ? 6 : 3).map((u) => dealPill(u, both.get(u.ingredient))), extra.slice(0, 3).map(couponPill),
            have.slice(0, 2).map((x) => h('span', { class: 'pill ok', text: `${x.item.name} da` }))))); };
      const first = ranked ? ideas.length : PAGE;
      const all = h('div', { class: 'an-ideas' }, ideas.slice(0, first).map(card));
      const rest = ideas.slice(first);
      const moreBtn = rest.length ? h('button', { class: 'chip-btn', type: 'button', onclick: () => { all.append(...rest.map(card)); moreBtn.remove(); } }, icon('down'), `${rest.length} weitere`) : null;
      const other = ranked
        ? (ideas.length === count ? h('button', { class: 'chip-btn', type: 'button', onclick: () => { shown6 += STEP; draw(); } }, icon('down'), 'Mehr Gerichte') : null)
        : h('button', { class: 'chip-btn', type: 'button', onclick: () => { skip = [...skip, ...ideas.map((r) => r.dish.id)]; draw(); } }, icon('shuffle'), 'Andere Ideen');
      // Woche füllen: in der bunten Auswahl genau diese Ideen, mit Häkchen die besten samt Hackfleisch-Regel
      const fillWeek = () => {
        const taken = [];
        openWeek(s, leaflets.map((l) => {
          const list = (two || ranked ? pick(l, [...skip, ...taken], STEP, ranked ? true : null) : ideas).map((r) => r.dish);
          taken.push(...list.map((d) => d.id));
          return { leaflet: l, picks: list, more: (not) => pick(l, [...skip, ...not], 1)[0]?.dish };
        }));
      };
      return [title, ticks, none, all, h('div', { class: 'chip-row an-acts' }, moreBtn, other, kurs === 'h' ? h('button', { class: 'chip-btn', type: 'button', onclick: fillWeek }, icon('calendar'), two ? 'Beide Wochen füllen' : 'Woche füllen') : null, h('a', { class: 'chip-btn', href: '#/kueche?tab=ideen' }, icon('pot'), 'Alle Rezeptideen'))];
    }

    const allBox = h('div', { class: 'an-all' });
    const search = h('input', { class: 'input', type: 'search', placeholder: 'Alle Angebote durchsuchen', 'aria-label': 'Angebote durchsuchen', oninput: () => { query = search.value; drawAll(); } });
    let shown = [];
    function drawAll() {
      const offers = shown;
      if (!offers.length) return;
      const taste = s.taste();
      const w = norm(query);
      if (w) {
        const hits = offers.filter((o) => norm(`${o.n} ${o.d || ''} ${o.names.join(' ')}`).includes(w));
        fill(allBox, hits.length ? h('div', { class: 'list' }, hits.slice(0, 60).map((o) => offerRow(o))) : h('p', { class: 'hint an-none', text: `„${query.trim()}“ ist nicht im Prospekt.` }));
        return;
      }
      const groups = new Map();
      for (const o of offers) { const c = lookOf(o).category; if (!groups.has(c)) groups.set(c, []); groups.get(c).push(o); }
      fill(allBox, CATEGORIES.filter((c) => groups.has(c.id)).map((c) => {
        const list = groups.get(c.id).sort((a, b) => a.n.localeCompare(b.n, 'de'));
        const good = s.tasteSet() && !showAll.has(c.id) ? list.filter((o) => !offerBlocked(o, taste)) : list;
        const hidden = list.length - good.length;
        const el = h('details', { class: 'an-group', open: openCats.has(c.id) },
          h('summary', {}, h('span', { class: 'emoji', text: c.emoji }), h('span', { class: 'grow', text: c.name }), h('span', { class: 'an-n', text: String(good.length) })));
        const inner = h('div', { class: 'list' });
        const fillIn = () => { if (inner.childElementCount) return; inner.append(...good.map((o) => offerRow(o))); if (hidden) inner.append(h('button', { class: 'list-row an-hidden', type: 'button', text: `${hidden} weitere, die ihr nicht esst`, onclick: () => { showAll.add(c.id); drawAll(); } })); };
        if (openCats.has(c.id)) fillIn();
        el.append(inner);
        el.addEventListener('toggle', () => { if (el.open) { openCats.add(c.id); fillIn(); } else openCats.delete(c.id); });
        return el;
      }));
    }

    // Eine Zeile: wie viele Coupons gelten, wie viele noch nicht aktiviert sind
    function couponCard() {
      const live = s.coupons().filter((c) => c.to >= todayISO() && !c.used);
      const todo = live.filter((c) => c.on !== true).length;
      return h('div', { class: 'list an-coupon-card' }, h('button', { class: 'list-row', type: 'button', onclick: () => openCoupons(s, { onSaved: refresh }) },
        h('span', { class: 'menu-ic' }, icon(live.length ? 'barcode' : 'camera')),
        h('span', { class: 'grow' }, h('div', { class: 'title', text: live.length ? 'Eure Coupons' : 'Coupons aus der REWE App' }), h('div', { class: 'sub', text: live.length ? `${live.length} gültig${todo ? `, ${todo} noch aktivieren` : ', alle aktiviert'}` : 'Per Screenshot übernehmen, dann zählen sie hier mit' }))));
    }

    function draw() {
      if (!visible) return;
      const status = s.c.leaflet_status.all()[0] || null;
      if (!s.market()) {
        fill(body, h('div', { class: 'card an-ask' }, h('strong', { text: 'Welcher REWE ist eurer?' }),
          h('p', { text: 'Dann liegt jeden Samstag um 8 Uhr der neue Prospekt hier: zuerst, was auf eurer Liste steht, dann Ideen zum Kochen.' }),
          h('button', { class: 'btn', type: 'button', text: 'Markt eintragen', onclick: openMarket })), couponCard());
        return;
      }
      const have = s.leaflets();
      const foot = h('p', { class: 'hint an-foot', text: `Preise aus dem Prospekt von ${s.marketName()}, ohne Gewähr.${status?.checked_at ? ` Zuletzt nachgesehen ${relTime(status.checked_at).replace(/\.$/, '')}.` : ''}` });
      if (!have.now && !have.next) {
        shown = [];
        const message = status?.market === s.market() && status.message ? status.message : 'Der Prospekt ist unterwegs.';
        fill(body, h('div', { class: 'empty' }, h('div', { class: 'big', text: '🏷️' }), h('strong', { text: message }),
          h('span', { text: 'Die App sieht alle 3 Stunden nach. Neue Prospekte erscheinen samstags.' })),
        h('button', { class: 'btn secondary block', type: 'button', text: 'Marktnummer prüfen', onclick: openMarket }), couponCard(), foot);
        return;
      }
      let ids = ['now', 'next'].filter((id) => have[id] && picked.has(id));
      if (!ids.length) ids = [have.now ? 'now' : 'next']; // gewählter Prospekt ist noch nicht da oder schon vorbei
      const leaflets = ids.map((id) => have[id]);
      two = leaflets.length > 1;
      const offers = leaflets.flatMap((l) => { const list = s.offers(l); for (const o of list) source.set(o, l); return list; });
      shown = offers;
      const setWeek = (id, on) => {
        const want = new Set(ids);
        if (on) want.add(id); else want.delete(id);
        if (!want.size) { const other = id === 'now' ? 'next' : 'now'; if (have[other]) want.add(other); else { toast('Mindestens ein Prospekt muss gewählt sein.'); draw(); return; } }
        // Was gerade nicht da ist, bleibt gemerkt: „Nächste Woche“ gilt am Samstag wieder
        picked = new Set([...want, ...['now', 'next'].filter((x) => !have[x] && picked.has(x))]);
        store.set(weekKey, [...picked]);
        skip = [];
        shown6 = STEP;
        draw();
      };
      const week = (id, label) => {
        const l = have[id];
        const n = l ? s.offers(l).length : 0;
        const when = l ? `${l.valid_from > todayISO() ? `Ab Montag, ${day(l.valid_from)}` : `Bis Samstag, ${day(l.valid_to)}`} · ${n ? `${n} Angebote` : 'nicht lesbar'}` : id === 'next' ? 'Kommt am Samstag' : 'Ist vorbei';
        return h('div', { class: `list-row an-week${l ? '' : ' off'}` },
          h('label', { class: 'an-pick' }, h('input', { type: 'checkbox', checked: ids.includes(id), disabled: !l, dataset: { k: id }, onchange: (e) => setWeek(id, e.target.checked) }), h('span', { class: 'grow' }, h('strong', { text: label }), h('small', { text: when }))),
          l?.source_url ? h('a', { class: 'chip-btn', href: l.source_url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Prospekt ${label.toLowerCase()} ansehen` }, 'Prospekt', icon('external')) : null);
      };
      const head = h('div', { class: 'list an-weeks', role: 'group', 'aria-label': 'Welcher Prospekt zählt?' }, week('now', 'Diese Woche'), week('next', 'Nächste Woche'));
      const warn = status?.state === 'error' && status.message ? h('p', { class: 'hint an-none', text: status.message }) : null;
      const focus = body.contains(document.activeElement) ? document.activeElement.dataset.k : '';
      fill(body, head, couponCard(), warn, offers.length ? [forYou(offers, s.couponsFor(leaflets[0])), dishes(leaflets), h('h2', { class: 'section-title', text: 'Alle Angebote' }), search, allBox] : null, foot);
      drawAll();
      if (focus) body.querySelector(`[data-k="${focus}"]`)?.focus({ preventScroll: true });
    }

    let queued = false;
    const later = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; draw(); }); };
    const offs = Object.values(s.c).map((c) => c.subscribe(later));
    offs.push(ctx.onHouseholdChange?.(later));
    draw();
    await Promise.all(['leaflets', 'leaflet_status'].map((t) => ctx.collectionReady(t)));
    draw();
    return {
      show(params) {
        visible = true;
        const w = params?.get?.('woche');
        if (w === 'neu') picked = new Set(['next']); // aus der Nachricht am Samstag, ohne die Häkchen zu ändern
        if (params?.get?.('gerichte')) setTimeout(() => (s.tasteSet() ? openDishes(s, { onSaved: refresh }) : openTaste(s, { onSaved: refresh })), 50);
        if (params?.toString?.()) window.history.replaceState(null, '', '#/angebote');
        draw();
      },
      hide() { visible = false; },
      destroy() { for (const off of offs) off?.(); },
    };
  },
};
