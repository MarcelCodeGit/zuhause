// Supabase Edge Function „place-photos“: sucht schöne Fotos zu Orten auf der Weltkarte.
// Quellen: Unsplash, Pexels und Pixabay. Alle drei sind kostenlos, brauchen aber je einen eigenen Schlüssel.
// Die Schlüssel stehen nur hier als Secret, nie in der App: UNSPLASH_ACCESS_KEY, PEXELS_API_KEY, PIXABAY_API_KEY.
// Einer reicht, mit allen dreien ist die Auswahl am größten. Ohne Schlüssel nimmt die Karte Wikimedia.
// Einrichten: Supabase → Edge Functions → Deploy a new function → Via Editor → Name „place-photos“,
// diesen Code einfügen, Deploy. Unter Settings „Verify JWT with legacy secret“ AUSschalten –
// die Funktion prüft selbst, ob jemand aus eurer App angemeldet ist.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

// Antworten einen Tag merken: schont die Gratis-Kontingente (Unsplash erlaubt 50 Anfragen pro Stunde)
const KEEP = 20 * 3600e3;
const memory = new Map();

const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();
const COMMON = new Set('der die das von und auf the of and de da do dos del la le les el los las san santa santo sao saint st pico monte lago lake see mount mountain berg playa praia beach strand cabo cape punta ponta schloss burg castle kirche church cathedral kathedrale museum park garten garden bei insel island city stadt'.split(' '));
// Steht der Ort im Text des Bildes? Allerweltswörter wie „Schloss“ zählen nicht
export function fits(place, text) {
  const t = fold(text).split(' '); const words = [...new Set(`${fold(place.name)} ${fold(place.en)}`.split(' '))].filter((w) => w.length > 2 && !COMMON.has(w));
  return words.some((w) => t.some((x) => x === w || (w.length > 5 && x.startsWith(w.slice(0, -1)))));
}
// Passende zuerst. Ohne Treffer im Text nur bei sehr bekannten Orten und nur die ersten beiden
export function best(place, list, n = 3) {
  return list.map((p, i) => ({ p, i, ok: fits(place, p.text) })).filter((x) => x.ok || (place.known && x.i < 2)).sort((a, b) => (b.ok - a.ok) || a.i - b.i).slice(0, n)
    .map(({ p, ok }, rank) => { const { text: _t, ...photo } = p; return { ...photo, rank: rank + (ok ? 0 : 1.5) }; });
}

const REF = '?utm_source=zuhause&utm_medium=referral';
export const SERVICES = {
  unsplash: {
    env: 'UNSPLASH_ACCESS_KEY', places: 4,
    request: (q, key) => [`https://api.unsplash.com/search/photos?${new URLSearchParams({ query: q, per_page: '8', orientation: 'landscape', content_filter: 'high' })}`, { Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' }],
    read: (j) => (j?.results || []).map((r) => ({ id: `u:${r.id}`, src: r.urls?.regular, big: r.urls?.full, small: r.urls?.small, w: r.width, h: r.height, by: r.user?.name || 'Unsplash', byLink: r.user?.links?.html ? `${r.user.links.html}${REF}` : null, link: `${r.links?.html || 'https://unsplash.com'}${REF}`, source: 'Unsplash', text: [r.description, r.alt_description, r.slug, ...(r.tags || []).map((t) => t.title)].filter(Boolean).join(' ') })),
  },
  pexels: {
    env: 'PEXELS_API_KEY', places: 8,
    request: (q, key) => [`https://api.pexels.com/v1/search?${new URLSearchParams({ query: q, per_page: '8', orientation: 'landscape' })}`, { Authorization: key }],
    read: (j) => (j?.photos || []).map((r) => ({ id: `p:${r.id}`, src: r.src?.large, big: r.src?.large2x, small: r.src?.medium, w: r.width, h: r.height, by: r.photographer || 'Pexels', byLink: r.photographer_url || null, link: r.url, source: 'Pexels', text: `${r.alt || ''} ${r.url || ''}` })),
  },
  pixabay: {
    env: 'PIXABAY_API_KEY', places: 8,
    request: (q, key) => [`https://pixabay.com/api/?${new URLSearchParams({ key, q: q.slice(0, 100), image_type: 'photo', orientation: 'horizontal', safesearch: 'true', per_page: '8' })}`, {}],
    read: (j) => (j?.hits || []).map((r) => ({ id: `x:${r.id}`, src: String(r.webformatURL || '').replace('_640.', '_960.'), big: r.largeImageURL, small: String(r.webformatURL || '').replace('_640.', '_340.'), w: r.imageWidth, h: r.imageHeight, by: r.user || 'Pixabay', byLink: null, link: r.pageURL, source: 'Pixabay', text: r.tags })),
  },
};
const https = (u) => typeof u === 'string' && /^https:\/\//.test(u);

async function ask(id, place, key, get) {
  const s = SERVICES[id]; const q = [place.en || place.name, place.area].filter(Boolean).join(' '); const mark = `${id}:${q}`;
  const old = memory.get(mark); let list = old && Date.now() - old.at < KEEP ? old.list : null;
  if (!list) {
    const [url, headers] = s.request(q, key); const c = new AbortController(); const t = setTimeout(() => c.abort(), 6000);
    try { const r = await get(url, { headers, signal: c.signal }); if (!r.ok) return []; list = s.read(await r.json()).filter((p) => https(p.src) && https(p.link)); } catch { return []; } finally { clearTimeout(t); }
    if (memory.size > 400) memory.clear();
    memory.set(mark, { at: Date.now(), list });
  }
  return best(place, list);
}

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

export async function handler(req, { checkAuth = isSignedIn, env = (k) => Deno.env.get(k), get = fetch } = {}) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply({ error: 'Nur POST.' }, 405);
  if (!(await checkAuth(req))) return reply({ error: 'Bitte in der App anmelden.' }, 401);
  let body;
  try { body = await req.json(); } catch { return reply({ error: 'Ungültige Anfrage.' }, 400); }
  const word = (x, n = 80) => String(x || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const places = (Array.isArray(body?.places) ? body.places : []).slice(0, 8).map((p) => ({ name: word(p?.name), en: word(p?.en), area: word(p?.area, 40), known: Boolean(p?.known) }));
  const on = Object.entries(SERVICES).map(([id, s]) => [id, String(env(s.env) || '').trim()]).filter(([, key]) => key);
  if (!on.length || !places.some((p) => p.name)) return reply({ services: on.map(([id]) => id), photos: [] });
  const jobs = [];
  for (const [id, key] of on) places.forEach((p, i) => { if (p.name && i < SERVICES[id].places) jobs.push(ask(id, p, key, get).then((l) => l.map((x) => ({ ...x, place: i })))); });
  return reply({ services: on.map(([id]) => id), photos: (await Promise.all(jobs)).flat() });
}

if (typeof Deno !== 'undefined') Deno.serve((req) => handler(req));
