// Service Worker: macht die App offline nutzbar und empfängt Push-Nachrichten.
// Bei Änderungen an der App die Versionsnummer erhöhen.
const VERSION = 'zuhause-v3.6.0';
const KEEP = ['zuhause-share', 'zuhause-karte', 'zuhause-erde']; // Geteiltes, gemerkte Orte und die Erdkugel überleben Updates
const SHELL = [
  './',
  'index.html',
  'config.js',
  'manifest.webmanifest',
  'css/app.css',
  'css/licht.css',
  'css/karte.css',
  'fonts/geist-latin-wght-normal.woff2',
  'fonts/geist-latin-ext-wght-normal.woff2',
  'js/theme-init.js',
  'js/app.js',
  'js/ui.js',
  'js/backend.js',
  'js/sync.js',
  'js/art.js',
  'js/art-food.js',
  'js/share.js',
  'js/push.js',
  'js/install.js',
  'js/modules/index.js',
  'js/modules/shopping/shopping.js',
  'js/modules/shopping/catalog.js',
  'js/modules/shopping/bulk.js',
  'js/modules/shopping/mengen.js',
  'js/modules/shopping/trip.js',
  'js/modules/shopping/templates.js',
  'js/modules/angebote/angebote.js',
  'js/modules/angebote/stand.js',
  'js/modules/angebote/geschmack.js',
  'js/modules/angebote/gericht.js',
  'js/modules/angebote/vorlieben.js',
  'js/modules/angebote/gerichte.js',
  'js/modules/angebote/gerichte-liste.js',
  'js/modules/angebote/waren.js',
  'js/modules/angebote/marke.js',
  'js/modules/angebote/auswahl.js',
  'js/modules/angebote/speicher.js',
  'js/modules/angebote/coupons.js',
  'js/modules/angebote/coupon-bild.js',
  'js/modules/angebote/coupon-blatt.js',
  'js/modules/kitchen/kitchen.js',
  'js/modules/kitchen/plates.js',
  'js/modules/heute/heute.js',
  'js/modules/heute/quick.js',
  'js/modules/heute/proposals.js',
  'js/modules/heute/blind.js',
  'js/modules/settings/display.js',
  'js/modules/kitchen/label.js',
  'js/modules/kitchen/products.js',
  'js/modules/kitchen/common.js',
  'js/modules/kitchen/recipes.js',
  'js/modules/kitchen/ideas.js',
  'js/modules/kitchen/plan.js',
  'js/modules/kitchen/pantry.js',
  'js/modules/kitchen/nutrition.js',
  'js/modules/kitchen/ingredients.js',
  'js/modules/kitchen/foods.js',
  'data/foods.json',
  'js/modules/travel/travel.js',
  'js/modules/travel/common.js',
  'js/modules/travel/form.js',
  'js/modules/travel/link.js',
  'js/modules/travel/detail.js',
  'js/modules/travel/airports.js',
  'js/modules/travel/guide.js',
  'js/modules/travel/goals.js',
  'js/modules/travel/world/index.js',
  'js/modules/travel/world/map.js',
  'js/modules/travel/world/style.js',
  'js/modules/travel/world/geo.js',
  'js/modules/travel/world/data.js',
  'data/places.json',
  'data/names.json',
  'data/borders.json',
  'data/ansicht/satellit.webp',
  'data/ansicht/natur.webp',
  'data/ansicht/schlicht.webp',
  'data/ansicht/grau.webp',
  'js/modules/wir/wir.js',
  'js/modules/wir/common.js',
  'js/modules/wir/calendar.js',
  'js/modules/wir/ocr.js',
  'js/modules/wir/costs.js',
  'js/modules/wir/dates.js',
  'js/modules/wir/date-ideas.js',
  'js/modules/geld/geld.js',
  'js/modules/geld/calc.js',
  'js/modules/geld/savings.js',
  'js/modules/geld/tax.js',
  'js/modules/geld/tax-rules.js',
  'js/modules/geld/tax-calc.js',
  'js/modules/geld/steuer-rueck.js',
  'js/modules/geld/lohn-lesen.js',
  'js/modules/geld/receipt.js',
  'js/modules/anschaffungen/anschaffungen.js',
  'js/modules/wir/bucket.js',
  'js/modules/wir/sport.js',
  'js/modules/body/energy.js',
  'js/modules/body/profile.js',
  'js/modules/lernen/curriculum.js',
  'js/modules/lernen/srs.js',
  'js/modules/lernen/blocks.js',
  'js/modules/lernen/widgets.js',
  'js/modules/lernen/lernen.js',
  'js/modules/lernen/lessons/w01.js',
  'js/modules/lernen/lessons/w02.js',
  'js/modules/lernen/lessons/w03.js',
  'js/modules/lernen/lessons/w04.js',
  'js/modules/lernen/lessons/w05.js',
  'js/modules/lernen/lessons/w06.js',
  'js/modules/lernen/lessons/w07.js',
  'js/modules/lernen/lessons/w08.js',
  'js/modules/settings/settings.js',
  'vendor/supabase.js',
  'vendor/maplibre-gl.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'icons/badge-96.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // einzeln laden, damit eine fehlende Datei nicht alles abbricht
    await Promise.all(SHELL.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== VERSION && !KEEP.includes(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

// Netz zuerst (damit Updates sofort ankommen), bei schlechtem Netz nach 2,5 s aus dem Speicher.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method === 'POST' && url.origin === self.location.origin && url.pathname.endsWith('/teilen')) { event.respondWith(takeShare(request)); return; }
  if (request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return; // Supabase & Co. nie zwischenspeichern
  if (url.pathname.includes('/data/earth/')) { event.respondWith(cacheFirst(request)); return; }
  event.respondWith(networkFirst(request, event));
});

// Kacheln der Erdkugel ändern sich nie: einmal laden, dann vom Gerät
async function cacheFirst(request) {
  const cache = await caches.open('zuhause-erde');
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone()).catch(() => {});
  return response;
}

// „Teilen“ aus einer anderen App: Text und Fotos kurz auf dem Gerät ablegen, share.js holt sie ab und löscht sie
async function takeShare(request) {
  try {
    const form = await request.formData();
    const text = (k) => String(form.get(k) || '').slice(0, 20000);
    const files = form.getAll('file').filter((f) => f && typeof f !== 'string' && f.size).slice(0, 12);
    await caches.delete('zuhause-share');
    const cache = await caches.open('zuhause-share');
    for (const [i, f] of files.entries()) await cache.put(`./shared-file${i || ''}`, new Response(f, { headers: { 'Content-Type': f.type || 'image/jpeg' } }));
    await cache.put('./shared-info', new Response(JSON.stringify({ title: text('title'), text: text('text'), url: text('url'), files: files.map((f) => ({ name: String(f.name || '').slice(0, 200), type: f.type || 'image/jpeg', at: f.lastModified || 0 })) }), { headers: { 'Content-Type': 'application/json' } }));
  } catch { /* share.js meldet, dass nichts ankam */ }
  return Response.redirect('./?shared=1', 303);
}

async function networkFirst(request, event) {
  const cache = await caches.open(VERSION);
  const network = fetch(request, { cache: 'no-cache' }).then((response) => {
    if (response.ok && response.type === 'basic') {
      const saving = cache.put(request, response.clone()).catch(() => {});
      try { event.waitUntil(saving); } catch { /* Ereignis schon beendet – speichert trotzdem */ }
    }
    return response;
  });
  network.catch(() => {}); // Fehler werden unten behandelt
  const timeout = new Promise((resolve) => setTimeout(resolve, 2500, 'timeout'));
  try {
    const first = await Promise.race([network, timeout]);
    if (first !== 'timeout') return first;
    const cached = await match(cache, request);
    return cached || await network;
  } catch {
    const cached = await match(cache, request);
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const shell = await cache.match('index.html');
      if (shell) return shell;
    }
    return new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}

function match(cache, request) {
  return cache.match(request, { ignoreSearch: request.mode === 'navigate' });
}

// ---------- Push ----------
// Preis-Alarme bringen ihren Text mit. Die Einkaufsliste und der Prospekt wecken nur: Dann fragt das Handy selbst
// in eurer Datenbank nach, was es anzeigen soll. So läuft kein Text über Google oder Apple.
try { self.window = self; importScripts('config.js'); } catch { /* ohne Einstellungen bleibt der allgemeine Text */ }

self.addEventListener('push', (event) => { event.waitUntil(onPush(event)); });

async function onPush(event) {
  if (event.data) {
    let data;
    try { data = event.data.json(); } catch { data = { body: event.data.text() }; }
    return show(data);
  }
  await pause(1500); // oft kommen gleich mehrere Artikel hintereinander
  const list = await askInbox();
  const fresh = (list || []).filter((m) => m.fresh).slice(0, 3);
  if (!fresh.length) return show(list?.[0] ? { ...list[0], silent: true } : { title: 'Zuhause', body: 'Es gibt etwas Neues in eurer App.', tag: 'neu' });
  const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find((c) => c.visibilityState === 'visible');
  const mustShow = !/Chrome|Chromium|Firefox/.test(self.navigator?.userAgent || ''); // Apple verlangt immer eine Mitteilung
  for (const m of fresh) {
    if (open && m.topic === 'einkauf' && !mustShow) open.postMessage({ type: 'notice', title: m.title, url: m.url }); // App ist offen: kleiner Hinweis reicht
    else await show(m);
  }
}

async function askInbox() {
  const { supabaseUrl, supabaseKey } = self.ZUHAUSE_CONFIG || {};
  const sub = await self.registration.pushManager.getSubscription().catch(() => null);
  if (!supabaseUrl || !supabaseKey || !sub) return null;
  for (const wait of [0, 2000, 4000]) { // frisch geweckt ist das Netz manchmal noch nicht da
    await pause(wait);
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 6000);
    try {
      const res = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/rest/v1/rpc/push_fetch`, {
        method: 'POST', signal: stop.signal, headers: { apikey: supabaseKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_endpoint: sub.endpoint }),
      });
      if (res.ok) return await res.json();
      if (res.status < 500) return null;
    } catch { /* noch einmal */ } finally { clearTimeout(timer); }
  }
  return null;
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

function show(data) {
  return self.registration.showNotification(data.title || 'Zuhause', {
    body: data.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/badge-96.png',
    tag: data.tag || undefined,
    renotify: Boolean(data.tag) && !data.silent,
    silent: Boolean(data.silent) || undefined,
    data: { url: data.url || './' },
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || './', self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.registration.scope)) {
        client.postMessage({ type: 'navigate', url: target });
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});
