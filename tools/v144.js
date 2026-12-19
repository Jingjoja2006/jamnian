// JamNian dev tool (not needed on the phone). Version 1.44: Settings → About (maker, version, QR, share),
// no credit footer on the Settings screen. Usage: node v144.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const html = fs.readFileSync(FILE, 'utf8');
const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(state, extra, beforeParse) {
  const b = boot(FILE, { beforeParse, storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra || {}) });
  await sleep(600);
  return b;
}

(async () => {
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 44), 'APP_VERSION >= 1.44: ' + v);
  ok(!html.includes('<!--QR_SVG-->'), 'QR is inside the app (works offline)');

  // ---------- 1. About section ----------
  let b = await open(base({}));
  let { w, d } = b;
  const secs = [...d.querySelectorAll('#screen-settings details.settings-section')].map(x => x.dataset.section);
  ok(secs[secs.length - 1] === 'about', 'About is the last settings section: ' + secs.join(','));
  const about = d.querySelector('details[data-section="about"]');
  ok(/ณัฐฏ์ ทรัพย์อมรพันธ์/.test(T(about)) && /ผู้จัดทำ/.test(T(about)), 'About shows the maker (Thai name in Thai, 1.47)');
  ok(T(d.getElementById('aboutVersionText')) === v, 'About shows the version: ' + T(d.getElementById('aboutVersionText')));
  const qr = d.querySelector('#aboutQr svg path');
  ok(qr && (qr.getAttribute('d') || '').length > 1000 && d.querySelector('#aboutQr svg').getAttribute('viewBox') === '0 0 29 29', 'QR code drawn');
  ok(/jingjoja2006\.github\.io\/jamnian/.test(T(about)), 'link shown under the QR');
  ok(T(d.getElementById('settingsSummary-about')) !== '', 'About summary: ' + T(d.getElementById('settingsSummary-about')));
  w.openSettingsSection('about'); await sleep(60);
  ok(d.getElementById('screen-settings').classList.contains('active') && about.open, 'openSettingsSection("about") works');

  // ---------- 2. 1.70: no maker / version footer on any page ----------
  for (const scr of ['screen-chat', 'screen-list', 'screen-plan', 'screen-reports', 'screen-settings']) {
    w.switchScreen(scr); await sleep(20);
    ok(!d.getElementById('appFooter') && !/Natt Tsub|เวอร์ชัน 1\./.test(T(d.getElementById(scr)).replace(T(about), '')), 'no maker / version on ' + scr);
  }

  // ---------- 3. share button ----------
  b = await open(base({}), {}, win => {
    win.__shared = null;
    Object.defineProperty(win.navigator, 'share', { value: o => { win.__shared = o; return Promise.resolve(); }, configurable: true });
  });
  ({ w, d } = b);
  d.getElementById('shareAppBtn').click(); await sleep(60);
  ok(w.__shared && w.__shared.url === 'https://jingjoja2006.github.io/jamnian/' && w.__shared.title === 'JamNian', 'share sheet gets the app link: ' + JSON.stringify(w.__shared));
  b = await open(base({}), {}, win => {
    win.__copied = null;
    Object.defineProperty(win.navigator, 'clipboard', { value: { writeText: t => { win.__copied = t; return Promise.resolve(); } }, configurable: true });
  });
  ({ w, d } = b);
  d.getElementById('shareAppBtn').click(); await sleep(80);
  ok(w.__copied === 'https://jingjoja2006.github.io/jamnian/', 'no share sheet: link copied');

  // ---------- 4. English ----------
  b = await open(base({ lang: 'en' }), { jamnian_lang_v1: 'en' });
  ({ w, d } = b);
  const aboutEn = T(d.querySelector('details[data-section="about"]'));
  ok(!/[\u0E00-\u0E7F]/.test(aboutEn), 'About has no Thai in English: ' + aboutEn.slice(0, 200));
  ok(/About/.test(aboutEn) && /Made by/.test(aboutEn) && /Natt Tsub-amornphan/.test(aboutEn) && /Share the app/.test(aboutEn), 'English words in About');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  console.log(`v144: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
