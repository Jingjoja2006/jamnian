// JamNian service worker: keeps the app working without internet. Built by tools/build_pwa.js — do not edit by hand.
const VERSION = '0d997d318319';
const APP_VERSION = '1.58';
const MIN_SAFE = '1.57';
const CACHE = 'jamnian-' + VERSION;
const CORE = ['./', './index.html', './manifest.json', './icons/icon.png'];
const CDN = [
  "https://cdn.tailwindcss.com/3.4.17",
  "https://unpkg.com/lucide@1.83.0",
  "https://cdn.jsdelivr.net/npm/chart.js@4.6.2",
  "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js",
  "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@300;400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
];
const CDN_HOSTS = ['cdn.tailwindcss.com', 'unpkg.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE.map(u => new Request(u, { cache: 'reload' })));
    // libraries from other sites: stored as they are (a failure here must not stop the install)
    await Promise.all(CDN.map(async u => {
      try {
        const res = await fetch(new Request(u, { mode: 'no-cors' }));
        await cache.put(u, res);
      } catch (e) {}
    }));
    // first install: start right away. Later versions wait until the user taps "Update".
    if (!self.registration.active) self.skipWaiting();
  })());
});

self.addEventListener('message', event => {
  // only pages of this app (same origin, controlled windows) can ask
  if (!event.source || event.source.type !== 'window') return;
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data && event.data.type === 'VERSION' && event.ports && event.ports[0]) event.ports[0].postMessage({ version: APP_VERSION, minSafe: MIN_SAFE });
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('jamnian-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameSite = url.origin === self.location.origin;
  // the app page: from the cache (works offline); a new version arrives through a new service worker
  if (req.mode === 'navigate' && sameSite) {
    event.respondWith(caches.match('./index.html').then(r => r || fetch(req)));
    return;
  }
  // only the app files and the known libraries / fonts are cached; everything else (e.g. holiday sync) goes to the internet
  if (!sameSite && !CDN_HOSTS.includes(url.hostname)) return;
  event.respondWith((async () => {
    const hit = await caches.match(req, { ignoreSearch: sameSite });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && (res.ok || res.type === 'opaque') && !sameSite) {
        const cache = await caches.open(CACHE);
        cache.put(req, res.clone());
      }
      return res;
    } catch (e) {
      return hit || Response.error();
    }
  })());
});
