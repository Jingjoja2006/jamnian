// JamNian app tests (jsdom): backup, restore, storage and security limits
// Covers: restore (merge, replace, undo), PIN lock inside a backup, old-data clean-up, size limits and other security fixes, the simpler backup texts
// Merged from the old files: round39.js, round34.js, retention.js, v157.js, round23.js.
// Each part below is one old test body, unchanged, in its own function (own variables, own counters).
// Usage: node tools/tests/backup.test.js [k/n | part name]   (k/n = share k of n, parts dealt out by weight; see suite.js)
// Output: each part prints its own "N passed, M failed" line; the last line is "suite backup: P parts, N passed, M failed".

// ==================== part: round39 (was round39.js) ====================
async function part_round39() {
// JamNian dev tool (not needed on the phone). Round 39: restore can merge (nothing lost), backup card on home, install help, Google Drive card.
// Usage: node round39.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const tx = (id, date, note, amount) => ({ id, date, note, amount, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(state, extra) {
  const b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra || {}) });
  await sleep(600);
  return b;
}
async function pick(b, obj) {
  const fi = b.d.getElementById('jsonFileInput');
  Object.defineProperty(fi, 'files', { value: [new b.w.Blob([JSON.stringify(obj)], { type: 'application/json' })], configurable: true });
  fire(b.w, fi, 'change'); await sleep(250);
}
const modalOpen = d => d.getElementById('restoreChoiceModal').style.display === 'flex';

await (async () => {
  const backupFile = base({ transactions: [tx('a', '2026-12-01', 'ข้าว', 50), tx('b', '2026-12-02', 'กาแฟ', 65)], goals: [{ id: 'g1', name: 'Japan', target: 30000, keywords: [], start: '' }], everExported: true });

  // ---------- 1. new phone (no entries): restores straight away ----------
  let b = await open(base({}));
  let { w, d } = b;
  await pick(b, backupFile);
  ok(!modalOpen(d) && st(w).transactions.length === 2, 'empty phone: restores without asking');

  // ---------- 2. phone with entries: asks; merge keeps everything, no duplicates ----------
  b = await open(base({ transactions: [tx('a', '2026-12-01', 'ข้าว', 50), tx('c', '2026-12-10', 'ใหม่', 99)], unsavedChangesCount: 3 }));
  ({ w, d } = b);
  await pick(b, backupFile);
  ok(modalOpen(d) && /ในไฟล์มี 2 รายการ/.test(T(d.getElementById('restoreChoiceInfo'))) && /ในเครื่องนี้มี 2 รายการ/.test(T(d.getElementById('restoreChoiceInfo'))), 'phone has entries: asks merge or replace: ' + T(d.getElementById('restoreChoiceInfo')));
  d.getElementById('restoreMergeBtn').click(); await sleep(150);
  let s = st(w);
  ok(!modalOpen(d) && s.transactions.length === 3 && ['a', 'b', 'c'].every(id => s.transactions.some(t => t.id === id)), 'merge: 3 entries (1 shared, 1 from the file, 1 only on the phone)');
  ok(s.transactions[0].id === 'c' && s.transactions[2].id === 'a', 'merge: newest first');
  ok(s.goals.length === 1 && s.goals[0].id === 'g1', 'merge: goal from the file added');
  ok(s.unsavedChangesCount === 3, 'merge: entries made on this phone still count as not backed up');
  ok(/รวมข้อมูลแล้ว เพิ่ม 1 รายการ/.test(T(d.getElementById('toastMessage'))), 'message: ' + T(d.getElementById('toastMessage')));
  await pick(b, backupFile);
  d.getElementById('restoreMergeBtn').click(); await sleep(150);
  ok(st(w).transactions.length === 3, 'merging the same file again adds nothing');

  // replace still possible; cancel changes nothing
  await pick(b, backupFile);
  d.getElementById('restoreCancelBtn').click(); await sleep(80);
  ok(!modalOpen(d) && st(w).transactions.length === 3, 'cancel: nothing changes');
  await pick(b, backupFile);
  d.getElementById('restoreReplaceBtn').click(); await sleep(150);
  ok(st(w).transactions.length === 2 && !st(w).transactions.some(t => t.id === 'c'), 'replace: data = the file');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 3. 1.74: no backup card on Home (the reminders are in จำเนียรบอก, tested in v174.js) ----------
  b = await open(base({ transactions: [tx('a', '2026-12-01', 'ข้าว', 50)], unsavedChangesCount: 4, everExported: true, lastVaultExportDate: '2026-12-10' }));
  ({ w, d } = b);
  ok(!d.getElementById('homeBackupCard') && !/สำรองล่าสุด 5 วันก่อน/.test(T(d.getElementById('screen-chat'))), 'no backup card on Home');

  // ---------- 4. Google Drive card and install help ----------
  ({ w, d } = b);
  // Google Drive backup was removed in round 41
  ok(!d.getElementById('driveCard') && !d.getElementById('wizardDriveRestoreBtn') && !/Google Drive/.test(fs.readFileSync(FILE, 'utf8').replace(/iCloud Drive/g, '')), 'no Google Drive backup left');
  ok(d.getElementById('installHelpCard').style.display === 'none', 'install help hidden on a computer');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // ---------- 5. first backup tip after the 5th entry (a message, not a blocking window) ----------
  b = await open(base({ transactions: ['1', '2', '3', '4'].map(i => tx('t' + i, '2026-12-1' + i, 'ข้าว', 10)), everExported: false }));
  ({ w, d } = b);
  d.getElementById('chatInput').value = 'กาแฟ 65';
  fire(w, d.getElementById('chatEntryForm'), 'submit'); await sleep(6500); // waits until the "saved" message has gone
  ok(st(w).transactions.length === 5 && st(w).firstBackupTipShown === true && /จดครบ 5 รายการแล้ว/.test(T(d.getElementById('toastMessage'))), '5th entry: tip shown once: ' + T(d.getElementById('toastMessage')));
  ok(d.getElementById('actionConfirmModal').style.display !== 'flex', 'tip does not block the screen');

  // ---------- 6. English ----------
  b = await open(base({ lang: 'en', transactions: [tx('a', '2026-12-01', 'ข้าว', 50)], unsavedChangesCount: 4, everExported: true, lastVaultExportDate: '2026-12-10' }), { jamnian_lang_v1: 'en' });
  ({ w, d } = b);
  ok(!d.getElementById('homeBackupCard'), 'English: no backup card on Home either');
  await pick(b, backupFile);
  ok(/How do you want to restore\?/.test(T(d.getElementById('restoreChoiceModal'))) && /Combine with the data on this phone/.test(T(d.getElementById('restoreMergeBtn'))), 'English restore choice');
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));

  console.log(`round39: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: round34 (was round34.js) ====================
async function part_round34() {
// JamNian dev tool (not needed on the phone). Round 34: bigger PIN keys, English leftovers, clear stats range, no language note, PIN lock in the backup. Usage: node round34.js
const fs = require('fs');
const { boot, sleep, allStorage, until, pinIdle, lockIdle } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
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

await (async () => {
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
}

// ==================== part: retention (was retention.js) ====================
async function part_retention() {
// JamNian dev tool (not needed on the phone). Manual old-data maintenance (keep 5 or 3 years). Usage: node retention.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const TODAY = '2026-12-15';
const tx = (id, date, o = {}) => Object.assign({ id, date, note: 'n' + id, amount: 100, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const sav = (id, date, goalId) => tx(id, date, { tagId: 'savings', tagName: '🐷 เงินออม', goalId });
const INST = [{ id: 'i1', title: 'ผ่อนทีวี', total: 12000, months: 12, dayOfMonth: 25, paidCount: 5, startDate: '2026-07-01', lastProcessedMonth: '2026-11' }];
const base = o => Object.assign({ schemaVersion: 7, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  goals: [{ id: 'g_open', name: 'บ้าน', target: 1000000, keywords: [], start: '2020-01-01' }, { id: 'g_done', name: 'มือถือ', target: 10, keywords: [], start: '2020-01-01' }],
  installments: INST }, o);
const FULL = [tx('a', '2021-11-30'), tx('b', '2021-12-01'), tx('c', '2023-11-30'), tx('d', '2023-12-01'), tx('e', '2026-12-10'), sav('g1', '2020-05-01', 'g_open'), sav('g2', '2020-06-01', 'g_done')];
async function open(state, extra = {}) {
  const b = boot(FILE, { beforeParse: freeze(TODAY), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra) });
  await sleep(450);
  return b;
}
const $ = (b, id) => b.d.getElementById(id);
const setYears = async (b, y) => { const s = $(b, 'retentionSelect'); s.value = String(y); fire(b.w, s, 'change'); await sleep(20); };
const ids = b => st(b.w).transactions.map(t => t.id).sort().join(',');

await (async () => {
  // ---------- placement and nothing old ----------
  let b = await open(base({ transactions: [tx('d', '2023-12-01'), tx('e', '2026-12-10')] }));
  const box = $(b, 'retentionBox');
  ok(box && box.closest('[data-section="backup"]'), 'box is in the backup section');
  ok(box && box.compareDocumentPosition($(b, 'openWizardBtn')) & 4, 'box sits above the wizard/reset buttons');
  ok($(b, 'retentionSelect').value === '5' && $(b, 'retentionSelect').options[0].value === '5', 'default 5 years, listed first');
  const usage = $(b, 'dataUsageText').textContent;
  ok(/\d+ KB/.test(usage) && /2 รายการ/.test(usage) && /01-Dec-23/.test(usage), 'usage text: size, count, first date: ' + usage);
  ok($(b, 'retentionDeleteBtn').disabled && /ยังไม่มีรายการที่เก่ากว่า 5 ปี/.test($(b, 'retentionPreview').textContent) && /01-Dec-21/.test($(b, 'retentionPreview').textContent), 'nothing old: button disabled, preview says so with cutoff');
  await setYears(b, 3);
  ok($(b, 'retentionDeleteBtn').disabled && /3 ปี/.test($(b, 'retentionPreview').textContent) && /01-Dec-23/.test($(b, 'retentionPreview').textContent), '3 years: cutoff 01-Dec-23, still nothing');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- old data: preview ----------
  b = await open(base({ transactions: FULL }));
  ok(ids(b) === 'a,b,c,d,e,g1,g2', 'nothing deleted automatically on open');
  let pv = $(b, 'retentionPreview').textContent;
  ok(!$(b, 'retentionDeleteBtn').disabled && /: 2 รายการ/.test(pv) && /01-Jun-20 ถึง 30-Nov-21/.test(pv), '5 years: 2 items, range: ' + pv);
  ok(/เก็บรายการออมของเป้าหมายที่ยังไม่ครบไว้ 1 รายการ/.test(pv), '5 years: open-goal savings kept and mentioned');
  ok(/\(2 รายการ\)/.test($(b, 'retentionDeleteBtn').textContent), 'button shows the count');
  await setYears(b, 3);
  pv = $(b, 'retentionPreview').textContent;
  ok(/: 4 รายการ/.test(pv) && /01-Jun-20 ถึง 30-Nov-23/.test(pv), '3 years: 4 items, range: ' + pv);

  // cancel keeps data
  $(b, 'retentionDeleteBtn').click(); await sleep(30);
  ok($(b, 'actionConfirmModal').style.display === 'flex', 'confirm dialog opens');
  const msg = $(b, 'actionConfirmMessage').textContent;
  ok(/เก่ากว่า 3 ปี/.test($(b, 'actionConfirmTitle').textContent) && /4 รายการ/.test(msg), 'confirm shows years and count');
  ok(/⚠️ ยังไม่ได้สำรองข้อมูลล่าสุด/.test(msg), 'confirm warns: no recent backup');
  ok(/กู้คืนไม่ได้/.test(msg) && !/ย้อนกลับ/.test(msg), 'confirm says deleting cannot be undone (no undo button any more)');
  $(b, 'actionConfirmCancelBtn').click(); await sleep(30);
  ok(ids(b) === 'a,b,c,d,e,g1,g2' && $(b, 'actionConfirmModal').style.display === 'none', 'cancel keeps everything');
  ok(!b.w.localStorage.getItem('jamnian_safety_snapshot_v1'), 'cancel: no snapshot taken');

  // confirm deletes
  $(b, 'retentionDeleteBtn').click(); await sleep(30);
  $(b, 'actionConfirmOkBtn').click(); await sleep(60);
  ok(ids(b) === 'd,e,g1', 'confirm: old items removed, open-goal savings kept: ' + ids(b));
  ok(st(b.w).installments.length === 1 && st(b.w).installments[0].paidCount === 5 && st(b.w).installments[0].startDate === '2026-07-01', 'installment counting untouched');
  ok(!b.w.localStorage.getItem('jamnian_safety_snapshot_v1'), 'no safety snapshot any more (1.65)');
  ok(!$(b, 'restoreSnapshotBtn'), 'no undo button (1.65)');
  ok(/ลบข้อมูลเก่ากว่า 3 ปีแล้ว 4 รายการ/.test($(b, 'toastMessage').textContent), 'toast confirms');
  ok($(b, 'retentionDeleteBtn').disabled && / 3 รายการ/.test($(b, 'dataUsageText').textContent), 'UI refreshed after delete');
  ok((st(b.w).unsavedChangesCount || 0) > 0, 'counts as a change to back up');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));


  // reload after delete: nothing more removed
  const after = base({ transactions: [tx('d', '2023-12-01'), tx('e', '2026-12-10'), sav('g1', '2020-05-01', 'g_open')] });
  b = await open(after);
  ok(ids(b) === 'd,e,g1', 'reload: no automatic deletion');
  ok(st(b.w).installments.length === 1 && st(b.w).installments[0].paidCount === 5, 'installment still there with its count');
  // next month: the installment keeps counting from งวด 6 even though old entries are gone
  const nb = boot(FILE, { beforeParse: freeze('2026-12-26'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(st(b.w)) } });
  await sleep(450);
  const inst = st(nb.w).installments[0];
  ok(inst.paidCount === 6 && st(nb.w).transactions.some(t => /งวด 6\/12/.test(t.note)), 'installment posts งวด 6/12 after old data was deleted');
  ok(nb.errors.length === 0, 'no errors (installment): ' + JSON.stringify(nb.errors));

  // recent backup -> confirm says so
  b = await open(base({ transactions: FULL, everExported: true, lastVaultExportDate: '2026-12-01', unsavedChangesCount: 0 }));
  $(b, 'retentionDeleteBtn').click(); await sleep(30);
  ok(/✅ สำรองล่าสุด 01-Dec-26/.test($(b, 'actionConfirmMessage').textContent), 'recent backup: confirm says it is covered');
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v157 (was v157.js) ====================
async function part_v157() {
// JamNian dev tool (not needed on the phone). Version 1.57 security fixes:
// a plain (old) backup cannot set a PIN; the holiday feed address is not taken from a file; files over 20 MB and
// oversized fields are refused or cut; an encrypted backup asking for absurd PIN rounds is refused; wrong PIN tries
// survive closing the app and the wait grows; a holiday feed over 1 MB is refused; security updates install by
// themselves (service worker reports the minimum safe version); backups warn to keep the file private.
// Usage: node v157.js
const fs = require('fs');
const path = require('path');
const { boot, sleep, allStorage } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return Real.now(); } }; }; }
async function until(fn, ms) { for (let i = 0; i < (ms || 4000) / 50; i++) { if (fn()) return true; await sleep(50); } return !!fn(); }
const tx = (id, note) => ({ id, date: '2026-12-10', note, amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [tx('a1', 'ข้าว')] }, o);
const open = async (storage, extra) => { const b = boot(FILE, Object.assign({ beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true' }, storage) }, extra || {})); await sleep(600); return b; };
async function pickFile(w, d, text, size) {
  const input = d.getElementById('jsonFileInput');
  const f = new w.File([text], 'JamNian_Vault.json', { type: 'application/json' });
  if (size) Object.defineProperty(f, 'size', { value: size });
  Object.defineProperty(input, 'files', { value: [f], configurable: true });
  fire(w, input, 'change');
  await sleep(300);
}
const confirmRestore = async d => { const m = d.getElementById('restoreChoiceModal'); if (m && m.style.display === 'flex') { d.getElementById('restoreMergeBtn').click(); await sleep(200); } };
const locked = d => d.documentElement.classList.contains('pin-locked');
async function typePin(d, pin) { for (const c of pin) { d.querySelector(`#pinLockScreen [data-pin-key="${c}"]`).click(); await sleep(5); } }

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 57), 'APP_VERSION >= 1.57: ' + v);
  ok(/var SECURITY_MIN_VERSION = '1\.\d+'/.test(html), 'SECURITY_MIN_VERSION set');

  // ---------- 1. a plain backup with an old PIN hash cannot lock this phone; its holiday address is ignored ----------
  let b = await open({ jamnian_v5_clean: JSON.stringify(base({ botHolidaysUrl: 'https://mine.example/h.json' })) });
  let { w, d } = b;
  const evil = base({ transactions: [tx('e1', 'จากไฟล์')], pinLock: { salt: 'x', hash: 'deadbeef', len: 6, autoLock: 0 }, botHolidaysUrl: 'https://evil.example/track' });
  await pickFile(w, d, JSON.stringify(evil));
  await confirmRestore(d);
  ok(st(w).transactions.some(t => t.note === 'จากไฟล์'), 'plain backup restored');
  ok(!w.localStorage.getItem('jamnian_pin_v1'), 'no PIN taken from the plain file');
  ok(!locked(d), 'phone not locked');
  // 1.59: the custom holiday address no longer exists: neither the phone's old one nor the file's is used
  ok(!st(w).botHolidaysUrl, 'no holiday address from the file or the old data (feature removed in 1.59): ' + st(w).botHolidaysUrl);
  // export: a plain backup has no pinLock
  let blob = null;
  w.URL.createObjectURL = x => { blob = x; return 'blob:test'; }; w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = function () {};
  await w.triggerExportVaultJson(); await sleep(50);
  const plainText = blob ? await blob.text() : '';
  ok(plainText && !/"pinLock"/.test(plainText), 'plain backup file carries no PIN');
  ok(/อย่าส่งให้คนอื่น/.test(T(d.getElementById('backupShareWarning'))), 'Settings warns to keep backup files private');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 2. size limits ----------
  b = await open({ jamnian_v5_clean: JSON.stringify(base({})) }); ({ w, d } = b);
  await pickFile(w, d, JSON.stringify(base({ transactions: [tx('big', 'x')] })), 25 * 1024 * 1024);
  ok(!st(w).transactions.some(t => t.id === 'big') && /ใหญ่เกินไป/.test(T(d.getElementById('toastMessage'))), 'file over 20 MB refused: ' + T(d.getElementById('toastMessage')));
  const longNote = 'ก'.repeat(800);
  await pickFile(w, d, JSON.stringify(base({ transactions: [tx('long', longNote)], quarantine: [{ junk: 'x'.repeat(5000) }, { ok: 1 }] })));
  await confirmRestore(d);
  const lt = st(w).transactions.find(t => t.id === 'long');
  ok(lt && lt.note.length === 500, 'very long note cut to 500 characters: ' + (lt && lt.note.length));
  ok(!(st(w).quarantine || []).some(q => q && q.junk), 'oversized junk item not kept');

  // ---------- 3. encrypted backup asking for absurd PIN rounds is refused (no freeze) ----------
  const absurd = { jamnianBackup: 'encrypted-1', pinLock: { v: 2, kdf: 'PBKDF2-SHA256', iter: 5000000000, salt: 'AAAA', wrap: { iv: 'AAAA', ct: 'AAAA' }, len: 6 }, vault: { enc: 'jn1', iv: 'AAAA', ct: 'AAAA' } };
  await pickFile(w, d, JSON.stringify(absurd));
  ok(d.getElementById('backupPinModal').style.display !== 'flex', 'absurd rounds: PIN box not even shown');
  ok(/ไม่ถูกต้อง/.test(T(d.getElementById('toastMessage'))), 'told the file is not valid: ' + T(d.getElementById('toastMessage')));

  // ---------- 4. holiday feed over 1 MB refused ----------
  b = await open({ jamnian_v5_clean: JSON.stringify(base({ botHolidaysLastAttempt: 0, botHolidaysAuto: true })) }, {
    beforeParse: ww => { freeze('2026-12-15')(ww); ww.fetch = async () => ({ ok: true, status: 200, text: async () => '{"holidays":[' + '{"date":"2027-01-04","name":"x"},'.repeat(40000) + '{}]}' }); }
  });
  ({ w, d } = b);
  await sleep(2600);
  ok(/ใหญ่เกินไป/.test(st(w).botHolidaysStatus || '') && !Object.keys(st(w).botHolidays || {}).length, 'oversized holiday feed refused: ' + st(w).botHolidaysStatus);
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // ---------- 5. wrong PIN tries survive closing the app, and the wait grows ----------
  b = await open({ jamnian_v5_clean: JSON.stringify(base({})) }); ({ w, d } = b);
  d.getElementById('pinNewInput').value = '482913'; d.getElementById('pinConfirmInput').value = '482913';
  fire(w, d.getElementById('pinForm'), 'submit');
  await until(() => !!w.localStorage.getItem('jamnian_vault_v6'), 5000); await sleep(200);
  let stored = allStorage(w);
  b = await open(stored); ({ w, d } = b);
  for (let i = 0; i < 5; i++) { await typePin(d, '111222'); await until(() => /ไม่ถูกต้อง|รอ/.test(T(d.getElementById('pinLockError'))) && !/กำลังตรวจ/.test(T(d.getElementById('pinLockError'))), 3000); await sleep(30); }
  ok(/รอ 30 วินาที/.test(T(d.getElementById('pinLockError'))), '5 wrong: wait 30 s: ' + T(d.getElementById('pinLockError')));
  const tries = JSON.parse(w.localStorage.getItem('jamnian_pin_tries_v1') || 'null');
  ok(tries && tries.n === 5 && tries.until > Date.now(), 'tries saved: ' + JSON.stringify(tries));
  b = await open(allStorage(w)); ({ w, d } = b);
  await typePin(d, '1');
  ok(/รอ/.test(T(d.getElementById('pinLockError'))) && locked(d), 'reopening the app does not reset the wait: ' + T(d.getElementById('pinLockError')));
  // after 10 earlier wrong tries, the 15th waits 2 minutes
  stored = allStorage(w);
  stored.jamnian_pin_tries_v1 = JSON.stringify({ n: 10, until: 0 });
  b = await open(stored); ({ w, d } = b);
  for (let i = 0; i < 5; i++) { await typePin(d, '111222'); await until(() => !/กำลังตรวจ/.test(T(d.getElementById('pinLockError'))) && /ไม่ถูกต้อง|รอ/.test(T(d.getElementById('pinLockError'))), 3000); await sleep(30); }
  const t2 = JSON.parse(w.localStorage.getItem('jamnian_pin_tries_v1') || 'null');
  const waitMs = t2 ? t2.until - Date.now() : 0;
  ok(t2 && t2.n === 15 && waitMs > 100000 && waitMs <= 120000, '15 wrong in a row: about 2 minutes: ' + Math.round(waitMs / 1000) + ' s');
  ok(/2 นาที/.test(T(d.getElementById('pinLockError'))), 'wait shown in minutes: ' + T(d.getElementById('pinLockError')));
  // the right PIN clears the counter
  stored = allStorage(w);
  stored.jamnian_pin_tries_v1 = JSON.stringify({ n: 3, until: 0 });
  b = await open(stored); ({ w, d } = b);
  await typePin(d, '482913');
  await until(() => !locked(d), 5000);
  ok(!locked(d) && !w.localStorage.getItem('jamnian_pin_tries_v1'), 'right PIN clears the count');
  // encrypted backup: the message reminds to keep it private
  blob = null;
  w.URL.createObjectURL = x => { blob = x; return 'blob:test'; }; w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = function () {};
  await w.triggerExportVaultJson(); await sleep(80);
  ok(/ไฟล์ล็อกด้วย PIN/.test(T(d.getElementById('toastMessage'))), 'encrypted backup message: ' + T(d.getElementById('toastMessage')));
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));

  // ---------- 6. service worker: reports the minimum safe version; only app windows may ask ----------
  const gen = fs.readFileSync(path.join(__dirname, '..', 'build', 'build_pwa.js'), 'utf8');
  ok(/minSafe: MIN_SAFE/.test(gen) && /event\.source\.type !== 'window'/.test(gen), 'service worker template: minSafe + source check');
  const swFile = [path.join(__dirname, '..', '..', 'pwa', 'sw.js'), path.join(__dirname, '..', '..', 'sw.js')].find(p => fs.existsSync(p));
  if (swFile && /MIN_SAFE/.test(fs.readFileSync(swFile, 'utf8'))) ok(/const MIN_SAFE = '1\.\d+'/.test(fs.readFileSync(swFile, 'utf8')), 'built sw.js has MIN_SAFE');
  ok(/versionLess\(APP_VERSION, minSafe\)/.test(html), 'page updates by itself when below the minimum safe version');

  // ---------- 7. no personal paths in the published tools ----------
  const toolFiles = [];
  for (const d of [__dirname, path.join(__dirname, '..', 'build')]) for (const f of fs.readdirSync(d)) if (/\.js$/.test(f)) toolFiles.push(path.join(d, f));
  const withPath = toolFiles.filter(f => /C:\/Users\//i.test(fs.readFileSync(f, 'utf8')));
  ok(withPath.length === 0, 'no personal Windows user paths in tools: ' + withPath.map(f => path.basename(f)).join(', '));

  console.log((failN ? 'FAILED' : 'OK') + ' v157: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: round23 (was round23.js) ====================
async function part_round23() {
// JamNian dev tool (not needed on the phone). Thai dates (พ.ศ./ค.ศ.), shorter settings texts, simpler backup. Usage: node round23.js
const { boot, sleep, pinIdle } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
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

await (async () => {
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
}

require('./suite').runSuite('backup', [
  { name: 'round39', run: part_round39, weight: 16 },
  { name: 'round34', run: part_round34, weight: 16 },
  { name: 'retention', run: part_retention, weight: 6 },
  { name: 'v157', run: part_v157, weight: 17 },
  { name: 'round23', run: part_round23, weight: 7 }
]);
