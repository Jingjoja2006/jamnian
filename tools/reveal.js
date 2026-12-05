// JamNian dev tool (not needed on the phone). Hide amounts instantly; showing them again needs the PIN. Usage: node reveal.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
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

(async () => {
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
  d.getElementById('pinRecoveryIdInput').value = '1234567890121'; d.getElementById('pinRecoveryBirthInput').value = '1990-05-20';
  fire(w, d.getElementById('pinForm'), 'submit'); await sleep(40);
  ok(!!w.localStorage.getItem('jamnian_pin_v1'), 'PIN set');

  // ---------- with PIN ----------
  d.getElementById('privacyToggleBtn').click(); await sleep(40);
  ok(st(w).privacyMode === true && !d.documentElement.classList.contains('pin-locked'), 'hide: instant, no PIN asked');
  d.getElementById('privacyToggleBtn').click(); await sleep(40);
  ok(d.documentElement.classList.contains('pin-locked') && st(w).privacyMode === true, 'show: PIN screen first, amounts still hidden');
  ok(/แสดงยอดเงิน/.test(d.getElementById('pinLockHint').textContent) && d.getElementById('pinCancelBtn').style.display !== 'none', 'PIN screen says why, and can be cancelled');
  ok(d.getElementById('pinForgetBtn').style.visibility === 'hidden', '"ลืม PIN" not offered for showing amounts');
  d.getElementById('pinCancelBtn').click(); await sleep(30);
  ok(!d.documentElement.classList.contains('pin-locked') && st(w).privacyMode === true && !/1,234/.test(visible(d)), 'cancel: back to the app, still hidden');
  d.getElementById('privacyToggleBtn').click(); await sleep(30);
  ['1', '1', '2', '2', '3', '3'].forEach(k => d.querySelector(`[data-pin-key="${k}"]`).click()); await sleep(20);
  ok(d.documentElement.classList.contains('pin-locked') && st(w).privacyMode === true, 'wrong PIN: still hidden');
  ['2', '5', '8', '0', '1', '3'].forEach(k => d.querySelector(`[data-pin-key="${k}"]`).click()); await sleep(40);
  ok(!d.documentElement.classList.contains('pin-locked') && st(w).privacyMode === false && /1,234/.test(visible(d)), 'right PIN: amounts shown');

  // the switch is no longer in settings: the header 👁 is the only control
  ok(!d.getElementById('privacyModeToggle'), 'no hide switch in settings');
  d.getElementById('privacyToggleBtn').click(); await sleep(30);
  ok(st(w).privacyMode === true, 'header button hides instantly');
  d.getElementById('privacyToggleBtn').click(); await sleep(30);
  ok(d.documentElement.classList.contains('pin-locked') && st(w).privacyMode === true, 'showing again asks the PIN');
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(20);
  ok(!d.documentElement.classList.contains('pin-locked') && st(w).privacyMode === true, 'Escape cancels too');

  // reopening the app: normal lock first (not the "show amounts" screen)
  b = boot(FILE, { beforeParse: freeze('2026-06-12'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(st(w)), jamnian_pin_v1: w.localStorage.getItem('jamnian_pin_v1'), jamnian_pin_recovery_v1: w.localStorage.getItem('jamnian_pin_recovery_v1') } });
  await sleep(450);
  ({ w, d } = b);
  ok(/เปิดแอป/.test(d.getElementById('pinLockHint').textContent) && d.getElementById('pinCancelBtn').style.display === 'none' && d.getElementById('pinForgetBtn').style.visibility !== 'hidden', 'opening the app: normal lock, no cancel, "ลืม PIN" available');
  ['2', '5', '8', '0', '1', '3'].forEach(k => d.querySelector(`[data-pin-key="${k}"]`).click()); await sleep(40);
  ok(!d.documentElement.classList.contains('pin-locked') && st(w).privacyMode === true, 'unlocking the app keeps amounts hidden');

  // look: same colours as the app
  const scr = d.getElementById('pinLockScreen');
  ok(scr.classList.contains('bg-canvas') && !scr.classList.contains('bg-obsidian') && d.getElementById('pinKeypadPanel').classList.contains('bg-white'), 'PIN screen uses the app background and a white card');
  ok(/^data:image\/png;base64,/.test(d.getElementById('pinLockLogo').getAttribute('src') || ''), 'app logo on the PIN screen');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
