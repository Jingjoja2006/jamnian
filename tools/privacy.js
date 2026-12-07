// JamNian dev tool (not needed on the phone). Hide-all-amounts mode and PIN lock. Usage: node privacy.js
const { boot, sleep, readState, allStorage, until, pinIdle, lockIdle } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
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

(async () => {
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
