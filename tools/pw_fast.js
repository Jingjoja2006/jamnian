// Playwright for the JamNian browser tests, with a disk cache for the libraries the app loads from the internet
// (Google Fonts, Tesseract from jsDelivr; before 1.59 also Tailwind, Lucide, Chart.js, SheetJS). Every test opens fresh browser windows, which normally
// download all of them again each time: that was most of the waiting, and a slow or failing CDN made tests fail.
// The first run fills the cache; later runs read it from disk. Delete the folder to refresh it.
// Not used by e2e_pwa.js (it tests the service worker's own caching, which must see the real network).
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
let pw;
try { pw = require('playwright'); } catch (e) { pw = require('playwright-core'); }

const CACHE_DIR = process.env.JN_CDN_CACHE || path.join(os.tmpdir(), 'jamnian_cdn_cache');
// 1.59: the libraries are local (vendor\); what still comes from the internet is Google Fonts and the receipt reader (jsDelivr)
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
function wrapContext(ctx, who) {
  // route only the library hosts; the app itself (file://) and the holiday sync go out as usual
  return ctx.route(isCdn, r => handle(r, who)).then(() => ctx);
}
function wrapBrowser(browser, who) {
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...a) => wrapContext(await newContext(...a), who);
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
