// JamNian dev tool (not needed on the phone). Thai dates (พ.ศ./ค.ศ.), shorter settings texts, simpler backup. Usage: node round23.js
const { boot, sleep, pinIdle } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, o = {}) => Object.assign({ id, date, note: 'ข้าว', amount: 100, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const base = o => Object.assign({ schemaVersion: 8, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [tx('a', '2026-12-15'), tx('b', '2026-11-03')] }, o);
async function open(state, extra = {}) {
  const b = boot(FILE, { thaiDates: true, beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra) });
  await sleep(450);
  return b;
}
const text = el => (el ? el.textContent : '').replace(/\s+/g, ' ');

(async () => {
  // ---------- 1. Thai dates, พ.ศ. by default ----------
  let b = await open(base());
  let { w, d } = b;
  ok(/📅 1 ธ.ค. 69 – 3\d ธ.ค. 69/.test(text(d.getElementById('budgetPeriodLabel'))), 'budget cycle in Thai พ.ศ. (1.73: first – last day): ' + text(d.getElementById('budgetPeriodLabel')));
  w.switchScreen('screen-list'); await sleep(60);
  // 1.67: the list opens on รายวัน; the tap below keeps the daily checks explicit
  d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(60);
  ok(text(d.querySelector('#transactionTableBody td')).trim() === '15 ธ.ค.', 'history row date: ' + text(d.querySelector('#transactionTableBody td')));
  ok(/วันที่ 15 ธ.ค. 69/.test(text(d.getElementById('activePeriodDescription'))), 'period label: ' + text(d.getElementById('activePeriodDescription')));
  d.querySelector('.period-segment-btn[data-period="yearly"]').click(); await sleep(60);
  ok(/ปี พ.ศ. 2569$/.test(text(d.getElementById('activePeriodDescription')).trim()), 'year label พ.ศ.: ' + text(d.getElementById('activePeriodDescription')));
  ok(/3 พ.ย. 69/.test(text(d.getElementById('transactionTableBody'))), 'yearly rows have the year');
  w.switchScreen('screen-settings'); await sleep(40);
  ok(d.querySelector('.era-btn[data-era="be"]').classList.contains('active') && /15 ธ.ค. 69/.test(text(d.querySelector('.era-btn[data-era="be"]'))) && /15 ธ.ค. 26/.test(text(d.querySelector('.era-btn[data-era="ce"]'))), 'era buttons with examples, พ.ศ. selected');
  ok(/ปี พ.ศ./.test(text(d.getElementById('settingsSummary-display'))), 'display summary shows the era');

  // switch to ค.ศ.
  d.querySelector('.era-btn[data-era="ce"]').click(); await sleep(60);
  ok(st(w).dateEra === 'ce' && d.querySelector('.era-btn[data-era="ce"]').classList.contains('active'), 'ค.ศ. saved');
  ok(/📅 1 ธ.ค. 26 – 3\d ธ.ค. 26/.test(text(d.getElementById('budgetPeriodLabel'))), 'budget cycle in ค.ศ.: ' + text(d.getElementById('budgetPeriodLabel')));
  w.switchScreen('screen-list'); await sleep(60);
  ok(/ปี ค.ศ. 2026/.test(text(d.getElementById('activePeriodDescription'))), 'year label in ค.ศ.: ' + text(d.getElementById('activePeriodDescription')));
  ok(/ค.ศ. 2026/.test(text(d.getElementById('historyYearInput'))), 'year options in ค.ศ.: ' + text(d.getElementById('historyYearInput')).slice(0, 60));
  b = await open(st(w));
  ({ w, d } = b);
  ok(/1 ธ.ค. 26/.test(text(d.getElementById('budgetPeriodLabel'))), 'ค.ศ. remembered after reopening');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 2. settings: shorter texts ----------
  b = await open(base());
  ({ w, d } = b);
  const set = d.getElementById('screen-settings');
  ok(!/แตะหัวข้อเพื่อเปิดดู/.test(set.textContent), '3: no "แตะหัวข้อ..." line in settings');
  const budget = d.querySelector('details[data-section="budget"]');
  ok(!/💡/.test(budget.textContent) && !/เงินเดือนไม่ต้องกรอกที่นี่/.test(budget.textContent) && !!d.getElementById('budgetCyclePreviewText'), '3.1 budget: tips gone, cycle preview kept');
  const hol = d.querySelector('details[data-section="holidays"]');
  ok(!/💡/.test(hol.textContent) && !d.getElementById('holidayNextList') && !/เพื่อให้ระบบเลื่อน/.test(hol.textContent), '3.2 holidays: long texts gone');
  ok(d.querySelectorAll('#holidayPlanList li').length > 0, '3.2 holiday list kept');
  ok(/^เริ่ม /.test(text(d.getElementById('holidayPayPreview'))), '3.2 short next-cycle line: ' + text(d.getElementById('holidayPayPreview')));
  const prof = d.querySelector('details[data-section="profile"]');
  ok(!d.getElementById('profileRecoveryForm') && !d.getElementById('pinRecoveryGroup') && !/ใช้ตอนลืม PIN|เลขบัตร/.test(prof.textContent), '3.3 ID-card recovery is gone from the personal info section');
  ok(!d.getElementById('privacyModeToggle') && !!d.getElementById('privacyToggleBtn'), '3.5 hide switch only in the header');
  const auto = d.getElementById('pinAutoLockSelect');
  ok(!auto.disabled, '3.4 auto-lock can be chosen before a PIN exists');
  auto.value = '5'; fire(w, auto, 'change'); await sleep(20);
  d.getElementById('pinNewInput').value = '258013'; d.getElementById('pinConfirmInput').value = '258013';
  fire(w, d.getElementById('pinForm'), 'submit'); await pinIdle(d);
  const rec = JSON.parse(w.localStorage.getItem('jamnian_pin_v1') || 'null');
  ok(rec && rec.autoLock === 5 && auto.value === '5', '3.4 chosen 5 minutes kept when the PIN is set');

  // ---------- 3. backup: one big button, plain words ----------
  const bk = d.querySelector('details[data-section="backup"]');
  ok(/สำรองข้อมูลตอนนี้/.test(text(d.getElementById('backupNowBtn'))) && /กู้คืนข้อมูลจากไฟล์/.test(bk.textContent), '2: big backup button + restore');
  ok(!/\.json|Vault|HTML Keep/.test(bk.textContent), '2: no file jargon in the backup section');
  // 1.79: a red / green status box
  ok(text(d.getElementById('backupStatusTitle')) === '❌ ยังไม่เคยสำรอง' && /2 รายการอยู่ในเครื่องนี้ที่เดียว/.test(text(d.getElementById('lastBackupInfoText'))) && /bg-rose-50/.test(d.getElementById('backupStatusBox').className), '2: status in plain words, red: ' + text(d.getElementById('backupStatusBox')));
  ok(!/\.json|JamNian_Vault/.test(d.getElementById('app-frame').textContent.replace(/<[^>]+>/g, '')), '2: no ".json" / file name shown anywhere in the app');
  b = await open(base({ everExported: true, lastVaultExportDate: '2026-12-10', unsavedChangesCount: 0 }));
  ok(text(b.d.getElementById('backupStatusTitle')) === '✅ สำรองแล้ว ข้อมูลปลอดภัย' && /ล่าสุด 10 ธ.ค. 69/.test(text(b.d.getElementById('lastBackupInfoText'))) && /bg-emerald-50/.test(b.d.getElementById('backupStatusBox').className)
    && /🔓 ไฟล์ไม่ได้ล็อก/.test(text(b.d.getElementById('backupStatusLock'))), '2: backed up, green, no PIN: ' + text(b.d.getElementById('backupStatusBox')));
  b = await open(base({ everExported: true, lastVaultExportDate: '2026-12-10', unsavedChangesCount: 4 }));
  ok(text(b.d.getElementById('backupStatusTitle')) === '❌ ยังไม่ได้สำรอง' && /มีรายการใหม่ 4 รายการที่ยังไม่ได้สำรอง • ล่าสุด 10 ธ.ค. 69/.test(text(b.d.getElementById('lastBackupInfoText'))) && /bg-rose-50/.test(b.d.getElementById('backupStatusBox').className)
    && b.d.getElementById('backupStatusLock').style.display === 'none', '2: new items, red: ' + text(b.d.getElementById('backupStatusBox')));
  ok(!/คนเก่งคอมพิวเตอร์/.test(b.d.getElementById('backupShareWarning').textContent), '1.79: the "computer expert" sentence is gone');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
