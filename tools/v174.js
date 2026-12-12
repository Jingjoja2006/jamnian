// JamNian dev tool (not needed on the phone). Version 1.74:
// - the mood legend: one row per level with the owner's words (1.75: คล่องตัว, เพียงพอ, เริ่มตึงมือ, ตึงมือ, ขาดดุล)
// - backup reminders only in จำเนียรบอก: no card or line on Home; the alert's button opens Settings → Backup
// - 1.75: the backup reminder comes every day from the first open (no 08:00 wait) while anything is not backed up
// - 1.77: only once a day: decided at the first open of the day; entries added later that day bring nothing
// - 1.78: backup / restore messages no longer stay on the Excel card in Reports (toast only)
// Usage: node v174.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, amount) => ({ id, date, note: 'ข้าว', amount, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  // vaultInitialized: the "restore from an old phone?" welcome banner is about restoring, not a backup reminder
  vaultInitialized: true, planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false },
  budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [tx('a', '2026-12-15', 120)], favorites: [] }, o);
async function open(state) {
  const b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, state.lang === 'en' ? { jamnian_lang_v1: 'en' } : {}) });
  await sleep(550);
  const pp = b.d.getElementById('paycheckPromptModal'); if (pp) pp.style.display = 'none';
  return b;
}

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  ok(Number((html.match(/var APP_VERSION = '1\.(\d+)'/) || [])[1]) >= 74, 'APP_VERSION >= 1.74');

  // ---------- 1. mood legend words ----------
  let b = await open(base({}));
  let { w, d } = b;
  d.getElementById('todayPctBadge').click(); await sleep(40);
  const rows = [...d.querySelectorAll('#todayMoodLegend .mood-cell')];
  ok(rows.map(r => T(r.querySelector('.mood-word'))).join(',') === 'คล่องตัว,เพียงพอ,เริ่มตึงมือ,ตึงมือ,ขาดดุล', 'Thai words: ' + rows.map(r => T(r.querySelector('.mood-word'))).join(','));
  ok(rows.map(r => T(r.firstElementChild)).join('') === '😊🙂😐😬😭', 'faces unchanged');
  ok(rows.map(r => T(r.querySelector('.mood-range'))).join(',') === '0–49%,50–69%,70–84%,85–99%,100%+', 'ranges: ' + rows.map(r => T(r.querySelector('.mood-range'))).join(','));
  ok(rows[0].classList.contains('mood-now') && rows[0].getAttribute('aria-label') === 'คล่องตัว 0–49% (ตอนนี้)', 'level now outlined, read aloud with "(ตอนนี้)": ' + rows[0].getAttribute('aria-label'));
  b = await open(base({ lang: 'en' }));
  b.d.getElementById('todayPctBadge').click(); await sleep(40);
  const en = [...b.d.querySelectorAll('#todayMoodLegend .mood-word')].map(T).join(',');
  ok(en === 'Comfortable,Sufficient,Getting tight,Tight,Deficit' && !/[ก-๛]/.test(T(b.d.getElementById('todayMoodLegend'))), 'English words: ' + en);

  // ---------- 2. backup: no reminder on Home; จำเนียรบอก opens Settings → Backup ----------
  b = await open(base({ everExported: true, lastVaultExportDate: '2026-11-01', unsavedChangesCount: 12 }));
  ({ w, d } = b);
  // visible Home text only: the hidden #homeBackupStatus keeps its text for Settings, and hidden parts are not seen
  const home = d.getElementById('screen-chat').cloneNode(true);
  home.querySelectorAll('#homeBackupStatus, [style*="display: none"], [style*="display:none"], [hidden]').forEach(x => x.remove());
  ok(!d.getElementById('homeBackupCard') && d.getElementById('homeBackupStatus').style.display === 'none', 'Home: no backup card, the last-backup line hidden');
  ok(!/สำรองข้อมูลแล้วหรือยัง|สำรองล่าสุด|ยังไม่เคยสำรอง/.test(T(home)), 'Home text has no backup reminder: ' + (T(home).match(/.{0,20}สำรอง.{0,20}/) || [''])[0]);
  w.openNotificationCenterModal(); await sleep(40);
  const items = [...d.querySelectorAll('#notificationListContainer [data-n-act]')];
  const bkBtn = items.find(x => /ไปหน้าสำรองข้อมูล/.test(T(x)));
  ok(!!bkBtn && /สำรอง/.test(T(d.getElementById('notificationListContainer'))), 'จำเนียรบอก has the backup alert with "ไปหน้าสำรองข้อมูล": ' + items.map(T).join(' | '));
  if (bkBtn) bkBtn.click();
  await sleep(80);
  ok(d.getElementById('screen-settings').classList.contains('active') && d.querySelector('details[data-section="backup"]').open, 'tap: Settings → Backup opens');
  ok(d.getElementById('notificationCenterModal').style.display !== 'flex', 'จำเนียรบอก closes');
  ok(!/kind: 'export'/.test(html), 'no alert backs up straight away any more');
  // never backed up (the alert starts at 10 entries)
  b = await open(base({ everExported: false, lastVaultExportDate: '', unsavedChangesCount: 10,
    transactions: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'].map(day => tx('n' + day, '2026-12-' + day, 50)) }));
  b.w.openNotificationCenterModal(); await sleep(40);
  ok([...b.d.querySelectorAll('#notificationListContainer [data-n-act]')].some(x => /ไปหน้าสำรองข้อมูล/.test(T(x))), 'never backed up: the alert also goes to Backup');
  // 1.75: daily reminder from the first open of the day (any hour) when anything is not backed up
  const bkTitles = bb => [...bb.d.querySelectorAll('#notificationListContainer')].map(T).join(' ');
  const early = iso => w0 => { const Real = w0.Date; const F = new Real(iso).getTime(); w0.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; };
  b = boot(FILE, { beforeParse: early('2026-12-15T06:30:00'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({ everExported: true, lastVaultExportDate: '2026-12-14', unsavedChangesCount: 1 })) } });
  await sleep(550); b.w.openNotificationCenterModal(); await sleep(40);
  ok(/มีรายการใหม่ 1 รายการ ยังไม่ได้สำรอง/.test(bkTitles(b)), '1 new entry, 06:30: reminder shown (no 08:00 wait): ' + bkTitles(b));
  ok(/`backup_\$\{todayStr\}`/.test(html), 'one key per day: a reminder read today comes back tomorrow');
  const saved = bb => JSON.parse(bb.w.localStorage.getItem('jamnian_v5_clean') || 'null') || {};
  ok(saved(b).backupRemindDay === '2026-12-15' && saved(b).backupRemindDue === true, 'decided at the first open and kept: ' + saved(b).backupRemindDay);
  // 1.77: only once a day. Backed up with nothing new at the first open: new entries later that day bring nothing
  const addEntry = async bb => {
    const inp = bb.d.getElementById('chatInput');
    inp.value = 'ข้าว 30'; inp.dispatchEvent(new bb.w.Event('input', { bubbles: true }));
    bb.d.getElementById('chatEntryForm').dispatchEvent(new bb.w.Event('submit', { bubbles: true, cancelable: true }));
    await sleep(300);
  };
  b = await open(base({ everExported: true, lastVaultExportDate: '2026-12-14', unsavedChangesCount: 0 }));
  await addEntry(b); await addEntry(b);
  b.w.openNotificationCenterModal(); await sleep(40);
  ok(saved(b).unsavedChangesCount >= 2 && !/สำรอง/.test(bkTitles(b)), 'entries added after the first open: no reminder today: ' + saved(b).unsavedChangesCount + ' ' + bkTitles(b));
  // the next day's first open: the 2 entries are not backed up, so the reminder comes
  b = await open(base({ everExported: true, lastVaultExportDate: '2026-12-14', unsavedChangesCount: 2, backupRemindDay: '2026-12-14', backupRemindDue: false }));
  b.w.openNotificationCenterModal(); await sleep(40);
  ok(/มีรายการใหม่ 2 รายการ ยังไม่ได้สำรอง/.test(bkTitles(b)), 'next day, first open: reminder: ' + bkTitles(b));
  // decided earlier today with nothing to say: reopening later the same day still brings nothing
  b = await open(base({ everExported: true, lastVaultExportDate: '2026-12-14', unsavedChangesCount: 5, backupRemindDay: '2026-12-15', backupRemindDue: false }));
  b.w.openNotificationCenterModal(); await sleep(40);
  ok(!/สำรอง/.test(bkTitles(b)), 'reopened the same day: still no reminder: ' + bkTitles(b));
  ok(!/alertMessages\.push\(`💾/.test(html), 'Home banner has no backup reminder');
  // backing up clears it until tomorrow
  ok(/state\.lastVaultExportDate = todayStr;\s*state\.backupRemindDay = todayStr; state\.backupRemindDue = false;/.test(html), 'backup clears the reminder for the rest of the day');
  b = await open(base({ everExported: true, lastVaultExportDate: '2026-12-15', unsavedChangesCount: 0 }));
  b.w.openNotificationCenterModal(); await sleep(40);
  ok(!/สำรอง/.test(bkTitles(b)), 'backed up, nothing new: no reminder: ' + bkTitles(b));
  b = await open(base({ everExported: false, lastVaultExportDate: '', unsavedChangesCount: 1 }));
  b.w.openNotificationCenterModal(); await sleep(40);
  ok(/ยังไม่เคยสำรองข้อมูลเลย/.test(bkTitles(b)), 'never backed up, 1 entry: reminder shown: ' + bkTitles(b));
  // 1.78: the Excel card's line in Reports shows only Excel / CSV results and hides itself after 10 s
  ok(!/showPortabilityNotice\('(สำรอง|ยกเลิกแล้ว ยังไม่ได้สำรอง|ไฟล์ใหญ่เกินไป|รูปแบบไฟล์ฐานข้อมูล|ไม่สามารถอ่านไฟล์ JSON)/.test(html) && !/showPortabilityNotice\(msg/.test(html), 'backup / restore messages no longer go to the Excel card');
  ok(/portabilityHideTimer = setTimeout\([^\n]+, 10000\)/.test(html), 'the Excel card line hides itself after 10 seconds');
  ok(/showPortabilityNotice\(tr\(`ส่งออก Excel แล้ว/.test(html), 'Excel results still shown on the card (bugfix.js checks the cancel message)');
  // English
  b = await open(base({ lang: 'en', everExported: true, lastVaultExportDate: '2026-11-01', unsavedChangesCount: 12 }));
  b.w.openNotificationCenterModal(); await sleep(60);
  ok([...b.d.querySelectorAll('#notificationListContainer [data-n-act]')].some(x => T(x) === 'Open Backup'), 'English button: Open Backup');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v174: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack || e); process.exit(2); });
