// JamNian dev tool (not needed on the phone). No ⚙️ in จำเนียรบอก; English round 2 (home, history, plan, stats, alerts, dialogs). Usage: node round26.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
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

(async () => {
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
