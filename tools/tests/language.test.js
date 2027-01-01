// JamNian app tests (jsdom): language, texts and the About page
// Covers: Thai and English wording round by round, English on a new install, simple mode on a new install, version and maker in About, the Thai-era dates
// Merged from the old files: round25.js, round26.js, round27.js, round29.js, round31.js, round32.js, round40.js, v142.js, v143.js, v144.js.
// Each part below is one old test body, unchanged, in its own function (own variables, own counters).
// Usage: node tools/tests/language.test.js [k/n | part name]   (k/n = share k of n, parts dealt out by weight; see suite.js)
// Output: each part prints its own "N passed, M failed" line; the last line is "suite language: P parts, N passed, M failed".

// ==================== part: round25 (was round25.js) ====================
async function part_round25() {
// JamNian dev tool (not needed on the phone). English round 1: header, bottom menu, Settings, PIN lock screen. Usage: node round25.js
const fs = require('fs');
const { boot, sleep, readState, allStorage, pinIdle, lockIdle } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T18:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date) => ({ id, date, note: 'ข้าว', amount: 100, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'กระเป๋าหลัก', currency: 'THB' });
const base = o => Object.assign({ schemaVersion: 8, savedAt: 1, dateEra: 'be', accounts: [{ id: 'main', name: 'กระเป๋าหลัก', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 25, mode: 'cycleDay', weekendRollback: true, customHolidays: [{ date: '2026-12-31', name: 'หยุดบริษัท' }] },
  transactions: [tx('a', '2026-12-01'), tx('b', '2020-01-01')], profile: { name: 'นัท' } }, o);
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
async function open(state, extra = {}) {
  const b = boot(FILE, { thaiDates: true, beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true' }, state ? { jamnian_v5_clean: JSON.stringify(state) } : {}, extra) });
  await sleep(500);
  return b;
}
const thaiLeft = (d, sel) => {
  const out = new Set();
  const root = d.querySelector(sel);
  const w = d.createTreeWalker(root, 4);
  let n;
  while ((n = w.nextNode())) { const t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (/[ก-๛]/.test(t)) out.add(t); }
  return [...out];
};

await (async () => {
  // ---------- Thai stays the default ----------
  let b = await open(base());
  let { w, d } = b;
  ok(d.documentElement.lang === 'th' && /หน้าหลัก/.test(T(d.querySelector('nav'))), 'Thai by default');
  ok(d.querySelector('.lang-btn[data-lang="th"]').classList.contains('active'), 'ไทย button active');

  // ---------- switch to English ----------
  d.querySelector('.lang-btn[data-lang="en"]').click(); await sleep(80);
  ok(st(w).lang === 'en' && d.documentElement.lang === 'en', 'English saved');
  const nav = T(d.querySelector('nav'));
  ok(/Home/.test(nav) && /Reports/.test(nav) && /Plan/.test(nav) && /Settings/.test(nav) && !/[ก-๛]/.test(nav), 'bottom menu in English (1.45: History + Stats = Reports): ' + nav);
  ok(T(d.getElementById('headerGreeting')) === 'นัท', '2.0: English header shows the name only: ' + T(d.getElementById('headerGreeting')));
  const titles = [...d.querySelectorAll('#screen-settings details.settings-section > summary')].map(s => T(s.querySelector('.text-base')));
  ok(titles.every(t => !/[ก-๛]/.test(t)), 'all section titles in English: ' + titles.join(' | '));
  ok(/Lifestyle budget ฿9,000.00 • cycle day 25/.test(T(d.getElementById('settingsSummary-budget'))), 'budget summary: ' + T(d.getElementById('settingsSummary-budget')));
  ok(/Day 25: this cycle 25-Nov-26 ➔ next 25-Dec-26/.test(T(d.getElementById('budgetCyclePreviewText'))), 'cycle preview with English dates: ' + T(d.getElementById('budgetCyclePreviewText')));
  ok(/^(คุณ)?นัท • No PIN$/.test(T(d.getElementById('settingsSummary-profile'))), 'profile summary: ' + T(d.getElementById('settingsSummary-profile')));
  ok(T(d.getElementById('backupStatusTitle')) === '❌ Never backed up' && T(d.getElementById('lastBackupInfoText')) === '2 entries only on this phone', 'backup status: ' + T(d.getElementById('backupStatusBox')));
  ok(d.getElementById('eraRow').style.display === 'none' && !d.getElementById('langNote'), 'era choice hidden; no extra note under the language buttons (removed in round 34)');
  ok(d.getElementById('newAccountName').getAttribute('placeholder') === 'e.g. Savings account', 'placeholders translated');
  // user data untouched
  ok(/หยุดบริษัท/.test(T(d.getElementById('holidayPlanList'))) && /กระเป๋าหลัก/.test(T(d.getElementById('screen-settings'))), 'holiday and account names stay as typed');
  ok(/31-Dec-26/.test(T(d.getElementById('holidayPlanList'))), 'holiday dates in English format');
  // dynamic text follows
  const nameIn = d.getElementById('profileNameInput'); nameIn.value = 'Natt'; fire(w, nameIn, 'input'); await sleep(30);
  ok(T(d.getElementById('profileNamePreview')) === 'The app will call you "Natt"', 'live preview translated: ' + T(d.getElementById('profileNamePreview')));
  const sel = d.getElementById('retentionSelect'); sel.value = '3'; fire(w, sel, 'change'); await sleep(30);
  ok(/^Older than 3 years/.test(T(d.getElementById('retentionPreview'))) && /^🗑️ Delete entries older than 3 years/.test(T(d.getElementById('retentionDeleteBtn'))), 'retention texts: ' + T(d.getElementById('retentionPreview')));
  const left = thaiLeft(d, '#screen-settings');
  console.log('  info: Thai left in Settings (user data / not yet translated): ' + JSON.stringify(left));

  // PIN lock screen
  d.getElementById('pinNewInput').value = '258013'; d.getElementById('pinConfirmInput').value = '258013';
  fire(w, d.getElementById('pinForm'), 'submit'); await pinIdle(d);
  const typeIn = async s => { s.split('').forEach(k => d.querySelector(`[data-pin-key="${k}"]`).click()); await lockIdle(d); };
  ok(/✅ PIN (is )?on/.test(T(d.getElementById('pinStatusText'))) && /PIN lock on/.test(T(d.getElementById('settingsSummary-profile'))), 'PIN texts after setting a PIN');
  d.getElementById('pinLockNowBtn').click(); await sleep(50);
  ok(/Enter your 6-digit PIN to open the app/.test(T(d.getElementById('pinLockHint'))), 'lock hint: ' + T(d.getElementById('pinLockHint')));
  await typeIn('112233');
  ok(/Wrong PIN \(4 tries left/.test(T(d.getElementById('pinLockError'))), 'lock error: ' + T(d.getElementById('pinLockError')));
  d.getElementById('pinForgetBtn').click(); await sleep(40);
  ok(!d.getElementById('pinResetIdLabel') && /Type "clear" to confirm/.test(T(d.getElementById('pinLockScreen'))), 'forgot-PIN panel in English');
  const lockLeft = thaiLeft(d, '#pinLockScreen').filter(t => /[ก-๛]/.test(t.replace(/นัท/g, '')));
  ok(lockLeft.length === 0, 'no Thai left on the lock screen (apart from the name): ' + JSON.stringify(lockLeft));
  d.getElementById('pinForgetCancelBtn').click(); await sleep(20);
  await typeIn('258013');
  ok(!d.documentElement.classList.contains('pin-locked'), 'unlock works');

  // reopen in English
  await sleep(300);
  b = await open(null, allStorage(w));
  ({ w, d } = b);
  ok(/Enter your 6-digit PIN/.test(T(d.getElementById('pinLockHint'))) && /Home/.test(T(d.querySelector('nav'))), 'English from the start after reopening');
  ok(!/นัท/.test(T(d.getElementById('pinLockWelcome'))), 'the name is inside the encrypted data: not shown on the lock screen: ' + T(d.getElementById('pinLockWelcome')));
  await typeIn('258013');

  // back to Thai
  d.querySelector('.lang-btn[data-lang="th"]').click(); await sleep(300);
  ok((await readState(w, '258013')).lang === 'th' && d.documentElement.lang === 'th', 'Thai saved');
  ok(/หน้าหลัก/.test(T(d.querySelector('nav'))) && !/Home/.test(T(d.querySelector('nav'))), 'menu back in Thai');
  ok(/งบไลฟ์สไตล์ ฿9,000.00 • ตัดรอบวันที่ 25/.test(T(d.getElementById('settingsSummary-budget'))) && /25 พ.ย. 69/.test(T(d.getElementById('budgetCyclePreviewText'))), 'summaries and Thai dates back');
  ok(d.getElementById('newAccountName').getAttribute('placeholder') === 'เช่น บัญชีเงินออม', 'placeholder back in Thai');
  const visibleText = ['header', 'nav', '#screen-settings', '#pinLockScreen'].map(s => T(d.querySelector(s))).join(' ');
  const engLeft = (visibleText.match(/.{0,40}(Lifestyle budget|Never backed up|Quick add).{0,40}/g) || []);
  ok(engLeft.length === 0, 'no English left after switching back: ' + JSON.stringify(engLeft));
  ok(!(d.documentElement.textContent || '').includes('Good evening, นัท'), 'greeting back in Thai');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: round26 (was round26.js) ====================
async function part_round26() {
// JamNian dev tool (not needed on the phone). No ⚙️ in จำเนียรบอก; English round 2 (home, history, plan, stats, alerts, dialogs). Usage: node round26.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T18:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, o = {}) => Object.assign({ id, date, note: 'ข้าว', amount: 120, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const base = lang => ({ schemaVersion: 8, savedAt: 1, dateEra: 'be', lang, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'sav', name: 'Saving', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2026-11-25', notifyPrefs: {}, budget: { amount: 9000, startDay: 25, mode: 'cycleDay', weekendRollback: true },
  goals: [{ id: 'g1', name: 'Japan', target: 30000, keywords: ['japan'], start: '2026-01-01' }],
  installments: [{ id: 'i1', title: 'TV', total: 12000, months: 12, dayOfMonth: 20, paidCount: 3, startDate: '2026-09-01', lastProcessedMonth: '2026-11', accountId: 'main' }],
  recurring: [{ id: 'r1', title: 'Netflix', amount: 419, dayOfMonth: 5, accountId: 'main', lastProcessedMonth: '2026-12' }],
  favorites: [{ id: 'f1', title: 'Coffee', amount: 65 }],
  transactions: [tx('a', '2026-12-15'), tx('b', '2026-12-14', { amount: 8500, note: 'big' }), tx('c', '2026-11-30', { type: 'income', amount: 30000, tagId: 'salary', tagName: 'เงินเดือนและรายรับ', note: 'salary' }),
    tx('d', '2026-12-10', { tagId: 'other', tagName: 'อื่นๆ', note: 'xyz' }), tx('e', '2026-12-02', { tagId: 'savings', tagName: '🐷 เงินออมและเงินเก็บ', goalId: 'g1', amount: 2000, note: 'ออม' }),
    tx('f', '2026-12-03', { currency: 'USD', amount: 10, note: 'usd' })],
  profile: { name: 'นัท' }, unsavedChangesCount: 60, everExported: true, lastVaultExportDate: '2026-10-01' });
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
// Thai that is user data, Thai-only typing help, or names of holidays
const ALLOWED = /^(ข้าว|ออม|คุณนัท|นัท|ข้าวผัดปู 120|กาแฟ 65|กาแฟ|\(.*\.\.\.\)|"ญี่ปุ่น 500"|e\.g\. .*|.*กาแฟ 65.*|.*"โบนัส \+5000".*|.*"\[ผ่อน\] มือถือ งวด 3\/10".*|.*"ญี่ปุ่น 500".*|.*"ออม 500".*|.*"ไปญี่ปุ่น".*|.*"ราเมง 800 JPY".*)$/;
const thaiLeft = (d, sel) => {
  const out = new Set();
  const root = d.querySelector(sel);
  if (!root) return [];
  const w = d.createTreeWalker(root, 4);
  let n;
  while ((n = w.nextNode())) {
    const p = n.parentElement;
    if (p && (p.closest('script, style, #holidayPlanList, #chatHintsContainer, .hidden') || p.closest('[style*="display: none"]'))) continue;
    const t = n.nodeValue.replace(/\s+/g, ' ').trim();
    // Thai letters only (฿ is in the Thai block but is just the baht sign)
    if (/[ก-ฺเ-๛]/.test(t.replace(/นัท/g, '')) && !ALLOWED.test(t)) out.add(t);
  }
  return [...out];
};
async function open(state) {
  const b = boot(FILE, { thaiDates: true, beforeParse: freeze('2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(600);
  return b;
}

await (async () => {
  // ---------- 1. จำเนียรบอก: no ⚙️ button, one "choose" box ----------
  let b = await open(base('th'));
  let { w, d } = b;
  w.openNotificationCenterModal(); await sleep(40);
  const modal0 = d.getElementById('notificationCenterModal');
  ok(!d.getElementById('notifyPrefsOpenBtn') && !/⚙️/.test(T(modal0.querySelector('.border-b'))), 'no ⚙️ button in the header of จำเนียรบอก');
  ok(/⚙️ เลือกเรื่องที่ให้จำเนียรบอก/.test(T(d.getElementById('notifyPrefsLink'))) && /จำเนียรบอก/.test(T(d.querySelector('#notifyPrefsBox > summary'))), '2.0: a link in จำเนียรบอก, the choices in Settings: ' + T(d.getElementById('notifyPrefsLink')));
  // 1.49: the footer has only "รับทราบ" (the backup button was removed)
  ok(!/สำรองข้อมูลตอนนี้/.test(T(modal0)) && /รับทราบ/.test(T(modal0)), 'footer: only รับทราบ, no backup button');
  w.closeNotificationCenterModal();
  w.openSettingsSection('notify'); await sleep(30);
  ok(d.getElementById('notifyPrefsBox').open, 'old "notify" link still opens the choices');
  ok(b.errors.length === 0, 'no errors (Thai): ' + JSON.stringify(b.errors));

  // ---------- 2. English everywhere ----------
  b = await open(base('en'));
  ({ w, d } = b);
  const home = T(d.getElementById('screen-chat'));
  ok(/Spent today ฿120.00/.test(home) && /⚠️ Over by ฿/.test(home) && /Lifestyle budget/.test(home), 'home cards in English');
  ok(/📅 25-Nov-26 – 24-Dec-26/.test(T(d.getElementById('budgetPeriodLabel'))), 'cycle label (1.73: first – last day): ' + T(d.getElementById('budgetPeriodLabel')));
  ok(/Installments per month ฿1,000.00 • 1 entry/.test(home), 'installments card');
  console.log('  info: home left: ' + JSON.stringify(thaiLeft(d, '#screen-chat')));
  ok(thaiLeft(d, '#screen-chat').length === 0, 'no Thai left on home (apart from typing examples and user data)');

  w.switchScreen('screen-list'); await sleep(80);
  // 1.67: the list opens on รายวัน; the tap below keeps the daily checks explicit
  d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(60);
  const hist = T(d.getElementById('screen-list'));
  ok(/All entries/.test(hist) && /📊 Today/.test(hist) && /Spent/.test(hist), 'history in English');
  for (const p of ['monthly', 'yearly', 'custom']) { d.querySelector(`.period-segment-btn[data-period="${p}"]`).click(); await sleep(60); }
  // 1.47: a custom range starts as the whole pay cycle
  ok(/\d{1,2}-[A-Z][a-z]{2}-\d{2} to \d{1,2}-[A-Z][a-z]{2}-\d{2}/.test(T(d.getElementById('activePeriodDescription'))), 'custom range label in English: ' + T(d.getElementById('activePeriodDescription')));
  console.log('  info: history left: ' + JSON.stringify(thaiLeft(d, '#screen-list')));
  ok(thaiLeft(d, '#screen-list').length === 0, 'no Thai left in history (apart from user data)');

  w.switchScreen('screen-plan'); await sleep(80);
  d.querySelectorAll('#screen-plan details').forEach(x => { x.open = true; }); await sleep(40);
  ok(/Monthly money plan/.test(T(d.getElementById('screen-plan'))), 'plan in English');
  console.log('  info: plan left: ' + JSON.stringify(thaiLeft(d, '#screen-plan')));
  ok(thaiLeft(d, '#screen-plan').length === 0, 'no Thai left in Plan (apart from typing examples)');

  w.switchScreen('screen-reports'); await sleep(120);
  ok(/Totals & stats/.test(T(d.getElementById('screen-reports'))) && /THB totals/.test(T(d.getElementById('screen-reports'))), 'stats in English');
  console.log('  info: stats left: ' + JSON.stringify(thaiLeft(d, '#screen-reports')));
  ok(thaiLeft(d, '#screen-reports').length === 0, 'no Thai left in stats');

  w.openNotificationCenterModal(); await sleep(60);
  const modal = d.getElementById('notificationCenterModal');
  ok(/Choose what to be told about/.test(T(d.getElementById('notifyPrefsLink'))), 'link to the choices in English: ' + T(d.getElementById('notifyPrefsLink')));
  ok(/Payday is here, นัท!/.test(T(modal)), 'alerts in English');
  ok(/Got it/.test(T(modal)), 'alerts buttons in English: ' + T(modal).slice(-120)); // 1.49: "Mark as read" became "Got it"
  console.log('  info: alerts left: ' + JSON.stringify(thaiLeft(d, '#notificationCenterModal')));
  ok(thaiLeft(d, '#notificationCenterModal').length === 0, 'no Thai left in จำเนียรบอก');
  w.closeNotificationCenterModal();

  w.openEditModal('a'); await sleep(40);
  ok(/Edit entry/.test(T(d.getElementById('editModal'))), 'edit dialog');
  console.log('  info: edit left: ' + JSON.stringify(thaiLeft(d, '#editModal')));
  ok(thaiLeft(d, '#editModal').length === 0, 'no Thai left in the edit dialog');
  w.closeEditModal();
  w.openPaycheckPromptModal(); await sleep(30);
  console.log('  info: paycheck left: ' + JSON.stringify(thaiLeft(d, '#paycheckPromptModal')));
  ok(thaiLeft(d, '#paycheckPromptModal').length === 0, 'no Thai left in the salary dialog');
  w.closePaycheckPromptModal();
  d.getElementById('setupWizard').style.display = 'flex'; await sleep(30);
  console.log('  info: wizard left: ' + JSON.stringify(thaiLeft(d, '#setupWizard')));
  ok(thaiLeft(d, '#setupWizard').filter(x => x !== 'ไทย').length === 0, 'no Thai left on the welcome screen (the ไทย language button is meant to stay)');
  d.getElementById('setupWizard').style.display = 'none';

  // user data never translated
  ok(st(w).transactions.find(t => t.id === 'a').tagName === 'อาหารและเครื่องดื่ม' && st(w).transactions.find(t => t.id === 'a').note === 'ข้าว', 'stored data unchanged');

  // ---------- 3. back to Thai: everything back ----------
  w.openSettingsSection('display'); await sleep(30);
  d.querySelector('.lang-btn[data-lang="th"]').click(); await sleep(100);
  w.switchScreen('screen-chat'); await sleep(60);
  const all = ['#screen-chat', '#screen-list', '#screen-plan', '#screen-reports', '#notificationCenterModal', '#editModal'].map(s => T(d.querySelector(s))).join(' ');
  ok(/วันนี้ใช้ไป ฿120.00/.test(all) && /รายการบันทึกทั้งหมด/.test(all) && !/Spent today|All entries|Monthly money plan|Mark as read|Edit entry/.test(all), 'back to Thai everywhere');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: round27 (was round27.js) ====================
async function part_round27() {
// JamNian dev tool (not needed on the phone). English round 3: typing entries in English, short messages in English. Usage: node round27.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, dateEra: 'be', lang: 'en', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [],
  goals: [{ id: 'g1', name: 'Japan', target: 30000, keywords: ['japan'], start: '2026-01-01' }] }, o);
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
async function open(state) {
  const b = boot(FILE, { thaiDates: true, beforeParse: freeze('2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(500);
  return b;
}
let lastAmt = 0;
const chat = (b, text) => { lastAmt = Number(text.match(/(\d+)(?!.*\d)/)[1]); b.d.getElementById('chatInput').value = text; fire(b.w, b.d.getElementById('chatEntryForm'), 'submit'); };
const lastTx = b => st(b.w).transactions.find(t => t.amount === lastAmt) || {};

await (async () => {
  let b = await open(base());
  let { w, d } = b;
  const cases = [
    ['coffee 65', 'food', '2026-12-15'], ['fried rice 120', 'food', '2026-12-15'], ['taxi 130 yesterday', 'transport', '2026-12-14'],
    ['day before yesterday dinner 310', 'food', '2026-12-13'], ['electricity 1500', 'bills', '2026-12-15'], ['movie 250', 'entertainment', '2026-12-15'],
    ['pharmacy 89', 'health', '2026-12-15'], ['cat food 420', 'pets', '2026-12-15'], ['gift for mom 1000', 'family', '2026-12-15'], ['shampoo 159', 'shopping', '2026-12-15'],
    ['lunch 75 baht', 'food', '2026-12-15'], ['ข้าวมันไก่ 55', 'food', '2026-12-15']
  ];
  for (const [text, tag, date] of cases) {
    chat(b, text); await sleep(60);
    const t = lastTx(b);
    ok(t.tagId === tag && t.date === date, `"${text}" -> ${tag} ${date} (got ${t.tagId} ${t.date}, note "${t.note}")`);
  }
  ok(lastTx(b).note === 'ข้าวมันไก่', 'Thai typing still works in English mode');
  chat(b, 'salary 30000'); await sleep(60);
  ok(lastTx(b).type === 'income' && lastTx(b).tagId === 'salary', 'salary 30000 -> income');
  chat(b, 'coffee 66'); await sleep(60);
  ok(/"coffee" \(฿66.00\) saved/.test(T(d.getElementById('toastMessage'))), 'toast in English: ' + T(d.getElementById('toastMessage')));
  chat(b, 'japan 700'); await sleep(60);
  ok(lastTx(b).goalId === 'g1' && /saved to goal "Japan"/.test(T(d.getElementById('toastMessage'))), 'goal word -> goal, English toast: ' + T(d.getElementById('toastMessage')));
  chat(b, 'save 800'); await sleep(60);
  ok(lastTx(b).goalId === 'g1' && lastTx(b).tagId === 'savings', '"save 800" with one goal -> savings for that goal (got ' + lastTx(b).tagId + ')');
  ok(/🐷 ฿800.00 saved/.test(T(d.getElementById('toastMessage'))), 'savings toast: ' + T(d.getElementById('toastMessage')));
  // edit + learning toast
  chat(b, 'figurine 999'); await sleep(60);
  const fig = lastTx(b);
  w.openEditModal(fig.id);
  d.getElementById('editTxTag').value = 'entertainment';
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(60);
  if (d.getElementById('actionConfirmModal').style.display === 'flex') {
    ok(/Category: Other → Entertainment & hobbies/.test(T(d.getElementById('actionConfirmMessage'))), 'confirm lines in English: ' + T(d.getElementById('actionConfirmMessage')));
    d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  }
  ok(/Saved\. "figurine" will go to this category/.test(T(d.getElementById('toastMessage'))), 'learned toast: ' + T(d.getElementById('toastMessage')));
  ok(T(d.getElementById('toastActionBtn')) === 'Undo', 'toast button in English');
  // hint chips
  const chips = [...d.querySelectorAll('#chatHintsContainer .hint-chip')].map(c => c.getAttribute('data-sample'));
  ok(chips.includes('coffee 66') && chips.length <= 4, 'chips show what is typed most often: ' + chips.join(', '));
  // many messages: no Thai letters left in the toast
  const toasts = [];
  const orig = T;
  const watch = new w.MutationObserver(() => toasts.push(T(d.getElementById('toastMessage'))));
  watch.observe(d.getElementById('toastNotification'), { subtree: true, childList: true, characterData: true });
  d.getElementById('privacyToggleBtn').click(); await sleep(40);
  d.getElementById('privacyToggleBtn').click(); await sleep(40);
  w.acknowledgeAllNotifications && w.acknowledgeAllNotifications(); await sleep(40);
  const nameIn = d.getElementById('profileNameInput'); nameIn.value = 'Natt'; d.getElementById('profileNameSaveBtn').click(); await sleep(40);
  await sleep(50);
  const thaiToasts = toasts.filter(t => /[ก-ฺเ-๛]/.test(t));
  ok(toasts.length > 0 && thaiToasts.length === 0, 'toasts in English: ' + JSON.stringify(toasts.slice(0, 8)) + ' thai: ' + JSON.stringify(thaiToasts));
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- Thai mode unchanged ----------
  b = await open(base({ lang: 'th' }));
  ({ w, d } = b);
  chat(b, 'coffee 67'); await sleep(60);
  ok(lastTx(b).tagId === 'food' && /บันทึก "coffee" \(฿67.00\) เรียบร้อย/.test(T(d.getElementById('toastMessage'))), 'Thai mode: English words work, toast in Thai: ' + T(d.getElementById('toastMessage')));
  const chipsTh = [...d.querySelectorAll('#chatHintsContainer .hint-chip')].map(c => c.getAttribute('data-sample'));
  ok(chipsTh.includes('กาแฟ 65') && chipsTh.includes('ข้าวผัดปู 120'), 'Thai chips in Thai mode');

  // ---------- current users get the English words once ----------
  const FOOD_OLD = { id: 'food', name: 'อาหารและเครื่องดื่ม', type: 'expense', color: '#C59B47', keywords: ['ข้าว', 'กาแฟ'] };
  const FUN = { id: 'entertainment', name: 'บันเทิงและไลฟ์สไตล์', type: 'expense', color: '#9333ea', keywords: ['หนัง', 'coffee'] };
  const OTHER = { id: 'other', name: 'อื่นๆ', type: 'expense', color: '#404040', keywords: [] };
  b = await open(base({ lang: 'th', schemaVersion: 8, tags: [FOOD_OLD, FUN, OTHER] }));
  const s = st(b.w);
  const food = s.tags.find(t => t.id === 'food');
  ok(s.schemaVersion === 9 && food.keywords.includes('lunch') && s.tags.find(t => t.id === 'entertainment').keywords.includes('movie'), 'v9: English words added');
  ok(!food.keywords.includes('coffee') && s.tags.find(t => t.id === 'entertainment').keywords.includes('coffee'), 'v9: a word the user put elsewhere stays there');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: round29 (was round29.js) ====================
async function part_round29() {
// JamNian dev tool (not needed on the phone). จำเนียรบอก on the logo, shorter Plan texts, "ใช้บ่อย" chips, dark mode switch. Usage: node round29.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, note, amount, o = {}) => Object.assign({ id, date, note, amount, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, dateEra: 'be', lang: 'th', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [],
  showFavorites: false }, o); // 1.49: the "ใช้บ่อย" chips show only when the quick-add buttons are off
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
async function open(state, extra = {}) {
  const b = boot(FILE, { thaiDates: true, beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra) });
  await sleep(500);
  return b;
}
const chips = d => [...d.querySelectorAll('#chatHintsContainer .hint-chip')].map(c => c.getAttribute('data-sample'));

await (async () => {
  // ---------- 1. the logo is จำเนียรบอก ----------
  let b = await open(base({ transactions: [tx('a', '2026-12-15', 'ข้าว', 5000)], budget: { amount: 1000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, notifyPrefs: { paycheck: false } }));
  let { w, d } = b;
  const bell = d.getElementById('notificationBellBtn');
  const header = d.querySelector('header');
  ok(bell && bell.querySelector('img') && header.firstElementChild.firstElementChild.contains(bell), 'the logo at the top left is the จำเนียรบอก button');
  // 2.0: the level row (#xpHeaderRow) is the only other button in the header
  ok([...header.querySelectorAll('button')].filter(x => x.id !== 'xpHeaderRow').length === 2 && !!d.getElementById('privacyToggleBtn'), 'header has the logo button and 👁 only (plus the 2.0 level row): ' + header.querySelectorAll('button').length);
  ok(bell.contains(d.getElementById('notificationBadgeCount')) && d.getElementById('notificationBadgeCount').style.display !== 'none', 'unread badge sits on the logo: ' + T(d.getElementById('notificationBadgeCount')));
  ok(d.querySelector('#pinLockLogo') && /^data:image/.test(d.getElementById('pinLockLogo').getAttribute('src') || ''), 'PIN screen still gets the logo');
  bell.click(); await sleep(40);
  ok(d.getElementById('notificationCenterModal').style.display === 'flex', 'tapping the logo opens จำเนียรบอก');
  w.closeNotificationCenterModal();

  // ---------- 2. short texts ----------
  const plan = T(d.getElementById('screen-plan'));
  ok(/💡 พิมพ์ชื่อเป้าหมาย \+ จำนวนเงิน เช่น "ญี่ปุ่น 500"/.test(plan) && !/ระบบจะบันทึกเป็นเงินออม/.test(plan), 'goal tip is short');
  ok(/ไม่บังคับ ชื่อเป้าหมายใช้ได้อยู่แล้ว/.test(plan) && !/ตั้งชื่อ "ไปญี่ปุ่น"/.test(plan), 'goal keyword note is short');
  ok(/💡 แอปจดค่าผ่อนให้เองทุกเดือน ไม่นับในงบไลฟ์สไตล์/.test(plan) && !/ผ่อนครบแล้วรายการจะย้ายไป/.test(plan), 'installment tip is short');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 3. chips ----------
  b = await open(base());
  ({ w, d } = b);
  ok(chips(d).join(',') === 'ข้าวผัดปู 120,BTS 45,กาแฟ 65' && d.getElementById('chatHintsContainer').style.display === 'flex', 'new user: example chips: ' + chips(d).join(','));
  const many = [tx('1', '2026-12-14', 'กาแฟ', 60), tx('2', '2026-12-13', 'กาแฟ', 65), tx('3', '2026-12-10', 'กาแฟ', 70), tx('4', '2026-12-12', 'ข้าวมันไก่', 50), tx('5', '2026-12-11', 'ข้าวมันไก่', 55),
    tx('6', '2026-12-09', 'วิน', 20, { tagId: 'transport' }), tx('7', '2026-12-08', 'วิน', 20, { tagId: 'transport' }), tx('8', '2026-12-07', 'ค่าน้ำ', 300, { tagId: 'bills' }),
    tx('9', '2026-12-06', 'โบนัส', 2000, { type: 'income', tagId: 'salary' }), tx('10', '2026-12-05', 'โบนัส', 3000, { type: 'income', tagId: 'salary' }),
    tx('11', '2026-09-01', 'ของเก่า', 10), tx('12', '2026-09-02', 'ของเก่า', 10), tx('13', '2026-12-04', 'Coffee', 5, { currency: 'USD' }), tx('14', '2026-12-03', 'coffee', 6, { currency: 'USD' }),
    tx('15', '2026-12-02', 'ชานม', 45), tx('16', '2026-12-01', 'ชานม', 45), tx('17', '2026-12-01', '[ผ่อน] ทีวี งวด 1/3', 1000, { tagId: 'installment' }), tx('18', '2026-11-01', '[ผ่อน] ทีวี งวด 1/3', 1000, { tagId: 'installment' })];
  b = await open(base({ transactions: many, favorites: [{ id: 'f1', title: 'ชานม', amount: 45 }] }));
  ({ w, d } = b);
  const c = chips(d);
  ok(/🕘 ใช้บ่อย/.test(T(d.getElementById('chatHintsContainer'))), 'label "ใช้บ่อย"');
  ok(c[0] === 'กาแฟ 60' && c.length === 4, 'most used first with its latest amount: ' + c.join(' | '));
  ok(c.includes('ข้าวมันไก่ 50') && c.includes('วิน 20') && (c.includes('โบนัส +2000') || c.includes('coffee 6 USD') || c.includes('Coffee 5 USD')), 'others by count, income gets +, foreign currency gets its code: ' + c.join(' | '));
  ok(!c.some(x => /ชานม|ของเก่า|ผ่อน|ค่าน้ำ/.test(x)), 'no favourite, nothing older than 60 days, no installment lines, nothing used once');
  ok(d.getElementById('quickFavoritesPanel').style.display === 'none' && d.getElementById('chatHintsContainer').style.display === 'flex', '1.49: quick-add buttons off: chips instead');
  const n0 = st(w).transactions.length;
  d.querySelector('#chatHintsContainer .hint-chip').click(); await sleep(30);
  ok(d.getElementById('chatInput').value === 'กาแฟ 60' && st(w).transactions.length === n0, 'tapping a chip fills the box and saves nothing yet');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // ---------- 4. theme ----------
  const btn = t => d.querySelector(`.theme-btn[data-theme="${t}"]`);
  ok(btn('light') && btn('dark') && btn('system') && d.querySelector('details[data-section="display"]').contains(btn('dark')), 'theme choices are in Display');
  ok(btn('light').classList.contains('active') && !d.documentElement.classList.contains('theme-dark'), 'light by default');
  btn('dark').click(); await sleep(40);
  ok(d.documentElement.classList.contains('theme-dark') && st(w).theme === 'dark' && w.localStorage.getItem('jamnian_theme_v1') === 'dark', 'dark: class on, saved in the data and in its own key');
  ok(/ธีมมืด/.test(T(d.getElementById('settingsSummary-display'))), 'display summary: ' + T(d.getElementById('settingsSummary-display')));
  const saved = st(w);
  b = await open(saved, { jamnian_theme_v1: 'dark' });
  ok(b.d.documentElement.classList.contains('theme-dark'), 'dark after reopening');
  ({ w, d } = b);
  btn('system').click(); await sleep(40);
  ok(st(w).theme === 'system' && !d.documentElement.classList.contains('theme-dark'), 'system without a dark phone setting: light');
  btn('light').click(); await sleep(40);
  ok(!d.documentElement.classList.contains('theme-dark') && w.localStorage.getItem('jamnian_theme_v1') === 'light', 'back to light');
  // a backup with dark mode restores it
  b = await open(base({ theme: 'dark' }));
  ok(b.d.documentElement.classList.contains('theme-dark') && b.w.localStorage.getItem('jamnian_theme_v1') === 'dark', 'theme from the app data (backup) is applied and remembered');
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: round31 (was round31.js) ====================
async function part_round31() {
// JamNian dev tool (not needed on the phone). English on a new install, Thai switch on the welcome screen, shorter English. Usage: node round31.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
async function open(storage) {
  const b = boot(FILE, { english: true, thaiDates: true, beforeParse: freeze('2026-12-15'), storage });
  await sleep(500);
  return b;
}
const visible = el => el && el.style.display !== 'none' && !el.classList.contains('hidden');

await (async () => {
  // ---------- 1. brand-new install: English ----------
  let b = await open({});
  let { w, d } = b;
  const wiz = d.getElementById('setupWizard');
  ok(d.documentElement.lang === 'en', 'new install: page language is English: ' + d.documentElement.lang);
  ok(visible(wiz) && /Setup — JamNian/.test(T(wiz)) && !/ตั้งค่าเริ่มต้น/.test(T(wiz)), 'welcome screen in English: ' + T(wiz).slice(0, 80));
  ok(/Home/.test(T(d.querySelector('nav'))), 'menu in English: ' + T(d.querySelector('nav')));
  ok(w.localStorage.getItem('jamnian_lang_v1') === 'en', 'choice remembered: ' + w.localStorage.getItem('jamnian_lang_v1'));
  const wl = [...wiz.querySelectorAll('.lang-btn')];
  ok(wl.length === 2 && wl.find(x => x.dataset.lang === 'en').classList.contains('active'), 'welcome screen has English / ไทย buttons, English on');
  ok(/All optional\. Change them later in Settings\./.test(T(wiz)) && !/Every field is optional/.test(T(wiz)), 'welcome note is short');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 2. switch to Thai on the welcome screen ----------
  wl.find(x => x.dataset.lang === 'th').click(); await sleep(60);
  ok(d.documentElement.lang === 'th' && /ตั้งค่าเริ่มต้น — JamNian/.test(T(wiz)) && /หน้าหลัก/.test(T(d.querySelector('nav'))), 'tap ไทย: everything back to Thai');
  ok(wl.find(x => x.dataset.lang === 'th').classList.contains('active'), 'ไทย button on');
  ok(w.localStorage.getItem('jamnian_lang_v1') === 'th' && st(w) && st(w).lang === 'th', 'Thai saved (key and app data)');
  ok(visible(wiz), 'welcome screen still open after switching');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // ---------- 3. the phone chose Thai before (e.g. data cleared): stays Thai ----------
  b = await open({ jamnian_lang_v1: 'th' });
  ({ w, d } = b);
  ok(d.documentElement.lang === 'th' && /ตั้งค่าเริ่มต้น/.test(T(d.getElementById('setupWizard'))), 'cleared data, Thai chosen before: welcome screen in Thai');
  b = await open({ jamnian_lang_v1: 'en' });
  ({ w, d } = b);
  ok(d.documentElement.lang === 'en', 'cleared data, English chosen before: English');

  // ---------- 4. existing users ----------
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({})) });
  ({ w, d } = b);
  ok(d.documentElement.lang === 'th' && /หน้าหลัก/.test(T(d.querySelector('nav'))), 'old data without a language: stays Thai');
  ok(w.localStorage.getItem('jamnian_lang_v1') === 'th', 'old data: key set to Thai');
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({ lang: 'th' })) });
  ok(b.d.documentElement.lang === 'th', 'saved Thai: Thai');
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({ lang: 'en' })) });
  ({ w, d } = b);
  ok(d.documentElement.lang === 'en' && /Home/.test(T(d.querySelector('nav'))), 'saved English: English');

  // ---------- 5. shorter English ----------
  const all = [...d.body.children].filter(e => e.tagName !== 'SCRIPT').map(T).join(' '); // page text, not the app code
  ok(/Turn off to show categories, currencies and advanced options/.test(all) && !/keep the input and quick buttons/.test(all), 'simple mode text is short');
  ok(/Lifestyle budget/.test(all) && !/bills not included/.test(all), 'home budget title is short');
  ok(/Salary left/.test(all) && !/after everything/.test(all), 'salary left title is short');
  ok(/Tap Back up, then "Save to Files"/.test(all) && !/iCloud or this phone\)/.test(all), 'backup tip is short');
  ok(/Shown when you open the app, once per cycle/.test(all), 'alerts note is short');
  ok(!/Add a currency first/.test(all) && !/Ready to use/.test(all) && !/history and stats show each currency separately/.test(all), '2.0: the long currency help box is gone');
  ok(/Never deleted automatically/.test(all) && !/Nothing is deleted automatically/.test(all), 'clean-up note is short');
  ok(!/Left to spend/.test(all) && !/in other currencies not included/.test(all), 'budget left line uses the short rule');
  ok(/ left/.test(T(d.getElementById('screen-chat'))), 'home shows "... left": ' + T(d.getElementById('screen-chat')).slice(0, 160));
  ok(b.errors.length === 0, 'no errors (5): ' + JSON.stringify(b.errors));

  // ---------- 6. Settings switch still works both ways ----------
  const sl = [...d.querySelectorAll('#screen-settings .lang-btn')];
  ok(sl.length === 2, 'Settings has the language buttons');
  sl.find(x => x.dataset.lang === 'th').click(); await sleep(60);
  ok(d.documentElement.lang === 'th' && st(w).lang === 'th' && w.localStorage.getItem('jamnian_lang_v1') === 'th', 'Settings → ไทย: Thai, saved');
  sl.find(x => x.dataset.lang === 'en').click(); await sleep(60);
  ok(d.documentElement.lang === 'en' && st(w).lang === 'en' && w.localStorage.getItem('jamnian_lang_v1') === 'en', 'Settings → English: English, saved');
  ok(b.errors.length === 0, 'no errors (6): ' + JSON.stringify(b.errors));

  console.log(`round31: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: round32 (was round32.js) ====================
async function part_round32() {
// JamNian dev tool (not needed on the phone). Simple mode on a new install; existing users keep their screen. Usage: node round32.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(storage) {
  const b = boot(FILE, { simple: true, thaiDates: true, beforeParse: freeze('2026-12-15'), storage });
  await sleep(500);
  return b;
}
const hidden = (w, el) => !!el && w.getComputedStyle(el).display === 'none';

await (async () => {
  // ---------- 1. brand-new install: simple mode on ----------
  let b = await open({});
  let { w, d } = b;
  const tog = d.getElementById('simpleModeToggle');
  ok(d.body.classList.contains('simple-mode') && tog.checked, 'new install: simple mode on, switch ticked');
  ok(w.localStorage.getItem('jamnian_simple_v1') === '1', 'choice remembered: ' + w.localStorage.getItem('jamnian_simple_v1'));
  ok(hidden(w, d.getElementById('currencySubsection')) && hidden(w, d.querySelector('details[data-section="tags"]')), 'currencies and categories are hidden');
  ok(/ปิดเพื่อแสดงหมวดหมู่ สกุลเงิน และตัวเลือกขั้นสูง/.test(tog.closest('div.flex').textContent), 'switch explains what turning it off shows');
  ok(d.getElementById('setupWizard').style.display !== 'none', 'welcome screen still opens');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 2. untick = full screen, remembered ----------
  tog.checked = false; tog.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(60);
  ok(!d.body.classList.contains('simple-mode') && !hidden(w, d.getElementById('currencySubsection')), 'untick: categories and currencies shown');
  ok(w.localStorage.getItem('jamnian_simple_v1') === '0' && st(w).simpleMode === false, 'full screen saved (key and app data)');
  b = await open({ jamnian_simple_v1: '0' });
  ok(!b.d.body.classList.contains('simple-mode'), 'cleared data after choosing the full screen: stays full');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // ---------- 3. existing users ----------
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({})) });
  ok(!b.d.body.classList.contains('simple-mode') && b.w.localStorage.getItem('jamnian_simple_v1') === '0', 'old data without the setting: full screen as before');
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({ simpleMode: false })) });
  ok(!b.d.body.classList.contains('simple-mode'), 'saved full screen: full screen');
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({ simpleMode: true })) });
  ok(b.d.body.classList.contains('simple-mode') && b.d.getElementById('simpleModeToggle').checked, 'saved simple mode: simple mode');

  // ---------- 4. English text ----------
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({ lang: 'en', simpleMode: true })) });
  ({ w, d } = b);
  const row = d.getElementById('simpleModeToggle').closest('div.flex').textContent.replace(/\s+/g, ' ');
  ok(/Turn off to show categories, currencies and advanced options/.test(row), 'English switch text: ' + row.trim());
  ok(b.errors.length === 0, 'no errors (4): ' + JSON.stringify(b.errors));

  console.log(`round32: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: round40 (was round40.js) ====================
async function part_round40() {
// JamNian dev tool (not needed on the phone). Round 40: Face ID removed; date boxes show the app's short date. Usage: node round40.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'be', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 27, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(state, extra) {
  const b = boot(FILE, { thaiDates: true, beforeParse: freeze('2026-12-05'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra || {}) });
  await sleep(700);
  return b;
}
const label = (d, id) => { const i = d.getElementById(id); const l = i && i.parentElement && i.parentElement.querySelector('.date-label .dl-text'); return l ? l.textContent : null; };

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  // ---------- 1. Face ID is gone ----------
  ok(!/pinFaceBtn|faceIdToggle|faceIdRow|navigator\.credentials|faceOnLock/.test(html), 'no Face ID code or buttons left');
  let b = await open(base({ faceId: { credId: 'AbC_d-1234567890xyz', rpId: 'x', alg: -7, pubKey: '', since: '' } }));
  let { w, d } = b;
  ok(!('faceId' in st(w)), 'old backups with Face ID data: dropped on load');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 2. date boxes ----------
  w.switchScreen('screen-reports'); await sleep(150);
  const all = [...d.querySelectorAll('input[type="date"].input')];
  ok(all.length >= 10 && all.every(i => i.parentElement.classList.contains('date-wrap') && i.parentElement.querySelector('.date-label')), 'every date box has the app date on top: ' + all.length);
  ok(label(d, 'statsStartDate') === '27 พ.ย. 69' && label(d, 'statsEndDate') === '5 ธ.ค. 69', 'stats: short Thai dates: ' + label(d, 'statsStartDate') + ' / ' + label(d, 'statsEndDate'));
  d.querySelector('[data-stats-range="month"]').click(); await sleep(900);
  ok(label(d, 'statsStartDate') === '1 ธ.ค. 69', 'quick range: the shown date follows the box: ' + label(d, 'statsStartDate'));
  const s1 = d.getElementById('statsStartDate'); s1.value = '2026-11-10'; fire(w, s1, 'change'); await sleep(80);
  ok(label(d, 'statsStartDate') === '10 พ.ย. 69', 'picking a date: shown at once: ' + label(d, 'statsStartDate'));
  // (the birthday box was removed in 1.52 with the ID-card recovery; the empty holiday date box is used instead)
  ok(/^แตะเพื่อเลือกวันที่$/.test(label(d, 'newHolidayDate')) && d.getElementById('newHolidayDate').parentElement.querySelector('.date-label').classList.contains('is-empty'), 'empty box: "tap to pick a date" in grey');
  const bi = d.getElementById('newHolidayDate'); bi.value = '2026-12-31'; fire(w, bi, 'input'); await sleep(80);
  ok(label(d, 'newHolidayDate') === '31 ธ.ค. 69', 'holiday date: short Thai date: ' + label(d, 'newHolidayDate'));
  ok(/font-size: max\(16px, 1rem\) !important/.test(html), 'the box itself keeps 16px text (iPhone does not zoom in)');
  ok(d.getElementById('statsStartDate').value === '2026-11-10', 'the real value is unchanged');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // year style and English
  b = await open(base({ dateEra: 'ce' }));
  ok(label(b.d, 'statsEndDate') === '5 ธ.ค. 26', 'ค.ศ. setting: ' + label(b.d, 'statsEndDate'));
  b = await open(base({ lang: 'en', dateEra: 'en' }), { jamnian_lang_v1: 'en' });
  ok(label(b.d, 'statsEndDate') === '05-Dec-26' && /^Tap to pick a date$/.test(label(b.d, 'newHolidayDate')), 'English: ' + label(b.d, 'statsEndDate') + ' / ' + label(b.d, 'newHolidayDate'));
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));

  console.log(`round40: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v142 (was v142.js) ====================
async function part_v142() {
// JamNian dev tool (not needed on the phone). Version 1.42: line-icon eye button, "last backup" line at the bottom of home,
// version number 1.xx. Usage: node v142.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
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

await (async () => {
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

  // ---------- 2. last backup: 1.82: the old line on Home is gone; the status box in Settings → ข้อมูลและการสำรอง shows it ----------
  const box = dd => T(dd.getElementById('backupStatusBox'));
  ok(!d.getElementById('homeBackupStatus') && !d.getElementById('homeBackupCard') && !d.getElementById('oneTapSnapshotBtn'), 'no backup line, card or button on Home');
  ok(/✅ สำรองแล้ว ข้อมูลปลอดภัย/.test(box(d)) && /ล่าสุด 5 ธ.ค. 26/.test(box(d)), 'up to date: ' + box(d));
  b = await open(base({ unsavedChangesCount: 3, lastBackupAt: new Date('2026-12-05T20:15:00').getTime() }));
  ok(/❌ ยังไม่ได้สำรอง/.test(box(b.d)) && /มีรายการใหม่ 3 รายการที่ยังไม่ได้สำรอง • ล่าสุด 5 ธ.ค. 26 เวลา 20:15/.test(box(b.d)), 'new entries, with time: ' + box(b.d));
  b = await open(base({ everExported: false, lastVaultExportDate: '' }));
  ok(/❌ ยังไม่เคยสำรอง/.test(box(b.d)), 'never backed up');
  b = await open(base({ transactions: [], everExported: false, lastVaultExportDate: '' }));
  ok(/ยังไม่มีรายการให้สำรอง/.test(box(b.d)), 'new phone, no entries yet: ' + box(b.d));
  // 1.82: the 🔒 line is about the last file: backed up without a PIN, then a PIN set later -> still "not locked"
  b = await open(base({ lastBackupLocked: false }));
  ok(/🔓/.test(box(b.d)) && !/🔒/.test(box(b.d)), 'file made without a PIN: 🔓 line: ' + box(b.d));
  b = await open(base({ lastBackupLocked: true }));
  ok(/🔒 ไฟล์ล็อกด้วย PIN/.test(box(b.d)), 'file made with a PIN: 🔒 line');
  // after a backup: time shown, up to date
  b = await open(base({ unsavedChangesCount: 2 }), {}, win => {
    win.File = function (parts, name) { this.name = name; };
    Object.defineProperty(win.navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(win.navigator, 'share', { value: () => Promise.resolve(), configurable: true });
  });
  ({ w, d } = b);
  await w.triggerExportVaultJson(false); await sleep(60);
  ok(/✅ สำรองแล้ว ข้อมูลปลอดภัย/.test(box(d)) && /ล่าสุด 15 ธ.ค. 26 เวลา 10:00/.test(box(d)) && st(w).lastBackupAt > 0 && st(w).lastBackupLocked === false, 'after backing up: updated at once, file not locked noted: ' + box(d));
  // English
  b = await open(base({ lang: 'en', dateEra: 'en', unsavedChangesCount: 1 }), { jamnian_lang_v1: 'en' });
  ok(/❌ Not backed up/.test(box(b.d)) && /1 new entry not backed up • last backup 05-Dec-26/.test(box(b.d)), 'English: ' + box(b.d));
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 3. version 1.xx ----------
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && /^\d+\.\d+$/.test(v) && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 42), 'APP_VERSION is 1.xx (>= 1.42): ' + v);
  b = await open(base({}));
  // 1.70: the version is shown only in Settings → About
  ok(!b.d.getElementById('appVersionText') && T(b.d.getElementById('aboutVersionText')) === v, 'version only in About: ' + T(b.d.getElementById('aboutVersionText')));
  b = await open(base({ lang: 'en' }), { jamnian_lang_v1: 'en' });
  ok(T(b.d.getElementById('aboutVersionText')) === v, 'About version in English');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log(`v142: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v143 (was v143.js) ====================
async function part_v143() {
// JamNian dev tool (not needed on the phone). Version 1.43: less empty space at the bottom of home,
// version line follows the language switch. Usage: node v143.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const html = fs.readFileSync(FILE, 'utf8');

await (async () => {
  // ---------- 1. bottom of home ----------
  const tag = (html.match(/<section id="screen-chat"[^>]*>/) || [''])[0];
  const pb = (tag.match(/\bpb-(\d+)\b/) || [])[1];
  ok(tag && pb !== undefined && Number(pb) <= 4, 'home bottom padding is small (pb-' + pb + ')');
  ok(!/\bpb-28\b/.test(tag), 'no big pb-28 gap on home');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 43), 'APP_VERSION >= 1.43: ' + v);

  // ---------- 2. version line follows the language ----------
  const state = { schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
    planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
    budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] };
  const b = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(600);
  const { d } = b;
  // 1.70: the version is only in Settings → About, the same number in both languages
  const ver = () => T(d.getElementById('aboutVersionText'));
  ok(!d.getElementById('appVersionText') && ver() === v, 'Thai at start: ' + ver());
  d.querySelector('.lang-btn[data-lang="en"]').click(); await sleep(120);
  ok(ver() === v && T(d.getElementById('aboutMakerName')) === 'Natt Tsub-amornphan', 'after switching to English: ' + ver());
  d.querySelector('.lang-btn[data-lang="th"]').click(); await sleep(120);
  ok(ver() === v && T(d.getElementById('aboutMakerName')) === 'ณัฐฏ์ ทรัพย์อมรพันธ์', 'after switching back to Thai: ' + ver());
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  console.log(`v143: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v144 (was v144.js) ====================
async function part_v144() {
// JamNian dev tool (not needed on the phone). Version 1.44: Settings → About (maker, version, QR, share),
// no credit footer on the Settings screen. Usage: node v144.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const html = fs.readFileSync(FILE, 'utf8');
const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(state, extra, beforeParse) {
  const b = boot(FILE, { beforeParse, storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra || {}) });
  await sleep(600);
  return b;
}

await (async () => {
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 44), 'APP_VERSION >= 1.44: ' + v);
  ok(!html.includes('<!--QR_SVG-->'), 'QR is inside the app (works offline)');

  // ---------- 1. About section ----------
  let b = await open(base({}));
  let { w, d } = b;
  const secs = [...d.querySelectorAll('#screen-settings details.settings-section')].map(x => x.dataset.section);
  ok(secs[secs.length - 1] === 'about', 'About is the last settings section: ' + secs.join(','));
  const about = d.querySelector('details[data-section="about"]');
  ok(/ณัฐฏ์ ทรัพย์อมรพันธ์/.test(T(about)) && /ผู้จัดทำ/.test(T(about)), 'About shows the maker (Thai name in Thai, 1.47)');
  ok(T(d.getElementById('aboutVersionText')) === v, 'About shows the version: ' + T(d.getElementById('aboutVersionText')));
  const qr = d.querySelector('#aboutQr svg path');
  ok(qr && (qr.getAttribute('d') || '').length > 1000 && d.querySelector('#aboutQr svg').getAttribute('viewBox') === '0 0 29 29', 'QR code drawn');
  ok(/jingjoja2006\.github\.io\/jamnian/.test(T(about)), 'link shown under the QR');
  ok(T(d.getElementById('settingsSummary-about')) !== '', 'About summary: ' + T(d.getElementById('settingsSummary-about')));
  w.openSettingsSection('about'); await sleep(60);
  ok(d.getElementById('screen-settings').classList.contains('active') && about.open, 'openSettingsSection("about") works');

  // ---------- 2. 1.70: no maker / version footer on any page ----------
  for (const scr of ['screen-chat', 'screen-list', 'screen-plan', 'screen-reports', 'screen-settings']) {
    w.switchScreen(scr); await sleep(20);
    ok(!d.getElementById('appFooter') && !/Natt Tsub|เวอร์ชัน 1\./.test(T(d.getElementById(scr)).replace(T(about), '')), 'no maker / version on ' + scr);
  }

  // ---------- 3. share button ----------
  b = await open(base({}), {}, win => {
    win.__shared = null;
    Object.defineProperty(win.navigator, 'share', { value: o => { win.__shared = o; return Promise.resolve(); }, configurable: true });
  });
  ({ w, d } = b);
  d.getElementById('shareAppBtn').click(); await sleep(60);
  ok(w.__shared && w.__shared.url === 'https://jingjoja2006.github.io/jamnian/' && w.__shared.title === 'JamNian', 'share sheet gets the app link: ' + JSON.stringify(w.__shared));
  b = await open(base({}), {}, win => {
    win.__copied = null;
    Object.defineProperty(win.navigator, 'clipboard', { value: { writeText: t => { win.__copied = t; return Promise.resolve(); } }, configurable: true });
  });
  ({ w, d } = b);
  d.getElementById('shareAppBtn').click(); await sleep(80);
  ok(w.__copied === 'https://jingjoja2006.github.io/jamnian/', 'no share sheet: link copied');

  // ---------- 4. English ----------
  b = await open(base({ lang: 'en' }), { jamnian_lang_v1: 'en' });
  ({ w, d } = b);
  const aboutEn = T(d.querySelector('details[data-section="about"]'));
  ok(!/[\u0E00-\u0E7F]/.test(aboutEn), 'About has no Thai in English: ' + aboutEn.slice(0, 200));
  ok(/About/.test(aboutEn) && /Made by/.test(aboutEn) && /Natt Tsub-amornphan/.test(aboutEn) && /Share the app/.test(aboutEn), 'English words in About');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  console.log(`v144: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

require('./suite').runSuite('language', [
  { name: 'round25', run: part_round25, weight: 6 },
  { name: 'round26', run: part_round26, weight: 5 },
  { name: 'round27', run: part_round27, weight: 8 },
  { name: 'round29', run: part_round29, weight: 7 },
  { name: 'round31', run: part_round31, weight: 8 },
  { name: 'round32', run: part_round32, weight: 7 },
  { name: 'round40', run: part_round40, weight: 6 },
  { name: 'v142', run: part_v142, weight: 12 },
  { name: 'v143', run: part_v143, weight: 3 },
  { name: 'v144', run: part_v144, weight: 6 }
]);
