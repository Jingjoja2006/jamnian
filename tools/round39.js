// JamNian dev tool (not needed on the phone). Round 39: restore can merge (nothing lost), backup card on home, install help, Google Drive card.
// Usage: node round39.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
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

(async () => {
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

  // ---------- 3. home backup card ----------
  b = await open(base({}));
  ok(b.d.getElementById('homeBackupCard').style.display === 'none', 'no entries: no backup card');
  b = await open(base({ transactions: [tx('a', '2026-12-01', 'ข้าว', 50)], unsavedChangesCount: 1, everExported: false }));
  ({ w, d } = b);
  let card = d.getElementById('homeBackupCard');
  ok(card.style.display === 'flex' && /ยังไม่เคยสำรองข้อมูล/.test(T(card)) && /rose/.test(card.className), 'never backed up: red card: ' + T(card));
  b = await open(base({ transactions: [tx('a', '2026-12-01', 'ข้าว', 50)], unsavedChangesCount: 4, everExported: true, lastVaultExportDate: '2026-12-10' }));
  card = b.d.getElementById('homeBackupCard');
  ok(/สำรองล่าสุด 5 วันก่อน/.test(T(card)) && /มีรายการใหม่ 4 รายการ/.test(T(card)) && /amber/.test(card.className), '5 days: yellow card: ' + T(card));
  b = await open(base({ transactions: [tx('a', '2026-12-01', 'ข้าว', 50)], unsavedChangesCount: 2, everExported: true, lastVaultExportDate: '2026-12-15' }));
  card = b.d.getElementById('homeBackupCard');
  ok(/สำรองล่าสุด วันนี้/.test(T(card)) && /emerald/.test(card.className), 'today: green card');
  b = await open(base({ transactions: [tx('a', '2026-12-01', 'ข้าว', 50)], unsavedChangesCount: 0, everExported: true, lastVaultExportDate: '2026-12-14' }));
  ok(b.d.getElementById('homeBackupCard').style.display === 'none', 'everything backed up: no card');

  // ---------- 4. Google Drive card and install help ----------
  ({ w, d } = b);
  // the test page is a https address, like the real web app: Drive can be connected
  ok(/ทุกครั้งที่บันทึก แอปจะสำรองให้เอง/.test(T(d.getElementById('driveStatusText'))) && d.getElementById('driveConnectBtn').style.display !== 'none' && d.getElementById('driveConnectedBtns').style.display === 'none', 'Drive card offers "Connect": ' + T(d.getElementById('driveStatusText')));
  ok(d.getElementById('wizardDriveRestoreBtn').style.display !== 'none', 'welcome screen offers "Get data from Google Drive"');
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
  ok(/Last backup 5 days ago/.test(T(d.getElementById('homeBackupCard'))) && /4 new entries/.test(T(d.getElementById('homeBackupCard'))) && /Back up/.test(T(d.getElementById('homeBackupBtn'))), 'English card: ' + T(d.getElementById('homeBackupCard')));
  ok(/Automatic backup to Google Drive/.test(T(d.getElementById('driveCard'))), 'English Drive card');
  await pick(b, backupFile);
  ok(/How do you want to restore\?/.test(T(d.getElementById('restoreChoiceModal'))) && /Combine with the data on this phone/.test(T(d.getElementById('restoreMergeBtn'))), 'English restore choice');
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));

  console.log(`round39: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
