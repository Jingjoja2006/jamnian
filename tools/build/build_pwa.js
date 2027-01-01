// Builds the installable web app (PWA) folder from JamNian.html. Usage: node tools/build/build_pwa.js
// Output: d:\JamNian\pwa\  -> committed and pushed by pwa_publish.cmd.
// JamNian.html stays the one source file (tests run on it, without the security policy); pwa/index.html is the same page
// plus a Content-Security-Policy <meta> (1.59). pwa/vendor is a fresh copy of d:\JamNian\frontend\vendor.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const SRC = path.join(ROOT, 'JamNian.html');
const OUT = path.join(ROOT, 'pwa');
// third-party files: frontend/vendor on the PC; in the GitHub copy (no frontend/vendor) the published vendor/ is the same set
const VENDOR = fs.existsSync(path.join(ROOT, 'frontend', 'vendor')) ? path.join(ROOT, 'frontend', 'vendor') : path.join(ROOT, 'vendor');

// Line endings: the page is written with \n only, so the hashes below are the same in every checkout.
const html = fs.readFileSync(SRC, 'utf8').replace(/\r\n/g, '\n');
fs.mkdirSync(path.join(OUT, 'icons'), { recursive: true });

// 1. the vendor folder (libraries + compiled Tailwind): a fresh copy, so a removed file does not linger
if (!fs.existsSync(VENDOR)) throw new Error('vendor folder not found: run node tools/build/vendor_fetch.js and node tools/build/build_css.js');
fs.rmSync(path.join(OUT, 'vendor'), { recursive: true, force: true });
fs.cpSync(VENDOR, path.join(OUT, 'vendor'), { recursive: true });
const vendorRefs = [...new Set([...html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="(vendor\/[^"]+)"/g)].map(x => x[1]))];
for (const v of vendorRefs) if (!fs.existsSync(path.join(OUT, v))) throw new Error('the page uses ' + v + ' but it is not in the vendor folder');

// 2. Content-Security-Policy (1.59)
// The receipt reader (Tesseract.js, files in vendor/tesseract/) and the fonts are same-site files, so 'self' covers them.
// tools/tests/e2e_csp.js runs a receipt photo through the app and fails if any other site is contacted.
for (const f of ['tesseract/tesseract.min.js', 'tesseract/worker.min.js', 'tesseract/core/tesseract-core-simd-lstm.wasm.js',
  'tesseract/core/tesseract-core-lstm.wasm.js', 'tesseract/lang/tha.traineddata.gz', 'tesseract/lang/eng.traineddata.gz', 'fonts.css']) {
  if (!fs.existsSync(path.join(VENDOR, f))) throw new Error('vendor/' + f + ' is missing: run node tools/build/vendor_fetch.js');
}
const fontFiles = fs.readdirSync(path.join(VENDOR, 'fonts')).filter(f => /\.woff2$/.test(f)).sort();
if (!fontFiles.length) throw new Error('vendor/fonts has no woff2 files: run node tools/build/vendor_fetch.js');
// every inline <script> (no src): its SHA-256 goes into script-src, so these exact scripts run and nothing else does
const inlineScripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(x => x[1]);
if (inlineScripts.length < 2) throw new Error('inline scripts not found');
const hashes = inlineScripts.map(t => "'sha256-" + crypto.createHash('sha256').update(t, 'utf8').digest('base64') + "'");
const csp = [
  "default-src 'self'",
  // 'wasm-unsafe-eval' only lets the receipt reader's worker compile WebAssembly; it does not allow eval() of text
  ["script-src 'self'"].concat([...new Set(hashes)], ["'wasm-unsafe-eval'"]).join(' '),
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob:",
  // data: = the receipt reader's WebAssembly is a data: address inside its core file, which its loader fetch()es first
  // (without data: that fetch is refused and logged, and the loader falls back to decoding it by hand). data: sends nothing out.
  "connect-src 'self' data: https://bot-holidays.kawin.dev",
  "worker-src 'self' blob:",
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
// 3b. the other icons are made once by tools/build/make_icons.js and kept in frontend/icons/
const ICONS = [['icon-192.png', 192, 'any'], ['icon-512.png', 512, 'any'], ['icon-maskable-512.png', 512, 'maskable']];
for (const [f] of ICONS) {
  if (!fs.existsSync(path.join(ROOT, 'frontend', 'icons', f))) throw new Error('frontend/icons/' + f + ' is missing: run node tools/build/make_icons.js');
  fs.copyFileSync(path.join(ROOT, 'frontend', 'icons', f), path.join(OUT, 'icons', f));
}

// 4. manifest
const manifest = {
  id: './',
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
  ].concat(ICONS.map(([f, s, purpose]) => ({ src: 'icons/' + f, sizes: s + 'x' + s, type: 'image/png', purpose })))
};
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

// 5. service worker. Its version is a hash of the page and the vendor files, so every new build is a new version.
const vh = crypto.createHash('sha256').update(page).update(JSON.stringify(manifest));
// every file under vendor/ (subfolders too), by its path with / separators
const vendorFiles = [];
(function walk(d, rel) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) walk(path.join(d, e.name), rel + e.name + '/'); else vendorFiles.push(rel + e.name); } })(VENDOR, '');
for (const f of vendorFiles.sort()) vh.update(f).update(fs.readFileSync(path.join(VENDOR, f)));
const version = vh.digest('hex').slice(0, 12);
// the receipt reader's cache name: a hash of the vendor/tesseract files only (same files, same cache; it survives app updates)
const oh = crypto.createHash('sha256');
for (const f of vendorFiles.filter(f => f.startsWith('tesseract/'))) oh.update(f).update(fs.readFileSync(path.join(VENDOR, f)));
const ocrHash = oh.digest('hex').slice(0, 8);
const av = html.match(/var APP_VERSION = '(\d+\.\d+)'/);
if (!av) throw new Error('APP_VERSION not found in JamNian.html');
const appVersion = av[1];
// 1.57: the oldest version without known security problems; older phones update by themselves
const ms = html.match(/var SECURITY_MIN_VERSION = '(\d+\.\d+)'/);
const minSafe = ms ? ms[1] : '';
// the page's own files, the fonts (found through fonts.css) and the icons; vendor/tesseract/ is not listed on purpose
const core = ['./', './index.html', './manifest.json', './icons/icon.png'].concat(ICONS.map(i => './icons/' + i[0]), vendorRefs.map(v => './' + v),
  fontFiles.map(f => './vendor/fonts/' + f).filter(u => !vendorRefs.includes(u.slice(2))));
const sw = `// JamNian service worker: keeps the app working without internet. Built by tools/build_pwa.js — do not edit by hand.
const VERSION = '${version}';
const APP_VERSION = '${appVersion}';
const MIN_SAFE = '${minSafe}';
const CACHE = 'jamnian-' + VERSION;
// the app's own files, including the libraries in vendor/ (same site)
const CORE = ${JSON.stringify(core, null, 2)};
// 2.0: the receipt reader's files (vendor/tesseract/, about 10 MB) are not in CORE. They are kept in their own cache after
// the first use, so an app update does not download them again. Its name carries a hash of those files (made by the build),
// so changed files get a new cache, and activate deletes every other jamnian-* cache (the older jamnian-ocr-* ones too).
const OCR_CACHE = 'jamnian-ocr-${ocrHash}';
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
`;
fs.writeFileSync(path.join(OUT, 'sw.js'), sw, 'utf8');

console.log('PWA built in ' + OUT);
console.log('  app version ' + appVersion + ' (files ' + version + '), icon ' + w + 'x' + h + ', ' + core.length + ' app files + ' + fontFiles.length + ' font files included');
console.log('  CSP: ' + csp.length + ' characters, ' + new Set(hashes).size + ' inline script hash(es)');
