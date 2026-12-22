// Ein Topf, zwei Teller: ein Gericht nach Personen aufteilen.
// Jede Person hat einen Faktor (1 = normale Portion). „auto“ kommt aus dem eigenen Tagesziel, „fix“ stellt man selbst ein.
// Gespeichert in households.settings.plates = { p: { <uid>: { mode, f } }, r: { <rezept>: { <uid>: f } },
//   s: { <rezept>: { n: Stück gesamt, pot: Portionen, c: { <uid>: Stück } } } }.
// Sichtbar ist für die andere Person nur dieser Faktor, nie Körperdaten oder Kalorienziele.
import { h, icon, toast, openSheet, todayISO, fill } from '../../ui.js';
import { parsedIngredients, nutritionOf, round1 } from './common.js';
import { dayTarget, bodyComplete } from '../body/energy.js';
import { bodyOf } from '../body/profile.js';

const clamp = (x) => Math.min(3, Math.max(0.2, Math.round(x * 20) / 20));
const de = (x) => Math.round(x).toLocaleString('de-DE');
const fText = (f) => String(f).replace('.', ',');

// Faktor aus dem Tagesziel ohne Sport: 2.000 kcal = 1
export function autoFactor(settingsRow, today = todayISO()) {
  const body = bodyOf(settingsRow);
  if (!bodyComplete(body, today)) return null;
  const t = dayTarget({ body, fixed: settingsRow?.settings?.goals?.kcal || 2000, day: today, steps: 0, sessions: [] });
  return clamp(t.base / 2000);
}
export function shares(factors) {
  const sum = factors.reduce((a, b) => a + b, 0) || 1;
  return factors.map((f) => f / sum);
}
// Prozent, die zusammen genau 100 ergeben
export function percents(parts) {
  const p = parts.map((x) => Math.floor(x * 100));
  const order = parts.map((x, i) => [x * 100 - p[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0, miss = 100 - p.reduce((a, b) => a + b, 0); k < miss; k++) p[order[k % order.length][1]]++;
  return p;
}
export const potGrams = (recipe) => Math.round(parsedIngredients(recipe).reduce((s, i) => s + (i.grams > 0 ? i.grams : 0), 0));

const cfgOf = (ctx) => ctx.household.settings?.plates || {};
async function saveCfg(ctx, patch) {
  const hh = ctx.household;
  const cur = cfgOf(ctx);
  const plates = { p: { ...(cur.p || {}), ...(patch.p || {}) }, r: { ...(cur.r || {}), ...(patch.r || {}) }, s: { ...(cur.s || {}), ...(patch.s || {}) } };
  const settings = { ...(hh.settings || {}), plates };
  await ctx.backend.update('households', { id: hh.id }, { settings });
  hh.settings = settings;
  await ctx.reloadHousehold?.();
}
export function factorOf(ctx, uid, mySettings) {
  const p = cfgOf(ctx).p?.[uid];
  if (!p) return 1; // erst nach „Mein Hunger“ gilt etwas anderes als halbe-halbe
  if (uid === ctx.user.id && p.mode === 'auto') return autoFactor(mySettings) ?? p.f ?? 1;
  return p.f ?? 1;
}

export function openPlates(k, recipe, potServings) {
  const { ctx } = k;
  const ms = (ctx.members || []).map((m) => ({ id: m.user_id, me: m.user_id === ctx.user.id, name: m.user_id === ctx.user.id ? 'Du' : m.display_name || 'Partner/in' })).sort((a, b) => b.me - a.me);
  if (ms.length < 2) ms.push({ id: 'gast', me: false, name: 'Zweiter Teller' });
  const saved = cfgOf(ctx).r?.[recipe.id];
  let f = ms.map((m) => saved?.[m.id] ?? factorOf(ctx, m.id, k.mySettings()));
  // Hat sich mein Tagesziel geändert, den freigegebenen Faktor nachziehen
  const pub = cfgOf(ctx).p?.[ctx.user.id];
  const now = pub?.mode === 'auto' ? autoFactor(k.mySettings()) : null;
  if (now && now !== pub.f) saveCfg(ctx, { p: { [ctx.user.id]: { mode: 'auto', f: now } } }).catch(() => {});
  let rest = 0;
  // Nach Stück: „5 Wraps, ich 3, du 2“
  const st = cfgOf(ctx).s?.[recipe.id];
  let mode = st ? 'stk' : 'g';
  const q = (x) => Math.max(0, Math.round(x * 2) / 2);
  const scale = st ? potServings / (st.pot || potServings) : 1;
  let total = st ? Math.max(0.5, q(st.n * scale)) : Math.max(2, Math.round(potServings));
  let cnt = ms.map((m) => (st ? q((st.c?.[m.id] ?? 0) * scale) : total / ms.length)).map(q);
  const n = nutritionOf(recipe);
  const pot0 = Math.round(potGrams(recipe) * (potServings / (recipe.servings || 1)) / 10) * 10;
  const potIn = h('input', { class: 'input', type: 'number', inputmode: 'numeric', min: '0', max: '20000', value: pot0 ? String(pot0) : '', placeholder: 'g', oninput: () => draw() });
  const out = h('div', { class: 'plates' });
  const range = h('input', { class: 'plate-range', type: 'range', min: '20', max: '80', step: '1', 'aria-label': 'Verhältnis zwischen den Tellern', oninput: () => { const x = Number(range.value) / 100; const sum = f[0] + f[1]; f = [x * sum, (1 - x) * sum]; draw(true); } });
  const restSeg = h('div', { class: 'segmented compact', role: 'group', 'aria-label': 'Rest aufheben' });
  const modeSeg = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Aufteilen nach' });
  const pieces = h('div', { class: 'pieces' });
  const gramFields = h('div', {});
  const num = (x) => String(x).replace('.', ',');
  // Anteil am ganzen Topf je Person
  const parts = () => (mode === 'stk' ? cnt.map((c) => (total ? c / total : 0)) : shares(f).map((x) => x * (1 - rest)));
  const step = (val, set, label, max = 99) => h('div', { class: 'stepper' },
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': `${label} weniger`, disabled: val <= 0, onclick: () => { set(q(val - (val % 1 ? 0.5 : 1))); draw(); } }, icon('minus')),
    h('input', { class: 'piece-in', inputmode: 'decimal', value: num(val), 'aria-label': label, onchange: (e) => { const v = Number(e.target.value.replace(',', '.')); if (v >= 0 && v <= max) set(q(v)); draw(); } }),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': `${label} mehr`, disabled: val >= max, onclick: () => { set(q(val + (val % 1 ? 0.5 : 1))); draw(); } }, icon('plus')));

  function drawPieces() {
    const left = total - cnt.reduce((a, b) => a + b, 0);
    const kc = n?.kcal && total ? (n.kcal * potServings) / total : null;
    const p = parts();
    fill(pieces,
      h('div', { class: 'piece-row' }, h('span', { class: 'grow' }, h('strong', { text: 'Insgesamt gemacht' }), h('span', { class: 'hint', text: kc ? `je Stück ${de(kc)} kcal` : 'Stück' })), step(total, (v) => { total = Math.max(0.5, v); }, 'Stück insgesamt')),
      ms.map((m, i) => h('div', { class: 'piece-row' }, h('span', { class: 'grow' }, h('strong', { text: m.name }), h('span', { class: 'hint', text: [n?.kcal ? `${de(n.kcal * potServings * p[i])} kcal` : null, n?.protein ? `${de(n.protein * potServings * p[i])} g Eiweiß` : null].filter(Boolean).join(' · ') })), step(cnt[i], (v) => { cnt[i] = v; }, `Stück für ${m.name}`))),
      h('p', { class: `hint piece-left${left < 0 ? ' over' : ''}`, role: 'status', text: left < 0 ? `Das sind ${num(-left)} mehr, als ihr gemacht habt.` : left > 0 ? `${num(left)} ${left === 1 ? 'bleibt' : 'bleiben'} übrig${kc ? ` (${de(kc * left)} kcal)` : ''}` : 'Alles aufgeteilt' }));
  }

  function draw(fromRange) {
    fill(modeSeg, [['g', 'Nach Gewicht'], ['stk', 'Nach Stück']].map(([id, l]) => h('button', { type: 'button', 'aria-pressed': String(mode === id), text: l, onclick: () => { mode = id; draw(); } })));
    pieces.hidden = mode !== 'stk';
    gramFields.hidden = mode === 'stk';
    if (mode === 'stk') { drawPieces(); return; }
    const sh = shares(f);
    const pc = percents(sh);
    const pot = Math.max(0, Number(potIn.value) || 0) * (1 - rest);
    if (!fromRange && ms.length === 2) range.value = String(Math.round(sh[0] * 100));
    fill(restSeg, [[0, 'Alles essen'], [1 / 3, '⅓ aufheben'], [0.5, 'Hälfte aufheben']].map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(rest === v), text: l, onclick: () => { rest = v; draw(); } })));
    fill(out, ms.map((m, i) => h('div', { class: 'plate' },
      h('div', { class: 'plate-dish', 'aria-hidden': 'true' }, h('i', { style: { width: `${46 + sh[i] * 62}px`, height: `${46 + sh[i] * 62}px` } })),
      h('div', { class: 'plate-name', text: m.name }),
      h('div', { class: 'plate-g', text: pot ? `${de(Math.round(pot * sh[i] / 5) * 5)} g` : `${pc[i]} %` }),
      h('div', { class: 'hint', text: [`${pc[i]} %`, n?.kcal ? `${de(n.kcal * potServings * (1 - rest) * sh[i])} kcal` : null, n?.protein ? `${de(n.protein * potServings * (1 - rest) * sh[i])} g Eiweiß` : null].filter(Boolean).join(' · ') }))));
  }

  fill(gramFields,
      out,
      ms.length === 2 ? range : null,
      h('div', { class: 'field' }, h('span', { text: 'Rest' }), restSeg),
      h('label', { class: 'field' }, h('span', { text: 'Fertiges Essen im Topf (g)' }), potIn, h('span', { class: 'hint', text: 'Geschätzt aus den Zutaten. Am genauesten wird es, wenn ihr den Topf kurz wiegt und das leere Gewicht abzieht.' })),
      h('div', { class: 'list' },
        h('button', { class: 'list-row', type: 'button', onclick: () => openMine(k, () => { f = ms.map((m) => factorOf(ctx, m.id, k.mySettings())); draw(); }) },
          h('span', { class: 'grow' }, h('div', { class: 'title', text: 'Mein Hunger' }), h('div', { class: 'sub', text: pub ? (pub.mode === 'fix' ? `Selbst festgelegt: ${fText(pub.f)}` : `Nach deinem Tagesziel: ${fText(now ?? pub.f)}`) : 'Noch halbe-halbe. Hier stellst du dein Verhältnis ein.' })), icon('right')),
        h('button', { class: 'list-row', type: 'button', onclick: async () => {
          const base = Math.min(...f) || 1;
          try { await saveCfg(ctx, { r: { [recipe.id]: Object.fromEntries(ms.filter((m) => m.id !== 'gast').map((m, i) => [m.id, Math.round((f[i] / base) * 100) / 100])) } }); toast(`Für „${recipe.title}“ gemerkt`); } catch (e) { toast(e.message || 'Speichern hat nicht geklappt.'); }
        } }, h('span', { class: 'grow' }, h('div', { class: 'title', text: 'Verhältnis für dieses Gericht merken' }), h('div', { class: 'sub', text: saved ? 'Es ist schon eines gemerkt' : 'Gilt dann für euch beide' })), icon('check'))));
  const sheet = openSheet({
    title: 'Ein Topf, zwei Teller', wide: true,
    body: [
      h('p', { class: 'hint', style: { marginTop: 0 }, text: `${recipe.title}, gekocht für ${potServings} ${potServings === 1 ? 'Portion' : 'Portionen'}` }),
      modeSeg, h('div', { style: { height: '14px' } }), pieces, gramFields,
    ],
    footer: [h('button', { class: 'btn', type: 'button', onclick: async () => {
      if (mode === 'stk' && (!(cnt[0] > 0) || cnt.reduce((x, y) => x + y, 0) > total)) { toast(cnt[0] > 0 ? 'So viele Stück habt ihr nicht gemacht.' : 'Bitte eintragen, wie viele Stück du hattest.'); return; }
      sheet.close();
      k.logRecipe(recipe, Math.round(potServings * parts()[0] * 100) / 100);
      // Aufteilung merken: die andere Person sieht ihre Stückzahl, wenn sie das Rezept öffnet
      if (mode === 'stk') await saveCfg(ctx, { s: { [recipe.id]: { n: total, pot: potServings, c: Object.fromEntries(ms.filter((m) => m.id !== 'gast').map((m) => [m.id, cnt[ms.indexOf(m)]])) } } }).catch(() => {});
    } }, icon('check'), 'Meinen Teller eintragen')],
  });
  draw();
  return { sheet };
}

// Persönlicher Faktor
export function openMine(k, after = () => {}) {
  const { ctx } = k;
  const cur = cfgOf(ctx).p?.[ctx.user.id] || { mode: 'auto' };
  const auto = autoFactor(k.mySettings());
  let mode = cur.mode === 'fix' ? 'fix' : 'auto';
  let f = cur.f ?? auto ?? 1;
  const seg = h('div', { class: 'segmented' });
  const box = h('div', {});
  const draw = () => {
    fill(seg, [['auto', 'Nach meinem Tagesziel'], ['fix', 'Selbst festlegen']].map(([id, l]) => h('button', { type: 'button', 'aria-pressed': String(mode === id), text: l, onclick: () => { mode = id; draw(); } })));
    fill(box, mode === 'auto'
      ? h('p', { class: 'hint', text: auto ? `Aus deinem Grundbedarf und Ziel ergibt sich ${fText(auto)}-mal eine normale Portion.` : 'Dafür fehlen noch deine Körperdaten (Küche → Ernährung). Bis dahin gilt eine normale Portion.' })
      : h('div', {}, h('div', { class: 'stepper' },
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Weniger', onclick: () => { f = clamp(f - 0.1); draw(); } }, icon('minus')),
        h('strong', { class: 'mine-f', text: f === 1 ? '1 Portion' : `${fText(f)} Portionen` }),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mehr', onclick: () => { f = clamp(f + 0.1); draw(); } }, icon('plus'))),
      h('p', { class: 'hint', text: '1 ist eine normale Portion. Bei 1,5 bekommst du anderthalbmal so viel wie jemand mit 1.' })));
  };
  draw();
  const sheet = openSheet({
    title: 'Mein Hunger',
    body: [seg, h('div', { style: { height: '14px' } }), box, h('p', { class: 'hint', text: 'Die andere Person sieht nur diesen Faktor, nicht deine Körperdaten oder Kalorien.' })],
    footer: [h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: async (e) => {
      e.currentTarget.disabled = true;
      try { await saveCfg(ctx, { p: { [ctx.user.id]: { mode, f: mode === 'auto' ? auto ?? 1 : f } } }); sheet.close(); toast('Gespeichert'); after(); } catch (err) { toast(err.message || 'Speichern hat nicht geklappt.'); }
    } })],
  });
}
