// Prospekt lesen: Aus den Textstücken der PDF-Seiten werden Angebote. Rein, ohne Netz.
//
// So ist eine REWE-Seite aufgebaut: Der Produktname steht fett, darunter dünn das Kleingedruckte
// („je 400-g-Pckg.“, „(1 kg = 14.98)“), der Preis groß daneben, darunter oder darüber.
// Der Grundpreis ist die Kontrolle: Menge × Grundpreis muss den gedruckten Preis ergeben.
// Passt nichts, bleibt der Preis leer. Die App schreibt dann „Preis im Prospekt“, statt zu raten.

// ---------- Mengen und Grundpreise ----------
const num = (s) => Number(String(s).replace(',', '.'));
const FACTOR = { kg: 1000, g: 1, l: 1000, ml: 1, cl: 10 };
const kindOf = (unit) => (unit === 'kg' || unit === 'g' ? 'kg' : ['l', 'ml', 'cl'].includes(unit) ? 'l' : unit);
const UNIT = '(kg|g|ml|cl|l|WL|St(?:ück|k|\\.)?|m)';
const cleanUnit = (u) => u.toLowerCase().replace('.', '').replace(/^st.*/, 'st');

// „je 6 x 0,33-l-Fl.“ → { amount: 1980, kind: 'l' }. Steht ein Abtropfgewicht dabei, gilt der Grundpreis dafür.
export function quantity(text) {
  const drained = String(text).match(/(\d+(?:[.,]\d+)?)\s*-?\s*(kg|g)\s*-?\s*Abtropfgew/i);
  if (drained) return { amount: num(drained[1]) * FACTOR[drained[2].toLowerCase()], kind: 'kg' };
  const m = String(text).match(new RegExp(`je\\s+(?:ca\\.\\s*)?(?:(\\d+)\\s*[x×]\\s*)?(\\d+(?:[.,]\\d+)?)[\\s-]*${UNIT}(?![a-zäöü])`, 'i'));
  if (!m) return null;
  const unit = cleanUnit(m[3]);
  return { amount: (m[1] ? Number(m[1]) : 1) * num(m[2]) * (FACTOR[unit] || 1), kind: kindOf(unit) };
}
export function unitPrice(text) {
  const m = String(text).match(new RegExp(`\\(\\s*(\\d+(?:[.,]\\d+)?)?\\s*${UNIT}\\s*=\\s*(\\d{1,4})[.,](\\d{2})\\s*\\)`, 'i'));
  if (!m) return null;
  const unit = cleanUnit(m[2]);
  return { per: (m[1] ? num(m[1]) : 1) * (FACTOR[unit] || 1), kind: kindOf(unit), price: Number(`${m[3]}.${m[4]}`), text: m[0].slice(1, -1).trim() };
}
// Was müsste das Produkt kosten? { price, tol } oder null
export function expected(text) {
  const q = quantity(text);
  const u = unitPrice(text);
  if (!q || !u || q.kind !== u.kind || !(u.per > 0) || !(q.amount > 0)) return null;
  const parts = q.amount / u.per;
  return { price: u.price * parts, tol: 0.005 * parts + 0.0061 };
}
const fits = (value, e) => Math.abs(value - e.price) <= e.tol;

// ---------- Ein Produkt aus seinen Zeilen ----------
const COUNTRY = /^[A-ZÄÖÜ][A-Za-zäöüß.]+(?:\s?[/,]\s?[A-ZÄÖÜ][A-Za-zäöüß.]+)*\s?:$/;
const QTY = /(^|\s)je\s+(\d|ca\.|St|Bund|Topf|Pckg|Pack|Schale|Kopf|Btl|Beutel|Glas|Fl|Dose|Becher|Tafel|Netz|Tüte|Paar|Stück|Strauß|Pflanze|Set)/;

// Zeilen verbinden: „Hähnchen-“ + „Schnitzel“ → „Hähnchen-Schnitzel“, „Schnittblumen-“ + „nahrung“ → „Schnittblumennahrung“
export function joinLines(parts) {
  let out = '';
  for (const p of parts) {
    if (!out) out = p;
    else if (/[a-zäöüß.]-$/i.test(out) && !/^(und|oder|u\.|o\.|&)(\s|$)/.test(p)) out = /^[a-zäöü]/.test(p) ? out.slice(0, -1) + p : out + p;
    else out += ` ${p}`;
  }
  return out.replace(/\s+/g, ' ').trim();
}
const bare = (s) => s.replace(/[¹²³⁴⁵]/g, '').replace(/\*+(?=\s|$)/g, '').replace(/\s+/g, ' ').replace(/[\s,]+$/, '').trim();

// lines: [{ s, bold }] in Lesereihenfolge → { name, detail, origin, qty, unit, expect } oder null
export function product(lines) {
  const rows = lines.map((l) => ({ ...l, s: l.s.replace(/\s+/g, ' ').trim() })).filter((l) => l.s);
  let origin = '';
  if (rows.length > 1 && !rows[0].bold && COUNTRY.test(rows[0].s)) origin = rows.shift().s.replace(/\s?:$/, '');
  while (rows.length && !rows[0].bold) rows.shift();
  if (!rows.length) return null;
  // Fett nach dünn: Eine zweite Sorte („oder Tofu natur“) beginnt
  const sorts = [];
  for (const r of rows) {
    const last = sorts[sorts.length - 1];
    if (r.bold && (!last || last.small.length)) sorts.push({ name: [r.s], small: [] });
    else if (r.bold) last.name.push(r.s);
    else last.small.push(r.s);
  }
  const read = sorts.map((s) => ({ name: bare(joinLines(s.name)).replace(/^oder\s+/i, ''), small: joinLines(s.small) })).filter((s) => s.name);
  if (!read.length || !read.some((s) => QTY.test(s.small))) return null;
  // Hat nur eine Sorte eine Menge, gilt sie für alle
  const names = [];
  for (const s of read) if (!names.some((n) => n.toLowerCase() === s.name.toLowerCase() || n.toLowerCase().endsWith(` ${s.name.toLowerCase()}`))) names.push(s.name);
  const all = read.map((s) => s.small).join(' · ');
  const qty = (read.find((s) => QTY.test(s.small))?.small.match(/(?:^|\s)(je\s+[^(]*)/i)?.[1] || '').replace(/zzgl\..*$/i, '').replace(/[,\s]+$/, '').trim();
  const small = [...new Set(read.map((s) => bare(s.small.replace(/(^|\s)je\s.*$/i, '').replace(/\d+-g-Abtropfgew\.,?/i, '').replace(/,\s*$/, ''))).filter(Boolean))];
  return {
    name: names.join(' oder ').slice(0, 140), detail: small.join(' · ').slice(0, 180), origin: origin.slice(0, 60), qty: qty.slice(0, 60),
    unit: unitPrice(all)?.text || '', expect: read.map((s) => expected(s.small)).filter(Boolean),
  };
}

// ---------- Eine Seite aus der PDF ----------
// page: { w, h, items: [{ s, x, y, w, h, f, r }] } mit y von oben, r = Drehung in Grad
const gap = (a0, a1, b0, b1) => Math.max(0, b0 - a1, a0 - b1);

export function readPage(page) {
  const items = page.items.filter((i) => i.s && i.s.trim()).map((i) => ({ ...i, s: i.s.trim() }));

  // 1. Preise: „1.“ groß und „59“ kleiner und höher daneben, oder „1.59“ am Stück. Mit Stern: alter Preis
  const prices = [];
  const old = [];
  const used = new Set();
  for (const a of items) {
    if (/^\d{1,3}\.$/.test(a.s) && a.h >= 14) {
      const b = items.filter((c) => c !== a && c.f === a.f && /^\d\d$/.test(c.s) && c.h < a.h && c.x > a.x && c.x < a.x + a.w + a.h * 0.4 && Math.abs(c.y - a.y) < a.h * 0.6)
        .sort((p, q) => p.x - q.x)[0];
      if (b) { used.add(a); used.add(b); prices.push({ value: Number(a.s + b.s), x0: a.x, x1: b.x + b.w, y0: a.y - a.h * 0.72, y1: a.y, h: a.h }); }
    }
  }
  for (const a of items) {
    const m = a.s.match(/^(\d{1,3})[.,](\d\d)\s?(\*?)$/);
    if (used.has(a) || !m || a.h < 10) continue;
    const box = { value: Number(`${m[1]}.${m[2]}`), x0: a.x, x1: a.x + a.w, y0: a.y - a.h * 0.72, y1: a.y, h: a.h };
    const star = m[3] || items.some((c) => /^\*/.test(c.s) && c.s.length < 3 && Math.abs(c.x - (a.x + a.w)) < a.h * 0.5 && Math.abs(c.y - a.y) < a.h);
    const euro = items.some((c) => /^€/.test(c.s) && c.x > a.x && c.x - (a.x + a.w) < a.h && Math.abs(c.y - a.y) < 2);
    if (star) old.push(box); else if (!euro && a.s.includes('.')) prices.push(box);
  }

  // 2. Kleine Schrift zu Zeilen und Zeilen zu Blöcken. Die dünne Schrift ist die der Zeilen mit „je …“
  const small = items.filter((i) => Math.abs(i.r || 0) < 2 && i.h >= 5.5 && i.h <= 11 && !used.has(i)).sort((a, b) => a.y - b.y || a.x - b.x);
  const lines = [];
  for (const i of small) {
    const l = lines.find((c) => Math.abs(c.y - i.y) < 1.2 && i.x >= c.x1 - 1 && i.x - c.x1 < i.h * 0.7 && Math.abs(c.h - i.h) < 1);
    if (l) { l.s += (i.x - l.x1 > i.h * 0.12 && !/\s$/.test(l.s) ? ' ' : '') + i.s; l.x1 = i.x + i.w; } else lines.push({ s: i.s, x: i.x, x1: i.x + i.w, y: i.y, h: i.h, f: i.f });
  }
  const count = {};
  for (const l of lines) if (/^je\s|^\(\d* ?(kg|g|l|ml|WL|St)/.test(l.s)) count[l.f] = (count[l.f] || 0) + 1;
  const thin = Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!thin) return [];
  const blocks = [];
  for (const l of lines) {
    const b = blocks.filter((c) => Math.abs(c.x - l.x) < 2 && Math.abs(c.h - l.h) < 1 && l.y - c.y1 > l.h * 0.8 && l.y - c.y1 < l.h * 1.45).sort((p, q) => q.y1 - p.y1)[0];
    if (b) { b.lines.push(l); b.y1 = l.y; b.x1 = Math.max(b.x1, l.x1); } else blocks.push({ x: l.x, x1: l.x1, y0: l.y - l.h * 0.72, y1: l.y, h: l.h, lines: [l] });
  }
  const goods = [];
  for (const b of blocks) {
    const p = product(b.lines.map((l) => ({ s: l.s, bold: l.f !== thin })));
    if (p) goods.push({ ...p, box: { x0: b.x, x1: b.x1, y0: b.y0, y1: b.y1 } });
  }
  // Zweispaltige Texte: Ein Block, der mit „oder …“ beginnt, gehört zum Block links daneben
  for (const g of [...goods]) {
    const first = blocks.find((b) => b.x === g.box.x0 && b.y0 === g.box.y0)?.lines[0]?.s || '';
    if (!/^oder\s/i.test(first)) continue;
    const left = goods.filter((o) => o !== g && ((o.box.x0 < g.box.x0 && gap(o.box.y0, o.box.y1, g.box.y0, g.box.y1) < 12 && g.box.x0 - o.box.x1 < 90) || (Math.abs(o.box.x0 - g.box.x0) < 2 && g.box.y0 > o.box.y1 && g.box.y0 - o.box.y1 < 14)))
      .sort((a, b) => gap(a.box.x0, a.box.x1, g.box.x0, g.box.x1) - gap(b.box.x0, b.box.x1, g.box.x0, g.box.x1))[0];
    if (!left) continue;
    left.name = `${left.name} oder ${g.name}`.slice(0, 140);
    if (g.detail && !left.detail.includes(g.detail)) left.detail = [left.detail, g.detail].filter(Boolean).join(' · ').slice(0, 180);
    left.expect = [...left.expect, ...g.expect];
    left.box = { x0: Math.min(left.box.x0, g.box.x0), x1: Math.max(left.box.x1, g.box.x1), y0: Math.min(left.box.y0, g.box.y0), y1: Math.max(left.box.y1, g.box.y1) };
    goods.splice(goods.indexOf(g), 1);
  }

  // 3. Preis zum Text. Er steht rechts daneben oder darunter, beim großen Pfeil darüber, aber nie links
  const far = (g, p) => {
    const dx = gap(g.box.x0, g.box.x1, p.x0, p.x1);
    const dy = gap(g.box.y0, g.box.y1, p.y0, p.y1);
    return Math.hypot(dx * (p.x1 < g.box.x0 ? 6 : 1), dy * (p.y1 < g.box.y0 ? 1.3 : 1));
  };
  const limit = Math.max(150, page.h * 0.24);
  // Erst alle, bei denen der Grundpreis passt, dann der Rest mit den übrigen Preisen
  const match = (list, free, allowed) => {
    const cost = (g, p) => (p && allowed(g, p) && far(g, p) < limit ? far(g, p) : null);
    const got = new Map();
    const pairs = list.flatMap((g) => free.map((p) => [cost(g, p), g, p])).filter(([d]) => d != null).sort((a, b) => a[0] - b[0]);
    for (const [, g, p] of pairs) if (!got.has(g) && ![...got.values()].includes(p)) got.set(g, p);
    // Tauschen, solange es insgesamt kürzer wird oder mehr Produkte einen Preis bekommen
    for (let round = 0, better = true; better && round < 50; round++) {
      better = false;
      const all = [...free];
      for (const g of list) {
        for (const p of all) {
          if (got.get(g) === p || cost(g, p) == null) continue;
          const other = [...got].find(([, q]) => q === p)?.[0];
          const mine = got.get(g);
          const before = (mine ? cost(g, mine) : limit) + (other ? cost(other, p) : 0);
          const after = cost(g, p) + (other ? (cost(other, mine) ?? limit) : 0);
          if (after < before - 0.5) { got.set(g, p); if (other) { if (cost(other, mine) != null) got.set(other, mine); else got.delete(other); } better = true; }
        }
      }
    }
    return got;
  };
  const taken = new Set();
  const settle = (got, sure) => { for (const [g, p] of got) { g.price = p.value; g.tag = p; g.sure = sure; taken.add(p); } };
  settle(match(goods.filter((g) => g.expect.length), prices, (g, p) => fits(p.value, g.expect[0]) || g.expect.every((e) => fits(p.value, e))), true);
  settle(match(goods.filter((g) => !g.expect.length), prices.filter((p) => !taken.has(p)), () => true), false);

  // 4. Alter Preis steht direkt über dem neuen
  for (const o of old) {
    const p = [...taken].filter((q) => q.value < o.value && gap(q.x0, q.x1, o.x0, o.x1) < 12).sort((a, b) => gap(a.y0, a.y1, o.y0, o.y1) - gap(b.y0, b.y1, o.y0, o.y1))[0];
    if (p && gap(p.y0, p.y1, o.y0, o.y1) < p.h) { const g = goods.find((x) => x.tag === p); if (g) g.was = o.value; }
  }
  // 5. „0,20 € Bonus“ steht oben links auf der Karte, das Produkt weiter unten oder rechts daneben
  const labels = items.filter((i) => /^\d,\d\d( ?€)?$/.test(i.s) && i.h >= 11
    && items.some((c) => /^Bonus$/i.test(c.s) && Math.abs(c.x - i.x) < 14 && c.y > i.y && c.y - i.y < i.h * 1.2)
    && !items.some((c) => /aktionspreis|diesen artikel|rewe app/i.test(c.s) && Math.abs(c.x - i.x) < 60 && Math.abs(c.y - i.y) < 60)); // ohne Erklärkreis
  const passes = [
    (g, i) => g.box.x0 > i.x - 90 && g.box.x0 < i.x + 110 && g.box.y0 - i.y < page.h * 0.2,
    (g, i) => Math.abs(g.box.x0 - i.x) < 60 && g.box.y0 - i.y < page.h * 0.5 && !labels.some((o) => o !== i && Math.abs(o.x - i.x) < 60 && o.y > i.y && o.y < g.box.y0),
    (g, i) => g.box.x0 > i.x && g.box.x0 < i.x + page.w * 0.5 && g.box.y0 - i.y < page.h * 0.2,
  ];
  const open = new Set(labels);
  for (const ok of passes) {
    const pairs = [...open].flatMap((i) => goods.filter((g) => !g.bonus && g.box.y0 > i.y - 4 && !(g.tag && g.tag.y1 < i.y) && ok(g, i)).map((g) => [Math.hypot(g.box.x0 - i.x, (g.box.y0 - i.y) * 1.5), g, i])).sort((x, y) => x[0] - y[0]);
    for (const [, g, i] of pairs) if (!g.bonus && open.has(i)) { g.bonus = num(i.s.replace(/ ?€/, '')); open.delete(i); }
  }
  // Seiten ganz ohne Preise zeigen höchstens Bonus-Artikel
  return goods.filter((g) => g.price != null || g.bonus || prices.length).sort((a, b) => a.box.y0 - b.box.y0 || a.box.x0 - b.box.x0);
}

// ---------- Notlösung: Seite nur als Text ----------
// Gibt es die PDF einmal nicht, liefert der Betrachter den reinen Text. Dann zählen nur Preise, die der Grundpreis bestätigt.
const DETAIL = /^(je |\(|zzgl|versch|teilw|koffein|sorte|kl\.|klasse|ursprung|frz\.|ital\.|span\.|griech|dän|holl|dt\.|mind\.|natur\b|in |mit (?!stecker)|am |im |ohne |zum |zur |für |vom |von |aus |gefüllt|ganze |gemahlen|geröstet|gesalzen|gewürzt|geräuchert|reich |tiefgefr|vegan\b|trocken|halbtrocken|lieblich|feinherb|\d+([.,]\d+)?\s?%|\d+-g-abtropf|haltungsform|qualität|kocheig|sb-verpackt|paniert|würzig|salzig|süß\b|süß,|cremig|herzhaft|mager|große |kleine |tage |etikett|»|inkl\.|ca\.|alkohol|schweizer schnitt|schweizer hart|schweizer weich)/i;
const LABEL = /^(aktion|knaller|bonus|vegan|vegetarisch|neu|rabatt|\d{1,2} ?%|\d+,\d\d ?€|\d+ ?€|= \d+ spende|\d+ (packung|stück)|in der|rewe app|sammeln|auch .{1,22}|\d{1,3}\. ?\d{1,2}\*?|\d|[*¹²³].*|an der bedientheke.*|nur in .*|\+\+\+.*)$/i;

export function readText(text) {
  const lines = [];
  for (const raw of String(text || '').split('\n')) {
    let l = raw;
    if (/["{}]|https?:/.test(l)) l = l.replace(/"?https?:\/\/[^\s"]*"?,?/g, ' ').replace(/"(type|source|appearance|altText|altTextValue|fillMode)"\s*:?/g, ' ').replace(/"(image|embed|hotspot|no|yes|cover|contain|)"\s*,?/g, ' ').replace(/[{}]/g, ' ');
    l = l.replace(/\s+/g, ' ').trim();
    if (l && !/^[\s",:]+$/.test(l)) lines.push(l); else if (!raw.trim()) lines.push('');
  }
  const prices = new Set();
  for (const [i, l] of lines.entries()) {
    const m = l.match(/^(\d{1,3})\.(\d\d)$/);
    if (m) prices.add(Number(l));
    const s = /^\d$/.test(l) && (lines[i + 1] || '').match(/^(\d{1,3})\. ?(\d)$/); // „9“ + „1. 9“ → 1.99
    if (s) prices.add(Number(`${s[1]}.${l}${s[2]}`));
  }
  const goods = [];
  let block = [];
  const flush = () => {
    let named = false;
    let detail = false;
    const marked = block.map((s, i) => {
      if (i === 0 && COUNTRY.test(s)) return { s, bold: false };
      if (/^oder\s/.test(s) && detail) { detail = false; return { s, bold: true }; }
      if (named && (detail || DETAIL.test(s))) { detail = true; return { s, bold: false }; }
      named = true;
      return { s, bold: true };
    });
    const p = product(marked);
    if (p) goods.push(p);
    block = [];
  };
  for (const l of lines) {
    if (l === '' || LABEL.test(l)) { flush(); continue; }
    if (COUNTRY.test(l) && block.length) flush();
    block.push(l);
  }
  flush();
  if (!prices.size) return [];
  // Beim Text gehen Trennstriche verloren: „HähnchenBrustfilet“
  const mend = (s) => s.replace(/([a-zäöüß]{4,})([A-ZÄÖÜ][a-zäöüß]{3,})/g, '$1-$2').replace(/([a-zäöüß]{4,})([A-ZÄÖÜ][a-zäöüß]{3,})/g, '$1-$2');
  return goods.map((g) => {
    const price = g.expect.length ? [...prices].find((v) => g.expect.every((e) => fits(v, e))) ?? [...prices].find((v) => fits(v, g.expect[0])) : null;
    return { ...g, name: mend(g.name), price: price ?? null, sure: price != null };
  });
}

// ---------- Ganzer Prospekt ----------
// „53. Woche 2026. Gültig ab 28.12.2026“ → { week: '2026-53', from: '2026-12-28' }
export function readFront(text) {
  const t = String(text || '').replace(/\s+/g, ' ');
  const from = t.match(/G[üu]ltig (?:ab|vom)\s*(\d{1,2})\.\s?(\d{1,2})\.\s?(20\d\d)/i);
  const week = t.match(/(\d{1,2})\. ?(?:Kalender)?Woche ?(20\d\d)/i);
  return {
    week: week ? `${week[2]}-${week[1].padStart(2, '0')}` : null,
    from: from ? `${from[3]}-${from[2].padStart(2, '0')}-${from[1].padStart(2, '0')}` : null,
  };
}

// Zeile für die Datenbank: kurze Schlüssel, leere Felder fehlen
export function toRow(g, page) {
  const row = { n: g.name, pg: page };
  // „Sorte: siehe Etikett, Kl. I“ hilft niemandem
  const small = g.detail.replace(/Ursprung und Sorte: siehe Etikett,?|Sorte: siehe Etikett,?|\b(Kl\.|Qualität) I{1,3}\b,?|Ursprung: siehe Etikett,?/g, '').replace(/^[\s,·]+|[\s,·]+$/g, '').replace(/\s+/g, ' ');
  const d = [small, g.origin && `Herkunft: ${g.origin}`].filter(Boolean).join(' · ');
  if (d) row.d = d.slice(0, 200);
  if (g.price != null) row.p = g.price;
  if (g.was) row.o = g.was;
  if (g.unit) row.u = g.unit;
  if (g.qty) row.q = g.qty;
  if (g.bonus) row.b = g.bonus;
  return row;
}
