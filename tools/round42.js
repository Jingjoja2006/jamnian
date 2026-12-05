// JamNian dev tool (not needed on the phone). Round 42: no Google Drive; morning backup reminder (8:00) that goes away
// once backed up; tap outside the edit window to cancel; "More options" hidden in simple mode; on/off switch with a word.
// Usage: node round42.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true }));
function freeze(iso, hour) { return w => { const Real = w.Date; const F = new Real(iso + 'T' + hour + ':00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const tx = (id, date) => ({ id, date, note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true, firstBackupTipShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [tx('a', '2026-12-14')], favorites: [], unsavedChangesCount: 3, everExported: true, lastVaultExportDate: '2026-12-12' }, o);
async function open(state, hour, extra, beforeParse) {
  const b = boot(FILE, { beforeParse: w => { freeze('2026-12-15', hour || '10:00')(w); if (beforeParse) beforeParse(w); }, storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra || {}) });
  await sleep(600);
  return b;
}
const shown = d => d.getElementById('homeBackupCard').style.display === 'flex';

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  // ---------- 1. no Google Drive ----------
  ok(!/Google Drive/.test(html.replace(/Google Drive backup was removed|\/Google Drive\/\.test/g, '')) && !/accounts\.google\.com|googleapis\.com\/upload/.test(html), 'no Google Drive backup left');
  let b = await open(base({ drive: { connected: true, lastAt: 5 } }));
  let { w, d } = b;
  ok(!d.getElementById('driveCard') && !d.getElementById('wizardDriveRestoreBtn') && !('drive' in st(w)), 'no Drive card or button; old Drive data dropped');

  // ---------- 2. History: no "back up in Settings" line ----------
  ok(!/สำรองหรือกู้คืนข้อมูลได้ที่/.test(T(d.getElementById('screen-list'))), 'History: backup hint removed');

  // ---------- 3. backup card ----------
  const card = d.getElementById('homeBackupCard');
  ok(shown(d) && T(d.getElementById('homeBackupTitle')) === 'วันนี้คุณสำรองข้อมูลแล้วหรือยัง?' && !/💾/.test(T(d.getElementById('homeBackupTitle'))), 'one question as the title, no second 💾: ' + T(card));
  ok((T(card).match(/💾/g) || []).length === 1, 'only one 💾 on the card');
  ok(/สำรองล่าสุด 3 วันก่อน • มีรายการใหม่ 3 รายการ/.test(T(d.getElementById('homeBackupSub'))), 'small line: ' + T(d.getElementById('homeBackupSub')));
  b = await open(base({}), '07:30');
  ok(!shown(b.d), 'before 8:00: no card yet');
  b = await open(base({}), '08:00');
  ok(shown(b.d), 'from 8:00: card shown');
  b = await open(base({ lastVaultExportDate: '2026-12-15', unsavedChangesCount: 5 }));
  ok(!shown(b.d), 'already backed up today: no card (even with new entries)');
  b = await open(base({ everExported: false, lastVaultExportDate: '' }));
  ok(shown(b.d) && /rose/.test(b.d.getElementById('homeBackupCard').className) && /ยังไม่เคยสำรองข้อมูล/.test(T(b.d.getElementById('homeBackupSub'))), 'never backed up: red card');
  // backing up hides it at once
  b = await open(base({}), '10:00', {}, win => {
    win.File = function (parts, name) { this.name = name; };
    Object.defineProperty(win.navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(win.navigator, 'share', { value: () => Promise.resolve(), configurable: true });
  });
  ({ w, d } = b);
  ok(shown(d), 'card shown before the backup');
  d.getElementById('homeBackupBtn').click(); await sleep(150);
  ok(!shown(d) && st(w).lastVaultExportDate === '2026-12-15', 'tap Back up: card gone right away (no reopening needed)');
  // English
  b = await open(base({ lang: 'en' }), '10:00', { jamnian_lang_v1: 'en' });
  ok(/Have you backed up today\?/.test(T(b.d.getElementById('homeBackupTitle'))) && /Last backup 3 days ago • 3 new entries/.test(T(b.d.getElementById('homeBackupSub'))), 'English card: ' + T(b.d.getElementById('homeBackupCard')));
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 4. edit window: tap outside = cancel ----------
  b = await open(base({}));
  ({ w, d } = b);
  w.openEditModal('a'); await sleep(40);
  const modal = d.getElementById('editModal');
  ok(modal.style.display === 'flex', 'edit window open');
  d.getElementById('editTxNote').value = 'changed';
  fire(w, modal.firstElementChild, 'pointerdown'); modal.firstElementChild.click(); await sleep(20);
  ok(modal.style.display === 'flex', 'tap inside the window: stays open');
  fire(w, modal, 'pointerdown'); modal.click(); await sleep(20);
  ok(modal.style.display === 'none' && st(w).transactions[0].note === 'ข้าว', 'tap outside: closed, nothing saved');
  w.openEditModal('a'); await sleep(40);
  fire(w, modal.firstElementChild, 'pointerdown'); modal.click(); await sleep(20);
  ok(modal.style.display === 'flex', 'touch starts inside and ends outside: stays open');
  w.closeEditModal();

  // ---------- 5. simple mode hides "More options" ----------
  b = await open(base({ simpleMode: true }), '10:00', { jamnian_simple_v1: '1' });
  ({ w, d } = b);
  const adv = d.getElementById('chatAdvancedDetails');
  ok(adv.classList.contains('adv-only') && d.body.classList.contains('simple-mode') && /body\.simple-mode \.adv-only \{ display: none !important; \}/.test(html), 'simple mode: "More options" is hidden, not just folded');
  ok(d.getElementById('entryDateInput').value === '2026-12-15', 'simple mode: date set to today');
  b = await open(base({ simpleMode: false }));
  ok(!b.d.body.classList.contains('simple-mode') && b.d.getElementById('chatAdvancedDetails').open, 'normal mode: "More options" shown');

  // ---------- 6. switch with a word ----------
  ok(b.d.querySelectorAll('.jn-switch').length >= 2 && b.d.getElementById('simpleModeToggle').nextElementSibling.classList.contains('jn-switch'), 'simple mode uses the new switch');
  ok(/\.jn-switch::before \{ content: 'ปิด';/.test(html) && /input:checked \+ \.jn-switch::before \{ content: 'เปิด';/.test(html) && /html\[lang="en"\] \.jn-switch::before \{ content: 'OFF'; \}/.test(html) && /html\[lang="en"\] input:checked \+ \.jn-switch::before \{ content: 'ON'; \}/.test(html), 'switch says ปิด/เปิด (OFF/ON)');
  ok(/input:checked \+ \.jn-switch \{ background: #C59B47; \}/.test(html) && /html\.theme-dark input:checked \+ \.jn-switch \{ background: #D4AF37; \}/.test(html), 'on = gold, also in dark mode');
  ok(!/peer-checked:bg-gold/.test(html), 'old switch style gone');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log(`round42: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
