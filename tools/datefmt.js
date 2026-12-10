// JamNian dev tool (not needed on the phone). On-screen dates use dd-MMM-yy / dd-MMM. Usage: node datefmt.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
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

(async () => {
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
