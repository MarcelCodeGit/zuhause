// Supabase Edge Function „recipe-import“: holt ein Rezept von einer Webseite.
// Fast alle Rezeptseiten (Chefkoch, Lecker, Kitchen Stories, Blogs …) beschreiben ihr Rezept
// zusätzlich maschinenlesbar (schema.org/Recipe als JSON-LD). Das lesen wir aus.
// Seit 2.3 auch für „Teilen an Zuhause“ (mode: any): Titel, Preis, Datum und Ort von Produkt-, Event- und Hotelseiten.
// Einrichten: Supabase → Edge Functions → Deploy a new function → Via Editor → Name „recipe-import“,
// diesen Code einfügen, Deploy. Unter Settings „Verify JWT with legacy secret“ AUSschalten –
// die Funktion prüft selbst, ob jemand aus eurer App angemeldet ist (funktioniert mit alten und neuen Supabase-Schlüsseln).

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const MAX_BYTES = 3_000_000;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', frac12: '½', frac14: '¼', frac34: '¾', deg: '°', ndash: '–', mdash: '—' };
export function clean(text) {
  return String(text ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+\d*);/gi, (m, n) => ENTITIES[n] ?? m)
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
}

// ISO-Dauer „PT1H30M“ → 90
export function minutes(iso) {
  const m = String(iso || '').match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!m) return null;
  const total = (Number(m[1] || 0) * 1440) + (Number(m[2] || 0) * 60) + Number(m[3] || 0);
  return total > 0 ? total : null;
}

function isRecipe(node) {
  const t = node?.['@type'];
  return t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'));
}
function findRecipe(node, depth = 0) {
  if (!node || depth > 6) return null;
  if (Array.isArray(node)) {
    for (const n of node) { const r = findRecipe(n, depth + 1); if (r) return r; }
    return null;
  }
  if (typeof node !== 'object') return null;
  if (isRecipe(node)) return node;
  for (const key of ['@graph', 'mainEntity', 'itemListElement']) {
    const r = findRecipe(node[key], depth + 1);
    if (r) return r;
  }
  return null;
}

function imageOf(img) {
  if (!img) return null;
  if (Array.isArray(img)) return imageOf(img[0]);
  if (typeof img === 'object') return imageOf(img.url || img.contentUrl);
  let url = String(img).trim();
  if (url.startsWith('//')) url = `https:${url}`;
  url = url.replace(/^http:\/\//, 'https://');
  return /^https:\/\//.test(url) && url.length <= 800 ? url : null;
}

function stepsOf(ins) {
  const out = [];
  const walk = (x) => {
    if (!x) return;
    if (typeof x === 'string') { clean(x).split(/\n+/).forEach((s) => { if (s.trim()) out.push(s.trim()); }); return; }
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (x.itemListElement) { walk(x.itemListElement); return; }
    if (x.text) out.push(clean(x.text));
    else if (x.name) out.push(clean(x.name));
  };
  walk(ins);
  return out.filter(Boolean).slice(0, 60).map((s) => s.slice(0, 1000));
}

function servingsOf(y) {
  const v = Array.isArray(y) ? y[0] : y;
  const m = String(v ?? '').match(/\d+/);
  const n = m ? Number(m[0]) : null;
  return n && n > 0 && n <= 50 ? n : null;
}

// HTML → Rezept oder null
export function parseRecipeHtml(html, sourceUrl) {
  const blocks = [...String(html).matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  for (const raw of blocks) {
    let json;
    try { json = JSON.parse(raw.trim()); } catch { try { json = JSON.parse(raw.trim().replace(/[\u0000-\u001f]+/g, ' ')); } catch { continue; } }
    const r = findRecipe(json);
    if (!r) continue;
    const ingredients = (Array.isArray(r.recipeIngredient) ? r.recipeIngredient : Array.isArray(r.ingredients) ? r.ingredients : [])
      .map(clean).filter(Boolean).slice(0, 80).map((s) => s.slice(0, 200));
    const title = clean(r.name).slice(0, 120);
    if (!title || !ingredients.length) continue;
    const kw = typeof r.keywords === 'string' ? r.keywords.split(',') : Array.isArray(r.keywords) ? r.keywords : [];
    const cats = [].concat(r.recipeCategory || [], r.recipeCuisine || []);
    return {
      title,
      source: sourceUrl,
      image: imageOf(r.image),
      servings: servingsOf(r.recipeYield),
      minutes: minutes(r.totalTime) || ((minutes(r.prepTime) || 0) + (minutes(r.cookTime) || 0)) || null,
      ingredients,
      steps: stepsOf(r.recipeInstructions),
      tags: [...new Set([...cats, ...kw].map(clean).filter((t) => t && t.length <= 30))].slice(0, 8),
    };
  }
  return null;
}

// ---------- Geteilte Links aller Art (mode: "any") ----------
const TYPES = {
  event: /Event$|^Festival$/, stay: /^(Hotel|LodgingBusiness|VacationRental|Hostel|Resort|BedAndBreakfast|Apartment|Campground)$/,
  product: /^(Product|ProductGroup|IndividualProduct)$/, place: /^(Restaurant|CafeOrCoffeeShop|BarOrPub|FoodEstablishment|TouristAttraction|Museum|Park|LocalBusiness|HealthSpa|SportsActivityLocation|Place)$/,
};
const typesOf = (n) => [].concat(n?.['@type'] || []).map(String);
function allNodes(node, out = [], depth = 0) {
  if (!node || depth > 5 || out.length > 200) return out;
  if (Array.isArray(node)) { node.forEach((x) => allNodes(x, out, depth + 1)); return out; }
  if (typeof node !== 'object') return out;
  out.push(node);
  for (const k of ['@graph', 'mainEntity', 'itemListElement', 'item', 'hasVariant']) allNodes(node[k], out, depth + 1);
  return out;
}
function priceOf(offers) {
  for (const o of [].concat(offers || [])) {
    const v = Number(String(o?.price ?? o?.lowPrice ?? [].concat(o?.priceSpecification || [])[0]?.price ?? '').replace(',', '.'));
    const cur = o?.priceCurrency || [].concat(o?.priceSpecification || [])[0]?.priceCurrency;
    if (v > 0 && v < 1e6 && (!cur || cur === 'EUR')) return Math.round(v * 100) / 100;
  }
  return null;
}
export function parsePage(html, sourceUrl) {
  const text = String(html);
  const recipe = parseRecipeHtml(text, sourceUrl);
  if (recipe) return { kind: 'recipe', title: recipe.title, image: recipe.image, recipe };
  const meta = {};
  for (const m of text.matchAll(/<meta\b[^>]*>/gi)) {
    const key = m[0].match(/(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
    const val = m[0].match(/content\s*=\s*"([^"]*)"/i)?.[1] ?? m[0].match(/content\s*=\s*'([^']*)'/i)?.[1];
    if (key && val && !(key in meta)) meta[key] = clean(val);
  }
  const nodes = [];
  for (const m of text.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { allNodes(JSON.parse(m[1].trim().replace(/[\u0000-\u001f]+/g, ' ')), nodes); } catch { /* kaputtes JSON */ }
  }
  let kind = 'page'; let node = null;
  for (const [k, re] of Object.entries(TYPES)) { node = nodes.find((n) => typesOf(n).some((t) => re.test(t)) && n.name); if (node) { kind = k; break; } }
  if (kind === 'page' && /product/.test(meta['og:type'] || '')) kind = 'product';
  if (kind === 'page' && /event/.test(meta['og:type'] || '')) kind = 'event';
  const title = clean(node?.name || meta['og:title'] || meta['twitter:title'] || text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').slice(0, 160);
  if (!title) return null;
  const start = kind === 'event' ? String(node?.startDate || meta['event:start_time'] || '').match(/^(\d{4}-\d\d-\d\d)(?:T(\d\d:\d\d))?/) : null;
  const loc = [].concat(node?.location || node || [])[0];
  const adr = loc?.address;
  const place = kind === 'page' || kind === 'product' ? '' : [kind === 'event' ? loc?.name : '', typeof adr === 'string' ? adr : adr?.addressLocality].filter((x) => typeof x === 'string').map(clean).filter(Boolean).join(', ').slice(0, 80);
  const metaPrice = Number(String(meta['product:price:amount'] || meta['og:price:amount'] || meta.price || '').replace(',', '.'));
  return {
    kind, title, source: sourceUrl,
    description: clean(node?.description || meta['og:description'] || meta.description || '').slice(0, 300),
    image: imageOf(node?.image) || imageOf(meta['og:image']),
    price: kind === 'product' ? priceOf(node?.offers) ?? (metaPrice > 0 ? metaPrice : null) : null,
    day: start?.[1] || null, time: start?.[2] && start[2] !== '00:00' ? start[2] : null, place,
  };
}

function safeUrl(input) {
  let u;
  try { u = new URL(String(input || '').trim()); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal') || /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':')) return null;
  if (u.href.length > 800) return null;
  return u;
}

async function readLimited(res) {
  const reader = res.body?.getReader();
  if (!reader) return await res.text();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    chunks.push(value);
    if (size > MAX_BYTES) { await reader.cancel(); break; }
  }
  const all = new Uint8Array(size > MAX_BYTES ? MAX_BYTES : size);
  let off = 0;
  for (const c of chunks) { const part = c.subarray(0, Math.min(c.length, all.length - off)); all.set(part, off); off += part.length; if (off >= all.length) break; }
  return new TextDecoder('utf-8').decode(all);
}

const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

// Nur angemeldete Nutzer: Supabase Auth fragen, ob der mitgeschickte Login gültig ist.
export async function isSignedIn(req) {
  const auth = req.headers.get('authorization') || '';
  const apikey = req.headers.get('apikey') || '';
  const base = typeof Deno !== 'undefined' ? Deno.env.get('SUPABASE_URL') : '';
  if (!base || !/^Bearer\s+\S+\.\S+\.\S+$/.test(auth) || !apikey) return false;
  try {
    const res = await fetch(`${base}/auth/v1/user`, { headers: { Authorization: auth, apikey } });
    return res.ok;
  } catch {
    return false;
  }
}

export async function handler(req, { checkAuth = isSignedIn } = {}) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply({ error: 'Nur POST.' }, 405);
  if (!(await checkAuth(req))) return reply({ error: 'Bitte in der App anmelden.' }, 401);
  let body;
  try { body = await req.json(); } catch { return reply({ error: 'Ungültige Anfrage.' }, 400); }
  const url = safeUrl(body?.url);
  if (!url) return reply({ error: 'Bitte einen gültigen Link (https://…) einfügen.' }, 400);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    let current = url;
    let res;
    for (let hop = 0; hop < 4; hop++) {
      res = await fetch(current.href, {
        redirect: 'manual', signal: ctrl.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ZuhauseRezeptImport/1.0)', Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'de-DE,de;q=0.9' },
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        const next = safeUrl(new URL(res.headers.get('location'), current).href);
        if (!next) return reply({ error: 'Die Seite leitet auf eine unzulässige Adresse um.' }, 400);
        current = next;
        continue;
      }
      break;
    }
    if (!res.ok) return reply({ error: `Die Seite antwortet nicht (Fehler ${res.status}).` }, 502);
    const html = await readLimited(res);
    if (body?.mode === 'any') {
      const page = parsePage(html, current.href);
      return page ? reply(page) : reply({ error: 'Auf der Seite wurde nichts Lesbares gefunden.' }, 422);
    }
    const recipe = parseRecipeHtml(html, current.href);
    if (!recipe) return reply({ error: 'Auf der Seite wurde kein Rezept gefunden. Du kannst es auch selbst eintippen.' }, 422);
    return reply(recipe);
  } catch (e) {
    return reply({ error: e?.name === 'AbortError' ? 'Die Seite lädt zu lange.' : 'Die Seite konnte nicht geladen werden.' }, 502);
  } finally {
    clearTimeout(timer);
  }
}

if (typeof Deno !== 'undefined') Deno.serve((req) => handler(req));
