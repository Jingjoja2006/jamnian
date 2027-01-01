// Playwright for the JamNian browser tests, with a disk cache for the libraries the app loads from the internet
// (since 2.0 the app loads nothing from the internet any more, so nothing is routed here unless a test asks for a CDN address;
// before that: Google Fonts, Tesseract from jsDelivr, and before 1.59 Tailwind, Lucide, Chart.js, SheetJS).
// The first run fills the cache; later runs read it from disk. Delete the folder to refresh it.
// Not used by e2e_pwa.js (it tests the service worker's own caching, which must see the real network).
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
let pw;
try { pw = require('playwright'); } catch (e) { pw = require('playwright-core'); }

const CACHE_DIR = process.env.JN_CDN_CACHE || path.join(os.tmpdir(), 'jamnian_cdn_cache');
// 2.0: libraries, fonts and the receipt reader are local (vendor\). Kept for tests that may still point at a CDN.
const HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const DROP = new Set(['content-encoding', 'content-length', 'transfer-encoding', 'connection', 'set-cookie']);
try { fs.mkdirSync(CACHE_DIR, { recursive: true }); } catch (e) {}

function isCdn(u) {
  try { return HOSTS.includes(new URL(u).hostname); } catch (e) { return false; }
}
async function handle(route, who) {
  const req = route.request();
  if (req.method() !== 'GET') return route.continue();
  // Google Fonts sends different CSS to different browsers, so the cache is per browser
  const key = crypto.createHash('sha1').update(who + ' ' + req.url()).digest('hex');
  const bodyFile = path.join(CACHE_DIR, key + '.body'), metaFile = path.join(CACHE_DIR, key + '.json');
  try {
    if (fs.existsSync(bodyFile) && fs.existsSync(metaFile)) {
      const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
      return route.fulfill({ status: meta.status, headers: meta.headers, body: fs.readFileSync(bodyFile) });
    }
  } catch (e) { /* broken cache entry: fetch again */ }
  let res;
  try { res = await route.fetch(); } catch (e) { return route.abort(); }
  const body = await res.body();
  const headers = {};
  for (const [k, v] of Object.entries(res.headers())) if (!DROP.has(k.toLowerCase())) headers[k] = v;
  if (!headers['access-control-allow-origin']) headers['access-control-allow-origin'] = '*';
  if (res.status() === 200 && body.length > 0) {
    try {
      fs.writeFileSync(bodyFile, body);
      fs.writeFileSync(metaFile, JSON.stringify({ url: req.url(), status: 200, headers }));
    } catch (e) {}
  }
  return route.fulfill({ status: res.status(), headers, body });
}
// 2.0 layout: JamNian.html sits in d:\JamNian and asks for vendor/... (the URL of the published site), but the third-party files
// are kept in d:\JamNian\frontend\vendor. Routing file:// requests does not work in every browser engine, so when a test calls
// page.goto() with the JamNian.html file URL, the page is opened from a small local server instead (http://127.0.0.2:port),
// which gives JamNian.html from the project root and vendor/... from frontend\vendor.
// (On GitHub there is no frontend\vendor: vendor/ sits next to JamNian.html, the file URL is used as before.)
const APP_ROOT = path.join(__dirname, '..', '..');
const VENDOR_SRC = path.join(APP_ROOT, 'frontend', 'vendor');
const APP_FILE = path.join(APP_ROOT, 'JamNian.html');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.gz': 'application/gzip', '.md': 'text/markdown; charset=utf-8', '.json': 'application/json' };
let appServer = null;
function ensureAppServer() {
  if (appServer) return appServer;
  appServer = new Promise(resolve => {
    const srv = require('http').createServer((req, res) => {
      let pathname;
      try { pathname = decodeURIComponent(req.url.split('?')[0].split('#')[0]); } catch (e) { res.writeHead(400); return res.end('bad address'); }
      let file = null;
      if (pathname === '/favicon.ico') { res.writeHead(204); return res.end(); } // browsers ask for it over http (never from a file); the page has its own icon link
      if (pathname === '/manifest.json') { // the page links it; a file:// page never loads it
        res.writeHead(200, { 'content-type': 'application/manifest+json' });
        return res.end(fs.existsSync(path.join(APP_ROOT, 'pwa', 'manifest.json')) ? fs.readFileSync(path.join(APP_ROOT, 'pwa', 'manifest.json')) : '{}');
      }
      if (pathname === '/JamNian.html') file = APP_FILE;
      else if (pathname.startsWith('/vendor/')) file = path.join(VENDOR_SRC, pathname.slice('/vendor/'.length));
      const inside = file && (file === APP_FILE || !path.relative(VENDOR_SRC, file).startsWith('..'));
      if (!inside || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        if (process.env.JN_PW_DEBUG) console.error('pw_fast 404: ' + pathname);
        res.writeHead(404); return res.end('not found');
      }
      res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    // 127.0.0.2, not 127.0.0.1: browsers treat every 127.x address as secure (Web Crypto works, as on file://), but the app
    // only treats "localhost" / "127.0.0.1" as an install address (25_startup_pwa.js), so it behaves as it did from file://
    const host = '127.0.0.2';
    srv.once('error', () => srv.listen(0, '127.0.0.1', () => { srv.unref(); resolve('http://127.0.0.1:' + srv.address().port); }));
    srv.listen(0, host, () => { srv.unref(); resolve('http://' + host + ':' + srv.address().port); });
  });
  return appServer;
}
function isAppFileUrl(u) {
  if (!u.startsWith('file:')) return false;
  try { return path.resolve(require('url').fileURLToPath(u.split('?')[0].split('#')[0])).toLowerCase() === path.resolve(APP_FILE).toLowerCase(); } catch (e) { return false; }
}
function wrapPage(page) {
  const goto = page.goto.bind(page);
  page.goto = async (url, ...rest) => {
    const u = String(url);
    if (fs.existsSync(VENDOR_SRC) && isAppFileUrl(u)) url = (await ensureAppServer()) + '/JamNian.html' + (u.slice(u.search(/[?#]/) >= 0 ? u.search(/[?#]/) : u.length));
    return goto(url, ...rest);
  };
  return page;
}
function wrapContext(ctx, who) {
  // route only the library hosts; the holiday sync goes out as usual
  const newPage = ctx.newPage.bind(ctx);
  ctx.newPage = async (...a) => wrapPage(await newPage(...a));
  return ctx.route(isCdn, r => handle(r, who)).then(() => ctx);
}
function wrapBrowser(browser, who) {
  const newContext = browser.newContext.bind(browser);
  // over http the page would register the service worker (a file:// page cannot); these tests are about the page, not the worker
  // (e2e_pwa.js tests the worker and does not use this file), so registration is blocked
  browser.newContext = async (opts, ...a) => wrapContext(await newContext(Object.assign({ serviceWorkers: 'block' }, opts || {}), ...a), who);
  browser.newPage = async (...a) => { const ctx = await browser.newContext(...a); const p = await ctx.newPage(); p.__ownCtx = ctx; return p; };
  return browser;
}
for (const name of ['webkit', 'chromium', 'firefox']) {
  const type = pw[name];
  if (!type || type.__jnFast) continue;
  const launch = type.launch.bind(type);
  type.launch = async (...a) => wrapBrowser(await launch(...a), name);
  type.__jnFast = true;
}
module.exports = pw;
