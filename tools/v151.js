// JamNian dev tool (not needed on the phone). Version 1.51: the install card warns that Safari may delete the data when
// the app is not on the home screen, shows Chrome steps on Android, and "ซ่อน" hides it for 7 days only;
// the home backup card says how many days without a backup once it is more than 7 (at any hour). Usage: node v151.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
function setup(iso, hour, ua) {
  return w => {
    const Real = w.Date; const F = new Real(iso + 'T' + String(hour).padStart(2, '0') + ':00:00').getTime();
    w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } };
    if (ua) Object.defineProperty(w.navigator, 'userAgent', { get: () => ua, configurable: true });
  };
}
const tx = n => Array.from({ length: n }, (_, i) => ({ id: 't' + i, date: '2026-12-1' + (i % 5), type: 'expense', amount: 50, currency: 'THB', tagId: 'food', note: 'ข้าว', accountId: 'main' }));
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [] }, o);
async function open(state, iso, hour, ua, extra) {
  const b = boot(FILE, Object.assign({ beforeParse: setup(iso, hour, ua), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } }, extra || {}));
  await sleep(600);
  return b;
}
const shown = el => !!el && el.style.display !== 'none';

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && Number(v.split('.')[1]) >= 51, 'APP_VERSION >= 1.51: ' + v);

  // ---------- iPhone Safari, not installed ----------
  let b = await open(base({}), '2026-12-15', 10, IOS);
  let { w, d } = b;
  const card = () => d.getElementById('installHelpCard');
  ok(shown(card()), 'install card shown in iPhone Safari');
  ok(shown(d.getElementById('installHelpSafari')) && !shown(d.getElementById('installHelpAndroid')), 'iPhone steps, not Android steps');
  ok(/Safari อาจลบข้อมูลทั้งหมดทิ้ง/.test(T(d.getElementById('installHelpRisk'))), 'data-loss warning: ' + T(d.getElementById('installHelpRisk')));
  d.getElementById('installHelpHideBtn').click();
  await sleep(50);
  ok(!shown(card()), 'hidden after ซ่อน');
  ok(st(w).installHelpHiddenOn === '2026-12-15', 'hidden date saved: ' + st(w).installHelpHiddenOn);
  const hiddenState = st(w);
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // 6 days later: still hidden; 7 days later: back
  b = await open(hiddenState, '2026-12-21', 10, IOS); d = b.d;
  ok(!shown(d.getElementById('installHelpCard')), 'still hidden 6 days later');
  b = await open(hiddenState, '2026-12-22', 10, IOS); d = b.d;
  ok(shown(d.getElementById('installHelpCard')), 'back 7 days later');

  // an old "hidden for good" setting now counts from the first open after the update
  b = await open(base({ installHelpHidden: true }), '2026-12-15', 10, IOS); ({ w, d } = b);
  ok(!shown(d.getElementById('installHelpCard')), 'old hidden setting: hidden on the first day');
  ok(st(w).installHelpHiddenOn === '2026-12-15' && st(w).installHelpHidden === false, 'old setting turned into a date: ' + st(w).installHelpHiddenOn);

  // ---------- Android Chrome ----------
  b = await open(base({}), '2026-12-15', 10, ANDROID); d = b.d;
  ok(shown(d.getElementById('installHelpCard')) && shown(d.getElementById('installHelpAndroid')) && !shown(d.getElementById('installHelpSafari')), 'Android shows Chrome steps');
  ok(/ติดตั้งแอป/.test(T(d.getElementById('installHelpAndroid'))), 'Android text: ' + T(d.getElementById('installHelpAndroid')));

  // ---------- English ----------
  b = await open(base({ lang: 'en' }), '2026-12-15', 10, IOS, { storage: { jamnian_wizard_v5_done: 'true', jamnian_lang_v1: 'en', jamnian_v5_clean: JSON.stringify(base({ lang: 'en' })) } }); d = b.d;
  await sleep(300);
  ok(/Safari may delete all the data/.test(T(d.getElementById('installHelpRisk'))), 'English warning: ' + T(d.getElementById('installHelpRisk')));

  // ---------- computer: no card ----------
  b = await open(base({}), '2026-12-15', 10, null); d = b.d;
  ok(!shown(d.getElementById('installHelpCard')), 'no install card on a computer');

  // ---------- backup card ----------
  const bk = o => base(Object.assign({ transactions: tx(6), everExported: true, unsavedChangesCount: 6 }, o));
  b = await open(bk({ lastVaultExportDate: '2026-12-05' }), '2026-12-15', 6, null); d = b.d;
  ok(shown(d.getElementById('homeBackupCard')), '10 days without backup: card shown even at 06:00');
  ok(/ไม่ได้สำรองข้อมูลมา 10 วันแล้ว/.test(T(d.getElementById('homeBackupTitle'))), 'title says the days: ' + T(d.getElementById('homeBackupTitle')));
  b = await open(bk({ lastVaultExportDate: '2026-12-12' }), '2026-12-15', 6, null); d = b.d;
  ok(!shown(d.getElementById('homeBackupCard')), '3 days: still waits for 08:00');
  b = await open(bk({ lastVaultExportDate: '2026-12-12' }), '2026-12-15', 9, null); d = b.d;
  ok(T(d.getElementById('homeBackupTitle')) === 'วันนี้คุณสำรองข้อมูลแล้วหรือยัง?', '3 days at 09:00: usual question: ' + T(d.getElementById('homeBackupTitle')));
  b = await open(bk({ lastVaultExportDate: '2026-12-05', unsavedChangesCount: 0 }), '2026-12-15', 9, null); d = b.d;
  ok(!shown(d.getElementById('homeBackupCard')), 'nothing new since the backup: no card');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v151: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
