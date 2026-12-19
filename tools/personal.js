// JamNian dev tool (not needed on the phone). Round 19: holidays list, stats range, type filter, auto-lock, personal info, PIN reset, greeting. Usage: node personal.js
const { boot, sleep, readState, allStorage, until, pinIdle, lockIdle } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
// time that the test can move forward with w.__shift (ms)
function clock(iso, hour) {
  return w => {
    const Real = w.Date; const F = new Real(iso + 'T' + String(hour == null ? 10 : hour).padStart(2, '0') + ':00:00').getTime();
    w.__shift = 0;
    w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F + w.__shift); else super(...a); } static now() { return F + w.__shift; } };
  };
}
const tx = o => Object.assign({ id: 'x' + Math.random().toString(36).slice(2, 8), date: '2026-06-12', note: 'ข้าว', amount: 100, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const base = o => Object.assign({ schemaVersion: 7, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 25, mode: 'cycleDay', weekendRollback: true, customHolidays: [{ date: '2026-12-31', name: 'หยุดบริษัท' }] }, transactions: [] }, o);
async function open(state, day, extra) {
  const b = boot(FILE, Object.assign({ beforeParse: clock(day || '2026-06-12', extra && extra.hour), storage: Object.assign({ jamnian_wizard_v5_done: 'true' }, state ? { jamnian_v5_clean: JSON.stringify(state) } : {}, (extra && extra.storage) || {}) }));
  await sleep(450);
  b.d.getElementById('paycheckPromptModal').style.display = 'none';
  return b;
}
const VALID_ID = '1234567890121';

(async () => {
  // ---------- 1. holidays list visible in simple mode ----------
  let b = await open(base({ simpleMode: true }));
  let { w, d } = b;
  const hol = d.querySelector('details[data-section="holidays"]');
  ok(w.getComputedStyle(hol).display !== 'none', 'holidays section shown in simple mode');
  ok(/หยุดบริษัท/.test(d.getElementById('customHolidaysListContainer').textContent) && d.querySelectorAll('#holidayPlanList li').length > 0, 'custom holiday chips and upcoming list are there');

  // ---------- 2. statistics: this pay cycle up to today ----------
  // startDay 25: 25 May 2026 is Monday -> cycle 25-May-26 .. 24-Jun-26, today 12 Jun
  b = await open(base({ transactions: [tx({ date: '2026-05-24', amount: 999 }), tx({ date: '2026-05-25', amount: 300 }), tx({ date: '2026-06-12', amount: 100 }), tx({ date: '2026-06-03', amount: 5000, type: 'income', tagId: 'salary', tagName: 'เงินเดือน', note: 'โบนัส' })] }));
  ({ w, d } = b);
  w.switchScreen('screen-reports'); await sleep(60);
  ok(d.getElementById('statsStartDate').value === '2026-05-25' && d.getElementById('statsEndDate').value === '2026-06-12', 'default range = cycle start to today: ' + d.getElementById('statsStartDate').value + ' .. ' + d.getElementById('statsEndDate').value);
  ok(/^รอบนี้ • /.test(d.getElementById('reportsPeriodBadge').textContent), 'badge says รอบนี้: ' + d.getElementById('reportsPeriodBadge').textContent);
  ok(d.querySelector('[data-stats-range="cycle"]').classList.contains('active'), '"รอบนี้" highlighted');
  const kpi = () => d.getElementById('multiCurrencyKPIContainer').textContent.replace(/\s+/g, ' ');
  ok(/รายจ่ายรวม ฿400\.00/.test(kpi()) && /คงเหลือสุทธิ ฿4,600\.00/.test(kpi()), 'net since cycle start (24-May not counted): ' + kpi());
  d.querySelector('[data-stats-range="prevcycle"]').click(); await sleep(60);
  ok(d.getElementById('statsStartDate').value === '2026-04-24' && d.getElementById('statsEndDate').value === '2026-05-24', 'previous cycle (25 Apr is Sat -> 24 Apr): ' + d.getElementById('statsStartDate').value + ' .. ' + d.getElementById('statsEndDate').value);
  d.querySelector('[data-stats-range="month"]').click(); await sleep(40);
  ok(d.getElementById('statsStartDate').value === '2026-06-01', 'this month');
  d.querySelector('[data-stats-range="year"]').click(); await sleep(40);
  ok(d.getElementById('statsStartDate').value === '2026-01-01', 'whole year');
  const sd = d.getElementById('statsStartDate'); sd.value = '2026-06-05'; fire(w, sd, 'change'); await sleep(40);
  ok(![...d.querySelectorAll('[data-stats-range]')].some(x => x.classList.contains('active')) && /^ช่วง:/.test(d.getElementById('reportsPeriodBadge').textContent), 'own dates still possible, no preset highlighted');

  // ---------- 3. one hide/show switch ----------
  ok(!d.getElementById('cashflowToggleBtn'), 'salary card has no own 🙈 button');

  // ---------- 4. history type filter ----------
  w.switchScreen('screen-list'); await sleep(30);
  d.querySelector('.period-segment-btn[data-period="yearly"]').click(); await sleep(40);
  const rows = () => d.querySelectorAll('#transactionTableBody tr').length;
  ok(rows() === 4, 'all 4 entries this year');
  d.querySelector('[data-type-filter="income"]').click(); await sleep(40);
  ok(rows() === 1 && /รับ \+฿5,000\.00/.test(d.getElementById('historySummaryPills').textContent.replace(/\s+/g, ' ')), 'income only (summary follows the filter)');
  d.querySelector('[data-type-filter="expense"]').click(); await sleep(40);
  ok(rows() === 3 && d.querySelector('[data-type-filter="expense"]').getAttribute('aria-pressed') === 'true', 'expenses only');
  d.querySelector('[data-type-filter="transfer"]').click(); await sleep(40);
  ok(d.getElementById('emptyTransactionsState').style.display !== 'none' && d.getElementById('transactionTableWrapper').style.display === 'none', 'transfers only (none): empty state shown');
  d.querySelector('[data-type-filter="all"]').click(); await sleep(40);
  ok(rows() === 4, 'back to all');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 5. personal info + PIN with recovery ----------
  b = await open(base());
  ({ w, d } = b);
  ok(!!d.querySelector('#screen-settings details[data-section="profile"]'), 'personal info section in Settings');
  d.getElementById('profileNameInput').value = 'นัท'; fire(w, d.getElementById('profileNameInput'), 'input');
  ok(/แอปจะเรียกว่า "คุณนัท"/.test(d.getElementById('profileNamePreview').textContent), 'preview shows how the app will call you');
  d.getElementById('profileNameSaveBtn').click(); await sleep(40);
  ok(st(w).profile.name === 'นัท', 'name saved (in app data / backup)');
  ok(d.getElementById('headerGreeting').textContent === 'นัท', '2.0: header shows the name only (no "คุณ", no greeting word): ' + d.getElementById('headerGreeting').textContent);
  // set PIN: recovery fields are required the first time
  const setPin = async pin => {
    d.getElementById('pinNewInput').value = pin; d.getElementById('pinConfirmInput').value = pin;
    fire(w, d.getElementById('pinForm'), 'submit'); await pinIdle(d);
  };
  const typeIn = async s => { s.split('').forEach(k => d.querySelector(`[data-pin-key="${k}"]`).click()); await lockIdle(d); };
  ok(!d.getElementById('pinRecoveryGroup') && !d.getElementById('pinRecoveryIdInput') && !d.getElementById('profileRecoveryForm'), 'no ID-card / birthday fields (recovery removed)');
  await setPin('258013');
  const rec = JSON.parse(w.localStorage.getItem('jamnian_pin_v1') || 'null');
  const stateNow = await readState(w, '258013');
  ok(rec && rec.v === 2 && !rec.hash && rec.wrap && stateNow && !('pinRecovery' in stateNow && stateNow.pinRecovery), 'PIN saved as v2 record (no hash), no recovery data in the app data');
  ok(!w.localStorage.getItem('jamnian_pin_recovery_v1') && st(w) === null && stateNow.profile.name === 'นัท', 'no recovery key; data encrypted (name still inside)');
  ok(/ล็อกด้วย PIN • เข้ารหัสแล้ว$/.test(d.getElementById('settingsSummary-profile').textContent), 'profile summary: ' + d.getElementById('settingsSummary-profile').textContent);
  const store = allStorage(w);

  // ---------- 6. lock screen: welcome, forgot PIN = wipe only ----------
  // next day: section 5 can already get today's greeting (start-up timer fires after the name is saved), and it shows once a day
  b = await open(null, '2026-06-13', { storage: store, hour: 19 });
  ({ w, d } = b);
  // 1.52: the name lives inside the encrypted data, so the lock screen cannot show it before the PIN is typed
  ok(d.documentElement.classList.contains('pin-locked') && !/นัท/.test(d.getElementById('pinLockScreen').textContent), 'lock screen does not show the name (it is inside the encrypted data)');
  d.getElementById('pinForgetBtn').click(); await sleep(20);
  ok(!d.getElementById('pinResetBox') && !d.getElementById('pinResetBtn') && d.getElementById('pinForgetWipeBtn') && d.getElementById('pinForgetPanel').style.display !== 'none', 'forgot PIN offers only the wipe (no ID-card reset)');
  d.getElementById('pinForgetCancelBtn').click(); await sleep(20);
  await typeIn('258013');
  ok(!d.documentElement.classList.contains('pin-locked') && (await until(() => st(w) === null)) , 'right PIN: app open, data still encrypted');
  await sleep(500);
  ok(/สวัสดีตอนเย็น คุณนัท/.test(d.getElementById('toastMessage').textContent), 'greeting shown: ' + d.getElementById('toastMessage').textContent);
  const store2 = store;
  // 5 wrong tries -> wait
  d.getElementById('pinLockNowBtn').click(); await sleep(10);
  for (let i = 0; i < 5; i++) await typeIn('739104');
  await typeIn('258013');
  ok(d.documentElement.classList.contains('pin-locked') && /รอ/.test(d.getElementById('pinLockError').textContent), '5 wrong tries: must wait');

  // ---------- 7. auto-lock after 3 minutes without use ----------
  b = await open(null, '2026-06-12', { storage: store2 });
  ({ w, d } = b);
  await typeIn('258013');
  const auto = d.getElementById('pinAutoLockSelect');
  ok([...auto.options].map(o => o.value).join() === '0,3,5', 'choices: right away / 3 min / 5 min');
  auto.value = '3'; fire(w, auto, 'change');
  w.__shift = 2 * 60000; await sleep(5600);
  ok(!d.documentElement.classList.contains('pin-locked'), 'not locked after 2 minutes');
  d.body.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  w.__shift = 4 * 60000; await sleep(5600);
  ok(!d.documentElement.classList.contains('pin-locked'), 'using the app resets the timer');
  w.__shift = 5.2 * 60000; await sleep(5600);
  ok(d.documentElement.classList.contains('pin-locked'), 'locked after 3 minutes without use (app left open)');
  await typeIn('258013');
  ok(!d.documentElement.classList.contains('pin-locked') && JSON.parse(w.localStorage.getItem('jamnian_pin_v1')).autoLock === 3, 'unlocked again; auto-lock still on (not switched off)');
  const setVis = v => { Object.defineProperty(d, 'visibilityState', { value: v, configurable: true }); fire(w, d, 'visibilitychange'); };
  setVis('hidden'); w.__shift += 4 * 60000; setVis('visible'); await sleep(20);
  ok(d.documentElement.classList.contains('pin-locked'), 'away from the app for 4 minutes: locked on return');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // old "1 minute" choice becomes 3 minutes
  const oldRec = JSON.parse(store2.jamnian_pin_v1); oldRec.autoLock = 1;
  b = await open(null, '2026-06-12', { storage: Object.assign({}, store2, { jamnian_pin_v1: JSON.stringify(oldRec) }) });
  ({ w, d } = b);
  await typeIn('258013');
  ok(b.d.getElementById('pinAutoLockSelect').value === '3', 'old 1-minute setting shown as 3 minutes');

  // ---------- 8. welcome screen asks the name; no double "คุณ"; daily greeting ----------
  b = boot(FILE, { beforeParse: clock('2026-06-12', 9) });
  await sleep(500);
  ({ w, d } = b);
  ok(!!d.getElementById('wizardNameInput') && d.getElementById('wizardNameInput').value === '', 'welcome screen has an empty name field');
  d.getElementById('wizardNameInput').value = 'คุณแอน';
  d.getElementById('wizardNextBtn').click(); await sleep(60);
  ok(st(w).profile.name === 'คุณแอน' && d.getElementById('headerGreeting').textContent === 'แอน', 'name from the welcome screen; the header drops a typed "คุณ": ' + d.getElementById('headerGreeting').textContent);
  b.w.closeSetupWizard();
  b = await open(Object.assign(st(w), { lastGreetDate: '' }), '2026-06-12', { hour: 14 });
  await sleep(1400);
  ok(/สวัสดีตอนบ่าย คุณแอน/.test(b.d.getElementById('toastMessage').textContent), 'once-a-day greeting toast: ' + b.d.getElementById('toastMessage').textContent);
  b = await open(st(b.w), '2026-06-12', { hour: 15 });
  await sleep(1400);
  ok(!/คุณแอน/.test(b.d.getElementById('toastMessage').textContent), 'no second greeting the same day');
  b.w.openPaycheckPromptModal && null;
  b = await open(base({ profile: { name: 'บี' }, lastSalaryProcessedCycle: '', notifyPrefs: {} }), '2026-05-25');
  b.w.openNotificationCenterModal(); await sleep(30);
  ok(/คุณบี ถึงรอบเงินเดือนออกใหม่แล้ว/.test(b.d.getElementById('notificationListContainer').textContent), 'payday notice uses the name');
  b = await open(base(), '2026-06-12');
  ok(b.d.getElementById('headerGreeting').textContent === 'บันทึกรายรับ-รายจ่ายอัจฉริยะ', 'no name: original subtitle');
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
