// „Steuer“: Studien- und Berufskosten sammeln – privat je Person – mit Erklärung und WISO-Spickzettel.
import { h, icon, toast, openSheet, confirmDialog, todayISO, fill } from '../../ui.js';
import { euro } from '../wir/common.js';
import { PROFILES, CATEGORIES, CAT_BY_ID, amountOf, kurz, summarize, wasZaehlt, WISO_BASE, pauschbetrag, pendlerPerDay, homeofficeRule } from './tax-rules.js';
import { parseReceipt, prefillMeta } from './receipt.js';
import { recognize } from '../wir/ocr.js';
import { leseDateien, lohnEinladung, rueckFakten, rueckHero, rueckPunkte, stand, wirkung } from './steuer-rueck.js';

const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0;
const fmtDay = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }) : '');

export function taxView(g) {
  const el = h('div', { class: 'tax' });
  const thisYear = Number(todayISO().slice(0, 4));
  let year = thisYear;
  let wartend = null; // geteilte Datei, bis das Profil gewählt ist

  const cfg = () => g.mySettings()?.settings?.tax || {};
  const profileOf = (y) => cfg().profiles?.[y] || cfg().profiles?.[Object.keys(cfg().profiles || {}).sort().pop()] || null;
  const mine = () => g.tax.all().filter((i) => !i.user_id || i.user_id === g.me);
  const setProfile = (p) => g.saveSettings({ tax: { ...cfg(), profiles: { ...(cfg().profiles || {}), [year]: p } } });

  // Alles, was der Bereich „Wie viel kommt zurück?“ (steuer-rueck.js) braucht
  const kontext = () => {
    const profile = profileOf(year);
    return {
      g, year, profile, P: PROFILES[profile], st: stand(mine(), year, profile), alle: mine, felder,
      kategorie: categorySheet, eintragen: pickCategory, scannen: scanReceipt, profilWechseln: changeProfile,
      spickzettel: () => cheatSheet(summarize(mine().filter((i) => CAT_BY_ID[i.category]?.for.includes(profile)), { year, profile }), profile),
      gespeichert: (y) => { year = y; draw(); toast('Gespeichert. So viel kommt zurück.'); },
    };
  };

  function draw() {
    const profile = profileOf(year);
    const items = mine();
    const yearsWithData = new Set(items.map((i) => i.year));
    const years = [thisYear - 4, thisYear - 3, thisYear - 2, thisYear - 1, thisYear];
    const yearSeg = h('div', { class: 'segmented compact year-seg' }, years.map((y) => h('button', { type: 'button', 'aria-pressed': String(y === year), onclick: () => { year = y; draw(); } }, String(y), yearsWithData.has(y) && y !== year ? h('i', { class: 'dot' }) : null)));
    const privacy = h('p', { class: 'tax-private' }, icon('key'), h('span', { text: 'Nur du siehst diese Einträge. Jede Person hat ihren eigenen Steuerbereich.' }));

    if (!profile) {
      fill(el, yearSeg, h('section', { class: 'card tax-setup' },
        h('h3', { class: 'section-title', text: `Was hast du ${year} gemacht?` }),
        h('p', { class: 'hint', text: 'Davon hängt ab, wie deine Kosten zählen und wo sie in WISO hingehören. Du kannst das je Jahr ändern.' }),
        Object.entries(PROFILES).map(([id, p]) => h('button', { class: 'list-row', type: 'button', onclick: () => setProfile(id) },
          h('span', { class: 'emoji', text: p.emoji }), h('span', { class: 'grow' }, h('div', { class: 'title', text: p.label })), icon('right')))), privacy);
      return;
    }

    const P = PROFILES[profile];
    const cats = CATEGORIES.filter((c) => c.for.includes(profile));
    const t = kontext();
    if (wartend) { const f = wartend; wartend = null; setTimeout(() => leseDateien(kontext(), f), 50); }
    const frist = year === thisYear - 4 ? h('p', { class: 'tax-warn' }, icon('clock'), h('span', { text: `Eine freiwillige Erklärung für ${year} muss bis 31.12.${thisYear} beim Finanzamt sein. Danach verfällt die Erstattung.` })) : null;
    const s = summarize(items.filter((i) => cats.some((c) => c.id === i.category)), { year, profile, marginal: [0.25, 0.35] });
    const employed = s.employed;
    const heroMsg = employed
      ? (s.effective > 0 ? `${euro(s.effective)} über dem Pauschbetrag (${euro(s.pausch)}) – das bringt grob ${euro(s.saving[0])}–${euro(s.saving[1])} Erstattung.` : `Noch ${euro(s.pausch - s.total)} bis zum Pauschbetrag von ${euro(s.pausch)} – den zieht das Finanzamt ohnehin ab. Erst darüber bringt jeder Euro etwas.`)
      : (s.total > 0 ? `Das senkt zuerst die Steuer auf deinen Lohn dieses Jahres. Der Rest wird als Verlust festgestellt und mindert später dein Einkommen im Job – grob ${euro(s.saving[0])}–${euro(s.saving[1])} weniger Steuer.` : 'Trag ein, was dich Studium bzw. Promotion kostet. Auch ohne Einkommen lohnt sich das – als Verlustvortrag für später.');
    const hero = h('section', { class: 'cost-hero tax-hero' },
      h('div', { class: 'ch-top' },
        h('div', {}, h('div', { class: 'ch-label', text: `Absetzbar ${year}` }), h('div', { class: 'ch-big', text: euro(s.total) })),
        h('button', { class: 'tax-profile', type: 'button', onclick: () => changeProfile() }, h('span', { text: `${P.short}` }), icon('edit'))),
      employed ? h('div', { class: 'ch-bar', 'aria-hidden': 'true' }, h('span', { style: { width: `${Math.min(100, (s.total / s.pausch) * 100)}%` } })) : null,
      h('p', { class: 'ch-msg', text: heroMsg }),
      h('div', { class: 'ch-actions' },
        h('button', { class: 'btn light small', type: 'button', onclick: () => pickCategory() }, icon('plus'), 'Kosten eintragen'),
        h('button', { class: 'btn light small', type: 'button', onclick: () => scanReceipt() }, icon('camera'), 'Beleg scannen'),
        h('button', { class: 'btn light ghosty small', type: 'button', onclick: () => cheatSheet(s, profile) }, icon('list'), 'WISO-Spickzettel')));

    const intro = h('details', { class: 'card tax-intro' }, h('summary', { text: `So zählt es bei dir: ${P.label}` }), h('p', { class: 'hint', text: P.intro }));
    const warn = s.missingReceipts ? h('p', { class: 'tax-warn' }, icon('clock'), h('span', { text: `${s.missingReceipts === 1 ? '1 Eintrag' : `${s.missingReceipts} Einträge`} ohne Beleg – Quittung/Rechnung aufheben (Foto reicht meist), falls das Finanzamt nachfragt.` })) : null;

    if (t.st.lohn) {
      const noch = year === thisYear && todayISO().slice(5, 7) === '12' ? h('p', { class: 'tax-private' }, icon('clock'), h('span', { text: `Was du bis 31.12. bezahlst, zählt noch für ${year}.` })) : null;
      fill(el, yearSeg, frist, rueckHero(t), rueckFakten(t), noch, rueckPunkte(t), warn, intro, privacy);
      return;
    }

    const zeile = (c) => {
      const v = s.byCat.get(c.id);
      let sub = v ? `${v.items.length} ${v.items.length === 1 ? 'Eintrag' : 'Einträge'}` : (c.single ? 'Pauschale – einmal berechnen' : c.id === 'oepnv' ? 'nur wenn teurer als die Fahrtpauschale' : 'noch nichts');
      let muted = false;
      if (c.id === 'fahrt' && v && s.oepnv > s.fahrt) { sub += ' · Ticket ist höher, zählt nicht'; muted = true; }
      if (c.id === 'oepnv' && v && s.fahrt >= s.oepnv) { sub += ' · Pauschale ist höher, zählt nicht'; muted = true; }
      return h('button', { class: 'list-row tax-row' + (v ? '' : ' is-empty') + (muted ? ' muted' : ''), type: 'button', onclick: () => categorySheet(c) },
        h('span', { class: 'emoji', text: c.emoji }),
        h('span', { class: 'grow' }, h('div', { class: 'title', text: kurz(c, profile) }), h('div', { class: 'sub', text: sub })),
        h('span', { class: 'cost-amt' }, h('strong', { text: v ? euro(v.total, v.total % 1 ? 2 : 0) : '–' })));
    };

    fill(el, yearSeg, frist, hero, lohnEinladung(t), privacy, warn, intro, h('section', { class: 'card tax-cats' }, h('h3', { class: 'section-title', text: 'Kostenarten' }), cats.filter((c) => !c.art).map(zeile)),
      h('section', { class: 'card tax-cats' }, h('h3', { class: 'section-title', text: 'Außerdem absetzbar' }), cats.filter((c) => c.art).map(zeile)),
      h('p', { class: 'hint small-print', text: 'Sätze für das gewählte Steuerjahr (2026: 0,38 €/km ab dem ersten Kilometer, Homeoffice 6 €/Tag bis 1.260 €). Keine Steuerberatung – in Grenzfällen hilft die WISO-Hilfe oder ein Lohnsteuerhilfeverein.' }));
  }

  function changeProfile() {
    const sheet = openSheet({
      title: `Profil für ${year}`,
      body: Object.entries(PROFILES).map(([id, p]) => h('button', { class: 'list-row', type: 'button', 'aria-pressed': String(profileOf(year) === id), onclick: () => { setProfile(id); sheet.close(); } },
        h('span', { class: 'emoji', text: p.emoji }), h('span', { class: 'grow' }, h('div', { class: 'title', text: p.label }), h('div', { class: 'sub', text: p.intro.split('. ')[0] + '.' })), profileOf(year) === id ? icon('check') : null)),
    });
  }

  function pickCategory() {
    const profile = profileOf(year);
    const sheet = openSheet({
      title: 'Was möchtest du eintragen?',
      body: CATEGORIES.filter((c) => c.for.includes(profile)).map((c) => h('button', { class: 'list-row', type: 'button', onclick: () => { sheet.close(); c.single ? editEntry(c, mine().find((i) => i.year === year && i.category === c.id)) : editEntry(c); } },
        h('span', { class: 'emoji', text: c.emoji }), h('span', { class: 'grow' }, h('div', { class: 'title', text: titelVon(c) })), icon('right'))),
    });
  }

  const titelVon = (c) => (profileOf(year) === 'job' && c.job) || c.label;
  function explain(c) {
    return h('div', { class: 'tax-explain' },
      h('h4', { text: 'Was zählt dazu?' }), h('ul', {}, wasZaehlt(c, profileOf(year)).map((t) => h('li', { text: t }))),
      h('h4', { text: 'So wird gerechnet' }), h('p', { text: c.how }),
      h('h4', { text: 'In WISO eintragen' }), h('p', { class: 'wiso-path' }, icon('right'), h('span', { text: c.wiso })));
  }

  function categorySheet(c) {
    const list = mine().filter((i) => i.year === year && i.category === c.id).sort((a, b) => String(b.day || '').localeCompare(String(a.day || '')));
    const sheet = openSheet({
      title: titelVon(c),
      body: [
        explain(c),
        list.length ? h('h4', { class: 'tax-h4', text: `Deine Einträge ${year}` }) : null,
        list.map((i) => h('button', { class: 'list-row', type: 'button', onclick: () => { sheet.close(); editEntry(c, i); } },
          h('span', { class: 'grow' }, h('div', { class: 'title', text: i.title || c.label }), h('div', { class: 'sub', text: [fmtDay(i.day), i.has_receipt ? 'Beleg ✓' : (c.fields.length && !c.single ? 'ohne Beleg' : ''), i.note].filter(Boolean).join(' · ') })),
          h('span', { class: 'cost-amt' }, h('strong', { text: euro(amountOf(i), 2) })))),
      ],
      footer: [
        h('button', { class: 'btn secondary', type: 'button', text: 'Schließen', onclick: () => sheet.close() }),
        c.single && list.length ? null : h('button', { class: 'btn', type: 'button', onclick: () => { sheet.close(); editEntry(c); } }, icon('plus'), c.single ? 'Berechnen' : 'Eintrag'),
      ],
    });
  }

  // Eingabefelder einer Kostenart, auch für den Steuer-Check. lesen() → meta
  function felder(c, start, onChange) {
    const inputs = {};
    const els = c.fields.map((f) => {
      let inp;
      if (f.type === 'select') {
        inp = h('select', { class: 'input' }, f.options.map(([v, l]) => h('option', { value: v, text: l, selected: String(start[f.id] ?? f.options[0][0]) === v })));
      } else {
        const val = start[f.id] ?? f.def ?? '';
        inp = h('input', { class: 'input', type: 'number', inputmode: f.type === 'money' ? 'decimal' : 'numeric', min: '0', step: f.type === 'money' ? '0.01' : '1', max: f.type === 'pct' ? '100' : undefined, value: String(val), placeholder: f.type === 'money' ? '0,00' : '0' });
      }
      inputs[f.id] = inp;
      inp.addEventListener('input', onChange);
      inp.addEventListener('change', onChange);
      return h('label', { class: 'field' }, h('span', { text: f.label }), inp, f.hint ? h('span', { class: 'hint', text: f.hint }) : null);
    });
    const lesen = () => { const m = { ...start }; for (const f of c.fields) m[f.id] = f.type === 'select' ? inputs[f.id].value : num(inputs[f.id].value); return m; };
    return { els, lesen, inputs };
  }

  function editEntry(c, it = null, pre = null) {
    const meta = { ...(it?.meta || pre?.meta || {}) };
    const st = kontext().st;
    const preview = h('div', { class: 'tax-preview' });
    const titleIn = h('input', { class: 'input', value: it?.title || pre?.title || '', maxlength: '120', placeholder: c.single ? c.label : 'z. B. Fachbuch Biochemie' });
    const dayIn = h('input', { class: 'input', type: 'date', value: it?.day || pre?.day || (year === thisYear ? todayISO() : `${year}-12-31`), min: `${year}-01-01`, max: `${year}-12-31` });
    const receiptIn = h('input', { type: 'checkbox', checked: it ? !!it.has_receipt : Boolean(pre?.has_receipt) });
    const noteIn = h('input', { class: 'input', value: it?.note || '', maxlength: '300', placeholder: 'optional' });
    const F = felder(c, meta, () => update());
    const readMeta = F.lesen;
    function update() {
      const m = readMeta();
      const v = c.calc(m, year, dayIn.value);
      let detail = '';
      if (c.id === 'fahrt') detail = `${euro(pendlerPerDay(year, m.km), 2)} pro Fahrtag`;
      if (c.id === 'homeoffice') { const r = homeofficeRule(year); detail = m.days > r.maxDays ? `höchstens ${r.maxDays} Tage zählen` : `${euro(r.perDay)} pro Tag`; }
      if (c.id === 'arbeitsmittel' && m.kind === 'other' && num(m.price) > 952) detail = 'über 952 € – wird über die Nutzungsdauer verteilt (dieses Jahr anteilig)';
      const w = wirkung(c, st, year, m, dayIn.value, it?.id);
      if (w && (st.lohn || w[1])) detail = [detail, w[0] ? `Bringt dir ${w[0]} Erstattung.` : '', w[1]].filter(Boolean).join(' ');
      fill(preview, h('span', { text: c.art === 'kap' ? 'Einbehaltene Steuer' : 'Absetzbar' }), h('strong', { text: euro(v, 2) }), detail ? h('small', { text: detail }) : null);
    }
    dayIn.addEventListener('input', update);
    update();
    const sheet = openSheet({
      title: titelVon(c),
      body: [
        h('details', { class: 'tax-explain-box' }, h('summary', { text: 'Was zählt & wo in WISO?' }), explain(c)),
        h('label', { class: 'field', style: { marginTop: '12px' } }, h('span', { text: 'Bezeichnung' }), titleIn),
        F.els,
        c.single ? null : h('label', { class: 'field' }, h('span', { text: 'Datum (bezahlt am)' }), dayIn),
        preview,
        c.single ? null : h('label', { class: 'check-row' }, receiptIn, h('span', { text: 'Beleg vorhanden (Rechnung, Quittung, Kontoauszug)' })),
        h('label', { class: 'field', style: { marginTop: '12px' } }, h('span', { text: 'Notiz' }), noteIn),
      ],
      footer: [
        it ? h('button', { class: 'btn danger', type: 'button', onclick: async () => {
          if (!await confirmDialog('Eintrag löschen?', { ok: 'Löschen', danger: true })) return;
          g.tax.remove(it.id); sheet.close();
        } }, icon('trash'), 'Löschen') : h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
        h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: () => {
          const m = readMeta();
          const amount = c.calc(m, year, dayIn.value);
          if (!(amount > 0)) { toast('Bitte die Angaben ausfüllen – es kommt noch 0 € heraus.'); return; }
          const data = { year, category: c.id, title: titleIn.value.trim().slice(0, 120), amount, meta: m, day: c.single ? null : (dayIn.value || null), has_receipt: c.single ? false : receiptIn.checked, note: noteIn.value.trim().slice(0, 300) };
          if (it) g.tax.patch(it.id, data); else g.tax.insert({ ...data, user_id: g.me });
          sheet.close();
          toast(`${euro(amount, 2)} gespeichert`);
        } }),
      ],
    });
    if (!it && !pre) (c.fields[0] ? F.inputs[c.fields[0].id] : titleIn).focus();
  }

  // ---------- Beleg per Foto ----------
  function scanReceipt() {
    const file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true });
    document.body.append(file);
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      file.remove();
      if (!f) return;
      const bar = h('div', { class: 'ocr-progress' }, h('i'));
      const info = h('p', { class: 'hint', text: 'Beleg wird gelesen … (passiert nur auf deinem Gerät)' });
      const wait = openSheet({ title: 'Beleg lesen', body: [info, bar] });
      let text = '';
      try { text = await recognize(f, (p) => { bar.firstChild.style.width = `${p}%`; }); } catch (e) { wait.close(); toast(`Lesen ging nicht: ${e.message}`); return; }
      wait.close();
      reviewReceipt(parseReceipt(text, { today: todayISO() }), text);
    });
    file.click();
  }

  function reviewReceipt(r, text) {
    const profile = profileOf(year);
    const cats = CATEGORIES.filter((c) => c.for.includes(profile) && !['fahrt', 'homeoffice', 'konto', 'telefon'].includes(c.id));
    let cat = cats.some((c) => c.id === r.category) ? r.category : cats.find((c) => c.id === 'sonstiges')?.id || cats[0]?.id;
    const amountIn = h('input', { class: 'input', type: 'text', inputmode: 'decimal', value: r.amount != null ? r.amount.toFixed(2).replace('.', ',') : '', placeholder: '0,00' });
    const dayIn = h('input', { class: 'input', type: 'date', value: r.day || todayISO(), max: todayISO() });
    const titleIn = h('input', { class: 'input', value: r.merchant || '', maxlength: '120', placeholder: 'Händler / Bezeichnung' });
    const catRow = h('div', { class: 'tax-catpick' });
    const drawCats = () => fill(catRow, cats.map((c) => h('button', { type: 'button', class: 'chip-btn', 'aria-pressed': String(c.id === cat), text: `${c.short || c.label}`, onclick: () => { cat = c.id; drawCats(); } })));
    drawCats();
    const found = [r.amount != null ? 'Betrag' : null, r.day ? 'Datum' : null, r.merchant ? 'Händler' : null].filter(Boolean);
    const sheet = openSheet({
      title: '🧾 Beleg erkannt',
      body: [
        h('p', { class: 'hint', style: { marginTop: 0 }, text: found.length ? `Gefunden: ${found.join(', ')} – bitte kurz prüfen.` : 'Leider kaum etwas erkannt – bitte von Hand ergänzen (Tipp: Bon flach hinlegen, gutes Licht).' }),
        h('div', { class: 'row' }, h('label', { class: 'field' }, h('span', { text: 'Betrag (€)' }), amountIn), h('label', { class: 'field' }, h('span', { text: 'Datum' }), dayIn)),
        h('label', { class: 'field' }, h('span', { text: 'Händler / Bezeichnung' }), titleIn),
        h('div', { class: 'field' }, h('span', { text: 'Kostenart (Vorschlag)' }), catRow),
        h('p', { class: 'hint', text: 'Das Foto wird nicht gespeichert – bitte den Originalbeleg aufheben.' }),
      ],
      footer: [
        h('button', { class: 'btn secondary', type: 'button', text: 'Abbrechen', onclick: () => sheet.close() }),
        h('button', { class: 'btn', type: 'button', onclick: () => {
          const amount = Number(String(amountIn.value).replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
          const day = dayIn.value || todayISO();
          const y = Number(day.slice(0, 4));
          if (y !== year && y >= thisYear - 4 && y <= thisYear) { year = y; draw(); }
          sheet.close();
          editEntry(CAT_BY_ID[cat], null, { title: titleIn.value.trim(), day, has_receipt: true, meta: prefillMeta(cat, amount > 0 ? Math.round(amount * 100) / 100 : null, text) });
        } }, 'Weiter', icon('right')),
      ],
    });
  }

  function cheatText(s, profile) {
    const lines = [];
    const P = PROFILES[profile];
    lines.push(`Steuererklärung ${s.year} – ${P.label}`, '');
    const st = kontext().st;
    if (st.lohnRows.length) {
      lines.push('Lohnsteuerbescheinigung (Anlage N, am einfachsten per Belegabruf):');
      for (const r of st.lohnRows) lines.push(...[['Bruttolohn', 'brutto', 3], ['Lohnsteuer', 'lst', 4], ['Soli', 'soli', 5], ['Kirchensteuer', 'kist', 6]].filter(([, k]) => r.meta[k] != null).map(([l, k, z]) => `• Zeile ${z}, ${l}: ${euro(r.meta[k], 2)}${r.meta.art === 'slip' ? ' (laut Abrechnung)' : ''}`));
      lines.push('');
    }
    lines.push('Alles unter:', `${WISO_BASE} (Anlage N)`, '');
    for (const c of CATEGORIES) {
      const v = s.byCat.get(c.id);
      if (!v || c.art) continue;
      if (c.id === 'fahrt' && s.oepnv > s.fahrt) continue;
      if (c.id === 'oepnv' && s.fahrt >= s.oepnv) continue;
      lines.push(`• ${c.label}: ${euro(v.total, 2)}`);
      lines.push(`  → ${c.wiso.replace(`${WISO_BASE} → `, '… → ')}`);
      if (c.id === 'fahrt') { const m = v.items[0]?.meta || {}; lines.push(`  (Entfernung ${m.km} km, ${m.days} Arbeitstage eintragen – WISO rechnet selbst)`); }
      if (c.id === 'homeoffice') { const m = v.items[0]?.meta || {}; lines.push(`  (${m.days} Tage eintragen)`); }
      if (v.items.length > 1) v.items.forEach((i) => lines.push(`    – ${i.title || c.label}: ${euro(i.value, 2)}`));
    }
    lines.push('', `Summe: ${euro(s.total, 2)}`);
    const mehr = CATEGORIES.filter((c) => c.art && s.byCat.get(c.id));
    if (mehr.length) lines.push('', 'Außerdem:', ...mehr.flatMap((c) => { const v = s.byCat.get(c.id); return [`• ${c.label}: ${euro(v.total, 2)}`, `  → ${c.wiso}`]; }));
    return lines.join('\n');
  }

  function cheatSheet(s, profile) {
    const employed = profile === 'promotion_job' || profile === 'job';
    const lossy = !employed;
    const steps = [
      `In WISO das Steuerjahr ${s.year} öffnen und unter „Persönliches“ dich selbst anlegen. Seid ihr verheiratet, entscheidet ihr hier über die Zusammenveranlagung – sonst macht jede/r eine eigene Erklärung.`,
      'Unter „Arbeitnehmer, Betriebsrentner und Pensionäre“ → „Einnahmen“ die Lohnsteuerbescheinigung(en) eintragen bzw. per Belegabruf holen (Werkstudentenjob, Stelle). Ohne Lohn: diesen Teil überspringen, die Werbungskosten trotzdem eintragen.',
      `Dann „Ausgaben (Werbungskosten)“ öffnen und die Beträge unten in die passenden Punkte eintragen. Wenn du einen Punkt nicht findest: oben in WISO nach dem Stichwort suchen.`,
      lossy ? 'Bei Studium/Promotion: Wenn WISO fragt, ob es sich um eine Erstausbildung handelt – Nein (der Master bzw. die Promotion ist eine Zweitausbildung). Nur dann zählen die Kosten als Werbungskosten.' : null,
      lossy ? 'Verlustvortrag: WISO erstellt automatisch die „Erklärung zur Feststellung des verbleibenden Verlustvortrags“, wenn die Werbungskosten höher als die Einnahmen sind. Kontrolliere vor dem Absenden, dass sie mitgeschickt wird.' : null,
      lossy ? 'Tipp: In der Anlage „Sonstiges“ kannst du beim Verlustrücktrag „0“ eintragen. Dann wird der ganze Verlust in die Zukunft vorgetragen, wo dein Steuersatz höher ist – statt ins Vorjahr mit wenig Einkommen.' : null,
      'Belege nur aufheben, nicht mitschicken – das Finanzamt fragt nach, wenn es sie sehen will.',
      lossy ? `Rückwirkend: Für Jahre ohne Abgabe kannst du die Verlustfeststellung noch bis zu 7 Jahre später beantragen, eine normale freiwillige Erklärung 4 Jahre (für ${thisYear - 4} also bis 31.12.${thisYear}!).` : `Freiwillige Erklärung: bis zu 4 Jahre rückwirkend (für ${thisYear - 4} also bis 31.12.${thisYear}!).`,
    ].filter(Boolean);
    const text = cheatText(s, profile);
    openSheet({
      title: `WISO-Spickzettel ${s.year}`,
      wide: true,
      body: [
        h('ol', { class: 'wiso-steps' }, steps.map((t) => h('li', { text: t }))),
        h('h4', { class: 'tax-h4', text: 'Deine Beträge' }),
        s.total || s.byCat.size ? h('pre', { class: 'wiso-pre', text: text }) : h('p', { class: 'hint', text: 'Noch keine Beträge für dieses Jahr.' }),
        h('p', { class: 'hint', text: 'Die Menünamen können je nach WISO-Version leicht abweichen. Keine Steuerberatung.' }),
      ],
      footer: [h('button', { class: 'btn', type: 'button', onclick: async () => {
        try { await navigator.clipboard.writeText(text); toast('Kopiert – z. B. in Notizen einfügen'); } catch { toast('Kopieren ging nicht – bitte markieren und kopieren.'); }
      } }, icon('copy'), 'Beträge kopieren')],
    });
  }

  // „Teilen → Zuhause“ mit einer Lohn-PDF oder einem Foto davon
  const einlesen = (files) => { if (profileOf(year)) leseDateien(kontext(), files); else { wartend = files; toast('Wähle zuerst, was du in dem Jahr gemacht hast.'); } };
  return { el, draw, einlesen };
}
