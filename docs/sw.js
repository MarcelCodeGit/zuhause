// Service Worker: macht die App offline nutzbar und empfängt Push-Nachrichten.
// Bei Änderungen an der App die Versionsnummer erhöhen.
const VERSION = 'zuhause-v2.2.2';
const SHELL = [
  './',
  'index.html',
  'config.js',
  'manifest.webmanifest',
  'css/app.css',
  'css/licht.css',
  'fonts/geist-latin-wght-normal.woff2',
  'fonts/geist-latin-ext-wght-normal.woff2',
  'js/theme-init.js',
  'js/app.js',
  'js/ui.js',
  'js/backend.js',
  'js/sync.js',
  'js/push.js',
  'js/install.js',
  'js/modules/index.js',
  'js/modules/shopping/shopping.js',
  'js/modules/shopping/catalog.js',
  'js/modules/shopping/bulk.js',
  'js/modules/shopping/trip.js',
  'js/modules/shopping/templates.js',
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
  'js/modules/kitchen/plan.js',
  'js/modules/kitchen/pantry.js',
  'js/modules/kitchen/nutrition.js',
  'js/modules/kitchen/ingredients.js',
  'js/modules/kitchen/foods.js',
  'data/foods.json',
  'js/modules/travel/travel.js',
  'js/modules/travel/common.js',
  'js/modules/travel/form.js',
  'js/modules/travel/detail.js',
  'js/modules/travel/airports.js',
  'js/modules/travel/guide.js',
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
    for (const key of await caches.keys()) if (key !== VERSION) await caches.delete(key);
    await self.clients.claim();
  })());
});

// Netz zuerst (damit Updates sofort ankommen), bei schlechtem Netz nach 2,5 s aus dem Speicher.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Supabase & Co. nie zwischenspeichern
  event.respondWith(networkFirst(request, event));
});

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
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data?.text() }; }
  const title = data.title || 'Zuhause';
  const options = {
    body: data.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/badge-96.png',
    tag: data.tag || undefined,
    renotify: Boolean(data.tag),
    data: { url: data.url || './' },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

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
