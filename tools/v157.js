// JamNian dev tool (not needed on the phone). Version 1.57 security fixes:
// a plain (old) backup cannot set a PIN; the holiday feed address is not taken from a file; files over 20 MB and
// oversized fields are refused or cut; an encrypted backup asking for absurd PIN rounds is refused; wrong PIN tries
// survive closing the app and the wait grows; a holiday feed over 1 MB is refused; security updates install by
// themselves (service worker reports the minimum safe version); backups warn to keep the file private.
// Usage: node v157.js
const fs = require('fs');
const path = require('path');
const { boot, sleep, allStorage } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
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

(async () => {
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
  const gen = fs.readFileSync(path.join(__dirname, 'build_pwa.js'), 'utf8');
  ok(/minSafe: MIN_SAFE/.test(gen) && /event\.source\.type !== 'window'/.test(gen), 'service worker template: minSafe + source check');
  const swFile = [path.join(__dirname, '..', 'pwa', 'sw.js'), path.join(__dirname, '..', 'sw.js')].find(p => fs.existsSync(p));
  if (swFile && /MIN_SAFE/.test(fs.readFileSync(swFile, 'utf8'))) ok(/const MIN_SAFE = '1\.\d+'/.test(fs.readFileSync(swFile, 'utf8')), 'built sw.js has MIN_SAFE');
  ok(/versionLess\(APP_VERSION, minSafe\)/.test(html), 'page updates by itself when below the minimum safe version');

  // ---------- 7. no personal paths in the published tools ----------
  const toolFiles = fs.readdirSync(__dirname).filter(f => /\.js$/.test(f));
  const withPath = toolFiles.filter(f => /C:\/Users\//i.test(fs.readFileSync(path.join(__dirname, f), 'utf8')));
  ok(withPath.length === 0, 'no personal Windows user paths in tools: ' + withPath.join(', '));

  console.log((failN ? 'FAILED' : 'OK') + ' v157: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
