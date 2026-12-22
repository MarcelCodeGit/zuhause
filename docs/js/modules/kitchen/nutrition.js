// Ernährung: privates Tagebuch mit Zielen (nur für die angemeldete Person sichtbar).
// Lebensmittel aus dem Bundeslebensmittelschlüssel (offline), Rezepte, Open Food Facts (Name/Barcode) oder frei.
import { h, icon, toast, openSheet, todayISO, debounce, fill } from '../../ui.js';
import { BLS_SOURCE, loadFoods, searchFoods, foodByCode, searchOwn, ownByBarcode } from './foods.js';
import { openProduct, openProducts } from './products.js';
import {
  SLOTS, SLOT_ORDER, DEFAULT_GOALS, addDaysISO, dayLabel, nutritionOf, recipeEmoji, round1,
} from './common.js';
import { dayTarget, stepsOf } from '../body/energy.js';
import { bodyOf, openBody } from '../body/profile.js';

const OFF = 'https://world.openfoodfacts.org';
const MACROS = [
  ['kcal', 'kcal', ''], ['protein', 'Eiweiß', 'g'], ['carbs', 'Kohlenhydr.', 'g'], ['fat', 'Fett', 'g'],
];

export function sumOf(rows) {
  const s = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  for (const r of rows) for (const key of Object.keys(s)) s[key] += Number(r[key]) || 0;
  return s;
}

export function nutritionView(k) {
  let day = todayISO();
  const el = h('div', { class: 'nutri' });

  const myRows = () => k.log.all().filter((r) => !r.user_id || r.user_id === k.me);
  const goals = () => ({ ...DEFAULT_GOALS, ...(k.mySettings()?.settings?.goals || {}) });

  const stepRow = (d) => k.steps.all().find((r) => r.day === d && (!r.user_id || r.user_id === k.me));
  const targetOf = (d) => dayTarget({ body: bodyOf(k.mySettings()), fixed: goals().kcal, day: d, steps: stepsOf(stepRow(d)), sessions: k.sport.all().filter((s) => s.day === d && s.user_id === k.me) });
  const editBody = () => openBody({ mySettings: k.mySettings, saveSettings: k.saveSettings, fixedKcal: goals().kcal });

  // Woher kommt das Tagesziel? Grundlage + Schritte + Sport
  function energyCard(t) {
    const de = (x) => Math.round(x).toLocaleString('de-DE');
    if (!t.ready) {
      return h('button', { class: 'card energy-setup', type: 'button', onclick: editBody },
        h('span', { class: 'emoji', text: '🔥' }), h('span', { class: 'grow' }, h('div', { class: 'title', text: 'Schritte und Sport anrechnen' }), h('div', { class: 'sub', text: 'Einmal Körperdaten eingeben, dann wächst dein Tagesziel mit deiner Bewegung.' })), icon('right'));
    }
    const part = (_, l, v) => h('div', { class: 'ec-part' }, h('span', { text: l }), h('b', { text: v }));
    const scaled = (x) => `+${de(x * t.share)}`;
    return h('div', { class: 'card energy-card' },
      h('div', { class: 'meal-head' }, h('h3', { class: 'section-title', text: `Tagesziel ${de(t.kcal)} kcal` }), h('button', { class: 'link-btn', type: 'button', text: 'Körperdaten', onclick: editBody })),
      h('div', { class: 'ec-parts' },
        part('', t.auto ? 'Basis' : 'Festes Ziel', de(t.base)),
        part('', `${de(t.act.steps)} Schritte`, scaled(t.act.walk)),
        part('', 'Sport', scaled(t.act.sport))),
      t.act.inSport ? h('p', { class: 'hint', text: `Davon ${de(t.act.inSport)} Schritte beim Sport. Sie zählen nur dort, nicht doppelt.` }) : null,
      t.share < 1 ? h('p', { class: 'hint', text: `Bewegung wird zu ${Math.round(t.share * 100)} % angerechnet.` }) : null);
  }

  function ring(value, goal, label, unit, cls) {
    const pct = goal > 0 ? value / goal : 0;
    const r = 30;
    const c = 2 * Math.PI * r;
    const over = pct > 1.08;
    const svg = `<svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="${r}" class="track"/><circle cx="36" cy="36" r="${r}" class="val" stroke-dasharray="${(Math.min(pct, 1) * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 36 36)"/></svg>`;
    return h('div', { class: `ring ${cls}${over ? ' over' : ''}`, role: 'img', 'aria-label': `${label}: ${Math.round(value)} von ${goal} ${unit || 'kcal'}` },
      h('div', { class: 'ring-svg', html: svg },),
      h('div', { class: 'ring-val' }, h('strong', { text: String(Math.round(value)) }), h('span', { text: `/ ${goal}${unit ? ` ${unit}` : ''}` })),
      h('div', { class: 'ring-label', text: label }));
  }

  function draw() {
    const rows = myRows().filter((r) => r.day === day);
    const sum = sumOf(rows);
    const t = targetOf(day);
    const g = { ...goals(), kcal: t.kcal };
    const planned = k.plan.all().filter((e) => e.day === day && e.recipe_id && k.recipes.get(e.recipe_id))
      .filter((e) => !rows.some((r) => r.recipe_id === e.recipe_id && r.meal === e.slot));
    const left = Math.round(g.kcal - sum.kcal);
    fill(el,
      h('div', { class: 'week-nav' },
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Tag davor', onclick: () => { day = addDaysISO(day, -1); draw(); } }, icon('right', 'icon flip')),
        h('strong', { class: 'grow', text: dayLabel(day, { long: true }) }),
        day !== todayISO() ? h('button', { class: 'btn small secondary', type: 'button', text: 'Heute', onclick: () => { day = todayISO(); draw(); } }) : null,
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Tag danach', disabled: day >= todayISO(), onclick: () => { day = addDaysISO(day, 1); draw(); } }, icon('right'))),
      h('div', { class: 'card nutri-top' },
        h('div', { class: 'rings' }, MACROS.map(([key, label, unit], i) => ring(sum[key], g[key], label, unit, ['r-k', 'r-p', 'r-c', 'r-f'][i]))),
        h('div', { class: 'nutri-left' },
          h('span', { text: left >= 0 ? `Noch ${left} kcal frei` : `${-left} kcal über dem Ziel` }),
          h('button', { class: 'link-btn', type: 'button', text: 'Ziele', onclick: openGoals }))),
      energyCard(t),
      planned.length ? h('div', { class: 'card planned' },
        h('div', { class: 'hint', style: { marginBottom: '6px' }, text: 'Im Wochenplan:' }),
        planned.map((e) => {
          const r = k.recipes.get(e.recipe_id);
          return h('div', { class: 'list-row compact' },
            h('span', { class: 'emoji', text: recipeEmoji(r) }),
            h('span', { class: 'grow' }, h('div', { class: 'title', text: r.title }), h('div', { class: 'sub', text: `${SLOTS[e.slot]} · ${nutritionOf(r)?.kcal || '?'} kcal pro Portion` })),
            h('button', { class: 'btn small', type: 'button', onclick: () => k.logRecipe(r, 1, { day, meal: e.slot }) }, icon('check'), 'Gegessen'));
        })) : null,
      h('button', { class: 'btn wide', type: 'button', onclick: () => openAdd() }, icon('plus'), 'Essen eintragen'),
      ...SLOT_ORDER.map((slot) => {
        const items = rows.filter((r) => r.meal === slot).sort((a, b) => a.created_at.localeCompare(b.created_at));
        if (!items.length) return null;
        const s = sumOf(items);
        return h('div', { class: 'meal-sec' },
          h('div', { class: 'meal-head' }, h('h3', { class: 'section-title', text: SLOTS[slot] }), h('span', { class: 'hint', text: `${Math.round(s.kcal)} kcal · ${Math.round(s.protein)} g Eiweiß` })),
          h('div', { class: 'list' }, items.map((r) => h('button', { class: 'list-row', type: 'button', onclick: () => editEntry(r) },
            h('span', { class: 'grow' }, h('div', { class: 'title', text: r.label }),
              h('div', { class: 'sub', text: [r.grams ? `${round1(r.grams)} g` : r.servings ? `${round1(r.servings)} Port.` : null, `E ${Math.round(r.protein)} · K ${Math.round(r.carbs)} · F ${Math.round(r.fat)}`].filter(Boolean).join(' · ') })),
            h('strong', { class: 'kcal-cell', text: `${Math.round(r.kcal)}` })))));
      }),
      rows.length ? null : h('p', { class: 'hint', style: { textAlign: 'center', margin: '18px 0' }, text: 'Noch nichts eingetragen.' }),
      weekTrend(),
      h('button', { class: 'btn secondary wide', type: 'button', onclick: () => openProducts(k) }, icon('camera'), 'Eure Produkte'),
      h('p', { class: 'hint source-note' }, 'Nur du siehst dein Tagebuch. Nährwerte: ', `${BLS_SOURCE}, Karlsruhe`, ' · Markenprodukte: Open Food Facts (ODbL).'),
    );
  }

  function weekTrend() {
    const g = goals();
    const days = Array.from({ length: 7 }, (_, i) => addDaysISO(todayISO(), i - 6));
    const all = myRows();
    const targets = days.map((d) => targetOf(d).kcal);
    g.kcal = Math.round(targets.reduce((a, b) => a + b, 0) / targets.length);
    const sums = days.map((d) => sumOf(all.filter((r) => r.day === d)));
    const logged = sums.filter((s) => s.kcal > 0);
    if (logged.length < 2) return null;
    const max = Math.max(g.kcal * 1.25, ...sums.map((s) => s.kcal));
    const W = 300; const H = 110; const bw = 28; const gap = (W - bw * 7) / 6;
    const y = (v) => H - 18 - (v / max) * (H - 26);
    let bars = '';
    sums.forEach((s, i) => {
      const x = i * (bw + gap);
      const top = y(s.kcal);
      const cls = s.kcal === 0 ? 'empty' : s.kcal > targets[i] * 1.08 ? 'over' : 'ok';
      bars += `<rect class="b ${cls}" x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${bw}" height="${Math.max(0, H - 18 - top).toFixed(1)}" rx="6"/>`;
      bars += `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle">${new Date(days[i] + 'T12:00').toLocaleDateString('de-DE', { weekday: 'narrow' })}</text>`;
    });
    bars += `<line class="goal" x1="0" x2="${W}" y1="${y(g.kcal).toFixed(1)}" y2="${y(g.kcal).toFixed(1)}"/>`;
    const avg = (key) => Math.round(logged.reduce((a, s) => a + s[key], 0) / logged.length);
    return h('div', { class: 'card trend' },
      h('div', { class: 'meal-head' }, h('h3', { class: 'section-title', text: 'Letzte 7 Tage' }), h('span', { class: 'hint', text: `Ø ${avg('kcal')} kcal · ${avg('protein')} g Eiweiß` })),
      h('div', { class: 'trend-svg', html: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Kalorien der letzten 7 Tage mit Ziellinie">${bars}</svg>` }));
  }

  // ---------- Eintragen ----------
  function openAdd(preset = null) {
    let tab = preset?.tab || 'lm';
    let meal = preset?.meal || guessMeal();
    const mealSeg = h('div', { class: 'segmented compact' });
    const tabs = h('div', { class: 'subtabs small', role: 'tablist' });
    const pane = h('div', { class: 'add-pane' });
    const drawMeal = () => mealSeg.replaceChildren(...SLOT_ORDER.map((s) => h('button', { type: 'button', 'aria-pressed': String(s === meal), text: SLOTS[s], onclick: () => { meal = s; drawMeal(); } })));
    const drawTabs = () => {
      tabs.replaceChildren(...[['lm', 'Lebensmittel'], ['rezept', 'Rezept'], ['marke', 'Marke/Barcode'], ['frei', 'Frei']].map(([id, label]) =>
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(id === tab), text: label, onclick: () => { tab = id; drawTabs(); } })));
      stopScan?.();
      pane.replaceChildren(tab === 'lm' ? blsPane() : tab === 'rezept' ? recipePane() : tab === 'marke' ? offPane() : freePane());
    };
    let stopScan = null;
    const sheet = openSheet({
      title: `Essen eintragen · ${dayLabel(day)}`, wide: true,
      body: [mealSeg, h('div', { style: { height: '10px' } }), tabs, pane],
      onClose: () => stopScan?.(),
    });
    drawMeal();
    drawTabs();

    const save = (entry) => {
      k.logFood({ ...entry, day, meal });
      sheet.close();
    };

    // Portion/Gramm-Auswahl für ein Lebensmittel mit Werten pro 100 g
    function amountPicker(food, { label, code = null, servingG = null }) {
      let grams = servingG || 100;
      const gIn = h('input', { class: 'input', type: 'number', inputmode: 'decimal', min: '1', max: '5000', value: String(grams), 'aria-label': 'Menge in Gramm' });
      const out = h('div', { class: 'amount-out' });
      const upd = () => {
        grams = Math.max(0, Number(String(gIn.value).replace(',', '.')) || 0);
        const f = grams / 100;
        out.textContent = `${Math.round(food.kcal * f)} kcal · E ${round1(food.protein * f)} g · K ${round1(food.carbs * f)} g · F ${round1(food.fat * f)} g`;
      };
      gIn.addEventListener('input', upd);
      upd();
      const quick = [food.piece && food.piece !== servingG ? [`1 Stück (${round1(food.piece)} g)`, food.piece] : null, servingG ? [`1 Portion (${servingG} g)`, servingG] : null, ['50 g', 50], ['100 g', 100], ['150 g', 150], ['250 g', 250]].filter(Boolean);
      const sub = openSheet({
        title: label,
        body: [
          h('label', { class: 'field' }, h('span', { text: 'Menge in Gramm' }), gIn,
            h('div', { class: 'segmented compact' }, quick.map(([t, v]) => h('button', { type: 'button', text: t, onclick: () => { gIn.value = String(v); upd(); } })))),
          out,
          h('p', { class: 'hint', text: `Pro 100 g: ${Math.round(food.kcal)} kcal, ${round1(food.protein)} g Eiweiß` }),
        ],
        footer: [h('button', { class: 'btn secondary', type: 'button', text: 'Zurück', onclick: () => sub.close() }),
          h('button', { class: 'btn', type: 'button', text: 'Eintragen', onclick: () => {
            if (!(grams > 0 && grams <= 5000)) { toast('Bitte eine Menge zwischen 1 und 5000 g eingeben.'); return; }
            const f = grams / 100;
            sub.close();
            save({ label: label.slice(0, 120), food_code: code, grams, kcal: food.kcal * f, protein: (food.protein || 0) * f, carbs: (food.carbs || 0) * f, fat: (food.fat || 0) * f, fiber: (food.fiber || 0) * f });
          } })],
      });
      gIn.select();
    }

    function blsPane() {
      const q = h('input', { class: 'input', type: 'search', placeholder: 'z. B. Haferflocken, Skyr, Apfel', 'aria-label': 'Lebensmittel suchen' });
      const res = h('div', { class: 'list scroll-list' });
      const recent = [...new Map(myRows().filter((r) => r.food_code).sort((a, b) => b.created_at.localeCompare(a.created_at)).map((r) => [r.food_code, r])).values()].slice(0, 8);
      const run = () => {
        const term = q.value.trim();
        if (term.length < 2) {
          res.replaceChildren(...(searchOwn('').length ? [h('div', { class: 'list-head', text: 'Eure Produkte' }), ...searchOwn('').slice(0, 6).map(foodRow)] : []),
            ...(recent.length ? [h('div', { class: 'list-head', text: 'Zuletzt' })] : []),
            ...recent.filter((r) => !String(r.food_code).startsWith('own:')).map((r) => foodByCode(r.food_code)).filter(Boolean).map(foodRow));
          return;
        }
        const hits = [...searchOwn(term), ...searchFoods(term, 25)];
        res.replaceChildren(...(hits.length ? hits.map(foodRow) : [h('p', { class: 'hint', style: { padding: '12px' }, text: 'Nichts gefunden. Tipp: Markenprodukte unter „Marke/Barcode“.' })]));
      };
      const foodRow = (f) => h('button', { class: 'list-row', type: 'button', onclick: () => amountPicker(f, { label: f.name, code: f.code, servingG: f.piece }) },
        h('span', { class: 'grow' }, h('div', { class: 'title', text: f.name }), h('div', { class: 'sub', text: `${f.own ? 'eigene Werte · ' : ''}${Math.round(f.kcal)} kcal · ${round1(f.protein)} g Eiweiß je 100 g` })), icon('right'));
      q.addEventListener('input', debounce(run, 150));
      loadFoods().then(run).catch(() => res.replaceChildren(h('p', { class: 'hint', text: 'Die Lebensmitteldaten konnten nicht geladen werden.' })));
      setTimeout(() => q.focus(), 50);
      return h('div', {}, q, photoBtn(() => q.value.trim()), res);
    }

    // Nährwerttabelle abfotografieren, danach direkt die Menge wählen
    function photoBtn(name, extra = {}) {
      return h('button', { class: 'btn secondary wide photo-btn', type: 'button', onclick: () => openProduct(k, null, { prefill: { name: name(), ...extra }, photo: true, onSaved: (f) => amountPicker(f, { label: f.name, code: f.code, servingG: f.piece }) }) }, icon('camera'), 'Nährwerte fotografieren');
    }

    function recipePane() {
      let servings = 1;
      const q = h('input', { class: 'input', type: 'search', placeholder: 'Rezept suchen' });
      const count = h('strong');
      const res = h('div', { class: 'list scroll-list' });
      const upd = () => { count.textContent = `${String(servings).replace('.', ',')} ${servings === 1 ? 'Portion' : 'Portionen'}`; };
      const run = () => {
        const term = q.value.trim().toLowerCase();
        const recipes = k.recipes.all().filter((r) => !term || r.title.toLowerCase().includes(term)).sort((a, b) => (b.favorite - a.favorite) || a.title.localeCompare(b.title, 'de'));
        res.replaceChildren(...(recipes.length ? recipes.map((r) => {
          const n = nutritionOf(r);
          return h('button', { class: 'list-row', type: 'button', onclick: () => { sheet.close(); k.logRecipe(r, servings, { day, meal }); } },
            h('span', { class: 'emoji', text: recipeEmoji(r) }),
            h('span', { class: 'grow' }, h('div', { class: 'title', text: r.title }), h('div', { class: 'sub', text: n ? `${n.kcal} kcal · ${Math.round(n.protein)} g Eiweiß pro Portion` : 'Nährwerte werden geladen …' })));
        }) : [h('p', { class: 'hint', style: { padding: '12px' }, text: 'Noch keine Rezepte.' })]));
      };
      q.addEventListener('input', run);
      upd();
      run();
      return h('div', {},
        h('div', { class: 'stepper', style: { marginBottom: '10px' } },
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Weniger', onclick: () => { servings = Math.max(0.5, servings - 0.5); upd(); } }, icon('minus')),
          count,
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mehr', onclick: () => { servings = Math.min(10, servings + 0.5); upd(); } }, icon('plus'))),
        q, res);
    }

    function offPane() {
      const q = h('input', { class: 'input', type: 'search', placeholder: 'Produkt oder Barcode, z. B. Ehrmann High Protein', 'aria-label': 'Produkt suchen' });
      const res = h('div', { class: 'list scroll-list' });
      const status = h('p', { class: 'hint', text: 'Sucht in Open Food Facts (Millionen Markenprodukte).' });
      const video = h('video', { class: 'scan-video', playsinline: true, muted: true, hidden: true });
      const canScan = 'BarcodeDetector' in window && navigator.mediaDevices?.getUserMedia;
      const fromOff = (p) => {
        const n = p.nutriments || {};
        const kcal = Number(n['energy-kcal_100g'] ?? (n.energy_100g ? n.energy_100g / 4.184 : NaN));
        if (!Number.isFinite(kcal)) return null;
        return {
          name: [p.product_name || p.product_name_de, p.brands?.split(',')[0]].filter(Boolean).join(' – ').slice(0, 120) || 'Produkt',
          kcal, protein: Number(n.proteins_100g) || 0, carbs: Number(n.carbohydrates_100g) || 0, fat: Number(n.fat_100g) || 0, fiber: Number(n.fiber_100g) || 0,
          serving: Number(p.serving_quantity) > 0 && Number(p.serving_quantity) < 2000 ? Math.round(Number(p.serving_quantity)) : null,
          code: p.code ? `off:${String(p.code).slice(0, 30)}` : null,
        };
      };
      const show = (products) => {
        const list = products.map(fromOff).filter(Boolean);
        status.textContent = list.length ? `${list.length} Treffer` : 'Nichts mit Nährwerten gefunden.';
        res.replaceChildren(...list.map((f) => h('button', { class: 'list-row', type: 'button', onclick: () => amountPicker(f, { label: f.name, code: f.code, servingG: f.serving }) },
          h('span', { class: 'grow' }, h('div', { class: 'title', text: f.name }), h('div', { class: 'sub', text: `${Math.round(f.kcal)} kcal · ${round1(f.protein)} g Eiweiß je 100 g` })), icon('right'))));
      };
      const fields = 'code,product_name,product_name_de,brands,nutriments,serving_quantity';
      const run = async () => {
        const term = q.value.trim();
        if (term.length < 2) return;
        status.textContent = 'Suche …';
        try {
          if (/^\d{8,14}$/.test(term)) {
            const own = ownByBarcode(term);
            if (own) { status.textContent = 'Eigenes Produkt'; amountPicker(own, { label: own.name, code: own.code, servingG: own.piece }); return; }
            const r = await fetch(`${OFF}/api/v2/product/${term}.json?fields=${fields}`);
            const j = await r.json();
            show(j?.product ? [{ ...j.product, code: term }] : []);
          } else {
            const r = await fetch(`${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(term)}&search_simple=1&action=process&json=1&page_size=20&lc=de&cc=de&fields=${fields}`);
            const j = await r.json();
            show(j?.products || []);
          }
        } catch { status.textContent = 'Open Food Facts ist gerade nicht erreichbar.'; }
      };
      q.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
      const scanBtn = canScan ? h('button', { class: 'btn secondary', type: 'button', onclick: startScan }, icon('barcode'), 'Scannen') : null;
      async function startScan() {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
          video.srcObject = stream;
          video.hidden = false;
          await video.play();
          const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
          let active = true;
          stopScan = () => { active = false; stream.getTracks().forEach((t) => t.stop()); video.hidden = true; stopScan = null; };
          const loop = async () => {
            if (!active) return;
            try {
              const codes = await det.detect(video);
              if (codes[0]?.rawValue) { stopScan(); q.value = codes[0].rawValue; run(); return; }
            } catch { /* nächster Versuch */ }
            setTimeout(loop, 250);
          };
          loop();
        } catch { toast('Kamera nicht verfügbar. Barcode einfach eintippen.'); }
      }
      setTimeout(() => q.focus(), 50);
      return h('div', {},
        h('div', { class: 'row', style: { alignItems: 'center' } }, q,
          h('button', { class: 'btn', type: 'button', style: { flex: 'none' }, onclick: run, 'aria-label': 'Suchen' }, icon('search')),
          scanBtn ? h('div', { style: { flex: 'none' } }, scanBtn) : null),
        video, status, res,
        h('button', { class: 'btn secondary wide photo-btn', type: 'button', onclick: () => { const t = q.value.trim(); const code = /^\d{8,14}$/.test(t); openProduct(k, null, { prefill: code ? { barcode: t } : { name: t }, photo: true, onSaved: (f) => amountPicker(f, { label: f.name, code: f.code, servingG: f.piece }) }); } }, icon('camera'), 'Nicht dabei? Nährwerte fotografieren'),
        canScan ? null : h('p', { class: 'hint', text: 'Auf dem iPhone: Barcode-Nummer unter dem Strichcode eintippen.' }));
    }

    function freePane() {
      const lab = h('input', { class: 'input', maxlength: '120', placeholder: 'z. B. Döner beim Türken' });
      const num = (ph) => h('input', { class: 'input', type: 'number', inputmode: 'decimal', min: '0', placeholder: ph });
      const kc = num('kcal'); const p = num('g'); const c = num('g'); const f = num('g');
      const v = (el) => Math.max(0, Number(String(el.value).replace(',', '.')) || 0);
      return h('div', {},
        h('label', { class: 'field' }, h('span', { text: 'Was?' }), lab),
        h('div', { class: 'row' },
          h('label', { class: 'field' }, h('span', { text: 'kcal' }), kc),
          h('label', { class: 'field' }, h('span', { text: 'Eiweiß' }), p)),
        h('div', { class: 'row' },
          h('label', { class: 'field' }, h('span', { text: 'Kohlenhydr.' }), c),
          h('label', { class: 'field' }, h('span', { text: 'Fett' }), f)),
        h('button', { class: 'btn wide', type: 'button', text: 'Eintragen', onclick: () => {
          const label = lab.value.trim();
          if (!label) { toast('Bitte eintragen, was du gegessen hast.'); lab.focus(); return; }
          if (v(kc) > 20000) { toast('Das sind zu viele kcal.'); return; }
          save({ label, kcal: v(kc), protein: Math.min(2000, v(p)), carbs: Math.min(2000, v(c)), fat: Math.min(2000, v(f)), fiber: 0 });
        } }));
    }
  }

  function guessMeal() {
    const hr = new Date().getHours();
    return hr < 10 ? 'fruehstueck' : hr < 15 ? 'mittag' : hr < 17 ? 'snack' : 'abend';
  }

  function editEntry(r) {
    const canScale = r.grams > 0 || r.servings > 0;
    const isG = r.grams > 0;
    const amtIn = h('input', { class: 'input', type: 'number', inputmode: 'decimal', min: '0', value: String(round1(isG ? r.grams : r.servings || 1)) });
    const sheet = openSheet({
      title: r.label,
      body: [
        h('p', { class: 'hint', style: { marginTop: 0 }, text: `${Math.round(r.kcal)} kcal · E ${round1(r.protein)} g · K ${round1(r.carbs)} g · F ${round1(r.fat)} g` }),
        canScale ? h('label', { class: 'field' }, h('span', { text: isG ? 'Menge in Gramm' : 'Portionen' }), amtIn) : null,
      ],
      footer: [
        h('button', { class: 'btn danger', type: 'button', onclick: () => {
          k.log.remove(r.id); sheet.close();
          const { id: _i, ...rest } = r;
          toast('Eintrag gelöscht', { actionLabel: 'Rückgängig', onAction: () => k.log.insert(rest) });
        } }, icon('trash'), 'Löschen'),
        canScale ? h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
          const now = Math.max(0, Number(String(amtIn.value).replace(',', '.')) || 0);
          const old = isG ? r.grams : r.servings;
          if (!(now > 0) || (isG && now > 5000) || (!isG && now > 20)) { toast('Bitte eine gültige Menge eingeben.'); return; }
          const f = now / old;
          k.log.patch(r.id, { [isG ? 'grams' : 'servings']: now, kcal: r.kcal * f, protein: r.protein * f, carbs: r.carbs * f, fat: r.fat * f, fiber: (r.fiber || 0) * f });
          sheet.close();
        } }) : null,
      ],
    });
  }

  function openGoals() {
    const g = goals();
    const inputs = {};
    const field = (key, label) => {
      inputs[key] = h('input', { class: 'input', type: 'number', inputmode: 'numeric', min: '0', value: String(g[key]) });
      return h('label', { class: 'field' }, h('span', { text: label }), inputs[key]);
    };
    const weight = h('input', { class: 'input', type: 'number', inputmode: 'decimal', min: '30', max: '250', placeholder: 'kg', value: k.mySettings()?.settings?.weight || '' });
    const sheet = openSheet({
      title: 'Deine Tagesziele',
      body: [
        h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Nur für dich sichtbar. Richtwerte: Erwachsene brauchen meist 1.800–2.600 kcal; für Muskelaufbau etwa 1,6–2 g Eiweiß pro kg Körpergewicht.' }),
        field('kcal', 'Kalorien (kcal)'),
        bodyOf(k.mySettings()) && bodyOf(k.mySettings()).mode !== 'fix' ? h('p', { class: 'hint', text: 'Dein Kalorienziel wird gerade aus den Körperdaten berechnet. Dieser feste Wert gilt erst, wenn du dort „Mein festes Ziel“ wählst.' }) : null,
        h('div', { class: 'row' }, field('protein', 'Eiweiß (g)'), field('carbs', 'Kohlenhydrate (g)')),
        field('fat', 'Fett (g)'),
        h('label', { class: 'field' }, h('span', { text: 'Körpergewicht (optional)' }), h('div', { class: 'row', style: { alignItems: 'center' } }, weight,
          h('button', { class: 'btn secondary', type: 'button', style: { flex: 'none' }, text: 'Eiweiß = 1,8 g/kg', onclick: () => {
            const kg = Number(String(weight.value).replace(',', '.'));
            if (kg >= 30 && kg <= 250) inputs.protein.value = String(Math.round(kg * 1.8)); else toast('Bitte erst das Gewicht eintragen.');
          } }))),
      ],
      footer: [
        h('button', { class: 'btn secondary', type: 'button', text: 'Standard', onclick: () => { for (const [key, v] of Object.entries(DEFAULT_GOALS)) inputs[key].value = String(v); } }),
        h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
          const out = {};
          for (const key of Object.keys(DEFAULT_GOALS)) {
            const v = Math.round(Number(inputs[key].value) || 0);
            if (!(v > 0 && v <= (key === 'kcal' ? 10000 : 1000))) { toast('Bitte sinnvolle Ziele eingeben.'); inputs[key].focus(); return; }
            out[key] = v;
          }
          const kg = Number(String(weight.value).replace(',', '.'));
          const b = bodyOf(k.mySettings());
          const okKg = kg >= 30 && kg <= 250;
          k.saveSettings({ goals: out, weight: okKg ? kg : null, ...(b && okKg ? { body: { ...b, kg } } : {}) });
          sheet.close();
        } }),
      ],
    });
  }

  return { el, draw, openAdd, setDay(iso) { day = iso; } };
}
