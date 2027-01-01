// JamNian service worker: keeps the app working without internet. Built by tools/build_pwa.js — do not edit by hand.
const VERSION = 'f4951a013130';
const APP_VERSION = '2.0';
const MIN_SAFE = '1.73';
const CACHE = 'jamnian-' + VERSION;
// the app's own files, including the libraries in vendor/ (same site)
const CORE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon.png",
  "./vendor/lucide.min.js",
  "./vendor/chart.umd.min.js",
  "./vendor/xlsx.bundle.js",
  "./vendor/tailwind.css"
];
// Google Fonts: requested as CORS and kept only when the answer is a normal (non-opaque) one
const FONTS = [
  "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@300;400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
// receipt reader (Tesseract.js from jsDelivr): only these paths, kept only when the answer is a CORS one
const OCR_HOST = 'cdn.jsdelivr.net';
const OCR_PATHS = ['/npm/tesseract.js@', '/npm/tesseract.js-core@', '/npm/@tesseract.js-data/'];
// 2.0: the receipt reader's files (about 10 MB, their addresses carry their version) are kept in their own cache,
// so an app update does not download them again
const OCR_CACHE = 'jamnian-ocr-v1';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE.map(u => new Request(u, { cache: 'reload' })));
    // fonts from Google: a failure here must not stop the install
    await Promise.all(FONTS.map(async u => {
      try {
        const res = await fetch(new Request(u, { mode: 'cors', credentials: 'omit' }));
        if (res.ok && res.type === 'cors') await cache.put(u, res);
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
    await Promise.all(keys.filter(k => k.startsWith('jamnian-') && k !== CACHE && k !== OCR_CACHE).map(k => caches.delete(k)));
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
  if (sameSite) {
    event.respondWith((async () => {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try { return await fetch(req); } catch (e) { return Response.error(); }
    })());
    return;
  }
  // other sites: only the fonts and the receipt reader are handled here; everything else (e.g. holiday sync) goes straight to the internet
  const isFont = url.protocol === 'https:' && FONT_HOSTS.includes(url.hostname);
  const isOcr = url.protocol === 'https:' && url.hostname === OCR_HOST && OCR_PATHS.some(p => url.pathname.startsWith(p));
  if (!isFont && !isOcr) return;
  event.respondWith((async () => {
    const hit = await caches.match(isFont ? url.href : req, { ignoreVary: true });
    if (hit) return hit;
    try {
      // fonts are asked for as CORS so the answer can be read (and kept); an opaque answer is never stored
      const res = await fetch(isFont ? new Request(url.href, { mode: 'cors', credentials: 'omit' }) : req);
      if (res.ok && res.status === 200 && res.type === 'cors') {
        try { const cache = await caches.open(isOcr ? OCR_CACHE : CACHE); await cache.put(isFont ? url.href : req, res.clone()); } catch (e) {}
      }
      return res;
    } catch (e) {
      return Response.error();
    }
  })());
});
