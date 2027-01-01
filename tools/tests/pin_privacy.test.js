// JamNian app tests (jsdom): PIN, privacy and the encrypted vault
// Covers: hide-all-amounts mode, PIN lock and recovery, auto-lock, the encrypted data (AES-GCM) and late start-up reads, PIN key vibration, merged privacy section, keyword learning
// Merged from the old files: privacy.js, reveal.js, personal.js, pinlearn.js, round24.js, round36.js, v152.js, v153.js, v154.js.
// Each part below is one old test body, unchanged, in its own function (own variables, own counters).
// Usage: node tools/tests/pin_privacy.test.js [k/n | part name]   (k/n = share k of n, parts dealt out by weight; see suite.js)
// Output: each part prints its own "N passed, M failed" line; the last line is "suite pin_privacy: P parts, N passed, M failed".

// ==================== part: privacy (was privacy.js) ====================
async function part_privacy() {
// JamNian dev tool (not needed on the phone). Hide-all-amounts mode and PIN lock. Usage: node privacy.js
const { boot, sleep, readState, allStorage, until, pinIdle, lockIdle } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const TODAY = '2026-06-12';
const tx = o => Object.assign({ id: 'x' + Math.random().toString(36).slice(2, 8), date: TODAY, note: 'ข้าว', amount: 1234, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const base = o => Object.assign({ schemaVersion: 7, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: true },
  favorites: [{ id: 'f1', title: 'กาแฟ', amount: 65 }], transactions: [tx({}), tx({ type: 'income', tagId: 'salary', tagName: 'เงินเดือน', note: 'เงินเดือน', amount: 45678, date: '2026-06-01' })] }, o);
async function open(state, extraStorage) {
  const b = boot(FILE, { beforeParse: freeze(TODAY), storage: Object.assign({ jamnian_wizard_v5_done: 'true' }, state ? { jamnian_v5_clean: JSON.stringify(state) } : {}, extraStorage || {}) }); // state null: reopen with the given storage (encrypted data)
  await sleep(450);
  return b;
}
const visibleText = d => { const c = d.getElementById('main-scroll').cloneNode(true); c.querySelectorAll('input,select,textarea,option,script,style,#appVersionText,#aboutVersionText').forEach(e => e.remove()); /* "เวอร์ชัน 1.42" is not an amount */ return c.textContent.replace(/\s+/g, ' '); };
const setHidden = (w, d, hidden) => { Object.defineProperty(d, 'visibilityState', { value: hidden ? 'hidden' : 'visible', configurable: true }); fire(w, d, 'visibilitychange'); };

await (async () => {
  // ---------- 1. hide all amounts ----------
  let b = await open(base());
  let { w, d } = b;
  ok(/1,234/.test(visibleText(d)) || /45,678/.test(visibleText(d)), 'amounts visible by default');
  d.getElementById('privacyToggleBtn').click(); await sleep(60);
  ok(st(w).privacyMode === true, 'header 👁 turns on hide mode');
  for (const scr of ['screen-chat', 'screen-list', 'screen-plan', 'screen-reports', 'screen-settings']) {
    w.switchScreen(scr); await sleep(60);
    d.querySelectorAll('.screen details.settings-section').forEach(x => { x.open = true; });
    const t = visibleText(d);
    ok(!/[\d,]+\.\d{2}/.test(t) && !/45,678|1,234/.test(t), scr + ': no amounts on screen' + (t.match(/[\d,]+\.\d{2}/) ? ' -> ' + t.match(/.{30}[\d,]+\.\d{2}/) : ''));
  }
  ok(/฿•••••/.test(visibleText(d)), 'amounts shown as ฿•••••');
  ok(d.querySelector('.favorite-action-btn').textContent.includes('•••'), 'favorite chip amount hidden');
  ok(d.getElementById('privacyToggleBtn').getAttribute('aria-pressed') === 'true' && !d.getElementById('privacyModeToggle'), 'header button pressed; no switch in settings');
  // typing still shows the typed amount
  w.switchScreen('screen-chat');
  const ci = d.getElementById('chatInput'); ci.value = 'ชาไข่มุก 55'; fire(w, ci, 'input'); await sleep(30);
  ok(/55\.00/.test(d.getElementById('previewText').textContent), 'chat preview shows the typed amount: ' + d.getElementById('previewText').textContent);
  ci.value = ''; fire(w, ci, 'input');
  // remembered after reopening
  b = await open(st(w));
  ({ w, d } = b);
  ok(/฿•••••/.test(visibleText(d)), 'hide mode remembered after reopening');
  d.getElementById('privacyToggleBtn').click(); await sleep(60);
  ok(/45,678|1,234/.test(visibleText(d)), 'header 👁 shows amounts again (no PIN)');
  ok(/ไม่ได้ตั้ง PIN/.test(d.getElementById('settingsSummary-profile').textContent), 'privacy summary');

  // ---------- 2. set a PIN ----------
  const setPin = async (cur, a, c) => {
    d.getElementById('pinCurrentInput').value = cur || '';
    d.getElementById('pinNewInput').value = a; d.getElementById('pinConfirmInput').value = c;
    fire(w, d.getElementById('pinForm'), 'submit'); await pinIdle(d);
  };
  await setPin('', '12', '12');
  ok(!w.localStorage.getItem('jamnian_pin_v1'), 'PIN must be 4 digits');
  await setPin('', '111111', '111111');
  ok(!w.localStorage.getItem('jamnian_pin_v1'), 'too easy PIN rejected');
  await setPin('', '258013', '258014');
  ok(!w.localStorage.getItem('jamnian_pin_v1'), 'mismatch rejected');
  await setPin('', '2580', '2580');
  ok(!w.localStorage.getItem('jamnian_pin_v1'), 'a 4-digit PIN is no longer accepted');
  await setPin('', '123456', '123456');
  ok(!w.localStorage.getItem('jamnian_pin_v1'), '123456 is too easy');
  await setPin('', '258013', '258013');
  const rec = JSON.parse(w.localStorage.getItem('jamnian_pin_v1') || 'null');
  ok(rec && rec.v === 2 && !rec.hash && rec.salt && rec.wrap && !JSON.stringify(rec).includes('258013') && rec.len === 6, 'PIN record: salt + wrapped key, no hash, no plain PIN');
  ok(st(w) === null && !!w.localStorage.getItem('jamnian_vault_v6') && !/ข้าว/.test(JSON.stringify(allStorage(w))), 'data is encrypted: no plain copy left');
  ok(/เปิดใช้ PIN อยู่/.test(d.getElementById('pinStatusText').textContent), 'status says PIN on');

  // ---------- 3. lock on start ----------
  const stateNow = await readState(w, '258013');
  const pinStore = allStorage(w);
  b = await open(null, pinStore);
  ({ w, d } = b);
  ok(d.documentElement.classList.contains('pin-locked'), 'app opens locked');
  ok(w.getComputedStyle(d.getElementById('app-frame')).visibility === 'hidden', 'app content hidden behind the lock');
  const key = k => d.querySelector(`[data-pin-key="${k}"]`).click();
  const typeIn = async s => { s.split('').forEach(key); await lockIdle(d); };
  await typeIn('123499');
  ok(d.documentElement.classList.contains('pin-locked') && /ไม่ถูกต้อง/.test(d.getElementById('pinLockError').textContent), 'wrong PIN stays locked');
  '25801'.split('').forEach(key); key('del'); key('1'); key('3'); await lockIdle(d);
  ok(!d.documentElement.classList.contains('pin-locked'), 'right PIN unlocks (backspace works)');

  // ---------- 4. relock when leaving the app ----------
  setHidden(w, d, true); await sleep(10);
  ok(d.documentElement.classList.contains('pin-locked'), 'leaving the app locks it at once (default)');
  setHidden(w, d, false);
  await typeIn('258013');
  ok(!d.documentElement.classList.contains('pin-locked'), 'unlock again');
  const auto = d.getElementById('pinAutoLockSelect'); auto.value = '5'; fire(w, auto, 'change');
  setHidden(w, d, true); setHidden(w, d, false); await sleep(10);
  ok(!d.documentElement.classList.contains('pin-locked'), 'with 5 minutes: a short switch does not lock');

  // ---------- 5. 5 wrong tries -> wait ----------
  d.getElementById('pinLockNowBtn').click(); await sleep(10);
  for (let i = 0; i < 5; i++) await typeIn('999999');
  await typeIn('258013');
  ok(d.documentElement.classList.contains('pin-locked') && /รอ/.test(d.getElementById('pinLockError').textContent), '5 wrong tries: must wait even with the right PIN');

  // ---------- 6. restore from a backup keeps the PIN; data unaffected ----------
  b = await open(null, pinStore);
  ({ w, d } = b);
  await typeIn('258013');
  const fi = d.getElementById('jsonFileInput');
  Object.defineProperty(fi, 'files', { value: [new w.File([JSON.stringify(Object.assign({}, stateNow, { transactions: [tx({ amount: 7 })] }))], 'v.json')], configurable: true });
  fire(w, fi, 'change'); await sleep(200);
  if (d.getElementById('restoreChoiceModal').style.display === 'flex') { d.getElementById('restoreReplaceBtn').click(); await sleep(200); } // phone has data: choose "replace"
  await sleep(500);
  const restored = await readState(w, '258013');
  ok(restored && restored.transactions.length === 1 && !!w.localStorage.getItem('jamnian_pin_v1') && st(w) === null, 'restore keeps the PIN (data saved encrypted)');

  // ---------- 7. change and remove ----------
  const saltOf = () => JSON.parse(w.localStorage.getItem('jamnian_pin_v1')).salt;
  const salt0 = saltOf();
  await setPin('000000', '369024', '369024');
  ok(saltOf() === salt0, 'change needs the current PIN');
  await setPin('258013', '369024', '369024');
  ok(saltOf() !== salt0, 'PIN changed');
  d.getElementById('pinCurrentInput').value = '111111'; d.getElementById('pinRemoveBtn').click(); await sleep(900); // removing is async (the PIN is checked first); only the save button is disabled meanwhile
  ok(!!w.localStorage.getItem('jamnian_pin_v1'), 'remove needs the current PIN');
  d.getElementById('pinCurrentInput').value = '369024'; d.getElementById('pinRemoveBtn').click();
  await until(() => !w.localStorage.getItem('jamnian_pin_v1'), 8000); await sleep(300);
  ok(!w.localStorage.getItem('jamnian_pin_v1') && !w.localStorage.getItem('jamnian_vault_v6') && st(w) && st(w).transactions.length === 1, 'PIN removed (data saved plain again) ' + JSON.stringify({ pin: !!w.localStorage.getItem('jamnian_pin_v1'), vault: !!w.localStorage.getItem('jamnian_vault_v6'), plain: st(w) && st(w).transactions.length, cur: d.getElementById('pinCurrentInput').value }));
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 8. forgot PIN: wipe data and PIN, then restore from a file ----------
  b = await open(null, pinStore);
  ({ w, d } = b);
  d.getElementById('pinForgetBtn').click(); await sleep(10);
  ok(d.getElementById('pinForgetPanel').style.display !== 'none', 'forgot-PIN panel shows the warning');
  d.getElementById('pinForgetWipeBtn').click(); await sleep(20);
  ok(d.documentElement.classList.contains('pin-locked') && !!w.localStorage.getItem('jamnian_vault_v6') && !!w.localStorage.getItem('jamnian_pin_v1'), 'nothing wiped without typing "ล้าง"');
  d.getElementById('pinForgetConfirmInput').value = 'ล้าง';
  d.getElementById('pinForgetWipeBtn').click(); await sleep(150);
  ok(!w.localStorage.getItem('jamnian_vault_v6'), 'encrypted data wiped');
  ok(!d.documentElement.classList.contains('pin-locked') && !w.localStorage.getItem('jamnian_pin_v1'), 'PIN removed and app open');
  ok(st(w).transactions.length === 0, 'local data wiped');
  ok(d.getElementById('setupWizard').style.display === 'flex', 'welcome screen offers restore from file');
  ok(!w.localStorage.getItem('jamnian_safety_snapshot_v1') || JSON.parse(w.localStorage.getItem('jamnian_safety_snapshot_v1')) === null, 'no undo snapshot left to get around the PIN');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // ---------- 8b. a 4-digit PIN set before the change still works ----------
  {
    const crypto = require('crypto');
    const sha = x => crypto.createHash('sha256').update(x, 'latin1').digest('hex');
    const salt = 'legacysalt';
    let h = salt + ':' + '4826';
    for (let i = 0; i < 500; i++) h = sha(salt + h);
    b = await open(stateNow, { jamnian_pin_v1: JSON.stringify({ salt, hash: h, autoLock: 0 }) }); // seeded old-style record + plain data: unlocks once, then upgraded
    ({ w, d } = b);
    ok(b.d.querySelectorAll('#pinLockDots span:not([style*="none"])').length === 4 && /4 หลัก/.test(d.getElementById('pinLockHint').textContent), 'old 4-digit PIN: lock shows 4 dots');
    await typeIn('4826');
    ok(!d.documentElement.classList.contains('pin-locked'), 'old 4-digit PIN still opens the app');
    await until(() => { const r = JSON.parse(w.localStorage.getItem('jamnian_pin_v1') || 'null'); return r && r.v === 2; }, 8000);
    await sleep(300);
    const up = JSON.parse(w.localStorage.getItem('jamnian_pin_v1'));
    ok(up.v === 2 && !up.hash && up.len === 4 && !!w.localStorage.getItem('jamnian_vault_v6') && !w.localStorage.getItem('jamnian_v5_clean'), 'old PIN record upgraded: wrapped key, data encrypted, plain copy removed');
    ok(/แบบเก่า 4 หลัก/.test(d.getElementById('pinStatusText').textContent), 'settings asks to change to 6 digits');
    await setPin('4826', '582039', '582039');
    ok(JSON.parse(w.localStorage.getItem('jamnian_pin_v1')).len === 6, 'changed to a 6-digit PIN');
    ok(b.errors.length === 0, 'no errors (legacy): ' + JSON.stringify(b.errors));
  }

  // ---------- 9. factory reset also clears the PIN ----------
  b = await open(null, pinStore);
  ({ w, d } = b);
  await typeIn('258013');
  w.triggerFactoryResetModal();
  const ri = d.getElementById('resetConfirmInput'); ri.value = 'ล้าง'; fire(w, ri, 'input');
  d.getElementById('resetConfirmBtn').click(); await sleep(400);
  ok(!w.localStorage.getItem('jamnian_pin_v1'), 'factory reset clears the PIN');

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: reveal (was reveal.js) ====================
async function part_reveal() {
// JamNian dev tool (not needed on the phone). Hide amounts instantly; showing them again needs the PIN. Usage: node reveal.js
const { boot, sleep, readState, allStorage, lockIdle, pinIdle } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const state = { schemaVersion: 7, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true, lastSalaryProcessedCycle: '2099-01-01',
  budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [{ id: 't1', date: '2026-06-12', note: 'ข้าว', amount: 1234, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }] };
const visible = d => d.getElementById('screen-chat').textContent;

await (async () => {
  // ---------- no PIN: showing works directly, with a hint ----------
  let b = boot(FILE, { beforeParse: freeze('2026-06-12'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(450);
  let { w, d } = b;
  d.getElementById('privacyToggleBtn').click(); await sleep(40);
  ok(st(w).privacyMode === true && !/1,234/.test(visible(d)), 'hide: instant');
  d.getElementById('privacyToggleBtn').click(); await sleep(40);
  ok(st(w).privacyMode === false && /ตั้ง PIN/.test(d.getElementById('toastMessage').textContent), 'no PIN yet: shown again, with a hint to set a PIN');

  // set a PIN
  d.getElementById('pinNewInput').value = '258013'; d.getElementById('pinConfirmInput').value = '258013';
  fire(w, d.getElementById('pinForm'), 'submit'); await pinIdle(d);
  ok(!!w.localStorage.getItem('jamnian_pin_v1'), 'PIN set');
  const pm = async () => { await sleep(150); const s = await readState(w, '258013'); return s && s.privacyMode; }; // the saved data is encrypted now
  const typeIn = async s => { s.split('').forEach(k => d.querySelector(`[data-pin-key="${k}"]`).click()); await lockIdle(d); };

  // ---------- with PIN ----------
  d.getElementById('privacyToggleBtn').click(); await sleep(40);
  ok((await pm()) === true && !d.documentElement.classList.contains('pin-locked'), 'hide: instant, no PIN asked');
  d.getElementById('privacyToggleBtn').click(); await sleep(40);
  ok(d.documentElement.classList.contains('pin-locked') && (await pm()) === true, 'show: PIN screen first, amounts still hidden');
  ok(/แสดงยอดเงิน/.test(d.getElementById('pinLockHint').textContent) && d.getElementById('pinCancelBtn').style.display !== 'none', 'PIN screen says why, and can be cancelled');
  ok(d.getElementById('pinForgetBtn').style.visibility === 'hidden', '"ลืม PIN" not offered for showing amounts');
  d.getElementById('pinCancelBtn').click(); await sleep(30);
  ok(!d.documentElement.classList.contains('pin-locked') && (await pm()) === true && !/1,234/.test(visible(d)), 'cancel: back to the app, still hidden');
  d.getElementById('privacyToggleBtn').click(); await sleep(30);
  await typeIn('112233');
  ok(d.documentElement.classList.contains('pin-locked') && (await pm()) === true, 'wrong PIN: still hidden');
  await typeIn('258013'); await sleep(100);
  ok(!d.documentElement.classList.contains('pin-locked') && (await pm()) === false && /1,234/.test(visible(d)), 'right PIN: amounts shown');

  // the switch is no longer in settings: the header 👁 is the only control
  ok(!d.getElementById('privacyModeToggle'), 'no hide switch in settings');
  d.getElementById('privacyToggleBtn').click(); await sleep(30);
  ok((await pm()) === true, 'header button hides instantly');
  d.getElementById('privacyToggleBtn').click(); await sleep(30);
  ok(d.documentElement.classList.contains('pin-locked') && (await pm()) === true, 'showing again asks the PIN');
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(20);
  ok(!d.documentElement.classList.contains('pin-locked') && (await pm()) === true, 'Escape cancels too');

  // reopening the app: normal lock first (not the "show amounts" screen)
  await sleep(300);
  b = boot(FILE, { beforeParse: freeze('2026-06-12'), storage: Object.assign({ jamnian_wizard_v5_done: 'true' }, allStorage(w)) });
  await sleep(450);
  ({ w, d } = b);
  ok(/เปิดแอป/.test(d.getElementById('pinLockHint').textContent) && d.getElementById('pinCancelBtn').style.display === 'none' && d.getElementById('pinForgetBtn').style.visibility !== 'hidden', 'opening the app: normal lock, no cancel, "ลืม PIN" available');
  await typeIn('258013'); await sleep(100);
  ok(!d.documentElement.classList.contains('pin-locked') && (await pm()) === true, 'unlocking the app keeps amounts hidden');

  // look: same colours as the app
  const scr = d.getElementById('pinLockScreen');
  ok(scr.classList.contains('bg-canvas') && !scr.classList.contains('bg-obsidian') && d.getElementById('pinKeypadPanel').classList.contains('bg-white'), 'PIN screen uses the app background and a white card');
  ok(/^data:image\/png;base64,/.test(d.getElementById('pinLockLogo').getAttribute('src') || ''), 'app logo on the PIN screen');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: personal (was personal.js) ====================
async function part_personal() {
// JamNian dev tool (not needed on the phone). Round 19: holidays list, stats range, type filter, auto-lock, personal info, PIN reset, greeting. Usage: node personal.js
const { boot, sleep, readState, allStorage, until, pinIdle, lockIdle } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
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

await (async () => {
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
}

// ==================== part: pinlearn (was pinlearn.js) ====================
async function part_pinlearn() {
// JamNian dev tool (not needed on the phone). PIN recovery with ID last 4 digits, keyword learning, food words. Usage: node pinlearn.js
const { boot, sleep, readState, allStorage, until, pinIdle, lockIdle } = require('./harness');
const crypto = require('crypto');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const sha = s => crypto.createHash('sha256').update(s, 'latin1').digest('hex');
const hashPin = (pin, salt) => { let h = salt + ':' + pin; for (let i = 0; i < 500; i++) h = sha(salt + h); return h; };
const base = o => Object.assign({ schemaVersion: 8, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [] }, o);
async function open(state, storage = {}) {
  const b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true' }, state ? { jamnian_v5_clean: JSON.stringify(state) } : {}, storage) });
  await sleep(450);
  return b;
}
const pinRec = pin => { const salt = 'testsalt1'; return JSON.stringify({ salt, hash: hashPin(pin, salt), len: 6, autoLock: 0 }); };
const typePin = (d, pin) => pin.split('').forEach(k => d.querySelector(`[data-pin-key="${k}"]`).click());
const chat = (b, text) => { lastAmt = Number(text.match(/(\d+)\s*$/)[1]); b.d.getElementById('chatInput').value = text; fire(b.w, b.d.getElementById('chatEntryForm'), 'submit'); };
// amounts in this test are unique, so the entry is found by its amount
let lastAmt = 0;
const lastTx = b => st(b.w).transactions.find(t => t.amount === lastAmt) || {};

await (async () => {
  // ---------- 1. the ID-card + birthday recovery is gone; PIN is set without it ----------
  let b = await open(base());
  let { w, d } = b;
  ok(!d.querySelector('label[for="pinRecoveryIdInput"]') && !d.getElementById('pinRecoveryIdInput') && !d.getElementById('profileRecoveryForm') && !d.getElementById('profileRecoveryStatus'), 'PIN form has no ID-card / birthday fields');
  d.getElementById('pinNewInput').value = '258013'; d.getElementById('pinConfirmInput').value = '258013';
  fire(w, d.getElementById('pinForm'), 'submit'); await pinIdle(d);
  let s = await readState(w, '258013');
  ok(!!w.localStorage.getItem('jamnian_pin_v1') && s && !s.pinRecovery && st(w) === null, 'PIN set without recovery; data encrypted, no pinRecovery inside');

  // reopen from the same saved data (encrypted)
  b = await open(null, allStorage(w));
  ({ w, d } = b);
  ok(d.documentElement.classList.contains('pin-locked'), 'locked at start');
  d.getElementById('pinForgetBtn').click(); await sleep(20);
  ok(!d.getElementById('pinResetId') && !d.getElementById('pinResetIdLabel') && !d.getElementById('pinResetBtn') && !d.getElementById('pinResetBox'), 'forgot PIN: no ID-card reset on the lock screen');
  d.getElementById('pinForgetCancelBtn').click(); await sleep(20);
  typePin(d, '258013'); await lockIdle(d);
  ok(!d.documentElement.classList.contains('pin-locked'), 'right PIN opens the app');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 2. older version with a recovery key: the key is removed, nothing reads it ----------
  const ID13 = '1234567890121';
  const oldRec = JSON.stringify({ salt: 'oldsalt', hash: hashPin(ID13 + '|1990-05-20', 'oldsalt') });
  b = await open(base(), { jamnian_pin_v1: pinRec('258013'), jamnian_pin_recovery_v1: oldRec }); // old hash PIN: unlocks once, then upgraded
  ({ w, d } = b);
  ok(!w.localStorage.getItem('jamnian_pin_recovery_v1') && !st(w).pinRecovery, 'old recovery key removed, not copied into the app data');
  typePin(d, '258013'); await lockIdle(d);
  ok(!d.documentElement.classList.contains('pin-locked'), 'old hash PIN still unlocks once');
  await until(() => { try { return JSON.parse(w.localStorage.getItem('jamnian_pin_v1')).v === 2; } catch (e) { return false; } }, 8000);
  await sleep(300);
  ok(JSON.parse(w.localStorage.getItem('jamnian_pin_v1')).v === 2 && !w.localStorage.getItem('jamnian_pin_recovery_v1'), 'old PIN record upgraded, no recovery key');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // ---------- 3. a backup that still carries pinRecovery: the field is dropped ----------
  b = await open(base({ pinRecovery: { salt: 'x', hash: 'y', v: 2 } }));
  ({ w, d } = b);
  ok(!('pinRecovery' in st(w)) || !st(w).pinRecovery, 'pinRecovery from an old backup is dropped');
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));

  // ---------- 4. food words ----------
  b = await open(base());
  chat(b, 'อาโวคาโด้ 89'); await sleep(60);
  ok(lastTx(b).tagId === 'food', 'อาโวคาโด้ -> food');
  chat(b, 'นมเปรี้ยว 25'); await sleep(60);
  ok(lastTx(b).tagId === 'food', 'นมเปรี้ยว -> food');
  chat(b, 'ผลไม้ 120'); await sleep(60);
  ok(lastTx(b).tagId === 'food', 'ผลไม้ -> food');
  chat(b, 'เสื้อสีส้ม 390'); await sleep(60);
  ok(lastTx(b).tagId === 'shopping', 'เสื้อสีส้ม stays shopping');

  // migration for current users: words added once, a word the user moved elsewhere stays there
  const FOOD_OLD = { id: 'food', name: 'อาหารและเครื่องดื่ม', type: 'expense', color: '#C59B47', keywords: ['ข้าว', 'กาแฟ'] };
  const SHOP = { id: 'shopping', name: 'ช้อปปิ้งและของใช้', type: 'expense', color: '#8C5A2B', keywords: ['ซื้อ', 'ส้ม'] };
  const OTHER = { id: 'other', name: 'อื่นๆ', type: 'expense', color: '#404040', keywords: [] };
  b = await open(base({ schemaVersion: 7, tags: [FOOD_OLD, SHOP, OTHER] }));
  s = st(b.w);
  const food = s.tags.find(t => t.id === 'food');
  ok(s.schemaVersion >= 8 && food.keywords.includes('นมเปรี้ยว') && food.keywords.includes('อาโวคาโด้'), 'v8: food words added for current users');
  ok(!food.keywords.includes('ส้ม') && s.tags.find(t => t.id === 'shopping').keywords.includes('ส้ม'), 'v8: a word in another category is left there');
  ok(food.keywords.filter(k => k === 'นม').length === 1, 'v8: no duplicates');
  ok(b.errors.length === 0, 'no errors (4): ' + JSON.stringify(b.errors));

  // ---------- 5. learning from an edit ----------
  b = await open(base());
  ({ w, d } = b);
  chat(b, 'ฟิกเกอร์ 2 ตัว 300'); await sleep(60);
  let t = lastTx(b);
  ok(t.tagId === 'other' && t.note === 'ฟิกเกอร์ 2 ตัว', 'unknown word goes to อื่นๆ: ' + t.note);
  w.openEditModal(t.id);
  d.getElementById('editTxTag').value = 'entertainment';
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(60);
  if (d.getElementById('actionConfirmModal').style.display === 'flex') { d.getElementById('actionConfirmOkBtn').click(); await sleep(60); }
  ok(st(w).tags.find(x => x.id === 'entertainment').keywords.includes('ฟิกเกอร์'), 'learned "ฟิกเกอร์" without the count');
  ok(/จำไว้ว่า "ฟิกเกอร์"/.test(d.getElementById('toastMessage').textContent), 'toast says what was learned');
  chat(b, 'ฟิกเกอร์ 450'); await sleep(60);
  ok(lastTx(b).tagId === 'entertainment', 'next time the same word goes to the learned category');
  chat(b, 'ฟิกเกอร์ ชุดใหม่ 1200'); await sleep(60);
  ok(lastTx(b).tagId === 'entertainment', 'longer note with the word also goes there');
  // learned word survives a reopen
  b = await open(st(w));
  chat(b, 'ฟิกเกอร์ 99'); await sleep(60);
  ok(lastTx(b).tagId === 'entertainment', 'learned word kept after reopening');
  // a name with digits (3bb) is not cut into a word
  ({ w, d } = b);
  chat(b, 'ปลั๊ก3ตา 150'); await sleep(60);
  t = lastTx(b);
  if (t.tagId !== 'shopping') {
    w.openEditModal(t.id);
    d.getElementById('editTxTag').value = 'shopping';
    fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(60);
    if (d.getElementById('actionConfirmModal').style.display === 'flex') { d.getElementById('actionConfirmOkBtn').click(); await sleep(60); }
  }
  ok(!st(w).tags.find(x => x.id === 'shopping').keywords.includes('ปลั๊ก ตา'), 'digits inside a word: not learned as a broken word');
  ok(b.errors.length === 0, 'no errors (5): ' + JSON.stringify(b.errors));

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: round24 (was round24.js) ====================
async function part_round24() {
// JamNian dev tool (not needed on the phone). "ข้อมูลส่วนตัว" + "ความเป็นส่วนตัว" merged into "ข้อมูลส่วนตัวและ PIN". Usage: node round24.js
const { boot, sleep, pinIdle } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 8, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], profile: { name: 'นัท' } }, o);
const shown = (w, el) => !!el && w.getComputedStyle(el).display !== 'none';

await (async () => {
  const b = boot(FILE, { thaiDates: true, beforeParse: freeze('2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base()) } });
  await sleep(450);
  const { w, d } = b;
  const secs = [...d.querySelectorAll('#screen-settings details.settings-section')].map(x => x.dataset.section);
  ok(secs.length === 10 && !secs.includes('privacy') && secs.includes('profile') && secs.includes('about') && secs.includes('notify'), 'settings has 10 sections (with About and จำเนียรบอก), no separate privacy: ' + secs.join(','));
  const prof = d.querySelector('details[data-section="profile"]');
  ok(/ข้อมูลส่วนตัวและความปลอดภัย/.test(prof.querySelector('summary').textContent), 'title "ข้อมูลส่วนตัวและความปลอดภัย" (renamed in 1.47)');
  const name = d.getElementById('profileNameInput'), pinForm = d.getElementById('pinForm');
  ok(prof.contains(name) && prof.contains(pinForm), 'name and PIN both in this section');
  ok(!!(name.compareDocumentPosition(pinForm) & 4), 'order: name, PIN');
  ok(!d.getElementById('profileRecoveryForm') && !d.getElementById('pinRecoveryGroup') && !d.getElementById('pinRecoveryIdInput') && !d.getElementById('profileRecoveryId'), 'ID-card recovery removed (1.52)');
  ok(/คุณนัท • ไม่ได้ตั้ง PIN/.test(d.getElementById('settingsSummary-profile').textContent), 'summary: ' + d.getElementById('settingsSummary-profile').textContent);

  // old link names still open the section
  w.openSettingsSection('privacy'); await sleep(40);
  ok(prof.open, 'openSettingsSection("privacy") opens the merged section');

  // set PIN
  d.getElementById('pinNewInput').value = '258013'; d.getElementById('pinConfirmInput').value = '258013';
  fire(w, pinForm, 'submit'); await pinIdle(d);
  ok(!!w.localStorage.getItem('jamnian_pin_v1'), 'PIN set');
  ok(/คุณนัท • ล็อกด้วย PIN • เข้ารหัสแล้ว$/.test(d.getElementById('settingsSummary-profile').textContent), 'summary after PIN: ' + d.getElementById('settingsSummary-profile').textContent);
  ok(!d.getElementById('profileRecoveryEditBtn') && !d.getElementById('profileRecoveryFields') && st(w) === null, 'no recovery controls after setting a PIN; data is encrypted');

  // the PIN still works with the lock
  d.getElementById('pinLockNowBtn').click(); await sleep(20);
  ok(d.documentElement.classList.contains('pin-locked'), 'lock now works from the merged section');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: round36 (was round36.js) ====================
async function part_round36() {
// JamNian dev tool (not needed on the phone). Round 36: light vibration on PIN keys; messages at the bottom, tap to close. Usage: node round36.js
const fs = require('fs');
const { boot, sleep, readState, until, pinIdle, lockIdle } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(storage, vib) {
  const b = boot(FILE, { beforeParse: w => { freeze('2026-12-15')(w); Object.defineProperty(w.navigator, 'vibrate', { value: p => { vib.push(p); return true; }, configurable: true }); }, storage });
  await sleep(600);
  return b;
}
const shown = d => d.getElementById('toastNotification').classList.contains('opacity-100');

await (async () => {
  // ---------- 1. PIN keys carry a native switch; taps still enter the PIN ----------
  const vib = [];
  let b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({})) }, vib);
  let { w, d } = b;
  const keys = [...d.querySelectorAll('#pinLockScreen [data-pin-key]')];
  ok(keys.length === 11 && keys.every(k => k.tagName === 'DIV' && k.getAttribute('role') === 'button' && k.querySelector('input.pin-haptic[type="checkbox"][switch]')), 'all 11 keys have an invisible switch: ' + keys.length);
  ok(keys.find(k => k.dataset.pinKey === 'del').getAttribute('aria-label') === 'ลบตัวเลข', 'delete key keeps its label');
  ok(d.getElementById('pinHapticsToggle').checked && st(w).pinHaptics !== false, 'vibration on by default');
  // set a PIN, lock, unlock by tapping the switches (what a finger hits)
  d.getElementById('pinNewInput').value = '258013'; d.getElementById('pinConfirmInput').value = '258013';
  fire(w, d.getElementById('pinForm'), 'submit'); await pinIdle(d);
  d.getElementById('pinLockNowBtn').click(); await sleep(40);
  ok(d.documentElement.classList.contains('pin-locked'), 'locked');
  vib.length = 0;
  ['1', '1', '1', '1', '1', '1'].forEach(k => d.querySelector(`[data-pin-key="${k}"] .pin-haptic`).click()); await lockIdle(d);
  ok(vib.filter(p => p === 12).length === 6 && vib.some(p => Array.isArray(p)), 'tick on every key, longer buzz on a wrong PIN: ' + JSON.stringify(vib));
  ok(/ไม่ถูกต้อง/.test(T(d.getElementById('pinLockError'))), 'wrong PIN message');
  ['2', '5', '8', '0'].forEach(k => d.querySelector(`[data-pin-key="${k}"] .pin-haptic`).click());
  d.querySelector('[data-pin-key="del"] .pin-haptic').click();
  ['0', '1', '3'].forEach(k => d.querySelector(`[data-pin-key="${k}"] .pin-haptic`).click()); await lockIdle(d);
  ok(!d.documentElement.classList.contains('pin-locked'), 'tapping the switches (incl. delete) enters the PIN and unlocks');
  // plain clicks on the key (keyboard / old tests) still work
  d.getElementById('pinLockNowBtn').click(); await sleep(30);
  ['2', '5', '8', '0', '1', '3'].forEach(k => d.querySelector(`[data-pin-key="${k}"]`).click()); await lockIdle(d);
  ok(!d.documentElement.classList.contains('pin-locked'), 'clicking the key itself also works');

  // ---------- 2. switch it off ----------
  const tg = d.getElementById('pinHapticsToggle');
  tg.checked = false; fire(w, tg, 'change'); await sleep(30);
  await sleep(200);
  ok((await readState(w, '258013')).pinHaptics === false && [...d.querySelectorAll('.pin-haptic')].every(s => s.style.pointerEvents === 'none'), 'off: saved, switches no longer take the tap');
  d.getElementById('pinLockNowBtn').click(); await sleep(30);
  vib.length = 0;
  ['2', '5', '8', '0', '1', '3'].forEach(k => d.querySelector(`[data-pin-key="${k}"]`).click()); await lockIdle(d);
  ok(vib.length === 0 && !d.documentElement.classList.contains('pin-locked'), 'off: no vibration, PIN still works');
  await sleep(200);
  const store = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); store[k] = w.localStorage.getItem(k); }
  b = await open(store, []);
  // 1.52: the setting is inside the encrypted data: it is read once the PIN opens it
  ['2', '5', '8', '0', '1', '3'].forEach(k => b.d.querySelector(`[data-pin-key="${k}"]`).click()); await lockIdle(b.d); await sleep(100);
  ok(b.d.getElementById('pinHapticsToggle').checked === false && b.d.querySelector('.pin-haptic').style.pointerEvents === 'none', 'off is remembered');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 3. messages at the bottom, tap to close ----------
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({})) }, []);
  ({ w, d } = b);
  const toast = d.getElementById('toastNotification');
  ok(!/\btop-4\b/.test(toast.className) && /bottom/.test(toast.getAttribute('style')), 'message box sits at the bottom');
  w.eval('triggerToast("ทดสอบ", "✨")'); await sleep(20);
  ok(shown(d) && T(d.getElementById('toastMessage')) === 'ทดสอบ', 'message shown');
  await sleep(3000);
  ok(!shown(d), 'still closes by itself after about 3 seconds');
  w.eval('triggerToast("ทดสอบ 2", "✨")'); await sleep(20);
  d.getElementById('toastMessage').click(); await sleep(20);
  ok(!shown(d), 'tap on the message: closes right away');
  w.eval('triggerToast("ทดสอบ 3", "✨")'); await sleep(20);
  d.getElementById('toastCloseBtn').click(); await sleep(20);
  ok(!shown(d), '✕ closes it');
  let undone = 0;
  w.__undo = () => { undone++; };
  w.eval('triggerToast("ลบแล้ว", "🗑️", { label: "เลิกทำ", onClick: () => window.__undo() })'); await sleep(20);
  d.getElementById('toastActionBtn').click(); await sleep(20);
  ok(undone === 1 && !shown(d), 'the undo button still does its job and closes the message');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // English labels
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_lang_v1: 'en', jamnian_v5_clean: JSON.stringify(base({ lang: 'en' })) }, []);
  ok(b.d.getElementById('toastCloseBtn').getAttribute('aria-label') === 'Close message' && /Vibrate on PIN keys/.test(T(b.d.getElementById('pinHapticsToggle').closest('label'))), 'English labels');

  console.log(`round36: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v152 (was v152.js) ====================
async function part_v152() {
// JamNian dev tool (not needed on the phone). Version 1.52: with a PIN, the saved data and the backup file are encrypted
// (PBKDF2-SHA256 600,000 rounds -> wraps a random AES-GCM data key). No PIN hash and no ID-card recovery remain.
// The test opens the saved bytes itself with Node's Web Crypto, so it checks the real format. Usage: node v152.js
const fs = require('fs');
const path = require('path');
const nodeCrypto = require('crypto');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
const subtle = nodeCrypto.webcrypto.subtle;
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const TODAY = '2026-12-15';
const tx = (id, note, amount) => ({ id, date: TODAY, note, amount, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, profile: { name: 'ทดสอบ' },
  transactions: [tx('a1', 'ข้าวมันไก่ลับสุดยอด', 4321), tx('a2', 'กาแฟเย็น', 65)] }, o);
const LS = w => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
async function open(storage, extra) {
  const b = boot(FILE, Object.assign({ beforeParse: freeze(TODAY), storage: Object.assign({ jamnian_wizard_v5_done: 'true' }, storage) }, extra || {}));
  await sleep(700);
  return b;
}
async function until(fn, ms) { for (let i = 0; i < (ms || 4000) / 50; i++) { if (fn()) return true; await sleep(50); } return !!fn(); }
const unb64 = s => Uint8Array.from(Buffer.from(s, 'base64'));
// the same scheme as frontend/js/core/00b_vault.js, written independently
async function openDek(rec, pin) {
  const baseKey = await subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  const kek = await subtle.deriveKey({ name: 'PBKDF2', salt: unb64(rec.salt), iterations: rec.iter, hash: 'SHA-256' }, baseKey, { name: 'AES-GCM', length: 256 }, false, ['unwrapKey']);
  try { return await subtle.unwrapKey('raw', unb64(rec.wrap.ct), kek, { name: 'AES-GCM', iv: unb64(rec.wrap.iv) }, { name: 'AES-GCM', length: 256 }, false, ['decrypt']); }
  catch (e) { return null; }
}
async function decrypt(dek, env) { return JSON.parse(new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv) }, dek, unb64(env.ct)))); }
function legacyHash(pin, salt) {
  let h = salt + ':' + pin;
  for (let i = 0; i < 500; i++) h = nodeCrypto.createHash('sha256').update(salt + h).digest('hex');
  return h;
}
const locked = d => d.documentElement.classList.contains('pin-locked');
async function typePin(w, d, pin) {
  for (const c of pin) { d.querySelector(`#pinLockScreen [data-pin-key="${c}"]`).click(); await sleep(5); }
  await sleep(50);
}
async function setPinForm(w, d, cur, pin) {
  d.getElementById('pinCurrentInput').value = cur || '';
  d.getElementById('pinNewInput').value = pin; d.getElementById('pinConfirmInput').value = pin;
  fire(w, d.getElementById('pinForm'), 'submit');
  await until(() => !d.getElementById('pinSaveBtn').disabled, 5000);
  await sleep(200);
}

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 52), 'APP_VERSION >= 1.52: ' + v);
  ok(!/pinRecoveryIdInput|profileRecoveryForm|pinResetBox/.test(html), 'ID-card + birthday recovery removed from the page');

  // ---------- 1. set a PIN: data becomes ciphertext ----------
  let b = await open({ jamnian_v5_clean: JSON.stringify(base({})) });
  let { w, d } = b;
  ok(!locked(d), 'no PIN: app open');
  ok(/ตั้งแล้วข้อมูลในเครื่องจะถูกเข้ารหัส/.test(T(d.getElementById('pinStatusText'))), 'status explains encryption: ' + T(d.getElementById('pinStatusText')));
  ok(/ถ้าลืม PIN จะเปิดข้อมูลไม่ได้/.test(T(d.getElementById('pinEncryptNote'))), 'note: forgotten PIN cannot be recovered');
  await setPinForm(w, d, '', '482913');
  let ls = LS(w);
  const rec = JSON.parse(ls.jamnian_pin_v1 || 'null');
  ok(rec && rec.v === 2 && rec.iter === 600000 && rec.wrap && rec.salt && !rec.hash, 'PIN record v2, 600,000 rounds, no hash: ' + JSON.stringify(rec).slice(0, 120));
  ok(!JSON.stringify(rec).includes('482913'), 'PIN digits not stored');
  ok(!ls.jamnian_v5_clean, 'plain data removed from localStorage');
  const env = JSON.parse(ls.jamnian_vault_v6 || 'null');
  ok(env && env.enc === 'jn1' && env.iv && env.ct, 'encrypted data saved');
  ok(!Object.values(ls).some(s => /ข้าวมันไก่ลับสุดยอด|4321|ทดสอบ/.test(s)), 'no note, amount or name readable anywhere in localStorage');
  const dek = await openDek(rec, '482913');
  ok(!!dek, 'the PIN opens the data key (independent check)');
  ok(!(await openDek(rec, '111222')), 'a wrong PIN does not');
  const plain = dek ? await decrypt(dek, env) : null;
  ok(plain && plain.transactions.length === 2 && plain.transactions.some(t => t.note === 'ข้าวมันไก่ลับสุดยอด'), 'ciphertext holds the real data');
  ok(/เข้ารหัสด้วย PIN/.test(T(d.getElementById('pinStatusText'))), 'status: encrypted');
  ok(/เข้ารหัสแล้ว/.test(T(d.getElementById('settingsSummary-profile'))), 'settings summary says encrypted');
  // new entries are saved encrypted too
  const ci = d.getElementById('chatInput'); ci.value = 'ส้มตำพิเศษ 77'; fire(w, ci, 'input');
  fire(w, d.getElementById('chatEntryForm'), 'submit'); await sleep(400);
  ls = LS(w);
  ok(!Object.values(ls).some(s => /ส้มตำพิเศษ/.test(s)), 'a new entry is not readable either');
  const plain2 = await decrypt(dek, JSON.parse(ls.jamnian_vault_v6));
  ok(plain2.transactions.some(t => /ส้มตำพิเศษ/.test(t.note)), 'new entry inside the encrypted data');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));
  const stored = LS(w);

  // ---------- 2. reopen: locked, nothing shown until the PIN ----------
  b = await open(stored); ({ w, d } = b);
  ok(locked(d), 'reopen: locked');
  ok(!/ข้าวมันไก่ลับสุดยอด/.test(d.body.textContent), 'reopen: data not in the page before the PIN');
  ok(d.getElementById('setupWizard').style.display !== 'flex', 'reopen: setup wizard not shown over locked data');
  await typePin(w, d, '000111');
  await until(() => /ไม่ถูกต้อง/.test(T(d.getElementById('pinLockError'))));
  ok(locked(d) && /PIN ไม่ถูกต้อง/.test(T(d.getElementById('pinLockError'))), 'wrong PIN: still locked: ' + T(d.getElementById('pinLockError')));
  { const now = LS(w); delete now.jamnian_pin_tries_v1; // 1.57: only the wrong-try counter may be saved while locked
    ok(JSON.stringify(now) === JSON.stringify(stored), 'nothing written while locked (except the wrong-try counter)'); }
  await typePin(w, d, '482913');
  await until(() => !locked(d));
  ok(!locked(d), 'right PIN: unlocked');
  w.switchScreen('screen-list'); await sleep(200);
  ok(/ข้าวมันไก่ลับสุดยอด/.test(d.getElementById('screen-list').textContent), 'right PIN: entries back in History');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // ---------- 3. change the PIN: same data key, old PIN stops working ----------
  w.switchScreen('screen-settings'); await sleep(50);
  await setPinForm(w, d, '999999', '735184');
  ok(JSON.parse(LS(w).jamnian_pin_v1).salt === JSON.parse(stored.jamnian_pin_v1).salt, 'wrong current PIN: PIN not changed');
  await setPinForm(w, d, '482913', '735184');
  const rec2 = JSON.parse(LS(w).jamnian_pin_v1);
  ok(rec2.salt !== rec.salt, 'PIN changed');
  ok(!(await openDek(rec2, '482913')) && !!(await openDek(rec2, '735184')), 'old PIN closed, new PIN opens');
  ok((await decrypt(await openDek(rec2, '735184'), JSON.parse(LS(w).jamnian_vault_v6))).transactions.length === 3, 'data still opens with the new PIN');

  // ---------- 4. backup file is encrypted too ----------
  let blob = null;
  w.URL.createObjectURL = x => { blob = x; return 'blob:test'; };
  w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = function () {}; // jsdom cannot follow a download link
  await w.triggerExportVaultJson(); await sleep(100);
  const fileText = blob ? await blob.text() : '';
  const file = JSON.parse(fileText || 'null');
  ok(file && file.jamnianBackup === 'encrypted-1' && file.vault && file.pinLock && file.pinLock.v === 2, 'backup file is the encrypted kind');
  ok(!/ข้าวมันไก่ลับสุดยอด|ส้มตำพิเศษ|ทดสอบ/.test(fileText) && !/"hash"/.test(fileText), 'backup file: nothing readable, no PIN hash');
  ok(file && (await decrypt(await openDek(file.pinLock, '735184'), file.vault)).transactions.length === 3, 'backup file opens with the PIN');
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));

  // ---------- 5. restore the encrypted file on a new phone ----------
  b = await open({ jamnian_wizard_v5_done: 'false' }); ({ w, d } = b);
  const pickFile = async text => {
    const input = d.getElementById('jsonFileInput');
    Object.defineProperty(input, 'files', { value: [new w.File([text], 'JamNian_Vault.json', { type: 'application/json' })], configurable: true });
    fire(w, input, 'change');
    await sleep(300);
  };
  await pickFile(fileText);
  const modal = d.getElementById('backupPinModal');
  ok(modal && modal.style.display === 'flex', 'encrypted file: asks for its PIN');
  d.getElementById('backupPinInput').value = '482913';
  fire(w, d.getElementById('backupPinForm'), 'submit');
  await until(() => /ไม่ตรง/.test(T(d.getElementById('backupPinError'))));
  ok(/PIN ไม่ตรงกับไฟล์นี้/.test(T(d.getElementById('backupPinError'))) && modal.style.display === 'flex', 'wrong PIN: file stays closed');
  d.getElementById('backupPinInput').value = '735184';
  fire(w, d.getElementById('backupPinForm'), 'submit');
  await until(() => modal.style.display === 'none', 5000);
  await sleep(500);
  ok(modal.style.display === 'none', 'right PIN: file opened');
  const ls5 = LS(w);
  const rec5 = JSON.parse(ls5.jamnian_pin_v1 || 'null');
  ok(rec5 && rec5.v === 2 && rec5.salt === rec2.salt, 'new phone takes the PIN of the file');
  ok(!ls5.jamnian_v5_clean && !!ls5.jamnian_vault_v6 && !Object.values(ls5).some(s => /ข้าวมันไก่ลับสุดยอด/.test(s)), 'restored data saved encrypted');
  ok((await decrypt(await openDek(rec5, '735184'), JSON.parse(ls5.jamnian_vault_v6))).transactions.length === 3, 'restored: all 3 entries');
  ok(b.errors.length === 0, 'no errors (4): ' + JSON.stringify(b.errors));

  // ---------- 6. older version: hash record + plain data + ID recovery -> upgraded at the first right PIN ----------
  const salt = 'oldsalt123';
  const legacy = { jamnian_v5_clean: JSON.stringify(base({ pinRecovery: { salt: 's', hash: 'h', v: 2 } })), jamnian_pin_v1: JSON.stringify({ salt, hash: legacyHash('246813', salt), len: 6, autoLock: 3 }), jamnian_pin_recovery_v1: JSON.stringify({ salt: 'a', hash: 'b' }) };
  b = await open(legacy); ({ w, d } = b);
  ok(locked(d), 'old PIN record: locked');
  await typePin(w, d, '246813');
  await until(() => !locked(d) && !!LS(w).jamnian_vault_v6, 5000);
  const ls6 = LS(w);
  const rec6 = JSON.parse(ls6.jamnian_pin_v1);
  ok(!locked(d) && rec6.v === 2 && !rec6.hash && rec6.autoLock === 3, 'upgraded to v2 (auto-lock kept): ' + JSON.stringify(rec6).slice(0, 80));
  ok(!ls6.jamnian_v5_clean && !ls6.jamnian_pin_recovery_v1, 'plain data and old recovery key removed');
  const p6 = await decrypt(await openDek(rec6, '246813'), JSON.parse(ls6.jamnian_vault_v6));
  ok(p6.transactions.length === 2 && !p6.pinRecovery, 'data kept, ID-card recovery dropped');
  ok(b.errors.length === 0, 'no errors (5): ' + JSON.stringify(b.errors));

  // ---------- 7. forgot PIN: clear everything ----------
  b = await open(LS(w)); ({ w, d } = b);
  d.getElementById('pinForgetBtn').click(); await sleep(50);
  ok(d.getElementById('pinForgetPanel').style.display !== 'none', 'forgot-PIN panel opens');
  ok(/เข้ารหัสด้วย PIN จึงเปิดโดยไม่มี PIN ไม่ได้/.test(T(d.getElementById('pinWipeText'))), 'forgot-PIN text: only clearing works');
  d.getElementById('pinForgetConfirmInput').value = 'ล้าง';
  d.getElementById('pinForgetWipeBtn').click(); await sleep(400);
  const ls7 = LS(w);
  ok(!locked(d) && !ls7.jamnian_pin_v1 && !ls7.jamnian_vault_v6, 'cleared: no PIN, no encrypted data');

  // ---------- 8. switch the PIN off: plain again ----------
  b = await open(ls5); ({ w, d } = b);
  await typePin(w, d, '735184');
  await until(() => !locked(d));
  w.switchScreen('screen-settings'); await sleep(50);
  d.getElementById('pinCurrentInput').value = '735184';
  d.getElementById('pinRemoveBtn').click();
  await until(() => !LS(w).jamnian_pin_v1, 5000); await sleep(200);
  const ls8 = LS(w);
  ok(!ls8.jamnian_pin_v1 && !ls8.jamnian_vault_v6 && JSON.parse(ls8.jamnian_v5_clean).transactions.length === 3, 'PIN off: data saved plain, encrypted copy removed');

  // ---------- 9. English ----------
  b = await open({ jamnian_lang_v1: 'en', jamnian_v5_clean: JSON.stringify(base({ lang: 'en' })) }, { english: true }); ({ w, d } = b);
  await sleep(300);
  ok(/encrypted/.test(T(d.getElementById('pinStatusText'))) && /cannot be recovered/.test(T(d.getElementById('pinEncryptNote'))), 'English: ' + T(d.getElementById('pinStatusText')));

  console.log((failN ? 'FAILED' : 'OK') + ' v152: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v153 (was v153.js) ====================
async function part_v153() {
// JamNian dev tool (not needed on the phone). Version 1.53: "ลืม PIN → ล้าง" done before the start-up read of the
// IndexedDB copy comes back must stay cleared (before 1.53 the late answer could bring the old PIN and data back and
// lock the app again). A fake, slow IndexedDB answers with what was stored when it was asked, like the real one.
// Usage: node v153.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
const LS = w => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
async function until(fn, ms) { for (let i = 0; i < (ms || 4000) / 50; i++) { if (fn()) return true; await sleep(50); } return !!fn(); }

function fakeIdb(map, delay) {
  return {
    open() {
      const req = {};
      setTimeout(() => {
        const db = {
          objectStoreNames: { contains: () => true }, createObjectStore() {}, close() {},
          transaction() {
            const tx = {};
            tx.objectStore = () => ({
              get(key) { const value = map.get(key); const r = {}; setTimeout(() => { r.result = value; if (r.onsuccess) r.onsuccess(); }, delay); return r; },
              put(value, key) { map.set(key, value); setTimeout(() => { if (tx.oncomplete) tx.oncomplete(); }, 0); }
            });
            return tx;
          }
        };
        req.result = db;
        if (req.onsuccess) req.onsuccess({ target: req });
      }, 0);
      return req;
    }
  };
}
const base = { schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [{ id: 'a1', date: '2026-12-15', note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }] };

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 53), 'APP_VERSION >= 1.53: ' + v);
  const map = new Map();

  // 1. set a PIN: the PIN record and the encrypted data also go to the (fake) IndexedDB
  let b = boot(FILE, { beforeParse: w => { w.indexedDB = fakeIdb(map, 0); }, storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base) } });
  await sleep(700);
  let { w, d } = b;
  d.getElementById('pinNewInput').value = '482913'; d.getElementById('pinConfirmInput').value = '482913';
  fire(w, d.getElementById('pinForm'), 'submit');
  await until(() => map.get('vault_state') && map.get('pin_record'), 5000);
  ok(!!map.get('vault_state') && !!map.get('pin_record'), 'IndexedDB holds the PIN record and the encrypted data');
  const stored = LS(w);
  // The first copy is closed, as on the phone when the app is reopened. Left open, it shares the fake IndexedDB and its
  // own later saves (1.65: the daily holiday sync saves once it ran) would write its PIN data back after the clearing.
  w.close();

  // 2. reopen with a slow IndexedDB (answers after 1.2 s) and clear right away
  b = boot(FILE, { beforeParse: w2 => { w2.indexedDB = fakeIdb(map, 1200); }, storage: stored });
  ({ w, d } = b);
  await sleep(150);
  ok(d.documentElement.classList.contains('pin-locked'), 'reopen: locked');
  d.getElementById('pinForgetBtn').click(); await sleep(20);
  d.getElementById('pinForgetConfirmInput').value = 'ล้าง';
  d.getElementById('pinForgetWipeBtn').click(); await sleep(50);
  ok(!d.documentElement.classList.contains('pin-locked'), 'cleared: unlocked');
  await sleep(2500); // the late IndexedDB answers arrive now
  const ls = LS(w);
  ok(!d.documentElement.classList.contains('pin-locked'), 'still unlocked after the late IndexedDB answers');
  ok(!ls.jamnian_pin_v1 && !ls.jamnian_vault_v6, 'old PIN and encrypted data not brought back: ' + Object.keys(ls).join(','));
  ok(!map.get('pin_record') && !map.get('vault_state'), 'IndexedDB copies stay cleared');
  ok(d.getElementById('setupWizard').style.display === 'flex', 'welcome screen shown to restore a backup');
  const plain = JSON.parse(ls.jamnian_v5_clean || 'null');
  ok(!plain || plain.transactions.length === 0, 'no old entries came back');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v153: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v154 (was v154.js) ====================
async function part_v154() {
// JamNian dev tool (not needed on the phone). Version 1.54, two bugs from 1.52 (data encrypted with the PIN):
// 1. the PIN lock screen was light although the app is dark (the display settings were locked inside the data);
// 2. "ใส่เงินเดือนรอบใหม่" popped up although this cycle's salary was already there (the check ran on the empty
//    start-up data before the PIN opened the real data). Usage: node v154.js
const fs = require('fs');
const path = require('path');
const { boot, sleep, allStorage } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
async function until(fn, ms) { for (let i = 0; i < (ms || 4000) / 50; i++) { if (fn()) return true; await sleep(50); } return !!fn(); }
const TODAY = '2026-12-15';
const tx = (id, note, amount, type, tagId) => ({ id, date: '2026-12-01', note, amount, type, tagId, tagName: note, tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
// salary of this cycle already recorded; the "already asked" marker is from an older cycle
const base = { schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', theme: 'dark', uiScale: 'large', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2026-11-01', notifyPrefs: { backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [tx('s1', 'เงินเดือน', 30000, 'income', 'salary'), tx('a1', 'ข้าว', 50, 'expense', 'food')] };
const open = storage => { const b = boot(FILE, { beforeParse: freeze(TODAY), storage: Object.assign({ jamnian_wizard_v5_done: 'true' }, storage) }); return b; };
const dark = d => d.documentElement.classList.contains('theme-dark');
const paycheckShown = d => d.getElementById('paycheckPromptModal').style.display === 'flex';
const locked = d => d.documentElement.classList.contains('pin-locked');
async function typePin(d, pin) { for (const c of pin) { d.querySelector(`#pinLockScreen [data-pin-key="${c}"]`).click(); await sleep(5); } }

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 54), 'APP_VERSION >= 1.54: ' + v);

  // set a PIN on a dark app
  let b = open({ jamnian_v5_clean: JSON.stringify(base) }); await sleep(700);
  let { w, d } = b;
  ok(dark(d) && !paycheckShown(d), 'no PIN: dark, no salary question (salary already there)');
  d.getElementById('pinNewInput').value = '482913'; d.getElementById('pinConfirmInput').value = '482913';
  fire(w, d.getElementById('pinForm'), 'submit');
  await until(() => !!w.localStorage.getItem('jamnian_vault_v6'), 5000); await sleep(200);
  const env = JSON.parse(w.localStorage.getItem('jamnian_vault_v6'));
  ok(env.ui && env.ui.theme === 'dark' && env.ui.lang === 'th' && env.ui.uiScale === 'large', 'display settings saved next to the encrypted data: ' + JSON.stringify(env.ui));
  ok(!/เงินเดือน|30000|ข้าว/.test(JSON.stringify(env.ui)), 'only display settings are readable');
  const stored = allStorage(w);

  // 1. reopen: the lock screen is dark (and the text size kept)
  b = open(stored); ({ w, d } = b); await sleep(1500);
  ok(locked(d), 'reopen: locked');
  ok(dark(d), 'lock screen in dark mode');
  ok(d.documentElement.getAttribute('data-scale') === 'large', 'lock screen keeps the text size');
  ok(w.localStorage.getItem('jamnian_theme_v1') === 'dark', 'theme key not overwritten with light');
  // 2. no salary question behind the lock
  ok(!paycheckShown(d), 'no salary question while locked');
  await typePin(d, '482913');
  await until(() => !locked(d), 5000); await sleep(1500);
  ok(!locked(d) && dark(d), 'unlocked, still dark');
  ok(!paycheckShown(d), 'no salary question after unlocking (this cycle already has the salary)');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // data saved by 1.52-1.53 (no display settings next to it): the theme key is used
  const oldEnv = Object.assign({}, env); delete oldEnv.ui;
  b = open(Object.assign({}, stored, { jamnian_vault_v6: JSON.stringify(oldEnv), jamnian_theme_v1: 'dark' })); ({ w, d } = b); await sleep(1000);
  ok(locked(d) && dark(d), '1.52 data: lock screen dark from the theme key');

  // the salary question still comes when it is really due (no salary yet in this cycle), after unlocking
  b = open({ jamnian_v5_clean: JSON.stringify(Object.assign({}, base, { transactions: [base.transactions[1]] })) }); ({ w, d } = b); await sleep(700);
  d.getElementById('pinNewInput').value = '482913'; d.getElementById('pinConfirmInput').value = '482913';
  if (paycheckShown(d)) w.closePaycheckPromptModal();
  fire(w, d.getElementById('pinForm'), 'submit');
  await until(() => !!w.localStorage.getItem('jamnian_vault_v6'), 5000); await sleep(200);
  const st2 = allStorage(w);
  const s2 = JSON.parse(JSON.stringify(st2));
  b = open(s2); ({ w, d } = b); await sleep(1200);
  ok(!paycheckShown(d), 'due salary: not asked while locked');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v154: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
}

require('./suite').runSuite('pin_privacy', [
  { name: 'privacy', run: part_privacy, weight: 16 },
  { name: 'reveal', run: part_reveal, weight: 8 },
  { name: 'personal', run: part_personal, weight: 35 },
  { name: 'pinlearn', run: part_pinlearn, weight: 11 },
  { name: 'round24', run: part_round24, weight: 3 },
  { name: 'round36', run: part_round36, weight: 11 },
  { name: 'v152', run: part_v152, weight: 16 },
  { name: 'v153', run: part_v153, weight: 6 },
  { name: 'v154', run: part_v154, weight: 11 }
]);
