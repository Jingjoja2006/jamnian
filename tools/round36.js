// JamNian dev tool (not needed on the phone). Round 36: light vibration on PIN keys; messages at the bottom, tap to close. Usage: node round36.js
const fs = require('fs');
const { boot, sleep, readState, until, pinIdle, lockIdle } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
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

(async () => {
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
