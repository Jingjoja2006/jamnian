// Builds the installable web app (PWA) folder from JamNian.html. Usage: node tools/build_pwa.js
// Output: d:\JamNian\pwa\  -> upload everything inside it to GitHub (see pwa\วิธีอัปโหลด.txt).
// JamNian.html stays the one source file: it still works in HTML Keep, and the same file becomes pwa/index.html.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..') : 'd:/JamNian';
const SRC = path.join(ROOT, 'JamNian.html');
const OUT = path.join(ROOT, 'pwa');

const html = fs.readFileSync(SRC, 'utf8');
fs.mkdirSync(path.join(OUT, 'icons'), { recursive: true });

// 1. the page itself
fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');

// 2. icon: the logo already inside the page (240 x 240 PNG)
const m = html.match(/<link rel="apple-touch-icon" href="data:image\/png;base64,([^"]+)"/);
if (!m) throw new Error('logo not found in JamNian.html');
const png = Buffer.from(m[1], 'base64');
const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
fs.writeFileSync(path.join(OUT, 'icons', 'icon.png'), png);

// 3. manifest
const manifest = {
  name: 'JamNian (จำเนียร)',
  short_name: 'JamNian',
  description: 'บันทึกรายรับ-รายจ่าย • Expense tracker',
  start_url: './',
  scope: './',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#FBF9F4',
  theme_color: '#121212',
  lang: 'th',
  icons: [
    { src: 'icons/icon.png', sizes: `${w}x${h}`, type: 'image/png', purpose: 'any' }
  ]
};
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

// 4. service worker. Its version is a hash of the page, so every new build is a new version.
const cdn = [...html.matchAll(/<script src="(https:\/\/[^"]+)"/g)].map(x => x[1])
  .concat([...html.matchAll(/<link href="(https:\/\/fonts\.googleapis\.com\/[^"]+)"/g)].map(x => x[1].replace(/&amp;/g, '&')));
const version = crypto.createHash('sha256').update(html).update(JSON.stringify(manifest)).digest('hex').slice(0, 12);
const av = html.match(/var APP_VERSION = '(\d+\.\d+)'/);
if (!av) throw new Error('APP_VERSION not found in JamNian.html');
const appVersion = av[1];
// 1.57: the oldest version without known security problems; older phones update by themselves
const ms = html.match(/var SECURITY_MIN_VERSION = '(\d+\.\d+)'/);
const minSafe = ms ? ms[1] : '';
const sw = `// JamNian service worker: keeps the app working without internet. Built by tools/build_pwa.js — do not edit by hand.
const VERSION = '${version}';
const APP_VERSION = '${appVersion}';
const MIN_SAFE = '${minSafe}';
const CACHE = 'jamnian-' + VERSION;
const CORE = ['./', './index.html', './manifest.json', './icons/icon.png'];
const CDN = ${JSON.stringify(cdn, null, 2)};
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
`;
fs.writeFileSync(path.join(OUT, 'sw.js'), sw, 'utf8');

console.log('PWA built in ' + OUT);
console.log('  app version ' + appVersion + ' (files ' + version + '), icon ' + w + 'x' + h + ', ' + cdn.length + ' libraries cached for offline use');
