// JamNian dev tool (not needed on the phone). Version 1.73: updates that were missed.
// - Settings → About has "🔄 ตรวจหาอัปเดต" / "⬆️ อัปเดตตอนนี้" (hidden where there is no service worker, e.g. a test page)
// - the "อัปเดต" message waits until the PIN screen is gone; SECURITY_MIN_VERSION 1.73 makes 1.70-1.72 phones update by themselves
// - the stuck-copy repair clears only the app's cached files and its service worker, never the saved data
// The real update flow (service worker, reload) is checked in a browser by e2e_pwa.js; this test checks the page side.
// Usage: node v173.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const base = { schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] };

// a fake service worker registration, so the About box can be driven without a real browser
function fakeSw(win, o) {
  const calls = { posted: [], updates: 0, unregistered: 0, cachesDeleted: [], reloaded: 0 };
  win.__calls = calls;
  const waitingWorker = { postMessage: m => calls.posted.push(m && m.type) };
  const reg = { waiting: o.waiting ? waitingWorker : null, installing: null,
    update: () => { calls.updates++; if (o.updateBrings) reg.waiting = waitingWorker; return Promise.resolve(); },
    addEventListener() {}, unregister: () => { calls.unregistered++; return Promise.resolve(true); } };
  Object.defineProperty(win.navigator, 'serviceWorker', { configurable: true, value: {
    controller: {}, register: () => Promise.resolve(reg), addEventListener() {}, getRegistrations: () => Promise.resolve([reg]) } });
  win.caches = { keys: () => Promise.resolve(['jamnian-old', 'other-site']), delete: k => { calls.cachesDeleted.push(k); return Promise.resolve(true); } };
  win.fetch = () => Promise.resolve({ ok: true, text: () => Promise.resolve(`const APP_VERSION = '${o.live || '1.73'}';`) });
  win.__reg = reg;
}
async function open(o, lang) {
  const st = Object.assign({}, base, { lang: lang || 'th' });
  const b = boot(FILE, { beforeParse: w => fakeSw(w, o), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(st) }, lang === 'en' ? { jamnian_lang_v1: 'en' } : {}) });
  await sleep(500);
  return b;
}

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const vm = html.match(/var APP_VERSION = '(\d+)\.(\d+)'/) || [];
  const v = vm[2];
  ok(Number(vm[1]) > 1 || Number(v) >= 73, 'APP_VERSION >= 1.73: ' + vm[1] + '.' + v);
  ok(Number((html.match(/var SECURITY_MIN_VERSION = '1\.(\d+)'/) || [])[1]) >= 73, 'SECURITY_MIN_VERSION >= 1.73: phones on 1.70-1.72 update by themselves');

  // a test page (no service worker): the box stays hidden
  let b = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base) } });
  await sleep(400);
  ok(b.d.getElementById('aboutUpdateBox').style.display === 'none', 'no service worker (test page): no update box');

  // jsdom pages are https://example.test, so the box is usable with the fake service worker
  // 1. nothing new on the website
  b = await open({ live: vm[1] + '.' + v });
  let { w, d } = b;
  const box = d.getElementById('aboutUpdateBox'), btn = d.getElementById('aboutUpdateBtn');
  ok(box.style.display !== 'none' && T(btn) === '🔄 ตรวจหาอัปเดต', 'About: "ตรวจหาอัปเดต" button: ' + T(btn));
  btn.click(); await sleep(2600);
  ok(w.__calls.updates === 1 && /✅ เป็นเวอร์ชันล่าสุดแล้ว/.test(T(d.getElementById('aboutUpdateText'))) && w.__calls.unregistered === 0, 'latest already: says so, nothing cleared: ' + T(d.getElementById('aboutUpdateText')));
  // 1.84: changing the language redraws the message and the button in the new language (no tap needed)
  d.querySelector('.lang-btn[data-lang="en"]').click(); await sleep(120);
  ok(/✅ You have the latest version/.test(T(d.getElementById('aboutUpdateText'))) && T(btn) === '🔄 Check for updates', 'switch to English: message follows: ' + T(d.getElementById('aboutUpdateBox')));
  d.querySelector('.lang-btn[data-lang="th"]').click(); await sleep(120);
  ok(/✅ เป็นเวอร์ชันล่าสุดแล้ว/.test(T(d.getElementById('aboutUpdateText'))) && T(btn) === '🔄 ตรวจหาอัปเดต', 'back to Thai: message follows: ' + T(d.getElementById('aboutUpdateBox')));

  // 2. a new version comes in when checking: installed at once
  b = await open({ updateBrings: true });
  ({ w, d } = b);
  d.getElementById('aboutUpdateBtn').click(); await sleep(400);
  ok(w.__calls.posted.includes('SKIP_WAITING') && w.__calls.unregistered === 0, 'check finds a new version: installs it (SKIP_WAITING)');

  // 3. already waiting: the box says so; one tap installs
  b = await open({ waiting: true });
  ({ w, d } = b);
  ok(T(d.getElementById('aboutUpdateBtn')) === '⬆️ อัปเดตตอนนี้' && /มีเวอร์ชันใหม่/.test(T(d.getElementById('aboutUpdateText'))), 'waiting version: "อัปเดตตอนนี้": ' + T(d.getElementById('aboutUpdateText')));
  d.getElementById('aboutUpdateBtn').click(); await sleep(100);
  ok(w.__calls.posted.includes('SKIP_WAITING'), 'tap installs the waiting version');

  // 4. stuck copy: the website is newer but no update arrives -> only the app's caches and its worker are cleared
  b = await open({ live: vm[1] + '.' + (Number(v) + 5) });
  ({ w, d } = b);
  const before = JSON.stringify(Object.keys(w.localStorage).sort());
  w.location.reload = () => { w.__calls.reloaded++; };
  d.getElementById('aboutUpdateBtn').click(); await sleep(2800);
  ok(w.__calls.unregistered === 1 && w.__calls.cachesDeleted.join() === 'jamnian-old', 'stuck copy: app caches + worker cleared (not other sites\' caches): ' + w.__calls.cachesDeleted.join());
  ok(JSON.stringify(Object.keys(w.localStorage).sort()) === before && !!w.localStorage.getItem('jamnian_v5_clean'), 'saved data untouched');

  // 5. offline
  b = await open({});
  ({ w, d } = b);
  Object.defineProperty(w.navigator, 'onLine', { configurable: true, get: () => false });
  d.getElementById('aboutUpdateBtn').click(); await sleep(100);
  ok(/ไม่มีอินเทอร์เน็ต/.test(T(d.getElementById('aboutUpdateText'))) && w.__calls.updates === 0, 'offline: asks to connect: ' + T(d.getElementById('aboutUpdateText')));

  // 6. English
  b = await open({}, 'en');
  ok(T(b.d.getElementById('aboutUpdateBtn')) === '🔄 Check for updates' && !/[ก-๛]/.test(T(b.d.getElementById('aboutUpdateBox'))), 'English: ' + T(b.d.getElementById('aboutUpdateBox')));

  // 7. the message waits for the PIN screen (source check; the real flow needs a browser)
  ok(/if \(typeof appLocked !== 'undefined' && appLocked && left > 0\)/.test(html), 'update message waits until the PIN screen is gone');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v173: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack || e); process.exit(2); });
