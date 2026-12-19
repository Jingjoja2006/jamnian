// JamNian dev tool (not needed on the phone). Version 1.45: History + Stats = one "รายงาน" tab, lifestyle budget switch,
// shorter salary card whose boxes open their entries, month box stays in its frame. Usage: node v145.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const html = fs.readFileSync(FILE, 'utf8');
const tx = o => Object.assign({ id: 'x' + Math.random().toString(36).slice(2, 8), date: '2026-12-05', note: 'ข้าวมันไก่', amount: 1000, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const TXS = [
  tx({ id: 'inc', note: 'เงินเดือน', amount: 30000, type: 'income', tagId: 'salary', tagName: 'เงินเดือน', date: '2026-12-01' }),
  tx({ id: 'bill', note: '[ผ่อน] มือถือ งวด 1/3', amount: 5000, tagId: 'installment', tagName: '💳 ผ่อนชำระ' }),
  tx({ id: 'food' })
];
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: TXS, favorites: [] }, o);
async function open(state, extra) {
  const b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra || {}) });
  await sleep(600);
  return b;
}

(async () => {
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 45), 'APP_VERSION >= 1.45: ' + v);
  // ---------- 5. month box ----------
  const rule = (html.match(/input\[type="month"\]\.input \{[^}]*\}/) || [''])[0];
  ok(/min-width: 0/.test(rule) && /max-width: 100%/.test(rule) && /appearance: none/.test(rule), 'month box: no fixed native width');
  ok(/font-size: max\(16px/.test(rule), 'month box: 16px text (no iPhone zoom)');

  // ---------- 1. one Reports tab ----------
  let b = await open(base({}));
  let { w, d } = b;
  const navs = [...d.querySelectorAll('nav .nav-item')];
  ok(navs.length === 4 && T(navs[1]) === 'รายงาน', 'bottom bar: 4 buttons, "รายงาน": ' + navs.map(T).join(','));
  navs[1].click(); await sleep(60);
  ok(d.getElementById('screen-list').classList.contains('active'), 'รายงาน opens the entries view');
  const tab = (scr, view) => d.querySelector(`#${scr} .report-tab[data-report-view="${view}"]`);
  ok(tab('screen-list', 'screen-list').classList.contains('active'), 'entries tab highlighted');
  // period carried to the charts
  d.querySelector('.period-segment-btn[data-period="monthly"]').click(); await sleep(30);
  const mi = d.getElementById('historyMonthInput'); mi.value = '2026-11'; fire(w, mi, 'change'); await sleep(30);
  tab('screen-list', 'screen-reports').click(); await sleep(80);
  ok(d.getElementById('screen-reports').classList.contains('active') && navs[1].classList.contains('active'), 'charts view open, รายงาน still highlighted');
  // 1.49: the charts always open on "รอบนี้" (cycle day 1: 1 Dec up to today 15 Dec)
  ok(d.getElementById('statsStartDate').value === '2026-12-01' && d.getElementById('statsEndDate').value === '2026-12-15' && d.querySelector('[data-stats-range="cycle"]').classList.contains('active'), 'charts open on this cycle: ' + d.getElementById('statsStartDate').value + ' - ' + d.getElementById('statsEndDate').value);
  // and back
  d.querySelector('[data-stats-range="cycle"]').click(); await sleep(60);
  tab('screen-reports', 'screen-list').click(); await sleep(80);
  ok(st(w).activePeriod === 'monthly' && st(w).historySelectedMonth === '2026-12', 'back to entries with the charts period (this cycle = Dec 1-15): ' + st(w).activePeriod + ' ' + st(w).historySelectedMonth);
  navs[0].click(); await sleep(30); navs[1].click(); await sleep(60);
  ok(d.getElementById('screen-list').classList.contains('active'), 'รายงาน reopens the last view');

  // ---------- 2. lifestyle budget switch ----------
  w.switchScreen('screen-chat'); await sleep(30);
  const toggle = d.getElementById('budgetLimitToggle');
  ok(toggle && !toggle.checked, 'no budget set: limit is off');
  // (1.46: off shows the money left = 30,000 - bills 5,000 - food 1,000, the same as "เงินเหลือ")
  ok(T(d.getElementById('budgetStatusText')) === '฿24,000.00', 'off: money left = income 30,000 - bills 5,000 - food 1,000: ' + T(d.getElementById('budgetStatusText')));
  ok(/เงินเหลือใช้รอบนี้/.test(T(d.getElementById('budgetCardTitleBadge'))), 'off: card title says money left');
  ok(d.getElementById('cashflowSafeReserveSub').style.display === 'none', 'off: no "if the full lifestyle budget is kept" line');
  ok(/ใช้ได้อีก/.test(T(d.getElementById('todaySummarySub'))), 'off: today card shows a daily amount: ' + T(d.getElementById('todaySummarySub')));
  toggle.checked = true; fire(w, toggle, 'change'); await sleep(60);
  ok(st(w).budget.limitOn === true && T(d.getElementById('budgetStatusText')) === '฿1,000.00 / ฿0.00', 'on with no budget: ' + T(d.getElementById('budgetStatusText')));
  ok(/ในหน้าตั้งค่าเพื่อเริ่มติดตาม/.test(T(d.getElementById('budgetRemainingText'))), 'on with no budget: invites to set one');
  b = await open(st(w)); ({ w, d } = b);
  ok(d.getElementById('budgetLimitToggle').checked, 'switch remembered after reopening');
  // older data with a budget: limited, as before
  b = await open(base({ budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false } })); ({ w, d } = b);
  ok(d.getElementById('budgetLimitToggle').checked && T(d.getElementById('budgetStatusText')) === '฿1,000.00 / ฿9,000.00', 'old data with a budget: limit on: ' + T(d.getElementById('budgetStatusText')));
  const tg = d.getElementById('budgetLimitToggle'); tg.checked = false; fire(w, tg, 'change'); await sleep(60);
  ok(st(w).budget.limitOn === false && st(w).budget.amount === 9000 && T(d.getElementById('budgetStatusText')) === '฿24,000.00', 'turned off: budget kept, whole salary used: ' + T(d.getElementById('budgetStatusText')));

  // ---------- 3/4. salary card: short names, boxes open their entries ----------
  const card = d.getElementById('monthlyCashflowCard');
  ok(/เงินเดือนรอบนี้/.test(T(card)) && !/กระเป๋าเงินเดือน/.test(T(card)), 'card title: เงินเดือนรอบนี้');
  ok(d.querySelectorAll('#cashflowCardBody [data-drill]').length === 4, '4 tappable boxes');
  d.querySelector('[data-drill="bills"]').click(); await sleep(80);
  const body = () => T(d.getElementById('transactionTableBody'));
  ok(d.getElementById('screen-list').classList.contains('active') && d.getElementById('historyDrillChip').style.display !== 'none', 'bills box: opens the entries with a chip');
  ok(/มือถือ/.test(body()) && !/ข้าวมันไก่/.test(body()) && !/เงินเดือน/.test(body()), 'bills box: only bills: ' + body().slice(0, 120));
  ok(st(w).activePeriod === 'custom' && st(w).historyCustomStart === '2026-12-01' && st(w).historyCustomEnd === '2026-12-31', 'bills box: this pay cycle');
  w.switchScreen('screen-chat'); d.querySelector('[data-drill="living"]').click(); await sleep(80);
  ok(/ข้าวมันไก่/.test(body()) && !/มือถือ/.test(body()), 'food box: only food');
  w.switchScreen('screen-chat'); d.querySelector('[data-drill="income"]').click(); await sleep(80);
  ok(/เงินเดือน/.test(body()) && !/ข้าวมันไก่/.test(body()), 'income box: only income');
  d.getElementById('historyDrillClear').click(); await sleep(60);
  ok(d.getElementById('historyDrillChip').style.display === 'none' && /ข้าวมันไก่/.test(body()) && /มือถือ/.test(body()), '✕ shows everything again');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- English ----------
  b = await open(base({ lang: 'en' }), { jamnian_lang_v1: 'en' }); ({ w, d } = b);
  ok(T([...d.querySelectorAll('nav .nav-item')][1]) === 'Reports', 'English nav: Reports');
  const cardEn = T(d.getElementById('monthlyCashflowCard')) + ' ' + T(d.getElementById('budgetLimitToggle').closest('label')) + ' ' + T(d.querySelector('#screen-list .report-tabs'));
  // Thai letters only: the baht sign ฿ (U+0E3F) sits in the same Unicode block but is not Thai text
  const THAI = /[\u0E01-\u0E3A\u0E40-\u0E5B]/;
  ok(!THAI.test(cardEn), 'no Thai left in English: ' + (cardEn.match(/.{0,40}[\u0E01-\u0E3A\u0E40-\u0E5B]+.{0,40}/) || [''])[0]);
  d.querySelector('[data-drill="savings"]').click(); await sleep(80);
  ok(/Showing only: 🐷 Savings/.test(T(d.getElementById('historyDrillChip'))) && !THAI.test(T(d.getElementById('historyDrillChip'))), 'English chip: ' + T(d.getElementById('historyDrillChip')));
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log(`v145: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
