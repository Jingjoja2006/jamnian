// JamNian dev tool (not needed on the phone). PIN recovery with ID last 4 digits, keyword learning, food words. Usage: node pinlearn.js
const { boot, sleep, readState, allStorage, until, pinIdle, lockIdle } = require('./harness');
const crypto = require('crypto');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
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

(async () => {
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
