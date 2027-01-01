// JamNian service worker: keeps the app working without internet. Built by tools/build_pwa.js — do not edit by hand.
const VERSION = '0e97ebc60c54';
const APP_VERSION = '2.0';
const MIN_SAFE = '1.73';
const CACHE = 'jamnian-' + VERSION;
// the app's own files, including the libraries in vendor/ (same site)
const CORE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./vendor/fonts.css",
  "./vendor/lucide.min.js",
  "./vendor/chart.umd.min.js",
  "./vendor/xlsx.bundle.js",
  "./vendor/tailwind.css",
  "./vendor/fonts/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko20yw.woff2",
  "./vendor/fonts/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko40yyygA.woff2",
  "./vendor/fonts/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko50yyygA.woff2",
  "./vendor/fonts/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko70yyygA.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE-vU1Z-JHa74.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE-vU1ZOJHa74.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE-vU1auJH.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE-vU1fuJHa74.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE1vI1Z-JHa74.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE1vI1ZOJHa74.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE1vI1auJH.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE1vI1fuJHa74.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEovQ1Z-JHa74.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEovQ1ZOJHa74.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEovQ1auJH.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEovQ1fuJHa74.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEsvM1Z-JHa74.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEsvM1ZOJHa74.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEsvM1auJH.woff2",
  "./vendor/fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEsvM1fuJHa74.woff2",
  "./vendor/fonts/m8JPje1VVIzcq1HzJq2AEdo2Tj_qvLqMB9YgVcM.woff2",
  "./vendor/fonts/m8JPje1VVIzcq1HzJq2AEdo2Tj_qvLqMBNYgVcM.woff2",
  "./vendor/fonts/m8JPje1VVIzcq1HzJq2AEdo2Tj_qvLqMCdYg.woff2",
  "./vendor/fonts/m8JPje1VVIzcq1HzJq2AEdo2Tj_qvLqMHdYgVcM.woff2"
];
// 2.0: the receipt reader's files (vendor/tesseract/, about 10 MB) are not in CORE. They are kept in their own cache after
// the first use, so an app update does not download them again. Its name carries a hash of those files (made by the build),
// so changed files get a new cache, and activate deletes every other jamnian-* cache (the older jamnian-ocr-* ones too).
const OCR_CACHE = 'jamnian-ocr-e3489fd4';
const OCR_DIR = new URL('vendor/tesseract/', self.registration.scope).pathname;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE.map(u => new Request(u, { cache: 'reload' })));
    // first install: start right away. Later versions wait until the user taps "Update".
    if (!self.registration.active) self.skipWaiting();
  })());
});

self.addEventListener('message', event => {
  // only pages of this app (same origin, controlled windows) can ask
  if (!event.source || event.source.type !== 'window') return;
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data && event.data.type === 'VERSION' && event.ports && event.ports[0]) event.ports[0].postMessage({ version: APP_VERSION, minSafe: MIN_SAFE, build: VERSION });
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
    // the receipt reader's files: from OCR_CACHE, else from the network and then kept there (a normal same-site answer only)
    const isOcr = url.pathname.startsWith(OCR_DIR);
    event.respondWith((async () => {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (isOcr && res.ok && res.status === 200 && res.type === 'basic') {
          try { const cache = await caches.open(OCR_CACHE); await cache.put(url.origin + url.pathname, res.clone()); } catch (e) {}
        }
        return res;
      } catch (e) { return Response.error(); }
    })());
    return;
  }
  // other sites (e.g. holiday sync) go straight to the internet
});
