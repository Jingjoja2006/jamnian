// JamNian dev tool (not needed on the phone). Version 1.64 (changed in 1.67): Reports → รายการ opens on รายวัน = today; กำหนดช่วง starts on the pay cycle
// (type filter ทั้งหมด). A period picked inside Reports stays while the user stays there.
// Usage: node v164.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const html = fs.readFileSync(FILE, 'utf8');
const tx = o => Object.assign({ id: 'x' + Math.random().toString(36).slice(2, 8), date: '2026-12-05', note: 'n', amount: 100, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const TXS = [
  tx({ id: 'old', note: 'BEFORECYCLE', date: '2026-11-20' }),
  tx({ id: 'a', note: 'INCYCLEA', date: '2026-11-26' }),
  tx({ id: 'b', note: 'INCYCLEB', date: '2026-12-10', type: 'income', tagId: 'salary', tagName: 'เงินเดือน' }),
  tx({ id: 'c', note: 'NOVONLY', date: '2026-11-27' }),
  tx({ id: 'late', note: 'AFTERFIX', date: '2027-01-05' })
];
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 25, mode: 'cycleDay', weekendRollback: false }, transactions: TXS, favorites: [] }, o);
function open(state, opts) {
  opts = opts || {};
  const storage = Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, opts.storage || {});
  return boot(FILE, Object.assign({ beforeParse: freeze('2026-12-15'), storage }, opts.english ? { english: true } : {}));
}
function view(d) {
  return {
    period: [...d.querySelectorAll('.period-segment-btn.active')].map(b => b.getAttribute('data-period')).join(','),
    type: [...d.querySelectorAll('#screen-list [data-type-filter].active')].map(b => b.getAttribute('data-type-filter')).join(','),
    label: T(d.getElementById('activePeriodDescription')),
    start: d.getElementById('historyCustomStart').value,
    end: d.getElementById('historyCustomEnd').value,
    rows: T(d.getElementById('transactionTableBody')),
    customShown: d.getElementById('periodSelectorCustomGroup').style.display !== 'none'
  };
}
(async () => {
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 64), 'APP_VERSION >= 1.64: ' + v);

  // ---------- 1. fresh open, bottom nav รายงาน → the list shows รายวัน today; กำหนดช่วง = this pay cycle (25 Nov - 24 Dec) ----------
  let b = open(base({}));
  await sleep(700);
  let { w, d } = b;
  const navs = () => [...d.querySelectorAll('nav .nav-item')];
  navs()[1].click(); await sleep(80);
  ok(d.getElementById('screen-list').classList.contains('active'), 'รายงาน opens the entry list');
  let s = view(d);
  ok(s.period === 'daily' && !s.customShown, 'รายวัน button is active: ' + s.period);
  ok(s.type === 'all', 'type filter ทั้งหมด: ' + s.type);
  ok(d.getElementById('historyDayInput').value === '2026-12-15', 'day = today 2026-12-15: ' + d.getElementById('historyDayInput').value);
  ok(/^วันที่ /.test(s.label) && /15/.test(s.label), 'label วันที่ <today>: ' + s.label);
  ok(!/INCYCLEA/.test(s.rows) && !/BEFORECYCLE/.test(s.rows), 'only today is listed (no cycle entries)');
  // tapping กำหนดช่วง starts on the pay cycle (25 Nov - 24 Dec)
  d.querySelector('.period-segment-btn[data-period="custom"]').click(); await sleep(60);
  s = view(d);
  ok(s.period === 'custom' && s.customShown, 'กำหนดช่วง tapped: custom shown');
  ok(s.start === '2026-11-25' && s.end === '2026-12-24', 'กำหนดช่วง inputs = this cycle 25 Nov - 24 Dec: ' + s.start + ' - ' + s.end);
  ok(/^ช่วง: .+ ถึง .+$/.test(s.label) && /25/.test(s.label.split('ถึง')[0]) && /24/.test(s.label.split('ถึง')[1]), 'label shows the cycle dates: ' + s.label);
  ok(/INCYCLEA/.test(s.rows) && /INCYCLEB/.test(s.rows) && /NOVONLY/.test(s.rows), 'cycle entries listed');
  ok(!/BEFORECYCLE/.test(s.rows) && !/AFTERFIX/.test(s.rows), 'entries outside the cycle are not listed');

  // ---------- 2. pick รายเดือน, go to กราฟ and back → still monthly ----------
  d.querySelector('.period-segment-btn[data-period="monthly"]').click(); await sleep(40);
  const mi = d.getElementById('historyMonthInput'); mi.value = '2026-11'; fire(w, mi, 'change'); await sleep(40);
  s = view(d);
  ok(s.period === 'monthly' && /NOVONLY/.test(s.rows) && !/INCYCLEB/.test(s.rows), 'monthly Nov picked: ' + s.period);
  d.querySelector('#screen-list .report-tab[data-report-view="screen-reports"]').click(); await sleep(80);
  ok(d.getElementById('screen-reports').classList.contains('active'), 'charts view open');
  ok(d.querySelector('[data-stats-range="cycle"]').classList.contains('active'), 'charts open on รอบนี้');
  d.querySelector('#screen-reports .report-tab[data-report-view="screen-list"]').click(); await sleep(80);
  s = view(d);
  ok(s.period === 'monthly' && d.getElementById('historyMonthInput').value === '2026-11', 'back on the list: still monthly Nov: ' + s.period + ' ' + d.getElementById('historyMonthInput').value);
  // a range picked on the charts is still carried over to the list (1.45)
  d.querySelector('#screen-list .report-tab[data-report-view="screen-reports"]').click(); await sleep(80);
  d.querySelector('[data-stats-range="prevcycle"]').click(); await sleep(40);
  d.querySelector('#screen-reports .report-tab[data-report-view="screen-list"]').click(); await sleep(80);
  s = view(d);
  ok(s.period === 'custom' && s.start === '2026-10-25' && s.end === '2026-11-24', 'charts รอบที่แล้ว carried to the list: ' + s.period + ' ' + s.start + ' - ' + s.end);
  d.querySelector('.period-segment-btn[data-period="monthly"]').click(); await sleep(40);
  // tapping รายงาน again while in Reports keeps the picked period
  navs()[1].click(); await sleep(60);
  ok(view(d).period === 'monthly', 'tapping รายงาน inside Reports keeps the period');

  // ---------- 3. Home, then รายงาน again → back to รายวัน today ----------
  navs()[0].click(); await sleep(40);
  navs()[1].click(); await sleep(80);
  s = view(d);
  ok(s.period === 'daily', 'from Home: list back on today: ' + s.period);

  // ---------- 4. home salary card drill still works ----------
  navs()[0].click(); await sleep(40);
  w.openCycleDrill('income'); await sleep(80);
  s = view(d);
  ok(d.getElementById('screen-list').classList.contains('active') && s.period === 'custom' && s.type === 'income' && /INCYCLEB/.test(s.rows) && !/INCYCLEA/.test(s.rows), 'drill: cycle income only: ' + s.type);
  navs()[0].click(); await sleep(40);
  navs()[1].click(); await sleep(80);
  ok(view(d).type === 'all', 'after the drill, รายงาน shows all types again');

  // ---------- 5. reload with a saved monthly period → รายวัน today ----------
  const saved = JSON.parse(w.localStorage.getItem('jamnian_v5_clean'));
  saved.activePeriod = 'monthly'; saved.historySelectedMonth = '2026-11';
  b = open(saved);
  await sleep(700);
  ({ w, d } = b);
  s = view(d);
  ok(s.period === 'daily' && d.getElementById('historyDayInput').value === '2026-12-15', 'after reload the list is on today: ' + s.period);
  w.switchScreen('screen-list'); await sleep(60);
  ok(!/BEFORECYCLE/.test(view(d).rows) && !/INCYCLEA/.test(view(d).rows), 'after reload: today only');
  ok(b.errors.length === 0, 'no errors: ' + b.errors.slice(0, 2).join(' | '));

  // ---------- 6. budget mode customRange (fixed dates) ----------
  b = open(base({ budget: { amount: 0, startDay: 1, mode: 'customRange', startDate: '2026-11-27', endDate: '2027-01-10', weekendRollback: false } }));
  await sleep(700);
  ({ w, d } = b);
  d.querySelectorAll('nav .nav-item')[1].click(); await sleep(80);
  d.querySelector('.period-segment-btn[data-period="custom"]').click(); await sleep(60);
  s = view(d);
  ok(s.period === 'custom' && s.start === '2026-11-27' && s.end === '2027-01-10', 'customRange: list uses the fixed dates: ' + s.start + ' - ' + s.end);
  ok(/AFTERFIX/.test(s.rows) && /NOVONLY/.test(s.rows) && !/BEFORECYCLE/.test(s.rows) && !/INCYCLEA/.test(s.rows), 'customRange: entries inside the fixed dates only');

  // ---------- 7. English ----------
  b = open(base({ lang: 'en' }), { english: true, storage: { jamnian_lang_v1: 'en' } });
  await sleep(700);
  ({ w, d } = b);
  d.querySelectorAll('nav .nav-item')[1].click(); await sleep(120);
  d.querySelector('.period-segment-btn[data-period="custom"]').click(); await sleep(60);
  s = view(d);
  ok(s.period === 'custom' && s.start === '2026-11-25', 'English: cycle range: ' + s.start);
  ok(/^.+ to .+$/.test(s.label) && !/[ก-๙]/.test(s.label), 'English label: ' + s.label);
  ok(b.errors.length === 0, 'English: no errors: ' + b.errors.slice(0, 2).join(' | '));

  console.log(`v164: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('  FAIL: crashed', e && e.stack || e); process.exit(1); });
