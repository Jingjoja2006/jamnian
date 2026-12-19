// JamNian dev tool (not needed on the phone). Version 1.46: lifestyle budget switch in Settings (off = no budget box),
// income categories are always income, card boxes also pick the type button, "money left" matches on home.
// Usage: node v146.js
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
const tx = o => Object.assign({ id: 'x' + Math.random().toString(36).slice(2, 8), date: '2026-12-05', note: 'ข้าวมันไก่', amount: 20, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
// the user's case from the screenshots: income 35,500, bills 10,000, savings 4,000, food 20 -> 21,480 left
const TXS = [
  tx({ id: 'inc', note: 'เงินเดือน', amount: 35500, type: 'income', tagId: 'salary', tagName: 'เงินเดือนและรายรับ', date: '2026-12-01' }),
  tx({ id: 'bill', note: '[ผ่อน] มือถือ งวด 1/3', amount: 10000, tagId: 'installment', tagName: '💳 ผ่อนชำระ' }),
  tx({ id: 'sav', note: 'ออมเงิน', amount: 4000, type: 'transfer', tagId: 'savings', tagName: '🐷 เงินออมและเงินเก็บ', toAccountId: 'main' }),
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
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 46), 'APP_VERSION >= 1.46: ' + v);

  // ---------- 1/2. switch in Settings; off = no budget box ----------
  let b = await open(base({}));
  let { w, d } = b;
  const tg = d.getElementById('budgetLimitToggle');
  ok(tg && d.querySelector('details[data-section="budget"]').contains(tg) && !d.getElementById('screen-chat').contains(tg), 'switch is in Settings → budget, not on home');
  const amt = d.getElementById('budgetAmountInput');
  ok(!tg.checked && amt.disabled && d.getElementById('budgetAmountOffNote').style.display !== 'none', 'off: budget box cannot be typed in, note shown');
  tg.checked = true; fire(w, tg, 'change'); await sleep(60);
  ok(!amt.disabled && d.getElementById('budgetAmountOffNote').style.display === 'none', 'on: budget box can be typed in');
  amt.value = '8000'; fire(w, amt, 'input'); await sleep(40);
  ok(st(w).budget.amount === 8000 && T(d.getElementById('budgetStatusText')) === '฿20.00 / ฿8,000.00', 'on: limited to 8,000: ' + T(d.getElementById('budgetStatusText')));
  tg.checked = false; fire(w, tg, 'change'); await sleep(60);
  ok(amt.disabled && st(w).budget.amount === 8000 && st(w).budget.limitOn === false, 'off again: box locked, the 8,000 is kept for later');

  // ---------- 5. no limit: the big number = เงินเหลือ ----------
  const big = T(d.getElementById('budgetStatusText')), left = T(d.getElementById('cashflowNetRemainingText'));
  ok(big === '฿21,480.00' && left === '฿21,480.00', 'no limit: home number = money left = 21,480: ' + big + ' / ' + left);
  ok(/ใช้ไลฟ์สไตล์ไป ฿20\.00 จาก ฿21,500\.00/.test(T(d.getElementById('budgetRemainingText'))), 'no limit: line under it explains 21,500: ' + T(d.getElementById('budgetRemainingText')));

  // ---------- 4. card boxes also pick the type button ----------
  const typeOn = () => (d.querySelector('[data-type-filter].active') || {}).getAttribute && d.querySelector('[data-type-filter].active').getAttribute('data-type-filter');
  w.switchScreen('screen-chat'); d.querySelector('[data-drill="income"]').click(); await sleep(60);
  ok(typeOn() === 'income', 'income box: รายรับ selected: ' + typeOn());
  w.switchScreen('screen-chat'); d.querySelector('[data-drill="bills"]').click(); await sleep(60);
  ok(typeOn() === 'expense', 'bills box: รายจ่าย selected: ' + typeOn());
  w.switchScreen('screen-chat'); d.querySelector('[data-drill="living"]').click(); await sleep(60);
  ok(typeOn() === 'expense' && /ข้าวมันไก่/.test(T(d.getElementById('transactionTableBody'))), 'food box: รายจ่าย selected');
  w.switchScreen('screen-chat'); d.querySelector('[data-drill="savings"]').click(); await sleep(60);
  ok(typeOn() === 'transfer' && /ออมเงิน/.test(T(d.getElementById('transactionTableBody'))), 'savings box (saved as transfers): โอน selected: ' + typeOn());
  d.getElementById('historyDrillClear').click(); await sleep(60);
  ok(typeOn() === 'all', '✕ shows all types again');

  // ---------- 3. income category = income ----------
  w.openEditModal('food'); await sleep(40);
  const et = d.getElementById('editTxType'), eg = d.getElementById('editTxTag');
  eg.value = 'salary'; fire(w, eg, 'change'); await sleep(20);
  ok(et.value === 'income', 'picking an income category turns the type to รายรับ');
  et.value = 'expense'; fire(w, et, 'change'); await sleep(20);
  const egType = (st(w).tags || []).find(t => t.id === eg.value);
  ok(eg.value !== 'salary' && (!egType || egType.type !== 'income'), 'choosing รายจ่าย moves off the income category: ' + eg.value);
  ok(/\((รับ|จ่าย)\)/.test(T(eg.options[0])), 'categories show (รับ) / (จ่าย): ' + T(eg.options[0]));
  w.closeEditModal();
  // older data: a salary saved as an expense is repaired on load
  b = await open(base({ transactions: [tx({ id: 'bad', note: 'เงินเดือน', amount: 30000, tagId: 'salary', tagName: 'เงินเดือนและรายรับ', date: '2026-12-01' })] }));
  ({ w, d } = b);
  ok(T(d.getElementById('cashflowIncomeText')) === '฿30,000.00', 'salary saved as an expense counts as income after loading: ' + T(d.getElementById('cashflowIncomeText')));
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- English ----------
  b = await open(base({ lang: 'en' }), { jamnian_lang_v1: 'en' }); ({ w, d } = b);
  const THAI = /[\u0E01-\u0E3A\u0E40-\u0E5B]/;
  const en = T(d.getElementById('budgetCardTitleBadge')) + ' ' + T(d.getElementById('budgetRemainingText')) + ' ' + T(d.getElementById('budgetLimitToggle').closest('label')) + ' ' + T(d.getElementById('budgetAmountOffNote'));
  ok(!THAI.test(en), 'English: no Thai left: ' + (en.match(/.{0,40}[\u0E01-\u0E3A\u0E40-\u0E5B]+.{0,40}/) || [''])[0]);
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log(`v146: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
