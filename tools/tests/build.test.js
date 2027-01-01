// JamNian app tests (jsdom): app build, PWA files, security policy and CSS
// Covers: JamNian.html equals what frontend\ builds to, vendor libraries and the Content-Security-Policy, every CSS class used has a rule
// Merged from the old files: v150.js, v159.js, v162.js.
// Each part below is one old test body, unchanged, in its own function (own variables, own counters).
// Usage: node tools/tests/build.test.js [k/n | part name]   (k/n = share k of n, parts dealt out by weight; see suite.js)
// Output: each part prints its own "N passed, M failed" line; the last line is "suite build: P parts, N passed, M failed".

// ==================== part: v150 (was v150.js) ====================
async function part_v150() {
// JamNian dev tool (not needed on the phone). Version 1.50: the app is edited in frontend\ and built into JamNian.html.
// Checks that JamNian.html is exactly what frontend\ builds to, that every part in frontend\ is used once, and the version.
// Usage: node v150.js
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, 'frontend');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };

ok(fs.existsSync(path.join(SRC, 'app.html')), 'frontend/app.html exists');
const tpl = fs.readFileSync(path.join(SRC, 'app.html'), 'utf8');
const inc = [...tpl.matchAll(/^<!-- @include ([\w./-]+) -->$/gm)].map(m => m[1]);
ok(inc.length >= 30, 'at least 30 parts listed: ' + inc.length);
ok(new Set(inc).size === inc.length, 'no part listed twice');
const onDisk = [];
for (const dir of ['css', 'html', 'js/core', 'js/features']) {
  for (const f of fs.readdirSync(path.join(SRC, dir))) onDisk.push(dir + '/' + f);
}
ok(fs.readdirSync(path.join(SRC, 'js')).every(f => ['core', 'features'].includes(f)), 'frontend/js has only the core and features folders');
const unused = onDisk.filter(f => !inc.includes(f));
ok(unused.length === 0, 'every file in frontend is used: unused ' + unused.join(', '));
const missing = inc.filter(f => !onDisk.includes(f));
ok(missing.length === 0, 'every listed part exists: missing ' + missing.join(', '));

const r = cp.spawnSync(process.execPath, [path.join(__dirname, '..', 'build', 'build_app.js'), '--check'], { cwd: ROOT, encoding: 'utf8' });
ok(r.status === 0, 'JamNian.html matches frontend: ' + (r.stdout || '').trim());

const html = fs.readFileSync(path.join(ROOT, 'JamNian.html'), 'utf8');
const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 50), 'APP_VERSION >= 1.50: ' + v);
ok((html.match(/@include/g) || []).length === 0, 'no include marker left in the built page');
ok((html.match(/<script>\n/g) || []).length >= 1 && /\(function \(\) \{/.test(html), 'main script still one block');

console.log((failN ? 'FAILED' : 'OK') + ' v150: ' + pass + ' passed, ' + failN + ' failed');
process.exit(failN ? 1 : 0);
}

// ==================== part: v159 (was v159.js) ====================
async function part_v159() {
// JamNian dev tool (not needed on the phone). Version 1.59 "security set ข": no scripts from other sites at run time
// (libraries in vendor\, compiled Tailwind), no inline event attributes, a Content-Security-Policy in the published page,
// a safer service worker, a hash-pinned receipt reader. Static checks plus a jsdom check of the click delegation.
// Needs pwa\index.html and pwa\sw.js from "node tools/build/build_pwa.js". Usage: node v159.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
const VENDOR_PARENT = fs.existsSync(path.join(ROOT, 'frontend', 'vendor')) ? path.join(ROOT, 'frontend') : ROOT; // the PC keeps the third-party files in frontend/vendor; the GitHub copy only has vendor/
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const sha64 = s => crypto.createHash('sha256').update(s, 'utf8').digest('base64');

await (async () => {
  const html = read(FILE);

  // 1. versions
  // compared as numbers, so 1.100 and later still pass (a text pattern only allowed two digits)
  const minor = name => { const m = html.match(new RegExp("var " + name + " = '(\\d+)\\.(\\d+)'")); return m ? (Number(m[1]) > 1 ? 1000 : 0) + Number(m[2]) : -1; };
  ok(minor('APP_VERSION') >= 59, 'APP_VERSION is 1.59 or newer');
  ok(minor('SECURITY_MIN_VERSION') >= 59, 'SECURITY_MIN_VERSION is 1.59 or newer (1.62: raised so phones get the budget bar fix)');

  // 2. no scripts from other sites; the libraries and styles come from vendor\
  ok(!/<script[^>]*\bsrc=["']?(https?:)?\/\//i.test(html), 'no <script src> from another site in the built page');
  const srcs = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
  ok(srcs.length === 3 && srcs.every(s => /^vendor\/[\w.-]+\.js$/.test(s)), 'the only external scripts are 3 files in vendor/: ' + srcs.join(', '));
  ok(['vendor/lucide.min.js', 'vendor/chart.umd.min.js', 'vendor/xlsx.bundle.js'].every(f => srcs.includes(f)), 'page uses lucide, chart.js and xlsx from vendor/');
  ok(/<link rel="stylesheet" href="vendor\/tailwind\.css">/.test(html), 'page links vendor/tailwind.css');
  ok(!/cdn\.tailwindcss\.com|unpkg\.com|window\.tailwind|tailwind\.config\s*=/.test(html), 'no Tailwind play CDN, no unpkg, no inline tailwind.config');
  // the stylesheet comes after the page's own <style> (where the old CDN put its styles), so rules of equal weight keep their old order
  ok(html.indexOf('<link rel="stylesheet" href="vendor/tailwind.css">') > html.indexOf('</style>'), 'tailwind.css is linked after the app <style>');

  // 3. vendor files exist and match vendor\VENDOR.md
  const md = read(path.join(VENDOR_PARENT, 'vendor', 'VENDOR.md'));
  const rows = [...md.matchAll(/^\| ([\w./-]+) \| ([\w.@\/-]+) \| ([\d.]+) \| (\S+) \| ([0-9a-f]{64}) \| (\d+) \|$/gm)];
  ok(rows.length === 9, 'VENDOR.md lists 3 libraries and 6 receipt reader files (found ' + rows.length + ')');
  const want = { 'lucide.min.js': ['lucide', '1.83.0'], 'chart.umd.min.js': ['chart.js', '4.6.2'], 'xlsx.bundle.js': ['xlsx-js-style', '1.2.0'],
    'tesseract/tesseract.min.js': ['tesseract.js', '5.1.1'], 'tesseract/worker.min.js': ['tesseract.js', '5.1.1'],
    'tesseract/core/tesseract-core-simd-lstm.wasm.js': ['tesseract.js-core', '5.1.1'], 'tesseract/core/tesseract-core-lstm.wasm.js': ['tesseract.js-core', '5.1.1'],
    'tesseract/lang/tha.traineddata.gz': ['@tesseract.js-data/tha', '1.0.0'], 'tesseract/lang/eng.traineddata.gz': ['@tesseract.js-data/eng', '1.0.0'] };
  ok(Object.keys(want).every(k => rows.some(r => r[1] === k)), 'VENDOR.md has every expected file');
  ok(!/Not vendored on purpose/.test(md), 'VENDOR.md no longer says Tesseract is left out');
  // fonts: every woff2 in vendor/fonts is listed with its hash, and fonts.css points only to those local files
  const fontRows = [...md.matchAll(/^\| fonts\/([\w.-]+\.woff2) \| (https:\/\/fonts\.gstatic\.com\/\S+) \| ([0-9a-f]{64}) \| (\d+) \|$/gm)];
  const fontDir = path.join(VENDOR_PARENT, 'vendor', 'fonts');
  ok(fontRows.length >= 10 && fontRows.length === fs.readdirSync(fontDir).length, 'VENDOR.md lists every font file (' + fontRows.length + ')');
  ok(fontRows.every(r => fs.existsSync(path.join(fontDir, r[1])) && crypto.createHash('sha256').update(fs.readFileSync(path.join(fontDir, r[1]))).digest('hex') === r[3] && fs.statSync(path.join(fontDir, r[1])).size === Number(r[4])), 'font files match the hashes and sizes in VENDOR.md');
  const fcss = read(path.join(VENDOR_PARENT, 'vendor', 'fonts.css'));
  const fcssUrls = [...fcss.matchAll(/url\(([^)]+)\)/g)].map(m => m[1]);
  ok(fcssUrls.length >= fontRows.length && fcssUrls.every(u => /^fonts\/[\w.-]+\.woff2$/.test(u) && fs.existsSync(path.join(VENDOR_PARENT, 'vendor', u))), 'fonts.css uses only local fonts/*.woff2 files that exist');
  ok(/font-display:\s*swap/.test(fcss) && /unicode-range:/.test(fcss) && /IBM Plex Sans Thai/.test(fcss) && /Plus Jakarta Sans/.test(fcss), 'fonts.css keeps font-display, unicode-range and both families');
  ok(!/https?:\/\//.test(fcss), 'fonts.css has no internet address');
  ok(/<link rel="stylesheet" href="vendor\/fonts\.css">/.test(html) && !/fonts\.(googleapis|gstatic)\.com|preconnect/.test(html), 'page links vendor/fonts.css and nothing from Google Fonts');
  for (const r of rows) {
    const f = path.join(VENDOR_PARENT, 'vendor', r[1]);
    ok(fs.existsSync(f), 'vendor/' + r[1] + ' exists');
    if (!fs.existsSync(f)) continue;
    const buf = fs.readFileSync(f);
    ok(crypto.createHash('sha256').update(buf).digest('hex') === r[5], 'vendor/' + r[1] + ' sha256 matches VENDOR.md');
    ok(buf.length === Number(r[6]), 'vendor/' + r[1] + ' size matches VENDOR.md');
    ok(want[r[1]] && want[r[1]][0] === r[2] && want[r[1]][1] === r[3], 'VENDOR.md version of ' + r[1] + ' is ' + (want[r[1]] || []).join('@'));
    ok(/^https:\/\/cdn\.jsdelivr\.net\/npm\//.test(r[4]), 'VENDOR.md source of ' + r[1] + ' is jsDelivr');
    ok(r[4].includes('@' + r[3] + '/'), 'VENDOR.md source of ' + r[1] + ' names its version');
  }
  const css = fs.existsSync(path.join(VENDOR_PARENT, 'vendor', 'tailwind.css')) ? read(path.join(VENDOR_PARENT, 'vendor', 'tailwind.css')) : '';
  ok(css.length > 10000, 'vendor/tailwind.css exists (' + css.length + ' bytes)');
  ok(/\.bg-gold-tint\{/.test(css) && /\.bg-obsidian\{/.test(css) && /\.text-gold-satin\{/.test(css) && /\.shadow-card\{/.test(css) && /Plus Jakarta Sans/.test(css), 'tailwind.css has the theme colours, shadows and font');
  ok(/\.min-h-\\\[44px\\\]\{/.test(css) && /\.hover\\:bg-gold\\\/20:hover\{/.test(css), 'tailwind.css has arbitrary values and hover variants');
  ok(/\.min-h-dvh\{/.test(css) && /\.bg-gold\{/.test(css), 'tailwind.css has dvh and DEFAULT-colour classes');
  ok(!/\bhttps?:\/\//.test(css.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '')), 'tailwind.css loads nothing from the internet');

  // 4. no inline event attributes anywhere (a policy with script hashes blocks them)
  const srcFiles = [];
  (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (f !== 'vendor') walk(p); } else if (/\.(html|js)$/.test(f)) srcFiles.push(p); } })(path.join(ROOT, 'frontend'));
  const ATTR = /\son[a-z]+\s*=\s*["'\\]/;
  ok(!ATTR.test(html), 'built page has no on*= attribute');
  ok(!/<[a-z][^>]*\son[a-z]+\s*=/i.test(html), 'built page has no tag with an on*= attribute');
  const badFiles = srcFiles.filter(f => ATTR.test(read(f)) || /\son(click|change|input|submit|load|error|keydown|keyup|focus|blur)=/.test(read(f)));
  ok(badFiles.length === 0, 'no frontend file has an inline on*= attribute (also in JS template strings): ' + badFiles.join(', '));
  ok(!/javascript:/i.test(html.replace(/https?:\/\/\S+/g, '')), 'no javascript: links');
  ok(/data-action="openEditModal" data-arg="\$\{escapeHtml\(tx\.id\)\}"/.test(read(path.join(ROOT, 'frontend/js/features/15_edit_modal.js'))), 'report rows use data-action, not onclick');

  // 5. the custom holiday feed address is gone
  const hol = read(path.join(ROOT, 'frontend/js/features/08_holidays.js'));
  ok(!/botHolidaysUrl|holidayUrlInput/.test(hol), 'sync code does not use botHolidaysUrl');
  ok(!/holidayUrlInput/.test(html), 'no holiday feed address input in the page');

  // 6. receipt reader: same-site files in vendor/tesseract/ (their hashes are checked against VENDOR.md above)
  const rc = read(path.join(ROOT, 'frontend/js/features/24_receipts.js'));
  ok(/const RECEIPT_OCR_DIR = new URL\('vendor\/tesseract\/', location\.href\)\.href;/.test(rc) && /const RECEIPT_OCR_URL = RECEIPT_OCR_DIR \+ 'tesseract\.min\.js';/.test(rc), 'receipt reader script is vendor/tesseract/tesseract.min.js, resolved against the page');
  ok(!/jsdelivr|RECEIPT_OCR_INTEGRITY/.test(rc), 'receipt reader code names no other site');
  ok(/workerPath: RECEIPT_OCR_DIR \+ 'worker\.min\.js'/.test(rc) && /corePath: RECEIPT_OCR_DIR \+ 'core'/.test(rc) && /langPath: RECEIPT_OCR_DIR \+ 'lang'/.test(rc) && /workerBlobURL: false/.test(rc), 'createWorker gets workerPath, corePath, langPath (same site) and no blob worker');

  // 7. the published page: CSP right after the charset, hashes of every inline script
  const pi = path.join(ROOT, 'pwa', 'index.html'), ps = path.join(ROOT, 'pwa', 'sw.js');
  ok(fs.existsSync(pi) && fs.existsSync(ps), 'pwa/index.html and pwa/sw.js exist (run node tools/build/build_pwa.js)');
  if (fs.existsSync(pi) && fs.existsSync(ps)) {
    const page = read(pi), sw = read(ps);
    const m = page.match(/<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
    ok(!!m, 'index.html has the CSP <meta> directly after <meta charset>');
    const csp = m ? m[1] : '';
    ok(page.replace(/\n  <meta http-equiv="Content-Security-Policy" content="[^"]+">/, '') === html, 'index.html is JamNian.html plus only the CSP meta (build is fresh)');
    const dir = n => { const x = csp.split(/;\s*/).find(s => s.startsWith(n + ' ')); return x ? x.split(/\s+/).slice(1) : null; };
    const script = dir('script-src') || [];
    const inline = [...page.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(x => x[1]);
    ok(inline.length === 4, 'index.html has 4 inline scripts: 3 small head scripts and the app (found ' + inline.length + ')');
    const hs = new Set(script.filter(s => /^'sha256-/.test(s)));
    ok(inline.every(t => hs.has("'sha256-" + sha64(t) + "'")), 'script-src has the sha256 of every inline script');
    ok(hs.size === new Set(inline.map(sha64)).size, 'script-src has no hash of anything else');
    ok(!script.includes("'unsafe-inline'"), "script-src has no 'unsafe-inline'");
    ok(!/'unsafe-eval'/.test(csp), "CSP has no 'unsafe-eval'");
    ok(script.includes("'self'") && script.includes("'wasm-unsafe-eval'"), "script-src: 'self' and 'wasm-unsafe-eval' (only for the receipt reader's WebAssembly)");
    ok(!script.some(s => /^https?:/.test(s)), 'script-src names no other site: ' + script.join(' ').replace(/'sha256-[^']+'/g, 'H'));
    ok(!/\*/.test(csp) && !/https?:\/\/(?!bot-holidays\.kawin\.dev)/.test(csp) && !/jsdelivr|google|gstatic/.test(csp), 'no wildcard and no host in the CSP except the holiday feed');
    ok((dir('default-src') || []).join() === "'self'", "default-src 'self'");
    ok((dir('style-src') || []).join(' ') === "'self' 'unsafe-inline'", 'style-src: self and inline styles');
    ok((dir('font-src') || []).join(' ') === "'self'", "font-src 'self'");
    ok((dir('img-src') || []).join(' ') === "'self' data: blob:", 'img-src');
    ok((dir('connect-src') || []).includes('https://bot-holidays.kawin.dev') && (dir('connect-src') || []).includes("'self'"), 'connect-src: self + holiday feed');
    ok((dir('connect-src') || []).join(' ') === "'self' data: https://bot-holidays.kawin.dev", 'connect-src: self, data: and the holiday feed only');
    ok((dir('worker-src') || []).join(' ') === "'self' blob:", 'worker-src: self + blob:');
    ok((dir('manifest-src') || []).join() === "'self'" && (dir('object-src') || []).join() === "'none'" && (dir('base-uri') || []).join() === "'none'" && (dir('form-action') || []).join() === "'none'", "manifest-src 'self', object-src/base-uri/form-action 'none'");
    ok(fs.existsSync(path.join(ROOT, 'pwa', 'vendor', 'tailwind.css')) && ['lucide.min.js', 'chart.umd.min.js', 'xlsx.bundle.js'].every(f => fs.readFileSync(path.join(ROOT, 'pwa', 'vendor', f)).equals(fs.readFileSync(path.join(VENDOR_PARENT, 'vendor', f)))), 'pwa/vendor has the same files as vendor/');
    const listAll = base => { const o = []; (function w(d, rel) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) w(path.join(d, e.name), rel + e.name + '/'); else o.push(rel + e.name); } })(base, ''); return o.sort(); };
    ok(listAll(path.join(ROOT, 'pwa', 'vendor')).join() === listAll(path.join(VENDOR_PARENT, 'vendor')).join(), 'pwa/vendor has the same files (subfolders too) and no leftovers');
    ok(listAll(path.join(VENDOR_PARENT, 'vendor')).filter(f => /^(fonts|tesseract)\//.test(f)).every(f => fs.readFileSync(path.join(ROOT, 'pwa', 'vendor', f)).equals(fs.readFileSync(path.join(VENDOR_PARENT, 'vendor', f)))), 'pwa/vendor/fonts and pwa/vendor/tesseract are identical copies');

    // 8. service worker
    ok(!/no-cors/.test(sw.replace(/\/\/.*$/gm, '')), 'sw.js never asks for no-cors');
    ok(!/opaque/.test(sw.replace(/\/\/.*$/gm, '')), 'sw.js does not store opaque answers');
    ok(/res\.ok && res\.status === 200 && res\.type === 'basic'/.test(sw), "sw.js keeps a receipt reader file only when res.ok, status 200 and res.type === 'basic' (same site)");
    ok(!/fonts\.googleapis|fonts\.gstatic|jsdelivr|FONT_HOSTS|OCR_HOST|OCR_PATHS/.test(sw), 'sw.js names no other site');
    const swCore = JSON.parse((sw.match(/const CORE = (\[[\s\S]*?\]);/) || [0, '[]'])[1]);
    const fontList = fs.readdirSync(path.join(VENDOR_PARENT, 'vendor', 'fonts'));
    ok(swCore.includes('./vendor/fonts.css') && fontList.length > 0 && fontList.every(f => swCore.includes('./vendor/fonts/' + f)), 'sw.js CORE precaches fonts.css and every font file');
    ok(!swCore.some(u => /tesseract/.test(u)), 'sw.js CORE does not precache the receipt reader files');
    ok(['./icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'].every(u => swCore.includes(u)), 'sw.js CORE has the new icons');
    const mf = JSON.parse(read(path.join(ROOT, 'pwa', 'manifest.json')));
    const mi = (s, p) => mf.icons.some(i => i.sizes === s + 'x' + s && i.purpose === p && i.type === 'image/png' && fs.existsSync(path.join(ROOT, 'pwa', i.src)));
    ok(mf.id === './' && mi(192, 'any') && mi(512, 'any') && mi(512, 'maskable'), 'manifest has id and 192/512 any + 512 maskable icon files');
    ok(['icon-192.png', 'icon-512.png', 'icon-maskable-512.png'].every(f => fs.readFileSync(path.join(ROOT, 'pwa', 'icons', f)).readUInt32BE(16) === (/192/.test(f) ? 192 : 512)), 'icon files have the size in their name');
    ok(!/tailwindcss\.com|unpkg\.com/.test(sw), 'sw.js does not mention cdn.tailwindcss.com or unpkg.com');
    ok(/"\.\/vendor\/lucide\.min\.js"/.test(sw) && /"\.\/vendor\/chart\.umd\.min\.js"/.test(sw) && /"\.\/vendor\/xlsx\.bundle\.js"/.test(sw) && /"\.\/vendor\/tailwind\.css"/.test(sw), 'sw.js stores the vendor files for offline use');
    const cdnHosts = [...sw.matchAll(/'([a-z.]+\.(?:com|dev))'/g)].map(x => x[1]);
    ok(!cdnHosts.some(h => /tailwind|unpkg/.test(h)), 'no Tailwind/unpkg host in sw.js');
    const ver = (sw.match(/const VERSION = '([0-9a-f]{12})'/) || [])[1];
    ok(!!ver, 'sw.js has a 12-digit hex version');
    // the version covers the vendor files: another file content gives another version
    const vh = crypto.createHash('sha256').update(page).update(JSON.stringify(JSON.parse(read(path.join(ROOT, 'pwa', 'manifest.json')))));
    // (manifest.json is written with 2-space JSON; build_pwa hashed the same object, so this equals the version)
    for (const f of listAll(path.join(VENDOR_PARENT, 'vendor'))) vh.update(f).update(fs.readFileSync(path.join(VENDOR_PARENT, 'vendor', f)));
    ok(vh.digest('hex').slice(0, 12) === ver, 'sw.js version is a hash of the page, manifest and every vendor file');
  }

  // 9. data-action buttons work (jsdom): one listener replaces the inline onclick
  const now = new Date(), today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  const tx = { id: 'tx_1', date: today, note: 'ข้าวมันไก่', amount: 120, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' };
  const state = { schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], currencies: ['THB'], botHolidaysLastAttempt: 9e15,
    planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
    budget: { amount: 0, startDay: 25, mode: 'cycleDay', weekendRollback: false }, transactions: [tx], activePeriod: 'daily' };
  const b = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  const { w, d } = b;
  await sleep(700);
  const acts = [...new Set([...d.querySelectorAll('[data-action]')].map(e => e.getAttribute('data-action')))];
  ok(acts.length >= 14, 'the page has many data-action buttons (' + acts.length + ')');
  ok(acts.every(a => typeof w[a] === 'function'), 'every data-action names a window function: ' + acts.filter(a => typeof w[a] !== 'function').join(','));
  ok(d.querySelectorAll('[onclick]').length === 0, 'no element has an onclick attribute');
  // a click on a button calls its function with the data-arg
  const calls = [];
  w.openSettingsSection = a => calls.push('section:' + a);
  d.querySelector('[data-action="openSettingsSection"][data-arg="favorites"]').click();
  ok(calls.join() === 'section:favorites', 'a data-action button with data-arg calls the function with it: ' + calls.join());
  ok(d.querySelectorAll('nav [data-action]').length === 0, 'tab bar buttons are wired by their own listener (no double wiring)');
  let opened = 0; w.openNotificationCenterModal = () => { opened++; };
  d.getElementById('notificationBellBtn').click();
  ok(opened === 1, 'the bell button calls openNotificationCenterModal() once (' + opened + ')');
  // a click on a child of the button still works (closest)
  const bell = d.getElementById('notificationBellBtn');
  const kid = bell.firstElementChild || bell;
  kid.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  ok(opened === 2, 'a click inside the button works too');
  // a report row opens the edit modal with its own id
  const rowsEl = [...d.querySelectorAll('tr[data-action="openEditModal"]')];
  ok(rowsEl.length >= 1 && rowsEl[0].getAttribute('data-arg') === 'tx_1', 'report row carries data-action="openEditModal" data-arg="tx_1" (' + rowsEl.length + ' rows)');
  if (rowsEl.length) {
    rowsEl[0].click();
    await sleep(50);
    ok(d.getElementById('editModal') && d.getElementById('editModal').style.display !== 'none' && d.getElementById('editTxId').value === 'tx_1', 'clicking the row opens the edit modal for that entry');
    d.querySelector('#editModal [data-action="closeEditModal"]').click();
    await sleep(30);
    ok(d.getElementById('editModal').style.display === 'none', 'the × button (data-action) closes the edit modal');
  }
  ok(b.errors.length === 0, 'no page errors: ' + b.errors.join(' | '));

  console.log(`\nv159: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
}

// ==================== part: v162 (was v162.js) ====================
async function part_v162() {
// JamNian dev tool (not needed on the phone). Version 1.62: the home budget bar fill was empty on an iPhone (1.59-1.61).
// 1. Every class used in frontend\ (HTML and JS strings) has a CSS rule in frontend\vendor\tailwind.css or frontend\css\app.css
//    (a class with no rule draws nothing; since 1.59 Tailwind is compiled, so a name Tailwind does not know is silently dropped).
// 2. The compiled CSS keeps the empty gradient variables ("--x: ;") and the -webkit- names Safari needs.
// 3. The budget bar uses plain colours from app.css (gauge-g1 ... gauge-g5, green to red since 1.65), width = share of the budget.
// Usage: node v162.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
const VENDOR_PARENT = fs.existsSync(path.join(ROOT, 'frontend', 'vendor')) ? path.join(ROOT, 'frontend') : ROOT; // the PC keeps the third-party files in frontend/vendor; the GitHub copy only has vendor/
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };

// classes that are only hooks for JS / CSS selectors elsewhere, or Tailwind markers without their own rule
const HOOKS = new Set(['peer', 'group', 'chat-hints', 'chat-preview', 'favorite-action-btn', 'hint-chip', 'indicator-dot', 'jn-eye', 'plan-item',
  'report-tab', 'report-tabs', 'settings-group-title', 'settings-summary', 'tag-kw', 'wizard-overlay', 'wizard-step', 'xp-mode']);

// CSS identifier unescape: "\:" -> ":", "\2c " -> ","
const unesc = s => s.replace(/\\([0-9a-fA-F]{1,6})\s?|\\(.)/g, (m, hex, ch) => hex ? String.fromCodePoint(parseInt(hex, 16)) : ch);
function definedClasses(css) {
  const set = new Set();
  const noStrings = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, '');
  for (const m of noStrings.matchAll(/\.((?:\\[0-9a-fA-F]{1,6}\s?|\\.|[\w-])+)/g)) set.add(unesc(m[1]));
  return set;
}
function srcFiles(dir) {
  const out = [];
  (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (f !== 'vendor') walk(p); } else if (/\.(html|js)$/.test(f)) out.push(p); } })(dir); // vendor\ is third-party code, not our source
  return out;
}
// Tailwind-looking words inside any quoted string or class attribute
const TW = /^(?:[\w-]+:)*!?-?(?:bg|text|from|via|to|border|ring|shadow|fill|stroke|outline|divide|accent|decoration|h|w|size|min-w|min-h|max-w|max-h|p[xytrbl]?|m[xytrbl]?|gap(?:-[xy])?|space-[xy]|rounded(?:-[tlbrse]{1,2})?|top|left|right|bottom|inset(?:-[xy])?|z|opacity|font|leading|tracking|grid-cols|grid-rows|col-span|row-span|translate-[xy]|scale|rotate|duration|ease|delay|blur|backdrop-blur|line-clamp|order|basis|grow|shrink|items|justify|self|content|place|overflow|whitespace|break|object|cursor|select|pointer-events|transition|animate|aspect|columns|list|underline-offset|indent|align)-[\w./\[\]#%(),:-]+$|^(?:[\w-]+:)*(?:flex|grid|block|inline|inline-block|inline-flex|hidden|contents|table|truncate|uppercase|lowercase|capitalize|italic|underline|line-through|relative|absolute|fixed|sticky|static|grow|border|rounded|shadow|transition|transform|sr-only|tabular-nums|antialiased|visible|invisible|isolate|container|ring|outline-none|resize-none|appearance-none)$/;
function usedClasses(files) {
  const used = new Map();
  const add = (c, f) => { if (!used.has(c)) used.set(c, new Set()); used.get(c).add(path.basename(f)); };
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    // a) class="..." / className = '...' / classList.add('a', 'b'): every word is a class
    for (const m of src.matchAll(/class(?:Name)?\s*[=:]\s*(["'`])((?:(?!\1)[\s\S])*?)\1|classList\.(?:add|remove|toggle|contains)\(([^)]*)\)/g)) {
      const words = m[2] != null ? m[2].replace(/\$\{[^}]*\}/g, ' ').split(/\s+/) : [...m[3].matchAll(/["'`]([^"'`]+)["'`]/g)].flatMap(x => x[1].split(/\s+/));
      for (const c of words) if (c && !/[${}<>()'"=;,+]/.test(c) && !/^data-/.test(c)) add(c, f);
    }
    // b) any other string: only the words that look like Tailwind utilities (catches 'bg-x ' + (a ? 'y' : 'z') pieces)
    for (const m of src.matchAll(/(["'`])((?:(?!\1)[^\\\n]|\\.)*?)\1/g)) {
      for (const c of m[2].replace(/\$\{[^}]*\}/g, ' ').split(/\s+/)) if (c && c.length <= 60 && TW.test(c) && !/[<>{}=;"']|:$/.test(c)) add(c, f);
    }
  }
  return used;
}

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  ok((m => !!m && (Number(m[1]) > 1 || Number(m[2]) >= 62))(html.match(/var APP_VERSION = '(\d+)\.(\d+)'/)), 'APP_VERSION >= 1.62');
  ok(Number((html.match(/var SECURITY_MIN_VERSION = '1\.(\d+)'/) || [])[1]) >= 62, 'SECURITY_MIN_VERSION >= 1.62 (phones on 1.61 update by themselves; compared as a number, so 1.100+ passes)');

  // ---------- 1. every class used in src has a rule ----------
  const tw = fs.readFileSync(path.join(VENDOR_PARENT, 'vendor', 'tailwind.css'), 'utf8');
  const appCss = fs.readFileSync(path.join(ROOT, 'frontend', 'css', 'app.css'), 'utf8');
  const defined = definedClasses(tw + '\n' + appCss);
  const used = usedClasses(srcFiles(path.join(ROOT, 'frontend')));
  const missing = [...used.keys()].filter(c => !defined.has(c) && !HOOKS.has(c)).sort();
  ok(used.size > 300, 'classes found in src: ' + used.size);
  ok(missing.length === 0, 'every class used in src has a CSS rule; missing: ' + missing.map(c => c + ' (' + [...used.get(c)].join(', ') + ')').join('; '));
  // the checker itself: a made-up class is reported, an escaped arbitrary value is understood
  ok(!definedClasses('.a{}').has('shadow-xs') && definedClasses('.pb-\\[max\\(1rem\\2c 2px\\)\\]{}').has('pb-[max(1rem,2px)]'), 'checker reads escaped class names');
  ok(defined.has('shadow-xs'), 'shadow-xs (used on buttons) now has a rule');

  // ---------- 2. compiled CSS ----------
  ok(/--tw-gradient-from-position: ;/.test(tw) && !/[{;]--tw-[\w-]+:[;}]/.test(tw), 'empty Tailwind variables kept as "--x: ;" (not "--x:;")');
  ok(/-webkit-user-select:none;user-select:none/.test(tw), '-webkit-user-select for Safari (select-none)');
  ok(!/-webkit-webkit/.test(tw), 'no doubled prefix');

  // ---------- 3. budget bar ----------
  const gaugeCols = ['#22C55E', '#84CC16', '#F59E0B', '#F97316', '#EF4444'];
  gaugeCols.forEach((c, i) => { const rule = (appCss.match(new RegExp('\\.gauge-g' + (i + 1) + ' \\{([^}]*)\\}')) || [])[1] || ''; ok(new RegExp('background-color:\\s*' + c, 'i').test(rule) && !/var\(|gradient/.test(rule), 'gauge-g' + (i + 1) + ' is plain ' + c + ': ' + rule.trim()); });
  ok(/#budgetBarFill, #budgetBarFill\.bar-anim, #todayBarFill \{ transition: none; \}/.test(appCss), 'both bars: transition none');
  ok(!/id="budgetBarFill"[^>]*transition-all|transition-all[^>]*id="budgetBarFill"/.test(html), 'no transition-all on the bar at start');

  const today = new Date(); const ds = n => new Date(today.getTime() - n * 86400000).toISOString().slice(0, 10);
  const tx = (id, amount) => ({ id, date: ds(0), note: 'x', amount, type: 'expense', tagId: 'food', tagName: 'food', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
  const state = amount => ({ schemaVersion: 9, savedAt: 1, lang: 'th', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
    firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
    budget: { amount: 14000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [tx('a', amount)] });
  for (const [amount, tone, pct] of [[6786.59, 'gauge-g1', 48], [12000, 'gauge-g4', 86], [15000, 'gauge-g5', 100]]) {
    const b = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state(amount)) } });
    await sleep(300);
    const f = b.d.getElementById('budgetBarFill');
    const w = parseFloat(f.style.width);
    ok(Math.round(w) === pct && f.classList.contains(tone) && f.classList.contains('h-full') && f.classList.contains('rounded-full'), `spent ${amount} of 14000: width ${f.style.width}, class "${f.className}"`);
    ok(!f.classList.contains('bar-anim'), 'no slide on the first render');
    await sleep(1200);
    ok(!f.classList.contains('bar-anim'), 'the bar never slides (1.63: transition none)');
    ok(b.d.getElementById('budgetPercentText').textContent === Math.round(amount / 14000 * 100) + '%', 'percent text ' + b.d.getElementById('budgetPercentText').textContent);
    ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));
  }

  console.log((failN ? 'FAILED' : 'OK') + ' v162: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
}

require('./suite').runSuite('build', [
  { name: 'v150', run: part_v150, weight: 1 },
  { name: 'v159', run: part_v159, weight: 3 },
  { name: 'v162', run: part_v162, weight: 8 }
]);
