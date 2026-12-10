// JamNian dev tool (not needed on the phone). Round 34: bigger PIN keys, English leftovers, clear stats range, no language note, PIN lock in the backup. Usage: node round34.js
const fs = require('fs');
const { boot, sleep, allStorage, until, pinIdle, lockIdle } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const salary = { id: 's1', date: '2026-11-27', note: 'salary', amount: 30000, type: 'income', tagId: 'salary', tagName: 'เงินเดือนและรายรับ', tagColor: '#10B981', accountId: 'main', accountName: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' };
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, dateEra: 'en', lang: 'en', accounts: [{ id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2026-11-27', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 12000, startDay: 29, mode: 'cycleDay', weekendRollback: true }, transactions: [salary], favorites: [], goals: [], installments: [], recurring: [] }, o);
// captures the backup file instead of sharing it
function catcher(box) {
  return w => {
    freeze('2026-12-05')(w);
    w.File = function (parts, name) { box.json = parts.join(''); this.name = name; };
    Object.defineProperty(w.navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(w.navigator, 'share', { value: () => Promise.resolve(), configurable: true });
  };
}
async function open(storage, beforeParse) {
  const b = boot(FILE, { english: true, beforeParse: beforeParse || freeze('2026-12-05'), storage });
  await sleep(600);
  return b;
}
const seeded = state => ({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) });
async function restore(b, json) {
  const fi = b.d.getElementById('jsonFileInput');
  Object.defineProperty(fi, 'files', { value: [new b.w.Blob([json], { type: 'application/json' })], configurable: true });
  fire(b.w, fi, 'change'); await sleep(300);
}
async function setPin(b, pin) {
  const d = b.d;
  d.getElementById('pinNewInput').value = pin; d.getElementById('pinConfirmInput').value = pin;
  fire(b.w, d.getElementById('pinForm'), 'submit'); await pinIdle(d);
}
// a file made with a PIN is encrypted: the app asks for the file's PIN first
async function restoreEnc(b, json, pin) {
  await restore(b, json);
  const m = b.d.getElementById('backupPinModal');
  if (m && m.style.display === 'flex') {
    b.d.getElementById('backupPinInput').value = pin;
    fire(b.w, b.d.getElementById('backupPinForm'), 'submit');
    await until(() => m.style.display === 'none', 8000);
    await sleep(600);
  }
}

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  // ---------- 1. PIN keys ----------
  let b = await open(seeded(base({})));
  let { w, d } = b;
  ok(/#pinLockScreen #pinKeypad \.pin-key \{ max-width: 5\.5rem; font-size: 2rem; \}/.test(html) && /#pinKeypadPanel \{ max-width: 26rem; \}/.test(html), 'bigger keys (88px) and a wider panel');
  ok(!d.getElementById('pinKeypadPanel').classList.contains('max-w-xs') && d.getElementById('pinKeypad').querySelectorAll('.pin-key').length === 12, 'panel no longer capped at 320px; 12 keys');

  // ---------- 2. English leftovers ----------
  const home = T(d.getElementById('screen-chat'));
  ok(/No quick-add buttons yet\. Add them in "Settings"/.test(home), 'empty quick-add buttons in English');
  // 1.73: dates only on the card; the move is explained behind ⓘ
  ok(T(d.getElementById('budgetPeriodLabel')) === '📅 27-Nov-26 – 28-Dec-26' && T(d.getElementById('budgetShiftInfo')) === 'Moved from Sun 29 to Fri 27', 'cycle line in English: ' + T(d.getElementById('budgetPeriodLabel')) + ' | ' + T(d.getElementById('budgetShiftInfo')));
  ok(/'Other income: type it on Home, e\.g\. "bonus \+5000"'/.test(html) && !/e\.g\. "โบนัส \+5000"'/.test(html), 'salary hint example in English');
  const plan = T(d.getElementById('screen-plan'));
  ok(/No installments yet\. Add one below/.test(plan) && /No goals yet\. Add one below, e\.g\. "Trip to Japan" 30,000 THB/.test(plan), 'empty installments and goals in English');
  ok(/e\.g\. "Japan 500"/.test(plan) && !/ญี่ปุ่น/.test(plan), 'goal tip example in English');
  const set = T(d.getElementById('screen-settings'));
  ok(/No holidays of your own yet/.test(set) && /Type: 50 USD • \$50/.test(set) && !/ดอลลาร์สหรัฐ/.test(set), 'holidays empty text and currency typing help in English');
  ok(/💵 Main account \(cash\)/.test(T(d.getElementById('transactionAccountSelect'))), 'default wallet name shown in English: ' + T(d.getElementById('transactionAccountSelect')));
  ok(/food, lunch, dinner/.test(T(d.getElementById('tagListContainer'))) && !/\(ข้าว/.test(T(d.getElementById('tagListContainer'))), 'category keyword hints in English');
  const hol = T(d.getElementById('holidayPlanList'));
  ok(/Constitution Day/.test(hol) && /New Year's Eve/.test(hol) && !/วันรัฐธรรมนูญ/.test(hol), 'holiday names in English: ' + hol.slice(0, 120));
  ok(st(w).accounts[0].name === '💵 บัญชีหลัก (เงินสด)', 'stored wallet name unchanged');
  w.openPaycheckPromptModal(); await sleep(40);
  ok(/Pay date: day 29 is a holiday, so this cycle starts on 27-Nov-26/.test(T(d.getElementById('paycheckPromptShiftNotice'))), 'salary dialog note in English: ' + T(d.getElementById('paycheckPromptShiftNotice')));
  w.closePaycheckPromptModal && w.closePaycheckPromptModal();
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // Thai still Thai
  b = await open(seeded(base({ lang: 'th', dateEra: 'be' })));
  ok(/ยังไม่มีปุ่มลัด/.test(T(b.d.getElementById('screen-chat'))) && T(b.d.getElementById('budgetShiftInfo')) === 'เลื่อนจากวันอาทิตย์ที่ 29 เป็นวันศุกร์ที่ 27', 'Thai texts unchanged in Thai: ' + T(b.d.getElementById('budgetShiftInfo')));

  // ---------- 3. stats range is clearly marked ----------
  ({ w, d } = await open(seeded(base({}))));
  d.querySelector('[data-stats-range="month"]').click(); await sleep(60);
  const on = [...d.querySelectorAll('[data-stats-range]')].filter(x => x.classList.contains('active')).map(x => x.getAttribute('data-stats-range'));
  ok(on.join() === 'month' && d.querySelector('[data-stats-range="month"]').getAttribute('aria-pressed') === 'true', 'only the chosen range is marked');
  ok(/html\.theme-dark \.period-segment-btn\.active, html\.theme-dark \.seg-btn\.active \{ background-color: #D4AF37; color: #121212;/.test(html), 'dark theme: chosen tab is gold with dark text');

  // ---------- 4. no language note ----------
  ok(!d.getElementById('langNote') && !/Type entries in English or Thai/.test(html), 'note under the language buttons removed');

  // ---------- 5. PIN lock in the backup ----------
  const box = {};
  b = await open(seeded(base({})), catcher(box));
  await setPin(b, '258013');
  const rec = JSON.parse(b.w.localStorage.getItem('jamnian_pin_v1'));
  ok(rec && rec.v === 2 && !rec.hash && rec.wrap, 'PIN set (v2 record: salt + wrapped key, no hash)');
  ok(await b.w.triggerExportVaultJson(false) === true && box.json, 'backup made');
  const file = JSON.parse(box.json);
  ok(file.jamnianBackup === 'encrypted-1' && file.pinLock && file.pinLock.v === 2 && file.pinLock.salt === rec.salt && !file.pinLock.hash && file.vault && !/258013/.test(box.json), 'backup file is encrypted and holds the PIN record (salt + wrapped key, never the PIN)');
  ok(!file.pinRecovery && !/pinRecovery/.test(box.json) && !/Food|salary|Salary/.test(box.json), 'no forgotten-PIN info in the backup; entries not readable');

  // new phone / app updated: nothing stored, restore the file (asks for the file's PIN)
  b = await open({});
  ok(!b.w.localStorage.getItem('jamnian_pin_v1'), 'new phone: no PIN');
  await restoreEnc(b, box.json, '258013');
  const got = JSON.parse(b.w.localStorage.getItem('jamnian_pin_v1') || 'null');
  ok(got && got.v === 2 && got.salt === rec.salt && got.len === 6, 'restore brings the PIN lock back');
  ok(/PIN lock restored from the file/.test(T(b.d.getElementById('toastMessage'))), 'toast says so: ' + T(b.d.getElementById('toastMessage')));
  ok(st(b.w) === null && !!b.w.localStorage.getItem('jamnian_vault_v6'), 'restored data is saved encrypted, no PIN record inside the app data');
  const store = allStorage(b.w);
  b = await open(store);
  ok(b.d.documentElement.classList.contains('pin-locked'), 'next open asks for the PIN');
  ['2', '5', '8', '0', '1', '3'].forEach(k => b.d.querySelector(`[data-pin-key="${k}"]`).click()); await lockIdle(b.d);
  ok(!b.d.documentElement.classList.contains('pin-locked'), 'the old PIN opens it');

  // phone already has its own PIN: kept
  b = await open(seeded(base({})));
  await setPin(b, '369024');
  const own = JSON.parse(b.w.localStorage.getItem('jamnian_pin_v1')).salt;
  await restoreEnc(b, box.json, '258013');
  ok(JSON.parse(b.w.localStorage.getItem('jamnian_pin_v1')).salt === own, 'a PIN set on this phone is not replaced by the file');

  // forgot the PIN -> clear -> restore: the forgotten PIN must not come back
  b = await open(store);
  b.d.getElementById('pinForgetBtn').click(); await sleep(30);
  const conf = b.d.getElementById('pinForgetConfirmInput');
  if (conf) { conf.value = 'clear'; b.d.getElementById('pinForgetWipeBtn').click(); await sleep(150); }
  ok(!b.w.localStorage.getItem('jamnian_pin_v1') && !b.w.localStorage.getItem('jamnian_vault_v6'), 'forgot PIN: data and PIN cleared');
  await restoreEnc(b, box.json, '258013');
  ok(!b.w.localStorage.getItem('jamnian_pin_v1') && st(b.w) && st(b.w).transactions.length === 1, 'restore after "forgot PIN": data back (plain), forgotten PIN not');
  ok(!b.w.localStorage.getItem('jamnian_skip_backup_pin_v1'), 'one-time flag cleared');

  // old backup (no PIN inside): nothing breaks
  b = await open({});
  const old = base({}); // an old plain backup (no PIN inside)
  await restore(b, JSON.stringify(old));
  ok(!b.w.localStorage.getItem('jamnian_pin_v1') && st(b.w).transactions.length === 1 && b.errors.length === 0, 'old backup: restores, no PIN, no errors');

  console.log(`round34: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
