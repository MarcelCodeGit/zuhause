// Einkaufsliste: Kacheln mit Bild, sortiert nach dem Weg durch den Laden.
// Antippen = gekauft · nochmal antippen (unten) = wieder auf die Liste · lange drücken = bearbeiten
// Dazu: mehrere auf einmal (Rezept einfügen), Spracheingabe, Einkaufsmodus, „Oft gekauft“, Liste teilen.
import { picture } from '../../art.js';
import { h, icon, toast, openSheet, confirmDialog, store, debounce, todayISO } from '../../ui.js';
import {
  CATEGORIES, CATEGORY_BY_ID, norm, parseEntry, resolveEntry, resolveItem, searchCatalog, shelfOf, emojiChoices, orderedCategories, capitalize,
} from './catalog.js';
import { splitText, splitSpeech, previewEntries, speechSupported, listen } from './bulk.js';
import { asLine, readNote, splitAnd, tidySpec, withNote } from './mengen.js';
import { learnOrder, createWakeLock, listAsText, shareText } from './trip.js';
import { STARTER_TEMPLATES } from './templates.js';
import { parsedIngredients } from '../kitchen/common.js';
import { switcher } from '../anschaffungen/anschaffungen.js';

const RECENT_LIMIT = 30;
const LIST_EMOJIS = ['🛒', '🧴', '🏠', '🥖', '🍷', '🎉', '🌿', '🐾', '💊', '🧰', '🎁', '🧺'];
const TRIP_STALE_MS = 6 * 3600e3;    // ein vergessener Einkauf endet nach 6 Stunden von selbst
const SHOPPER_FRESH_MS = 3 * 3600e3; // „… kauft gerade ein“ wird höchstens 3 Stunden angezeigt

export default {
  async mount(root, ctx) {
    const hid = ctx.household.id;
    const me = ctx.user.id;
    // Gemeinsam mit „Heute“ genutzt
    const lists = ctx.collection('shopping_lists');
    const items = ctx.collection('shopping_items');
    const overrides = ctx.collection('catalog_overrides');
    const plan = ctx.collection('meal_plan');
    const recipes = ctx.collection('recipes');
    // Gemeinsam mit der Küche genutzt
    const pantry = ctx.collection('pantry_items');
    const templates = ctx.collection('shopping_templates');
    const listKey = `zuhause:${hid}:currentList`;
    const tripKey = `zuhause:${hid}:trip`;
    const seenKey = (listId) => `zuhause:${hid}:seen:${listId}`;
    let currentListId = store.get(listKey);
    let query = '';
    let suggestions = [];
    const flash = new Set();
    let visible = true;
    let recentMode = store.get('zuhause:recentMode', 'recent');
    let trip = store.get(tripKey, null); // { listId, startedAt, seq: [Abteilungen in Abhak-Reihenfolge] }
    let seenFor = null;
    let seenAt = 0;
    let stopListening = null;
    const wake = createWakeLock();
    const skipped = new Set(); // im Laden zurückgestellt

    // ---------- Aufbau ----------
    const listEmoji = h('span', { class: 'emoji' });
    const listLabel = h('span', { class: 'label' });
    const listBtn = h('button', { class: 'chip-btn', type: 'button', 'aria-haspopup': 'dialog', onclick: openListPicker },
      listEmoji, listLabel, icon('down'));
    const syncText = h('span');
    const syncNote = h('span', { class: 'sync-note', hidden: true, title: 'Wird übertragen, sobald wieder Internet da ist' },
      h('span', { class: 'dot' }), syncText);
    const tripLabel = h('span', { text: 'Einkaufen' });
    const tripBtn = h('button', { class: 'btn small trip-btn', type: 'button', onclick: toggleTrip }, icon('cart'), tripLabel);
    const header = h('header', { class: 'mod-head' },
      h('div', { class: 'grow' }, listBtn),
      syncNote,
      h('button', { class: 'icon-btn filled', type: 'button', 'aria-label': 'Weitere Funktionen', title: 'Weitere Funktionen', onclick: openMenu }, icon('dots')));

    const input = h('input', {
      type: 'text', placeholder: 'Was braucht ihr?', enterkeyhint: 'done', autocomplete: 'off', autocorrect: 'off',
      autocapitalize: 'sentences', spellcheck: 'false', maxlength: '120', 'aria-label': 'Artikel suchen oder hinzufügen',
    });
    const clearBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Eingabe löschen', hidden: true,
      onclick: () => { setQuery(''); input.focus(); } }, icon('close'));
    const micBtn = speechSupported()
      ? h('button', { class: 'icon-btn mic', type: 'button', 'aria-label': 'Per Sprache hinzufügen', title: 'Per Sprache hinzufügen', onclick: toggleVoice }, icon('mic'))
      : null;
    const searchForm = h('form', { class: 'search', role: 'search', onsubmit: (e) => { e.preventDefault(); addFromInput(); } },
      icon('search'), input, clearBtn, micBtn);
    const content = h('div', { class: 'shop-content' });
    const tabsRow = switcher(ctx, 'alltag');
    tabsRow.append(tripBtn);
    root.append(header, tabsRow, searchForm, content);

    const syncInputButtons = () => { clearBtn.hidden = !query; if (micBtn) micBtn.hidden = Boolean(query); };
    input.addEventListener('input', () => { query = input.value; syncInputButtons(); render(); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Escape') setQuery(''); });
    // Eine ganze Liste eingefügt (z. B. Zutaten aus einem Rezept) → Mehrfach-Ansicht
    input.addEventListener('paste', (e) => {
      const text = e.clipboardData?.getData('text') || '';
      if (/\n/.test(text.trim()) || (text.match(/,/g) || []).length >= 2) {
        e.preventDefault();
        openBulk(text);
      }
    });

    // ---------- Tippen & langes Drücken auf Kacheln ----------
    let pressTimer = null;
    let longPressed = false;
    let startXY = null;
    const cancelPress = () => { clearTimeout(pressTimer); pressTimer = null; };
    content.addEventListener('pointerdown', (e) => {
      const tile = e.target.closest('.tile[data-id]');
      if (!tile || e.button !== 0) return;
      longPressed = false;
      startXY = [e.clientX, e.clientY];
      cancelPress();
      if (tile.dataset.kind === 'suggest') return;
      pressTimer = setTimeout(() => {
        longPressed = true;
        navigator.vibrate?.(12);
        openEditor(items.get(tile.dataset.id));
      }, 480);
    });
    content.addEventListener('pointerup', cancelPress);
    content.addEventListener('pointercancel', cancelPress);
    content.addEventListener('pointermove', (e) => {
      if (startXY && Math.hypot(e.clientX - startXY[0], e.clientY - startXY[1]) > 10) cancelPress();
    });
    content.addEventListener('contextmenu', (e) => {
      const tile = e.target.closest('.tile[data-id]');
      if (!tile || tile.dataset.kind === 'suggest') return;
      e.preventDefault();
      if (longPressed) return;
      cancelPress();
      longPressed = true;
      openEditor(items.get(tile.dataset.id));
    });
    // Vorschläge antippen, ohne dass die Tastatur zugeht
    content.addEventListener('mousedown', (e) => {
      if (e.target.closest('.tile[data-kind="suggest"]')) e.preventDefault();
    });
    content.addEventListener('click', (e) => {
      const tile = e.target.closest('.tile[data-id]');
      if (!tile) return;
      if (longPressed) { longPressed = false; return; }
      const { kind, id } = tile.dataset;
      if (e.target.closest('.t-more')) { openChoices(items.get(id)); return; }
      if (kind === 'active') checkItem(id);
      else if (kind === 'recent') reactivate(id);
      else if (kind === 'suggest') addSuggestion(Number(id));
    });

    // ---------- Daten-Helfer ----------
    const overrideMap = () => new Map(overrides.all().map((o) => [o.key, o]));
    const knownItem = (ov) => (name) => resolveItem(name, ov).known;
    const activeLists = () => lists.all()
      .filter((l) => !l.deleted)
      .sort((a, b) => (a.position - b.position) || String(a.created_at).localeCompare(String(b.created_at)));
    const currentList = () => {
      const all = activeLists();
      return all.find((l) => l.id === currentListId) || all[0] || null;
    };
    const listItems = (listId) => items.all().filter((i) => i.list_id === listId && !i.deleted);
    const byName = (a, b) => a.name.localeCompare(b.name, 'de');
    const memberName = (userId) => ctx.members.find((m) => m.user_id === userId)?.display_name || '';
    const myName = () => memberName(me) || 'Jemand';
    // Jede eigene Änderung trägt mich als Bearbeiter ein (der Server setzt es ohnehin noch einmal)
    const patchItem = (id, patch) => items.patch(id, { ...patch, updated_by: me });
    const inTrip = (list) => Boolean(trip && list && trip.listId === list.id);

    function history() {
      const seen = new Map();
      for (const it of items.all()) {
        const key = norm(it.name);
        const prev = seen.get(key);
        if (!prev || String(prev.updated_at) < String(it.updated_at)) seen.set(key, { name: it.name, emoji: it.emoji, category: it.category, updated_at: it.updated_at });
      }
      return [...seen.values()];
    }

    // „Neu seit deinem letzten Blick“: zählt ab dem Zeitpunkt, an dem du die Liste zuletzt verlassen hast
    function loadSeen(listId) {
      if (!listId) return;
      seenFor = listId;
      const stored = store.get(seenKey(listId), null);
      seenAt = stored ?? Date.now();
      if (stored == null) store.set(seenKey(listId), seenAt);
    }
    function markSeen() {
      if (seenFor) store.set(seenKey(seenFor), Date.now());
    }
    const isNew = (it) => Boolean(it.added_by) && it.added_by !== me && it.updated_by !== me && Date.parse(it.updated_at) > seenAt;
    function whoOf(it) {
      if (ctx.members.length < 2 || !it.added_by || it.added_by === me) return null;
      const name = memberName(it.added_by);
      return name ? { name, initial: [...name.trim()][0]?.toUpperCase() || '?' } : null;
    }

    // ---------- Aktionen ----------
    function setQuery(value) {
      query = value;
      input.value = value;
      syncInputButtons();
      render();
    }

    function addFromInput() {
      const text = input.value.trim();
      if (!text) return;
      const several = splitAnd(text); // „eine Dose Mais und zwei Becher Joghurt“
      if (several.length > 1) { addMany(previewEntries(several, { overrides: overrideMap() })); setQuery(''); return; }
      const { name, spec } = parseEntry(text);
      const exact = suggestions.find((s) => !s.isNew && s.key === norm(name));
      if (exact) addEntry({ name: exact.name, emoji: exact.emoji, category: shelf(exact, spec), spec });
      else addEntry({ ...resolveEntry({ name, spec }, overrideMap()), name, spec });
      setQuery('');
    }

    function addSuggestion(index) {
      const s = suggestions[index];
      if (!s) return;
      const { spec } = parseEntry(input.value);
      addEntry({ name: s.name, emoji: s.emoji, category: shelf(s, spec), spec });
      setQuery('');
      input.focus({ preventScroll: true });
    }

    // Mais aus der Dose steht bei den Konserven, es sei denn, ihr habt die Abteilung selbst festgelegt
    const shelf = (s, spec) => (overrideMap().has(norm(s.name)) ? s.category : shelfOf(s.category, spec));

    // Fügt einen Artikel hinzu. Rückgabe: Funktion zum Rückgängigmachen (oder null)
    function addEntry({ name, emoji, category, spec }, { quiet = false } = {}) {
      const list = currentList();
      if (!list || !name) return null;
      const key = norm(name);
      const existing = items.all().find((i) => i.list_id === list.id && norm(i.name) === key);
      if (existing) {
        flash.add(existing.id);
        if (existing.deleted || existing.checked) {
          const before = { checked: existing.checked, deleted: existing.deleted, spec: existing.spec || '', added_by: existing.added_by ?? null };
          patchItem(existing.id, { checked: false, deleted: false, added_by: me, spec: spec || (existing.deleted ? '' : readNote(existing.spec).rest) });
          if (!quiet) render();
          return () => patchItem(existing.id, before);
        }
        // Neue Menge, aber die notierte Marke bleibt: „1 Dose, Bonduelle …“ + „2 Dosen“ → „2 Dosen, Bonduelle …“
        const next = spec && !readNote(spec).note ? withNote(spec, readNote(existing.spec).note?.text || '') : spec;
        if (next && next !== existing.spec) {
          const before = { spec: existing.spec || '' };
          patchItem(existing.id, { spec: next });
          if (!quiet) render();
          return () => patchItem(existing.id, before);
        }
        if (!quiet) { toast(`${existing.name} steht schon auf der Liste.`); render(); }
        return null;
      }
      const row = items.insert({
        list_id: list.id, name, emoji: emoji || '', category: category || 'sonstiges', spec: spec || '',
        checked: false, deleted: false, buy_count: 0, added_by: me, updated_by: me,
      });
      flash.add(row.id);
      if (!quiet) render();
      return () => items.remove(row.id);
    }

    function addMany(entries, { source = '' } = {}) {
      const undos = entries.map((e) => addEntry(e, { quiet: true })).filter(Boolean);
      render();
      if (!undos.length) { toast('Steht alles schon auf der Liste.'); return; }
      toast(`${source}${undos.length} ${undos.length === 1 ? 'Artikel' : 'Artikel'} hinzugefügt`, {
        actionLabel: 'Rückgängig', onAction: () => undos.forEach((fn) => fn()),
      });
    }

    function checkItem(id) {
      const it = items.get(id);
      if (!it) return;
      const count = it.buy_count || 0;
      patchItem(id, { checked: true, buy_count: count + 1 });
      // Im Einkaufsmodus: Reihenfolge der Abteilungen mitschreiben
      if (trip && trip.listId === it.list_id) {
        const cat = CATEGORY_BY_ID[it.category] ? it.category : 'sonstiges';
        if (cat !== 'sonstiges' && !trip.seq.includes(cat)) { trip.seq.push(cat); store.set(tripKey, trip); }
      }
      toast(`✓ ${it.name}`, { actionLabel: 'Rückgängig', onAction: () => { patchItem(id, { checked: false, buy_count: count }); flash.add(id); } });
    }

    function reactivate(id) {
      const it = items.get(id);
      if (!it) return;
      const before = it.spec || '';
      // Ein altes Angebot kommt nicht wieder mit, die Menge schon
      patchItem(id, { checked: false, added_by: me, spec: readNote(before).rest });
      flash.add(id);
      toast(`${it.name} wieder auf der Liste`, { actionLabel: 'Rückgängig', onAction: () => patchItem(id, { checked: true, spec: before, added_by: it.added_by ?? null }) });
    }

    async function clearRecent() {
      const list = currentList();
      if (!list) return;
      const recent = listItems(list.id).filter((i) => i.checked);
      if (!recent.length) return;
      const ok = await confirmDialog(`${recent.length} Artikel aus „Zuletzt gekauft“ entfernen? Die Liste selbst bleibt.`, { title: 'Verlauf leeren', ok: 'Leeren', danger: true });
      if (!ok) return;
      for (const it of recent) patchItem(it.id, { deleted: true });
    }

    function saveOverride(name, emoji, category) {
      const key = norm(name);
      const existing = overrides.all().find((o) => o.key === key);
      if (existing) overrides.patch(existing.id, { name, emoji, category });
      else overrides.insert({ key, name, emoji, category });
    }

    function selectList(id) {
      markSeen();
      currentListId = id;
      store.set(listKey, id);
      loadSeen(currentList()?.id);
      setQuery('');
    }

    // ---------- Einkaufsmodus ----------
    function toggleTrip() {
      const list = currentList();
      if (inTrip(list)) endTrip();
      else startTrip();
    }

    function startTrip() {
      const list = currentList();
      if (!list) return;
      if (trip) endTrip({ silent: true });
      trip = { listId: list.id, startedAt: Date.now(), seq: [] };
      store.set(tripKey, trip);
      lists.patch(list.id, { shopper_name: myName().slice(0, 40), shopping_since: new Date().toISOString() });
      wake.on();
      setQuery('');
      toast(wake.supported ? 'Viel Spaß beim Einkaufen! Der Bildschirm bleibt an.' : 'Viel Spaß beim Einkaufen!');
    }

    function endTrip({ silent = false } = {}) {
      const t = trip;
      if (!t) return;
      trip = null;
      store.remove(tripKey);
      wake.off();
      const list = lists.get(t.listId);
      if (list && !list.deleted) {
        const patch = { shopper_name: null, shopping_since: null };
        const before = list.category_order || [];
        const learned = !silent && list.learn_order !== false ? learnOrder(orderedCategories(before), t.seq) : null;
        if (learned) patch.category_order = learned;
        lists.patch(list.id, patch);
        if (!silent) {
          const boughtItems = items.all().filter((i) => i.list_id === t.listId && i.checked && !i.deleted && Date.parse(i.updated_at) >= t.startedAt);
          const bought = boughtItems.length;
          const mins = Math.max(1, Math.round((Date.now() - t.startedAt) / 60000));
          const spent = spendCoupons(boughtItems);
          const text = `Fertig! ${bought} Artikel in ${mins} Min.${spent ? ` ${spent} ${spent === 1 ? 'Coupon gilt' : 'Coupons gelten'} als eingelöst.` : ''}${learned ? ' Die Reihenfolge der Abteilungen ist jetzt wie euer Weg durch den Laden.' : ''}`;
          toast(text, learned
            ? { actionLabel: 'Rückgängig', duration: 7000, onAction: () => lists.patch(list.id, { category_order: before }) }
            : bought ? { actionLabel: 'In den Vorrat', duration: 9000, onAction: () => openToPantry(boughtItems) } : { duration: 4500 });
        }
      }
      render();
    }

    // ---------- Spracheingabe ----------
    function toggleVoice() {
      if (stopListening) { stopListening(); return; }
      micBtn?.classList.add('listening');
      micBtn?.setAttribute('aria-label', 'Zuhören beenden');
      input.placeholder = 'Ich höre zu …';
      stopListening = listen({
        onResult: handleSpeech,
        onError: (msg) => toast(msg),
        onEnd: () => {
          stopListening = null;
          micBtn?.classList.remove('listening');
          micBtn?.setAttribute('aria-label', 'Per Sprache hinzufügen');
          input.placeholder = 'Was braucht ihr?';
        },
      });
    }

    function handleSpeech(text) {
      const list = currentList();
      if (!list) return;
      const ov = overrideMap();
      const parts = splitSpeech(text, { known: knownItem(ov) });
      const onList = new Set(listItems(list.id).filter((i) => !i.checked).map((i) => norm(i.name)));
      const entries = previewEntries(parts, { overrides: ov, onList });
      if (!entries.length) { toast(`Nicht verstanden: „${text}“`); return; }
      if (entries.length === 1) {
        const e = entries[0];
        const undo = addEntry(e);
        if (undo) toast(`🎤 ${e.name}${e.spec ? ` (${e.spec})` : ''} hinzugefügt`, { actionLabel: 'Rückgängig', onAction: undo });
        return;
      }
      openBulk(parts.join('\n'), { title: '🎤 Verstanden', keepStaples: true });
    }

    // ---------- Fenster: Menü ----------
    function openMenu() {
      const list = currentList();
      if (!list) return;
      const row = (name, title, sub, fn) => h('button', { class: 'list-row', type: 'button', onclick: () => { sheet.close(); fn(); } },
        h('span', { class: 'menu-ic' }, icon(name)),
        h('span', { class: 'grow' }, h('div', { class: 'title', text: title }), sub ? h('div', { class: 'sub', text: sub }) : null),
        icon('right'));
      const sheet = openSheet({
        title: `${list.name}`,
        body: h('div', { class: 'list' },
          row('paste', 'Mehrere auf einmal', 'Zutaten aus einem Rezept oder eine Liste einfügen', () => openBulk('')),
          row('list', 'Vorlagen', 'Grillabend, Raclette … mit einem Tipp auf die Liste', openTemplates),
          row('archive', 'Gekauftes in den Vorrat', 'Was ihr heute gekauft habt, im Vorrat merken', () => openToPantry()),
          micBtn ? row('mic', 'Per Sprache', '„Milch, Eier und zwei Liter Wasser“', toggleVoice) : null,
          row('cart', inTrip(list) ? 'Einkauf beenden' : 'Einkaufsmodus', 'Bildschirm bleibt an, Fortschritt, lernt euren Weg', toggleTrip),
          row('share', 'Liste teilen', 'Als Text, z. B. per WhatsApp', shareList),
          row('sort', 'Reihenfolge im Laden', list.learn_order !== false ? 'Lernt beim Einkaufen automatisch mit' : 'Von Hand sortiert', openOrderSheet)),
      });
    }

    async function shareList() {
      const list = currentList();
      if (!list) return;
      if (!listItems(list.id).some((i) => !i.checked)) { toast('Die Liste ist leer.'); return; }
      const result = await shareText({ title: list.name, text: listAsText(list, listItems(list.id), orderedCategories(list.category_order), infoOf) });
      if (result === 'copied') toast('Liste kopiert – jetzt einfach einfügen.');
      else if (result === 'failed') toast('Teilen hat auf diesem Gerät nicht geklappt.');
    }

    // ---------- Fenster: Mehrere auf einmal ----------
    function openBulk(initial = '', { title = 'Mehrere hinzufügen', keepStaples = false, source = '', onDone = null } = {}) {
      const list = currentList();
      if (!list) return;
      const inPantry = new Set(pantry.all().map((p) => norm(p.name)));
      const ov = overrideMap();
      const known = knownItem(ov);
      const onList = new Set(listItems(list.id).filter((i) => !i.checked).map((i) => norm(i.name)));
      const area = h('textarea', {
        class: 'input', rows: '5', 'aria-label': 'Artikel, einer pro Zeile',
        placeholder: 'Eine Zutat pro Zeile, z. B. aus einem Rezept:\n400 g Spaghetti\n2 Zehen Knoblauch\nSalz und Pfeffer',
      });
      area.value = initial;
      const preview = h('div', { class: 'bulk-list' });
      const addBtn = h('button', { class: 'btn', type: 'button', onclick: confirm });
      let entries = [];
      const updateBtn = () => {
        const n = entries.filter((e) => e.selected).length;
        addBtn.textContent = n ? `${n} hinzufügen` : 'Hinzufügen';
        addBtn.disabled = !n;
      };
      const draw = () => {
        const before = new Map(entries.map((e) => [e.key, e.selected]));
        entries = previewEntries(splitText(area.value, { known }), { overrides: ov, onList }).map((e) => ({
          ...e, pantry: inPantry.has(e.key),
          selected: before.has(e.key) ? before.get(e.key) : !inPantry.has(e.key) && ((keepStaples && e.staple && !e.already) || e.selected),
        }));
        preview.replaceChildren(...entries.map((e) => {
          const box = h('input', { type: 'checkbox', checked: e.selected, 'aria-label': `${e.name} hinzufügen` });
          const row = h('label', { class: `bulk-row${e.selected ? '' : ' off'}` },
            box,
            picture('emoji', e.name, e.emoji),
            h('span', { class: 'grow' }, h('span', { class: 'b-name', text: e.name }), e.spec ? h('span', { class: 'b-spec', text: e.spec }) : null),
            e.already ? h('span', { class: 'pill', text: 'schon drauf' }) : e.pantry ? h('span', { class: 'pill', text: 'im Vorrat' }) : e.staple ? h('span', { class: 'pill', text: 'habt ihr sicher' }) : null);
          box.addEventListener('change', () => { e.selected = box.checked; row.classList.toggle('off', !e.selected); updateBtn(); });
          return row;
        }));
        if (!entries.length) preview.append(h('p', { class: 'hint', text: 'Hier erscheint die Vorschau mit Bildern und Mengen.' }));
        updateBtn();
      };
      area.addEventListener('input', debounce(draw, 180));
      const sheet = openSheet({
        title,
        body: [
          area,
          h('p', { class: 'hint', style: { margin: '6px 0 12px' }, text: 'Mengen wie „200 g“ oder „2 EL“ werden automatisch als Notiz übernommen.' }),
          preview,
        ],
        footer: [
          h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
          addBtn,
        ],
      });
      draw();
      if (!initial) area.focus();
      function confirm() {
        const chosen = entries.filter((e) => e.selected);
        sheet.close();
        addMany(chosen, { source });
        onDone?.();
      }
    }

    // ---------- Vorlagen ----------
    function templateText(tpl) { return (tpl.items || []).join('\n'); }
    function openTemplates() {
      const own = templates.all().sort((a, b) => a.name.localeCompare(b.name, 'de'));
      const ownNames = new Set(own.map((t) => norm(t.name)));
      const starters = STARTER_TEMPLATES.filter((t) => !ownNames.has(norm(t.name)));
      const card = (tpl, isOwn) => h('div', { class: 'list-row' },
        h('button', { class: 'grow tpl-main', type: 'button', onclick: () => { sheet.close(); openBulk(templateText(tpl), { title: `${tpl.name}`, source: `${tpl.name}: ` }); } },
          h('span', { class: 'emoji', text: tpl.emoji }),
          h('span', { class: 'grow' }, h('div', { class: 'title', text: tpl.name }), h('div', { class: 'sub', text: `${tpl.items.length} Artikel${isOwn ? '' : ' · Vorschlag'}` }))),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': `${tpl.name} bearbeiten`, onclick: () => { sheet.close(); editTemplate(isOwn ? tpl : { ...tpl, id: null }); } }, icon('edit')));
      const sheet = openSheet({
        title: 'Vorlagen',
        body: [
          h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Antippen zeigt die Vorschau. Was ihr schon habt, könnt ihr dort abwählen.' }),
          h('div', { class: 'list' }, own.map((t) => card(t, true)), starters.map((t) => card(t, false))),
        ],
        footer: [
          h('button', { class: 'btn secondary', type: 'button', onclick: () => { sheet.close(); saveListAsTemplate(); } }, 'Aktuelle Liste merken'),
          h('button', { class: 'btn', type: 'button', onclick: () => { sheet.close(); editTemplate({ id: null, name: '', emoji: '📝', items: [] }); } }, icon('plus'), 'Neue Vorlage'),
        ],
      });
    }
    function saveListAsTemplate() {
      const list = currentList();
      const open = list ? listItems(list.id).filter((i) => !i.checked) : [];
      if (!open.length) { toast('Die Liste ist leer.'); return; }
      editTemplate({ id: null, name: '', emoji: list.emoji || '📝', items: open.map((i) => asLine(i.name, readNote(i.spec).rest)) });
    }
    function editTemplate(tpl) {
      const nameIn = h('input', { class: 'input', value: tpl.name, maxlength: '60', placeholder: 'z. B. Wocheneinkauf' });
      const emojiIn = h('input', { class: 'input emoji', value: tpl.emoji || '📝', maxlength: '16', 'aria-label': 'Emoji', style: { width: '76px', flex: 'none', textAlign: 'center', fontSize: '24px' } });
      const area = h('textarea', { class: 'input', rows: '8', placeholder: 'Ein Artikel pro Zeile' });
      area.value = templateText(tpl);
      const save = () => {
        const name = nameIn.value.trim().slice(0, 60);
        const lines = area.value.split('\n').map((l) => l.trim().slice(0, 100)).filter(Boolean).slice(0, 150);
        if (!name) { toast('Bitte einen Namen eingeben.'); nameIn.focus(); return; }
        if (!lines.length) { toast('Bitte mindestens einen Artikel eintragen.'); area.focus(); return; }
        const data = { name, emoji: emojiIn.value.trim() || '📝', items: lines };
        if (tpl.id) templates.patch(tpl.id, data); else templates.insert(data);
        sheet.close();
        toast(`Vorlage „${name}“ gespeichert`);
      };
      const sheet = openSheet({
        title: tpl.id ? 'Vorlage bearbeiten' : 'Neue Vorlage',
        body: [
          h('label', { class: 'field' }, h('span', { text: 'Name' }), h('div', { class: 'row' }, emojiIn, nameIn)),
          h('label', { class: 'field' }, h('span', { text: 'Artikel' }), area),
        ],
        footer: [
          tpl.id ? h('button', { class: 'btn danger', type: 'button', onclick: async () => {
            if (await confirmDialog(`Vorlage „${tpl.name}“ löschen?`, { ok: 'Löschen', danger: true })) { templates.remove(tpl.id); sheet.close(); }
          } }, icon('trash'), 'Löschen') : h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
          h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: save }),
        ],
      });
      if (!tpl.name) nameIn.focus();
    }

    // ---------- Gekauftes → Vorrat ----------
    function openToPantry(given) {
      const list = currentList();
      const since = Date.now() - 12 * 3600e3;
      const bought = given || (list ? items.all().filter((i) => i.list_id === list.id && i.checked && !i.deleted && Date.parse(i.updated_at) >= since) : []);
      const have = new Set(pantry.all().map((p) => norm(p.name)));
      const rows = bought.filter((i, idx, arr) => arr.findIndex((x) => norm(x.name) === norm(i.name)) === idx)
        .map((i) => ({ item: i, selected: !have.has(norm(i.name)) && !['sonstiges', 'drogerie', 'haushalt'].includes(i.category), had: have.has(norm(i.name)) }));
      if (!rows.length) { toast('Heute ist noch nichts abgehakt.'); return; }
      const btn = h('button', { class: 'btn', type: 'button' });
      const upd = () => { const n = rows.filter((r) => r.selected).length; btn.textContent = n ? `${n} in den Vorrat` : 'In den Vorrat'; btn.disabled = !n; };
      const body = h('div', { class: 'bulk-list' }, rows.map((r) => {
        const box = h('input', { type: 'checkbox', checked: r.selected, 'aria-label': `${r.item.name} in den Vorrat` });
        const row = h('label', { class: `bulk-row${r.selected ? '' : ' off'}` }, box,
          picture('emoji', r.item.name, r.item.emoji || CATEGORY_BY_ID[r.item.category]?.emoji || '🛍️'),
          h('span', { class: 'grow' }, h('span', { class: 'b-name', text: r.item.name }), readNote(r.item.spec).rest ? h('span', { class: 'b-spec', text: readNote(r.item.spec).rest }) : null),
          r.had ? h('span', { class: 'pill', text: 'schon im Vorrat' }) : null);
        box.addEventListener('change', () => { r.selected = box.checked; row.classList.toggle('off', !r.selected); upd(); });
        return row;
      }));
      const sheet = openSheet({
        title: 'In den Vorrat',
        body: [h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Was soll die Küche als „da“ kennen? Ablaufdaten könnt ihr dort eintragen.' }), body],
        footer: [h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }), btn],
      });
      btn.onclick = () => {
        const chosen = rows.filter((r) => r.selected);
        for (const { item } of chosen) {
          if (have.has(norm(item.name))) continue;
          pantry.insert({ name: item.name.slice(0, 60), emoji: item.emoji || '', category: item.category || 'sonstiges', spec: readNote(item.spec).rest.slice(0, 60), best_before: null });
        }
        sheet.close();
        toast(`${chosen.length} im Vorrat gemerkt`, { actionLabel: 'Zur Küche', onAction: () => ctx.navigate('#/kueche?tab=vorrat') });
      };
      upd();
    }

    // Übergaben aus der Küche (Rezept → Einkaufsliste) und vom Teilen-Menü
    function takeHandoff(params) {
      const wanted = params?.get?.('liste'); // aus einer Benachrichtigung: gleich die richtige Liste
      if (wanted) {
        window.history.replaceState(null, '', '#/einkauf');
        if (wanted !== currentList()?.id && activeLists().some((l) => l.id === wanted)) selectList(wanted);
      }
      if (params?.get?.('bulk')) {
        const job = ctx.handoff.get('shopping:bulk');
        ctx.handoff.delete('shopping:bulk');
        window.history.replaceState(null, '', '#/einkauf');
        if (job?.text) setTimeout(() => openBulk(job.text, { title: job.title || 'Zutaten hinzufügen', source: job.source || '', onDone: job.onDone }), 50);
      } else if (params?.get?.('share')) {
        let shared = null;
        try { shared = JSON.parse(sessionStorage.getItem('zuhause:share') || 'null'); sessionStorage.removeItem('zuhause:share'); } catch { /* egal */ }
        window.history.replaceState(null, '', '#/einkauf');
        if (shared?.text) setTimeout(() => openBulk(shared.text, { title: 'Geteilt: hinzufügen' }), 50);
      }
    }

    // ---------- Fenster: Artikel bearbeiten ----------
    function openEditor(item) {
      if (!item) return;
      const nameIn = h('input', { class: 'input', value: item.name, maxlength: '60' });
      const specIn = h('input', { class: 'input', value: item.spec || '', maxlength: '60', placeholder: 'z. B. 2 l, Bio, die große Packung' });
      const catIn = h('select', { class: 'input' },
        CATEGORIES.map((c) => h('option', { value: c.id, text: `${c.emoji}  ${c.name}`, selected: c.id === item.category })));
      let emoji = item.emoji || CATEGORY_BY_ID[item.category]?.emoji || '🛍️';
      const emojiIn = h('input', { class: 'input emoji', value: emoji, maxlength: '16', 'aria-label': 'Eigenes Emoji',
        style: { width: '76px', flex: 'none', textAlign: 'center', fontSize: '24px' } });
      const pick = h('div', { class: 'emoji-pick' });
      const renderPick = () => pick.replaceChildren(...emojiChoices(catIn.value).map((e) => h('button', {
        type: 'button', 'aria-pressed': String(e === emoji), 'aria-label': `Bild ${e}`, text: e,
        onclick: () => { emoji = e; emojiIn.value = e; renderPick(); },
      })));
      emojiIn.addEventListener('input', () => { emoji = emojiIn.value.trim(); renderPick(); });
      catIn.addEventListener('change', renderPick);
      renderPick();
      const otherLists = activeLists().filter((l) => l.id !== item.list_id);
      const moveIn = otherLists.length
        ? h('select', { class: 'input' }, h('option', { value: '', text: '– hier lassen –' }),
          otherLists.map((l) => h('option', { value: l.id, text: `${l.emoji}  ${l.name}` })))
        : null;
      const remember = h('input', { type: 'checkbox', checked: true, style: { width: '20px', height: '20px', flex: 'none' } });
      const who = item.added_by && ctx.members.length > 1 ? memberName(item.added_by) : '';
      const facts = [
        who ? `Eingetragen von ${item.added_by === me ? 'dir' : who}` : null,
        item.buy_count ? `${item.buy_count}× gekauft` : null,
      ].filter(Boolean).join(' · ');

      const sheet = openSheet({
        title: 'Artikel bearbeiten',
        body: [
          facts ? h('p', { class: 'hint', style: { margin: '0 0 12px' }, text: facts }) : null,
          !item.checked && infoOf(item).text ? h('p', { class: 'hint', style: { margin: '0 0 12px' }, text: `${infoOf(item).soon ? 'Ab Montag im Angebot' : 'Im Angebot'}${infoOf(item).price ? ` für ${infoOf(item).price}` : ''}: ${infoOf(item).text}` }) : null,
          !item.checked && infoOf(item).others ? h('button', { class: 'chip-btn', type: 'button', style: { margin: '0 0 14px' }, onclick: () => { sheet.close(); openChoices(items.get(item.id)); } }, 'Andere Marke wählen', h('span', { class: 'muted', text: String(infoOf(item).others) })) : null,
          h('label', { class: 'field' }, h('span', { text: 'Name' }), nameIn),
          h('label', { class: 'field' }, h('span', { text: 'Menge / Notiz' }), specIn),
          h('label', { class: 'field' }, h('span', { text: 'Abteilung' }), catIn),
          h('div', { class: 'field' }, h('span', { text: 'Bild' }),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px' } }, emojiIn,
              h('span', { class: 'muted small', text: 'Eigenes Emoji eintippen oder unten wählen' })),
            pick),
          moveIn ? h('label', { class: 'field' }, h('span', { text: 'In andere Liste verschieben' }), moveIn) : null,
          h('label', { style: { display: 'flex', alignItems: 'center', gap: '10px', margin: '8px 0 4px' } }, remember,
            h('span', { class: 'small', text: 'Bild und Abteilung für diesen Artikel merken' })),
        ],
        footer: [
          h('button', { class: 'btn danger', type: 'button', onclick: () => {
            patchItem(item.id, { deleted: true });
            sheet.close();
            toast(`${item.name} entfernt`, { actionLabel: 'Rückgängig', onAction: () => patchItem(item.id, { deleted: false }) });
          } }, icon('trash'), 'Entfernen'),
          h('button', { class: 'btn', type: 'button', onclick: save }, 'Speichern'),
        ],
      });

      function save() {
        const name = capitalize(nameIn.value.trim().replace(/\s+/g, ' ')) || item.name;
        const patch = { name, spec: tidySpec(specIn.value).slice(0, 60), category: catIn.value, emoji: emoji || CATEGORY_BY_ID[catIn.value].emoji };
        const target = moveIn?.value;
        if (target) {
          const twin = items.all().find((i) => i.list_id === target && norm(i.name) === norm(name));
          if (twin) {
            patchItem(twin.id, { ...patch, checked: item.checked, deleted: false });
            patchItem(item.id, { deleted: true });
          } else {
            patchItem(item.id, { ...patch, list_id: target });
          }
        } else {
          patchItem(item.id, patch);
        }
        if (remember.checked && (patch.category !== item.category || patch.emoji !== item.emoji || norm(name) !== norm(item.name))) {
          saveOverride(name, patch.emoji, patch.category);
        }
        sheet.close();
        if (target) toast(`${name} verschoben`);
      }
    }

    // ---------- Fenster: Listen ----------
    function openListPicker() {
      const body = h('div', { class: 'list' });
      const current = currentList();
      body.replaceChildren(...activeLists().map((l) => {
        const open = listItems(l.id).filter((i) => !i.checked).length;
        return h('div', { class: 'list-row', style: { padding: '0 6px 0 0' } },
          h('button', { class: 'list-row', type: 'button', style: { flex: '1', border: '0' }, onclick: () => { selectList(l.id); sheet.close(); } },
            h('span', { class: 'emoji', text: l.emoji }),
            h('span', { class: 'grow' },
              h('div', { class: 'title', text: l.name }),
              h('div', { class: 'sub', text: open ? `${open} offen` : 'alles erledigt' })),
            l.id === current?.id ? icon('check') : null),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': `${l.name} bearbeiten`, onclick: () => { sheet.close(); openListEditor(l); } }, icon('edit')));
      }));
      const sheet = openSheet({
        title: 'Eure Listen',
        body,
        footer: [h('button', { class: 'btn', type: 'button', onclick: () => { sheet.close(); openListEditor(null); } }, icon('plus'), 'Neue Liste')],
      });
    }

    function openListEditor(list) {
      const nameIn = h('input', { class: 'input', value: list?.name || '', maxlength: '40', placeholder: 'z. B. Drogerie, Baumarkt, Party' });
      let emoji = list?.emoji || '🛒';
      const pick = h('div', { class: 'emoji-pick' });
      const renderPick = () => pick.replaceChildren(...LIST_EMOJIS.map((e) => h('button', {
        type: 'button', 'aria-pressed': String(e === emoji), text: e, onclick: () => { emoji = e; renderPick(); },
      })));
      renderPick();
      const canDelete = list && activeLists().length > 1;
      const sheet = openSheet({
        title: list ? 'Liste bearbeiten' : 'Neue Liste',
        body: [h('label', { class: 'field' }, h('span', { text: 'Name' }), nameIn), h('div', { class: 'field' }, h('span', { text: 'Symbol' }), pick)],
        footer: [
          canDelete ? h('button', { class: 'btn danger', type: 'button', onclick: async () => {
            sheet.close();
            if (await confirmDialog(`Liste „${list.name}“ mit allen Artikeln löschen?`, { title: 'Liste löschen', ok: 'Löschen', danger: true })) {
              lists.patch(list.id, { deleted: true });
              if (trip?.listId === list.id) endTrip({ silent: true });
              if (currentListId === list.id) selectList(activeLists()[0]?.id);
            }
          } }, icon('trash'), 'Löschen') : null,
          h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
            const name = capitalize(nameIn.value.trim()) || 'Einkauf';
            if (list) lists.patch(list.id, { name, emoji });
            else {
              const row = lists.insert({ name, emoji, position: activeLists().length, category_order: [], learn_order: true, deleted: false });
              selectList(row.id);
            }
            sheet.close();
          } }),
        ],
      });
      if (!list) nameIn.focus();
    }

    // ---------- Fenster: Reihenfolge im Laden ----------
    function openOrderSheet() {
      const list = currentList();
      if (!list) return;
      let order = orderedCategories(list.category_order);
      const body = h('div', { class: 'list' });
      const move = (i, d) => { [order[i], order[i + d]] = [order[i + d], order[i]]; draw(); };
      const draw = () => body.replaceChildren(...order.map((id, i) => {
        const c = CATEGORY_BY_ID[id];
        return h('div', { class: 'order-row' },
          h('span', { class: 'emoji', text: c.emoji }),
          h('span', { class: 'grow', text: c.name }),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': `${c.name} nach oben`, disabled: i === 0, onclick: () => move(i, -1) }, icon('up')),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': `${c.name} nach unten`, disabled: i === order.length - 1, onclick: () => move(i, 1) }, icon('down')));
      }));
      draw();
      const learn = h('input', { type: 'checkbox', checked: list.learn_order !== false });
      const sheet = openSheet({
        title: `Reihenfolge: ${list.name}`,
        body: [
          h('p', { class: 'muted small', style: { margin: '0 0 12px' }, text: 'Sortiert die Abteilungen so, wie ihr durch den Laden lauft. Gilt nur für diese Liste.' }),
          h('label', { class: 'check-row' }, learn,
            h('span', {}, h('strong', { text: 'Beim Einkaufen mitlernen' }),
              h('span', { class: 'hint', text: 'Im Einkaufsmodus merkt sich die App, in welcher Reihenfolge ihr abhakt, und sortiert danach.' }))),
          body,
        ],
        footer: [
          h('button', { class: 'btn secondary', type: 'button', text: 'Standard', onclick: () => { order = orderedCategories([]); draw(); } }),
          h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
            lists.patch(list.id, { category_order: order, learn_order: learn.checked });
            sheet.close();
            toast('Reihenfolge gespeichert');
          } }),
        ],
      });
    }

    // ---------- Anzeige ----------
    // Zutaten des heutigen Abendessens bekommen den Lichtpunkt
    function tonightKeys() {
      const out = new Set();
      for (const e of plan.all()) {
        if (e.day !== todayISO() || !e.recipe_id) continue;
        for (const i of parsedIngredients(recipes.get(e.recipe_id))) out.add(norm(i.name));
      }
      return out;
    }
    let tonight = new Set();

    // Preise aus dem laufenden Prospekt (Bereich „Angebote“). Die Warenkunde lädt erst, wenn es einen gibt
    const leaflets = ctx.collection('leaflets');
    let deals = null;
    let dealsFrom = '';
    async function loadDeals() {
      const today = todayISO();
      const live = leaflets.all().filter((x) => x.valid_to >= today && x.offers?.length);
      const now = live.find((x) => x.valid_from <= today) || null;
      const next = live.find((x) => x.valid_from > today) || null;
      const key = JSON.stringify([now, next].map((l) => l && [l.id, l.version, l.offers.length]).concat(ctx.household.settings?.essen || null));
      if (key === dealsFrom) return;
      dealsFrom = key;
      deals = null;
      if (now || next) { try { deals = (await import('../angebote/vorlieben.js')).dealFinder(now?.offers || [], ctx.household.settings?.essen, next?.offers || []); } catch { /* geht auch ohne Preise */ } }
      render();
    }
    // Eure Coupons aus der REWE App (Bereich „Angebote“). Das Zuordnen lädt erst, wenn es gültige gibt
    let coupons = null;
    let couponLib = null;
    let couponsFrom = '';
    async function loadCoupons() {
      const raw = ctx.household.settings?.coupons;
      const today = todayISO();
      const key = JSON.stringify([today, raw || null]);
      if (key === couponsFrom) return;
      couponsFrom = key;
      let next = null;
      if (raw?.list?.some((c) => c.to >= today && !c.used)) { try { couponLib = await import('../angebote/coupons.js'); next = couponLib.couponFinder(couponLib.readCoupons(raw), today, me); } catch { /* geht auch ohne */ } }
      if (!next && !coupons) return;
      coupons = next?.count ? next : null;
      render();
    }
    const couponOf = (item, product = '') => coupons?.forItem(item.name, product) || null;
    const couponStore = async () => (await import('../angebote/speicher.js')).createCoupons(ctx);
    // Was passt zu diesem Einkauf? Coupons für Artikel auf der Liste und im Wagen, dazu die für den ganzen Einkauf
    function tripCoupons(all) {
      if (!coupons) return [];
      const here = all.filter((i) => !i.checked || (trip && Date.parse(i.updated_at) >= trip.startedAt));
      return [...new Set([...coupons.totals, ...here.map((i) => couponOf(i, infoOf(i).product)).filter(Boolean)])];
    }
    async function openTripCoupons(list) {
      const [{ openCoupons }, s] = await Promise.all([import('../angebote/coupon-blatt.js'), couponStore()]);
      openCoupons(s, { only: new Set(list.map((c) => c.id)), title: 'Coupons für diesen Einkauf', onSaved: loadCoupons });
    }
    // Nach dem Einkauf gelten einmalige, aktivierte Coupons für Gekauftes als eingelöst. Unter „Eure Coupons“ lässt sich das zurücknehmen
    function spendCoupons(bought) {
      const ids = new Set(bought.map((i) => couponOf(i, infoOf(i).product)).filter((c) => c && c.n === 1 && c.on === true).map((c) => c.id));
      if (ids.size) couponStore().then((s) => { s.saveCoupons((list) => list.map((c) => (ids.has(c.id) ? { ...c, used: todayISO() } : c))); loadCoupons(); });
      return ids.size;
    }

    // Menge, Marke und Preis zu einem Artikel: die notierte Marke, solange sie gilt, sonst das günstigste Angebot. others = weitere passende
    function infoOf(item) {
      const { rest, note } = readNote(item.spec);
      const plain = { rest, product: '', price: '', bonus: '', size: '', text: '', soon: false, others: 0 };
      if (!deals) return note ? { ...plain, product: note.product, price: note.price != null ? `${note.price.toFixed(2).replace('.', ',')} €` : '', text: note.product, soon: note.soon } : plain;
      const { list, current, soon } = deals.forItem(item.name, item.spec);
      return current ? { ...plain, ...current, rest, soon, others: list.length - 1 } : plain;
    }
    const moreText = (n) => `+${n} weitere`;
    // Andere Marke wählen. Sie steht danach in der Beschreibung und damit auf beiden Handys. Das günstigste gilt ohne Notiz, „ab Montag“ bleibt immer stehen
    async function openChoices(item) {
      if (!item || !deals) return;
      const { list, current, soon } = deals.forItem(item.name, item.spec);
      if (list.length < 2) return;
      const { openAuswahl } = await import('../angebote/auswahl.js');
      openAuswahl({ name: item.name, deals: list, current: current?.key, onPick: (d, cheapest) => {
        const before = items.get(item.id)?.spec || '';
        const plain = cheapest && !soon;
        const spec = withNote(before, plain ? '' : d.note);
        if (!plain && !readNote(spec).note) { toast('Die Beschreibung ist zu lang für eine Marke. Bitte kürzen.'); return; }
        if (spec !== before) patchItem(item.id, { spec });
        flash.add(item.id);
        render();
        toast(`${item.name}: ${d.product || d.name}`, spec !== before ? { actionLabel: 'Rückgängig', onAction: () => { patchItem(item.id, { spec: before }); render(); } } : {});
      } });
    }

    function tile(item, kind) {
      const { rest, product, price, bonus, soon, offer, others = 0 } = kind === 'active' ? infoOf(item) : { rest: readNote(item.spec).rest };
      const badge = soon ? '' : price || (bonus ? 'Bonus' : '');
      const cp = kind === 'active' ? couponOf(item, product) : null;
      const cpText = cp ? couponLib.couponLabel(cp, { item: item.name, offer }) : '';
      const who = kind === 'active' ? whoOf(item) : null;
      const isTonight = kind === 'active' && tonight.has(norm(item.name));
      const fresh = kind === 'active' && isNew(item);
      const count = kind === 'recent' && recentMode === 'often' && item.buy_count > 1 ? `${item.buy_count}× gekauft` : '';
      return h('button', {
        class: `tile ${kind}${flash.has(item.id) ? ' flash' : ''}${fresh ? ' is-new' : ''}${isTonight ? ' tonight' : ''}`, type: 'button', dataset: { id: item.id, kind, cat: item.category || 'sonstiges' },
        'aria-label': `${item.name}${rest ? `, ${rest}` : ''}${who ? `, von ${who.name}` : ''}${fresh ? ', neu' : ''}${isTonight ? ', für heute' : ''}${badge ? `, im Angebot${price ? ` für ${price}` : ' mit Bonus'}` : ''}${product ? `, ${soon ? 'ab Montag ' : ''}${product}` : ''}${others ? `, ${others} weitere ${others === 1 ? 'Marke' : 'Marken'} im Angebot` : ''}${cp ? `, ${cpText}` : ''}`,
        title: kind === 'active' ? 'Antippen = gekauft · lange drücken = bearbeiten' : 'Antippen = wieder auf die Liste',
      },
      who ? h('span', { class: 't-who', 'aria-hidden': 'true', text: who.initial }) : fresh ? h('span', { class: 't-new', 'aria-hidden': 'true' }) : null,
      badge ? h('span', { class: 't-deal', 'aria-hidden': 'true', text: badge }) : null,
      picture('t-emoji', item.name, item.emoji || CATEGORY_BY_ID[item.category]?.emoji || '🛍️'),
      h('span', { class: 't-name', text: item.name }),
      rest ? h('span', { class: 't-spec', text: rest }) : count ? h('span', { class: 't-spec', text: count }) : null,
      product || soon ? h('span', { class: 't-brand', text: soon ? `ab Montag: ${product || price || 'Bonus'}` : product }) : null,
      others ? h('span', { class: 't-more', text: moreText(others) }) : null,
      cp ? h('span', { class: 't-coupon', text: cpText }) : null);
    }

    function catTitle(catId) {
      const c = CATEGORY_BY_ID[catId] || CATEGORY_BY_ID.sonstiges;
      return h('div', { class: 'cat-title', dataset: { cat: c.id } }, h('span', { class: 'emoji', text: c.emoji }), c.name);
    }

    function renderSuggestions(all) {
      const parsed = parseEntry(query);
      const ov = overrideMap();
      const results = searchCatalog(parsed.name, { overrides: ov, history: history() });
      const typedKey = norm(parsed.name);
      suggestions = [];
      if (typedKey && !results.some((r) => r.key === typedKey)) {
        suggestions.push({ ...resolveItem(parsed.name, ov), name: parsed.name, key: typedKey, isNew: true });
      }
      suggestions.push(...results);
      const onList = new Map(all.filter((i) => !i.checked).map((i) => [norm(i.name), i]));
      content.replaceChildren(
        h('div', { class: 'tiles', style: { marginTop: '10px' } }, suggestions.map((s, idx) => {
          const there = onList.get(s.key);
          return h('button', {
            class: `tile suggest${s.isNew ? ' new-item' : ''}${there ? ' on-list' : ''}`, type: 'button',
            dataset: { id: String(idx), kind: 'suggest', cat: s.category || 'sonstiges' }, 'aria-label': `${s.name} hinzufügen`,
          },
          picture('t-emoji', s.name, s.emoji),
          h('span', { class: 't-name', text: s.name }),
          parsed.spec ? h('span', { class: 't-spec', text: parsed.spec }) : there && readNote(there.spec).rest ? h('span', { class: 't-spec', text: readNote(there.spec).rest }) : null,
          there ? h('span', { class: 't-mark' }, icon('check')) : null);
        })),
        h('p', { class: 'add-hint', text: parsed.spec
          ? `Menge/Notiz: „${parsed.spec}“`
          : 'Tipp: „eine Dose Mais“ oder „Milch, laktosefrei“ trägt Menge bzw. Notiz gleich mit ein. Ganze Rezepte einfach einfügen.' }));
    }

    function tripBar(all, active) {
      const done = all.filter((i) => i.checked && Date.parse(i.updated_at) >= trip.startedAt).length;
      const total = done + active.length;
      const pct = total ? Math.round((done / total) * 100) : 100;
      return h('div', { class: 'trip-bar', role: 'status' },
        h('div', { class: 'trip-row' },
          h('span', { class: 'emoji', text: active.length ? '🛒' : '🎉' }),
          h('strong', { text: active.length ? 'Einkauf läuft' : 'Alles im Wagen!' }),
          h('span', { class: 'grow trip-count', text: `${done} von ${total}` })),
        h('div', { class: 'trip-progress', role: 'progressbar', 'aria-label': 'Fortschritt', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(done) },
          h('span', { style: { width: `${pct}%` } })));
    }

    function shopperBanner(list) {
      if (!list.shopper_name || !list.shopping_since || inTrip(list)) return null;
      if (Date.now() - Date.parse(list.shopping_since) > SHOPPER_FRESH_MS) return null;
      return h('div', { class: 'shopper-note' },
        h('span', { class: 'emoji', text: '🛒' }),
        h('span', { text: `${list.shopper_name} kauft gerade ein – was du jetzt einträgst, sieht ${list.shopper_name} sofort.` }));
    }

    function render() {
      const list = currentList();
      listEmoji.textContent = list?.emoji || '🛒';
      listLabel.textContent = list?.name || 'Einkaufsliste';
      const waiting = lists.pendingCount + items.pendingCount + overrides.pendingCount;
      const offline = !navigator.onLine || [lists, items, overrides].some((c) => c.online === false);
      syncNote.hidden = !(waiting && offline);
      syncText.textContent = `${waiting} warten`;
      const shopping = inTrip(list);
      tripLabel.textContent = shopping ? 'Fertig' : 'Einkaufen';
      tripBtn.classList.toggle('active', shopping);
      tripBtn.setAttribute('aria-label', shopping ? 'Einkauf beenden' : 'Einkaufsmodus starten');
      const all = list ? listItems(list.id) : [];
      const active = all.filter((i) => !i.checked);
      ctx.setBadge('einkauf', active.length);
      window.ZuhauseTheme?.force(visible && shopping && window.ZuhauseTheme.get().shopLight ? 'light' : null);
      if (!visible) return;
      if (list && seenFor !== list.id) loadSeen(list.id);
      if (!list) {
        content.replaceChildren(h('div', { class: 'empty' },
          h('div', { class: 'big', text: '🛒' }),
          h('strong', { text: lists.serverLoaded ? 'Noch keine Liste' : 'Liste wird geladen …' })));
        return;
      }
      if (query.trim()) { renderSuggestions(all); return; }
      suggestions = [];
      const mine = shopping ? tripCoupons(all) : [];
      const todo = mine.filter((c) => c.on !== true).length;
      const parts = [shopperBanner(list), shopping ? tripBar(all, active) : null,
        todo ? h('button', { class: 'coupon-note', type: 'button', onclick: () => openTripCoupons(mine) }, icon('barcode'), h('span', { class: 'grow', text: `${todo} ${todo === 1 ? 'Coupon' : 'Coupons'} in der REWE App noch aktivieren` })) : null];
      if (!active.length) {
        parts.push(h('div', { class: 'empty' },
          h('div', { class: 'big', text: '🎉' }),
          h('strong', { text: 'Alles erledigt' }),
          h('span', { text: shopping ? 'Alles im Wagen – ab zur Kasse!' : 'Oben eintippen, was ihr braucht.' }),
          shopping ? h('button', { class: 'btn', type: 'button', style: { marginTop: '10px' }, onclick: () => endTrip() }, icon('check'), 'Einkauf beenden') : null));
      } else {
        tonight = tonightKeys();
        const groups = new Map();
        for (const it of active) {
          const cat = CATEGORY_BY_ID[it.category] ? it.category : 'sonstiges';
          if (!groups.has(cat)) groups.set(cat, []);
          groups.get(cat).push(it);
        }
        const cards = [];
        const order = [];
        for (const catId of orderedCategories(list.category_order)) {
          const group = groups.get(catId);
          if (!group) continue;
          order.push(...group.sort(byName));
          cards.push(catTitle(catId), h('div', { class: 'tiles' }, group.map((i) => tile(i, 'active'))));
        }
        // Im Laden: der nächste Artikel groß, ein Knopf für den Daumen
        if (shopping) {
          const now = order.find((i) => !skipped.has(i.id)) || order[0];
          const nowInfo = infoOf(now);
          const nowCoupon = couponOf(now, nowInfo.product);
          parts.push(h('div', { class: 'now' },
            h('div', { class: 'now-item' }, h('span', { class: 'hint', text: (CATEGORY_BY_ID[now.category] || CATEGORY_BY_ID.sonstiges).name }), h('strong', { text: now.name }), nowInfo.rest ? h('span', { class: 'q', text: nowInfo.rest }) : null,
              nowInfo.product || nowInfo.price ? h('span', { class: 'now-deal' }, nowInfo.product ? h('b', { text: nowInfo.product }) : null, h('span', { text: [nowInfo.soon ? 'erst ab Montag' : 'Im Angebot', nowInfo.size, nowInfo.price, nowInfo.bonus ? `${nowInfo.bonus} Bonus` : ''].filter(Boolean).join(' · ').replace(/ (€|Bonus)/g, '\u00a0$1') })) : null,
              nowInfo.others ? h('button', { class: 'chip-btn now-more', type: 'button', onclick: () => openChoices(now) }, nowInfo.others === 1 ? 'Noch eine Marke im Angebot' : `Noch ${nowInfo.others} Marken im Angebot`, icon('down')) : null,
              nowCoupon ? h('button', { class: 'now-coupon', type: 'button', onclick: () => openTripCoupons([nowCoupon]) }, h('b', { text: couponLib.couponLabel(nowCoupon, { item: now.name, offer: nowInfo.offer }) }), h('span', { text: `Aus der REWE App${nowCoupon.by && nowCoupon.by !== me ? ` von ${memberName(nowCoupon.by)}` : ''}, ${nowCoupon.on === true ? 'aktiviert' : 'noch aktivieren'}` })) : null),
            h('button', { class: 'now-btn', type: 'button', onclick: () => { skipped.delete(now.id); checkItem(now.id); } }, 'Im Wagen'),
            order.length > 1 ? h('button', { class: 'now-skip', type: 'button', onclick: () => { if (skipped.size >= order.length - 1) skipped.clear(); skipped.add(now.id); render(); } }, 'Später oder gibt es nicht') : null));
        }
        parts.push(h('div', { class: 'shop-card' }, cards));
        if (order.some((i) => tonight.has(norm(i.name)))) parts.push(h('p', { class: 'tonight-hint', text: 'für heute' }));
      }
      const often = recentMode === 'often';
      const recent = all.filter((i) => i.checked)
        .sort((a, b) => (often ? (b.buy_count || 0) - (a.buy_count || 0) : 0) || String(b.updated_at).localeCompare(String(a.updated_at)))
        .slice(0, RECENT_LIMIT);
      if (recent.length && !shopping) {
        const modeBtn = (mode, label) => h('button', { type: 'button', 'aria-pressed': String(recentMode === mode), text: label, onclick: () => {
          recentMode = mode;
          store.set('zuhause:recentMode', mode);
          render();
        } });
        parts.push(
          h('div', { class: 'cat-title recent-head', style: { marginTop: '30px' } },
            h('span', { class: 'emoji', text: often ? '⭐' : '🕘' }),
            h('span', { class: 'grow', text: often ? 'Oft gekauft' : 'Zuletzt gekauft' }),
            h('span', { class: 'seg-mini', role: 'group', 'aria-label': 'Sortierung' }, modeBtn('recent', 'Zuletzt'), modeBtn('often', 'Oft'))),
          h('div', { class: 'tiles' }, recent.map((i) => tile(i, 'recent'))),
          h('button', { class: 'btn ghost small', type: 'button', style: { marginTop: '12px' }, text: 'Zuletzt gekauft leeren', onclick: clearRecent }));
      }
      content.replaceChildren(...parts.filter(Boolean));
      flash.clear();
    }

    // ---------- Start ----------
    const unsubs = [lists, items, overrides, plan, recipes].map((c) => c.subscribe(render));
    unsubs.push(leaflets.subscribe(loadDeals));
    unsubs.push(ctx.onHouseholdChange(() => { loadDeals(); loadCoupons(); }));
    window.addEventListener('online', render);
    window.addEventListener('offline', render);
    const onVisibility = () => { if (document.visibilityState === 'hidden' && visible) markSeen(); };
    document.addEventListener('visibilitychange', onVisibility);
    const timer = setInterval(() => { if (visible && (trip || currentList()?.shopper_name)) render(); }, 60000);
    render();
    loadCoupons();
    await Promise.all(['shopping_lists', 'shopping_items', 'catalog_overrides'].map((t) => ctx.collectionReady(t)));
    if (lists.serverLoaded && activeLists().length === 0) {
      lists.insert({ name: 'Einkauf', emoji: '🛒', position: 0, category_order: [], learn_order: true, deleted: false });
    }
    // Vergessener Einkauf von gestern? Still beenden.
    if (trip && (Date.now() - trip.startedAt > TRIP_STALE_MS || !lists.get(trip.listId) || lists.get(trip.listId).deleted)) endTrip({ silent: true });
    if (trip) wake.on();
    render();

    return {
      show(params) { visible = true; loadSeen(currentList()?.id); render(); loadDeals(); loadCoupons(); takeHandoff(params); },
      hide() { markSeen(); visible = false; window.ZuhauseTheme?.force(null); stopListening?.(); },
      destroy() {
        markSeen();
        stopListening?.();
        wake.destroy();
        clearInterval(timer);
        unsubs.forEach((u) => u());
        window.removeEventListener('online', render);
        window.removeEventListener('offline', render);
        document.removeEventListener('visibilitychange', onVisibility);
      },
    };
  },
};
