// Formular: Preiswächter anlegen oder bearbeiten
import { h, icon, toast, openSheet, todayISO, nightsBetween } from '../../ui.js';
import { AIRPORTS, AIRPORT_NAME, HOME_AIRPORTS, cleanCodes, codesValid, placeLabel, toCodes } from './airports.js';
import {
  KINDS, SOURCES, DEFAULT_SOURCES, INTERVALS, FREE_SEARCHES, WORKER_EVERY_H, STOPS, RATINGS, DURATIONS, INTERESTS,
  MAX_HOURS, FROM_HOURS, TO_HOURS, sourcesOf, checksPerMonth, searchesPerMonth, monthChoices, lastDayOfMonth, monthText, clampInt,
  NEW_KINDS, NIGHTS, BAGS, isStay, MAX_SPAN, flexPlan, PRECISION, PLAN_LIMIT, STOPS_ORDER, checkedChoices, flightTitle,
} from './common.js';

// existing: Wächter zum Bearbeiten · template: Wächter als Vorlage für einen neuen (ohne Daten) · prefill: nur Start und Ziel (von der Weltkarte)
export function openWatchForm({ watches, existing = null, template = null, prefill = null, onSaved }) {
  const base = existing || template;
  let kind = base?.kind || 'flight';
  const p = { ...(base?.params || prefill || {}) };
  if (template) { delete p.bucket; delete p.outbound; delete p.return; delete p.checkin; delete p.checkout; delete p.ym; delete p.until; delete p.flex; }
  // Neue Wächter: Flug oder „Überall hin“. Unterkünfte nur noch beim Bearbeiten alter Wächter.
  if (!base && isStay(kind)) kind = 'flight';
  const kindChoices = Object.keys(KINDS).filter((k) => NEW_KINDS.includes(k) || (base && k === base.kind));
  const dl = document.getElementById('dl-airports') || document.body.appendChild(
    h('datalist', { id: 'dl-airports' }, AIRPORTS.map(([code, name]) => h('option', { value: code, label: `${code} – ${name}` }))));
  void dl;

  const field = (label, inputEl, hint) => h('label', { class: 'field' }, h('span', { text: label }), inputEl, hint ? h('span', { class: 'hint', text: hint }) : null);
  const num = (value, min, max) => h('input', { class: 'input', type: 'number', inputmode: 'numeric', min: String(min), max: String(max), value: String(value) });
  const select = (options, value) => h('select', { class: 'input' }, options.map(([v, label]) => h('option', { value: String(v), text: label, selected: String(v) === String(value) })));
  const check = (checked, label, hint) => {
    const box = h('input', { type: 'checkbox', checked: Boolean(checked) });
    const el = h('label', { class: 'check-row' }, box, h('span', {}, h('strong', { text: label }), hint ? h('span', { class: 'hint', text: hint }) : null));
    return { el, get value() { return box.checked; } };
  };
  const segmented = (options, value, onChange) => {
    let current = value;
    const wrap = h('div', { class: 'segmented', role: 'group' });
    const draw = () => wrap.replaceChildren(...options.map(([v, label]) => h('button', {
      type: 'button', 'aria-pressed': String(v === current), text: label, onclick: () => { current = v; draw(); onChange?.(v); },
    })));
    draw();
    return { el: wrap, get value() { return current; } };
  };
  // Heimatflughäfen als Schnellwahl: tippen = dazu/weg, weitere Codes stehen im Feld darunter
  const homeChips = (input) => {
    const wrap = h('div', { class: 'segmented compact home-airports', role: 'group', 'aria-label': 'Eure Flughäfen' });
    const codes = () => cleanCodes(input.value).split(',').filter(Boolean);
    const draw = () => {
      const now = codes();
      wrap.replaceChildren(...HOME_AIRPORTS.map((code) => h('button', {
        type: 'button', 'aria-pressed': String(now.includes(code)), title: code,
        onclick: () => {
          const list = codes();
          input.value = (list.includes(code) ? list.filter((c) => c !== code) : [...list, code]).join(', ');
          input.dispatchEvent(new Event('input'));
        },
      }, now.includes(code) ? icon('check') : null, AIRPORT_NAME[code] || code)));
    };
    input.addEventListener('input', draw);
    draw();
    return wrap;
  };
  const homeDefault = HOME_AIRPORTS.join(', ');
  const flightDefault = 'MUC, STR'; // weniger Flughäfen = schneller alles durchsucht

  // ----- Flug -----
  const from = h('input', { class: 'input', list: 'dl-airports', 'aria-label': 'Von: Flughafen-Codes', value: p.from || flightDefault, autocapitalize: 'characters', autocomplete: 'off', placeholder: 'z. B. MUC, STR oder ZRH' });
  const to = h('input', { class: 'input', list: 'dl-airports', value: p.to ? cleanCodes(p.to).split(',').map((c) => (AIRPORT_NAME[c] ? `${AIRPORT_NAME[c]} (${c})` : c)).join(', ') : '', autocomplete: 'off', placeholder: 'z. B. Madeira oder PMI' });
  const outbound = h('input', { class: 'input', type: 'date', min: todayISO(1), value: p.outbound || '' });
  const ret = h('input', { class: 'input', type: 'date', min: todayISO(1), value: p.return || '' });
  const stops = segmented(STOPS_ORDER, Number(p.stops ?? (base ? 0 : 1)));
  // Koffer zum Aufgeben: keiner, einer oder für alle
  let checked = Number(p.checked) || 0;
  const bagWrap = h('div', { class: 'segmented equal', role: 'group', 'aria-label': 'Koffer zum Aufgeben' });
  const headCount = () => clampInt(adults.value, 1, 9, 1) + clampInt(children.value, 0, 8, 0);
  const drawBags = () => {
    if (checked > 1) checked = headCount();
    bagWrap.replaceChildren(...checkedChoices(headCount()).map(([v, label]) => h('button', { type: 'button', 'aria-pressed': String(v === checked), text: label, onclick: () => { checked = v; drawBags(); updateBudget(); } })));
  };
  let precision = PRECISION[p.precision] ? p.precision : 'normal';
  const precSeg = segmented(Object.entries(PRECISION).map(([k, v]) => [k, v.label]), precision, (v) => { precision = v; updateBudget(); });
  // Feste oder flexible Daten
  const nextMonth = (() => { const d = new Date(); d.setMonth(d.getMonth() + 1, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; })();
  const plusDays = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const dateMode = segmented([['fixed', 'Feste Daten'], ['flex', 'Flexibel']], p.flex || !base ? 'flex' : 'fixed', () => { syncDateMode(); updateBudget(); drawSources(); });
  const flexStart = h('input', { class: 'input', type: 'date', min: todayISO(1), value: p.flex?.start || nextMonth });
  const flexEnd = h('input', { class: 'input', type: 'date', min: todayISO(2), value: p.flex?.end || plusDays(p.flex?.start || nextMonth, 30) });
  const flexNights = select(NIGHTS, p.flex?.nights ?? 7);
  const flexMax = h('select', { class: 'input' });
  const drawMax = (want) => {
    const min = Number(flexNights.value);
    const pick = Math.min(min + MAX_SPAN, Math.max(min, want || min));
    flexMax.replaceChildren(...Array.from({ length: MAX_SPAN + 1 }, (_, i) => min + i).map((n) => h('option', { value: String(n), text: n === min ? `genau ${n}` : `${n} Nächte`, selected: n === pick })));
    maxField.hidden = min === 0;
  };
  const flexNow = () => ({ nights: Number(flexNights.value), nights_max: Number(flexNights.value) ? Number(flexMax.value) : 0 });
  const flexHint = h('span', { class: 'hint' });
  const drawFlexHint = () => {
    const f = flexNow();
    const { combos } = flexPlan({ from: from.value, to: toCodes(to.value), flex: f });
    const per = Math.min(PRECISION[precision].cal, combos);
    const days = Math.ceil(combos / per) * PRECISION[precision].h / 24;
    flexHint.textContent = f.nights_max > f.nights
      ? `Prüft ${f.nights_max - f.nights + 1} Reiselängen. Nach etwa ${days} Tagen ist alles einmal durch, danach wird es laufend aufgefrischt.`
      : 'Google sucht jeden Abflugtag im Zeitraum ab, der günstigste Termin wird genau nachgeprüft.';
  };
  const bags = segmented(BAGS, p.bags > 0 ? 1 : 0, () => { drawSources(); updateBudget(); });
  const outFrom = select(FROM_HOURS, p.out_from ?? 0);
  const outTo = select(TO_HOURS, p.out_to ?? 24);
  const backFrom = select(FROM_HOURS, p.back_from ?? 0);
  const backTo = select(TO_HOURS, p.back_to ?? 24);
  const maxHours = select(MAX_HOURS, p.max_hours ?? 0);
  const backRow = h('div', { class: 'field' }, h('span', { text: 'Rückflug: Abflug zwischen' }), h('div', { class: 'row' }, backFrom, backTo));
  const hasFlightFilters = [p.out_from, p.back_from, p.max_hours, p.bags].some((v) => v > 0) || [p.out_to, p.back_to].some((v) => v != null && v < 24);
  const flightMore = h('details', { class: 'more-filters', open: hasFlightFilters },
    h('summary', {}, icon('filter'), 'Mehr Filter: Trolley, Abflugzeiten, Flugdauer'),
    h('div', { class: 'field' }, h('span', { text: 'Handgepäck' }), bags.el,
      h('span', { class: 'hint', text: 'Trolley = großes Handgepäck. Google rechnet die Gebühr ein, Skyscanner kennt sie nicht und zählt dann nur als Vergleich.' })),
    h('div', { class: 'field' }, h('span', { text: 'Hinflug: Abflug zwischen' }), h('div', { class: 'row' }, outFrom, outTo)),
    backRow,
    field('Flugdauer je Strecke', maxHours, 'Google filtert direkt bei der Suche, bei Skyscanner sortiert die App aus.'));

  // ----- Überall hin -----
  const months = monthChoices();
  const ymValid = p.ym && months.some(([v]) => v === p.ym);
  const month = select([['', 'Die nächsten 6 Monate'], ...months], ymValid ? p.ym : '');
  const durationSeg = segmented(DURATIONS, p.duration || 'week');
  const interestSeg = segmented(INTERESTS, p.interest || 'popular');
  const exploreStops = segmented(STOPS, p.stops ?? 0);
  const exploreHours = select(MAX_HOURS, p.max_hours ?? 0);
  const exploreFrom = h('input', { class: 'input', list: 'dl-airports', 'aria-label': 'Flughafen-Codes', value: p.from || homeDefault, autocapitalize: 'characters', autocomplete: 'off', placeholder: 'z. B. MUC, STR oder ZRH' });

  // ----- Unterkunft -----
  const destination = h('input', { class: 'input', value: p.destination || '', maxlength: '80', placeholder: 'z. B. Mallorca, Cala d’Or, Toskana' });
  const checkin = h('input', { class: 'input', type: 'date', min: todayISO(1), value: p.checkin || '' });
  const checkout = h('input', { class: 'input', type: 'date', min: todayISO(2), value: p.checkout || '' });
  const rating = segmented(RATINGS, p.min_rating ?? 8);
  const bedrooms = num(p.bedrooms ?? 1, 0, 10);
  const pool = check(p.pool, 'Mit Pool');
  const aircon = check(p.aircon, 'Mit Klimaanlage');
  const freeCancel = check(p.free_cancel, 'Kostenlos stornierbar', 'Google Hotels filtert das nur bei Hotels, Airbnb bei allen Unterkünften.');

  // ----- Für alle -----
  const adults = num(p.adults ?? 2, 1, 9);
  const children = num(p.children ?? 0, 0, 8);
  const threshold = h('input', { class: 'input', type: 'number', inputmode: 'decimal', min: '1', step: '1', value: base ? String(kind === 'flight' ? Math.round(Number(base.threshold) / ((Number(p.adults) || 1) + (Number(p.children) || 0))) : Number(base.threshold)) : '', placeholder: 'z. B. 250' });
  const interval = h('select', { class: 'input' }, INTERVALS.map(([v, label]) => h('option', { value: String(v), text: label, selected: v === (base?.check_every_hours ?? 24) })));
  const title = h('input', { class: 'input', value: existing?.title || '', maxlength: '80' });
  const alertLow = check(p.alert_low, 'Auch bei neuem Tiefstpreis melden', 'Eine Nachricht, sobald der Preis deutlich unter alles bisher Gesehene fällt – auch wenn er noch über eurer Schwelle liegt.');
  const budget = h('div', { class: 'hint', style: { marginTop: '-6px', marginBottom: '12px' } });

  // Quellen: pro Gruppe (Flug / Unterkunft) eine eigene Auswahl
  const groupOf = (k) => (k === 'flight' ? 'flight' : k === 'explore' ? 'explore' : 'stay');
  const chosen = {
    flight: new Set(base?.kind === 'flight' ? (base.params?.flex ? ['google_flights', ...sourcesOf(base).filter((id) => id === 'skyscanner')] : sourcesOf(base)) : DEFAULT_SOURCES.flight),
    explore: new Set(DEFAULT_SOURCES.explore),
    stay: new Set(base && groupOf(base.kind) === 'stay' ? sourcesOf(base) : DEFAULT_SOURCES[groupOf(kind) === 'stay' ? kind : 'rental']),
  };
  const touched = { flight: Boolean(base), explore: true, stay: Boolean(base) };
  const sourceChips = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Wo suchen?' });
  const sourceHint = h('span', { class: 'hint' });
  const drawSources = () => {
    const g = groupOf(kind);
    const set = chosen[g];
    if (!touched[g]) { set.clear(); DEFAULT_SOURCES[kind].forEach((id) => set.add(id)); }
    for (const id of [...set]) if (!SOURCES[id].kinds.includes(kind)) set.delete(id);
    if (!set.size) DEFAULT_SOURCES[kind].forEach((id) => set.add(id));
    const flexMode = kind === 'flight' && dateMode.value === 'flex';
    if (flexMode) set.add('google_flights');
    sourceChips.replaceChildren(...Object.entries(SOURCES).filter(([, src]) => src.kinds.includes(kind) && !src.auto).map(([id, src]) => h('button', {
      type: 'button', 'aria-pressed': String(set.has(id)),
      onclick: () => {
        if (set.has(id) && set.size === 1) { toast('Mindestens eine Quelle muss bleiben.'); return; }
        if (flexMode && id === 'google_flights') { toast('Bei flexiblen Daten sucht Google Flights immer die günstigsten Termine.'); return; }
        if (set.has(id)) set.delete(id); else set.add(id);
        touched[g] = true;
        drawSources();
        updateBudget();
      },
    }, set.has(id) ? icon('check') : null, src.label)));
    sourceHint.textContent = [
      flexMode ? `Flexible Daten: Google Flights sucht im Preiskalender den günstigsten Termin und prüft ihn genau.${set.has('skyscanner') ? ' Skyscanner prüft denselben Termin zusätzlich – inkl. Reiseportale wie Mytrip, Opodo & Co. (+1 bis 3 Suchen).' : ''}` : 'Alle Preise wie bei einer Suche aus Deutschland. Jede Quelle kostet pro Suche 1 von euren Gratis-Suchen.',
      kind === 'flight' && set.has('skyscanner') && bags.value ? 'Skyscanner kennt keine Gepäckgebühren: Mit Trolley wird sein Preis nur zum Vergleich angezeigt und löst keinen Alarm aus.' : '',
      kind === 'flight' && !flexMode && set.has('skyscanner') && !bags.value ? 'Bei mehreren Flughäfen nimmt Skyscanner pro Suche einen davon und wechselt reihum – Google Flights sucht alle auf einmal.' : '',
      kind === 'explore' ? 'Google sucht dafür selbst die günstigsten Termine im gewählten Zeitraum.' : '',
      groupOf(kind) === 'stay' && set.has('google_hotels') ? 'Google Hotels vergleicht dabei auch Booking.com, Expedia & Co. und nennt das günstigste Portal.' : '',
    ].filter(Boolean).join(' ');
  };
  const error = h('div', { class: 'form-error', role: 'alert' });

  const fixedDates = h('div', { class: 'row' }, field('Hinflug', outbound), field('Rückflug', ret, 'leer = nur Hinflug'));
  const maxField = field('Höchstens', flexMax);
  drawMax(p.flex?.nights_max);
  const flexDates = h('div', {},
    h('div', { class: 'row' }, field('Abflug frühestens', flexStart), field('Abflug spätestens', flexEnd)),
    h('div', { class: 'row' }, field('Mindestens', flexNights), maxField), h('div', { class: 'field' }, flexHint));
  const syncDateMode = () => {
    const flex = dateMode.value === 'flex';
    fixedDates.hidden = flex;
    flexDates.hidden = !flex;
    backRow.hidden = flex ? Number(flexNights.value) === 0 : !ret.value;
  };
  let lastMin = Number(flexNights.value);
  flexNights.addEventListener('change', () => { const now = Number(flexNights.value); drawMax(Number(flexMax.value) > lastMin ? Number(flexMax.value) : now); lastMin = now; syncDateMode(); updateBudget(); });
  flexMax.addEventListener('change', () => updateBudget());
  flexStart.addEventListener('change', () => { if (flexEnd.value <= flexStart.value) flexEnd.value = plusDays(flexStart.value, 30); flexEnd.min = flexStart.value; });
  const flightBox = h('div', {},
    h('div', { class: 'field' }, h('span', { text: 'Von' }), homeChips(from), from,
      h('span', { class: 'hint', text: 'Weitere als Code mit Komma, z. B. „ZRH“. Weniger Flughäfen heißt: schneller alles durchsucht.' })),
    field('Nach', to, 'Ort oder Flughafen-Code, mehrere mit Komma.'),
    h('div', { class: 'field' }, h('span', { text: 'Reisedaten' }), dateMode.el),
    fixedDates, flexDates,
    h('div', { class: 'field' }, h('span', { text: 'Umstiege' }), stops.el),
    h('div', { class: 'field' }, h('span', { text: 'Koffer zum Aufgeben' }), bagWrap,
      h('span', { class: 'hint', text: 'Der Kofferpreis kommt von Google und wird dazugerechnet. Gibt es dort keinen, steht „Koffer unbekannt“ dabei.' })),
    flightMore);
  const exploreBox = h('div', {},
    h('p', { class: 'hint', style: { margin: '0 0 14px' }, text: 'Kein festes Ziel? Die App sucht die günstigsten Reiseziele ab eurem Flughafen und meldet sich, wenn eins unter eure Schwelle fällt.' }),
    h('div', { class: 'field' }, h('span', { text: 'Ab Flughafen' }), homeChips(exploreFrom), exploreFrom,
      h('span', { class: 'hint', text: 'Weitere als Code mit Komma dazuschreiben, z. B. „ZRH, SZG“.' })),
    field('Wann?', month),
    h('div', { class: 'field' }, h('span', { text: 'Wie lange?' }), durationSeg.el),
    h('div', { class: 'field' }, h('span', { text: 'Was für eine Reise?' }), interestSeg.el),
    h('div', { class: 'field' }, h('span', { text: 'Umstiege' }), exploreStops.el),
    field('Flugzeit', exploreHours, 'z. B. „bis 3 Std.“ für Ziele in Europa.'));
  const bedroomsField = field('Schlafzimmer (mind.)', bedrooms);
  const stayMore = h('details', { class: 'more-filters', open: Boolean(p.pool || p.aircon || p.free_cancel) },
    h('summary', {}, icon('filter'), 'Mehr Filter: Pool, Klimaanlage, Stornierung'),
    pool.el, aircon.el, freeCancel.el);
  const stayBox = h('div', {},
    field('Reiseziel', destination, 'Ort, Insel oder Region – so wie man es bei Google eingeben würde.'),
    h('div', { class: 'row' }, field('Anreise', checkin), field('Abreise', checkout)),
    h('div', { class: 'field' }, h('span', { text: 'Bewertung' }), rating.el),
    bedroomsField,
    stayMore);
  const thresholdLabel = h('span');
  const kindGrid = h('div', { class: 'kind-grid', role: 'group', 'aria-label': 'Was soll beobachtet werden?' });
  const drawKinds = () => {
    kindGrid.replaceChildren(...Object.entries(KINDS).filter(([k]) => kindChoices.includes(k)).map(([k, v]) => h('button', {
      type: 'button', 'aria-pressed': String(k === kind), onclick: () => { kind = k; drawKinds(); },
    }, h('span', { class: 'emoji', text: v.emoji }), v.label)));
    flightBox.hidden = kind !== 'flight';
    exploreBox.hidden = kind !== 'explore';
    stayBox.hidden = groupOf(kind) !== 'stay';
    bedroomsField.hidden = kind === 'hotel';
    thresholdLabel.textContent = {
      flight: 'Melden unter … € pro Person (inkl. Rückflug)',
      explore: 'Melden, wenn ein Ziel weniger kostet als … € (Hin & zurück, alle Reisenden)',
    }[kind] || 'Höchstpreis in € für den ganzen Aufenthalt';
    title.placeholder = autoTitle();
    drawEach();
    drawSources();
    updateBudget();
  };
  const autoTitle = () => {
    if (kind === 'flight') return flightTitle({ from: cleanCodes(from.value), to: cleanCodes(toCodes(to.value)), ...(dateMode.value === 'flex' ? { flex: { start: flexStart.value, end: flexEnd.value } } : { outbound: outbound.value }) });
    if (kind === 'explore') {
      const when = month.value ? `im ${monthText({ ym: month.value }).split(' ')[0]}` : '– überall hin';
      return `Ab ${placeLabel(exploreFrom.value) || 'Start'} ${when}`;
    }
    return `${KINDS[kind].label} ${destination.value.trim() || ''}`.trim();
  };
  const isFlex = () => kind === 'flight' && dateMode.value === 'flex';
  const everyH = () => (isFlex() ? PRECISION[precision].h : Number(interval.value));
  const updateBudget = () => {
    intervalField.hidden = isFlex();
    precField.hidden = !isFlex();
    const perCheck = kind === 'flight' && isFlex() ? Math.min(PRECISION[precision].cal, flexPlan({ from: from.value, to: toCodes(to.value), flex: flexNow() }).combos) + 1 + (chosen.flight.has('skyscanner') ? PRECISION[precision].sky : 0)
      : [...chosen[groupOf(kind)]].length || 1;
    const mine = checksPerMonth(everyH()) * perCheck + (isFlex() && checked ? PRECISION[precision].bag : 0);
    const others = watches.all().filter((w) => w.active && w.id !== existing?.id).reduce((s, w) => s + searchesPerMonth(w), 0);
    drawFlexHint();
    const free = PLAN_LIMIT - mine - others;
    const every = everyH() < 24 ? `Alle ${everyH()} Stunden` : everyH() === 24 ? 'Jeden Tag' : `Alle ${everyH() / 24} Tage`;
    budget.textContent = `${every}, etwa ${mine} Suchen im Monat. ${free >= 0 ? `Danach bleiben noch ${free} frei.` : `Das sind ${-free} mehr, als gratis geht.`}`;
    budget.style.color = free < 0 ? 'var(--danger)' : '';
  };
  const syncBackRow = () => syncDateMode();
  // Schwelle gilt für alle zusammen – Portale zeigen oft den Preis für eine Person
  const each = h('span', { class: 'hint' });
  const drawEach = () => {
    const n = clampInt(adults.value, 1, 9, 1) + clampInt(children.value, 0, 8, 0);
    const v = Number(String(threshold.value).replace(',', '.'));
    each.textContent = kind === 'flight' || kind === 'explore' ? (n > 1 && v > 0 ? (kind === 'flight' ? `Pro Person, gesamt ${Math.round(v * n)} €.` : `Das sind ${Math.round(v / n)} € pro Person.`) : '') : '';
    drawBags();
  };
  for (const el of [threshold, adults, children]) el.addEventListener('input', drawEach);
  for (const el of [from, to, destination, exploreFrom]) el.addEventListener('input', () => { title.placeholder = autoTitle(); updateBudget(); });
  month.addEventListener('change', () => { title.placeholder = autoTitle(); });
  interval.addEventListener('change', updateBudget);
  outbound.addEventListener('change', () => { ret.min = outbound.value || todayISO(1); });
  ret.addEventListener('input', syncBackRow);
  checkin.addEventListener('change', () => {
    checkout.min = checkin.value || todayISO(2);
    if (checkin.value && (!checkout.value || checkout.value <= checkin.value)) {
      const d = new Date(`${checkin.value}T12:00:00`); d.setDate(d.getDate() + 7);
      checkout.value = d.toISOString().slice(0, 10);
    }
  });

  const precField = h('div', { class: 'field' }, h('span', { text: 'Wie genau suchen?' }), precSeg.el);
  const intervalField = field('Wie oft suchen?', interval);
  const sheet = openSheet({
    title: existing ? 'Preiswächter ändern' : 'Neuer Preiswächter',
    body: [
      kindGrid, flightBox, exploreBox, stayBox,
      h('div', { class: 'row' }, field('Erwachsene', adults), field('Kinder', children)),
      h('div', { class: 'field' }, h('span', { text: 'Wo suchen?' }), sourceChips, sourceHint),
      h('label', { class: 'field' }, thresholdLabel, threshold, each),
      precField, intervalField, budget,
      alertLow.el,
      field('Name (optional)', title),
      error,
    ],
    footer: [
      h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
      h('button', { class: 'btn', type: 'button', text: existing ? 'Speichern' : 'Wächter starten', onclick: save }),
    ],
  });
  const oldTitle = kind === 'flight' ? `${placeLabel(p.from)} → ${placeLabel(p.to)}` : ''; // Namen aus Versionen vor 2.6
  const firstTitle = autoTitle(); // automatischer Name wandert mit, ein eigener bleibt
  drawKinds();
  syncBackRow();
  updateBudget();

  function save() {
    error.textContent = '';
    const today = todayISO(0);
    const people = { adults: clampInt(adults.value, 1, 9, 2), children: clampInt(children.value, 0, 8, 0) };
    let params;
    if (kind === 'flight') {
      if (!codesValid(from.value) || !codesValid(toCodes(to.value))) return fail('Diesen Ort kenne ich nicht. Bitte einen Flughafen-Code eintragen, z. B. FNC für Madeira.');
      const flex = dateMode.value === 'flex';
      if (flex) {
        if (!flexStart.value || flexStart.value <= today) return fail('Bitte ein frühestes Abflugdatum in der Zukunft wählen.');
        if (!flexEnd.value || flexEnd.value < flexStart.value) return fail('„Abflug spätestens“ muss nach „Abflug frühestens“ liegen.');
        if (nightsBetween(flexStart.value, flexEnd.value) > 61) return fail('Bitte höchstens 2 Monate auf einmal – für mehr einfach einen zweiten Wächter anlegen.');
      } else {
        if (!outbound.value || outbound.value <= today) return fail('Bitte ein Hinflug-Datum in der Zukunft wählen.');
        if (ret.value && ret.value < outbound.value) return fail('Der Rückflug liegt vor dem Hinflug.');
      }
      const hours = { out_from: Number(outFrom.value), out_to: Number(outTo.value), back_from: Number(backFrom.value), back_to: Number(backTo.value) };
      if (hours.out_from >= hours.out_to) return fail('Hinflug: Die frühste Abflugzeit muss vor der spätesten liegen.');
      const roundTrip = flex ? Number(flexNights.value) > 0 : Boolean(ret.value);
      if (roundTrip && hours.back_from >= hours.back_to) return fail('Rückflug: Die frühste Abflugzeit muss vor der spätesten liegen.');
      params = flex
        ? { from: cleanCodes(from.value), to: cleanCodes(toCodes(to.value)), flex: { start: flexStart.value, end: flexEnd.value, nights: flexNow().nights, ...(flexNow().nights_max > flexNow().nights ? { nights_max: flexNow().nights_max } : {}) }, stops: stops.value, ...people }
        : { from: cleanCodes(from.value), to: cleanCodes(toCodes(to.value)), outbound: outbound.value, return: ret.value || null, stops: stops.value, ...people };
      if (flex) params.precision = precision;
      if (checked) params.checked = Math.min(checked, people.adults + people.children);
      if (p.link && !flex) params.link = true;
      if (bags.value) params.bags = people.adults + people.children;
      if (hours.out_from > 0) params.out_from = hours.out_from;
      if (hours.out_to < 24) params.out_to = hours.out_to;
      if (roundTrip && hours.back_from > 0) params.back_from = hours.back_from;
      if (roundTrip && hours.back_to < 24) params.back_to = hours.back_to;
      if (Number(maxHours.value) > 0) params.max_hours = Number(maxHours.value);
    } else if (kind === 'explore') {
      if (!codesValid(exploreFrom.value)) return fail('Bitte mindestens einen Flughafen wählen (Code mit 3 Buchstaben, z. B. MUC).');
      const ym = month.value || null;
      params = {
        from: cleanCodes(exploreFrom.value), ym, month: ym ? Number(ym.slice(5, 7)) : 0, until: ym ? lastDayOfMonth(ym) : null,
        duration: durationSeg.value, interest: interestSeg.value, stops: exploreStops.value, ...people,
      };
      if (Number(exploreHours.value) > 0) params.max_hours = Number(exploreHours.value);
    } else {
      if (destination.value.trim().length < 2) return fail('Bitte ein Reiseziel eingeben.');
      if (!checkin.value || checkin.value <= today) return fail('Bitte ein Anreise-Datum in der Zukunft wählen.');
      if (!checkout.value || checkout.value <= checkin.value) return fail('Die Abreise muss nach der Anreise liegen.');
      if (nightsBetween(checkin.value, checkout.value) > 30) return fail('Maximal 30 Nächte pro Wächter.');
      params = { destination: destination.value.trim(), checkin: checkin.value, checkout: checkout.value, min_rating: rating.value, ...people };
      if (kind !== 'hotel') params.bedrooms = clampInt(bedrooms.value, 0, 10, 0);
      if (pool.value) params.pool = true;
      if (aircon.value) params.aircon = true;
      if (freeCancel.value) params.free_cancel = true;
    }
    params.sources = Object.keys(SOURCES).filter((id) => chosen[groupOf(kind)].has(id) && SOURCES[id].kinds.includes(kind));
    if (params.flex) params.sources = ['google_flights', ...params.sources.filter((id) => id === 'skyscanner')];
    if (alertLow.value) params.alert_low = true;
    if (p.bucket) params.bucket = p.bucket; // gehört zu einem Ziel der Bucket List
    const shown = Number(String(threshold.value).replace(',', '.'));
    // Gespeichert wird immer der Gesamtpreis. Unverändert gelassen → krumme Beträge bleiben genau erhalten
    const n = people.adults + people.children;
    const same = existing && kind === 'flight' && existing.kind === 'flight' && n === (Number(p.adults) || 1) + (Number(p.children) || 0) && shown === Math.round(Number(existing.threshold) / n);
    const limit = kind === 'flight' ? (same ? Number(existing.threshold) : shown * n) : shown;
    if (!(limit > 0)) return fail('Bitte einen Höchstpreis eingeben.');
    const row = {
      kind, params, threshold: Math.round(limit * 100) / 100, currency: 'EUR',
      title: ([firstTitle, oldTitle].includes(title.value.trim()) ? '' : title.value.trim()) || autoTitle(), check_every_hours: everyH(),
      active: true, next_check_at: new Date().toISOString(), last_error: null, last_notified_price: null,
    };
    // Nur Einstellungen geändert (Quellen, Tiefstpreis-Alarm)? Dann bleibt der Preisverlauf erhalten.
    // Reihenfolge der Felder und leere Werte dürfen keine Rolle spielen (die Datenbank sortiert um)
    const flat = (o) => Object.keys(o).sort().filter((k) => ![null, undefined, '', 0, '0'].includes(o[k])).map((k) => `${k}=${typeof o[k] === 'object' ? flat(o[k]) : o[k]}`).join('&');
    const searchPart = ({ sources, alert_low: alertFlag, since, precision: pr, link: lk, bucket: bk, ...rest }) => flat(rest);
    const searchChanged = existing && (existing.kind !== kind || searchPart(existing.params || {}) !== searchPart(params));
    let saved;
    const fresh = { last_price: null, best_price: null, last_result: null, last_checked_at: null };
    if (existing) {
      if (searchChanged) params.since = new Date().toISOString(); // Verlauf zeigt ab jetzt nur die neue Suche
      else if (existing.params?.since) params.since = existing.params.since;
      watches.patch(existing.id, searchChanged ? { ...row, ...fresh } : row);
      saved = existing.id;
    } else {
      saved = watches.insert({ ...row, ...fresh }).id;
    }
    sheet.close();
    toast(existing ? (searchChanged ? `Geändert. Neue Preise kommen in spätestens ${WORKER_EVERY_H} Stunden.` : 'Gespeichert.') : `Läuft! Die erste Suche startet in spätestens ${WORKER_EVERY_H} Stunden.`);
    onSaved?.(saved);
  }
  function fail(message) { error.textContent = message; error.scrollIntoView({ block: 'nearest' }); }
}
