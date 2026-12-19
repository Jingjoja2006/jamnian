// JamNian dev tool (not needed on the phone). Version 1.43: less empty space at the bottom of home,
// version line follows the language switch. Usage: node v143.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const html = fs.readFileSync(FILE, 'utf8');

(async () => {
  // ---------- 1. bottom of home ----------
  const tag = (html.match(/<section id="screen-chat"[^>]*>/) || [''])[0];
  const pb = (tag.match(/\bpb-(\d+)\b/) || [])[1];
  ok(tag && pb !== undefined && Number(pb) <= 4, 'home bottom padding is small (pb-' + pb + ')');
  ok(!/\bpb-28\b/.test(tag), 'no big pb-28 gap on home');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 43), 'APP_VERSION >= 1.43: ' + v);

  // ---------- 2. version line follows the language ----------
  const state = { schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
    planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
    budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] };
  const b = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(600);
  const { d } = b;
  // 1.70: the version is only in Settings → About, the same number in both languages
  const ver = () => T(d.getElementById('aboutVersionText'));
  ok(!d.getElementById('appVersionText') && ver() === v, 'Thai at start: ' + ver());
  d.querySelector('.lang-btn[data-lang="en"]').click(); await sleep(120);
  ok(ver() === v && T(d.getElementById('aboutMakerName')) === 'Natt Tsub-amornphan', 'after switching to English: ' + ver());
  d.querySelector('.lang-btn[data-lang="th"]').click(); await sleep(120);
  ok(ver() === v && T(d.getElementById('aboutMakerName')) === 'ณัฐฏ์ ทรัพย์อมรพันธ์', 'after switching back to Thai: ' + ver());
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  console.log(`v143: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
