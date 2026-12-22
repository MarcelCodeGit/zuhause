// Körperdaten & Kalorien: eigener Dialog, erreichbar aus Ernährung und Sport. Nur für einen selbst sichtbar.
import { h, icon, toast, openSheet, todayISO, fill } from '../../ui.js';
import { bodyComplete, restingKcal, baseKcal, walkKcal, DEFAULT_STEP_GOAL } from './energy.js';

export const bodyOf = (row) => row?.settings?.body || null;
const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0;
const de = (x) => Math.round(x).toLocaleString('de-DE');

export function openBody({ mySettings, saveSettings, fixedKcal }) {
  const cur = { mode: 'auto', aim: 0, share: 1, stepGoal: DEFAULT_STEP_GOAL, ...(bodyOf(mySettings()) || {}) };
  const input = (attrs) => h('input', { class: 'input', type: 'number', inputmode: 'decimal', ...attrs });
  const kg = input({ min: '30', max: '250', step: '0.1', placeholder: 'kg', value: String(cur.kg || mySettings()?.settings?.weight || '') });
  const cm = input({ min: '120', max: '230', placeholder: 'cm', value: String(cur.cm || '') });
  const birth = h('input', { class: 'input', type: 'date', value: cur.birth || '', max: todayISO() });
  const goal = input({ min: '1000', max: '60000', step: '500', value: String(cur.stepGoal) });
  const out = h('div', { class: 'energy-out' });
  const segs = h('div');
  const read = () => ({ ...cur, kg: num(kg.value), cm: Math.round(num(cm.value)), birth: birth.value || null, stepGoal: Math.min(60000, Math.max(1000, Math.round(num(goal.value)) || DEFAULT_STEP_GOAL)) });
  const seg = (key, label, opts, hint) => h('div', { class: 'field' }, h('span', { text: label }),
    h('div', { class: 'segmented wrap' }, opts.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(cur[key] === v), text: l, onclick: () => { cur[key] = v; draw(); } }))),
    hint ? h('span', { class: 'hint', text: hint }) : null);
  function draw() {
    fill(segs,
      seg('sex', 'Geschlecht (für die Formel)', [['m', 'Mann'], ['w', 'Frau']]),
      seg('mode', 'Grundlage fürs Tagesziel', [['auto', 'Berechnen'], ['fix', `Mein festes Ziel (${de(fixedKcal)})`]]),
      cur.mode === 'auto' ? seg('aim', 'Ziel', [[-300, 'Langsam abnehmen −300'], [0, 'Gewicht halten'], [300, 'Aufbauen +300']]) : null,
      seg('share', 'Bewegung aufs Ziel anrechnen', [[1, 'ganz'], [0.75, '75 %'], [0.5, 'halb'], [0, 'gar nicht']], 'Verbrauch ist immer geschätzt. Mit 75 % oder „halb“ hast du einen Puffer.'));
    drawOut();
  }
  function drawOut() {
    const b = read();
    const t = todayISO();
    if (!bodyComplete(b, t)) { fill(out, h('p', { class: 'hint', text: 'Gewicht, Größe, Geburtsdatum und Geschlecht ausfüllen, dann rechnet die App hier live mit. Die Formel gilt für Erwachsene ab 18.' })); return; }
    const row = (l, v) => h('div', { class: 'eo-row' }, h('span', { text: l }), h('b', { text: v }));
    fill(out,
      row('Ruheumsatz (Mifflin-St Jeor)', `${de(restingKcal(b, t))} kcal`),
      row('× 1,2 für einen Alltag im Sitzen', `${de(baseKcal(b, t))} kcal`),
      row('10.000 Schritte zusätzlich', `+${de(walkKcal(10000, b))} kcal`));
  }
  [kg, cm, birth].forEach((i) => i.addEventListener('input', drawOut));
  draw();
  const sheet = openSheet({
    title: 'Körper & Kalorien',
    body: [
      h('p', { class: 'hint', style: { marginTop: 0 }, text: 'Nur du siehst diese Angaben.' }),
      h('div', { class: 'row' }, h('label', { class: 'field' }, h('span', { text: 'Gewicht (kg)' }), kg), h('label', { class: 'field' }, h('span', { text: 'Größe (cm)' }), cm)),
      h('label', { class: 'field' }, h('span', { text: 'Geburtsdatum' }), birth),
      segs, out,
      h('label', { class: 'field' }, h('span', { text: 'Schrittziel pro Tag' }), goal),
      h('p', { class: 'hint', text: 'Schätzwerte für gesunde Erwachsene, keine medizinische Beratung.' }),
    ],
    footer: [
      h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
      h('button', { class: 'btn', type: 'button', onclick: () => {
        const b = read();
        if (!bodyComplete(b, todayISO())) { toast('Bitte alle Körperdaten ausfüllen (ab 18 Jahren).'); return; }
        saveSettings({ body: { kg: b.kg, cm: b.cm, birth: b.birth, sex: b.sex, mode: b.mode, aim: b.aim, share: b.share, stepGoal: b.stepGoal }, weight: b.kg });
        sheet.close();
      } }, icon('check'), 'Speichern'),
    ],
  });
}

// Schritte von Hand eintragen oder korrigieren
export function openSteps({ coll, me, day, row }) {
  const inp = h('input', { class: 'input', type: 'number', inputmode: 'numeric', min: '0', max: '200000', value: row?.steps_manual != null ? String(row.steps_manual) : '', placeholder: row?.steps ? String(row.steps) : 'z. B. 8500' });
  const sheet = openSheet({
    title: 'Schritte eintragen',
    body: [h('label', { class: 'field' }, h('span', { text: new Date(`${day}T12:00`).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) }), inp),
      h('p', { class: 'hint', text: row?.steps ? `Automatisch gezählt: ${de(row.steps)}. Dein Wert hat Vorrang. Feld leeren = wieder automatisch.` : 'Dein Wert hat Vorrang vor der automatischen Zählung.' })],
    footer: [
      h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
      h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
        const empty = inp.value.trim() === '';
        const v = empty ? null : Math.round(num(inp.value));
        if (v != null && (v < 0 || v > 200000)) { toast('Bitte eine sinnvolle Zahl eingeben.'); return; }
        if (row) coll.patch(row.id, { steps_manual: v });
        else if (v != null) coll.insert({ user_id: me, day, steps: 0, steps_manual: v });
        sheet.close();
      } }),
    ],
  });
  inp.focus();
}
