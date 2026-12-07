// Real-browser check of the PWA folder: installs, works offline, keeps data, offers updates. Usage: node tools/e2e_pwa.js [edge]
// Serves d:\JamNian\pwa on http://localhost (a secure address for service workers), so no upload is needed for the test.
const http = require('http');
const fs = require('fs');
const path = require('path');
let pw;
try { pw = require('playwright'); } catch (e) { pw = require('playwright-core'); }
const DIR = path.resolve(fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..', 'pwa') : 'd:/JamNian/pwa');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { failN++; console.log('FAIL ' + m); } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/manifest+json', '.png': 'image/png', '.css': 'text/css' };
let swExtra = ''; // changes the service worker to pretend a new version was uploaded

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(DIR, p);
  if (!f.startsWith(DIR) || !fs.existsSync(f)) { res.writeHead(404); res.end('not found'); return; }
  let body = fs.readFileSync(f);
  if (p === '/sw.js' && swExtra) body = Buffer.concat([body, Buffer.from('\n' + swExtra)]);
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(body);
});

(async () => {
  if (!fs.existsSync(path.join(DIR, 'sw.js'))) { console.log('FAIL run tools/build_pwa.js first'); process.exit(1); }
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const URL_ = 'http://127.0.0.1:' + server.address().port + '/'; // 127.0.0.1 counts as a secure address, like https
  const browser = await pw.chromium.launch({ channel: 'msedge' });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(() => { try { if (!localStorage.getItem('jamnian_lang_v1')) localStorage.setItem('jamnian_lang_v1', 'th'); } catch (e) {} });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // 1.59: the page carries a Content-Security-Policy; nothing may be blocked
  const violations = [];
  page.on('console', m => { if (/content[- ]security[- ]policy|refused to/i.test(m.text())) violations.push(m.text().slice(0, 200)); });
  await context.exposeFunction('jnCsp', v => { violations.push(v); });
  await context.addInitScript(() => { document.addEventListener('securitypolicyviolation', e => { try { window.jnCsp(e.violatedDirective + ' ' + e.blockedURI); } catch (x) {} }); });

  // 1. first open: manifest + service worker
  await page.goto(URL_, { waitUntil: 'load' });
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 30000 }).catch(() => {});
  ok(await page.evaluate(() => !!navigator.serviceWorker.controller), 'service worker installed and in control');
  const man = await page.evaluate(async () => { const l = document.querySelector('link[rel="manifest"]'); const r = await fetch(l.href); return r.json(); });
  ok(man.display === 'standalone' && man.short_name === 'JamNian' && man.icons.length >= 1, 'manifest: full screen, name, icon');
  const cached = await page.evaluate(async () => { const keys = await caches.keys(); const c = await caches.open(keys.find(k => k.startsWith('jamnian-'))); return (await c.keys()).map(r => r.url); });
  ok(['vendor/tailwind.css', 'vendor/chart.umd.min.js', 'vendor/lucide.min.js', 'vendor/xlsx.bundle.js'].every(f => cached.some(u => u.endsWith('/' + f))), 'libraries (vendor) stored for offline use: ' + cached.length + ' files');
  ok(!cached.some(u => /cdn\.tailwindcss|unpkg\.com/.test(u)), 'no third-party script kept in the cache');

  // finish setup and add an entry
  await page.evaluate(() => { const s = document.getElementById('wizardSkipBtn'); if (s) s.click(); });
  await page.waitForTimeout(500);
  await page.evaluate(() => { const m = document.getElementById('paycheckPromptModal'); if (m) m.style.display = 'none'; });
  await page.fill('#chatInput', 'กาแฟ 65');
  await page.evaluate(() => document.querySelector('#chatEntryForm button[type="submit"]').click()); // tap Save (Enter adds a new line in this box)
  await page.waitForTimeout(800);
  const n1 = await page.evaluate(() => JSON.parse(localStorage.getItem('jamnian_v5_clean')).transactions.length);
  ok(n1 === 1, 'entry saved online');

  // 2. no internet: the app still opens, looks right and keeps the data
  await context.setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2500);
  const off = await page.evaluate(() => ({
    nav: (document.querySelector('nav') || {}).textContent || '',
    styled: getComputedStyle(document.querySelector('nav')).display === 'block' && getComputedStyle(document.getElementById('setupWizard')).position === 'fixed',
    tw: !window.tailwind, chart: !!window.Chart, xlsx: !!window.XLSX,
    n: JSON.parse(localStorage.getItem('jamnian_v5_clean')).transactions.length
  }));
  ok(/หน้าหลัก/.test(off.nav) && off.styled && off.tw && off.chart && off.xlsx, 'offline: app opens with its look and libraries ' + JSON.stringify({ tw: off.tw, chart: off.chart, xlsx: off.xlsx, styled: off.styled }));
  ok(off.n === 1, 'offline: data still there');
  await page.fill('#chatInput', 'ข้าว 50');
  await page.evaluate(() => document.querySelector('#chatEntryForm button[type="submit"]').click());
  await page.waitForTimeout(800);
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('jamnian_v5_clean')).transactions.length) === 2, 'offline: new entry saved');
  await context.setOffline(false);

  // 3. a new version uploaded: the app offers "Update"; tapping it loads the new version, data kept
  swExtra = '// new version ' + Date.now();
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
  await page.waitForFunction(() => /มีเวอร์ชันใหม่/.test(document.getElementById('toastMessage').textContent) && document.getElementById('toastNotification').classList.contains('opacity-100'), null, { timeout: 20000 }).catch(() => {});
  ok(await page.evaluate(() => /มีเวอร์ชันใหม่/.test(document.getElementById('toastMessage').textContent)), 'new version: message with an Update button');
  await Promise.all([page.waitForNavigation({ timeout: 20000 }).catch(() => {}), page.click('#toastActionBtn')]);
  await page.waitForTimeout(2000);
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('jamnian_v5_clean')).transactions.length) === 2, 'after the update: data kept');
  const keys = await page.evaluate(() => caches.keys());
  ok(keys.filter(k => k.startsWith('jamnian-')).length === 1, 'old version cache removed: ' + keys.join(','));
  ok(errors.length === 0, 'no browser errors: ' + JSON.stringify(errors));
  ok(violations.length === 0, 'no Content-Security-Policy violation (online, offline, after the update): ' + JSON.stringify(violations.slice(0, 4)));

  await browser.close();
  server.close();
  console.log(`pwa: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('FAIL crash ' + e.message.split('\n')[0]); server.close(); process.exit(1); });
