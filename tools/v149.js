// JamNian dev tool (not needed on the phone). Version 1.49: home shows the quick-add buttons, or the "ใช้บ่อย" chips when
// they are switched off; deleting a quick-add button asks first; charts open on "รอบนี้"; จำเนียรบอก has only "รับทราบ";
// no pig on the "ออมได้ในช่วงนี้" box. Usage: node v149.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const html = fs.readFileSync(FILE, 'utf8');
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [{ id: 'f1', title: 'กาแฟ', amount: 65 }] }, o);
async function open(state, extra) {
  const b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra || {}) });
  await sleep(600);
  return b;
}

(async () => {
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 49), 'APP_VERSION >= 1.49: ' + v);
  let b = await open(base({}));
  let { w, d } = b;
  const panel = d.getElementById('quickFavoritesPanel'), hints = d.getElementById('chatHintsContainer');
  // 1. one or the other
  ok(panel.style.display !== 'none' && hints.style.display === 'none', 'quick-add buttons on: buttons shown, no "ใช้บ่อย" chips');
  w.switchScreen('screen-settings'); await sleep(20);
  const tg = d.getElementById('settingsShowFavoritesToggle'); tg.checked = false; fire(w, tg, 'change'); await sleep(40);
  ok(panel.style.display === 'none' && hints.style.display === 'flex', 'switched off: "ใช้บ่อย" chips instead');
  b = await open(st(w)); ({ w, d } = b);
  ok(d.getElementById('quickFavoritesPanel').style.display === 'none' && d.getElementById('chatHintsContainer').style.display === 'flex', 'still so after reopening');
  // 2. delete asks first
  b = await open(base({})); ({ w, d } = b);
  const modal = d.getElementById('actionConfirmModal');
  d.querySelector('[data-remove-fav="f1"]').click(); await sleep(30);
  ok(modal.style.display === 'flex' && st(w).favorites.length === 1 && /กาแฟ/.test(T(d.getElementById('actionConfirmMessage'))), 'delete: asks first, nothing deleted yet');
  d.getElementById('actionConfirmCancelBtn').click(); await sleep(20);
  ok(st(w).favorites.length === 1, 'cancel keeps it');
  d.querySelector('[data-remove-fav="f1"]').click(); await sleep(30);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(40);
  ok(st(w).favorites.length === 0, 'confirm deletes it');
  // 3. charts open on "รอบนี้"
  w.switchScreen('screen-list'); await sleep(20);
  d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(20);
  d.querySelector('#screen-list .report-tab[data-report-view="screen-reports"]').click(); await sleep(60);
  ok(d.querySelector('[data-stats-range="cycle"]').classList.contains('active') && d.getElementById('statsStartDate').value === '2026-12-01', 'charts open on รอบนี้ (highlighted)');
  // 5. no pig on the savings box
  ok(/ออมได้ในช่วงนี้/.test(T(d.getElementById('multiCurrencyKPIContainer'))) && !/🐷 ออมได้ในช่วงนี้/.test(T(d.getElementById('multiCurrencyKPIContainer'))), 'no 🐷 on "ออมได้ในช่วงนี้"');
  // 4. จำเนียรบอก: only "รับทราบ"
  const nc = d.getElementById('notificationCenterModal');
  ok(!/สำรองข้อมูลตอนนี้/.test(T(nc.querySelector('.pt-2'))) && T(d.getElementById('notifyAckBtn')) === 'รับทราบ', 'จำเนียรบอก: only "รับทราบ"');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));
  // English
  b = await open(base({ lang: 'en' }), { jamnian_lang_v1: 'en' }); ({ w, d } = b);
  ok(T(d.getElementById('notifyAckBtn')) === 'Got it', 'English: Got it: ' + T(d.getElementById('notifyAckBtn')));
  d.querySelector('[data-remove-fav="f1"]').click(); await sleep(30);
  ok(!/[\u0E01-\u0E3A\u0E40-\u0E5B]/.test(T(d.getElementById('actionConfirmTitle')).replace(/กาแฟ/g, '')), 'English confirm: ' + T(d.getElementById('actionConfirmTitle')));
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));
  console.log(`v149: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
