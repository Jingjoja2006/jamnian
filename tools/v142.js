// JamNian dev tool (not needed on the phone). Version 1.42: line-icon eye button, "last backup" line at the bottom of home,
// version number 1.xx. Usage: node v142.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
function freeze(iso, hm) { return w => { const Real = w.Date; const F = new Real(iso + 'T' + (hm || '10:00') + ':00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const tx = id => ({ id, date: '2026-12-14', note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true, firstBackupTipShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [tx('a')], favorites: [], unsavedChangesCount: 0, everExported: true, lastVaultExportDate: '2026-12-05' }, o);
async function open(state, extra, beforeParse) {
  const b = boot(FILE, { thaiDates: true, beforeParse: w => { freeze('2026-12-15')(w); if (beforeParse) beforeParse(w); }, storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra || {}) });
  await sleep(600);
  return b;
}

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  // ---------- 1. eye button: line icon, no emoji ----------
  let b = await open(base({}));
  let { w, d } = b;
  const btn = d.getElementById('privacyToggleBtn');
  ok(btn.querySelector('svg.jn-eye') && !/👁|🙈/.test(btn.textContent), 'button shows a line icon, no emoji');
  ok(btn.querySelectorAll('svg path').length === 1 && btn.getAttribute('aria-pressed') === 'false', 'amounts shown: open eye');
  btn.click(); await sleep(60);
  ok(btn.querySelectorAll('svg path').length === 4 && btn.getAttribute('aria-pressed') === 'true' && btn.getAttribute('aria-label') === 'แสดงยอดเงิน', 'amounts hidden: crossed eye, label says "show"');
  ok(!/👁|🙈/.test(html.replace(/\/👁\|🙈\//g, '')), 'no 👁/🙈 left anywhere in the app');
  btn.click(); await sleep(60);

  // ---------- 2. last backup line at the bottom of home ----------
  let line = d.getElementById('homeBackupStatus');
  const home = d.getElementById('screen-chat');
  ok(line && home.contains(line) && home.lastElementChild === line, 'line is the last thing on home');
  // 1.74: the line is hidden on Home (backup reminders are in จำเนียรบอก); its text is still kept up to date
  ok(line.style.display === 'none', 'line hidden on Home (1.74)');
  ok(T(line) === '💾 สำรองล่าสุด 5 ธ.ค. 26 • ✅ ข้อมูลล่าสุดแล้ว' && !line.classList.contains('is-behind'), 'up to date: ' + T(line));
  b = await open(base({ unsavedChangesCount: 3, lastBackupAt: new Date('2026-12-05T20:15:00').getTime() }));
  line = b.d.getElementById('homeBackupStatus');
  ok(T(line) === '💾 สำรองล่าสุด 5 ธ.ค. 26 เวลา 20:15 • มีรายการใหม่ 3 รายการที่ยังไม่ได้สำรอง' && line.classList.contains('is-behind'), 'new entries: orange, with time: ' + T(line));
  b = await open(base({ everExported: false, lastVaultExportDate: '' }));
  ok(/ยังไม่เคยสำรองข้อมูล/.test(T(b.d.getElementById('homeBackupStatus'))), 'never backed up');
  b = await open(base({ transactions: [] }));
  ok(b.d.getElementById('homeBackupStatus').style.display === 'none', 'no entries yet: no line');
  // tapping opens Backup
  b = await open(base({}));
  ({ w, d } = b);
  d.getElementById('homeBackupStatus').click(); await sleep(80);
  ok(d.getElementById('screen-settings').classList.contains('active') && d.querySelector('details[data-section="backup"]').open, 'tap: opens Settings → Backup');
  // after a backup: time shown, up to date
  b = await open(base({ unsavedChangesCount: 2 }), {}, win => {
    win.File = function (parts, name) { this.name = name; };
    Object.defineProperty(win.navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(win.navigator, 'share', { value: () => Promise.resolve(), configurable: true });
  });
  ({ w, d } = b);
  await w.triggerExportVaultJson(false); await sleep(60);
  ok(T(d.getElementById('homeBackupStatus')) === '💾 สำรองล่าสุด 15 ธ.ค. 26 เวลา 10:00 • ✅ ข้อมูลล่าสุดแล้ว' && st(w).lastBackupAt > 0, 'after backing up: updated at once: ' + T(d.getElementById('homeBackupStatus')));
  // English
  b = await open(base({ lang: 'en', dateEra: 'en', unsavedChangesCount: 1 }), { jamnian_lang_v1: 'en' });
  ok(T(b.d.getElementById('homeBackupStatus')) === '💾 Last backup 05-Dec-26 • 1 new entry not backed up', 'English: ' + T(b.d.getElementById('homeBackupStatus')));
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 3. version 1.xx ----------
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && /^1\.\d+$/.test(v) && Number(v.split('.')[1]) >= 42, 'APP_VERSION is 1.xx (>= 1.42): ' + v);
  b = await open(base({}));
  // 1.70: the version is shown only in Settings → About
  ok(!b.d.getElementById('appVersionText') && T(b.d.getElementById('aboutVersionText')) === v, 'version only in About: ' + T(b.d.getElementById('aboutVersionText')));
  b = await open(base({ lang: 'en' }), { jamnian_lang_v1: 'en' });
  ok(T(b.d.getElementById('aboutVersionText')) === v, 'About version in English');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log(`v142: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
