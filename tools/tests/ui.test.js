// JamNian app tests (jsdom): UI, layout, settings and levels
// Covers: text size, simple mode, today summary, date formats, Settings sections, the 1.70 UX and layout fixes, level / EXP / share card
// Merged from the old files: ui.js, datefmt.js, v170.js, v200.js.
// Each part below is one old test body, unchanged, in its own function (own variables, own counters).
// Usage: node tools/tests/ui.test.js [k/n | part name]   (k/n = share k of n, parts dealt out by weight; see suite.js)
// Output: each part prints its own "N passed, M failed" line; the last line is "suite ui: P parts, N passed, M failed".

// ==================== part: ui (was ui.js) ====================
async function part_ui() {
const fs = require('fs');
const { boot, sleep } = require('./harness');
const FILE = 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const pad = n => String(n).padStart(2, '0');
const ds = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
const chat = (w, d, text) => { const i = d.getElementById('chatInput'); i.value = text; fire(w, i, 'input'); fire(w, d.getElementById('chatEntryForm'), 'submit'); };
const mk = (date, amount, id) => ({ id, date, note: 'กาแฟ', amount, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });

await (async () => {
  const src = fs.readFileSync(FILE, 'utf8');
  const bodyHtml = src.slice(src.indexOf('<body'));
  ok(!/text-\[(9|10|11)px\]/.test(src), 'no text smaller than 12px');
  ok(!/ตู้เซฟ/.test(src), 'jargon "ตู้เซฟ" removed from UI');
  ok(!/Welcome Wizard|\(Reset\)/.test(bodyHtml), 'English jargon labels removed');
  ok(!/ไฟล์ไฟล์|สำรองข้อมูลสำรอง/.test(src), 'no doubled wording after replacements');
  ok(!/text-neutral-400/.test(bodyHtml.slice(0, bodyHtml.indexOf('<!-- CARD 1')) ), 'no low-contrast neutral-400 text before the dark cards');

  let { w, d, errors } = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true' } });
  await sleep(600);
  ok(errors.length === 0, 'boots clean: ' + JSON.stringify(errors));

  // ---- text size ----
  ok(d.documentElement.getAttribute('data-scale') === 'normal', 'default scale normal');
  d.querySelector('#screen-settings .ui-scale-btn[data-scale="large"]').click();
  await sleep(50);
  ok(d.documentElement.getAttribute('data-scale') === 'large' && st(w).uiScale === 'large', 'scale -> large and saved');
  ok(!d.getElementById('fontSizeBtn'), 'no text-size button in the header (set in Settings)');
  d.querySelector('#screen-settings .ui-scale-btn[data-scale="normal"]').click(); await sleep(30);
  ok(d.documentElement.getAttribute('data-scale') === 'normal', 'settings button back to normal');
  d.querySelector('.ui-scale-btn[data-scale="xlarge"]').click(); await sleep(30);
  const saved = w.localStorage.getItem('jamnian_v5_clean');
  let b2 = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: saved } });
  await sleep(500);
  ok(b2.d.documentElement.getAttribute('data-scale') === 'xlarge', 'scale restored after reload');
  ok(b2.d.querySelector('#screen-settings .ui-scale-btn[data-scale="xlarge"]').classList.contains('active'), 'active button highlighted');
  ok(/ใหญ่มาก/.test(b2.d.getElementById('settingsSummary-display').textContent), 'summary shows size: ' + b2.d.getElementById('settingsSummary-display').textContent);

  // ---- wizard has the size buttons ----
  const bw = boot(FILE);
  await sleep(500);
  const wbtn = bw.d.querySelector('#setupWizard .ui-scale-btn[data-scale="large"]');
  ok(!!wbtn, 'wizard size buttons exist');
  wbtn.click(); await sleep(30);
  ok(bw.d.documentElement.getAttribute('data-scale') === 'large', 'wizard size button works');

  // ---- simple mode ----
  ({ w, d, errors } = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true' } }));
  await sleep(500);
  const adv = d.getElementById('chatAdvancedDetails');
  ok(adv.open === true, 'advanced options open in normal mode');
  const tog = d.getElementById('simpleModeToggle'); tog.checked = true; fire(w, tog, 'change'); await sleep(30);
  ok(d.body.classList.contains('simple-mode') && adv.open === false && st(w).simpleMode === true, 'simple mode: class set, advanced collapsed, saved');
  tog.checked = false; fire(w, tog, 'change'); await sleep(30);
  ok(!d.body.classList.contains('simple-mode') && adv.open === true, 'simple mode off restores');

  // ---- today summary ----
  ok(/วันนี้ใช้ไป ฿0\.00/.test(d.getElementById('todaySummaryMain').textContent), 'summary starts at 0: ' + d.getElementById('todaySummaryMain').textContent);
  chat(w, d, 'กาแฟ 65'); await sleep(80);
  ok(/วันนี้ใช้ไป ฿65\.00/.test(d.getElementById('todaySummaryMain').textContent), 'summary updates: ' + d.getElementById('todaySummaryMain').textContent);
  ok(/ตั้งงบในหน้าตั้งค่า/.test(d.getElementById('todaySummarySub').textContent), 'no budget yet: invites to set one: ' + d.getElementById('todaySummarySub').textContent);
  const bAmt = d.getElementById('budgetAmountInput'); bAmt.value = '10000'; fire(w, bAmt, 'input'); fire(w, bAmt, 'change'); await sleep(60);
  ok(/ใช้ได้อีก/.test(d.getElementById('todaySummarySub').textContent), 'daily allowance sentence after setting a budget: ' + d.getElementById('todaySummarySub').textContent);
  // 1.70: the "days in a row" streak is gone (replaced by the average per day and no-spend days, tested in v170.js)
  ok(!/บันทึกต่อเนื่อง|บันทึกวันนี้แล้ว/.test(d.getElementById('screen-chat').textContent), 'no streak text on Home');

  // ---- goal ----
  ({ w, d, errors } = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true' } }));
  await sleep(500);
  ok(d.getElementById('todaySummaryGoals').style.display === 'none', 'goal hidden by default');
  d.getElementById('goalNameInput').value = 'ซื้อโทรศัพท์'; d.getElementById('goalTargetInput').value = '5000';
  d.getElementById('goalForm').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true })); await sleep(60);
  ok(st(w).goals.length === 1 && st(w).goals[0].target === 5000 && st(w).goals[0].name === 'ซื้อโทรศัพท์', 'goal saved');
  ok(d.getElementById('todaySummaryGoals').style.display === 'block', 'goal bar visible');
  chat(w, d, 'ออมเงิน 500'); await sleep(100);
  ok(/10%/.test(d.getElementById('todaySummaryGoals').textContent) && d.querySelector('#todaySummaryGoals [role=progressbar] div').style.width === '10%', 'goal progress 10%: ' + d.getElementById('todaySummaryGoals').textContent);
  ok(/ซื้อโทรศัพท์/.test(d.getElementById('settingsSummary-goal').textContent), 'goal summary: ' + d.getElementById('settingsSummary-goal').textContent);
  d.querySelector('[data-goal-delete]').click(); await sleep(30);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(50);
  ok(d.getElementById('todaySummaryGoals').style.display === 'none', 'goal cleared');
  d.getElementById('goalForm').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true }));
  ok(true, 'save with empty goal does not throw');
  // no change -> no dialog
  chat(w, d, 'น้ำ 10'); await sleep(60);
  const t3 = st(w).transactions.find(t => t.amount === 10);
  w.openEditModal(t3.id);
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(40);
  ok(d.getElementById('actionConfirmModal').style.display === 'none' && d.getElementById('editModal').style.display === 'none', 'no changes: no confirm dialog, form just closes');
  // delete asks too, Escape cancels
  w.openEditModal(t3.id); w.deleteActiveTransaction(); await sleep(40);
  ok(d.getElementById('actionConfirmModal').style.display === 'flex' && /ลบ/.test(d.getElementById('actionConfirmTitle').textContent), 'delete dialog shown');
  ok(/น้ำ/.test(d.getElementById('actionConfirmMessage').textContent) && /฿10\.00/.test(d.getElementById('actionConfirmMessage').textContent), 'delete dialog names the item');
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(30);
  ok(d.getElementById('actionConfirmModal').style.display === 'none' && st(w).transactions.some(t => t.id === t3.id), 'Escape cancels delete');
  d.getElementById('editModal').style.display = 'none';

  // ---- edit without typing, with undo ----
  chat(w, d, 'ข้าว 40'); await sleep(60);
  const tx = st(w).transactions.find(t => t.amount === 40);
  w.openEditModal(tx.id);
  d.getElementById('editTxAmount').value = '45';
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(60);
  const cm = d.getElementById('actionConfirmModal');
  ok(cm.style.display === 'flex', 'edit asks for confirmation');
  ok(st(w).transactions.find(t => t.id === tx.id).amount === 40, 'nothing saved before confirming');
  ok(/จำนวนเงิน: ฿40\.00 → ฿45\.00/.test(d.getElementById('actionConfirmMessage').textContent), 'dialog lists the change: ' + d.getElementById('actionConfirmMessage').textContent);
  ok(/ยืนยันที่จะบันทึกการแก้ไข/.test(d.getElementById('actionConfirmTitle').textContent), 'dialog title asks to confirm save');
  d.getElementById('actionConfirmCancelBtn').click(); await sleep(30);
  ok(cm.style.display === 'none' && st(w).transactions.find(t => t.id === tx.id).amount === 40 && d.getElementById('editModal').style.display === 'flex', 'cancel keeps the edit form open and data unchanged');
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(60);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  ok(st(w).transactions.find(t => t.id === tx.id).amount === 45, 'confirmed edit saved');
  ok(d.getElementById('editModal').style.display === 'none', 'edit form closes after saving');
  d.getElementById('toastActionBtn').click(); await sleep(60);
  ok(st(w).transactions.find(t => t.id === tx.id).amount === 40, 'undo restores previous amount');
  // learning + undo
  chat(w, d, 'ขนมปังกรอบ 30'); await sleep(60);
  const tx2 = st(w).transactions.find(t => t.amount === 30);
  w.openEditModal(tx2.id);
  d.getElementById('editTxTag').value = 'shopping';
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(60);
  ok(/หมวดหมู่:/.test(d.getElementById('actionConfirmMessage').textContent), 'dialog lists the category change');
  d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  ok(st(w).tags.find(t => t.id === 'shopping').keywords.includes('ขนมปังกรอบ'), 'keyword learned from edit');
  d.getElementById('toastActionBtn').click(); await sleep(60);
  ok(!st(w).tags.find(t => t.id === 'shopping').keywords.includes('ขนมปังกรอบ') && st(w).transactions.find(t => t.id === tx2.id).tagId !== 'shopping', 'undo also removes the learned keyword');

  // ---- accessibility ----
  const btns = [...d.querySelectorAll('button')];
  const unnamed = btns.filter(b => !/[ก-๙A-Za-z0-9]/.test(b.textContent || '') && !b.getAttribute('aria-label'));
  ok(unnamed.length === 0, 'every button has a name (' + unnamed.length + ' unnamed)');
  const nums = [...d.querySelectorAll('input[type="number"]')];
  ok(nums.length > 0 && nums.every(i => i.getAttribute('inputmode')), `all ${nums.length} number inputs have inputmode`);
  ok(d.getElementById('editModal').getAttribute('role') === 'dialog' && d.getElementById('toastNotification').getAttribute('aria-live') === 'polite', 'dialog/toast roles set');
  ok(d.getElementById('startDayDummy') === null, 'sanity');
  ok(errors.length === 0, 'no runtime errors: ' + JSON.stringify(errors));

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
}

// ==================== part: datefmt (was datefmt.js) ====================
async function part_datefmt() {
// JamNian dev tool (not needed on the phone). On-screen dates use dd-MMM-yy / dd-MMM. Usage: node datefmt.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const TODAY = '2026-11-29';
const tx = o => Object.assign({ id: 'x' + Math.random().toString(36).slice(2, 8), date: TODAY, note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
// visible text without form fields (date inputs show the phone's own picker format)
const visible = d => { const c = d.body.cloneNode(true); c.querySelectorAll('script,style,input,select,textarea,option').forEach(e => e.remove()); return c.textContent.replace(/\s+/g, ' '); };
const ISO = /\b\d{4}-\d{2}-\d{2}\b/;
const MMDD = /(^|[^\d-])(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(?![\d-])/;

await (async () => {
  const state = {
    schemaVersion: 7, savedAt: 1, everExported: true, lastVaultExportDate: '2026-11-20', unsavedChangesCount: 3,
    accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
    budget: { amount: 10000, startDay: 25, mode: 'cycleDay', weekendRollback: true, customHolidays: [{ date: '2026-12-25', name: 'หยุดบริษัท' }] },
    transactions: [tx({}), tx({ date: '2026-11-03', amount: 300 }), tx({ date: '2025-12-30', amount: 40 })]
  };
  const b = boot(FILE, { beforeParse: freeze(TODAY), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(500);
  const { w, d } = b;

  // home / budget card
  const label = d.getElementById('budgetPeriodLabel').textContent;
  // 1.73: the card shows the first and the last day of the cycle
  ok(/2\d-Nov-26 – 2\d-Dec-26/.test(label), 'budget cycle label dd-MMM-yy: ' + label);
  ok(/\d{2}-[A-Z][a-z]{2} ~ \d{2}-[A-Z][a-z]{2}/.test(d.getElementById('cashflowCycleTag').textContent), 'cashflow tag dd-MMM: ' + d.getElementById('cashflowCycleTag').textContent);

  // history: daily (short), monthly (short), yearly (full), custom (full)
  w.switchScreen('screen-list'); await sleep(60);
  // 1.67: the list opens on รายวัน; the tap below keeps the daily checks explicit
  d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(60);
  const firstDate = () => d.querySelector('#transactionTableBody td').textContent.trim();
  ok(firstDate() === '29-Nov', 'daily row date dd-MMM: ' + firstDate());
  ok(d.getElementById('activePeriodDescription').textContent === 'วันที่ 29-Nov-26', 'daily period label: ' + d.getElementById('activePeriodDescription').textContent);
  d.querySelector('.period-segment-btn[data-period="monthly"]').click(); await sleep(60);
  ok(d.getElementById('activePeriodDescription').textContent === 'เดือน Nov-26', 'monthly period label: ' + d.getElementById('activePeriodDescription').textContent);
  ok(firstDate() === '29-Nov', 'monthly row date dd-MMM');
  d.querySelector('.period-segment-btn[data-period="yearly"]').click(); await sleep(60);
  ok(firstDate() === '29-Nov-26', 'yearly row date dd-MMM-yy: ' + firstDate());
  d.querySelector('.period-segment-btn[data-period="custom"]').click(); await sleep(60);
  const cs = d.getElementById('historyCustomStart'); cs.value = '2025-12-01'; fire(w, cs, 'change'); await sleep(60);
  // 1.47: "กำหนดช่วง" starts at this pay cycle, so the end is the cycle's last day (24 Dec, earlier when it falls on a weekend)
  ok(/ช่วง: 01-Dec-25 ถึง 2\d-Dec-26/.test(d.getElementById('activePeriodDescription').textContent), 'custom period label: ' + d.getElementById('activePeriodDescription').textContent);
  ok([...d.querySelectorAll('#transactionTableBody tr')].some(r => /30-Dec-25/.test(r.textContent)), 'custom range spanning years shows dd-MMM-yy');

  // edit confirm shows the date change in the new format
  const id = JSON.parse(w.localStorage.getItem('jamnian_v5_clean')).transactions[0].id;
  w.openEditModal(id);
  d.getElementById('editTxDate').value = '2026-11-28';
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(40);
  ok(/วันที่: 29-Nov-26 → 28-Nov-26/.test(d.getElementById('actionConfirmModal').textContent), 'edit confirm date line');
  d.getElementById('actionConfirmCancelBtn').click(); await sleep(20);

  // settings: holidays, backup
  w.switchScreen('screen-settings'); await sleep(60);
  ok(/25-Dec-26/.test(d.getElementById('customHolidaysListContainer').textContent), 'custom holiday chip dd-MMM-yy');
  ok(/สำรองล่าสุด 20-Nov-26/.test(d.getElementById('settingsSummary-backup').textContent), 'backup summary: ' + d.getElementById('settingsSummary-backup').textContent);
  ok(/\d{2}-[A-Z][a-z]{2}-\d{2}/.test(d.getElementById('holidayPlanList').textContent), 'upcoming holidays dd-MMM-yy');

  // salary prompt
  w.openPaycheckPromptModal(); await sleep(30);
  ok(/รอบวันที่ \d{2}-Nov-26 ➔ \d{2}-Dec-26/.test(d.getElementById('paycheckPromptCycleText').textContent), 'salary prompt: ' + d.getElementById('paycheckPromptCycleText').textContent);
  w.closePaycheckPromptModal();

  // stats screen
  w.switchScreen('screen-reports'); await sleep(80);
  ok(!ISO.test(d.getElementById('reportsPeriodBadge').textContent), 'reports badge: ' + d.getElementById('reportsPeriodBadge').textContent);

  // nothing on any screen shows YYYY-MM-DD or MM-DD any more
  for (const scr of ['screen-chat', 'screen-list', 'screen-plan', 'screen-reports', 'screen-settings']) {
    w.switchScreen(scr); await sleep(60);
    d.querySelectorAll('.screen details.settings-section').forEach(x => { x.open = true; });
    const t = visible(d);
    const m1 = t.match(ISO), m2 = t.match(MMDD);
    ok(!m1, scr + ': no YYYY-MM-DD on screen' + (m1 ? ' -> "' + t.slice(Math.max(0, m1.index - 50), m1.index + 20) + '"' : ''));
    ok(!m2, scr + ': no MM-DD on screen' + (m2 ? ' -> "' + t.slice(Math.max(0, m2.index - 50), m2.index + 20) + '"' : ''));
  }
  w.openNotificationCenterModal(); await sleep(40);
  ok(!ISO.test(d.getElementById('notificationListContainer').textContent), 'notifications: no YYYY-MM-DD');

  // exported data keeps ISO dates (sorting in Excel)
  ok(JSON.parse(w.localStorage.getItem('jamnian_v5_clean')).transactions.every(t => /^\d{4}-\d{2}-\d{2}$/.test(t.date)), 'stored dates unchanged (YYYY-MM-DD)');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v170 (was v170.js) ====================
async function part_v170() {
// JamNian dev tool (not needed on the phone). Version 1.70 (also holds the 1.68 money fixes, tested in v168.js):
// - the maker's name and the version only in Settings → About (no footer on any page)
// - security: data-action allow-list, a backup's PIN record copied field by field, forgot-PIN screen says what goes,
//   the wrong-PIN count survives the wipe, a live countdown, reserved ids, name limits, escapeHtml quotes,
//   no framing by other sites, GitHub Pages does not publish JamNian.html / src / tools
// - layout and language: no Thai left in English (charts transfers, chat preview, paste preview, wizard button,
//   app-made notes), the roll-back note after the right date, delete-wallet confirm
// - UX: no minus "เงินเหลือ" before the salary, category tap hint, income categories for income entries,
//   paste total without income, Excel period without the dates twice and "1 entry"
// Usage: node v170.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const THAI = /[\u0E01-\u0E3A\u0E40-\u0E5B]/;
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.__shift = 0; w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F + w.__shift); else super(...a); } static now() { return F + w.__shift; } }; }; }
const tx = (id, date, note, amount, type, tagId, tagName, o) => Object.assign({ id, date, note, amount, type, tagId, tagName, tagColor: '#C59B47', accountId: 'main', accountName: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }, o || {});
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [], recurring: [] }, o);
let captured = null;
const capture = w => {
  w.XLSX = { utils: { book_new: () => ({ SheetNames: [], Sheets: {} }), book_append_sheet: (wb, ws, n) => { wb.SheetNames.push(n); wb.Sheets[n] = ws; } },
    write: () => new Uint8Array([1]), writeFile: (wb, name) => { captured = { wb, name }; } };
};
async function open(state, o) {
  o = o || {};
  const storage = Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, state.lang === 'en' ? { jamnian_lang_v1: 'en' } : {}, o.storage || {});
  const b = boot(FILE, { beforeParse: w => { freeze(o.day || '2026-12-15')(w); capture(w); }, storage });
  await sleep(o.wait || 550);
  const pp = b.d.getElementById('paycheckPromptModal'); if (pp) pp.style.display = 'none';
  return b;
}

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 70), 'APP_VERSION >= 1.70: ' + v);
  ok(Number((html.match(/var SECURITY_MIN_VERSION = '1\.(\d+)'/) || [])[1]) >= 70, 'SECURITY_MIN_VERSION >= 1.70 (phones update by themselves; compared as a number, so 1.100+ passes)');

  // ---------- 1. maker and version only in Settings → About ----------
  let b = await open(base({}));
  let { w, d } = b;
  ok(!d.getElementById('appFooter') && !d.getElementById('appVersionText') && !d.getElementById('appMakerName'), 'no footer elements');
  for (const scr of ['screen-chat', 'screen-list', 'screen-reports', 'screen-plan']) {
    ok(!/ณัฐฏ์|Natt Tsub|เวอร์ชัน 1\.\d+/.test(T(d.getElementById(scr))), 'no maker / version on ' + scr);
  }
  ok(!/ณัฐฏ์/.test(T(d.getElementById('main-scroll')).replace(T(d.querySelector('details[data-section="about"]')), '')), 'the name appears nowhere outside About');
  ok(T(d.getElementById('aboutVersionText')) === v && T(d.getElementById('aboutMakerName')) === 'ณัฐฏ์ ทรัพย์อมรพันธ์', 'About: version and maker');

  // ---------- 2. data-action allow-list ----------
  let evil = 0;
  w.__evilFn = () => { evil++; };
  w.alert = () => { evil++; };
  const mk = (act, arg) => { const el = d.createElement('button'); el.setAttribute('data-action', act); if (arg) el.setAttribute('data-arg', arg); d.body.appendChild(el); el.click(); el.remove(); };
  mk('__evilFn'); mk('alert', 'x'); mk('eval', 'window.__evilFn()');
  ok(evil === 0, 'data-action cannot start other functions: ' + evil);
  mk('openSettingsSection', 'about'); await sleep(40);
  ok(d.getElementById('screen-settings').classList.contains('active'), 'allowed data-action still works');
  ok(/var DATA_ACTIONS = new Set\(/.test(html), 'allow-list in the page');
  const used = new Set([...html.matchAll(/data-action="([A-Za-z]+)"/g)].map(m => m[1]).filter(a => a !== 'functionName')); // "functionName" is in a comment
  const allowed = new Set((html.match(/var DATA_ACTIONS = new Set\(\[([^\]]+)\]/) || ['', ''])[1].match(/'([A-Za-z]+)'/g).map(s => s.slice(1, -1)));
  ok([...used].every(a => allowed.has(a)), 'every data-action used in the page is allowed: ' + [...used].filter(a => !allowed.has(a)).join(','));

  // ---------- 3. a backup's PIN record: only known, checked fields ----------
  const good = { v: 2, kdf: 'PBKDF2-SHA256', iter: 600000, salt: 'c2FsdHNhbHRzYWx0c2FsdA==', wrap: { iv: 'aXZpdml2aXZpdml2', ct: 'Y3RjdGN0Y3RjdGN0Y3RjdGN0Y3RjdGN0Y3RjdGN0Y3RjdGN0Y3Rj', extra: 1 }, len: 5, autoLock: 7, evil: '<x>', __proto__x: 1 };
  const clean = r => w.cleanBackupPinRecord(r);
  const cleaned = clean(good);
  ok(cleaned && Object.keys(cleaned).sort().join() === 'autoLock,iter,kdf,len,salt,v,wrap' && Object.keys(cleaned.wrap).sort().join() === 'ct,iv', 'only v, kdf, iter, salt, wrap{iv,ct}, len, autoLock: ' + JSON.stringify(cleaned));
  ok(cleaned && cleaned.len === 6 && cleaned.autoLock === 0, 'odd len / autoLock become 6 / 0');
  ok(clean(Object.assign({}, good, { kdf: 'MD5' })) === null, 'unknown kdf: refused');
  ok(clean(Object.assign({}, good, { salt: '"><img src=x>' })) === null, 'salt that is not base64: refused');
  ok(clean(Object.assign({}, good, { iter: 5e9 })) === null, 'absurd rounds: refused');
  ok(/const cleanRec = adopt \? cleanBackupPinRecord\(adopt\.rec\) : null;/.test(html) && /pinRestored = writePinRecord\(cleanRec\);/.test(html), 'restore writes only the cleaned record');

  // ---------- 4. S6: escaping ----------
  ok(/\.replace\(\/'\/g, '&#39;'\)/.test(html) && /String\(str == null \? '' : str\)/.test(html), 'escapeHtml: single quote escaped, 0 kept');
  ok(/var RESERVED_IDS = new Set\(\['__proto__', 'constructor'/.test(html) && /const expenseByTag = new Map\(\);/.test(html), 'reserved ids renamed; the category chart uses a Map');
  ok(b.errors.length === 0, 'no errors (1-4): ' + JSON.stringify(b.errors));
  const LONG = 'ก'.repeat(300);
  b = await open(base({ accounts: [{ id: '__proto__', name: LONG, currency: 'THB' }], favorites: [{ id: 'f1', title: LONG, amount: 5 }],
    recurring: [{ id: 'r1', title: LONG, amount: 5, dayOfMonth: 31, accountId: 'x', lastProcessedMonth: '2026-12' }],
    budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false, customHolidays: [{ date: '2027-01-05', name: LONG }] } }));
  ({ w, d } = b);
  let s = st(w);
  ok(s.accounts[0].id === 'x___proto__' && s.accounts[0].name.length === 60, 'account: reserved id renamed, name at most 60: ' + s.accounts[0].id + ' ' + s.accounts[0].name.length);
  ok(s.favorites[0].title.length === 60 && s.recurring[0].title.length === 60 && s.budget.customHolidays[0].name.length === 60, 'favorite / bill / holiday names at most 60');
  ok(['newAccountName', 'newFavoriteTitle', 'newRecurringTitle', 'newHolidayName'].every(id => d.getElementById(id).getAttribute('maxlength') === '60') && d.getElementById('newTagName').getAttribute('maxlength') === '100', 'input boxes have the same limits');
  ok(b.errors.length === 0, 'no errors (long names): ' + JSON.stringify(b.errors));

  // ---------- 5. forgot PIN: what goes, tries kept, countdown ----------
  // open data (no PIN): the panel counts what is on the phone
  b = await open(base({ transactions: [tx('a', '2026-12-10', 'ข้าว', 50, 'expense', 'food', 'อาหาร'), tx('b', '2026-12-11', 'ข้าว', 60, 'expense', 'food', 'อาหาร'), tx('c', '2026-12-12', 'ข้าว', 70, 'expense', 'food', 'อาหาร')] }));
  ({ w, d } = b);
  d.getElementById('pinForgetBtn').click(); await sleep(30);
  ok(/จะลบรายการ 3 รายการ/.test(T(d.getElementById('pinForgetFacts'))) && /ยังไม่เคยสำรองข้อมูล/.test(T(d.getElementById('pinForgetFacts'))), 'open data: count and "never backed up": ' + T(d.getElementById('pinForgetFacts')));
  ok(/const meta = \{ count: state\.transactions\.length, lastBackup:/.test(html) && /env\.meta = meta;/.test(html), 'the note (count, last backup day) is saved next to the encrypted data');
  // locked data: the note next to the encrypted copy, the wait counting down, the wipe keeping the count
  const now = new Date('2026-12-15T10:00:00').getTime();
  const sealed = { jamnian_wizard_v5_done: 'true',
    jamnian_pin_v1: JSON.stringify({ v: 2, kdf: 'PBKDF2-SHA256', iter: 600000, salt: 'c2FsdHNhbHRzYWx0c2FsdA==', wrap: { iv: 'aXZpdml2aXZpdml2', ct: 'Y3RjdGN0' }, len: 6, autoLock: 0 }),
    jamnian_vault_v6: JSON.stringify({ enc: 'jn1', iv: 'aXZpdml2aXZpdml2', ct: 'Y3RjdGN0', savedAt: 9, ui: { lang: 'th' }, meta: { count: 42, lastBackup: '2026-12-01' } }),
    jamnian_pin_tries_v1: JSON.stringify({ n: 5, until: now + 5000 }) };
  b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: sealed });
  await sleep(600);
  ({ w, d } = b);
  ok(d.documentElement.classList.contains('pin-locked'), 'locked at start');
  const e1 = T(d.getElementById('pinLockError'));
  w.__shift = 2000; await sleep(1200);
  const e2 = T(d.getElementById('pinLockError'));
  ok(/รอ 5 วินาที/.test(e1) && /รอ [23] วินาที/.test(e2), 'the wait is shown at once and counts down: ' + e1 + ' -> ' + e2);
  w.__shift = 6000; await sleep(1200);
  ok(/ลองใส่ PIN ใหม่ได้แล้ว/.test(T(d.getElementById('pinLockError'))), 'at zero: you can try again: ' + T(d.getElementById('pinLockError')));
  d.getElementById('pinForgetBtn').click(); await sleep(30);
  ok(/จะลบรายการ 42 รายการ/.test(T(d.getElementById('pinForgetFacts'))) && /สำรองล่าสุด 0?1/.test(T(d.getElementById('pinForgetFacts'))), 'locked data: count and last backup from the note: ' + T(d.getElementById('pinForgetFacts')));
  d.getElementById('pinForgetConfirmInput').value = 'ล้าง';
  d.getElementById('pinForgetWipeBtn').click(); await sleep(80);
  const tries = JSON.parse(w.localStorage.getItem('jamnian_pin_tries_v1') || 'null');
  ok(tries && tries.n === 5, 'forgot-PIN wipe keeps the wrong-PIN count: ' + JSON.stringify(tries));
  ok(!w.localStorage.getItem('jamnian_vault_v6') && !w.localStorage.getItem('jamnian_pin_v1'), 'the wipe still clears the data and the PIN');
  ok(b.errors.length === 0, 'no errors (5): ' + JSON.stringify(b.errors));

  // ---------- 6. frame, Pages ----------
  ok(/if \(window\.top !== window\.self\)/.test(html), 'the page hides itself inside another site\'s frame');
  const sync = fs.readFileSync(path.join(__dirname, '..', 'build', 'sync_repo.js'), 'utf8');
  ok(/'_config\.yml'/.test(sync) && /'  - JamNian\.html'/.test(sync) && /'  - tools'/.test(sync) && /'  - frontend'/.test(sync) && /'  - docs'/.test(sync) && /unlinkSync\(path\.join\(REPO, '\.nojekyll'\)\)/.test(sync), 'GitHub Pages skips JamNian.html, frontend, tools and docs (_config.yml, no .nojekyll)');
  const cfg = path.join(ROOT, '_config.yml');
  if (fs.existsSync(cfg)) ok(/- JamNian\.html/.test(fs.readFileSync(cfg, 'utf8')), 'repo _config.yml lists JamNian.html');

  // ---------- 7. English: no Thai left ----------
  const EN_TX = [
    tx('i1', '2026-12-01', '💰 เงินเดือนเข้าบัญชีหลัก [รอบ 1 ธ.ค.]', 30000, 'income', 'salary', 'เงินเดือนและรายรับ'),
    tx('r1', '2026-12-05', '[บิลรายเดือน] Netflix', 419, 'expense', 'bills', 'บิลและค่าสาธารณูปโภค'),
    tx('p1', '2026-12-06', '[ผ่อน] TV งวด 2/10', 1000, 'expense', 'installment', 'ผ่อนชำระ'),
    tx('t1', '2026-12-07', 'โอนเงิน', 500, 'transfer', 'transfer', '🔄 โอนเงิน', { toAccountId: 'sav', toAccountName: 'Savings' }),
    tx('s1', '2026-12-08', 'หักเก็บเงิน', 800, 'transfer', 'savings', '🐷 หักเก็บเข้า Savings', { toAccountId: 'sav', toAccountName: 'Savings' })
  ];
  b = await open(base({ lang: 'en', accounts: [{ id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }, { id: 'sav', name: 'Savings', currency: 'THB' }], transactions: EN_TX }), { wait: 700 });
  ({ w, d } = b);
  w.switchScreen('screen-reports'); await sleep(120);
  const flow = T(d.getElementById('transferFlowBreakdownContainer'));
  ok(flow && !THAI.test(flow) && /Money moved between wallets/.test(flow), 'charts transfers in English: ' + (flow.match(/.{0,30}[\u0E01-\u0E5B]+.{0,30}/) || [flow.slice(0, 60)])[0]);
  w.switchScreen('screen-list'); await sleep(40);
  d.querySelector('.period-segment-btn[data-period="monthly"]').click(); await sleep(120);
  const rows = T(d.getElementById('transactionTableBody'));
  ok(/\[Monthly bill\] Netflix/.test(rows) && /\[Installment\] TV payment 2\/10/.test(rows) && /💰 Salary to the main account \[cycle 1 Dec\]/.test(rows) && /🐷 Saved to Savings/.test(rows), 'app-made notes shown in English: ' + rows.slice(0, 300));
  ok(!THAI.test(rows), 'no Thai in the list rows: ' + (rows.match(/.{0,30}[\u0E01-\u0E5B]+.{0,30}/) || [''])[0]);
  ok(st(w).transactions.find(t => t.id === 'r1').note === '[บิลรายเดือน] Netflix', 'saved notes stay as they were');
  // chat preview
  w.switchScreen('screen-chat'); await sleep(30);
  const chat = d.getElementById('chatInput');
  const preview = () => T(d.getElementById('previewText')) + ' ' + T(d.getElementById('previewTagBadge'));
  chat.value = 'coffee 65 yesterday'; fire(w, chat, 'input'); await sleep(60);
  ok(!THAI.test(preview()) && /yesterday/.test(preview()), 'chat preview "yesterday" in English: ' + preview());
  chat.value = 'rice 100\nbonus +5000\ntaxi 80'; fire(w, chat, 'input'); await sleep(60);
  ok(!THAI.test(preview()) && /3 entries/.test(preview()), 'paste preview in English: ' + preview());
  ok(/Spending ฿180\.00/.test(preview()) && /Income \+฿5,000\.00/.test(preview()), 'paste total: spending without the income line: ' + preview());
  chat.value = ''; fire(w, chat, 'input');
  // wizard button
  ok(/tr\('เริ่มใช้งาน JamNian', 'Start using JamNian'\)/.test(html), 'wizard start button has its English text');
  ok(b.errors.length === 0, 'no errors (English): ' + JSON.stringify(b.errors));

  // ---------- 8. Thai: paste total, roll-back note, wallet confirm, salary card, hints, picker ----------
  b = await open(base({ budget: { amount: 0, startDay: 29, mode: 'cycleDay', weekendRollback: true },
    accounts: [{ id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }, { id: 'w2', name: 'กระเป๋าสำรอง', currency: 'THB' }],
    transactions: [tx('e1', '2026-12-04', 'ข้าว', 120, 'expense', 'food', 'อาหารและเครื่องดื่ม')] }), { day: '2026-12-05' });
  ({ w, d } = b);
  const label = T(d.getElementById('budgetPeriodLabel'));
  // 1.73: the card shows the dates only; ⓘ opens the reason for the moved start
  const shiftBtn = d.getElementById('budgetShiftInfoBtn'), shiftBox = d.getElementById('budgetShiftInfo');
  ok(label === '📅 27 พ.ย. 26 – 28 ธ.ค. 26' && !/เลื่อน/.test(label), 'budget card: first and last day only: ' + label);
  ok(shiftBtn.style.display !== 'none' && shiftBox.style.display === 'none', 'moved start: ⓘ shown, the reason hidden until tapped');
  shiftBtn.click(); await sleep(30);
  ok(shiftBox.style.display !== 'none' && T(shiftBox) === 'เลื่อนจากวันอาทิตย์ที่ 29 เป็นวันศุกร์ที่ 27' && shiftBtn.getAttribute('aria-expanded') === 'true', 'ⓘ opens: ' + T(shiftBox));
  shiftBtn.click(); await sleep(30);
  ok(shiftBox.style.display === 'none', 'ⓘ again closes it');
  ok(T(d.getElementById('cashflowNetRemainingText')) === '—' && /ยังไม่ลงเงินเดือนรอบนี้/.test(T(d.getElementById('cashflowSafeReserveSub'))) && d.getElementById('cashflowSafeReserveSub').style.display !== 'none', 'no salary yet: "เงินเหลือ" shows a dash and says why: ' + T(d.getElementById('cashflowNetRemainingText')));
  ok(/ยังไม่ลงเงินเดือนรอบนี้/.test(T(d.getElementById('budgetRemainingText'))), 'home card explains the minus number: ' + T(d.getElementById('budgetRemainingText')));
  ok(/แตะชื่อหมวดเพื่อดูชื่อเต็ม/.test(T(d.getElementById('tagTapHint'))), 'categories: tap hint');
  const inc = w.pickableTags('income').map(t => t.id).join(), exp = w.pickableTags().map(t => t.id).join();
  ok(/salary/.test(inc) && !/food/.test(inc) && /food/.test(exp) && !/salary|savings|other/.test(exp), 'picker: income categories for income, expense ones otherwise: ' + inc + ' | ' + exp);
  // wallet delete asks first
  d.querySelector('[data-wallet-open="w2"]').click(); // 2.0: delete is on the wallet's page
  const rm = d.querySelector('[data-remove-account="w2"]');
  rm.click(); await sleep(30);
  ok(d.getElementById('actionConfirmModal').style.display === 'flex' && st(w).accounts.length === 2 && /กระเป๋าสำรอง/.test(T(d.getElementById('actionConfirmMessage'))), 'delete wallet: asks first, nothing deleted yet');
  d.getElementById('actionConfirmCancelBtn').click(); await sleep(20);
  ok(st(w).accounts.length === 2, 'cancel keeps the wallet');
  d.querySelector('[data-remove-account="w2"]').click(); await sleep(20);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(40);
  ok(st(w).accounts.length === 1 && st(w).accounts[0].id === 'main', 'confirm deletes it');
  ok(d.getElementById('walletScreen').style.display === 'none', 'the wallet page closes after the wallet is deleted');
  // paste total in Thai
  const chatTh = d.getElementById('chatInput');
  chatTh.value = 'ข้าว 100\nโบนัส +5000'; fire(w, chatTh, 'input'); await sleep(60);
  const pv = T(d.getElementById('previewText'));
  ok(/2 รายการ/.test(pv) && /รายจ่ายรวม ฿100\.00/.test(pv) && /รายรับรวม \+฿5,000\.00/.test(pv), 'Thai paste preview: spending and income apart: ' + pv);
  ok(b.errors.length === 0, 'no errors (Thai): ' + JSON.stringify(b.errors));

  // ---------- 9. Excel: the period once, "1 entry" ----------
  b = await open(base({ lang: 'en', budget: { amount: 0, startDay: 25, mode: 'cycleDay', weekendRollback: false }, transactions: [tx('x1', '2026-12-02', 'rice', 120, 'expense', 'food', 'อาหารและเครื่องดื่ม')] }));
  ({ w, d } = b);
  d.getElementById('exportExcelBtn').click(); await sleep(30);
  d.querySelector('#xpModeBtns [data-xp-mode="cycle"]').click(); await sleep(20);
  captured = null; d.getElementById('xpOkBtn').click(); await sleep(150);
  const S2 = captured && captured.wb.Sheets.Summary;
  const a2 = S2 && S2.A2 && S2.A2.v, a3 = S2 && S2.A3 && S2.A3.v;
  ok(a2 && /^Period: Pay cycle /.test(a2) && (a2.match(/–/g) || []).length === 1, 'pay cycle: the dates are written once: ' + a2);
  ok(a3 && /• 1 entry$/.test(a3), 'English: "1 entry": ' + a3);
  ok(b.errors.length === 0, 'no errors (Excel): ' + JSON.stringify(b.errors));

  // ---------- 9b. home "วันนี้" card: mood badge (😊 23%) and "💰 ใช้ได้อีก ฿… / ฿…" ----------
  // budget 9,000 from 1 Dec, today 15 Dec: 17 days left (incl. today), nothing spent before today -> 529.41 can be spent today
  const todayCase = async (amount, extra) => {
    const bb = await open(base(Object.assign({ budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false },
      transactions: [tx('d1', '2026-12-15', 'ข้าว', amount, 'expense', 'food', 'อาหารและเครื่องดื่ม')] }, extra || {})));
    const el = bb.d.getElementById('todayPctBadge');
    return { b: bb, text: T(el), cls: el.className, shown: el.style.display !== 'none', aria: el.getAttribute('aria-label') || '', sub: T(bb.d.getElementById('todaySummarySub')), how: T(bb.d.getElementById('todaySummaryHow')) };
  };
  let tc = await todayCase(120);
  ok(tc.shown && tc.text === '😊 23%' && /gauge-b1/.test(tc.cls), '120 of 529.41: 😊 23%, green: ' + tc.text + ' ' + tc.cls);
  ok(tc.sub === '💰 ใช้ได้อีก ฿409.41 / ฿529.41', 'line under it: ' + tc.sub);
  // 1.73: short formula, whole baht, hidden until "ⓘ ที่มาของตัวเลข" is tapped
  ok(tc.how === '🧮 (เหลือ ฿8,880 + วันนี้ ฿120) ÷ 17 วัน' && !/งบวันนี้/.test(tc.sub + tc.how), 'how line uses the budget card\'s numbers: ' + tc.how);
  {
    const hb = tc.b.d.getElementById('todayHowBtn'), he = tc.b.d.getElementById('todaySummaryHow');
    ok(hb.style.display !== 'none' && he.style.display === 'none' && T(hb) === 'ⓘ ที่มาของตัวเลข', 'formula hidden at first, button shown: ' + T(hb));
    hb.click(); await sleep(40);
    ok(he.style.display !== 'none' && /fit-amt/.test(he.className) && T(hb) === 'ⓘ ซ่อนที่มาของตัวเลข' && hb.getAttribute('aria-expanded') === 'true', 'tap: formula shown on one line (fit-amt): ' + T(hb));
    hb.click(); await sleep(40);
    ok(he.style.display === 'none', 'tap again: hidden');
  }
  ok(T(tc.b.d.getElementById('budgetRemainingText')) === 'ทั้งรอบใช้ได้อีก ฿8,880.00', 'budget card: "ทั้งรอบใช้ได้อีก": ' + T(tc.b.d.getElementById('budgetRemainingText')));
  ok(/^ใช้ไป 23% ของที่ใช้ได้วันนี้ • แตะเพื่อดูความหมาย/.test(tc.aria), 'screen readers get the full sentence: ' + tc.aria);
  // 1.73: tapping the badge opens the 5 levels, the current one outlined; tapping again closes
  {
    const dd = tc.b.d, badge = dd.getElementById('todayPctBadge'), leg = dd.getElementById('todayMoodLegend');
    ok(badge.tagName === 'BUTTON' && leg.style.display === 'none' && badge.getAttribute('aria-expanded') === 'false', 'legend closed at first; the badge is a button');
    badge.click(); await sleep(40);
    const cells = [...leg.querySelectorAll('.mood-cell')];
    ok(leg.style.display !== 'none' && dd.getElementById('todayPctBadge').getAttribute('aria-expanded') === 'true', 'tap: legend opens');
    // 1.74: one row per level with the owner's words
    ok(cells.map(c => T(c)).join(' | ') === '😊คล่องตัว0–49% | 🙂เพียงพอ50–69% | 😐เริ่มตึงมือ70–84% | 😬ตึงมือ85–99% | 😭ขาดดุล100%+', '5 levels with words and ranges: ' + cells.map(c => T(c)).join(' | '));
    ok(cells[0].classList.contains('mood-now') && cells.filter(c => c.classList.contains('mood-now')).length === 1, 'the current level (😊) is outlined');
    ok(T(dd.getElementById('todayMoodTitle')) === 'ใช้ไปกี่ % ของที่ใช้ได้วันนี้' && dd.getElementById('todayMoodNow').style.display === 'none' && /\(ตอนนี้\)$/.test(cells[0].getAttribute('aria-label')), 'title; the outline marks "now" (no extra line): ' + cells[0].getAttribute('aria-label'));
    dd.getElementById('todayPctBadge').click(); await sleep(40);
    ok(leg.style.display === 'none', 'tap again: closed');
  }
  tc = await todayCase(300);
  ok(tc.text === '🙂 57%' && /gauge-b2/.test(tc.cls), '300: 🙂 57%: ' + tc.text);
  tc = await todayCase(400);
  ok(tc.text === '😐 76%' && /gauge-b3/.test(tc.cls), '400: 😐 76%: ' + tc.text);
  tc = await todayCase(500);
  ok(tc.text === '😬 94%' && /gauge-b4/.test(tc.cls), '500: 😬 94%, orange: ' + tc.text);
  tc = await todayCase(800);
  ok(tc.text === '😭 151%' && /gauge-b5/.test(tc.cls), '800: over, real number, 😭 red: ' + tc.text);
  tc.b.d.getElementById('todayPctBadge').click(); await sleep(40);
  ok(tc.b.d.querySelector('.mood-cell[data-mood="5"]').classList.contains('mood-now') && T(tc.b.d.getElementById('todayMoodNow')) === 'ตอนนี้: 😭 ขาดดุล', 'over: 😭 outlined: ' + T(tc.b.d.getElementById('todayMoodNow')));
  ok(tc.sub === '⚠️ เกินมา ฿270.59 • พรุ่งนี้ใช้ได้วันละ ฿512.50', 'over: ' + tc.sub);
  tc = await todayCase(120, { privacyMode: true });
  ok(tc.text === '😊 23%' && !/409/.test(tc.sub), 'amounts hidden: the badge still shows, amounts do not: ' + tc.text + ' | ' + tc.sub);
  tc = await todayCase(120, { lang: 'en' });
  ok(tc.text === '😊 23%' && tc.sub === '💰 Left ฿409.41 / ฿529.41' && !THAI.test(tc.how + tc.aria), 'English: ' + tc.sub + ' | ' + tc.how);
  ok(tc.how === '🧮 (฿8,880 left + ฿120 today) ÷ 17 days' && T(tc.b.d.getElementById('todayHowBtn')) === 'ⓘ How it is worked out' && T(tc.b.d.getElementById('budgetRemainingText')) === 'Left this cycle ฿8,880.00', 'English how line and budget card: ' + tc.how + ' | ' + T(tc.b.d.getElementById('budgetRemainingText')));
  tc = await todayCase(800, { lang: 'en' });
  ok(tc.sub === '⚠️ Over by ฿270.59 • tomorrow ฿512.50 a day', 'English over: ' + tc.sub);
  tc = await todayCase(120, { budget: { amount: 0, limitOn: false, startDay: 1, mode: 'cycleDay', weekendRollback: false } });
  ok(!tc.shown && tc.text === '', 'no budget: no badge');
  ok(tc.b.errors.length === 0, 'no errors (today badge): ' + JSON.stringify(tc.b.errors));
  ok(/\.gauge-b5 \{ background-color: #FEE2E2; color: #DC2626; \}/.test(html) && /html\.theme-dark \.gauge-b1 \{ background-color: #052E16; color: #4ADE80; \}/.test(html), 'badge colours for light and dark mode');
  ok(!/🔥 \d+%/.test(html), 'no fire icon on the badge');

  // ---------- 9c. instead of the streak: average per day vs the budget's pace, and no-spend days ----------
  // budget 9,000 for 1-31 Dec (31 days) = 290.32 a day; today 15 Dec = 15 days so far
  const paceCase = async (txs, extra) => {
    const bb = await open(base(Object.assign({ budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: txs }, extra || {})));
    const p = bb.d.getElementById('todaySummaryStreak'), n = bb.d.getElementById('todaySummaryNoSpend');
    return { b: bb, pace: T(p), paceShown: p.style.display !== 'none', paceCls: p.className, ns: T(n), nsShown: n.style.display !== 'none', home: T(bb.d.getElementById('screen-chat')) };
  };
  const food = (id, date, amt) => tx(id, date, 'ข้าว', amt, 'expense', 'food', 'อาหารและเครื่องดื่ม');
  const PACE_TX = [food('p1', '2026-12-01', 1000), food('p2', '2026-12-03', 500), food('p3', '2026-12-15', 120),
    tx('p4', '2026-12-05', '[บิลรายเดือน] ค่าไฟ', 800, 'expense', 'bills', 'บิลและค่าสาธารณูปโภค')];
  // 1.72: the average-per-day / "over plan" line is gone (it felt like pressure); only the no-spend days stay
  const noAvg = p => !p.paceShown && p.pace === '' && !/ใช้เฉลี่ยวันละ|เกินแผน|ต่ำกว่าแผน|under plan|over plan|Avg ฿/.test(p.home);
  let pc = await paceCase(PACE_TX);
  ok(noAvg(pc), 'no average / plan line on Home: ' + pc.pace);
  ok(pc.nsShown && pc.ns === '🌱 รอบนี้มีวันไม่ใช้เงิน 12 วัน', 'no-spend days: 14 finished days, lifestyle spending on 2 (a bill does not count): ' + pc.ns);
  ok(!/บันทึกต่อเนื่อง|บันทึกวันนี้แล้ว|🔥/.test(pc.home), 'no streak on Home');
  pc = await paceCase(PACE_TX.concat([food('p5', '2026-12-02', 5000)]));
  ok(noAvg(pc) && pc.ns === '🌱 รอบนี้มีวันไม่ใช้เงิน 11 วัน', 'spending fast: still no "over plan" line; 11 no-spend days: ' + pc.ns);
  pc = await paceCase([food('n1', '2026-12-15', 50)]);
  ok(!pc.paceShown && !pc.nsShown, 'first day of using the app: nothing shown (days before it are not "no-spend")');
  pc = await paceCase([food('n1', '2026-12-10', 50), food('n2', '2026-12-15', 50)]);
  ok(pc.ns === '🌱 รอบนี้มีวันไม่ใช้เงิน 4 วัน', 'started on 10 Dec: counted from the first entry: ' + pc.ns);
  pc = await paceCase(PACE_TX, { budget: { amount: 0, limitOn: false, startDay: 1, mode: 'cycleDay', weekendRollback: false } });
  ok(!pc.paceShown && !pc.nsShown, 'no budget: nothing shown');
  pc = await paceCase(PACE_TX, { lang: 'en' });
  ok(noAvg(pc) && pc.ns === '🌱 12 no-spend days this cycle', 'English: ' + pc.ns);
  pc = await paceCase(PACE_TX, { privacyMode: true });
  ok(pc.ns === '🌱 รอบนี้มีวันไม่ใช้เงิน 12 วัน', 'amounts hidden: the day count shows: ' + pc.ns);
  ok(pc.b.errors.length === 0, 'no errors (pace): ' + JSON.stringify(pc.b.errors));

  // ---------- 10. layout rules ----------
  ok(/html\[data-scale="xlarge"\] \.hist-sum-grid \{ grid-template-columns: 1fr; \}/.test(html) && /#transactionTableBody td:nth-child\(2\) div, #transactionTableBody td:nth-child\(2\) span \{ overflow-wrap: anywhere; \}/.test(html), 'largest text: summary tiles stack, long words wrap');
  ok(/#historyTypeBar \.seg-btn, \.period-segment-btn \{ min-width: 0; overflow-wrap: anywhere;/.test(html), 'filter buttons wrap inside their cell');

  console.log((failN ? 'FAILED' : 'OK') + ' v170: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack || e); process.exit(2); });
}

// ==================== part: v200 (was v200.js) ====================
async function part_v200() {
// JamNian dev tool (not needed on the phone). Version 2.0: level / EXP / level path / share card (no quests, no badges).
// - formula and level table, 200 levels with no 201, EXP is added once per key (no double counting), daily caps
// - header level row (Thai / English), level sheet, level-up pop-up (one per jump), switches
// - share card: drawn on the device, no network, no money / personal data, fallbacks, cancel is silent
// - restore merge, bad data in a file; quests and badges are gone (screens, rules, stored data)
// Usage: node v200.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const TH = /[ก-๛]/;
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  vaultInitialized: true, planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false },
  budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(state, iso, pre) {
  const b = boot(FILE, { beforeParse: w => { freeze(iso || '2026-12-15')(w); if (pre) pre(w); },
    storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, state.lang === 'en' ? { jamnian_lang_v1: 'en' } : {}) });
  await sleep(550);
  const pp = b.d.getElementById('paycheckPromptModal'); if (pp) pp.style.display = 'none';
  return b;
}
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean'));
const spendTx = (n, amt, date) => ({ id: 'sx' + n, date, note: 'ข้าว', amount: amt, type: 'expense', tagId: 'food', tagName: 'อาหาร', accountId: 'main', accountName: 'Cash', currency: 'THB' });
// waits for a result instead of a fixed pause (the test machine may be busy)
const until = async (fn, ms) => { const end = Date.now() + (ms || 4000); while (Date.now() < end) { try { if (fn()) return true; } catch (e) {} await sleep(40); } return false; };
const addEntry = async (b, text) => {
  const n0 = (st(b.w) || { transactions: [] }).transactions.length;
  const inp = b.d.getElementById('chatInput');
  inp.value = text; inp.dispatchEvent(new b.w.Event('input', { bubbles: true }));
  b.d.getElementById('chatEntryForm').dispatchEvent(new b.w.Event('submit', { bubbles: true, cancelable: true }));
  await until(() => st(b.w).transactions.length > n0);
  await sleep(120); // the EXP is saved right after the entry
};

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const ver = (html.match(/var APP_VERSION = '(\d+)\.(\d+)'/) || []);
  ok(Number(ver[1]) >= 2, 'APP_VERSION >= 2.0');

  // ---------- 1. formula, levels ----------
  let b = await open(base({}));
  let { w, d } = b;
  const X = w.JamXp;
  ok(!!X, 'JamXp is there');
  const req = [1, 10, 50, 100, 199].map(X.required).join(',');
  ok(req === '10,67,203,440,1132', 'required EXP: ' + req);
  ok([1, 2, 3, 4, 5, 9].map(X.required).join(',') === '10,20,30,40,45,64' && X.at[5] === 100, 'quick first levels: 10/20/30/40 EXP, Lv 5 at 100 EXP: ' + [1, 2, 3, 4, 5, 9].map(X.required).join(','));
  ok(X.levelOf(0) === 1 && X.levelOf(X.at[2] - 1) === 1 && X.levelOf(X.at[2]) === 2, 'level 2 starts exactly at its EXP');
  ok(X.levelOf(X.maxTotal) === 200 && X.levelOf(1e9) === 200 && X.at.length === 201, 'level 200 is the top, no 201');
  let mono = true; for (let L = 1; L < 200; L++) if (!(X.at[L + 1] > X.at[L])) mono = false;
  ok(mono, 'every level needs more EXP than the one before');
  ok(X.infoOf(X.maxTotal).atMax && X.infoOf(X.maxTotal).remaining === 0, 'at the top: nothing remaining');
  ok(X.infoOf(7).level === 1 && X.infoOf(7).inLevel === 7 && X.infoOf(7).remaining === 3 && X.infoOf(10).level === 2, 'info: 7 EXP = Lv 1, 3 missing; 10 EXP = Lv 2');
  ok([1, 40, 41, 80, 81, 120, 121, 160, 161, 199, 200].map(X.tierOf).join('') === '11223344555', 'bar colour group every 4 stages: ' + [1, 40, 41, 80, 81, 120, 121, 160, 161, 199, 200].map(X.tierOf).join(''));
  ok([1, 2, 3, 4, 7, 14, 30, 210].map(X.streakAmount).join(',') === '0,0,5,0,10,10,30,40', 'days in a row: day 3 +5, every 7th +10, every 30th +30');
  ok(X.titleOf(1).th === 'ผู้เริ่มต้น' && X.titleOf(10).th === 'ผู้เริ่มต้น' && X.titleOf(11).th === 'นักบันทึกมือใหม่' && X.titleOf(199).th === 'ตำนานการเงิน' && X.titleOf(200).th === 'ตำนานการเงินสูงสุด', 'stage names: 20 stages of 10, special name at 200');
  ok(X.rules.entry === 2 && X.rules.backup === 3, 'rules table: entry 2, backup 3');
  ok(!X.badges && !X.quests && !('chest' in X.rules) && !('quest' in X.rules), 'no badges, no weekly quests, no chest reward');
  // stage icons (growth path) and simple English names
  const icons = [1, 11, 21, 31, 41, 51, 81, 191, 200].map(L => X.titleOf(L).icon).join('');
  ok(icons === '🌱🌿🍀🌳🍎⭐🥉👑🏆', 'stage icons: ' + icons);
  ok(X.titleOf(11).en === 'New Note Taker' && X.titleOf(61).en === 'Good Habit Maker' && X.titleOf(191).en === 'Money Legend' && X.titleOf(200).en === 'Greatest Money Legend', 'English stage names (simple words)');
  const allIcons = []; for (let L = 1; L <= 191; L += 10) allIcons.push(X.titleOf(L).icon);
  ok(new Set(allIcons).size === 20, 'every stage has its own icon');


  // ---------- 2. entries: EXP once, double tap, daily bonus ----------
  b = await open(base({}));
  ({ w, d } = b);
  ok(st(w).xp && st(w).xp.ledger.length === 0 && X && w.JamXp.total() === 0, 'new data starts at 0 EXP');
  await addEntry(b, 'ข้าว 30');
  ok(w.JamXp.total() === 15, 'first entry: +2 entry +3 daily +10 first time = 15, got ' + w.JamXp.total());
  const fl = d.querySelector('.xp-float');
  ok(fl && /\+15 EXP · 🎁 บันทึกครั้งแรก/.test(T(fl)), 'bubble says why: ' + (fl ? T(fl) : 'none'));
  ok(/xp-row-pulse/.test(d.getElementById('xpHeaderRow').className), 'the level row glows when EXP is added');
  await addEntry(b, 'ข้าว 30');
  ok(w.JamXp.total() === 15, 'the same entry again in the same minute counts once, got ' + w.JamXp.total());
  await addEntry(b, 'ข้าว 31');
  ok(w.JamXp.total() === 17, 'another entry: +2 only (daily bonus and first time once), got ' + w.JamXp.total());
  const row = d.getElementById('xpHeaderRow');
  ok(row.style.display !== 'none' && T(d.getElementById('xpRowLv')) === 'Lv 2' && !/\d+\s*\/\s*\d+|EXP|MAX/.test(T(row)), 'header: Lv 2 on the first day, no EXP numbers (they are in the details): ' + T(row));
  ok(!/\d+ จาก \d+|\d+ of \d+/.test(row.getAttribute('aria-label') || ''), 'header read aloud without EXP numbers: ' + row.getAttribute('aria-label'));
  ok(d.getElementById('xpRowFill').style.width === '35%' && /xp-tier-1/.test(row.className), 'bar 35% (7 of 20), green group: ' + d.getElementById('xpRowFill').style.width + ' ' + row.className);
  ok(st(w).xp.ledger.length === 4 && !('badges' in st(w).xp) && !('stats' in st(w).xp), 'saved: 4 EXP lines only (no badges, no counters)');
  // Lv 2-4: a small bubble, no pop-up window
  await until(() => { if (d.getElementById('paycheckPromptModal').style.display === 'flex') w.closePaycheckPromptModal(); return st(w).xp.seen === 2; }, 8000);
  ok(st(w).xp.seen === 2 && d.getElementById('levelUpModal').style.display !== 'flex', 'Lv 2: no pop-up window (small levels get a bubble)');
  // deleting an entry takes nothing back (reload with the entries removed)
  const saved = st(w); saved.transactions = [];
  b = await open(saved);
  ok(b.w.JamXp.total() === 17, 'after the entries are gone the EXP stays 17: ' + b.w.JamXp.total());

  // ---------- 2b. first time, days in a row, welcome back, thrifty day ----------
  const dl = (dd, i) => ({ k: 'd:' + dd, ty: 'daily', a: 3, d: dd, t: 1 + i });
  b = await open(base({ xp: { ledger: ['2026-12-13', '2026-12-14'].map(dl), base: 0, seen: 1, lb: 0, init: 2 } }));
  ({ w, d } = b);
  const t3 = w.JamXp.total();
  await addEntry(b, 'ข้าว 30');
  ok(w.JamXp.total() - t3 === 2 + 3 + 10 + 5 && w.JamXp.state().ledger.some(e => e.k === 'st:2026-12-15' && e.a === 5), '3rd day in a row: +5 (with entry 2, daily 3, first 10): +' + (w.JamXp.total() - t3));
  b = await open(base({ xp: { ledger: [dl('2026-12-10', 0), { k: 'f:entry', ty: 'first', a: 0, d: '2026-12-10', t: 2 }], base: 0, seen: 1, lb: 0, init: 2 } }));
  ({ w, d } = b);
  for (let i = 0; i < 7; i++) await addEntry(b, 'ข้าว ' + (40 + i));
  const rs = w.JamXp.state().ledger.filter(e => e.ty === 'rested');
  ok(rs.length === 5 && rs.reduce((s, e) => s + e.a, 0) === 10, 'back after 4 days: the first 5 entries count double (+10 extra): ' + rs.length);
  b = await open(base({ xp: { ledger: [dl('2026-12-13', 0)], base: 0, seen: 1, lb: 0, init: 2 } }));
  await addEntry(b, 'ข้าว 30');
  ok(!b.w.JamXp.state().ledger.some(e => e.ty === 'rested'), 'away 1 day only: no welcome-back EXP');
  // goal / budget / PIN first time
  b = await open(base({}));
  ({ w, d } = b);
  ok(w.JamXp.first('goal') === 10 && w.JamXp.first('goal') === 0 && w.JamXp.first('pin') === 10 && w.JamXp.first('nope') === 0, 'first goal / PIN: +10 once each');
  const bi = d.getElementById('budgetAmountInput'); bi.value = '8000'; bi.dispatchEvent(new w.Event('input', { bubbles: true })); bi.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(60);
  ok(w.JamXp.state().ledger.some(e => e.k === 'f:budget' && e.a === 10), 'first budget: +10');
  // used before: no gift for what was done already
  b = await open(base({ goals: [{ id: 'g1', name: 'ทริป', target: 1000, keywords: [], start: '' }], transactions: [spendTx(1, 100, '2026-12-01')], xp: { ledger: [], base: 0, seen: 1, lb: 0, init: 1 } }));
  const fz = b.w.JamXp.state().ledger.filter(e => e.ty === 'first');
  ok(fz.length === 3 && fz.every(e => e.a === 0) && b.w.JamXp.state().init === 2, 'old user: first entry / budget / goal marked with 0 EXP: ' + fz.map(e => e.k).join(','));
  // thrifty day (yesterday = 14 Dec): limit that day = 9000 / 18 days left (14-31 Dec) = 500; under 80% (400) gives +5 once
  const thrift = async (amt, withDaily) => {
    const bb = await open(base({ transactions: [spendTx(2, amt, '2026-12-14')], xp: { ledger: withDaily ? [dl('2026-12-14', 0)] : [], base: 0, seen: 1, lb: 0, init: 2 } }));
    await sleep(60); return bb;
  };
  b = await thrift(390, true);
  ok(b.w.JamXp.state().ledger.some(e => e.k === 'fr:2026-12-14' && e.a === 5), 'yesterday spent 390 of 500: thrifty day +5');
  const tf = b.w.JamXp.total(); b.w.JamXp.checkFrugal();
  ok(b.w.JamXp.total() === tf, 'thrifty day counts once');
  b = await thrift(400, true);
  ok(!b.w.JamXp.state().ledger.some(e => e.ty === 'frugal'), 'yesterday spent 400 of 500 (80%): nothing');
  b = await thrift(0, false);
  ok(!b.w.JamXp.state().ledger.some(e => e.ty === 'frugal'), 'a day without using the app: nothing');
  b = await open(base({ budget: { amount: 9000, limitOn: false, startDay: 1, mode: 'cycleDay', weekendRollback: false }, xp: { ledger: [dl('2026-12-14', 0)], base: 0, seen: 1, lb: 0, init: 2 } }));
  await sleep(60);
  ok(!b.w.JamXp.state().ledger.some(e => e.ty === 'frugal'), 'no lifestyle budget limit: no thrifty-day EXP');
  ok(w.JamXp.sanitize({ ledger: ['first', 'streak', 'rested', 'frugal'].map((ty, i) => ({ k: 'z' + i, ty, a: 5, d: '2026-12-15', t: i })) }).ledger.length === 4, 'new EXP lines survive a reload / backup file');

  // ---------- 3. caps and keys ----------
  b = await open(base({}));
  ({ w, d } = b);
  let got = 0;
  for (let i = 0; i < 30; i++) got += w.JamXp.award('entry', 'e:t' + i);
  ok(got === 20, 'entries: 20 EXP a day at most, got ' + got);
  ok(w.JamXp.award('backup', 'bk:2026-12-15') === 3 && w.JamXp.award('backup', 'bk:2026-12-15') === 0, 'backup +3 once a day');
  ok(w.JamXp.award('backup1', 'b1') === 15 && w.JamXp.award('backup1', 'b1') === 0, 'first backup +15 once');
  let gp = 0; for (let i = 0; i < 6; i++) gp += w.JamXp.award('goalProg', 'gp:g' + i + ':2026-12-14');
  ok(gp === 15, 'goal progress: 15 EXP a week at most, got ' + gp);
  ok(w.JamXp.award('nonsense', 'x') === 0 && w.JamXp.award('entry', '') === 0, 'unknown type / empty key give nothing');
  // farming limits (many goals / installments, changing the pay day)
  ok(w.JamXp.award('goalNew', 'gn:a') === 10 && w.JamXp.award('goalNew', 'gn:b') === 0, 'new goals: 10 EXP a week at most');
  ok(w.JamXp.award('goalMs', 'ms:a:100', { amount: 30 }) === 30 && w.JamXp.award('goalMs', 'ms:b:100', { amount: 30 }) === 0, 'goal milestones: 30 EXP a week at most');
  ok(!w.JamXp.state().ledger.some(e => e.k === 'ms:b:100'), 'a capped reward is not written (it can come next week)');
  ok(w.JamXp.award('instNew', 'in:a') === 10 && w.JamXp.award('instNew', 'in:b') === 0, 'new installments: 10 EXP a week at most');
  ok(w.JamXp.award('budget', 'bs:2026-12-01') === 15 && w.JamXp.award('budget', 'bs:2026-12-10') === 0, 'budget: a "new cycle" from a changed pay day within 25 days gives nothing');
  ok(w.JamXp.award('budgetSum', 'bsum:a') === 15 && w.JamXp.award('budgetSum', 'bsum:b') === 0, 'last-cycle report: once in 25 days');
  const t0 = w.JamXp.total();
  w.JamXp.onInstDone({ id: 'i9', title: 'quick' }, 0);
  ok(w.JamXp.total() === t0, 'pay-off with no payment made: no EXP');
  w.JamXp.onInstDone({ id: 'i8', title: 'real' }, 3);
  ok(w.JamXp.total() === t0 + 30, 'pay-off after real payments: +30');

  // a new installment (2.0+) must run 28 days before its end gives EXP (a 1-month one cannot farm +30)
  b = await open(base({}));
  ({ w, d } = b);
  w.JamXp.onInstAdded({ id: 'n1', title: 'ใหม่' });
  w.JamXp.onInstDone({ id: 'n1', title: 'ใหม่' });
  ok(w.JamXp.total() === 10 && w.JamXp.state().ledger.some(e => e.k === 'inm:n1' && e.a === 0), 'new installment: +10, its day is noted; finished the same month: no +30 (' + w.JamXp.total() + ')');
  b = await open(base({ xp: { ledger: [{ k: 'inm:n2', ty: 'instNew', a: 0, d: '2026-11-01', t: 1 }], base: 0, seen: 1, lb: 0 } }));
  ({ w, d } = b);
  w.JamXp.onInstDone({ id: 'n2', title: 'เก่า' }, 1);
  ok(w.JamXp.total() === 30, 'installment added 44 days ago: +30 when it ends (' + w.JamXp.total() + ')');
  w.JamXp.onInstDone({ id: 'n3', title: 'อีกอัน' });
  ok(w.JamXp.total() === 30, 'installment ends: at most 30 EXP a week');
  // moving the phone's date ahead: EXP dated after tomorrow is dropped when the data is loaded
  b = await open(base({ xp: { ledger: [{ k: 'd:2026-12-16', ty: 'daily', a: 3, d: '2026-12-16', t: 1 }, { k: 'd:2026-12-20', ty: 'daily', a: 3, d: '2026-12-20', t: 2 }, { k: 'd:2027-03-01', ty: 'daily', a: 3, d: '2027-03-01', t: 3 }], base: 0, seen: 1, lb: 0, path: { 2: '2026-12-25' } } }));
  ({ w, d } = b);
  ok(w.JamXp.total() === 3 && w.JamXp.state().ledger.filter(e => e.ty !== 'first').length === 1 && !w.JamXp.state().path[2], 'future-dated EXP (clock moved ahead) is dropped; tomorrow is still kept: ' + JSON.stringify(w.JamXp.state().ledger.map(e => e.d)));
  // fixed-dates budget: there is no "previous cycle", so no EXP for the same window
  b = await open(base({ budget: { amount: 9000, limitOn: true, mode: 'customRange', startDate: '2026-12-01', endDate: '2026-12-31', weekendRollback: false },
    transactions: [{ id: 'c1', date: '2026-12-03', note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหาร', accountId: 'main', accountName: 'Cash', currency: 'THB' }] }));
  ({ w, d } = b);
  w.JamXp.prevCycle();
  ok(w.JamXp.total() === 0, 'custom date range: "last cycle" gives nothing (' + w.JamXp.total() + ')');
  // "รอบที่แล้ว": EXP only from the user's tap, never when the app redraws the range (e.g. at midnight)
  b = await open(base({ transactions: [{ id: 'p1', date: '2026-11-20', note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหาร', accountId: 'main', accountName: 'Cash', currency: 'THB' }] }));
  ({ w, d } = b);
  const fnSrc = (html.match(/function applyStatsRange\([\s\S]*?\n      \}/) || [''])[0];
  ok(fnSrc && !/xpOnPrevCycleReport/.test(fnSrc), 'redrawing the range (applyStatsRange) gives no EXP');
  const t2 = w.JamXp.total();
  d.querySelector('[data-stats-range="prevcycle"]').click(); await sleep(40);
  ok(w.JamXp.total() === t2 + 15, 'tapping "รอบที่แล้ว" gives +15 (' + (w.JamXp.total() - t2) + ')');

  // ---------- 3b. no gift for old progress; level path; restore "replace" keeps EXP ----------
  b = await open(base({ goals: [{ id: 'g1', name: 'ทริป', target: 1000, keywords: [], start: '' }],
    transactions: [{ id: 's1', date: '2026-12-01', note: 'ออม', amount: 800, type: 'transfer', tagId: 'savings', tagName: '🐷', accountId: 'main', accountName: 'Cash', toAccountId: 'main', toAccountName: 'Cash', currency: 'THB', goalId: 'g1' }],
    installments: [{ id: 'i1', title: 'ทีวี', total: 1000, months: 2, dayOfMonth: 1, paidCount: 2, startDate: '2026-10-01', lastProcessedMonth: '2026-11', finishedDate: '2026-11-01', accountId: 'main' }] }));
  ({ w, d } = b);
  const lg = w.JamXp.state().ledger;
  ok(lg.filter(e => e.ty === 'goalMs' && e.a === 0).length === 3 && lg.some(e => e.ty === 'instDone' && e.a === 0) && w.JamXp.total() === 0 && w.JamXp.state().init === 2, 'upgrade: goal at 80% and a finished installment are marked with 0 EXP (no gift): ' + JSON.stringify(lg.map(e => e.k + '=' + e.a)));
  b = await open(base({ xp: { ledger: [], base: 42, seen: 1, badges: {}, stats: {}, lb: 0 } }));
  ({ w, d } = b);
  w.JamXp.award('backup', 'bk:2026-12-15'); await until(() => st(w).xp.path && st(w).xp.path[2]);
  ok(st(w).xp.path && st(w).xp.path[2] === '2026-12-15', 'level path: the day Lv 2 was reached is saved: ' + JSON.stringify(st(w).xp.path));
  const keepXp = { ledger: [{ k: 'zz', ty: 'entry', a: 2, d: '2026-12-15', t: 1 }], base: 500, seen: 5, badges: {}, stats: {}, lb: 0 };
  b = await open(base({ xp: keepXp }));
  ({ w, d } = b);
  ok(/function applyRestore/.test(html) && /xpMerge\(sanitizeXp\(localCopy\.xp\), state\.xp\)/.test(html), 'restore "replace" joins this phone\'s EXP (an older file cannot lower the level)');

  // ---------- 4. top level ----------
  b = await open(base({ xp: { ledger: [], base: 97500, seen: 200, badges: {}, stats: {}, lb: 0 } }));
  ({ w, d } = b);
  ok(T(d.getElementById('xpRowLv')) === 'Lv 200' && d.getElementById('xpRowFill').style.width === '100%' && /ตำนานการเงินสูงสุด/.test(T(d.getElementById('xpRowTitle'))), 'Lv 200: full bar + the top title: ' + T(d.getElementById('xpRowLv')) + ' ' + T(d.getElementById('xpRowTitle')));
  ok(w.JamXp.award('review', 'wr:x') === 0 && w.JamXp.levelOf(w.JamXp.total()) === 200, 'nothing is added at the top; still Lv 200');
  ok(w.JamXp.total() <= w.JamXp.maxTotal, 'total never passes the top');

  // ---------- 5. level-up pop-up ----------
  b = await open(base({ xp: { ledger: [], base: 100, seen: 1, badges: {}, stats: {}, lb: 0 } }));
  ({ w, d } = b);
  // waits for the result (the pop-up waits for other windows, e.g. the payday prompt, to close)
  for (let i = 0; i < 60 && d.getElementById('levelUpModal').style.display !== 'flex'; i++) { if (d.getElementById('paycheckPromptModal').style.display === 'flex') w.closePaycheckPromptModal(); await sleep(100); }
  ok(true, 'the pop-up waits while the payday prompt is open');
  const lu = d.getElementById('levelUpModal');
  ok(lu.style.display === 'flex' && /Lv 1 → 5/.test(T(lu)), 'a jump of 4 levels = one pop-up "Lv 1 → 5": ' + T(lu));
  ok(/แชร์/.test(T(lu)) && st(w).xp.seen === 5, 'pop-up has Share; the level is marked seen');
  // an open pop-up is not covered by the page being read as locked
  d.querySelector('#levelUpBody .xp-btn-soft').click(); await sleep(40);
  ok(lu.style.display === 'none', 'Close hides the pop-up');
  // while the user keeps tapping, the pop-up waits (it never takes a tap meant for a button); it comes when they stop
  b = await open(base({ xp: { ledger: [], base: 100, seen: 1, lb: 0 } }));
  let shownWhileTapping = false;
  for (let i = 0; i < 12; i++) {
    b.d.body.dispatchEvent(new b.w.Event('pointerdown', { bubbles: true }));
    if (b.d.getElementById('paycheckPromptModal').style.display === 'flex') b.w.closePaycheckPromptModal();
    if (b.d.getElementById('levelUpModal').style.display === 'flex') shownWhileTapping = true;
    await sleep(300);
  }
  ok(!shownWhileTapping, 'no pop-up while the user is tapping');
  for (let i = 0; i < 60 && b.d.getElementById('levelUpModal').style.display !== 'flex'; i++) { if (b.d.getElementById('paycheckPromptModal').style.display === 'flex') b.w.closePaycheckPromptModal(); await sleep(100); }
  ok(b.d.getElementById('levelUpModal').style.display === 'flex', 'the pop-up comes once the taps stop');
  b = await open(base({ xp: { ledger: [], base: 100, seen: 5, badges: {}, stats: {}, lb: 0 } }));
  await sleep(3500);
  ok(b.d.getElementById('levelUpModal').style.display !== 'flex', 'no pop-up for a level that was already seen');
  // 2.0 (later): the level row and the level-up pop-up are always on; old data that switched them off is not used
  b = await open(base({ celebrateOn: false, xp: { ledger: [], base: 100, seen: 1, badges: {}, stats: {}, lb: 0 } }));
  for (let i = 0; i < 60 && b.d.getElementById('levelUpModal').style.display !== 'flex'; i++) { if (b.d.getElementById('paycheckPromptModal').style.display === 'flex') b.w.closePaycheckPromptModal(); await sleep(100); }
  ok(b.d.getElementById('levelUpModal').style.display === 'flex' && b.w.JamXp.total() === 100, 'old data celebrateOn:false: the level-up pop-up still comes');
  b = await open(base({ levelsOn: false, xp: { ledger: [], base: 100, seen: 5, badges: {}, stats: {}, lb: 0 } }));
  ok(b.d.getElementById('xpHeaderRow').style.display !== 'none', 'old data levelsOn:false: the level row shows');
  await addEntry(b, 'ข้าว 40');
  ok(b.w.JamXp.total() === 115, 'EXP counts (entry 2 + daily 3 + first 10): ' + b.w.JamXp.total());
  b = await open(base({}));
  ok(!b.d.getElementById('levelsOnToggle') && !b.d.getElementById('celebrateToggle'), 'Settings: no switches for the level row or the pop-up');

  // ---------- 6. header text (no greeting word), Thai / English ----------
  b = await open(base({ profile: { name: 'นัท' } }));
  ({ w, d } = b);
  ok(T(d.getElementById('headerGreeting')) === 'นัท' && !/สวัสดี|อรุณ|คุณ/.test(T(d.querySelector('header'))), 'header: name only, no "คุณ", no greeting: ' + T(d.getElementById('headerGreeting')));
  ok(/ผู้เริ่มต้น/.test(T(d.getElementById('xpRowTitle'))), 'level title in Thai');
  b = await open(base({ lang: 'en', profile: { name: 'นัท' } }));
  ({ w, d } = b);
  ok(!/Good (morning|evening|afternoon)|Hello|Hi,/.test(T(d.querySelector('header'))), 'English header: no greeting word: ' + T(d.getElementById('headerGreeting')));
  ok(!TH.test(T(d.getElementById('xpHeaderRow'))) && /Beginner/.test(T(d.getElementById('xpRowTitle'))), 'English: level row has no Thai: ' + T(d.getElementById('xpHeaderRow')));

  // ---------- 7. level sheet (old badges / counters in the stored data are dropped) ----------
  b = await open(base({ lang: 'en' }), '2026-12-17');
  ({ w, d } = b);
  ['2026-12-14', '2026-12-15', '2026-12-16'].forEach(() => {});
  const x = st(w).xp;
  ['2026-12-14', '2026-12-15', '2026-12-16'].forEach((dd, i) => { x.ledger.push({ k: 'd:' + dd, ty: 'daily', a: 3, d: dd, t: 1 + i }, { k: 'bk:' + dd, ty: 'backup', a: 3, d: dd, t: 10 + i }); });
  const s0 = st(w); s0.xp = x;
  b = await open(s0, '2026-12-17');
  ({ w, d } = b);
  b.d.getElementById('xpHeaderRow').click(); await sleep(60);
  const sheet = d.getElementById('levelSheet');
  ok(sheet.style.display === 'flex', 'tap on the row opens the level sheet');
  ok(!d.querySelector('#levelSheetBody .xp-quest, #levelSheetBody .xp-badge, #levelSheetBody [data-badge]') && !/quest|badge/i.test(T(sheet)), 'the sheet has no quests and no badges');
  ok(!/Recent EXP|EXP ล่าสุด/.test(T(sheet)) && d.querySelectorAll('#levelSheetBody .xp-plus').length === 1, 'no "recent EXP" list (only today\'s total)');
  ok([...d.querySelectorAll('#levelSheetBody > *')].length === 4, 'sheet parts: level, today, note, share button');
  ok(!TH.test(T(sheet)), 'English sheet has no Thai: ' + (T(sheet).match(/.{0,20}[ก-๛]+.{0,20}/) || [''])[0]);
  ok(/\d+ EXP to Lv \d+/.test(T(sheet)) && /Today/.test(T(sheet)), 'sheet shows the EXP left to the next level');
  // a week with entries on 4 days, 3 backups and a review gives only the normal EXP (no extra chest any more)
  await addEntry(b, 'rice 30');
  const t1 = w.JamXp.total();
  w.switchScreen('screen-list'); await until(() => w.JamXp.total() > t1);
  const xx = st(w).xp;
  ok(w.JamXp.total() === t1 + 8 && !xx.ledger.some(e => e.ty === 'chest' || e.ty === 'quest'), 'weekly review: +8 only, no chest: ' + JSON.stringify(xx.ledger.map(e => e.ty + ':' + e.a)));
  d.getElementById('levelSheetClose').click(); await sleep(30);
  ok(sheet.style.display === 'none', 'close button hides the sheet');
  // ---------- 7b. no level path list on the sheet (removed on request; the days are still saved) ----------
  const path = {}; for (let L = 2; L <= 20; L++) path[L] = '2026-11-' + String(L + 5).padStart(2, '0');
  b = await open(base({ xp: { ledger: [], base: w.JamXp.at[20] + 5, seen: 20, badges: {}, stats: {}, lb: 0, path, init: 2 } }));
  ({ w, d } = b);
  w.openLevelSheet(); await sleep(40);
  const sb2 = T(d.getElementById('levelSheetBody'));
  ok(!/เส้นทางเลเวล|Level path|ดูทั้งหมด/.test(sb2) && !d.getElementById('xpPathToggle') && !d.querySelector('#levelSheetBody .xp-hist'), 'level sheet: no level path list: ' + sb2.slice(0, 120));
  ok(Object.keys(st(w).xp.path || {}).length === 19, 'the days each level was reached are still kept in the data');
  const bad2 = w.JamXp.sanitize({ ledger: [], base: 0, path: { 5: '2026-01-01', x: 'y', 2: 'bad' } });
  ok(Object.keys(bad2.path).length === 0, 'path: levels above the real level or bad dates are dropped');

  // ---------- 8. bad data / merge ----------
  const bad = w.JamXp.sanitize({ ledger: [{ k: 'a', ty: 'entry', a: 99999, d: '2026-12-15', t: 1 }, { k: 'a', ty: 'entry', a: 5, d: '2026-12-15', t: 2 }, { k: 'b', ty: 'hack', a: 5, d: '2026-12-15', t: 1 }, null, 'x', { k: 'c', ty: 'entry', a: 5, d: 'nope', t: 1 }],
    base: -5, stats: { entries: 'x' }, badges: { evil: '2026-01-01' }, seen: 9999,
    xtra: 'x' });
  ok(bad.ledger.length === 1 && bad.ledger[0].a <= 60 && bad.base === 0 && !('badges' in bad) && !('stats' in bad) && !('xtra' in bad) && bad.seen === w.JamXp.levelOf(60), 'sanitize: limits, no duplicates, no unknown types, old badge / counter fields dropped: ' + JSON.stringify(bad).slice(0, 160));
  const oldQ = w.JamXp.sanitize({ ledger: [{ k: 'qc:2026-12-14', ty: 'chest', a: 10, d: '2026-12-15', t: 1 }, { k: 'q:2026-12-14:1', ty: 'quest', a: 0, d: '2026-12-15', t: 2 }, { k: 'e:1', ty: 'entry', a: 2, d: '2026-12-15', t: 3 }] });
  ok(oldQ.ledger.length === 1 && oldQ.ledger[0].ty === 'entry', 'old quest / chest lines in a file are dropped');
  ok(w.JamXp.sanitize(null).ledger.length === 0 && w.JamXp.sanitize('x').base === 0 && w.JamXp.sanitize([]).seen === 1, 'sanitize: not an object gives a clean start');
  const A = { ledger: [{ k: 'k1', ty: 'entry', a: 2, d: '2026-12-01', t: 1 }, { k: 'k2', ty: 'backup', a: 3, d: '2026-12-02', t: 2 }], base: 10, stats: { entries: 5 }, badges: { first_entry: '2026-12-01' }, seen: 2, lb: 0 };
  const B = { ledger: [{ k: 'k2', ty: 'backup', a: 3, d: '2026-12-02', t: 2 }, { k: 'k3', ty: 'entry', a: 2, d: '2026-12-03', t: 3 }], base: 4, stats: { entries: 9 }, badges: { first_entry: '2026-12-03', backup_first: '2026-12-02' }, seen: 1, lb: 0 };
  const M = w.JamXp.merge(A, B);
  ok(M.ledger.length === 3 && M.ledger.reduce((s, e) => s + e.a, 0) === 7 && M.base === 10 && !('badges' in M), 'merge: same key counted once, bigger base kept');

  // ---------- 9. share card ----------
  // only a PICTURE is shared: no text, no link, no web address (a link opened the app instead of the level)
  let net = 0, shared = null, copied = null, downloads = [];
  const ctxLog = [];
  const preDraw = ww => {
    ww.fetch = () => { net++; return Promise.reject(new Error('no network')); };
    ww.XMLHttpRequest = function () { net++; };
    ww.HTMLCanvasElement.prototype.getContext = function () {
      const fn = () => {};
      return { fillRect: fn, fillText: (s) => ctxLog.push(String(s)), beginPath: fn, arc: fn, fill: fn, createLinearGradient: () => ({ addColorStop: fn }), measureText: s => ({ width: String(s).length * 10 }), set fillStyle(v) {}, set font(v) {}, set textAlign(v) {}, set textBaseline(v) {} };
    };
    ww.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new ww.Blob(['png'], { type: 'image/png' })); };
    Object.defineProperty(ww.navigator, 'clipboard', { value: { writeText: async t => { copied = t; } }, configurable: true });
    ww.URL.createObjectURL = () => 'blob:test'; ww.URL.revokeObjectURL = () => {};
    ww.HTMLAnchorElement.prototype.click = function () { downloads.push(this.download); };
  };
  const phone = ww => { // a phone that can put a picture in its share sheet
    preDraw(ww);
    ww.navigator.canShare = o => !!(o && o.files && o.files.length);
    ww.navigator.share = async data => { shared = data; };
  };
  b = await open(base({ transactions: [{ id: 'z', date: '2026-12-15', note: 'เงินเดือน secret', amount: 98765, type: 'income', tagId: 'salary', tagName: 'x', accountId: 'main', accountName: 'Cash', currency: 'THB' }], profile: { name: 'สมชาย ใจดี' }, lastGreetDate: '2026-12-15', xp: { ledger: [], base: 500, seen: 99, lb: 0 } }), '2026-12-15', phone);
  ({ w, d } = b);
  await sleep(300);
  ctxLog.length = 0;
  net = 0; // only what the share screen itself does is counted (not the app's start-up)
  const netUrls = [];
  // (the app's own daily bank-holiday sync may start at any moment: it is not the share screen, so it is not counted)
  w.fetch = u => { if (!/bot-holidays/.test(String(u))) { net++; netUrls.push(String(u)); } return Promise.reject(new Error('no network')); };
  w.openShareCard({ level: 12 }); await sleep(60);
  const sm = d.getElementById('shareCardModal');
  ok(sm.style.display === 'flex' && d.getElementById('xpShareCanvas').width === 1080 && d.getElementById('xpShareCanvas').height === 1920, 'preview opens with a 1080x1920 card');
  ok(!d.getElementById('xpShareText') && !d.getElementById('xpCopyBtn') && !d.querySelector('#shareCardBody textarea'), 'no caption box and no copy-text button');
  ok(/แชร์รูป \/ บันทึกรูป/.test(T(d.getElementById('xpShareBtn'))) && /คัดลอกลิงก์แอป/.test(T(d.getElementById('xpCopyLinkBtn'))) && d.querySelectorAll('#shareCardBody .xp-btn').length === 2, 'two buttons: "แชร์รูป / บันทึกรูป" and "คัดลอกลิงก์แอป"');
  ok(/วางในโพสต์/.test(T(sm)), 'the screen says to paste the link in the post');
  d.querySelector('[data-ratio="1:1"]').click(); await sleep(30);
  ok(d.getElementById('xpShareCanvas').height === 1080, '1:1 size works');
  const drawn = ctxLog.join(' | ');
  ok(/Level 12/.test(drawn) && /JamNian/.test(drawn) && /Lv 12 \/ 200/.test(drawn), 'picture shows the level, "Lv 12 / 200" and the app name: ' + drawn.slice(0, 90));
  ok(/jingjoja2006\.github\.io\/jamnian(?!\/)/.test(drawn) && !/https?:/.test(drawn), 'the short web address is on the picture (no "https://"): ' + (drawn.match(/[^|]*github[^|]*/) || [''])[0]);
  ok(!/98765|98,765|secret|สมชาย|เงินเดือน|฿/.test(drawn), 'picture holds no money or personal data');
  d.getElementById('xpShareBtn').click(); await until(() => shared);
  ok(shared && shared.files && shared.files.length === 1 && /^jamnian-level-12\.png$/.test(shared.files[0].name), 'share: the picture file (no personal data in its name)');
  ok(shared && !('text' in shared) && !('url' in shared) && !('title' in shared), 'share: no text, no link, no title: ' + JSON.stringify(Object.keys(shared || {})));
  shared = null;
  d.getElementById('xpCopyLinkBtn').click(); await until(() => copied && /คัดลอกลิงก์แล้ว/.test(T(d.getElementById('toastNotification'))));
  ok(copied === 'https://jingjoja2006.github.io/jamnian/' && /คัดลอกลิงก์แล้ว/.test(T(d.getElementById('toastNotification'))), 'copy app link: the link is copied and the message says to paste it: ' + copied);
  ok(!shared, 'copying the link does not open sharing');
  copied = null;
  w.navigator.share = async () => { const e = new Error('cancel'); e.name = 'AbortError'; throw e; };
  const toast0 = T(d.getElementById('toastNotification'));
  d.getElementById('xpShareBtn').click(); await sleep(400);
  const toast1 = T(d.getElementById('toastNotification'));
  ok(downloads.length === 0 && copied === null && (toast1 === toast0 || !/แชร์|share|บันทึก|save/i.test(toast1)), 'closing the share sheet does nothing (no download, no message): ' + toast1);
  w.navigator.share = async () => { const e = new Error('late'); e.name = 'NotAllowedError'; throw e; };
  d.getElementById('xpShareBtn').click(); await until(() => /แตะแชร์อีกครั้ง/.test(T(d.getElementById('toastNotification'))));
  ok(/แตะแชร์อีกครั้ง/.test(T(d.getElementById('toastNotification'))) && downloads.length === 0, 'share sheet refused: asks to tap again');
  ok(net === 0, 'the share screen never touches the network (' + net + ' ' + netUrls.join(' ') + ')');
  w.closeShareCard(); await sleep(20);
  ok(sm.style.display === 'none', 'share preview closes');
  // a computer / phone without picture sharing: the button saves the picture
  b = await open(base({ xp: { ledger: [], base: 500, seen: 99, lb: 0 } }), '2026-12-15', preDraw);
  b.w.openShareCard({ level: 7 }); await sleep(60);
  ok(/บันทึกรูป/.test(T(b.d.getElementById('xpShareBtn'))) && !/แชร์รูป/.test(T(b.d.getElementById('xpShareBtn'))), 'no picture sharing: the button is "บันทึกรูป"');
  b.d.getElementById('xpShareBtn').click(); await until(() => downloads.length);
  ok(downloads[0] === 'jamnian-level-7.png', 'it downloads the picture: ' + downloads.join(','));
  ok(copied === null, 'no text is copied anywhere');
  // a device that cannot draw: nothing to share
  b = await open(base({}), '2026-12-15');
  b.w.openShareCard({ level: 3 }); await sleep(40);
  ok(b.d.getElementById('shareCardModal').style.display === 'flex' && b.d.getElementById('xpShareNoDraw').style.display !== 'none' && b.d.getElementById('xpShareCanvas').style.display === 'none' && b.d.getElementById('xpShareBtn').style.display === 'none', 'cannot draw: the picture and the button are hidden, a note is shown');
  ok(!/[A-Za-z]/.test(T(b.d.getElementById('xpShareNoDraw')).replace(/JamNian/g, '')), 'Thai note in Thai mode');

  // ---------- 10. budget warning in จำเนียรบอก (daily), % colours, debt rating ----------
  const spend = (n, amt) => ({ id: 'sp' + n, date: '2026-12-10', note: 'ข้าว', amount: amt, type: 'expense', tagId: 'food', tagName: 'อาหาร', accountId: 'main', accountName: 'Cash', currency: 'THB' });
  const pctCase = async amt => { const bb = await open(base({ transactions: [spend(1, amt)] })); return bb; };
  b = await pctCase(8550); // 95%
  ({ w, d } = b);
  ok(d.getElementById('smartWarningBanner').style.display === 'none', 'Home: no warning card at 95% (it is in จำเนียรบอก)');
  ok(d.getElementById('budgetPercentText').classList.contains('text-rose-300') && /gauge-g5/.test(d.getElementById('budgetBarFill').className), '95%: red text and red bar');
  w.openNotificationCenterModal(); await sleep(40);
  const nc = T(d.getElementById('notificationListContainer'));
  ok(/ใกล้แตะวงเงิน/.test(nc) && /ปรับงบ/.test(nc), 'จำเนียรบอก: 80%+ warning with "ปรับงบ": ' + nc.slice(0, 120));
  const keys0 = (st(w).readNotificationKeys || []).length;
  w.acknowledgeAllNotifications(); await sleep(40);
  ok((st(w).readNotificationKeys || []).some(k => k === 'warning_nearbudget_2026-12-01_2026-12-15'), 'the key holds today: read today only');
  const s1 = st(w);
  b = await open(s1, '2026-12-16'); // the next day
  b.w.openNotificationCenterModal(); await sleep(40);
  ok(/ใกล้แตะวงเงิน/.test(T(b.d.getElementById('notificationListContainer'))), 'next day: the warning comes again');
  const btn = [...b.d.querySelectorAll('#notificationListContainer [data-n-act]')].find(x => /ปรับงบ/.test(T(x)));
  if (btn) btn.click(); await sleep(80);
  ok(btn && b.d.getElementById('screen-settings').classList.contains('active') && b.d.querySelector('details[data-section="budget"]').open, '"ปรับงบ" opens Settings → budget');
  b = await pctCase(7290); ({ w, d } = b); // 81%
  ok(d.getElementById('budgetPercentText').classList.contains('text-orange-300') && /gauge-g4/.test(d.getElementById('budgetBarFill').className), '81%: orange text and bar');
  b = await pctCase(3000); ({ w, d } = b); // 33%
  ok(d.getElementById('budgetPercentText').classList.contains('text-emerald-300') && /gauge-g1/.test(d.getElementById('budgetBarFill').className) && !d.getElementById('budgetPercentText').classList.contains('text-gold-satin'), '33%: green text and bar');
  // debt rating (installments only) on the plan card
  const plan = async instAmt => { const bb = await open(base({ budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false, salaryAmount: 30000 },
    recurring: [{ id: 'r1', title: 'ค่าเช่า', amount: 9000, dayOfMonth: 5, accountId: 'main', lastProcessedMonth: '2026-12' }],
    installments: [{ id: 'i1', title: 'รถ', total: instAmt * 10, months: 10, dayOfMonth: 20, paidCount: 1, startDate: '2026-11-20', lastProcessedMonth: '2026-11', accountId: 'main' }] })); bb.w.switchScreen('screen-plan'); await sleep(40); return bb; };
  // fixed costs = bills (9,000) + installment, of a 30,000 salary; the debt part on its own line
  b = await plan(3000); ({ w, d } = b); // 12,000 = 40%
  ok(/ภาระประจำ = 40%/.test(T(d.getElementById('planRatioText'))) && /🟢 ดี/.test(T(d.getElementById('planRatioLevel'))) && /ค่าผ่อน \(หนี้\) 10%/.test(T(d.getElementById('planBillsRatio'))), 'plan: bills + installments 40% = good, debt 10% shown: ' + T(d.getElementById('planRatioText')) + ' | ' + T(d.getElementById('planBillsRatio')));
  ok(/ออมรอบนี้|^$/.test(T(d.getElementById('planSavingsRatio'))) && /เป้าหมายออม/.test(T(d.getElementById('planGoalsLine'))), 'plan: savings and goals lines are still there');
  // bank guide: up to 42% fine • 43-49% getting too high • 50%+ danger
  b = await plan(3600); ({ w, d } = b); // 12,600 = 42%
  ok(T(d.getElementById('planRatioLevel')) === '🟢 ดี', 'plan: 42% = still good: ' + T(d.getElementById('planRatioLevel')));
  b = await plan(4500); ({ w, d } = b); // 13,500 = 45%
  ok(T(d.getElementById('planRatioLevel')) === '🟡 เริ่มเกินตัว' && /whitespace-nowrap/.test(d.getElementById('planRatioLevel').className) && /bg-yellow-400/.test(d.getElementById('planRatioFill').className), 'plan: 45% = yellow, getting too high: ' + T(d.getElementById('planRatioLevel')));
  b = await plan(6000); ({ w, d } = b); // 15,000 = 50%
  ok(T(d.getElementById('planRatioLevel')) === '🔴 อันตราย' && /bg-rose-500/.test(d.getElementById('planRatioFill').className), 'plan: 50% = danger: ' + T(d.getElementById('planRatioLevel')));
  b = await open(base({ lang: 'en', budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false, salaryAmount: 30000 },
    installments: [{ id: 'i1', title: 'car', total: 90000, months: 10, dayOfMonth: 20, paidCount: 1, startDate: '2026-11-20', lastProcessedMonth: '2026-11', accountId: 'main' }] }));
  b.w.switchScreen('screen-plan'); await sleep(60);
  const planEn = T(b.d.getElementById('planSummaryCard'));
  ok(!TH.test(planEn.replace(/car|฿/g, '')), 'plan card in English has no Thai: ' + (planEn.match(/.{0,20}[ก-๛]+.{0,20}/) || [''])[0]);

  // the level row keeps Thai marks below the line (ู in ผู้เริ่มต้น): no line-height 1, size follows the screen
  const appCss = fs.readFileSync(require('path').join(ROOT, 'frontend', 'css', 'app.css'), 'utf8');
  const rowRule = (appCss.match(/\.xp-row \{[^}]*\}/) || [''])[0];
  ok(/line-height:\s*1\.6/.test(rowRule) && !/line-height:\s*1;/.test(rowRule) && /font-size:\s*clamp\(/.test(rowRule), 'level row: line-height 1.6 and a screen-based font size: ' + rowRule.slice(0, 80));
  ok(/\.xp-row-title \{[^}]*line-height:\s*1\.6/.test(appCss), 'level title keeps room for Thai marks');
  // ---------- 11. account types: a savings account is not "money left" ----------
  {
    const T2 = (id, o) => Object.assign({ id, date: '2026-12-05', note: 'x', amount: 100, type: 'expense', tagId: 'food', tagName: 'อาหาร', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
    const accs = [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'sav', name: 'พักเงิน', currency: 'THB', kind: 'savings' }];
    const txs = [
      T2('i1', { type: 'income', amount: 30000, note: 'เงินเดือน', tagId: 'salary', tagName: 'เงินเดือน' }),
      T2('i2', { type: 'income', amount: 10000, note: 'ยกมา', tagId: 'salary', tagName: 'เงินเดือน', accountId: 'sav', accountName: 'พักเงิน' }),
      T2('t1', { type: 'transfer', amount: 2000, tagId: 'transfer', tagName: 'โอน', toAccountId: 'sav', toAccountName: 'พักเงิน' }),
      T2('t2', { type: 'transfer', amount: 500, tagId: 'transfer', tagName: 'โอน', accountId: 'sav', accountName: 'พักเงิน', toAccountId: 'main', toAccountName: 'Cash' }),
      T2('e1', { amount: 1000 }),
      T2('e2', { amount: 300, accountId: 'sav', accountName: 'พักเงิน' })];
    b = await open(base({ accounts: accs, transactions: txs }));
    ({ w, d } = b);
    const tx = id => T(d.getElementById(id));
    ok(tx('cashflowIncomeText') === '฿30,000.00', 'savings account: income put straight into it is not this cycle\'s income: ' + tx('cashflowIncomeText'));
    ok(tx('cashflowSavingsText') === '-฿1,500.00', 'moved in 2,000 = saved, taken out 500 = less saved: ' + tx('cashflowSavingsText'));
    ok(tx('cashflowLivingText') === '-฿1,000.00' && tx('cashflowBillsText') === '-฿0.00', 'spending from the savings account is not lifestyle and not a bill: ' + tx('cashflowLivingText') + ' ' + tx('cashflowBillsText'));
    ok(tx('cashflowNetRemainingText') === '฿27,500.00', 'money left = 30,000 − 1,500 − 1,000: ' + tx('cashflowNetRemainingText'));
    ok(tx('cashflowSavingsBalance') === 'ในบัญชีออม ฿11,200.00' && d.getElementById('cashflowSavingsBalance').style.display !== 'none', 'savings box shows what the savings accounts hold (10,000 + 2,000 − 500 − 300): ' + tx('cashflowSavingsBalance'));
    ok(st(w).accounts.find(a => a.id === 'sav').kind === 'savings' && st(w).accounts.find(a => a.id === 'main').kind === 'spend', 'account type is saved');
    d.querySelector('[data-wallet-open="sav"]').click(); d.querySelector('[data-kind-open="sav"]').click();
    const kindNow = id => { const p = d.querySelector(`[data-kind-panel="${id}"] [aria-pressed="true"]`); return p ? p.getAttribute('data-kind-set') : ''; };
    ok(kindNow('sav') === 'savings' && d.querySelectorAll('[data-kind-panel="sav"] [data-kind-set]').length === 5, 'wallet page: type list with 5 types (2.0: + 💳 บัตรเครดิต), savings chosen');
    const pick = async (id, v) => {
      if (!d.querySelector(`[data-kind-open="${id}"]`)) d.querySelector(`[data-wallet-open="${id}"]`).click();
      if (!d.querySelector(`[data-kind-panel="${id}"]`)) d.querySelector(`[data-kind-open="${id}"]`).click();
      d.querySelector(`[data-kind-panel="${id}"] [data-kind-set="${v}"]`).click(); await sleep(60);
    };
    // the only spending account keeps its type
    await pick('main', 'savings');
    ok(st(w).accounts.find(a => a.id === 'main').kind === 'spend' && kindNow('main') === 'spend', 'at least one spending account is kept');
    // holding: counted like spending (its income counts, moving money is nothing), shown on its own line
    await pick('sav', 'hold');
    ok(st(w).accounts.find(a => a.id === 'sav').kind === 'hold' && tx('cashflowIncomeText') === '฿40,000.00' && tx('cashflowSavingsText') === '-฿0.00' && d.getElementById('cashflowSavingsBalance').style.display === 'none', 'holding account: income counts, transfers are not savings: ' + tx('cashflowIncomeText') + ' ' + tx('cashflowSavingsText'));
    ok(!d.getElementById('cashflowHoldBalance') && tx('cashflowNetRemainingText') === '฿38,700.00', 'money left stays the plain net figure: income 40,000 − bills 0 − savings 0 − lifestyle 1,300 (1,000 + 300 from the holding account), no wallet line inside it: ' + tx('cashflowNetRemainingText'));
    // investment: like savings, its own figure
    await pick('sav', 'invest');
    ok(tx('cashflowIncomeText') === '฿30,000.00' && tx('cashflowSavingsBalance') === '📈 ฿11,200.00', 'investment account: like savings, shown as 📈: ' + tx('cashflowSavingsBalance'));
    await pick('sav', 'savings');
    // an income that was old money becomes the opening amount: not income any more, the wallet keeps its money
    w.openEditModal('i2'); await sleep(30);
    const ob = d.getElementById('editToOpeningBtn');
    ok(ob && ob.style.display !== 'none', 'edit window: "make it the opening amount" for an income entry');
    ob.click(); await sleep(30);
    const cbtn = [...d.querySelectorAll('#actionConfirmModal button')].find(x => /เปลี่ยนเป็นยอดยกมา/.test(T(x)));
    if (cbtn) cbtn.click(); await sleep(80);
    ok(!st(w).transactions.some(t => t.id === 'i2') && st(w).accounts.find(a => a.id === 'sav').opening === 10000 && tx('cashflowSavingsBalance') === 'ในบัญชีออม ฿11,200.00', 'opening amount: entry gone, wallet keeps 11,200: ' + tx('cashflowSavingsBalance'));
    w.openEditModal('e1'); await sleep(30);
    ok(d.getElementById('editToOpeningBtn').style.display === 'none', 'no opening-amount button on an expense');
    w.closeEditModal();
    // 💼 ยอดรวมบัญชี: every wallet's money now; the money you can use and the savings are two separate groups
    const bl = () => T(d.getElementById('accountBalancesList'));
    ok(d.getElementById('accountBalancesBox').style.display !== 'none' && /ยอดรวมบัญชี/.test(T(d.getElementById('accountBalancesToggle'))), 'the wallet totals card is back on Home');
    ok(/Cash.*฿27,500\.00/.test(bl()) && /แยกต่างหาก ไม่รวมในยอดใช้ได้.*พักเงิน.*฿11,200\.00/.test(bl()), 'Cash 30,000 − 2,000 + 500 − 1,000 = 27,500; the savings wallet 11,200 sits under "kept apart": ' + bl().slice(0, 170));
    ok(!/รวมเงินที่ใช้ได้/.test(bl()), 'one usable wallet: no total row (it would repeat the same number)');
    // match the bank balance: the real balance is typed, the difference becomes the opening amount
    const net0 = tx('cashflowNetRemainingText');
    d.querySelector('[data-wallet-open="main"]').click();
    d.querySelector('[data-reconcile="main"]').click(); await sleep(40);
    ok(!!d.getElementById('reconcileInput') && /฿27,500\.00/.test(T(d.querySelector('label[for="reconcileInput"]'))), 'match box shows the app\'s balance: ' + T(d.querySelector('label[for="reconcileInput"]')));
    d.getElementById('reconcileInput').value = '28670.51';
    d.querySelector('[data-reconcile-save="main"]').click(); await sleep(80);
    ok(st(w).accounts.find(a => a.id === 'main').opening === 1170.51 && !d.getElementById('reconcileInput'), 'difference 1,170.51 saved as the opening amount');
    ok(tx('cashflowNetRemainingText') === net0 && tx('cashflowIncomeText') === '฿30,000.00', 'money left and income do not change: ' + tx('cashflowNetRemainingText'));
    ok(/Cash.*฿28,670\.51/.test(bl()), 'the card now matches the bank: ' + bl().slice(0, 90));
    d.querySelector('[data-reconcile="main"]').click(); await sleep(30);
    d.getElementById('reconcileInput').value = '28000';
    d.querySelector('[data-reconcile-save="main"]').click(); await sleep(60);
    ok(st(w).accounts.find(a => a.id === 'main').opening === 500, 'matching again: the opening amount follows (1,170.51 − 670.51 = 500)');
    // the link on the card goes to Settings → wallets
    d.querySelector('#accountBalancesList [data-action="openSettingsSection"]').click(); await sleep(60);
    ok(d.getElementById('screen-settings').classList.contains('active') && d.querySelector('details[data-section="accounts"]').open, 'the card links to the wallet settings (where the bank balance is matched)');
    w.switchScreen('screen-chat'); await sleep(30);
    // add a wallet with a type and an opening amount
    d.getElementById('newAccountName').value = 'ออมฉุกเฉิน'; d.getElementById('newAccountKind').value = 'savings'; d.getElementById('newAccountOpening').value = '5000';
    d.getElementById('addAccountForm').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await sleep(60);
    ok(st(w).accounts.some(a => a.name === 'ออมฉุกเฉิน' && a.kind === 'savings' && a.opening === 5000) && d.getElementById('newAccountKind').value === 'spend', 'new wallet with a type and an opening amount');
    ok(tx('cashflowSavingsBalance') === 'ในบัญชีออม ฿16,200.00' && tx('cashflowIncomeText') === '฿30,000.00', 'opening amount counts in the savings line, not in income');
    ok(/รวมเงินออมและลงทุน \(บาท\)\s*฿16,200\.00/.test(bl()) && !/รวมเงินที่ใช้ได้/.test(bl()) && tx('cashflowNetRemainingText') === net0, 'two savings wallets: their own total; money left still excludes all of it: ' + bl().slice(0, 200));
    // a second spending wallet: the usable total appears and adds only the usable wallets
    d.getElementById('newAccountName').value = 'C'; d.getElementById('newAccountKind').value = 'spend'; d.getElementById('newAccountOpening').value = '300';
    d.getElementById('addAccountForm').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await sleep(60);
    ok(/รวมเงินที่ใช้ได้ \(บาท\)\s*฿28,300\.00/.test(bl()), 'usable total = Cash 28,000 + C 300 = 28,300, no savings in it: ' + bl().slice(0, 200));
    // deleting a wallet that has entries: ask where they go (nothing is lost)
    d.querySelector('[data-remove-account="main"]').click(); await sleep(60);
    const wm = d.getElementById('walletMoveModal');
    ok(wm.style.display === 'flex' && /ย้ายไปที่กระเป๋าไหน/.test(T(wm)) && d.getElementById('walletMoveTarget').value === st(w).accounts.find(a => a.name === 'C').id, 'wallet with entries: asks where to move them, same type first: ' + T(wm).slice(0, 120));
    ok(/ยอดยกมา/.test(T(d.getElementById('walletMoveNotes'))), 'tells that the opening amount goes with them');
    const idC = st(w).accounts.find(a => a.name === 'C').id;
    const nMain = st(w).transactions.filter(t => t.accountId === 'main' || t.toAccountId === 'main').length;
    d.getElementById('walletMoveOkBtn').click(); await sleep(80);
    const s2 = st(w);
    ok(!s2.accounts.some(a => a.id === 'main') && !s2.transactions.some(t => t.accountId === 'main' || t.toAccountId === 'main') && s2.transactions.filter(t => t.accountId === idC || t.toAccountId === idC).length >= nMain, 'wallet deleted, its ' + nMain + ' entries moved to C, none lost');
    ok(s2.transactions.some(t => t.id === 'i1' && t.accountId === idC && t.accountName === 'C') && s2.accounts.find(a => a.id === idC).opening === 800, 'entries renamed to the new wallet; opening 500 + 300 = 800: ' + s2.accounts.find(a => a.id === idC).opening);
    ok(wm.style.display !== 'flex' && tx('cashflowIncomeText') === '฿30,000.00' && tx('cashflowNetRemainingText') === net0, 'the salary card is the same after the move (same type): ' + tx('cashflowNetRemainingText'));
    // the last spending wallet stays
    d.querySelector(`[data-wallet-open="${idC}"]`).click();
    d.querySelector(`[data-remove-account="${idC}"]`).click(); await sleep(60);
    ok(wm.style.display !== 'flex' && st(w).accounts.some(a => a.id === idC), 'the last spending wallet cannot be deleted');
    // a wallet with no entries: asks first, then goes (its opening amount goes with it)
    const idE = st(w).accounts.find(a => a.name === 'ออมฉุกเฉิน').id;
    d.querySelector(`[data-wallet-open="${idE}"]`).click();
    d.querySelector(`[data-remove-account="${idE}"]`).click(); await sleep(60);
    const delBtn = [...d.querySelectorAll('#actionConfirmModal button')].find(x => /ลบกระเป๋า/.test(T(x)));
    ok(!!delBtn && /ยอดยกมา/.test(T(d.getElementById('actionConfirmModal'))), 'empty wallet: asks first and says its opening amount goes too');
    if (delBtn) delBtn.click(); await sleep(60);
    ok(!st(w).accounts.some(a => a.id === idE), 'empty wallet deleted');
    // English
    b = await open(base({ lang: 'en', accounts: accs, transactions: txs }));
    ok(/In savings ฿11,200\.00/.test(T(b.d.getElementById('cashflowSavingsBalance'))), 'English savings line: ' + T(b.d.getElementById('cashflowSavingsBalance')));
    // the new parts only (the rest of the section has its own English checks; wallet names are the user's)
    const enAcc = ['topupSettingsBox', 'newAccountKindHint', 'moneyStyleOpenBtn'].map(id => T(b.d.getElementById(id))).join(' | ')
      + ' | ' + T(b.d.querySelector('label[for="newAccountKind"]').parentElement.parentElement)
      + ' | ' + [...b.d.querySelectorAll('[data-wallet-row]')].map(T).join(' ');
    b.d.querySelector('[data-wallet-open="sav"]').click(); b.d.querySelector('[data-kind-open="sav"]').click();
    const enPage = T(b.d.getElementById('walletScreenBody')) + ' | ' + T(b.d.getElementById('walletScreenBackBtn'));
    const enAll = (enAcc + ' | ' + enPage).replace(/พักเงิน|฿/g, ''); // (the wallet's own name; the baht sign is not Thai text)
    ok(!TH.test(enAll), 'English wallet list, wallet page, types, opening amount and top-up have no Thai: ' + (enAll.match(/.{0,25}[ก-๛]+.{0,25}/) || [''])[0]);
    // the money-style question when the 2nd wallet is added; "park it" sets holding + the top-up button
    b = await open(base({}));
    ({ w, d } = b);
    d.getElementById('newAccountName').value = 'B'; d.getElementById('addAccountForm').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
    await until(() => d.getElementById('moneyStyleModal').style.display === 'flex', 3000);
    // 2.0: the 3 fixed ways became short questions (wallets.test.js v200c has the full checks): skip Q1 and Q2,
    // "park it, then move some bit by bit" = yes (B parks the money, top-up 1,000), skip Q4, save
    ok(d.getElementById('moneyStyleModal').style.display === 'flex' && /ข้อ 1\/4/.test(T(d.getElementById('msProgress'))), 'second wallet: the money-style questions open at question 1');
    d.getElementById('msSkipQBtn').click(); await sleep(20);
    d.getElementById('msSkipQBtn').click(); await sleep(20);
    d.querySelector('[data-ms-q="q3"][data-ms-v="yes"]').click(); await sleep(20);
    d.getElementById('msNextBtn').click(); await sleep(20);
    d.getElementById('msSkipQBtn').click(); await sleep(20);
    d.getElementById('msApplyBtn').click(); await sleep(60);
    const sb = st(w);
    const bAcc = sb.accounts.find(a => a.name === 'B');
    ok(bAcc.kind === 'hold' && sb.accounts[0].kind === 'spend' && sb.topup && sb.topup.from === bAcc.id && sb.topup.to === sb.accounts[0].id && sb.topup.amount === 1000 && sb.moneyStyleAsked === true, 'park-it way: B is holding, top-up B → main 1,000: ' + JSON.stringify(sb.topup));
    const tq = d.getElementById('topupQuickBtn');
    ok(tq && T(tq) === 'เติมเงิน 1000' && /Cash/.test(tq.getAttribute('aria-label')) && /topup-chip/.test(tq.className) && !/bg-gold-tint/.test(tq.className), 'top-up button: short like the other shortcuts (no 🔁, own calm colour), the wallet name read aloud: ' + (tq ? T(tq) + ' | ' + tq.getAttribute('aria-label') : 'none'));
    tq.click(); await sleep(60);
    const tt = st(w).transactions.find(t => t.type === 'transfer' && t.accountId === bAcc.id);
    ok(tt && tt.amount === 1000 && tt.toAccountId === sb.accounts[0].id && tt.date === '2026-12-15', 'one tap: a 1,000 transfer from B to the main wallet');
    ok(T(d.getElementById('cashflowSavingsText')) === '-฿0.00', 'top-up between holding and spending is not savings');
    // simple mode hides the types, the opening amounts and the top-up settings
    ok(/adv-only/.test(d.getElementById('topupSettingsBox').className) && /adv-only/.test((d.querySelector('[data-wallet-open]').click(), d.querySelector('[data-kind-open]').parentElement.className)) && /adv-only/.test(d.querySelector('[data-reconcile]').closest('section').className), 'simple mode hides wallet types, opening amounts and top-up');
  }

  // ---------- 12. holidays on the pay day (yellow) and the next cycle in Settings ----------
  {
    // pay day = the 29th, today 15 Dec 2026. A custom holiday on 29 Jan 2027 (the pay day) and one on 28 Jan (not the pay day)
    b = await open(base({ budget: { amount: 9000, limitOn: true, startDay: 29, mode: 'cycleDay', weekendRollback: true,
      customHolidays: [{ date: '2027-01-29', name: 'หยุดบริษัท' }, { date: '2027-01-28', name: 'หยุดอื่น' }] } }), '2026-12-15');
    ({ w, d } = b);
    const pay = d.querySelectorAll('#holidayPlanList .holiday-row.holiday-payday');
    ok(pay.length >= 1 && [...pay].every(r => /-29$/.test(r.getAttribute('data-holiday-date'))) && [...pay].some(r => r.getAttribute('data-holiday-date') === '2027-01-29' && /หยุดบริษัท/.test(T(r)) && /ตรงวันเงินเดือนออก/.test(T(r))), 'holiday plan: only holidays on the 29th are marked yellow: ' + [...pay].map(r => r.getAttribute('data-holiday-date')).join(','));
    ok(!d.querySelector('#holidayPlanList [data-holiday-date="2027-01-28"]').classList.contains('holiday-payday'), 'a holiday on another day is not marked');
    const chips = [...d.querySelectorAll('#customHolidaysListContainer span.holiday-payday')];
    ok(chips.length === 1 && /หยุดบริษัท/.test(T(chips[0])), 'the added-holiday chip on the pay day is marked too');
    ok(/สีเหลือง/.test(T(d.querySelector('#holidayPlanList .holiday-payday-legend'))), 'a short legend explains the yellow: ' + T(d.querySelector('#holidayPlanList .holiday-payday-legend')));
    const appCss2 = fs.readFileSync(require('path').join(ROOT, 'frontend', 'css', 'app.css'), 'utf8');
    ok(/holiday-row\.holiday-payday \.holiday-row-date[^{]*\{ color: #A16207/.test(appCss2) && /theme-dark[^{]*holiday-payday[^{]*\{ color: #FACC15/.test(appCss2), 'yellow on both themes (darker yellow on the light theme)');
    // customRange: no marks, no legend
    b = await open(base({ budget: { amount: 9000, limitOn: true, startDay: 29, mode: 'customRange', startDate: '2026-12-01', endDate: '2026-12-31', weekendRollback: true, customHolidays: [{ date: '2027-01-29', name: 'หยุดบริษัท' }] } }), '2026-12-15');
    ok(b.d.querySelectorAll('#holidayPlanList .holiday-payday').length === 0 && !b.d.querySelector('.holiday-payday-legend') && b.d.getElementById('budgetNextCycleBox').style.display === 'none', 'fixed dates: no yellow marks and no next-cycle box');
    // English
    b = await open(base({ lang: 'en', budget: { amount: 9000, limitOn: true, startDay: 29, mode: 'cycleDay', weekendRollback: true, customHolidays: [{ date: '2027-01-29', name: 'Company day' }] } }), '2026-12-15');
    ok(/Payday/.test(T(b.d.querySelector('#holidayPlanList .holiday-payday'))) && !TH.test(T(b.d.querySelector('#holidayPlanList .holiday-payday-legend'))), 'English: "Payday" tag and legend: ' + T(b.d.querySelector('#holidayPlanList .holiday-payday-legend')));
    // next cycle (today 15 Dec 2026, day 29: this cycle 29 Nov - 28 Dec, next 29 Dec 2026 - 28 Jan 2027)
    b = await open(base({ budget: { amount: 9000, limitOn: true, startDay: 29, mode: 'cycleDay', weekendRollback: true } }), '2026-12-15');
    const nc = T(b.d.getElementById('budgetNextCycleText'));
    ok(b.d.getElementById('budgetNextCycleBox').style.display !== 'none' && /รอบถัดไป: อ\. 29 ธ\.ค\. 26 ➔ พฤ\. 28 ม\.ค\. 27 \(31 วัน\)/.test(nc) && /ตรงวันทำการ/.test(nc), 'Settings: the next cycle with its dates, length and "not moved": ' + nc);
    // a holiday on the next payday moves it earlier: 29 Dec 2026 is a company holiday: the next cycle starts Monday 28 Dec
    b = await open(base({ budget: { amount: 9000, limitOn: true, startDay: 29, mode: 'cycleDay', weekendRollback: true, customHolidays: [{ date: '2026-12-29', name: 'หยุดบริษัท' }] } }), '2026-12-15');
    const nc2 = T(b.d.getElementById('budgetNextCycleText'));
    ok(/เลื่อนจากวันที่ 29 เพราะติดหยุดบริษัท/.test(nc2) && /เงินเดือนออกเร็วขึ้น/.test(nc2), 'next cycle: a holiday on its payday says the payday moves: ' + nc2);
    b = await open(base({ lang: 'en', budget: { amount: 9000, limitOn: true, startDay: 29, mode: 'cycleDay', weekendRollback: true } }), '2026-12-15');
    ok(/Next cycle/.test(T(b.d.getElementById('budgetNextCycleText'))) && !TH.test(T(b.d.getElementById('budgetNextCycleBox'))), 'English: next cycle has no Thai: ' + T(b.d.getElementById('budgetNextCycleBox')));
  }

  // header blank on iPhone after an entry: no backdrop blur on the header, the EXP glow has no animated box-shadow
  const hdrTag = (html.match(/<header [^>]*>/) || [''])[0];
  ok(hdrTag && !/backdrop-blur/.test(hdrTag) && !/@keyframes xpPulse \{[^}]*box-shadow/.test(appCss) && /\.xp-row\.xp-row-pulse::after/.test(appCss), 'header: no backdrop blur, EXP glow without box-shadow: ' + hdrTag);
  // the salary card head wraps on a narrow screen instead of pushing the title out (e2e_layout 320 xlarge en)
  ok(/#monthlyCashflowCard > \.cf-head \{ flex-wrap: wrap;/.test(appCss) && /#cashflowCollapseBtn \{ min-width: 9\.5rem; \}/.test(appCss), 'salary card head wraps on narrow screens');
  // leaving the app with a 3/5-minute auto-lock covers it, so the phone's saved picture is the lock screen (not Home)
  ok(/html\.pin-cover #pinLockScreen \{ display: flex !important; background-color: #FAFAF7; \}/.test(appCss) && !/html\.pin-cover #app-frame/.test(appCss) && /classList\.add\('pin-cover'\)/.test(html) && /addEventListener\('pagehide'/.test(html), 'pin-cover: an opaque lock screen on top while in the background; the app is not hidden (blank top bar on iPhone)');
  ok(/function repaintTopBar\(\)/.test(html) && /classList\.remove\('pin-cover'\); repaintTopBar\(\)/.test(html) && /renderBudgetSection\(\); scheduleFitAmounts\(\); \} catch \(e\) \{\} repaintTopBar\(\)/.test(html), 'the top bar is redrawn after the cover / the PIN lock goes away');

  console.log(`v200: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
}

require('./suite').runSuite('ui', [
  { name: 'ui', run: part_ui, weight: 8 },
  { name: 'datefmt', run: part_datefmt, weight: 4 },
  { name: 'v170', run: part_v170, weight: 27 },
  { name: 'v200', run: part_v200, weight: 70 }
]);
