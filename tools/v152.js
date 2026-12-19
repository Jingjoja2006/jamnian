// JamNian dev tool (not needed on the phone). Version 1.52: with a PIN, the saved data and the backup file are encrypted
// (PBKDF2-SHA256 600,000 rounds -> wraps a random AES-GCM data key). No PIN hash and no ID-card recovery remain.
// The test opens the saved bytes itself with Node's Web Crypto, so it checks the real format. Usage: node v152.js
const fs = require('fs');
const path = require('path');
const nodeCrypto = require('crypto');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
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
// the same scheme as src/js/00b_vault.js, written independently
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

(async () => {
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
