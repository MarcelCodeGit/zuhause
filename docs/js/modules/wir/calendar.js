// Gemeinsamer Kalender: Termine und Müllabholungen, Serien, Foto-Import, Erinnerungen je Müllart
import { h, icon, toast, openSheet, confirmDialog, todayISO, fill } from '../../ui.js';
import { getPushState, enablePush } from '../../push.js';
import {
  WASTE, WASTE_ORDER, REPEAT, seriesDates, uuid, monthLabel, addMonthsISO, addDaysISO, dateOf, isoOf,
} from './common.js';
import { parseWastePlan, recognize } from './ocr.js';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function calendarView(w) {
  const t = dateOf(todayISO());
  let year = t.getFullYear();
  let month = t.getMonth();
  let selected = todayISO();
  const el = h('div', { class: 'cal' });

  const titleOf = (e) => (e.kind === 'muell' ? (WASTE[e.waste]?.label || 'Müll') : e.title || 'Termin');
  const byDay = () => {
    const map = new Map();
    for (const e of w.events.all()) {
      if (!map.has(e.day)) map.set(e.day, []);
      map.get(e.day).push(e);
    }
    for (const list of map.values()) list.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'muell' ? -1 : 1) || String(a.time || '').localeCompare(String(b.time || '')));
    return map;
  };

  function draw() {
    const map = byDay();
    const first = new Date(year, month, 1, 12);
    const start = isoOf(new Date(year, month, 1 - ((first.getDay() + 6) % 7), 12));
    const today = todayISO();
    const cells = Array.from({ length: 42 }, (_, i) => addDaysISO(start, i));
    const rows = cells[35].slice(5, 7) === String(month + 1).padStart(2, '0') ? 6 : 5;
    const sel = map.get(selected) || [];
    const upcoming = [...map.entries()].filter(([d]) => d >= today).sort((a, b) => a[0].localeCompare(b[0])).slice(0, 8);

    fill(el,
      h('div', { class: 'cal-actions' },
        h('button', { class: 'btn small', type: 'button', onclick: () => openEditor({ day: selected }) }, icon('plus'), 'Termin'),
        h('button', { class: 'btn small secondary', type: 'button', onclick: openPhotoImport }, icon('camera'), 'Müllplan-Foto'),
        h('button', { class: 'icon-btn filled', type: 'button', 'aria-label': 'Erinnerungen', title: 'Erinnerungen', onclick: openReminders }, icon('bell'))),
      h('div', { class: 'card cal-card' },
        h('div', { class: 'week-nav cal-nav' },
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Monat davor', onclick: () => { shift(-1); } }, icon('right', 'icon flip')),
          h('strong', { class: 'grow', text: monthLabel(year, month) }),
          (year !== t.getFullYear() || month !== t.getMonth()) ? h('button', { class: 'btn small secondary', type: 'button', text: 'Heute', onclick: () => { year = t.getFullYear(); month = t.getMonth(); selected = today; draw(); } }) : null,
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Monat danach', onclick: () => { shift(1); } }, icon('right'))),
        h('div', { class: 'cal-grid', role: 'grid' },
          WEEKDAYS.map((d) => h('div', { class: 'cal-wd', text: d })),
          cells.slice(0, rows * 7).map((d) => {
            const evs = map.get(d) || [];
            const inMonth = Number(d.slice(5, 7)) === month + 1;
            const wastes = [...new Set(evs.filter((e) => e.kind === 'muell').map((e) => e.waste))];
            const others = evs.filter((e) => e.kind !== 'muell').length;
            return h('button', {
              class: `cal-day${inMonth ? '' : ' out'}${d === today ? ' today' : ''}${d === selected ? ' sel' : ''}`,
              type: 'button', 'aria-label': `${dateOf(d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}${evs.length ? `, ${evs.map(titleOf).join(', ')}` : ''}`,
              onclick: () => { selected = d; if (!inMonth) { year = Number(d.slice(0, 4)); month = Number(d.slice(5, 7)) - 1; } draw(); },
            },
            h('span', { class: 'cal-num', text: String(Number(d.slice(8))) }),
            h('span', { class: 'cal-dots' },
              wastes.slice(0, 3).map((x) => h('i', { style: { background: WASTE[x]?.color || '#999' } })),
              others ? h('i', { class: 'ev' }) : null));
          })),
        h('div', { class: 'cal-legend' }, WASTE_ORDER.filter((x) => w.events.all().some((e) => e.waste === x)).map((x) =>
          h('span', {}, h('i', { style: { background: WASTE[x].color } }), WASTE[x].short)))),
      h('div', { class: 'section-title' }, dateOf(selected).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })),
      sel.length ? h('div', { class: 'list' }, sel.map(eventRow)) : h('div', { class: 'cal-empty' },
        h('span', { text: 'Nichts eingetragen.' }),
        h('button', { class: 'link-btn', type: 'button', text: 'Termin hinzufügen', onclick: () => openEditor({ day: selected }) })),
      h('div', { class: 'section-title', text: 'Als Nächstes' }),
      upcoming.length ? h('div', { class: 'list' }, upcoming.flatMap(([, evs]) => evs.map((e) => eventRow(e, true))))
        : h('div', { class: 'empty' }, h('div', { class: 'big', text: '🗓️' }), h('strong', { text: 'Noch leer' }),
          h('span', { text: 'Fotografiert euren Abfuhrkalender oder legt Termine als Serie an, z. B. „Restmüll alle 2 Wochen“.' })),
    );
  }

  function shift(n) {
    const d = new Date(year, month + n, 1, 12);
    year = d.getFullYear(); month = d.getMonth();
    draw();
  }

  function eventRow(e, withDate = false) {
    const wst = e.kind === 'muell' ? WASTE[e.waste] : null;
    const rel = relDay(e.day);
    return h('button', { class: 'list-row cal-row', type: 'button', onclick: () => openEvent(e) },
      h('span', { class: 'cal-badge', style: wst ? { background: `${wst.color}22`, color: wst.color } : {} }, wst ? h('span', { class: 'emoji', text: wst.emoji }) : icon('calendar')),
      h('span', { class: 'grow' },
        h('div', { class: 'title', text: titleOf(e) }),
        h('div', { class: 'sub' }, [withDate ? rel : null, e.time ? `${e.time} Uhr` : null, e.series_id ? 'Serie' : null, e.note || null].filter(Boolean).join(' · ') || (wst ? 'Abholung' : ''))),
      icon('right'));
  }

  function relDay(iso) {
    const diff = Math.round((dateOf(iso) - dateOf(todayISO())) / 864e5);
    if (diff === 0) return 'Heute';
    if (diff === 1) return 'Morgen';
    return dateOf(iso).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
  }

  // ---------- Termin ansehen / löschen ----------
  function openEvent(e) {
    const series = e.series_id ? w.events.all().filter((x) => x.series_id === e.series_id).sort((a, b) => a.day.localeCompare(b.day)) : [];
    const later = series.filter((x) => x.day >= e.day);
    const row = (name, title, sub, fn, danger) => h('button', { class: 'list-row', type: 'button', onclick: async () => { await fn(); } },
      h('span', { class: `menu-ic${danger ? ' danger' : ''}` }, icon(name)),
      h('span', { class: 'grow' }, h('div', { class: 'title', text: title }), sub ? h('div', { class: 'sub', text: sub }) : null));
    const sheet = openSheet({
      title: titleOf(e),
      body: [
        h('p', { class: 'hint', style: { marginTop: 0 }, text: [dateOf(e.day).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), e.time ? `${e.time} Uhr` : null].filter(Boolean).join(' · ') }),
        e.note ? h('p', { style: { whiteSpace: 'pre-line', overflowWrap: 'anywhere' } }, e.note.split(/(https:\/\/\S+)/).map((t, i) => (i % 2 ? h('a', { href: t, target: '_blank', rel: 'noopener noreferrer', text: `Zu ${t.split('/')[2].replace(/^www\./, '')}` }) : t))) : null,
        series.length > 1 ? h('p', { class: 'hint', text: `Teil einer Serie mit ${series.length} Terminen (${dateOf(series[0].day).toLocaleDateString('de-DE')} – ${dateOf(series[series.length - 1].day).toLocaleDateString('de-DE')}).` }) : null,
        h('div', { class: 'list' },
          row('edit', 'Bearbeiten', 'Nur dieser Termin', () => { sheet.close(); openEditor(e); }),
          row('trash', 'Diesen Termin löschen', '', () => { w.events.remove(e.id); sheet.close(); undoToast([e]); }, true),
          series.length > 1 && later.length > 1 ? row('trash', `Ab hier löschen (${later.length})`, 'Diesen und alle späteren der Serie', async () => {
            sheet.close(); later.forEach((x) => w.events.remove(x.id)); undoToast(later);
          }, true) : null,
          series.length > 1 ? row('trash', `Ganze Serie löschen (${series.length})`, e.kind === 'muell' ? `z. B. wenn jemand anderes den ${WASTE[e.waste]?.label || 'Müll'} rausbringt` : '', async () => {
            if (!await confirmDialog(`Alle ${series.length} Termine dieser Serie löschen?`, { ok: 'Löschen', danger: true })) return;
            sheet.close(); series.forEach((x) => w.events.remove(x.id)); undoToast(series);
          }, true) : null),
      ],
    });
  }

  function undoToast(list) {
    toast(list.length === 1 ? 'Termin gelöscht' : `${list.length} Termine gelöscht`, {
      actionLabel: 'Rückgängig', duration: 6000,
      onAction: () => list.forEach(({ id: _i, created_at: _c, updated_at: _u, ...rest }) => w.events.insert(rest)),
    });
  }

  // ---------- Termin / Serie anlegen ----------
  function openEditor(base = {}) {
    const editing = Boolean(base.id);
    let kind = base.kind || 'termin';
    let waste = base.waste || 'rest';
    let repeat = 'none';
    const titleIn = h('input', { class: 'input', value: base.title || '', maxlength: '120', placeholder: 'z. B. Zahnarzt, Geburtstag Mama' });
    const dayIn = h('input', { class: 'input', type: 'date', value: base.day || todayISO() });
    const timeIn = h('input', { class: 'input', type: 'time', value: base.time || '' });
    const untilIn = h('input', { class: 'input', type: 'date', value: addMonthsISO(base.day || todayISO(), 12) });
    const noteIn = h('input', { class: 'input', value: base.note || '', maxlength: '300', placeholder: 'optional' });
    const kindSeg = h('div', { class: 'segmented' });
    const wasteGrid = h('div', { class: 'waste-grid' });
    const repSeg = h('div', { class: 'segmented compact' });
    const titleField = h('label', { class: 'field' }, h('span', { text: 'Was?' }), titleIn);
    const timeField = h('label', { class: 'field' }, h('span', { text: 'Uhrzeit' }), timeIn);
    const repFields = h('div');
    const count = h('p', { class: 'hint' });
    const draw = () => {
      fill(kindSeg, [['termin', '📅 Termin'], ['muell', '🗑️ Müllabholung']].map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(id === kind), text: label, onclick: () => { kind = id; if (kind === 'muell' && repeat === 'none' && !editing) repeat = 'w2'; draw(); } })));
      fill(wasteGrid, WASTE_ORDER.map((x) => h('button', { type: 'button', 'aria-pressed': String(x === waste), style: { '--wc': WASTE[x].color }, onclick: () => { waste = x; draw(); } },
        h('span', { class: 'emoji', text: WASTE[x].emoji }), WASTE[x].label)));
      wasteGrid.hidden = kind !== 'muell';
      titleField.hidden = kind === 'muell';
      timeField.hidden = kind === 'muell';
      fill(repSeg, REPEAT.map((r) => h('button', { type: 'button', 'aria-pressed': String(r.id === repeat), text: r.label, onclick: () => { repeat = r.id; draw(); } })));
      repFields.hidden = repeat === 'none';
      const n = repeat === 'none' ? 1 : seriesDates(dayIn.value || todayISO(), repeat, untilIn.value || dayIn.value).length;
      count.textContent = repeat === 'none' ? '' : `${n} ${n === 1 ? 'Termin' : 'Termine'} werden angelegt${n >= 120 ? ' (höchstens 120)' : ''}.`;
    };
    dayIn.addEventListener('change', draw);
    untilIn.addEventListener('change', draw);
    const sheet = openSheet({
      title: editing ? 'Termin bearbeiten' : 'Neuer Termin',
      body: [
        kindSeg, h('div', { style: { height: '14px' } }),
        wasteGrid,
        titleField,
        h('div', { class: 'row' }, h('label', { class: 'field' }, h('span', { text: editing ? 'Datum' : 'Erster Termin' }), dayIn), timeField),
        editing ? null : h('div', { class: 'field' }, h('span', { text: 'Wiederholen' }), repSeg),
        editing ? null : h('div', {}, repFields),
        h('label', { class: 'field' }, h('span', { text: 'Notiz' }), noteIn),
      ],
      footer: [
        h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
        h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: save }),
      ],
    });
    repFields.append(h('label', { class: 'field' }, h('span', { text: 'Bis einschließlich' }), untilIn), count);
    draw();
    if (!editing && kind === 'termin') titleIn.focus();

    function save() {
      const day = dayIn.value;
      if (!day) { toast('Bitte ein Datum wählen.'); return; }
      const title = kind === 'muell' ? '' : titleIn.value.trim().slice(0, 120);
      if (kind === 'termin' && !title) { toast('Bitte eintragen, was ansteht.'); titleIn.focus(); return; }
      const data = { kind, waste: kind === 'muell' ? waste : null, title, time: timeIn.value || null, note: noteIn.value.trim().slice(0, 300) };
      if (editing) {
        w.events.patch(base.id, { ...data, day });
        sheet.close();
        toast('Gespeichert');
        return;
      }
      const until = untilIn.value || day;
      if (repeat !== 'none' && until < day) { toast('„Bis“ liegt vor dem ersten Termin.'); return; }
      const days = seriesDates(day, repeat, until);
      const series_id = days.length > 1 ? uuid() : null;
      for (const d of days) w.events.insert({ ...data, day: d, series_id });
      sheet.close();
      selected = day; year = Number(day.slice(0, 4)); month = Number(day.slice(5, 7)) - 1;
      draw();
      toast(days.length > 1 ? `${days.length} Termine eingetragen` : 'Termin eingetragen');
    }
  }

  // ---------- Foto vom Abfuhrkalender ----------
  function openPhotoImport() {
    const fileIn = h('input', { type: 'file', accept: 'image/*', hidden: true });
    const status = h('div', { class: 'ocr-status', hidden: true });
    const sheet = openSheet({
      title: 'Müllplan fotografieren',
      body: [
        h('div', { class: 'ocr-intro' },
          h('div', { class: 'big-emoji', text: '📸' }),
          h('p', { text: 'Fotografiert den ausgedruckten Abfuhrkalender – möglichst gerade, hell und ohne Schatten. Ein Foto pro Seite. Die Texterkennung läuft auf eurem Gerät, das Bild wird nicht hochgeladen.' }),
          h('p', { class: 'hint', text: 'Danach seht ihr alle erkannten Termine und könnt sie prüfen, ändern oder abwählen. Fehlt eine Art (z. B. Glas), lässt sie sich mit „Termin → Müllabholung“ als Serie ergänzen.' })),
        status, fileIn,
      ],
      footer: [
        h('button', { class: 'btn secondary', type: 'button', onclick: () => { sheet.close(); openPasteImport(); } }, icon('paste'), 'Liste einfügen'),
        h('button', { class: 'btn', type: 'button', onclick: () => fileIn.click() }, icon('camera'), 'Foto wählen'),
      ],
    });
    fileIn.addEventListener('change', async () => {
      const file = fileIn.files?.[0];
      if (!file) return;
      status.hidden = false;
      fill(status, h('div', { class: 'spinner' }), h('span', { text: 'Text wird erkannt … (beim ersten Mal ca. 20 Sekunden)' }));
      try {
        const text = await recognize(file, (p) => { status.lastChild.textContent = `Text wird erkannt … ${p} %`; });
        const found = parseWastePlan(text);
        sheet.close();
        if (!found.length) {
          openSheet({ title: 'Keine Termine erkannt', body: [
            h('p', { text: 'Auf dem Foto wurden keine Daten gefunden. Versucht es mit einem schärferen, geraden Foto – oder legt die Abholungen als Serie an (meist alle 2 oder 4 Wochen).' }),
            h('details', { class: 'hint-box' }, h('summary', { text: 'Erkannter Text' }), h('pre', { class: 'ocr-text', text: text.slice(0, 3000) || '—' })),
          ] });
          return;
        }
        reviewImport(found);
      } catch (e) {
        fill(status, h('span', { class: 'form-error', text: e.message || 'Das hat nicht geklappt.' }));
      }
    });
  }

  function openPasteImport() {
    const area = h('textarea', { class: 'input', rows: '9', placeholder: 'Restmüll: 04.01. 18.01. 01.02.2027\nBiotonne: 14.01. 28.01.2027\nGelber Sack: …' });
    const sheet = openSheet({
      title: 'Liste einfügen',
      body: [
        h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Pro Zeile eine Müllart und ihre Daten – z. B. aus einer E-Mail, PDF oder Website kopiert. Danach könnt ihr alles prüfen.' }),
        area,
      ],
      footer: [
        h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
        h('button', { class: 'btn', type: 'button', text: 'Erkennen', onclick: () => {
          const found = parseWastePlan(area.value);
          if (!found.length) { toast('Keine Daten gefunden.'); return; }
          sheet.close();
          reviewImport(found);
        } }),
      ],
    });
    area.focus();
  }

  function reviewImport(found) {
    const existing = new Set(w.events.all().filter((e) => e.kind === 'muell').map((e) => `${e.day}|${e.waste}`));
    const rows = found.map((f) => ({ ...f, on: Boolean(f.waste) && !existing.has(`${f.day}|${f.waste}`), dup: existing.has(`${f.day}|${f.waste}`) }));
    const list = h('div', { class: 'bulk-list' });
    const btn = h('button', { class: 'btn', type: 'button' });
    const draw = () => {
      fill(list, rows.map((r, i) => {
        const box = h('input', { type: 'checkbox', checked: r.on, 'aria-label': `${r.day} übernehmen` });
        box.addEventListener('change', () => { r.on = box.checked; upd(); row.classList.toggle('off', !r.on); });
        const sel = h('select', { class: 'input ocr-type', 'aria-label': 'Müllart' },
          h('option', { value: '', text: '– Art wählen –' }),
          WASTE_ORDER.map((x) => h('option', { value: x, text: `${WASTE[x].label}`, selected: r.waste === x })));
        sel.addEventListener('change', () => { r.waste = sel.value || null; if (r.waste) { r.on = true; box.checked = true; row.classList.remove('off'); } upd(); });
        const row = h('label', { class: `bulk-row${r.on ? '' : ' off'}`, dataset: { i: String(i) } }, box,
          h('span', { class: 'grow' }, h('span', { class: 'b-name', text: dateOf(r.day).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) }),
            r.dup ? h('span', { class: 'b-spec', text: 'schon im Kalender' }) : null),
          sel);
        return row;
      }));
      upd();
    };
    const upd = () => {
      const n = rows.filter((r) => r.on && r.waste).length;
      btn.textContent = n ? `${n} Termine übernehmen` : 'Übernehmen';
      btn.disabled = !n;
    };
    const counts = WASTE_ORDER.map((x) => [x, rows.filter((r) => r.waste === x).length]).filter(([, n]) => n);
    const sheet = openSheet({
      title: `${rows.length} Termine erkannt`, wide: true,
      body: [
        h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Bitte kurz prüfen. Ohne erkannte Art ist ein Termin abgewählt – Art auswählen, dann wird er übernommen.' }),
        counts.length ? h('div', { class: 'cal-legend', style: { margin: '0 0 12px' } }, counts.map(([x, n]) => h('span', {}, h('i', { style: { background: WASTE[x].color } }), `${WASTE[x].short}: ${n}`))) : null,
        h('div', { class: 'row', style: { flexWrap: 'wrap', marginBottom: '8px' } },
          WASTE_ORDER.filter((x) => rows.some((r) => r.waste === x)).map((x) => h('button', { class: 'chip-btn small ghost', type: 'button', onclick: () => {
            const all = rows.filter((r) => r.waste === x);
            const on = !all.every((r) => r.on);
            all.forEach((r) => { r.on = on && !r.dup; });
            draw();
          } }, `${WASTE[x].short} an/aus`))),
        list,
      ],
      footer: [h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }), btn],
    });
    btn.onclick = () => {
      const chosen = rows.filter((r) => r.on && r.waste);
      // eine Serie pro Müllart → später gemeinsam löschbar
      const ids = {};
      for (const r of chosen) {
        ids[r.waste] ||= uuid();
        w.events.insert({ kind: 'muell', waste: r.waste, title: '', day: r.day, time: null, note: '', series_id: ids[r.waste] });
      }
      sheet.close();
      toast(`${chosen.length} Abholungen eingetragen`, { actionLabel: 'Erinnerungen', onAction: openReminders });
    };
    draw();
  }

  // ---------- Erinnerungen ----------
  async function openReminders() {
    const prefs = { ...(w.mySettings()?.settings?.push?.muell || {}) };
    const termine = w.mySettings()?.settings?.push?.termine === true;
    let push = 'unsupported';
    try { push = await getPushState(w.ctx.config); } catch { /* egal */ }
    const demo = w.ctx.backend.mode === 'demo';
    const switches = WASTE_ORDER.map((x) => {
      const sw = h('input', { type: 'checkbox', class: 'switch', checked: Boolean(prefs[x]), 'aria-label': `Erinnerung ${WASTE[x].label}` });
      sw.addEventListener('change', () => { prefs[x] = sw.checked; });
      return h('label', { class: 'list-row' }, h('span', { class: 'cal-badge', style: { background: `${WASTE[x].color}22` } }, h('span', { class: 'emoji', text: WASTE[x].emoji })),
        h('span', { class: 'grow title', text: WASTE[x].label }), sw);
    });
    const termSw = h('input', { type: 'checkbox', class: 'switch', checked: termine, 'aria-label': 'Erinnerung an Termine' });
    const sheet = openSheet({
      title: 'Erinnerungen',
      body: [
        h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Am Vorabend gegen 19–20 Uhr kommt eine Push-Nachricht, z. B. „Morgen: Gelber Sack“. Die Schalter gelten nur für dich – deine Partnerin stellt ihre eigenen ein.' }),
        push !== 'enabled' && !demo ? h('div', { class: 'banner warn', style: { margin: '0 0 14px' } }, h('span', { text: push === 'off' ? 'Auf diesem Gerät sind Benachrichtigungen noch aus.' : 'Dieses Gerät kann (noch) keine Push-Nachrichten – auf dem iPhone die App erst zum Home-Bildschirm hinzufügen.' }),
          push === 'off' ? h('button', { class: 'btn small', type: 'button', text: 'Einschalten', onclick: async (e) => {
            e.currentTarget.disabled = true;
            try { await enablePush(w.ctx.backend, w.ctx.household, w.ctx.config); toast('Benachrichtigungen sind an'); e.currentTarget.closest('.banner').remove(); } catch (err) { toast(err.message); e.currentTarget.disabled = false; }
          } }) : null) : null,
        h('div', { class: 'list' }, switches),
        h('div', { class: 'section-title', text: 'Termine' }),
        h('div', { class: 'list' }, h('label', { class: 'list-row' }, h('span', { class: 'cal-badge' }, icon('calendar')), h('span', { class: 'grow' }, h('div', { class: 'title', text: 'Andere Termine' }), h('div', { class: 'sub', text: 'Am Vorabend an alles erinnern, was nicht Müll ist' })), termSw)),
      ],
      footer: [h('button', { class: 'btn block', type: 'button', text: 'Speichern', onclick: () => {
        const cur = w.mySettings()?.settings?.push || {};
        w.saveSettings({ push: { ...cur, muell: prefs, termine: termSw.checked } });
        sheet.close();
      } })],
    });
  }

  return { el, draw };
}
