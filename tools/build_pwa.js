// Builds the installable web app (PWA) folder from JamNian.html. Usage: node tools/build_pwa.js
// Output: d:\JamNian\pwa\  -> committed and pushed by pwa_publish.cmd.
// JamNian.html stays the one source file (tests run on it, without the security policy); pwa/index.html is the same page
// plus a Content-Security-Policy <meta> (1.59). pwa/vendor is a fresh copy of d:\JamNian\vendor.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..') : 'd:/JamNian';
const SRC = path.join(ROOT, 'JamNian.html');
const OUT = path.join(ROOT, 'pwa');
const VENDOR = path.join(ROOT, 'vendor');

// Line endings: the page is written with \n only, so the hashes below are the same in every checkout.
const html = fs.readFileSync(SRC, 'utf8').replace(/\r\n/g, '\n');
fs.mkdirSync(path.join(OUT, 'icons'), { recursive: true });

// 1. the vendor folder (libraries + compiled Tailwind): a fresh copy, so a removed file does not linger
if (!fs.existsSync(VENDOR)) throw new Error('vendor folder not found: run node tools/vendor_fetch.js and node tools/build_css.js');
fs.rmSync(path.join(OUT, 'vendor'), { recursive: true, force: true });
fs.cpSync(VENDOR, path.join(OUT, 'vendor'), { recursive: true });
const vendorRefs = [...new Set([...html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="(vendor\/[^"]+)"/g)].map(x => x[1]))];
for (const v of vendorRefs) if (!fs.existsSync(path.join(OUT, v))) throw new Error('the page uses ' + v + ' but it is not in the vendor folder');

// 2. Content-Security-Policy (1.59)
// Receipt reader (Tesseract.js 5.1.1): the only third-party code, loaded from jsDelivr when the user taps the receipt button.
// URLs found by running a receipt photo through the app (tools/e2e_csp.js repeats that and fails if another address is used).
const ocrM = html.match(/const RECEIPT_OCR_URL = '(https:\/\/cdn\.jsdelivr\.net\/[^']+)'/);
if (!ocrM) throw new Error('RECEIPT_OCR_URL not found in JamNian.html');
const TESS_SCRIPT = ocrM[1];                                                               // <script src> added by the app
const TESS_WORKER = 'https://cdn.jsdelivr.net/npm/tesseract.js@v5.1.1/dist/worker.min.js'; // importScripts inside the blob worker
const TESS_CORE = ['https://cdn.jsdelivr.net/npm/tesseract.js-core@v5.1.1/tesseract-core-simd-lstm.wasm.js',
  'https://cdn.jsdelivr.net/npm/tesseract.js-core@v5.1.1/tesseract-core-lstm.wasm.js'];     // importScripts (WebAssembly inside)
const TESS_DATA = ['https://cdn.jsdelivr.net/npm/@tesseract.js-data/tha/4.0.0_best_int/tha.traineddata.gz',
  'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz']; // fetch()
// every inline <script> (no src): its SHA-256 goes into script-src, so these exact scripts run and nothing else does
const inlineScripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(x => x[1]);
if (inlineScripts.length < 2) throw new Error('inline scripts not found');
const hashes = inlineScripts.map(t => "'sha256-" + crypto.createHash('sha256').update(t, 'utf8').digest('base64') + "'");
const csp = [
  "default-src 'self'",
  // 'wasm-unsafe-eval' only lets the receipt reader's worker compile WebAssembly; it does not allow eval() of text
  ["script-src 'self'"].concat([...new Set(hashes)], ["'wasm-unsafe-eval'", TESS_SCRIPT, TESS_WORKER], TESS_CORE).join(' '),
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "img-src 'self' data: blob:",
  // data: = the receipt reader's WebAssembly is a data: address inside its core file, which its loader fetch()es first
  // (without data: that fetch is refused and logged, and the loader falls back to decoding it by hand). data: sends nothing out.
  ["connect-src 'self' data: https://bot-holidays.kawin.dev"].concat(TESS_DATA).join(' '),
  "worker-src 'self' blob: " + TESS_WORKER,
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'"
].join('; ');
const META_CHARSET = '<meta charset="utf-8">';
if (html.split(META_CHARSET).length !== 2) throw new Error('<meta charset="utf-8"> must appear exactly once in JamNian.html');
const page = html.replace(META_CHARSET, META_CHARSET + '\n  <meta http-equiv="Content-Security-Policy" content="' + csp + '">');
fs.writeFileSync(path.join(OUT, 'index.html'), page, 'utf8');
// the repo copy of the app (kept for the tests that run on GitHub) is the page without the policy, as built
// (sync_repo.js copies it; nothing to do here)

// 3. icon: the logo already inside the page (240 x 240 PNG)
const m = html.match(/<link rel="apple-touch-icon" href="data:image\/png;base64,([^"]+)"/);
if (!m) throw new Error('logo not found in JamNian.html');
const png = Buffer.from(m[1], 'base64');
const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
fs.writeFileSync(path.join(OUT, 'icons', 'icon.png'), png);

// 4. manifest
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

// 5. service worker. Its version is a hash of the page and the vendor files, so every new build is a new version.
const fonts = [...html.matchAll(/<link href="(https:\/\/fonts\.googleapis\.com\/[^"]+)"/g)].map(x => x[1].replace(/&amp;/g, '&'));
const vh = crypto.createHash('sha256').update(page).update(JSON.stringify(manifest));
for (const f of fs.readdirSync(VENDOR).sort()) vh.update(f).update(fs.readFileSync(path.join(VENDOR, f)));
const version = vh.digest('hex').slice(0, 12);
const av = html.match(/var APP_VERSION = '(\d+\.\d+)'/);
if (!av) throw new Error('APP_VERSION not found in JamNian.html');
const appVersion = av[1];
// 1.57: the oldest version without known security problems; older phones update by themselves
const ms = html.match(/var SECURITY_MIN_VERSION = '(\d+\.\d+)'/);
const minSafe = ms ? ms[1] : '';
const core = ['./', './index.html', './manifest.json', './icons/icon.png'].concat(vendorRefs.map(v => './' + v));
const sw = `// JamNian service worker: keeps the app working without internet. Built by tools/build_pwa.js — do not edit by hand.
const VERSION = '${version}';
const APP_VERSION = '${appVersion}';
const MIN_SAFE = '${minSafe}';
const CACHE = 'jamnian-' + VERSION;
// the app's own files, including the libraries in vendor/ (same site)
const CORE = ${JSON.stringify(core, null, 2)};
// Google Fonts: requested as CORS and kept only when the answer is a normal (non-opaque) one
const FONTS = ${JSON.stringify(fonts, null, 2)};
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
`;
fs.writeFileSync(path.join(OUT, 'sw.js'), sw, 'utf8');

console.log('PWA built in ' + OUT);
console.log('  app version ' + appVersion + ' (files ' + version + '), icon ' + w + 'x' + h + ', ' + core.length + ' app files + ' + fonts.length + ' font sheet cached for offline use');
console.log('  CSP: ' + csp.length + ' characters, ' + new Set(hashes).size + ' inline script hash(es)');
