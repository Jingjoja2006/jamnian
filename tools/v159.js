// JamNian dev tool (not needed on the phone). Version 1.59 "security set ข": no scripts from other sites at run time
// (libraries in vendor\, compiled Tailwind), no inline event attributes, a Content-Security-Policy in the published page,
// a safer service worker, a hash-pinned receipt reader. Static checks plus a jsdom check of the click delegation.
// Needs pwa\index.html and pwa\sw.js from "node tools/build_pwa.js". Usage: node v159.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const sha64 = s => crypto.createHash('sha256').update(s, 'utf8').digest('base64');

(async () => {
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
  const md = read(path.join(ROOT, 'vendor', 'VENDOR.md'));
  const rows = [...md.matchAll(/^\| ([\w.-]+) \| ([\w.-]+) \| ([\d.]+) \| (\S+) \| ([0-9a-f]{64}) \| (\d+) \|$/gm)];
  ok(rows.length === 3, 'VENDOR.md lists 3 libraries (found ' + rows.length + ')');
  const want = { 'lucide.min.js': ['lucide', '1.83.0'], 'chart.umd.min.js': ['chart.js', '4.6.2'], 'xlsx.bundle.js': ['xlsx-js-style', '1.2.0'] };
  for (const r of rows) {
    const f = path.join(ROOT, 'vendor', r[1]);
    ok(fs.existsSync(f), 'vendor/' + r[1] + ' exists');
    if (!fs.existsSync(f)) continue;
    const buf = fs.readFileSync(f);
    ok(crypto.createHash('sha256').update(buf).digest('hex') === r[5], 'vendor/' + r[1] + ' sha256 matches VENDOR.md');
    ok(buf.length === Number(r[6]), 'vendor/' + r[1] + ' size matches VENDOR.md');
    ok(want[r[1]] && want[r[1]][0] === r[2] && want[r[1]][1] === r[3], 'VENDOR.md version of ' + r[1] + ' is ' + (want[r[1]] || []).join('@'));
    ok(/^https:\/\/cdn\.jsdelivr\.net\/npm\//.test(r[4]), 'VENDOR.md source of ' + r[1] + ' is jsDelivr');
  }
  const css = fs.existsSync(path.join(ROOT, 'vendor', 'tailwind.css')) ? read(path.join(ROOT, 'vendor', 'tailwind.css')) : '';
  ok(css.length > 10000, 'vendor/tailwind.css exists (' + css.length + ' bytes)');
  ok(/\.bg-gold-tint\{/.test(css) && /\.bg-obsidian\{/.test(css) && /\.text-gold-satin\{/.test(css) && /\.shadow-card\{/.test(css) && /Plus Jakarta Sans/.test(css), 'tailwind.css has the theme colours, shadows and font');
  ok(/\.min-h-\\\[44px\\\]\{/.test(css) && /\.hover\\:bg-gold\\\/20:hover\{/.test(css), 'tailwind.css has arbitrary values and hover variants');
  ok(/\.min-h-dvh\{/.test(css) && /\.bg-gold\{/.test(css), 'tailwind.css has dvh and DEFAULT-colour classes');
  ok(!/\bhttps?:\/\//.test(css.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '')), 'tailwind.css loads nothing from the internet');

  // 4. no inline event attributes anywhere (a policy with script hashes blocks them)
  const srcFiles = [];
  (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(html|js)$/.test(f)) srcFiles.push(p); } })(path.join(ROOT, 'src'));
  const ATTR = /\son[a-z]+\s*=\s*["'\\]/;
  ok(!ATTR.test(html), 'built page has no on*= attribute');
  ok(!/<[a-z][^>]*\son[a-z]+\s*=/i.test(html), 'built page has no tag with an on*= attribute');
  const badFiles = srcFiles.filter(f => ATTR.test(read(f)) || /\son(click|change|input|submit|load|error|keydown|keyup|focus|blur)=/.test(read(f)));
  ok(badFiles.length === 0, 'no src file has an inline on*= attribute (also in JS template strings): ' + badFiles.join(', '));
  ok(!/javascript:/i.test(html.replace(/https?:\/\/\S+/g, '')), 'no javascript: links');
  ok(/data-action="openEditModal" data-arg="\$\{escapeHtml\(tx\.id\)\}"/.test(read(path.join(ROOT, 'src/js/15_edit_modal.js'))), 'report rows use data-action, not onclick');

  // 5. the custom holiday feed address is gone
  const hol = read(path.join(ROOT, 'src/js/08_holidays.js'));
  ok(!/botHolidaysUrl|holidayUrlInput/.test(hol), 'sync code does not use botHolidaysUrl');
  ok(!/holidayUrlInput/.test(html), 'no holiday feed address input in the page');

  // 6. receipt reader: hash-pinned, anonymous CORS
  const rc = read(path.join(ROOT, 'src/js/24_receipts.js'));
  ok(/const RECEIPT_OCR_URL = 'https:\/\/cdn\.jsdelivr\.net\/npm\/tesseract\.js@5\.1\.1\/dist\/tesseract\.min\.js'/.test(rc), 'receipt reader is tesseract.js 5.1.1 from jsDelivr');
  const im = rc.match(/const RECEIPT_OCR_INTEGRITY = '(sha256-[A-Za-z0-9+\/]{43}=)'/);
  ok(!!im, 'receipt reader has a sha256 integrity value');
  ok(/s\.integrity = RECEIPT_OCR_INTEGRITY;/.test(rc) && /s\.crossOrigin = 'anonymous';/.test(rc), 'receipt loader sets integrity and crossOrigin');
  ok(rc.indexOf('s.integrity') < rc.indexOf('document.head.appendChild(s)') && rc.indexOf('s.crossOrigin') < rc.indexOf('document.head.appendChild(s)'), 'integrity is set before the script is added');

  // 7. the published page: CSP right after the charset, hashes of every inline script
  const pi = path.join(ROOT, 'pwa', 'index.html'), ps = path.join(ROOT, 'pwa', 'sw.js');
  ok(fs.existsSync(pi) && fs.existsSync(ps), 'pwa/index.html and pwa/sw.js exist (run node tools/build_pwa.js)');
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
    ok(script.filter(s => /^https:/.test(s)).every(s => /^https:\/\/cdn\.jsdelivr\.net\/npm\/tesseract\.js(-core)?@v?5\.1\.1\/[\w./-]+\.js$/.test(s)), 'script-src: other sites only as exact Tesseract file paths: ' + script.filter(s => /^https:/.test(s)).join(' '));
    ok(script.includes('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'), 'script-src allows the receipt reader script');
    ok(!/\*/.test(csp) && !/https?:\/\/(?!bot-holidays\.kawin\.dev|cdn\.jsdelivr\.net|fonts\.g)/.test(csp), 'no wildcard and no unexpected host in the CSP');
    ok((dir('default-src') || []).join() === "'self'", "default-src 'self'");
    ok((dir('style-src') || []).join(' ') === "'self' 'unsafe-inline' https://fonts.googleapis.com", 'style-src: self, inline styles, Google Fonts css');
    ok((dir('font-src') || []).join(' ') === 'https://fonts.gstatic.com', 'font-src: Google Fonts files');
    ok((dir('img-src') || []).join(' ') === "'self' data: blob:", 'img-src');
    ok((dir('connect-src') || []).includes('https://bot-holidays.kawin.dev') && (dir('connect-src') || []).includes("'self'"), 'connect-src: self + holiday feed');
    ok((dir('connect-src') || []).filter(s => /^https:/.test(s) && !/kawin/.test(s)).every(s => /^https:\/\/cdn\.jsdelivr\.net\/npm\/@tesseract\.js-data\/(tha|eng)\/4\.0\.0_best_int\/\w+\.traineddata\.gz$/.test(s)), 'connect-src: Tesseract language data only as exact paths');
    ok((dir('worker-src') || []).includes("'self'") && (dir('worker-src') || []).includes('blob:'), 'worker-src: self + blob:');
    ok((dir('manifest-src') || []).join() === "'self'" && (dir('object-src') || []).join() === "'none'" && (dir('base-uri') || []).join() === "'none'" && (dir('form-action') || []).join() === "'none'", "manifest-src 'self', object-src/base-uri/form-action 'none'");
    ok(fs.existsSync(path.join(ROOT, 'pwa', 'vendor', 'tailwind.css')) && ['lucide.min.js', 'chart.umd.min.js', 'xlsx.bundle.js'].every(f => fs.readFileSync(path.join(ROOT, 'pwa', 'vendor', f)).equals(fs.readFileSync(path.join(ROOT, 'vendor', f)))), 'pwa/vendor has the same files as vendor/');
    ok(fs.readdirSync(path.join(ROOT, 'pwa', 'vendor')).sort().join() === fs.readdirSync(path.join(ROOT, 'vendor')).sort().join(), 'pwa/vendor has no leftover files');

    // 8. service worker
    ok(!/no-cors/.test(sw.replace(/\/\/.*$/gm, '')), 'sw.js never asks for no-cors');
    ok(!/opaque/.test(sw.replace(/\/\/.*$/gm, '')), 'sw.js does not store opaque answers');
    ok(/res\.type === 'cors'/.test(sw), "sw.js stores cross-site answers only when res.ok && res.type === 'cors'");
    ok(!/tailwindcss\.com|unpkg\.com/.test(sw), 'sw.js does not mention cdn.tailwindcss.com or unpkg.com');
    ok(/"\.\/vendor\/lucide\.min\.js"/.test(sw) && /"\.\/vendor\/chart\.umd\.min\.js"/.test(sw) && /"\.\/vendor\/xlsx\.bundle\.js"/.test(sw) && /"\.\/vendor\/tailwind\.css"/.test(sw), 'sw.js stores the vendor files for offline use');
    const cdnHosts = [...sw.matchAll(/'([a-z.]+\.(?:com|dev))'/g)].map(x => x[1]);
    ok(!cdnHosts.some(h => /tailwind|unpkg/.test(h)), 'no Tailwind/unpkg host in sw.js');
    const ver = (sw.match(/const VERSION = '([0-9a-f]{12})'/) || [])[1];
    ok(!!ver, 'sw.js has a 12-digit hex version');
    // the version covers the vendor files: another file content gives another version
    const vh = crypto.createHash('sha256').update(page).update(JSON.stringify(JSON.parse(read(path.join(ROOT, 'pwa', 'manifest.json')))));
    // (manifest.json is written with 2-space JSON; build_pwa hashed the same object, so this equals the version)
    for (const f of fs.readdirSync(path.join(ROOT, 'vendor')).sort()) vh.update(f).update(fs.readFileSync(path.join(ROOT, 'vendor', f)));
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
