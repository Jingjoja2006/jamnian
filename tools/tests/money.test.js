// JamNian app tests (jsdom): money and budget rules
// Covers: lifestyle budget (switch, naming, alerts), money correctness (savings is not spending, bills catch-up), recurring monthly income and budget per category, the salary and bills card on Home
// Merged from the old files: v168.js, v146.js, v161.js, v200f.js, round33.js.
// Each part below is one old test body, unchanged, in its own function (own variables, own counters).
// Usage: node tools/tests/money.test.js [k/n | part name]   (k/n = share k of n, parts dealt out by weight; see suite.js)
// Output: each part prints its own "N passed, M failed" line; the last line is "suite money: P parts, N passed, M failed".

// ==================== part: v168 (was v168.js) ====================
async function part_v168() {
// JamNian dev tool (not needed on the phone). Version 1.68: money correctness.
// B1: monthly bills post the months missed while the app was closed (up to 12 months back), and a bill added on its
//     due day is posted that same day. Opening again never posts twice.
// B2: one meaning of "รายจ่าย": savings is never counted as spending (charts, Reports list summary, chart series),
//     it is shown on its own and still comes off "คงเหลือสุทธิ" / "สุทธิ" (same as the salary card and Excel).
// Usage: node v168.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, note, amount, type, tagId, tagName) => ({ id, date, note, amount, type, tagId, tagName, tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [], recurring: [] }, o);
async function open(state, day) {
  const b = boot(FILE, { beforeParse: freeze(day || '2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(500);
  const pp = b.d.getElementById('paycheckPromptModal'); if (pp) pp.style.display = 'none';
  return b;
}
const bills = (s, id) => s.transactions.filter(t => /^\[บิลรายเดือน\]/.test(t.note) && t.note.includes(id)).map(t => t.date).sort();

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 68), 'APP_VERSION >= 1.68: ' + v);

  // ---------- B1: missed months are posted ----------
  const rec = (id, day, o) => Object.assign({ id, title: 'บิล' + id, amount: 100, accountId: 'main', dayOfMonth: day, lastProcessedMonth: '' }, o);
  let b = await open(base({ recurring: [
    rec('A', 5, { lastProcessedMonth: '2026-09' }),            // missed Oct, Nov, Dec
    rec('B', 20, { lastProcessedMonth: '2026-11' }),           // Dec 20 still ahead
    rec('C', 5),                                               // old record, no start date: this month only
    rec('D', 28, { startDate: '2026-11-25' }),                 // added 25 Nov, app closed until today
    rec('E', 31, { lastProcessedMonth: '2024-01' }),           // very old: 12 months at most, last day of short months
    rec('F', 10, { startDate: '2026-12-12' })                  // added after its day: starts next month
  ] }));
  let s = st(b.w);
  ok(bills(s, 'บิลA').join() === '2026-10-05,2026-11-05,2026-12-05', 'A: Oct, Nov, Dec posted: ' + bills(s, 'บิลA'));
  ok(bills(s, 'บิลB').length === 0 && s.recurring.find(r => r.id === 'B').lastProcessedMonth === '2026-11', 'B: not due yet: ' + bills(s, 'บิลB'));
  ok(bills(s, 'บิลC').join() === '2026-12-05', 'C: only this month: ' + bills(s, 'บิลC'));
  ok(bills(s, 'บิลD').join() === '2026-11-28', 'D: the missed 28 Nov posted, 28 Dec not yet: ' + bills(s, 'บิลD'));
  const e = bills(s, 'บิลE');
  // window = Jan..Dec 2026; 31 Dec is still ahead, so Jan..Nov; short months use their last day
  ok(e.length === 11 && e[0] === '2026-01-31' && e.includes('2026-02-28') && e.includes('2026-04-30') && e[10] === '2026-11-30', 'E: capped at 12 months back: ' + e.join(' '));
  ok(bills(s, 'บิลF').length === 0, 'F: added after its day, nothing this month');
  ok(s.recurring.every(r => /^2026-1[12]$/.test(r.lastProcessedMonth)), 'markers moved forward: ' + s.recurring.map(r => r.id + ':' + r.lastProcessedMonth).join(' '));
  ok(s.transactions.every((t, i, a) => i === 0 || a[i - 1].date >= t.date), 'entries sorted newest first');
  ok(b.errors.length === 0, 'no errors (backfill): ' + JSON.stringify(b.errors));
  // opening again posts nothing new
  const count1 = s.transactions.length;
  b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(s) } });
  await sleep(500);
  ok(st(b.w).transactions.length === count1, 'second open: no double posting: ' + count1 + ' -> ' + st(b.w).transactions.length);

  // ---------- B1: a bill added on its due day is posted now ----------
  b = await open(base({}));
  let { w, d } = b;
  d.getElementById('newRecurringTitle').value = 'ค่าเน็ตวันนี้';
  d.getElementById('newRecurringAmount').value = '599';
  d.getElementById('newRecurringDay').value = '15';
  fire(w, d.getElementById('addRecurringForm'), 'submit'); await sleep(80);
  s = st(w);
  ok(bills(s, 'ค่าเน็ตวันนี้').join() === '2026-12-15', 'due today: posted on adding: ' + bills(s, 'ค่าเน็ตวันนี้'));
  ok(s.recurring[0].startDate === '2026-12-15' && s.recurring[0].lastProcessedMonth === '2026-12', 'start date saved, month marked');
  d.getElementById('newRecurringTitle').value = 'ค่าไฟผ่านแล้ว';
  d.getElementById('newRecurringAmount').value = '800';
  d.getElementById('newRecurringDay').value = '3';
  fire(w, d.getElementById('addRecurringForm'), 'submit'); await sleep(80);
  d.getElementById('newRecurringTitle').value = 'ค่าน้ำอีกไม่กี่วัน';
  d.getElementById('newRecurringAmount').value = '150';
  d.getElementById('newRecurringDay').value = '20';
  fire(w, d.getElementById('addRecurringForm'), 'submit'); await sleep(80);
  s = st(w);
  ok(bills(s, 'ค่าไฟผ่านแล้ว').length === 0 && bills(s, 'ค่าน้ำอีกไม่กี่วัน').length === 0, 'day passed / still ahead: nothing posted now');
  ok(b.errors.length === 0, 'no errors (add bill): ' + JSON.stringify(b.errors));
  // the bill due on the 20th is posted when the app opens that day; the one on the 3rd waits for January
  b = boot(FILE, { beforeParse: freeze('2026-12-20'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(s) } });
  await sleep(500);
  s = st(b.w);
  ok(bills(s, 'ค่าน้ำอีกไม่กี่วัน').join() === '2026-12-20' && bills(s, 'ค่าไฟผ่านแล้ว').length === 0 && bills(s, 'ค่าเน็ตวันนี้').length === 1, '20 Dec: water bill posted once, others unchanged');
  b = boot(FILE, { beforeParse: freeze('2027-01-04'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(s) } });
  await sleep(500);
  s = st(b.w);
  ok(bills(s, 'ค่าไฟผ่านแล้ว').join() === '2027-01-03', 'January: the bill on the 3rd starts: ' + bills(s, 'ค่าไฟผ่านแล้ว'));

  // ---------- B2: savings is not spending ----------
  const TX = [
    tx('i1', '2026-12-15', 'เงินเดือน', 5000, 'income', 'salary', 'เงินเดือน'),
    tx('e1', '2026-12-15', 'ข้าว', 195, 'expense', 'food', 'อาหารและเครื่องดื่ม'),
    tx('s1', '2026-12-15', 'ออมเงิน', 1000, 'expense', 'savings', '🐷 เงินออมและเงินเก็บ')
  ];
  b = await open(base({ transactions: TX }));
  ({ w, d } = b);
  w.switchScreen('screen-reports'); await sleep(80);
  const kpi = T(d.getElementById('multiCurrencyKPIContainer'));
  ok(/รายจ่ายรวม ฿195\.00/.test(kpi), 'charts: spending without savings (was ฿1,195): ' + kpi);
  ok(/ออมได้ในช่วงนี้ ฿1,000\.00/.test(kpi), 'charts: savings on its own');
  ok(/คงเหลือสุทธิ ฿3,805\.00/.test(kpi), 'charts: net = income - spending - savings');
  ok(/รายจ่าย = 3\.9% ของรายรับ • ออม 20%/.test(kpi) || /รายจ่าย = 4% ของรายรับ • ออม 20%/.test(kpi), 'charts: share line: ' + kpi);
  w.switchScreen('screen-list'); await sleep(40);
  d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(60);
  const pills = T(d.getElementById('historySummaryPills'));
  ok(/จ่าย -฿195\.00/.test(pills) && /รับ \+฿5,000\.00/.test(pills) && /สุทธิ \+฿3,805\.00/.test(pills), 'list summary: spending without savings: ' + pills);
  ok(/🐷 ออม ฿1,000\.00/.test(pills), 'list summary: savings line');
  ok(b.errors.length === 0, 'no errors (B2): ' + JSON.stringify(b.errors));
  // no savings: no savings line
  b = await open(base({ transactions: TX.slice(0, 2) }));
  b.w.switchScreen('screen-list'); await sleep(40);
  b.d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(60);
  ok(!/ออม/.test(T(b.d.getElementById('historySummaryPills'))), 'no savings: no savings line');

  console.log((failN ? 'FAILED' : 'OK') + ' v168: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack || e); process.exit(2); });
}

// ==================== part: v146 (was v146.js) ====================
async function part_v146() {
// JamNian dev tool (not needed on the phone). Version 1.46: lifestyle budget switch in Settings (off = no budget box),
// income categories are always income, card boxes also pick the type button, "money left" matches on home.
// Usage: node v146.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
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

await (async () => {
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
}

// ==================== part: v161 (was v161.js) ====================
async function part_v161() {
// JamNian dev tool (not needed on the phone). Version 1.61: the "food" budget is now "ไลฟ์สไตล์" / "Lifestyle" everywhere
// (home tile, budget card, Settings, categories, wizard), and the built-in category "บันเทิงและไลฟ์สไตล์" is renamed
// "บันเทิงและงานอดิเรก" (old data is migrated, a name the user chose stays). Usage: node v161.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, note, amount, type, tagId, tagName) => ({ id, date, note, amount, type, tagId, tagName, tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const OLD = 'บันเทิงและไลฟ์สไตล์', NEW = 'บันเทิงและงานอดิเรก';
const tag = (id, name, o) => Object.assign({ id, name, type: 'expense', color: '#9333ea', keywords: [] }, o);
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 8000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [tx('t1', '2026-12-01', 'เงินเดือน', 30000, 'income', 'salary', 'เงินเดือนและรายรับ'), tx('t2', '2026-12-05', 'ข้าว', 100, 'expense', 'food', 'อาหารและเครื่องดื่ม')] }, o);
async function open(state, en) {
  const storage = { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) };
  if (en) storage.jamnian_lang_v1 = 'en';
  const b = boot(FILE, Object.assign({ beforeParse: freeze('2026-12-15'), storage }, en ? { english: true } : {}));
  await sleep(700);
  return b;
}
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 61), 'APP_VERSION >= 1.61: ' + v);

  // ---------- 1. the built page: old words are gone ----------
  const noScript = html.replace(/<script[\s\S]*?<\/script>/gi, '');
  ok(!/งบกิน/.test(html), 'no "งบกิน" anywhere in the built page');
  ok(!/ใช้ชีวิต/.test(html), 'no "ใช้ชีวิต" anywhere in the built page');
  ok(!/ค่ากิน/.test(noScript), 'no "ค่ากิน" in the visible page');
  const kg = html.split('\n').filter(l => /ค่ากิน/.test(l));
  ok(kg.length >= 1 && kg.every(l => /'กินข้าว'/.test(l)), '"ค่ากิน" only in the food keyword list: ' + kg.length + ' line(s)');
  ok(!/food budget|Food budget|Food & living/.test(html), 'no English "food budget" left');
  ok(!/บันเทิงและไลฟ์สไตล์/.test(html.replace(/['"]บันเทิงและไลฟ์สไตล์['"]/g, '')), 'old category name only as a quoted migration/translation key');

  // ---------- 2. Thai screens ----------
  let b = await open(base({}));
  let d = b.d;
  ok(T(d.querySelector('[data-drill="living"] .cf-label')) === '🎨 ไลฟ์สไตล์', 'home tile: ' + T(d.querySelector('[data-drill="living"] .cf-label')));
  ok(T(d.getElementById('budgetCardTitleBadge')) === '🎨 กระเป๋าคุมงบไลฟ์สไตล์ (ไม่รวมบิล)', 'budget card title: ' + T(d.getElementById('budgetCardTitleBadge')));
  const lim = d.getElementById('budgetLimitToggle');
  ok(lim.getAttribute('aria-label') === 'จำกัดงบไลฟ์สไตล์' && /จำกัดงบไลฟ์สไตล์/.test(T(lim.closest('label'))), 'Settings switch label: ' + T(lim.closest('label')));
  ok(/ไลฟ์สไตล์/.test(T(d.querySelector('[data-tag-row="food"]'))) && !/ค่ากิน/.test(T(d.querySelector('[data-tag-row="food"]'))), 'category row switch: ' + T(d.querySelector('[data-tag-row="food"]')));
  ok(/สวิตช์ "ไลฟ์สไตล์" เปิด/.test(T(d.body)) && /นับเป็นไลฟ์สไตล์/.test(T(d.getElementById('newTagLivingGroup'))), 'explanation and add-form switch');
  ok(/ไลฟ์สไตล์/.test(T(d.getElementById('settingsSummary-budget'))), 'settings summary: ' + T(d.getElementById('settingsSummary-budget')));
  ok(b.errors.length === 0, 'no errors (th): ' + JSON.stringify(b.errors));

  // ---------- 3. English screens ----------
  b = await open(base({ lang: 'en' }), true);
  d = b.d;
  ok(T(d.querySelector('[data-drill="living"] .cf-label')) === '🎨 Lifestyle', 'English home tile: ' + T(d.querySelector('[data-drill="living"] .cf-label')));
  ok(/Lifestyle budget/.test(T(d.getElementById('budgetCardTitleBadge'))), 'English budget card title: ' + T(d.getElementById('budgetCardTitleBadge')));
  ok(/Limit lifestyle budget/.test(T(d.getElementById('budgetLimitToggle').closest('label'))), 'English Settings switch: ' + T(d.getElementById('budgetLimitToggle').closest('label')));
  ok(/Lifestyle/.test(T(d.querySelector('[data-tag-row="food"]'))) && /Counts as lifestyle/.test(T(d.getElementById('newTagLivingGroup'))), 'English category row / add form');
  ok(!/food budget|Food budget/i.test(T(d.body)), 'no English "food budget" on screen');
  ok(/Entertainment & hobbies/.test(T(d.querySelector('[data-tag-row="entertainment"]'))), 'English name of the category in Settings: ' + T(d.querySelector('[data-tag-row="entertainment"]')));
  ok(/'บันเทิงและงานอดิเรก': 'Entertainment & hobbies', 'บันเทิงและไลฟ์สไตล์': 'Entertainment & hobbies'/.test(html), 'translation table has the new and the old key');
  ok(b.errors.length === 0, 'no errors (en): ' + JSON.stringify(b.errors));

  // ---------- 4. migration of the category name ----------
  // The page keeps its state private, so a harmless switch tap forces a save and the saved copy is read back.
  const saved = async bb => { bb.d.querySelector('input[data-toggle-living="food"]').click(); await sleep(120); return st(bb.w); };
  const food = tag('food', 'อาหารและเครื่องดื่ม', { color: '#C59B47', keywords: ['ข้าว'] });
  const sal = tag('salary', 'เงินเดือนและรายรับ', { type: 'income' });
  const other = tag('other', 'อื่นๆ');
  b = await open(base({ tags: [food, sal, other, tag('entertainment', OLD, { keywords: ['หนัง'] })],
    transactions: [tx('t1', '2026-12-05', 'หนัง', 250, 'expense', 'entertainment', OLD), tx('t2', '2026-12-06', 'ข้าว', 50, 'expense', 'food', 'อาหารและเครื่องดื่ม'),
      tx('t3', '2026-12-07', 'เกม', 90, 'expense', 'entertainment', 'ดูหนัง')] }));
  ok(/บันเทิงและงานอดิเรก/.test(T(b.d.querySelector('[data-tag-row="entertainment"]'))), 'Settings row shows the new name: ' + T(b.d.querySelector('[data-tag-row="entertainment"]')));
  let s = await saved(b);
  ok(s.tags.find(t => t.id === 'entertainment').name === NEW, 'old category name migrated: ' + s.tags.find(t => t.id === 'entertainment').name);
  ok(s.tags.find(t => t.id === 'entertainment').keywords.join(',') === 'หนัง', 'keywords unchanged');
  ok(s.transactions.find(t => t.id === 't1').tagName === NEW, 'entry tagName migrated: ' + s.transactions.find(t => t.id === 't1').tagName);
  ok(s.transactions.find(t => t.id === 't3').tagName === 'ดูหนัง', 'an entry with another tagName is left alone');
  ok(b.errors.length === 0, 'no errors (migration): ' + JSON.stringify(b.errors));
  // loading the already migrated copy again changes nothing
  b = await open(s);
  s = await saved(b);
  ok(s.tags.find(t => t.id === 'entertainment').name === NEW && s.transactions.find(t => t.id === 't1').tagName === NEW && s.transactions.find(t => t.id === 't3').tagName === 'ดูหนัง', 'idempotent');
  ok(b.errors.length === 0, 'no errors (second load): ' + JSON.stringify(b.errors));

  // a name the user chose stays
  b = await open(base({ tags: [food, sal, other, tag('entertainment', 'ดูหนัง', { keywords: ['หนัง'] })],
    transactions: [tx('t1', '2026-12-05', 'หนัง', 250, 'expense', 'entertainment', 'ดูหนัง')] }));
  s = await saved(b);
  ok(s.tags.find(t => t.id === 'entertainment').name === 'ดูหนัง' && s.transactions[0].tagName === 'ดูหนัง', 'a renamed category is left alone');
  ok(b.errors.length === 0, 'no errors (renamed): ' + JSON.stringify(b.errors));

  // a fresh state with the built-in tags has the new name
  b = await open(base({ tags: undefined }));
  s = await saved(b);
  ok(s.tags.find(t => t.id === 'entertainment').name === NEW, 'default tags: new name');
  ok(b.errors.length === 0, 'no errors (default tags): ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v161: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v200f (was v200f.js) ====================
async function part_v200f() {
// JamNian dev tool (not needed on the phone). Version 2.0, recurring income and budget per category:
// - Plan: a monthly item is a bill (expense, default / old data) or a monthly income; add / edit / list / posting once a month
// - the Plan "ภาระประจำ" total counts bills only
// - Settings → categories: "งบต่อรอบ (บาท)" per expense category, sanitized; Plan card with bars; privacy; alerts at 80% / 100%
// - debts (หนี้ยืม) and splitting a bill (หารบิล): balances, totals, repayment, delete, split numbers, sanitizer, restore, retention, alerts, privacy, English
// - transfers between wallets of different currencies (toAmount / toCurrency, remembered rate, edit, sanitizer, restore, savings in baht)
// Usage: node v200f.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'sv', name: 'Save', currency: 'THB', kind: 'savings' }], botHolidaysLastAttempt: 9e15,
  vaultInitialized: true, planTabHintShown: true, firstBackupTipShown: true, moneyStyleAsked: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false },
  budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(state, iso) {
  const b = boot(FILE, { beforeParse: freeze(iso || '2026-12-15'),
    storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, state.lang === 'en' ? { jamnian_lang_v1: 'en' } : {}) });
  await sleep(550);
  const pp = b.d.getElementById('paycheckPromptModal'); if (pp) pp.style.display = 'none';
  return b;
}
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true }));
const tx = (id, o) => Object.assign({ id, date: '2026-12-10', note: 'ข้าว', amount: 100, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const shown = el => !!el && el.style.display !== 'none';

await (async () => {
  // ---------- 1. posting on the day, once; old data without a type is a bill ----------
  const rec0 = [
    { id: 'i1', type: 'income', title: 'ค่าเช่า', amount: 3000, accountId: 'main', dayOfMonth: 10, lastProcessedMonth: '2026-11', startDate: '2026-01-01' },
    { id: 'b1', title: 'เน็ต', amount: 600, accountId: 'main', dayOfMonth: 12, lastProcessedMonth: '2026-11', startDate: '2026-01-01' },
    { id: 'i2', type: 'income', title: 'พิเศษ', amount: 500, accountId: 'main', dayOfMonth: 25, lastProcessedMonth: '2026-11', startDate: '2026-01-01' }
  ];
  let b = await open(base({ recurring: rec0 }));
  let { w, d } = b;
  let s = st(w);
  const inc = s.transactions.filter(t => String(t.note).startsWith('[รายรับประจำ]'));
  const bill = s.transactions.filter(t => String(t.note).startsWith('[บิลรายเดือน]'));
  ok(inc.length === 1 && inc[0].type === 'income' && inc[0].tagId === 'salary' && inc[0].date === '2026-12-10' && inc[0].amount === 3000 && inc[0].note === '[รายรับประจำ] ค่าเช่า' && inc[0].accountId === 'main',
    'income item posted on its day as income / salary tag / note: ' + JSON.stringify(inc));
  ok(bill.length === 1 && bill[0].type === 'expense' && bill[0].tagId === 'bills' && bill[0].amount === 600, 'old item without type is posted as a bill: ' + JSON.stringify(bill));
  ok(s.recurring.find(r => r.id === 'b1').type === 'expense' && s.recurring.find(r => r.id === 'i1').type === 'income', 'types kept / defaulted on load: ' + JSON.stringify(s.recurring.map(r => r.type)));
  ok(!s.transactions.some(t => /พิเศษ/.test(t.note)), 'an income item whose day is still ahead is not posted yet');
  // not twice: open again with the saved data
  b = await open(s); ({ w, d } = b);
  s = st(w) || s;
  ok(s.transactions.filter(t => /^\[(รายรับประจำ|บิลรายเดือน)\]/.test(String(t.note))).length === 2, 'reopening does not post the same month again: ' + s.transactions.length);

  // ---------- 2. Plan list, summary ----------
  w.switchScreen('screen-plan'); await sleep(60);
  const list = T(d.getElementById('settingsRecurringList'));
  ok(/💵 ค่าเช่า/.test(list) && /\+฿3,000\.00 • ทุกวันที่ 10/.test(list) && /📅 เน็ต/.test(list) && !/\+฿600/.test(list), 'list: income card has 💵 and a "+" amount, the bill has 📅: ' + list);
  ok(/฿600\.00/.test(T(d.getElementById('planCommitTotal'))) && !/฿3,600/.test(T(d.getElementById('planCommitTotal'))), 'Plan total counts bills only: ' + T(d.getElementById('planCommitTotal')));
  ok(/บิลรายเดือน 1 รายการ ฿600\.00/.test(T(d.getElementById('planCommitBreakdown'))), 'breakdown: 1 bill: ' + T(d.getElementById('planCommitBreakdown')));
  ok(T(d.getElementById('settingsSummary-recurring')) === '3 รายการ', 'settings summary counts all items: ' + T(d.getElementById('settingsSummary-recurring')));
  ok(/บิลและรายรับประจำเดือน/.test(T(d.querySelector('[data-section="recurring"] summary'))), 'section title names both');

  // ---------- 3. form: type choice, add, edit, delete asks ----------
  const typeSel = d.getElementById('newRecurringType');
  ok(!!typeSel && typeSel.value === 'expense' && [...typeSel.options].map(o => o.value).join() === 'expense,income', 'the form has the type choice, default expense');
  ok(T(d.getElementById('recurringFormTitle')) === '+ เพิ่มบิลรายเดือน', 'bill wording by default');
  typeSel.value = 'income'; fire(w, typeSel, 'change'); await sleep(20);
  ok(T(d.getElementById('recurringFormTitle')) === '+ เพิ่มรายรับประจำ' && /เข้าบัญชี/.test(T(d.getElementById('newRecurringAccountLabel'))) && /^\+ เพิ่มรายรับประจำ/.test(T(d.getElementById('recurringSaveBtn'))), 'income wording after the choice');
  const fill = (title, amount, day) => { d.getElementById('newRecurringTitle').value = title; d.getElementById('newRecurringAmount').value = amount; d.getElementById('newRecurringDay').value = day; };
  fill('', '100', '5');
  fire(w, d.getElementById('addRecurringForm'), 'submit'); await sleep(40);
  ok(/ใส่ชื่อรายรับ/.test(T(d.getElementById('toastNotification'))) && st(w).recurring.length === 3, 'income with no name: a message');
  fill('โบนัสรายเดือน', '1000', '5'); // day already passed: starts next month
  fire(w, d.getElementById('addRecurringForm'), 'submit'); await sleep(60);
  s = st(w);
  const added = s.recurring.find(r => r.title === 'โบนัสรายเดือน');
  ok(added && added.type === 'income' && added.lastProcessedMonth === '2026-12' && !s.transactions.some(t => /โบนัสรายเดือน/.test(t.note)), 'income added after its day starts next month: ' + JSON.stringify(added));
  ok(d.getElementById('newRecurringType').value === 'expense' && T(d.getElementById('recurringFormTitle')) === '+ เพิ่มบิลรายเดือน', 'form resets to bill');
  typeSel.value = 'income'; fire(w, typeSel, 'change');
  fill('เงินช่วยวันนี้', '700', '15'); // due today: posted now
  fire(w, d.getElementById('addRecurringForm'), 'submit'); await sleep(80);
  s = st(w);
  const today = s.transactions.filter(t => t.note === '[รายรับประจำ] เงินช่วยวันนี้');
  ok(today.length === 1 && today[0].type === 'income' && today[0].date === '2026-12-15', 'income due today is posted now: ' + JSON.stringify(today));
  // edit an income item
  d.querySelector('[data-rec-edit="i2"]').click(); await sleep(30);
  ok(d.getElementById('newRecurringType').value === 'income' && T(d.getElementById('recurringFormTitle')) === 'แก้ไขรายรับประจำ' && d.getElementById('newRecurringTitle').value === 'พิเศษ' && d.getElementById('recurringCancelEditBtn').style.display === 'block', 'edit fills the form with the type');
  d.getElementById('newRecurringAmount').value = '800';
  fire(w, d.getElementById('addRecurringForm'), 'submit'); await sleep(50);
  const i2 = st(w).recurring.find(r => r.id === 'i2');
  ok(i2 && i2.amount === 800 && i2.type === 'income' && st(w).recurring.filter(r => r.title === 'พิเศษ').length === 1, 'income edited in place: ' + JSON.stringify(i2));
  // the type can change in edit mode: income → bill
  d.querySelector('[data-rec-edit="i2"]').click(); await sleep(30);
  d.getElementById('newRecurringType').value = 'expense'; fire(w, d.getElementById('newRecurringType'), 'change');
  fire(w, d.getElementById('addRecurringForm'), 'submit'); await sleep(50);
  ok(st(w).recurring.find(r => r.id === 'i2').type === 'expense', 'income → bill in edit: ' + st(w).recurring.find(r => r.id === 'i2').type);
  // delete asks first
  d.querySelector('[data-remove-rec="i1"]').click(); await sleep(30);
  const modal = d.getElementById('actionConfirmModal');
  ok(shown(modal) && st(w).recurring.some(r => r.id === 'i1') && /รายรับประจำ/.test(T(modal)), 'income delete asks first');
  d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  ok(!st(w).recurring.some(r => r.id === 'i1'), 'income deleted after confirm');
  ok(b.errors.length === 0, 'no errors (recurring): ' + JSON.stringify(b.errors));

  // ---------- 4. English ----------
  b = await open(base({ lang: 'en', recurring: rec0.map(r => Object.assign({}, r, { dayOfMonth: r.dayOfMonth === 25 ? 25 : 15 })) })); ({ w, d } = b); // posted today: shown in the day list
  w.switchScreen('screen-plan'); await sleep(80);
  ok(/Monthly bills & income/.test(T(d.getElementById('screen-plan'))) && /Monthly income/.test(T(d.getElementById('newRecurringType'))) && /\+ Add bill/.test(T(d.getElementById('recurringSaveBtn'))), 'English: section / type choice / button: ' + T(d.getElementById('recurringSaveBtn')));
  ok(/ค่าเช่า/.test(T(d.getElementById('settingsRecurringList'))) && /day 15 every month/.test(T(d.getElementById('settingsRecurringList'))), 'English: list line: ' + T(d.getElementById('settingsRecurringList')));
  d.getElementById('newRecurringType').value = 'income'; fire(w, d.getElementById('newRecurringType'), 'change'); await sleep(60);
  ok(/\+ Add monthly income/.test(T(d.getElementById('recurringFormTitle'))) && /Paid into/.test(T(d.getElementById('newRecurringAccountLabel'))), 'English: income form wording: ' + T(d.getElementById('recurringFormTitle')));
  w.switchScreen('screen-list'); await sleep(120);
  ok(/\[Monthly income\] ค่าเช่า/.test(T(d.getElementById('screen-list'))) && /\[Monthly bill\] เน็ต/.test(T(d.getElementById('screen-list'))), 'English: the app-made note is translated: ' + T(d.getElementById('screen-list')).slice(300, 1100));

  // ---------- 5. budget per category ----------
  // the app's own code is not reachable from here: a budget typed in Settings makes the app save, and st(w) reads that
  const saveNow = async (b2, id) => {
    b2.d.querySelector(`[data-tag-toggle="${id}"]`).click();
    const inp = b2.d.querySelector(`[data-tag-budget="${id}"]`);
    inp.value = '1'; fire(b2.w, inp, 'change'); await sleep(60);
    inp.value = ''; fire(b2.w, inp, 'change'); await sleep(60);
  };
  b = await open(base({}));
  ({ w, d } = b);
  await saveNow(b, 'food');
  const defTags = JSON.parse(JSON.stringify(st(w).tags));
  const ex = defTags.filter(t => t.type === 'expense' && t.id !== 'savings' && t.id !== 'other').map(t => t.id);
  const [A, B, C] = ex;
  const nameOf = id => defTags.find(t => t.id === id).name;
  ok(!!A && !!B && !!C, 'default expense categories exist: ' + ex.join());
  // sanitizer
  const dirty = defTags.map(t => Object.assign({}, t));
  const setB = (id, v) => { dirty.find(t => t.id === id).budget = v; };
  setB(A, '2000'); setB(B, -5); setB(C, 1e12);
  setB('salary', 500); // income category
  const sv = dirty.find(t => t.id === 'savings'); if (sv) sv.budget = 800;
  dirty.find(t => t.id === 'other').budget = 'abc';
  const extra = (id, v) => ({ id, name: 'x' + id, type: 'expense', color: '#C59B47', keywords: [], budget: v });
  dirty.splice(dirty.length - 1, 0, extra('x1', 999999999.99), extra('x2', '12.345'), extra('x3', 0), extra('x4', 1000000000), extra('x5', null), extra('x6', 'Infinity'));
  b = await open(base({ tags: dirty })); ({ w, d } = b);
  await saveNow(b, B); // the app saves: what it keeps in memory is what st(w) shows
  const loaded = st(w).tags;
  const bud = id => (loaded.find(t => t.id === id) || {}).budget;
  ok(bud(B) === undefined && bud(C) === undefined && bud('salary') === undefined && bud('savings') === undefined && bud('other') === undefined,
    'sanitizeTags drops negative / too big / income / savings / text budgets: ' + JSON.stringify([B, C, 'salary', 'savings', 'other'].map(bud)));
  ok(bud('x1') === 999999999.99 && bud('x2') === 12.35 && bud('x3') === undefined && bud('x4') === undefined && bud('x5') === undefined && bud('x6') === undefined,
    'edge values: ' + JSON.stringify(['x1', 'x2', 'x3', 'x4', 'x5', 'x6'].map(bud)));
  ok(bud(A) === 2000, 'a budget given as text "2000" is kept as 2000: ' + bud(A));

  // settings input
  b = await open(base({})); ({ w, d } = b);
  const toggle = id => d.querySelector(`[data-tag-toggle="${id}"]`).click();
  const inputOf = id => d.querySelector(`[data-tag-budget="${id}"]`);
  ok(!!inputOf(A) && !inputOf('salary') && !inputOf('savings'), 'budget input only for expense categories (not income / savings)');
  const rowOf = id => d.querySelector(`[data-tag-budget-row="${id}"]`);
  ok(rowOf(A).style.display === 'none', 'the budget line is hidden while the row is closed');
  toggle(A); await sleep(20);
  ok(rowOf(A).style.display !== 'none' && /งบต่อรอบ \(บาท\)/.test(T(rowOf(A))) && inputOf(A).getAttribute('type') === 'number', 'opening the category shows "งบต่อรอบ (บาท)"');
  ok(d.querySelectorAll('[data-tag-row]').length === defTags.length, 'still one row per category');
  inputOf(A).value = '1500'; fire(w, inputOf(A), 'change'); await sleep(60);
  ok((st(w).tags.find(t => t.id === A) || {}).budget === 1500, 'budget saved: ' + JSON.stringify((st(w).tags.find(t => t.id === A) || {}).budget));
  inputOf(A).value = '-3'; fire(w, inputOf(A), 'change'); await sleep(40);
  ok((st(w).tags.find(t => t.id === A) || {}).budget === 1500 && inputOf(A).value === '1500', 'a negative budget is refused');
  inputOf(A).value = '1e12'; fire(w, inputOf(A), 'change'); await sleep(40);
  ok((st(w).tags.find(t => t.id === A) || {}).budget === 1500, 'too big a budget is refused');
  inputOf(A).value = ''; fire(w, inputOf(A), 'change'); await sleep(50);
  ok((st(w).tags.find(t => t.id === A) || {}).budget === undefined, 'empty = no budget');
  ok(b.errors.length === 0, 'no errors (settings): ' + JSON.stringify(b.errors));

  // Plan card
  const tagsBud = defTags.map(t => t.id === A ? Object.assign({}, t, { budget: 1500 }) : t.id === B ? Object.assign({}, t, { budget: 400 }) : t.id === C ? Object.assign({}, t, { budget: 1000 }) : t);
  const tA = defTags.find(t => t.id === A), tB = defTags.find(t => t.id === B), tC = defTags.find(t => t.id === C);
  const etx = (id, t, o) => tx(id, Object.assign({ tagId: t.id, tagName: t.name, tagColor: t.color }, o));
  const txs = [
    etx('a1', tA, { amount: 1000, date: '2026-12-03' }), etx('a2', tA, { amount: 200, date: '2026-12-09' }), // 1200 / 1500 = 80%
    etx('a3', tA, { amount: 900, date: '2026-11-20' }), // last cycle: not counted
    etx('b1', tB, { amount: 500, date: '2026-12-05' }), // 500 / 400 = 125%
    etx('c1', tC, { amount: 300, date: '2026-12-06' }), // 30%
    etx('c2', tC, { amount: 5000, date: '2026-12-07', accountId: 'sv', accountName: 'Save' }), // savings wallet: not counted
    etx('c3', tC, { amount: 100, date: '2026-12-08', currency: 'USD' }) // not THB: not counted
  ];
  b = await open(base({ tags: tagsBud, transactions: txs })); ({ w, d } = b);
  w.switchScreen('screen-plan'); await sleep(80);
  const card = d.getElementById('planBudgetCard');
  ok(shown(card) && /งบรายหมวด \(รอบนี้\)/.test(T(card)), 'card visible with the title');
  const rowA = d.querySelector(`[data-cat-budget="${A}"]`), rowB = d.querySelector(`[data-cat-budget="${B}"]`), rowC = d.querySelector(`[data-cat-budget="${C}"]`);
  ok(rowA && /฿1,200\.00 \/ ฿1,500\.00/.test(T(rowA)) && /เหลือ ฿300\.00/.test(T(rowA)), 'A: spent this cycle only: ' + T(rowA));
  ok(rowB && /฿500\.00 \/ ฿400\.00/.test(T(rowB)) && /เกิน ฿100\.00/.test(T(rowB)), 'B: over: ' + T(rowB));
  ok(rowC && /฿300\.00 \/ ฿1,000\.00/.test(T(rowC)) && /เหลือ ฿700\.00/.test(T(rowC)), 'C: savings wallet and other currency left out: ' + T(rowC));
  const fillOf = r => r.querySelector('[role="progressbar"] > div');
  ok(/bg-amber-500/.test(fillOf(rowA).className) && fillOf(rowA).style.width === '80%', 'A 80%: amber bar: ' + fillOf(rowA).className + ' ' + fillOf(rowA).style.width);
  ok(/bg-rose-500/.test(fillOf(rowB).className) && fillOf(rowB).style.width === '100%', 'B 125%: rose bar full');
  ok(/bg-gold/.test(fillOf(rowC).className) && fillOf(rowC).style.width === '30%', 'C 30%: gold bar');
  ok(/text-rose-600/.test(rowB.querySelector('p').className), 'over text is rose');
  ok(d.querySelector('#planBudgetList').children.length === 3, 'only categories with a budget are listed');

  // hidden when none
  b = await open(base({ transactions: txs })); ({ w, d } = b);
  w.switchScreen('screen-plan'); await sleep(60);
  ok(!shown(d.getElementById('planBudgetCard')), 'no budgets: the card is hidden');

  // privacy
  b = await open(base({ tags: tagsBud, transactions: txs, privacyMode: true })); ({ w, d } = b);
  w.switchScreen('screen-plan'); await sleep(80);
  const pr = d.querySelector(`[data-cat-budget="${B}"]`);
  ok(shown(d.getElementById('planBudgetCard')) && !/[0-9]{3}/.test(T(d.getElementById('planBudgetList'))) && /•••/.test(T(pr)), 'privacy: amounts hidden: ' + T(d.getElementById('planBudgetList')));
  ok([A, B, C].every(id => fillOf(d.querySelector(`[data-cat-budget="${id}"]`)).style.width === '0%'), 'privacy: bars empty');
  ok(!/text-rose-600/.test(pr.querySelector('p').className), 'privacy: no red hint');

  // alerts (read from the notification centre; every other alert type is switched off)
  const quiet = more => Object.assign({ paycheck: false, budget: false, daily: false, pace: false, bills: false, summary: false, goal: false, uncategorized: false, backup: false, holiday: false, holidaysoon: false, installment: false }, more || {});
  const titlesOf = async b2 => { b2.w.openNotificationCenterModal(); await sleep(60); return [...b2.d.querySelectorAll('#notificationListContainer strong')].map(e => T(e)); };
  b = await open(base({ tags: tagsBud, transactions: txs, notifyPrefs: quiet() })); ({ w, d } = b);
  let titles = await titlesOf(b);
  ok(titles.length === 2 && titles.some(t => t.includes(nameOf(A)) && /80%/.test(t)) && titles.some(t => t.includes(nameOf(B)) && /เกินแล้ว/.test(t)), 'alerts: 80% (A) and 100% (B), none for C at 30%: ' + JSON.stringify(titles));
  ok(titles[0].includes(nameOf(B)), 'the over-budget alert (urgent) comes first: ' + titles[0]);
  w.acknowledgeAllNotifications(); await sleep(80);
  const keys = (st(w).readNotificationKeys || []).filter(k => k.startsWith('catbud'));
  ok(keys.length === 2 && keys.some(k => k.startsWith('catbud80_' + A + '_') && k.endsWith('_2026-12-15')) && keys.some(k => k.startsWith('catbud100_' + B + '_') && k.endsWith('_2026-12-15')), 'keys hold the date (once a day): ' + JSON.stringify(keys));
  // the next day the alerts come back
  b = await open(Object.assign(base({ tags: tagsBud, transactions: txs, notifyPrefs: quiet() }), { readNotificationKeys: keys }), '2026-12-16'); ({ w, d } = b);
  titles = await titlesOf(b);
  ok(titles.length === 2, 'the next day the same alerts come again: ' + JSON.stringify(titles));
  // switch off
  b = await open(base({ tags: tagsBud, transactions: txs, notifyPrefs: quiet({ catbudget: false }) })); ({ w, d } = b);
  titles = await titlesOf(b);
  ok(titles.length === 0, 'the switch turns the category alerts off: ' + JSON.stringify(titles));
  ok(!!d.querySelector('[data-notify-type="catbudget"]') && !d.querySelector('[data-notify-type="catbudget"]').checked && /งบรายหมวด/.test(T(d.getElementById('notifyPrefsList'))), 'the notification settings list has the switch (off)');
  // exactly 100% and 79%
  const edge = [etx('e1', tA, { amount: 1500, date: '2026-12-02' }), etx('e2', tB, { amount: 315, date: '2026-12-02' })]; // A 100%, B 78.75% -> 79%
  b = await open(base({ tags: tagsBud, transactions: edge, notifyPrefs: quiet() })); ({ w, d } = b);
  titles = await titlesOf(b);
  ok(titles.length === 1 && titles[0].includes(nameOf(A)) && /เกินแล้ว/.test(titles[0]), 'exactly 100% alerts, 79% does not: ' + JSON.stringify(titles));

  // English card + alerts + settings
  b = await open(base({ lang: 'en', tags: tagsBud, transactions: txs, notifyPrefs: quiet() })); ({ w, d } = b);
  w.switchScreen('screen-plan'); await sleep(80);
  const enCard = T(d.getElementById('planBudgetCard'));
  ok(/Category budgets \(this cycle\)/.test(enCard) && /Left ฿300\.00/.test(enCard) && /Over by ฿100\.00/.test(enCard), 'English card: ' + enCard);
  titles = await titlesOf(b);
  ok(titles.length === 2 && titles.every(t => /Budget for/.test(t)) && titles.some(t => /is over!/.test(t)) && titles.some(t => /nearly used \(80%\+\)/.test(t)), 'English alerts: ' + JSON.stringify(titles));
  d.querySelector(`[data-tag-toggle="${A}"]`).click(); await sleep(30);
  ok(/Budget per cycle \(THB\)/.test(T(d.querySelector(`[data-tag-budget-row="${A}"]`))), 'English: the category budget label: ' + T(d.querySelector(`[data-tag-budget-row="${A}"]`)));
  ok(/Category budget nearly used or over/.test(T(d.getElementById('notifyPrefsList'))), 'English: the notification switch label');
  ok(b.errors.length === 0, 'no errors (budget): ' + JSON.stringify(b.errors));

  // a saved copy keeps budgets and the type
  b = await open(base({ tags: tagsBud, recurring: rec0 })); ({ w, d } = b);
  await saveNow(b, 'other');
  ok(((st(w).tags || []).find(t => t.id === A) || {}).budget === 1500 && (st(w).recurring || []).find(r => r.id === 'i1').type === 'income', 'budgets and types survive load → save');

  // ---------- 6. transfers between wallets of different currencies ----------
  const fxAccs = [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'sv', name: 'Save', currency: 'THB', kind: 'savings' },
    { id: 'us', name: 'Dollar', currency: 'USD', opening: 1000 }, { id: 'us2', name: 'Dollar2', currency: 'USD' }];
  const chat = (b2, text) => { const i = b2.d.getElementById('chatInput'); i.value = text; fire(b2.w, i, 'input'); fire(b2.w, b2.d.getElementById('chatEntryForm'), 'submit'); };
  const fxSetup = (b2, from, to) => {
    // 2.0: the transfer mode comes first: only then the source list holds every wallet (a savings wallet can be the source)
    const ov = b2.d.getElementById('overrideTagSelect'); ov.value = 'transfer'; fire(b2.w, ov, 'change');
    const a = b2.d.getElementById('transactionAccountSelect'); a.value = from; fire(b2.w, a, 'change');
    b2.d.getElementById('transactionToAccountSelect').value = to;
  };
  const txCount = w2 => ((st(w2) || {}).transactions || []).length;
  b = await open(base({ accounts: fxAccs })); ({ w, d } = b);
  const fxm = d.getElementById('fxTransferModal');
  fxSetup(b, 'us', 'main');
  chat(b, 'แลกเงิน 100'); await sleep(60);
  ok(shown(fxm) && txCount(w) === 0, 'USD → THB wallet: the "how much arrived" window opens, nothing saved yet');
  ok(/ได้รับเท่าไร \(THB\)/.test(T(fxm)) && /\$100\.00/.test(T(fxm)) && d.getElementById('fxTransferInput').value === '', 'asks in THB, empty with no remembered rate: ' + T(fxm));
  d.getElementById('fxTransferCancelBtn').click(); await sleep(30);
  ok(!shown(fxm) && txCount(w) === 0, 'cancel: nothing saved');
  chat(b, 'แลกเงิน 100'); await sleep(60);
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(30);
  ok(!shown(fxm) && txCount(w) === 0, 'Escape closes it, nothing saved');
  chat(b, 'แลกเงิน 100'); await sleep(60);
  let fxIn = d.getElementById('fxTransferInput');
  d.getElementById('fxTransferOkBtn').click(); await sleep(30);
  ok(shown(fxm) && txCount(w) === 0, 'an empty amount is not saved');
  fxIn.value = '3520'; fire(w, fxIn, 'input');
  ok(T(d.getElementById('fxTransferRate')) === '1 USD = 35.20 THB', 'the rate is shown while typing: ' + T(d.getElementById('fxTransferRate')));
  d.getElementById('fxTransferOkBtn').click(); await sleep(80);
  s = st(w);
  const f1 = s.transactions[0];
  ok(!shown(fxm) && s.transactions.length === 1 && f1.type === 'transfer' && f1.amount === 100 && f1.currency === 'USD' && f1.toAmount === 3520 && f1.toCurrency === 'THB' &&
    f1.accountId === 'us' && f1.toAccountId === 'main' && f1.tagName === '🔄 โอนเงิน' && f1.note === 'แลกเงิน', 'saved with both sides: ' + JSON.stringify(f1));
  ok(s.fxRates && s.fxRates['USD>THB'] === 35.2, 'the rate is remembered: ' + JSON.stringify(s.fxRates));
  let bl = T(d.getElementById('accountBalancesList'));
  ok(/Dollar \$900\.00/.test(bl) && /Cash ฿3,520\.00/.test(bl), 'balances: USD wallet −100 USD, THB wallet +3,520 THB: ' + bl);
  ok(T(d.getElementById('cashflowIncomeText')) === '฿0.00' && T(d.getElementById('cashflowSavingsText')) === '-฿0.00', 'a transfer is not income or savings');
  // the remembered rate fills the next one
  fxSetup(b, 'us', 'main');
  chat(b, 'แลกเงิน 50'); await sleep(60);
  ok(shown(fxm) && d.getElementById('fxTransferInput').value === '1760' && /1 USD = 35\.20 THB/.test(T(d.getElementById('fxTransferRate'))), 'next time: filled from the last rate: ' + d.getElementById('fxTransferInput').value);
  d.getElementById('fxTransferCancelBtn').click(); await sleep(30);
  ok(txCount(w) === 1, 'cancel after prefill: still nothing new');
  // the typed amount must be in the source currency
  fxSetup(b, 'us', 'main');
  chat(b, 'แลกเงิน 500 THB'); await sleep(60);
  ok(!shown(fxm) && txCount(w) === 1 && /ใส่จำนวนเงินเป็น USD/.test(T(d.getElementById('toastMessage'))), 'an amount in the destination currency is refused with a hint: ' + shown(fxm) + ' ' + txCount(w) + ' ' + T(d.getElementById('toastMessage')));
  if (shown(fxm)) d.getElementById('fxTransferCancelBtn').click();
  // savings: USD → a THB savings wallet counts the baht that arrived
  fxSetup(b, 'us', 'sv');
  chat(b, 'โอนเก็บ 10'); await sleep(60);
  fxIn = d.getElementById('fxTransferInput');
  ok(fxIn.value === '352', 'USD → THB savings: prefilled 352: ' + fxIn.value);
  d.getElementById('fxTransferOkBtn').click(); await sleep(80);
  ok(T(d.getElementById('cashflowSavingsText')) === '-฿352.00', 'savings on the salary card = the THB received: ' + T(d.getElementById('cashflowSavingsText')));
  bl = T(d.getElementById('accountBalancesList'));
  ok(/Dollar \$890\.00/.test(bl) && /Save ฿352\.00/.test(bl), 'balances after the savings transfer: ' + bl);
  // list row shows both sides; reports transfer flow too
  w.switchScreen('screen-list'); await sleep(100);
  const rowT = T([...d.querySelectorAll('#transactionTableBody tr')].find(r => /แลกเงิน/.test(T(r))));
  ok(/\$100\.00/.test(rowT) && /➔ ฿3,520\.00/.test(rowT), 'list row: "$100.00 ➔ ฿3,520.00": ' + rowT);
  const pills = T(d.getElementById('historySummaryPills'));
  ok(/ออม ฿352\.00/.test(pills), 'History: savings in baht from the THB side: ' + pills);
  w.switchScreen('screen-reports'); await sleep(100);
  const flow = T(d.getElementById('transferFlowBreakdownContainer'));
  ok(/\$100\.00 ➔ ฿3,520\.00/.test(flow) && /฿3,872\.00/.test(flow), 'reports transfer flow: both sides, THB total uses the THB side: ' + flow);
  ok(b.errors.length === 0, 'no errors (fx chat): ' + JSON.stringify(b.errors));

  // ---------- edit: to / from cross-currency ----------
  w.openEditModal(f1.id); await sleep(30);
  const toGrp = d.getElementById('editTxToAmountGroup'), toInp = d.getElementById('editTxToAmount');
  ok(shown(toGrp) && toInp.value === '3520' && T(d.getElementById('editTxToAmountLabel')) === 'ยอดที่ได้รับ (THB)', 'edit: the received box is shown and filled: ' + toInp.value);
  toInp.value = '3600';
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(40);
  const acm = d.getElementById('actionConfirmModal');
  ok(shown(acm) && /ยอดที่ได้รับ: ฿3,520\.00 → ฿3,600\.00/.test(T(acm)), 'edit: the confirmation lists the received change: ' + T(acm));
  d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  let e1 = st(w).transactions.find(t => t.id === f1.id);
  ok(e1.toAmount === 3600 && e1.toCurrency === 'THB' && st(w).fxRates['USD>THB'] === 36, 'edit saved the new received amount and rate: ' + JSON.stringify(e1));
  // switch to a wallet in the same currency: toAmount / toCurrency go away
  w.openEditModal(f1.id); await sleep(30);
  d.getElementById('editTxToAccount').value = 'us2'; fire(w, d.getElementById('editTxToAccount'), 'change');
  ok(!shown(toGrp), 'same currency: the received box hides');
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(40);
  ok(shown(acm) && /ยอดที่ได้รับ: ฿3,600\.00 → -/.test(T(acm)), 'confirmation: received amount removed: ' + T(acm));
  d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  e1 = st(w).transactions.find(t => t.id === f1.id);
  ok(e1.toAccountId === 'us2' && !('toAmount' in e1) && !('toCurrency' in e1), 'same-currency transfer has no toAmount/toCurrency: ' + JSON.stringify(e1));
  bl = T(d.getElementById('accountBalancesList'));
  ok(/Dollar2 \$100\.00/.test(bl) && /Cash ฿0\.00/.test(bl), 'balances follow the edit: ' + bl);
  // back to cross-currency (THB wallet): asks the amount received, prefilled from the rate
  w.openEditModal(f1.id); await sleep(30);
  d.getElementById('editTxToAccount').value = 'main'; fire(w, d.getElementById('editTxToAccount'), 'change');
  ok(shown(toGrp) && toInp.value === '3600', 'back to THB: box shown, filled from the last rate (36): ' + toInp.value);
  toInp.value = '';
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(40);
  ok(!shown(acm) && /ใส่ยอดที่ได้รับเป็น THB/.test(T(d.getElementById('toastMessage'))), 'empty received amount is refused: ' + T(d.getElementById('toastMessage')));
  toInp.value = '3500';
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(40);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  e1 = st(w).transactions.find(t => t.id === f1.id);
  ok(e1.toAccountId === 'main' && e1.toAmount === 3500 && e1.toCurrency === 'THB', 'edit into a cross-currency transfer: ' + JSON.stringify(e1));
  // an expense becomes a transfer to another currency; then back to an expense drops the fields
  const exId = 'fxe1';
  b = await open(base({ accounts: fxAccs, transactions: [tx(exId, { date: '2026-12-15', amount: 350 })] })); ({ w, d } = b);
  w.openEditModal(exId); await sleep(30);
  d.getElementById('editTxType').value = 'transfer'; fire(w, d.getElementById('editTxType'), 'change');
  d.getElementById('editTxToAccount').value = 'us'; fire(w, d.getElementById('editTxToAccount'), 'change');
  ok(shown(d.getElementById('editTxToAmountGroup')) && T(d.getElementById('editTxToAmountLabel')) === 'ยอดที่ได้รับ (USD)', 'expense → transfer to USD: asks in USD');
  d.getElementById('editTxToAmount').value = '10';
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(40);
  ok(/ยอดที่ได้รับ: - → \$10\.00/.test(T(d.getElementById('actionConfirmModal'))), 'confirmation lists the received amount: ' + T(d.getElementById('actionConfirmModal')));
  d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  let e2 = st(w).transactions.find(t => t.id === exId);
  ok(e2.type === 'transfer' && e2.currency === 'THB' && e2.toAmount === 10 && e2.toCurrency === 'USD' && e2.toAccountId === 'us', 'saved: ' + JSON.stringify(e2));
  ok(/Dollar \$1,010\.00/.test(T(d.getElementById('accountBalancesList'))), 'USD wallet got 10 USD: ' + T(d.getElementById('accountBalancesList')));
  w.openEditModal(exId); await sleep(30);
  d.getElementById('editTxType').value = 'expense'; fire(w, d.getElementById('editTxType'), 'change');
  ok(!shown(d.getElementById('editTxToAmountGroup')), 'expense: no received box');
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(40);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  e2 = st(w).transactions.find(t => t.id === exId);
  ok(e2.type === 'expense' && !('toAmount' in e2) && !('toCurrency' in e2) && !('toAccountId' in e2), 'back to expense: fields removed: ' + JSON.stringify(e2));
  ok(b.errors.length === 0, 'no errors (fx edit): ' + JSON.stringify(b.errors));

  // ---------- sanitizer, restore ----------
  const ft = (id, o) => tx(id, Object.assign({ type: 'transfer', tagId: 'transfer', tagName: '🔄 โอนเงิน', accountId: 'us', accountName: 'Dollar', currency: 'USD', toAccountId: 'main', toAccountName: 'Cash', amount: 100 }, o));
  const fxDirty = [ft('ok1', { toAmount: 3520, toCurrency: 'THB' }), ft('neg', { toAmount: -5, toCurrency: 'THB' }), ft('same', { toAmount: 100, toCurrency: 'USD' }),
    ft('badc', { toAmount: 10, toCurrency: 'XX!' }), ft('big', { toAmount: 1e12, toCurrency: 'THB' }), ft('str', { toAmount: 'abc', toCurrency: 'THB' }),
    tx('exp', { toAmount: 5, toCurrency: 'USD' })];
  const manyRates = {}; ['USD', 'EUR', 'JPY', 'GBP', 'SGD', 'CNY'].forEach(a => ['THB', 'USD', 'EUR', 'JPY', 'GBP'].forEach(c => { if (a !== c) manyRates[a + '>' + c] = 2; }));
  delete manyRates['USD>THB']; delete manyRates['GBP>USD']; // 24 valid pairs, then the newest one last
  b = await open(base({ accounts: fxAccs, transactions: fxDirty, fxRates: Object.assign({ bad: 1, 'THB>THB': 1, 'JPY>XYZ': 1, 'CNY>SGD': '38', 'GBP>USD': -1 }, manyRates, { 'USD>THB': 35.2 }) })); ({ w, d } = b);
  await saveNow(b, 'food');
  s = st(w);
  const by = id => s.transactions.find(t => t.id === id) || {};
  ok(by('ok1').toAmount === 3520 && by('ok1').toCurrency === 'THB', 'sanitizer keeps a valid toAmount/toCurrency');
  ok(['neg', 'same', 'badc', 'big', 'str', 'exp'].every(id => by(id).id && !('toAmount' in by(id)) && !('toCurrency' in by(id))), 'sanitizer drops invalid ones (entries kept): ' + JSON.stringify(s.transactions.map(t => [t.id, t.toAmount, t.toCurrency])));
  const rk = Object.keys(s.fxRates || {});
  ok(rk.length === 20 && s.fxRates['USD>THB'] === 35.2 && !rk.some(k => /bad|THB>THB|XYZ|CNY>SGD|GBP>USD/.test(k)), 'fxRates: valid pairs only, at most 20 (newest kept): ' + rk.join());
  // restore (empty phone, then merge) keeps both sides and the rates
  const fileSt = base({ accounts: fxAccs, transactions: [ft('r1', { toAmount: 3520, toCurrency: 'THB', date: '2026-12-01' })], fxRates: { 'USD>THB': 35.2 } });
  b = await open(base({})); ({ w, d } = b);
  const fi = d.getElementById('jsonFileInput');
  Object.defineProperty(fi, 'files', { value: [new w.Blob([JSON.stringify(fileSt)], { type: 'application/json' })], configurable: true });
  fire(w, fi, 'change'); await sleep(300);
  if (shown(d.getElementById('restoreChoiceModal'))) { d.getElementById('restoreReplaceBtn').click(); await sleep(200); }
  s = st(w);
  const r1 = (s.transactions || []).find(t => t.id === 'r1') || {};
  ok(r1.toAmount === 3520 && r1.toCurrency === 'THB' && (s.fxRates || {})['USD>THB'] === 35.2, 'restore keeps toAmount/toCurrency and the rate: ' + JSON.stringify(r1));
  ok(/Cash ฿3,520\.00/.test(T(d.getElementById('accountBalancesList'))), 'restored balances use the received amount: ' + T(d.getElementById('accountBalancesList')));
  b = await open(base({ accounts: fxAccs, transactions: [tx('own', { date: '2026-12-02' })] })); ({ w, d } = b);
  const fi2 = d.getElementById('jsonFileInput');
  Object.defineProperty(fi2, 'files', { value: [new w.Blob([JSON.stringify(fileSt)], { type: 'application/json' })], configurable: true });
  fire(w, fi2, 'change'); await sleep(300);
  if (shown(d.getElementById('restoreChoiceModal'))) { d.getElementById('restoreMergeBtn').click(); await sleep(200); }
  const r2 = (st(w).transactions || []).find(t => t.id === 'r1') || {};
  ok(r2.toAmount === 3520 && r2.toCurrency === 'THB' && st(w).transactions.length === 2, 'merge keeps them too: ' + JSON.stringify(r2));

  // ---------- English ----------
  b = await open(base({ lang: 'en', accounts: fxAccs, fxRates: { 'USD>THB': 35.2 } })); ({ w, d } = b);
  fxSetup(b, 'us', 'main');
  chat(b, 'exchange 100'); await sleep(60);
  const enM = T(d.getElementById('fxTransferModal'));
  ok(/Transfer between currencies/.test(enM) && /How much arrived \(THB\)/.test(enM) && /Save/.test(enM) && /Cancel/.test(enM) && !/[ก-๛]/.test(enM.replace(/exchange/, '')), 'English window: ' + enM);
  d.getElementById('fxTransferOkBtn').click(); await sleep(80);
  const en1 = st(w).transactions[0];
  ok(en1 && en1.toAmount === 3520, 'English: saved with the remembered rate');
  w.openEditModal(en1.id); await sleep(30);
  ok(T(d.getElementById('editTxToAmountLabel')) === 'Amount received (THB)', 'English edit label: ' + T(d.getElementById('editTxToAmountLabel')));
  d.getElementById('editTxToAmount').value = '3600';
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(40);
  ok(/Amount received: ฿3,520\.00 → ฿3,600\.00/.test(T(d.getElementById('actionConfirmModal'))), 'English confirmation line: ' + T(d.getElementById('actionConfirmModal')));
  d.getElementById('actionConfirmCancelBtn').click(); await sleep(30);
  w.closeEditModal();
  ok(b.errors.length === 0, 'no errors (fx English): ' + JSON.stringify(b.errors));

  // ---------- 2.0 debts (หนี้ยืม) and splitting a bill (หารบิล) ----------
  {
    const dbtOf = (o) => Object.assign({ id: 'd1', person: 'เอก', dir: 'lent', amount: 500, date: '2026-12-01', note: '', accountId: 'main', currency: 'THB', payments: [], txId: '', settledDate: '' }, o);
    const balOf = (s2, id) => Math.round((((s2.accounts.find(a => a.id === id) || {}).opening || 0) + s2.transactions.filter(t => t.accountId === id && t.date <= '2026-12-15').reduce((a, t) => a + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0), 0)) * 100) / 100;
    const byPerson = (s2, p) => (s2.debts || []).find(x => x.person === p) || {};
    const txById = (s2, id) => (s2.transactions || []).find(t => t.id === id) || {};
    const fillForm = async (b2, o) => {
      const d2 = b2.d, w2 = b2.w;
      const set = (id, v) => { d2.getElementById(id).value = v; };
      set('newDebtPerson', o.person); set('newDebtDir', o.dir || 'lent'); set('newDebtAmount', o.amount);
      set('newDebtDate', o.date || '2026-12-10'); set('newDebtNote', o.note || '');
      if (o.acc) set('newDebtAccount', o.acc);
      d2.getElementById('newDebtMoved').checked = o.moved !== false;
      fire(w2, d2.getElementById('addDebtForm'), 'submit'); await sleep(90);
    };
    const confirmOk = async (b2) => { b2.d.getElementById('actionConfirmOkBtn').click(); await sleep(90); };
    const cashText = d2 => T(d2.getElementById('accountBalancesList'));
    const salaryCard = d2 => [T(d2.getElementById('cashflowIncomeText')), T(d2.getElementById('cashflowBillsText')), T(d2.getElementById('cashflowLivingText'))].join('|');

    // --- the default category: exactly once, just before "อื่นๆ", no words, not offered in the pickers ---
    b = await open(base({})); ({ w, d } = b);
    await saveNow(b, 'food'); s = st(w);
    const dt1 = s.tags.filter(t => t.id === 'debt');
    ok(dt1.length === 1 && dt1[0].type === 'expense' && dt1[0].name === '🤝 ยืม/คืนเงิน' && (dt1[0].keywords || []).length === 0 && s.tags[s.tags.length - 1].id === 'other' && s.tags[s.tags.length - 2].id === 'debt', 'default tag "debt" once, before "other": ' + JSON.stringify(s.tags.map(t => t.id)));
    b = await open(s); ({ w, d } = b);
    await saveNow(b, 'food'); s = st(w);
    ok(s.tags.filter(t => t.id === 'debt').length === 1, 'still once after a second load');
    ok(!w.pickableTags('expense').some(t => t.id === 'debt') && ![...d.getElementById('overrideTagSelect').options].some(o => o.value === 'debt'), 'the debt category is not in the category pickers');
    ok(!d.querySelector('[data-remove-tag="debt"]') && !d.querySelector('[data-tag-budget="debt"]') && !d.querySelector('[data-toggle-living="debt"]'), 'the debt category cannot be deleted, budgeted or switched to lifestyle');
    const noDebtTags = JSON.parse(JSON.stringify(s.tags)).filter(t => t.id !== 'debt');
    b = await open(base({ tags: noDebtTags })); ({ w, d } = b);
    await saveNow(b, 'food'); s = st(w);
    ok(s.tags.filter(t => t.id === 'debt').length === 1 && s.tags[s.tags.length - 2].id === 'debt', 'old data without it gets it once');
    const dupTags = JSON.parse(JSON.stringify(s.tags)); dupTags.splice(dupTags.length - 1, 0, Object.assign({}, dupTags.find(t => t.id === 'debt'), { id: 'debt2' }));
    dupTags.forEach(t => { if (t.id === 'debt2') t.id = 'debt'; });
    b = await open(base({ tags: dupTags })); ({ w, d } = b);
    await saveNow(b, 'food');
    ok(st(w).tags.filter(t => t.id === 'debt').length <= 1, 'a file that has it twice ends with one (sanitizer renames, migration keeps one)');

    // --- add: lent with a wallet entry, borrowed with one, lent without ---
    // (an ordinary spending of 100 from a third wallet, so "unchanged" means something; History shows the month)
    b = await open(base({ accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'sv', name: 'Save', currency: 'THB', kind: 'savings' }, { id: 'oth', name: 'Other', currency: 'THB' }], transactions: [tx('n0', { amount: 100, date: '2026-12-05', accountId: 'oth', accountName: 'Other' })] })); ({ w, d } = b);
    d.querySelector('.period-segment-btn[data-period="monthly"]').click(); await sleep(60);
    w.switchScreen('screen-plan'); await sleep(60);
    const salary0 = salaryCard(d), hist0 = T(d.getElementById('historySummaryPills'));
    ok(/฿100\.00/.test(salary0) && /฿100\.00/.test(hist0), 'start: the ordinary spending shows on the salary card and in History: ' + salary0 + ' / ' + hist0);
    ok(!!d.querySelector('details[data-section="debts"]') && /หนี้ยืม/.test(T(d.querySelector('details[data-section="debts"] summary'))) && T(d.getElementById('settingsSummary-debts')) === 'ยังไม่มีหนี้ยืม', 'the 🤝 card is on the Plan screen: ' + T(d.getElementById('settingsSummary-debts')));
    ok(d.querySelector('details[data-section="installments"]').nextElementSibling === d.querySelector('details[data-section="debts"]'), 'placed right after installments');
    await fillForm(b, { person: 'เอก', dir: 'lent', amount: '500', note: 'ค่าข้าว' });
    s = st(w);
    let dE = byPerson(s, 'เอก'), tE = txById(s, dE.txId);
    ok(s.debts.length === 1 && dE.dir === 'lent' && dE.amount === 500 && dE.currency === 'THB' && dE.accountId === 'main' && dE.settledDate === '' && Array.isArray(dE.payments) && dE.payments.length === 0, 'lent saved: ' + JSON.stringify(dE));
    ok(tE.tagId === 'debt' && tE.type === 'expense' && tE.amount === 500 && tE.accountId === 'main' && tE.date === '2026-12-10', 'lent made an expense entry with the debt tag from the wallet: ' + JSON.stringify(tE));
    ok(balOf(s, 'main') === -500 && /-฿500\.00/.test(cashText(d)), 'wallet balance went down: ' + cashText(d));
    ok(salaryCard(d) === salary0 && T(d.getElementById('historySummaryPills')) === hist0, 'salary card and History totals unchanged: ' + salaryCard(d) + ' / ' + T(d.getElementById('historySummaryPills')));
    ok(/ค้างรับ ฿500\.00 • ค้างจ่าย ฿0\.00/.test(T(d.getElementById('debtsTotals'))) && /เอก/.test(T(d.getElementById('debtsList'))) && /ค้างรับ ฿500\.00/.test(T(d.getElementById('settingsSummary-debts'))), 'totals line: ' + T(d.getElementById('debtsTotals')));
    await fillForm(b, { person: 'บี', dir: 'borrowed', amount: '1000', note: 'ยืมค่าเทอม' });
    s = st(w);
    const dB = byPerson(s, 'บี'), tB = txById(s, dB.txId);
    ok(dB.dir === 'borrowed' && tB.type === 'income' && tB.tagId === 'debt' && tB.amount === 1000 && balOf(s, 'main') === 500, 'borrowed made an income entry, balance up: ' + JSON.stringify(tB) + ' ' + balOf(s, 'main'));
    ok(salaryCard(d) === salary0 && T(d.getElementById('historySummaryPills')) === hist0, 'borrowed money is not income of the cycle: ' + salaryCard(d));
    ok(/ค้างรับ ฿500\.00 • ค้างจ่าย ฿1,000\.00/.test(T(d.getElementById('debtsTotals'))), 'both totals: ' + T(d.getElementById('debtsTotals')));
    await fillForm(b, { person: 'ซี', dir: 'lent', amount: '300', moved: false });
    s = st(w);
    const dC = byPerson(s, 'ซี');
    ok(dC.txId === '' && s.transactions.length === 3 && balOf(s, 'main') === 500 && /ค้างรับ ฿800\.00/.test(T(d.getElementById('debtsTotals'))), 'without the wallet entry: no entry, balance unchanged, still owed');
    // validation
    const nDebts = s.debts.length;
    await fillForm(b, { person: '', amount: '100' }); await fillForm(b, { person: 'ดี', amount: '0' }); await fillForm(b, { person: 'ดี', amount: '1000000000' });
    ok(st(w).debts.length === nDebts, 'empty name / zero / above 999,999,999.99 are refused');
    await fillForm(b, { person: 'x'.repeat(60), amount: '5', moved: false });
    ok(byPerson(st(w), 'x'.repeat(40)).amount === 5 && !byPerson(st(w), 'x'.repeat(60)).amount, 'a long name is cut to 40 characters');
    const xId = byPerson(st(w), 'x'.repeat(40)).id;
    d.querySelector(`[data-debt-delete="${xId}"]`).click(); await sleep(50);
    ok(shown(d.getElementById('actionConfirmModal')), 'deleting a debt without entries asks first');
    await confirmOk(b);
    ok(!byPerson(st(w), 'x'.repeat(40)).id, 'deleted after confirming');

    // --- edit ---
    d.querySelector(`[data-debt-edit="${dE.id}"]`).click(); await sleep(40);
    ok(d.getElementById('newDebtPerson').value === 'เอก' && /แก้ไข/.test(T(d.getElementById('debtFormTitle'))) && shown(d.getElementById('debtCancelEditBtn')) && d.getElementById('newDebtDir').disabled && d.getElementById('newDebtAccount').disabled, 'edit fills the form, locks direction and wallet');
    d.getElementById('newDebtAmount').value = '600'; d.getElementById('newDebtNote').value = 'ค่าข้าว+น้ำ';
    fire(w, d.getElementById('addDebtForm'), 'submit'); await sleep(90);
    s = st(w); dE = byPerson(s, 'เอก');
    ok(dE.amount === 600 && dE.note === 'ค่าข้าว+น้ำ' && txById(s, dE.txId).amount === 600 && balOf(s, 'main') === 400, 'edit changes the debt and its entry: ' + JSON.stringify([dE.amount, txById(s, dE.txId).amount, balOf(s, 'main')]));

    // --- repay ---
    d.querySelector(`[data-debt-pay="${dE.id}"]`).click(); await sleep(60);
    ok(shown(d.getElementById('debtModal')) && /เอก/.test(T(d.getElementById('debtModalBody'))) && d.getElementById('debtPayAmount').value === '600', 'repayment form opens with the amount left');
    d.getElementById('debtPayAmount').value = '700'; d.getElementById('debtPayOkBtn').click(); await sleep(60);
    ok(shown(d.getElementById('debtModal')) && byPerson(st(w), 'เอก').payments.length === 0, 'more than what is left is refused (window stays)');
    d.getElementById('debtPayAmount').value = '250'; d.getElementById('debtPayDate').value = '2026-12-12'; d.getElementById('debtPayOkBtn').click(); await sleep(90);
    s = st(w); dE = byPerson(s, 'เอก');
    const pE = dE.payments[0] || {}, ptE = txById(s, pE.txId);
    ok(!shown(d.getElementById('debtModal')) && dE.payments.length === 1 && pE.amount === 250 && pE.date === '2026-12-12' && ptE.type === 'income' && ptE.tagId === 'debt' && ptE.amount === 250 && dE.settledDate === '' && balOf(s, 'main') === 650, 'partial repayment: income entry, debt not settled: ' + JSON.stringify(dE.payments));
    ok(/ค้างรับ ฿650\.00 • ค้างจ่าย ฿1,000\.00/.test(T(d.getElementById('debtsTotals'))) && salaryCard(d) === salary0 && T(d.getElementById('historySummaryPills')) === hist0, 'left 350 + 300 (no entry); salary card and History still unchanged: ' + T(d.getElementById('debtsTotals')));
    d.querySelector(`[data-debt-pay="${dE.id}"]`).click(); await sleep(60);
    ok(d.getElementById('debtPayAmount').value === '350', 'the form offers what is left');
    d.getElementById('debtPayOkBtn').click(); await sleep(90);
    s = st(w); dE = byPerson(s, 'เอก');
    ok(dE.payments.length === 2 && dE.settledDate === '2026-12-15' && balOf(s, 'main') === 1000 && shown(d.getElementById('debtsDoneBox')) && d.getElementById('debtsDoneCount').textContent === '1' && /ปิดแล้ว \(1\)/.test(T(d.getElementById('debtsDoneBox').querySelector('summary'))), 'fully repaid: settled and folded under "ปิดแล้ว (1)": ' + dE.settledDate);
    ok(!/เอก/.test(T(d.getElementById('debtsList'))) && /เอก/.test(T(d.getElementById('debtsDoneList'))), 'settled debt left the open list');
    d.querySelector(`[data-debt-pay="${byPerson(s, 'บี').id}"]`).click(); await sleep(60);
    d.getElementById('debtPayAmount').value = '400'; d.getElementById('debtPayOkBtn').click(); await sleep(90);
    s = st(w); const pB = byPerson(s, 'บี').payments[0] || {};
    ok(txById(s, pB.txId).type === 'expense' && txById(s, pB.txId).amount === 400 && balOf(s, 'main') === 600 && /ค้างจ่าย ฿600\.00/.test(T(d.getElementById('debtsTotals'))), 'borrowed repaid = expense entry with the debt tag, 600 left: ' + T(d.getElementById('debtsTotals')));

    // --- delete: with / without entries ---
    const idB = byPerson(s, 'บี').id, idE = dE.id;
    const nTx = s.transactions.length;
    d.querySelector(`[data-debt-delete="${idB}"]`).click(); await sleep(60);
    ok(shown(d.getElementById('debtModal')) && !!d.getElementById('debtDelWithBtn') && !!d.getElementById('debtDelOnlyBtn') && /ลบพร้อมรายการ/.test(T(d.getElementById('debtDelWithBtn'))) && /ลบเฉพาะหนี้/.test(T(d.getElementById('debtDelOnlyBtn'))), 'delete with entries asks with two buttons');
    d.getElementById('debtDelOnlyBtn').click(); await sleep(90);
    s = st(w);
    ok(!byPerson(s, 'บี').id && s.transactions.length === nTx && balOf(s, 'main') === 600, 'delete only the debt: entries stay, balance unchanged');
    d.querySelector(`[data-debt-delete="${idE}"]`).click(); await sleep(60);
    d.getElementById('debtDelWithBtn').click(); await sleep(90);
    s = st(w);
    ok(!byPerson(s, 'เอก').id && s.transactions.length === nTx - 3 && !s.transactions.some(t => t.id === dE.txId) && balOf(s, 'main') === 600, 'delete with entries removes its 3 linked entries (600 out, 250 + 350 in: the balance is the same): ' + s.transactions.length + ' ' + balOf(s, 'main'));
    ok(b.errors.length === 0, 'no errors (debts): ' + JSON.stringify(b.errors));

    // --- deleting a linked entry in History does not break the debt ---
    b = await open(base({ transactions: [tx('t1', { tagId: 'debt', tagName: '🤝 ยืม/คืนเงิน', amount: 500 })], debts: [dbtOf({ txId: 't1' })] })); ({ w, d } = b);
    w.switchScreen('screen-plan'); await sleep(60);
    w.openEditModal('t1'); await sleep(40);
    ok(d.getElementById('editTxTag').value === 'debt', 'the edit window keeps the debt category of a debt entry');
    w.deleteActiveTransaction(); await sleep(40);
    await confirmOk(b); await sleep(60);
    s = st(w);
    ok(s.transactions.length === 0 && s.debts.length === 1 && s.debts[0].txId === '' && /เอก/.test(T(d.getElementById('debtsList'))) && b.errors.length === 0, 'debt stays, loses the link, no error: ' + JSON.stringify(s.debts[0]) + JSON.stringify(b.errors));

    // --- an ordinary entry cannot be moved into the debt category by the edit window ---
    b = await open(base({ transactions: [tx('n1', {})] })); ({ w, d } = b);
    w.openEditModal('n1'); await sleep(40);
    ok(![...d.getElementById('editTxTag').options].some(o => o.value === 'debt'), 'the debt category is not offered when editing an ordinary entry');

    // --- split a bill ---
    const splitFill = async (b2, o) => {
      const d2 = b2.d, w2 = b2.w;
      d2.getElementById('debtSplitBtn').click(); await sleep(60);
      d2.getElementById('splitTotal').value = o.total; fire(w2, d2.getElementById('splitTotal'), 'input');
      d2.getElementById('splitNote').value = o.note || 'ข้าวเย็น';
      if (o.tag) d2.getElementById('splitTag').value = o.tag;
      d2.getElementById('splitDate').value = o.date || '2026-12-11';
      d2.getElementById('splitMode').value = o.mode || 'equal'; fire(w2, d2.getElementById('splitMode'), 'change');
      while (d2.querySelectorAll('#splitRows [data-split-row]').length < o.people.length) { d2.getElementById('splitAddRowBtn').click(); }
      d2.querySelectorAll('#splitRows [data-split-row]').forEach((r, i) => {
        const p = o.people[i] || ['', ''];
        r.querySelector('[data-split-name]').value = p[0]; r.querySelector('[data-split-amt]').value = p[1] || '';
      });
      fire(w2, d2.querySelector('#splitRows [data-split-name]'), 'input');
      await sleep(30);
    };
    b = await open(base({})); ({ w, d } = b);
    d.querySelector('.period-segment-btn[data-period="monthly"]').click(); await sleep(60);
    w.switchScreen('screen-plan'); await sleep(60);
    await splitFill(b, { total: '1000', people: [['เอก'], ['บี']], tag: 'food' });
    ok(shown(d.getElementById('debtModal')) && /ส่วนของฉัน ฿333\.34/.test(T(d.getElementById('splitPreview'))) && /คนอื่น 2 คน/.test(T(d.getElementById('splitPreview'))), 'preview: my share takes the remainder: ' + T(d.getElementById('splitPreview')));
    d.getElementById('splitSaveBtn').click(); await sleep(100);
    s = st(w);
    const myTx = s.transactions.find(t => t.tagId === 'food'), dbtTx = s.transactions.find(t => t.tagId === 'debt');
    ok(!shown(d.getElementById('debtModal')) && s.transactions.length === 2 && myTx && myTx.amount === 333.34 && myTx.type === 'expense' && myTx.accountId === 'main' && myTx.date === '2026-12-11' && myTx.note === 'ข้าวเย็น', 'my share: one normal expense in my category: ' + JSON.stringify(myTx));
    ok(dbtTx && dbtTx.type === 'expense' && dbtTx.amount === 666.66 && dbtTx.accountId === 'main', 'the others: one debt-category expense: ' + JSON.stringify(dbtTx));
    ok(s.debts.length === 2 && s.debts.every(x => x.dir === 'lent' && x.amount === 333.33 && x.txId === dbtTx.id && x.accountId === 'main' && x.settledDate === '' && x.date === '2026-12-11') && s.debts.map(x => x.person).sort().join() === 'บี,เอก', 'one lent debt per person, linked to the shared entry: ' + JSON.stringify(s.debts));
    ok(balOf(s, 'main') === -1000 && /-฿1,000\.00/.test(cashText(d)), 'wallet balance: the whole bill left the wallet: ' + cashText(d));
    ok(/-฿333\.34/.test(T(d.getElementById('cashflowLivingText'))) && /฿333\.34/.test(T(d.getElementById('historySummaryPills'))) && !/666/.test(T(d.getElementById('historySummaryPills'))) && !/666/.test(salaryCard(d)), 'only my share counts as spending: ' + T(d.getElementById('cashflowLivingText')) + ' | ' + T(d.getElementById('historySummaryPills')));
    ok(/ค้างรับ ฿666\.66/.test(T(d.getElementById('debtsTotals'))), 'owed total: ' + T(d.getElementById('debtsTotals')));
    // deleting one person's debt with entries keeps the shared entry (the other person still owes)
    const dsId = s.debts.find(x => x.person === 'เอก').id;
    d.querySelector(`[data-debt-delete="${dsId}"]`).click(); await sleep(60);
    ok(/ใช้ร่วมกับคนอื่น/.test(T(d.getElementById('debtModalBody'))), 'the delete window explains that a shared entry stays (lowered by this person\'s part)');
    d.getElementById('debtDelWithBtn').click(); await sleep(90);
    ok(st(w).transactions.length === 2 && st(w).debts.length === 1 && txById(st(w), dbtTx.id).amount === 333.33 && balOf(st(w), 'main') === -666.67, 'the shared entry was kept, lowered by the deleted person\'s part (finding 4): ' + JSON.stringify(st(w).transactions.map(t => t.amount)));
    // custom amounts + rounding
    b = await open(base({})); ({ w, d } = b);
    w.switchScreen('screen-plan'); await sleep(60);
    await splitFill(b, { total: '1000', mode: 'custom', people: [['เอก', '400'], ['บี', '250.005']] });
    d.getElementById('splitSaveBtn').click(); await sleep(100);
    s = st(w);
    ok(s.debts.length === 2 && byPerson(s, 'เอก').amount === 400 && byPerson(s, 'บี').amount === 250.01 && (s.transactions.find(t => t.tagId === 'food') || {}).amount === 349.99 && (s.transactions.find(t => t.tagId === 'debt') || {}).amount === 650.01, 'custom amounts, rounded to 2 decimals, the rest is mine: ' + JSON.stringify(s.debts.map(x => x.amount)) + JSON.stringify(s.transactions.map(t => t.amount)));
    b = await open(base({})); ({ w, d } = b);
    w.switchScreen('screen-plan'); await sleep(60);
    await splitFill(b, { total: '10', people: [['เอก'], ['บี']] });
    d.getElementById('splitSaveBtn').click(); await sleep(100);
    s = st(w);
    ok(byPerson(s, 'เอก').amount === 3.33 && (s.transactions.find(t => t.tagId === 'food') || {}).amount === 3.34, 'rounding remainder on my share: 10 / 3 = 3.33 + 3.33 + 3.34');
    // validation: nothing is saved
    b = await open(base({})); ({ w, d } = b);
    w.switchScreen('screen-plan'); await sleep(60);
    const bad = async (o, why) => {
      await splitFill(b, o);
      d.getElementById('splitSaveBtn').click(); await sleep(60);
      const bs = st(w);
      ok(shown(d.getElementById('debtModal')) && (!bs || (bs.transactions.length === 0 && (bs.debts || []).length === 0)), 'refused: ' + why);
      d.querySelector('#debtModal [data-debt-close]').click(); await sleep(30);
    };
    await bad({ total: '1000', people: [['', '']] }, 'no other person');
    await bad({ total: '0', people: [['เอก']] }, 'total 0');
    await bad({ total: '1000000000', people: [['เอก']] }, 'total above 999,999,999.99');
    await bad({ total: '100', mode: 'custom', people: [['เอก', '60'], ['บี', '50']] }, 'others add up to more than the bill');
    await bad({ total: '100', mode: 'custom', people: [['เอก', '']] }, 'custom without an amount');
    await bad({ total: '0.02', people: [['เอก'], ['บี']] }, 'too small to split');
    await splitFill(b, { total: '100', mode: 'custom', people: [['เอก', '100']] });
    d.getElementById('splitSaveBtn').click(); await sleep(100);
    s = st(w);
    ok(s.transactions.length === 1 && s.transactions[0].tagId === 'debt' && s.debts.length === 1 && !s.transactions.some(t => t.tagId === 'food'), 'others pay everything: only the debt entry (my share is 0)');

    // --- sanitizer ---
    const manyDebts = Array.from({ length: 305 }, (_, i) => dbtOf({ id: 'm' + i, person: 'p' + i }));
    const dirtyDebts = [
      dbtOf({ id: 'ok1', person: '  สมชาย   ใจดี  ', payments: [{ id: 'p1', date: '2026-12-02', amount: 200, txId: 'gone' }, { id: 'p2', date: '2026-12-03', amount: 250 }, { id: 'p3', date: '2026-12-04', amount: 300 }] }),
      dbtOf({ id: 'bad1', person: '' }), dbtOf({ id: 'bad2', amount: 0 }), dbtOf({ id: 'bad3', amount: 1e10 }), dbtOf({ id: 'bad4', dir: 'x' }), dbtOf({ id: 'bad5', amount: 'abc' }),
      dbtOf({ id: 'ok1', person: 'ซ้ำ' }), dbtOf({ id: '__proto__', person: 'proto' }),
      dbtOf({ id: 'long', person: 'y'.repeat(80), note: 'n'.repeat(400), date: 'not a date', currency: 'usd' }),
      dbtOf({ id: 'full', person: 'เต็ม', amount: 100, payments: [{ id: 'q1', date: '2026-12-05', amount: 100 }], settledDate: '' }),
      dbtOf({ id: 'lie', person: 'โกหก', amount: 100, payments: [{ id: 'q2', date: '2026-12-05', amount: 40 }], settledDate: '2026-12-06' }),
      null, 5, 'x'
    ];
    b = await open(base({ debts: dirtyDebts })); ({ w, d } = b);
    await saveNow(b, 'food'); s = st(w);
    const sd = id => (s.debts || []).find(x => x.id === id) || {};
    ok(sd('ok1').person === 'สมชาย ใจดี' && sd('ok1').payments.length === 2 && sd('ok1').payments.map(p => p.amount).join() === '200,250' && sd('ok1').payments[0].txId === '' && sd('ok1').settledDate === '', 'sanitizer: name trimmed, repayments above the amount dropped, missing entry link dropped: ' + JSON.stringify(sd('ok1')));
    ok(!sd('bad1').id && !sd('bad2').id && !sd('bad3').id && !sd('bad4').id && !sd('bad5').id && (s.debts || []).filter(x => x.person === 'ซ้ำ').length === 1, 'sanitizer drops empty name / zero / too big / bad direction / text amount: ' + (s.debts || []).map(x => x.id).join());
    ok(sd('long').person.length === 40 && sd('long').note.length === 200 && /^\d{4}-\d\d-\d\d$/.test(sd('long').date) && sd('long').currency === 'USD', 'sanitizer limits name 40 / note 200, fixes date and currency');
    ok(sd('full').settledDate === '2026-12-05' && sd('lie').settledDate === '', 'settled follows the numbers (left 0 = settled): ' + sd('full').settledDate + ' / ' + sd('lie').settledDate);
    ok(!(s.debts || []).some(x => x.id === '__proto__') && (s.debts || []).some(x => x.person === 'proto'), 'a reserved id is renamed');
    b = await open(base({ debts: manyDebts })); ({ w, d } = b);
    await saveNow(b, 'food');
    ok(st(w).debts.length === 300, 'at most 300 debts: ' + st(w).debts.length);
    // payments per debt: at most 200
    b = await open(base({ debts: [dbtOf({ amount: 1000, payments: Array.from({ length: 250 }, (_, i) => ({ id: 'z' + i, date: '2026-12-02', amount: 1 })) })] })); ({ w, d } = b);
    await saveNow(b, 'food');
    ok(st(w).debts[0].payments.length === 200, 'at most 200 repayments per debt');

    // --- restore: merge keeps both, replace keeps the file's ---
    const fileDebt = dbtOf({ id: 'theirs', person: 'ไฟล์' });
    const fileSt = base({ transactions: [tx('f1', { tagId: 'debt', tagName: '🤝 ยืม/คืนเงิน' })], debts: [Object.assign({}, fileDebt, { txId: 'f1' })] });
    const runRestore = async (stateBefore, mode) => {
      const b2 = await open(base(stateBefore)); const { w: w2, d: d2 } = b2;
      const fi = d2.getElementById('jsonFileInput');
      Object.defineProperty(fi, 'files', { value: [new w2.Blob([JSON.stringify(fileSt)], { type: 'application/json' })], configurable: true });
      fire(w2, fi, 'change'); await sleep(300);
      if (shown(d2.getElementById('restoreChoiceModal'))) { d2.getElementById(mode === 'merge' ? 'restoreMergeBtn' : 'restoreReplaceBtn').click(); await sleep(250); }
      return b2;
    };
    b = await runRestore({ transactions: [tx('own', {})], debts: [dbtOf({ id: 'mine', person: 'ของฉัน' })] }, 'merge'); ({ w, d } = b);
    s = st(w);
    ok(s.debts.length === 2 && s.debts.some(x => x.id === 'mine') && s.debts.some(x => x.id === 'theirs' && x.txId === 'f1') && s.transactions.length === 2 && s.tags.filter(t => t.id === 'debt').length === 1, 'restore (merge) keeps both sides\' debts: ' + JSON.stringify(s.debts.map(x => x.id)));
    b = await runRestore({ transactions: [tx('own', {})], debts: [dbtOf({ id: 'mine', person: 'ของฉัน' })] }, 'replace'); ({ w, d } = b);
    s = st(w);
    ok(s.debts.length === 1 && s.debts[0].id === 'theirs', 'restore (replace) takes the file\'s debts: ' + JSON.stringify((s.debts || []).map(x => x.id)));
    b = await runRestore({}, 'replace'); ({ w, d } = b);
    ok((st(w).debts || []).length === 1, 'restore onto an empty phone keeps the debts');

    // --- "delete old data" keeps entries linked to an open debt ---
    const oldTx = (id, date, o) => tx(id, Object.assign({ date, tagId: 'debt', tagName: '🤝 ยืม/คืนเงิน' }, o || {}));
    b = await open(base({
      transactions: [oldTx('o1', '2019-01-01'), oldTx('o2', '2019-01-02', { type: 'income' }), oldTx('o3', '2019-01-03'), tx('o4', { date: '2019-01-04' }), oldTx('o5', '2019-01-05'), tx('n1', { date: '2026-12-01' })],
      debts: [dbtOf({ id: 'od1', txId: 'o1', amount: 500, payments: [{ id: 'pp', date: '2019-01-02', amount: 100, txId: 'o2' }] }),
        dbtOf({ id: 'od2', person: 'ปิดแล้ว', txId: 'o3', amount: 50, payments: [{ id: 'pq', date: '2019-01-05', amount: 50, txId: 'o5' }] })]
    })); ({ w, d } = b);
    d.getElementById('retentionSelect').value = '3'; fire(w, d.getElementById('retentionSelect'), 'change'); await sleep(30);
    ok(/เก็บรายการของหนี้ที่ยังไม่ปิดไว้ 2 รายการ/.test(T(d.getElementById('retentionPreview'))), 'the preview says entries of open debts are kept: ' + T(d.getElementById('retentionPreview')));
    d.getElementById('retentionDeleteBtn').click(); await sleep(50);
    await confirmOk(b); await sleep(60);
    s = st(w);
    const left = s.transactions.map(t => t.id).sort().join();
    ok(left === 'n1,o1,o2', 'old entries: open-debt entries kept, the others deleted: ' + left);
    ok(s.debts.length === 2 && byPerson(s, 'ปิดแล้ว').txId === '' && byPerson(s, 'เอก').txId === 'o1', 'the settled debt loses its links, the open one keeps them');

    // --- notifications: a debt open for more than 30 days, once a week, with its own switch ---
    b = await open(base({ notifyPrefs: { paycheck: false }, debts: [dbtOf({ id: 'old', date: '2026-10-01', amount: 750 }), dbtOf({ id: 'new', person: 'ใหม่', date: '2026-12-10' }), dbtOf({ id: 'bor', person: 'บอร์', dir: 'borrowed', date: '2026-10-05', amount: 90 })] })); ({ w, d } = b);
    w.openNotificationCenterModal(); await sleep(60);
    const nt = T(d.getElementById('notificationListContainer'));
    ok(/ยังค้างรับจาก เอก ฿750\.00/.test(nt) && /ยังค้างจ่าย บอร์ ฿90\.00/.test(nt) && !/ใหม่/.test(nt), 'notification for debts open over 30 days: ' + nt);
    ok(/หนี้ยืมที่ค้างนานเกิน 30 วัน/.test(T(d.getElementById('notifyPrefsBox') || d.body)) || !!d.querySelector('[data-notify-type="debt"]'), 'its own switch in the alert settings');
    ok(/เปิด 14 จาก 15/.test(T(d.getElementById('settingsSummary-notify'))), 'alert summary counts 15 topics (2.0: + เตือนก่อนวันหยุด, + บัตรเครดิต; paycheck is off): ' + T(d.getElementById('settingsSummary-notify')));
    b = await open(base({ notifyPrefs: { paycheck: false, debt: false }, debts: [dbtOf({ id: 'old', date: '2026-10-01', amount: 750 })] })); ({ w, d } = b);
    w.openNotificationCenterModal(); await sleep(60);
    ok(!/ยังค้างรับจาก/.test(T(d.getElementById('notificationListContainer'))) && /เปิด 13 จาก 15/.test(T(d.getElementById('settingsSummary-notify'))), 'switched off: no notification');
    b = await open(base({ notifyPrefs: { paycheck: false }, debts: [dbtOf({ id: 'old', date: '2026-12-01', amount: 750 })] })); ({ w, d } = b);
    w.openNotificationCenterModal(); await sleep(60);
    ok(!/ยังค้างรับจาก/.test(T(d.getElementById('notificationListContainer'))), '14 days open: no notification yet');

    // --- privacy mode ---
    b = await open(base({ privacyMode: true, debts: [dbtOf({ amount: 1234.5, person: 'เอก' }), dbtOf({ id: 'd2', person: 'บี', dir: 'borrowed', amount: 7777 })] })); ({ w, d } = b);
    w.switchScreen('screen-plan'); await sleep(60);
    const secP = T(d.querySelector('details[data-section="debts"]'));
    ok(!/1,234|7,777|1234|7777/.test(secP) && /฿•••••/.test(T(d.getElementById('debtsTotals'))) && /฿•••••/.test(T(d.getElementById('debtsList'))) && !/[0-9]{3,}/.test(T(d.getElementById('settingsSummary-debts'))), 'privacy: amounts hidden in the card, list and summary: ' + T(d.getElementById('debtsTotals')) + ' | ' + T(d.getElementById('settingsSummary-debts')));

    // --- other currency, listed separately ---
    b = await open(base({ accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'us', name: 'USD wallet', currency: 'USD' }], currencies: ['THB', 'USD'], debts: [dbtOf({ amount: 500 }), dbtOf({ id: 'u1', person: 'Jo', amount: 20, accountId: 'us', currency: 'USD' })] })); ({ w, d } = b);
    w.switchScreen('screen-plan'); await sleep(60);
    ok(/ค้างรับ ฿500\.00 • ค้างจ่าย ฿0\.00/.test(T(d.getElementById('debtsTotals'))) && /USD: ค้างรับ \$20\.00 • ค้างจ่าย \$0\.00/.test(T(d.getElementById('debtsTotals'))), 'other currencies are listed on their own line: ' + T(d.getElementById('debtsTotals')));

    // --- English ---
    b = await open(base({ lang: 'en', debts: [dbtOf({ person: 'Ek', amount: 500, payments: [{ id: 'p', date: '2026-12-02', amount: 100, txId: '' }] }), dbtOf({ id: 'd2', person: 'Bee', dir: 'borrowed', amount: 90, date: '2026-10-01' }), dbtOf({ id: 'd3', person: 'Cee', amount: 10, payments: [{ id: 'p2', date: '2026-12-02', amount: 10, txId: '' }] })],
      transactions: [tx('e1', { tagId: 'debt', tagName: '🤝 ยืม/คืนเงิน', amount: 50 })] })); ({ w, d } = b);
    w.switchScreen('screen-plan'); await sleep(80);
    const secEn = d.querySelector('details[data-section="debts"]');
    ok(!/[ก-ฺเ-๛]/.test(T(secEn)) && /Debts/.test(T(secEn.querySelector('summary'))) && /Owed to me ฿400\.00 • I owe ฿90\.00/.test(T(d.getElementById('debtsTotals'))) && /Settled \(1\)/.test(T(secEn)) && /Split a bill/.test(T(secEn)) && /Received/.test(T(d.getElementById('debtsList'))), 'English: the whole card is English: Thai left: ' + (T(secEn).match(/[ก-ฺเ-๛]+/g) || []).join(' | '));
    ok(!/[ก-ฺเ-๛]/.test(T(d.getElementById('settingsSummary-debts'))) && /Owed to me/.test(T(d.getElementById('settingsSummary-debts'))), 'English summary: ' + T(d.getElementById('settingsSummary-debts')));
    d.querySelector('[data-debt-pay="d2"]').click(); await sleep(60);
    ok(!/[ก-ฺเ-๛]/.test(T(d.getElementById('debtModalBody'))) && /Repay Bee/.test(T(d.getElementById('debtModalBody'))), 'English repayment window: ' + T(d.getElementById('debtModalBody')));
    d.querySelector('#debtModal [data-debt-close]').click(); await sleep(30);
    d.getElementById('debtSplitBtn').click(); await sleep(60);
    ok(!/[ก-ฺเ-๛]/.test(T(d.getElementById('debtModalBody'))) && /Split a bill/.test(T(d.getElementById('debtModalBody'))), 'English split window: ' + T(d.getElementById('debtModalBody')).slice(0, 300));
    d.querySelector('#debtModal [data-debt-close]').click(); await sleep(30);
    d.querySelector('[data-debt-delete="d2"]').click(); await sleep(50);
    ok(!/[ก-ฺเ-๛]/.test(T(d.getElementById('actionConfirmModal'))), 'English delete confirm: ' + T(d.getElementById('actionConfirmModal')));
    d.getElementById('actionConfirmCancelBtn').click(); await sleep(30);
    w.switchScreen('screen-list'); await sleep(60);
    ok(/Lent \/ borrowed/.test(T(d.getElementById('transactionTableBody'))) || /Lent \/ borrowed/.test(T(d.getElementById('screen-list'))), 'English category name of the debt entries');
    ok(/Debts open for more than 30 days/.test(T(d.body)), 'English alert switch label');
    ok(b.errors.length === 0, 'no errors (debts English): ' + JSON.stringify(b.errors));

    // --- the manual mentions it in both languages ---
    const html = fs.readFileSync(FILE, 'utf8');
    ok(html.includes('🤝 <b>หนี้ยืม</b>') && html.includes('🤝 <b>Debts</b>') && html.includes('🧾 <b>หารบิล</b>') && html.includes('🧾 <b>Split a bill</b>'), 'the manual has the debts and split-bill items in Thai and English');
  }

  // ---------- import entries from a CSV file (Settings -> data and backup) ----------
  {
    const blobText = (w, blob) => new Promise(r => { const fr = new w.FileReader(); fr.onload = () => r(fr.result); fr.readAsText(blob); });
    const tis = s => Uint8Array.from(Array.from(s).map(ch => { const c = ch.charCodeAt(0); return c >= 0x0E01 && c <= 0x0E5B ? c - 0x0E00 + 0xA0 : c; }));
    const pickCsv = async (b, data) => {
      const fi = b.d.getElementById('csvFileInput');
      Object.defineProperty(fi, 'files', { value: [new b.w.Blob([data], { type: 'text/csv' })], configurable: true });
      fire(b.w, fi, 'change'); await sleep(450);
    };
    const mOpen = d => d.getElementById('csvImportModal').style.display === 'flex';
    const sumOf = d => T(d.getElementById('csvSummary'));
    const xpNow = w => (typeof w.xpTotal === 'function' ? String(w.xpTotal()) : '') + JSON.stringify((st(w) || {}).xp || null);
    const TAGS = [{ id: 'food', name: '🍜 อาหาร', type: 'expense', color: '#C59B47' }, { id: 'salary', name: '💼 เงินเดือน', type: 'income', color: '#0a0' }, { id: 'other', name: 'อื่นๆ', type: 'expense', color: '#404040' }];
    const WALL = [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'sv', name: 'Save', currency: 'THB' }];
    const ctx = o => Object.assign({ tags: TAGS, wallets: WALL, wallet: WALL[0], existing: [], now: 5, currencyOk: c => c === 'USD' || c === 'THB', guess: () => TAGS[2] }, o || {});

    let b = await open(base({})); let { w, d } = b;
    ok(!!w.JamCsv && ['parse', 'detect', 'toEntries'].every(k => typeof w.JamCsv[k] === 'function'), 'JamCsv exposes parse / detect / toEntries');
    const J = w.JamCsv;

    // --- the app's own export reads back exactly ---
    let captured = null;
    w.URL.createObjectURL = blob => { captured = blob; return 'blob:x'; };
    const src = [
      tx('a', { date: '2026-12-10', note: 'ข้าว, "หมูกรอบ"', amount: 120.5, tagName: '🍜 อาหาร', time: '09:30' }),
      tx('b', { date: '2026-12-11', note: 'เงินเดือน', amount: 30000, type: 'income', tagId: 'salary', tagName: '💼 เงินเดือน', accountId: 'sv', accountName: 'Save', period: 'e' }),
      tx('c', { date: '2026-12-12', note: '=1+1', amount: 5, currency: 'USD', tagName: '🍜 อาหาร' }),
      tx('t', { date: '2026-12-13', note: 'โอน', amount: 100, type: 'transfer', toAccountId: 'sv', toAccountName: 'Save' })
    ];
    w.exportCsvFile('2026-12-15', src); await sleep(50);
    const own = captured ? await blobText(w, captured) : '';
    // (FileReader.readAsText drops the byte-order mark, so it is looked for in the bytes)
    const head = captured ? new Uint8Array(await new Promise(r => { const fr = new w.FileReader(); fr.onload = () => r(fr.result); fr.readAsArrayBuffer(captured); })).slice(0, 3) : [];
    ok(head[0] === 0xEF && head[1] === 0xBB && head[2] === 0xBF && /วันที่ \(Date\)/.test(own), 'the export was captured (UTF-8 with a BOM): ' + own.slice(0, 40));
    const rt = J.parse(own); const rtEntries = J.toEntries(rt.rows, J.detect(rt.rows), ctx());
    const [ra, rb, rc] = rtEntries.entries;
    const rtT = rtEntries.entries[3] || {};
    ok(rtEntries.entries.length === 4 && rtEntries.bad === 0 && rtEntries.skipT === 0 && rtEntries.transfer === 1, 'round trip: 4 entries, the transfer comes back too: ' + rtEntries.entries.length + '/' + rtEntries.bad + '/' + rtEntries.skipT);
    ok(rtT.type === 'transfer' && rtT.accountId === 'main' && rtT.toAccountId === 'sv' && rtT.toAccountName === 'Save' && rtT.amount === 100 && rtT.tagId === 'transfer' && rtT.toAmount === undefined && rtT.currency === 'THB' && rtT.date === '2026-12-13', 'round trip: the transfer has both wallets, no received amount: ' + JSON.stringify(rtT));
    ok(ra && ra.date === '2026-12-10' && ra.note === 'ข้าว, "หมูกรอบ"' && ra.amount === 120.5 && ra.type === 'expense' && ra.tagId === 'food' && ra.accountId === 'main' && ra.currency === 'THB' && ra.time === '09:30', 'round trip: expense with comma and quotes in the note: ' + JSON.stringify(ra));
    ok(rb && rb.type === 'income' && rb.tagId === 'salary' && rb.accountId === 'sv' && rb.accountName === 'Save' && rb.amount === 30000 && rb.period === 'e', 'round trip: income, category, wallet by name, period of the day: ' + JSON.stringify(rb));
    ok(rc && rc.note === '=1+1' && rc.currency === 'USD' && rc.amount === 5, 'round trip: the formula guard is removed, currency kept: ' + JSON.stringify(rc));

    // --- a Thai bank file: withdrawal / deposit columns, Buddhist years, 1,234.50 ---
    const thai = 'รายการเดินบัญชี\nวันที่ทำรายการ,รายละเอียด,ถอนเงิน,ฝากเงิน,ยอดคงเหลือ\n03/04/2567,ค่าข้าวมันไก่,"1,234.50",,"10,000.00"\n25/12/2567,เงินเดือน,,"30,000.00","40,000.00"\n\n05/01/2568,กาแฟ,65,,"39,935.00"\n';
    let pr = J.parse(thai), dt = J.detect(pr.rows);
    ok(dt.headerIndex === 1 && dt.cols.date === 0 && dt.cols.desc === 1 && dt.cols.debit === 2 && dt.cols.credit === 3 && dt.cols.amount === undefined, 'Thai bank file: header found after a title line, balance not used: ' + JSON.stringify(dt));
    let te = J.toEntries(pr.rows, dt, ctx());
    ok(te.entries.length === 3 && te.expense === 2 && te.income === 1 && te.entries[0].date === '2024-04-03' && te.entries[0].amount === 1234.5 && te.entries[0].type === 'expense' && te.entries[1].date === '2024-12-25' && te.entries[1].type === 'income' && te.entries[2].date === '2025-01-05' && te.minDate === '2024-04-03' && te.maxDate === '2025-01-05',
      'Thai bank file: BE years, DD/MM, withdrawal = expense, deposit = income: ' + JSON.stringify(te.entries.map(e => e.date + e.type + e.amount)));

    // --- a signed single amount column, ";" separator, quoted commas, English month names ---
    const en = 'Transaction Date;Description;Amount;Balance\n12 Jan 2024;"Coffee, large";-65.00;100\n13 Jan 2024;Salary;"30,000.00";30100\n14-Jan-24;"Line one\nline two";(120.00);5\nJan 15, 2024;Refund;20;5\n';
    pr = J.parse(en); dt = J.detect(pr.rows);
    ok(pr.sep === ';' && pr.rows.length === 5 && dt.cols.date === 0 && dt.cols.desc === 1 && dt.cols.amount === 2, 'English file: ";" found, quoted newline kept in one row: ' + pr.sep + ' ' + pr.rows.length);
    te = J.toEntries(pr.rows, dt, ctx());
    ok(te.entries.length === 4 && te.entries[0].note === 'Coffee, large' && te.entries[0].type === 'expense' && te.entries[0].amount === 65 && te.entries[1].type === 'income' && te.entries[1].amount === 30000 && te.entries[2].type === 'expense' && te.entries[2].amount === 120 && te.entries[2].date === '2024-01-14' && te.entries[3].type === 'income' && te.entries[3].date === '2024-01-15',
      'English file: negative / (brackets) = expense, positive = income when the file has negatives: ' + JSON.stringify(te.entries.map(e => e.date + e.type + e.amount)));
    const noNeg = J.parse('date,amount,memo\n2024-01-05,50,a\n2024-01-06,70,b\n'); te = J.toEntries(noNeg.rows, J.detect(noNeg.rows), ctx());
    ok(te.expense === 2 && te.income === 0, 'positive amounts with no negatives = expenses');
    const typed = J.parse('date,amount,type,note\n2024-01-05,50,รายรับ,a\n2024-01-06,70,expense,b\n'); te = J.toEntries(typed.rows, J.detect(typed.rows), ctx());
    ok(te.income === 1 && te.expense === 1, 'a type column decides');
    const mdy = J.parse('date,amount\n01/13/2024,5\n02/03/2024,6\n'); te = J.toEntries(mdy.rows, J.detect(mdy.rows), ctx());
    ok(te.entries[0].date === '2024-01-13' && te.entries[1].date === '2024-02-03', 'MM/DD only when a month number above 12 shows it');
    const amb = J.parse('date,amount\n01/02/24,5\n03/04/2024,6\n'); te = J.toEntries(amb.rows, J.detect(amb.rows), ctx());
    ok(te.entries[0].date === '2024-02-01' && te.entries[1].date === '2024-04-03', 'ambiguous days: DD/MM, 2-digit year 24 = 2024');
    ok(J.parseDate('12 ม.ค. 2567') === '2024-01-12' && J.parseDate('๑๒/๐๑/๒๕๖๗') === '2024-01-12' && J.parseDate('12.01.2024') === '2024-01-12' && J.parseDate('12-01-2024') === '2024-01-12' && J.parseDate('12 มกราคม 2567') === '2024-01-12' && J.parseDate('31/02/2024') === '' && J.parseDate('x') === '' && J.parseDate('5/6/65') === '2022-06-05',
      'dates: Thai month names, Thai digits, dots, dashes, impossible day, 2-digit BE year');
    ok(J.parseAmount('฿ 1,234.50 บาท').v === 1234.5 && J.parseAmount('(99)').neg && J.parseAmount('THB -5').neg && J.parseAmount('๑๒๓').v === 123 && J.parseAmount('12,50').v === 12.5 && J.parseAmount('abc') === null, 'amounts: signs, Thai digits, currency words, decimal comma');
    const rows21 = 'date,amount\n' + Array.from({ length: 20050 }, (_, i) => '2024-01-05,' + (i + 1)).join('\n');
    const big = J.parse(rows21);
    ok(big.truncated && big.rows.length === 20000, 'more than 20,000 rows are cut: ' + big.rows.length);
    ok(J.decode(new Uint8Array([0xEF, 0xBB, 0xBF, 0x61])) === 'a' && J.decode(tis('กาแฟ')) === 'กาแฟ', 'BOM dropped, windows-874 bytes decoded');

    // --- through the screen: Thai bank file, duplicates, bad rows, wallet ---
    const existing = [tx('e1', { date: '2024-04-03', note: 'ค่าข้าวมันไก่', amount: 1234.5, tagId: 'food' }), tx('e2', { date: '2024-01-05', note: 'แก้ว', amount: 10, accountId: 'sv', accountName: 'Save' })];
    b = await open(base({ transactions: existing })); ({ w, d } = b);
    ok(!!d.getElementById('csvFileInput') && /csv/.test(d.getElementById('csvFileInput').accept) && /นำเข้ารายการจากไฟล์ CSV/.test(T(d.getElementById('backupCard'))), 'the button and the hidden file input are there');
    const xp0 = xpNow(w), before = st(w).transactions.length;
    const file = 'วันที่,รายการ,ถอน,ฝาก\n03/04/2567,ค่าข้าวมันไก่,"1,234.50",\n05/01/2567,กาแฟ,65,\n05/01/2567,กาแฟ,65,\nabc,ขยะ,5,\n06/01/2567,ไม่มีเงิน,,\n07/01/2567,เงินเดือน,,30000\n';
    await pickCsv(b, '\uFEFF' + file);
    let sm = sumOf(d);
    ok(mOpen(d) && /จะนำเข้า 3 รายการ \(รายจ่าย 2 • รายรับ 1\) • ข้าม 2 แถวที่อ่านไม่ได้ • ซ้ำกับที่มีอยู่ 1/.test(sm), 'preview counts (two coffees in the file are both kept, the existing one is skipped): ' + sm);
    ok(/2024-01-05/.test(sm) && /2024-01-07/.test(sm) && d.querySelectorAll('#csvSummary .csv-prev-row').length === 3 && /นำเข้า 3 รายการ/.test(T(d.getElementById('csvOkBtn'))), 'date range, preview rows and the button text');
    ok(d.getElementById('csvCol-date').value === '0' && d.getElementById('csvCol-desc').value === '1' && d.getElementById('csvCol-debit').value === '2' && d.getElementById('csvCol-credit').value === '3' && d.getElementById('csvCol-amount').value === '', 'the detected columns are selected');
    d.getElementById('csvWallet').value = 'sv'; fire(w, d.getElementById('csvWallet'), 'change'); await sleep(50);
    ok(/ซ้ำกับที่มีอยู่ 0/.test(sumOf(d)) && /จะนำเข้า 4 รายการ/.test(sumOf(d)), 'another wallet: the duplicate check uses that wallet: ' + sumOf(d));
    d.getElementById('csvWallet').value = 'main'; fire(w, d.getElementById('csvWallet'), 'change'); await sleep(50);
    d.getElementById('csvOkBtn').click(); await sleep(150);
    let s = st(w);
    const added = s.transactions.filter(t => /^tx_csv_/.test(t.id));
    ok(!mOpen(d) && s.transactions.length === before + 3 && added.length === 3 && added.every(t => t.accountId === 'main' && t.currency === 'THB' && t.tagId && t.tagName && /^\d{4}-\d\d-\d\d$/.test(t.date)) && added.filter(t => t.type === 'income').length === 1, 'imported 3 entries into the chosen wallet with ids tx_csv_...: ' + added.length);
    ok(/นำเข้าแล้ว 3 รายการ/.test(T(d.getElementById('toastMessage'))) && T(d.getElementById('toastActionBtn')) === 'ย้อนกลับ', 'toast with an undo button: ' + T(d.getElementById('toastMessage')));
    ok(xpNow(w) === xp0, 'no EXP for imported entries: ' + xp0 + ' -> ' + xpNow(w));
    d.getElementById('toastActionBtn').click(); await sleep(150);
    s = st(w);
    ok(s.transactions.length === before && !s.transactions.some(t => /^tx_csv_/.test(t.id)) && s.transactions.some(t => t.id === 'e1') && s.transactions.some(t => t.id === 'e2'), 'undo removes exactly the imported entries');
    ok(xpNow(w) === xp0, 'still no EXP after undo');
    ok(b.errors.length === 0, 'no errors (csv import): ' + JSON.stringify(b.errors));

    // --- windows-874 bytes, picked on the screen; a category column; a currency column ---
    b = await open(base({ currencies: ['THB', 'USD'] })); ({ w, d } = b);
    await pickCsv(b, tis('วันที่,รายการ,จำนวนเงิน,หมวดหมู่,สกุลเงิน\n01/02/2567,กาแฟ,50,อื่นๆ,THB\n02/02/2567,Coffee,4.5,,USD\n03/02/2567,ทดลอง,9,,XXX\n'));
    sm = sumOf(d);
    ok(mOpen(d) && /จะนำเข้า 3 รายการ/.test(sm) && /กาแฟ/.test(sm), 'windows-874 file: Thai text read correctly: ' + sm);
    d.getElementById('csvOkBtn').click(); await sleep(150);
    s = st(w); const a874 = s.transactions.filter(t => /^tx_csv_/.test(t.id));
    const byNote = n => a874.find(t => t.note === n);
    ok(byNote('กาแฟ') && byNote('กาแฟ').tagId === 'other' && byNote('Coffee') && byNote('Coffee').currency === 'USD' && byNote('Coffee').amount === 4.5 && byNote('ทดลอง') && byNote('ทดลอง').currency === 'THB', 'category by name, enabled currency from the file, unknown currency = the wallet\'s: ' + JSON.stringify(a874.map(t => [t.note, t.tagId, t.currency])));

    // --- change the mapping in the preview ---
    b = await open(base({})); ({ w, d } = b);
    await pickCsv(b, 'Date,Memo,Amount,Other\n2024-03-01,a,10,111\n2024-03-02,b,20,222\n');
    ok(/จะนำเข้า 2 รายการ/.test(sumOf(d)) && d.getElementById('csvCol-amount').value === '2', 'mapping: amount detected as column 3');
    d.getElementById('csvCol-amount').value = '3'; fire(w, d.getElementById('csvCol-amount'), 'change'); await sleep(50);
    ok(/111/.test(sumOf(d)) && /222/.test(sumOf(d)), 'mapping: the preview follows the changed column: ' + sumOf(d));
    d.getElementById('csvCol-date').value = ''; fire(w, d.getElementById('csvCol-date'), 'change'); await sleep(50);
    ok(/วันที่/.test(sumOf(d)) && d.getElementById('csvOkBtn').disabled, 'mapping: no date column = a hint and the import button is off: ' + sumOf(d));
    d.getElementById('csvCol-date').value = '0'; fire(w, d.getElementById('csvCol-date'), 'change'); await sleep(50);
    d.getElementById('csvOkBtn').click(); await sleep(150);
    ok(st(w).transactions.filter(t => /^tx_csv_/.test(t.id)).map(t => t.amount).sort().join() === '111,222', 'mapping: the changed column is what was saved');
    ok(b.errors.length === 0, 'no errors (csv mapping): ' + JSON.stringify(b.errors));

    // --- cancel, too big, unreadable ---
    b = await open(base({})); ({ w, d } = b);
    await pickCsv(b, 'date,amount\n2024-03-01,10\n');
    d.getElementById('csvCancelBtn').click(); await sleep(60);
    ok(!mOpen(d) && st(w).transactions.length === 0, 'cancel imports nothing');
    const fiBig = d.getElementById('csvFileInput');
    Object.defineProperty(fiBig, 'files', { value: [{ size: 6 * 1024 * 1024, name: 'x.csv' }], configurable: true });
    fire(w, fiBig, 'change'); await sleep(150);
    ok(!mOpen(d) && /5 MB/.test(T(d.getElementById('toastMessage'))), 'a file over 5 MB is refused with a message: ' + T(d.getElementById('toastMessage')));
    await pickCsv(b, '');
    ok(!mOpen(d), 'an empty file opens nothing');
    let picked = 0; fiBig.click = () => { picked++; };
    d.querySelector('[data-action="openCsvImport"]').click(); await sleep(30);
    ok(picked === 1, 'the Settings button opens the file picker');

    // --- the default wallet is preselected; a very long file says it was cut ---
    b = await open(base({ defaultAccountId: 'sv' })); ({ w, d } = b);
    await pickCsv(b, 'date,amount,note\n' + Array.from({ length: 20050 }, (_, i) => '2024-01-05,' + (i + 1) + ',n' + i).join('\n'));
    ok(mOpen(d) && d.getElementById('csvWallet').value === 'sv', 'the default wallet is preselected: ' + d.getElementById('csvWallet').value);
    ok(/อ่านเฉพาะ 20,000 แถวแรก/.test(sumOf(d)) && /จะนำเข้า 19999 รายการ/.test(sumOf(d)), 'more than 20,000 rows: the preview says the file was cut: ' + sumOf(d).slice(0, 120));
    d.getElementById('csvCancelBtn').click(); await sleep(60);
    ok(b.errors.length === 0, 'no errors (csv default wallet / long file): ' + JSON.stringify(b.errors));

    // --- English ---
    b = await open(base({ lang: 'en' })); ({ w, d } = b);
    ok(/Import entries from a CSV file/.test(T(d.getElementById('backupCard'))), 'English: the button');
    await pickCsv(b, 'Date,Description,Amount\n2024-03-01,Lunch,-50\n2024-03-01,Pay,900\nbad,row,x\n');
    const mt = T(d.getElementById('csvImportModal'));
    ok(mOpen(d) && !/[ก-ฺเ-๛]/.test(mt) && /Will import 2 entries \(expenses 1 • income 1\) • skipping 1 unreadable rows/.test(mt) && /Import 2 entries/.test(mt) && /Cancel/.test(mt), 'English: the whole window is English: ' + (mt.match(/[ก-ฺเ-๛]+/g) || []).join('|') + ' :: ' + mt.slice(0, 200));
    d.getElementById('csvOkBtn').click(); await sleep(150);
    ok(/Imported 2 entries/.test(T(d.getElementById('toastMessage'))) && T(d.getElementById('toastActionBtn')) === 'Undo', 'English toast and Undo: ' + T(d.getElementById('toastMessage')));
    ok(b.errors.length === 0, 'no errors (csv English): ' + JSON.stringify(b.errors));

    // --- the manual mentions it in both languages ---
    const htmlCsv = fs.readFileSync(FILE, 'utf8');
    ok(htmlCsv.includes('<b>นำเข้ารายการจากไฟล์ CSV</b>') && htmlCsv.includes('<b>Import entries from a CSV file</b>') && /\['csvImportModal'/.test(htmlCsv), 'manual item in Thai and English, and the window is in BACK_LAYERS');
  }

  console.log(`v200f: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
}

// ==================== part: v200g (review round: build id, debt links, split delete, merge, CSV transfers, busy dialogs) ====================
async function part_v200g() {
// JamNian dev tool (not needed on the phone). Fixes from the 2.0 review:
// - the build id (backup files carry appVersion + build; the update check compares builds, not only APP_VERSION)
// - a debt follows its entries: delete in History (+ Undo), locked edit form, removing a wrong repayment from the debt card
// - deleting one person's debt of a split bill lowers the shared entry
// - merging a backup joins the repayments of the same debt
// - CSV: transfers come back on re-import (also between currencies), skipped transfers are counted apart, duplicates match one for one
// - every window is in the level-up "busy" list; docs / vendor notes name the new paths
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'sv', name: 'Save', currency: 'THB', kind: 'savings' }], botHolidaysLastAttempt: 9e15,
  vaultInitialized: true, planTabHintShown: true, firstBackupTipShown: true, moneyStyleAsked: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false },
  budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(state, iso) {
  const b = boot(FILE, { beforeParse: freeze(iso || '2026-12-15'),
    storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, state.lang === 'en' ? { jamnian_lang_v1: 'en' } : {}) });
  await sleep(550);
  const pp = b.d.getElementById('paycheckPromptModal'); if (pp) pp.style.display = 'none';
  return b;
}
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true }));
const tx = (id, o) => Object.assign({ id, date: '2026-12-10', note: 'ข้าว', amount: 100, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const shown = el => !!el && el.style.display !== 'none';
const near = (a, b) => Math.abs(a - b) < 0.005;
const balOf = (s2, id) => Math.round((((s2.accounts.find(a => a.id === id) || {}).opening || 0) + s2.transactions.filter(t => t.accountId === id && t.date <= '2026-12-15').reduce((a, t) => a + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0), 0)) * 100) / 100;
const dtx = (id, type, amount, o) => tx(id, Object.assign({ tagId: 'debt', tagName: '🤝 ยืม/คืนเงิน', tagColor: '#404040', type, amount }, o));
const dbt = o => Object.assign({ id: 'd1', person: 'เอก', dir: 'lent', amount: 500, date: '2026-12-01', note: '', accountId: 'main', currency: 'THB',
  payments: [{ id: 'p1', date: '2026-12-11', amount: 250, txId: 't2' }, { id: 'p2', date: '2026-12-12', amount: 250, txId: 't3' }], txId: 't1', settledDate: '2026-12-12' }, o);
const linkedState = () => base({ transactions: [dtx('t1', 'expense', 500, { date: '2026-12-01' }), dtx('t2', 'income', 250, { date: '2026-12-11' }), dtx('t3', 'income', 250, { date: '2026-12-12' }), tx('n1', {})], debts: [dbt()] });
const confirmOk = async b2 => { b2.d.getElementById('actionConfirmOkBtn').click(); await sleep(90); };

await (async () => {
  // ---------- 1. build id ----------
  let b = await open(base({ transactions: [tx('n1', {})] }));
  let { w, d } = b;
  let j = JSON.parse(await w.buildBackupJson(false));
  ok(j.appVersion === '2.0' && j.build === '' && Array.isArray(j.transactions), 'plain backup carries appVersion and an (unknown) build: ' + j.appVersion + '/' + JSON.stringify(j.build));
  w.setAppBuildId('abc123def456');
  j = JSON.parse(await w.buildBackupJson(false));
  ok(j.build === 'abc123def456' && j.appVersion === '2.0', 'the build id goes into the file: ' + j.build);
  ok(typeof w.askWorkerInfo === 'function' && typeof w.learnOwnBuild === 'function' && typeof w.liveAppInfo === 'function', 'update check helpers exist (worker build id, live sw.js build id)');
  const html = fs.readFileSync(FILE, 'utf8');
  const liveInfo = await w.liveAppInfo();
  ok(liveInfo && typeof liveInfo.version === 'string' && typeof liveInfo.build === 'string', 'liveAppInfo answers { version, build } (empty with no site): ' + JSON.stringify(liveInfo));
  ok(/otherBuild = hasController && !!liveInfo\.build && appBuildId !== liveInfo\.build/.test(html), 'the stuck-copy check also compares the build id');
  const swText = fs.readFileSync(path.join(ROOT, 'pwa', 'sw.js'), 'utf8');
  ok(/postMessage\(\{ version: APP_VERSION, minSafe: MIN_SAFE, build: VERSION \}\)/.test(swText) && /const VERSION = '[0-9a-f]{12}'/.test(swText) && /OCR_CACHE = 'jamnian-ocr-[0-9a-f]{8}'/.test(swText), 'built sw.js answers with its build id and names the OCR cache from a hash');
  ok(/const APP_VERSION = '2\.0'/.test(swText) && /var APP_VERSION = '2\.0'/.test(html), 'APP_VERSION stays 2.0');
  ok(b.errors.length === 0, 'no errors (build id): ' + JSON.stringify(b.errors));

  // ---------- 3. a debt follows its entries ----------
  b = await open(linkedState()); ({ w, d } = b);
  w.switchScreen('screen-plan'); await sleep(60);
  ok(/เอก/.test(T(d.getElementById('debtsDoneList'))) && !/เอก/.test(T(d.getElementById('debtsList'))), 'start: the debt is settled');
  // edit form locked for linked entries, free for others
  w.openEditModal('t3'); await sleep(40);
  ok(['editTxAmount', 'editTxType', 'editTxAccount', 'editTxCurrency', 'editTxTag'].every(id => d.getElementById(id).disabled) && shown(d.getElementById('editTxDebtNote')) && /การ์ดหนี้ยืม/.test(T(d.getElementById('editTxDebtNote'))), 'a linked entry: amount, type, wallet, currency, category locked, with a note');
  ok(!d.getElementById('editTxNote').disabled && !d.getElementById('editTxDate').disabled, 'note and date stay editable');
  w.closeEditModal(); await sleep(20);
  w.openEditModal('n1'); await sleep(40);
  ok(!['editTxAmount', 'editTxType', 'editTxAccount', 'editTxCurrency', 'editTxTag'].some(id => d.getElementById(id).disabled) && !shown(d.getElementById('editTxDebtNote')), 'an ordinary entry: nothing locked (the lock is lifted again)');
  w.closeEditModal(); await sleep(20);
  // delete a repayment entry: the repayment goes, the debt opens, Undo brings both back
  w.openEditModal('t3'); await sleep(30);
  w.deleteActiveTransaction(); await confirmOk(b); await sleep(40);
  let s = st(w);
  let dd = s.debts[0];
  ok(!s.transactions.some(t => t.id === 't3') && dd.payments.length === 1 && dd.payments[0].id === 'p1' && dd.settledDate === '' && balOf(s, 'main') === -350, 'deleting a repayment entry removes the repayment and reopens the debt: ' + JSON.stringify(dd));
  ok(/เอก/.test(T(d.getElementById('debtsList'))) && /ค้างรับ ฿250\.00/.test(T(d.getElementById('debtsTotals'))), 'the debt is in the open list with 250 left: ' + T(d.getElementById('debtsTotals')));
  d.getElementById('toastActionBtn').click(); await sleep(90);
  s = st(w); dd = s.debts[0];
  ok(s.transactions.some(t => t.id === 't3') && dd.payments.length === 2 && dd.settledDate === '2026-12-12' && balOf(s, 'main') === -100, 'Undo puts the entry and the repayment back, settled again: ' + JSON.stringify(dd));
  // delete the starting entry: the debt stays without an entry; Undo restores the link
  w.openEditModal('t1'); await sleep(30);
  w.deleteActiveTransaction(); await confirmOk(b); await sleep(40);
  s = st(w); dd = s.debts[0];
  ok(!s.transactions.some(t => t.id === 't1') && dd.txId === '' && dd.payments.length === 2, 'deleting the starting entry: the debt stays, the link is gone: ' + JSON.stringify(dd));
  d.getElementById('toastActionBtn').click(); await sleep(90);
  s = st(w);
  ok(s.transactions.some(t => t.id === 't1') && s.debts[0].txId === 't1', 'Undo restores the starting entry and its link');
  ok(b.errors.length === 0, 'no errors (debt entry delete): ' + JSON.stringify(b.errors));

  // remove a wrong repayment from the debt card
  b = await open(linkedState()); ({ w, d } = b);
  w.switchScreen('screen-plan'); await sleep(60);
  const editBtn = d.querySelector('#debtsDoneList [data-debt-edit="d1"]');
  ok(!!editBtn, 'a settled debt with repayments has an edit button');
  editBtn.click(); await sleep(60);
  const payDel = () => [...d.querySelectorAll('#debtPaymentsBox [data-debt-paydel]')];
  ok(shown(d.getElementById('debtPaymentsBox')) && payDel().length === 2 && /250/.test(T(d.getElementById('debtPaymentsBox'))), 'the edit view lists the repayments, each with a delete button');
  payDel()[1].click(); await sleep(40);
  ok(shown(d.getElementById('actionConfirmModal')) && st(w).debts[0].payments.length === 2, 'removing asks first');
  await confirmOk(b); await sleep(40);
  s = st(w); dd = s.debts[0];
  ok(dd.payments.length === 1 && dd.payments[0].id === 'p1' && dd.settledDate === '' && !s.transactions.some(t => t.id === 't3') && balOf(s, 'main') === -350, 'the repayment and its entry are gone, the debt is open: ' + JSON.stringify(dd));
  ok(/เอก/.test(T(d.getElementById('debtsList'))) && payDel().length === 1, 'the open list shows it again, the edit view lists one repayment');
  d.getElementById('toastActionBtn').click(); await sleep(90);
  s = st(w); dd = s.debts[0];
  ok(dd.payments.length === 2 && s.transactions.some(t => t.id === 't3') && dd.settledDate === '2026-12-12' && balOf(s, 'main') === -100, 'Undo brings the repayment and its entry back');
  ok(b.errors.length === 0, 'no errors (remove repayment): ' + JSON.stringify(b.errors));

  // ---------- 4. deleting one person's debt of a split bill ----------
  const splitState = o => base({ transactions: [tx('m', { amount: 333.34 }), dtx('sh', 'expense', 666.66, { date: '2026-12-11' }), dtx('tpa', 'income', 100, { date: '2026-12-12' })],
    debts: [dbt({ id: 'da', person: 'เอก', amount: 333.33, date: '2026-12-11', txId: 'sh', settledDate: '', payments: [{ id: 'pa', date: '2026-12-12', amount: 100, txId: 'tpa' }] }),
      dbt({ id: 'db', person: 'บี', amount: 333.33, date: '2026-12-11', txId: 'sh', settledDate: '', payments: [] })] }, o);
  b = await open(splitState()); ({ w, d } = b);
  w.switchScreen('screen-plan'); await sleep(60);
  ok(near(balOf(st(w), 'main'), -900), 'split start: the wallet is at -900: ' + balOf(st(w), 'main'));
  d.querySelector('[data-debt-delete="da"]').click(); await sleep(60);
  d.getElementById('debtDelOnlyBtn').click(); await sleep(90);
  s = st(w);
  const sh1 = s.transactions.find(t => t.id === 'sh'), extra = s.transactions.find(t => /^tx_split_/.test(t.id) && t.id !== 'm');
  ok(s.debts.length === 1 && s.debts[0].person === 'บี' && near(sh1.amount, 433.33) && extra && near(extra.amount, 233.33) && extra.type === 'expense' && extra.tagId === 'other' && s.transactions.some(t => t.id === 'tpa') && near(balOf(s, 'main'), -900),
    'only the debt: the shared entry is lowered by the open part (233.33), that part becomes an expense, the wallet does not change: ' + JSON.stringify(s.transactions.map(t => [t.id, t.amount])));
  b = await open(splitState()); ({ w, d } = b);
  w.switchScreen('screen-plan'); await sleep(60);
  d.querySelector('[data-debt-delete="da"]').click(); await sleep(60);
  d.getElementById('debtDelWithBtn').click(); await sleep(90);
  s = st(w);
  ok(s.debts.length === 1 && near(s.transactions.find(t => t.id === 'sh').amount, 333.33) && !s.transactions.some(t => t.id === 'tpa') && near(balOf(s, 'main'), -666.67), 'with entries: as if the person never existed (shared entry 333.33, repayment entry gone, wallet -666.67): ' + JSON.stringify(s.transactions.map(t => [t.id, t.amount])));
  d.querySelector('[data-debt-delete="db"]').click(); await sleep(60);
  d.getElementById('debtDelWithBtn').click(); await sleep(90);
  s = st(w);
  ok(s.debts.length === 0 && !s.transactions.some(t => t.id === 'sh') && near(balOf(s, 'main'), -333.34), 'the last person: the entry is removed, only my share is left: ' + JSON.stringify(s.transactions.map(t => [t.id, t.amount])));
  b = await open(base({ transactions: [dtx('sh', 'expense', 300, { date: '2026-12-11' })], debts: [dbt({ id: 'da', person: 'เอก', amount: 300, txId: 'sh', settledDate: '', payments: [] }), dbt({ id: 'db', person: 'บี', amount: 300, txId: 'sh', settledDate: '', payments: [] })] })); ({ w, d } = b);
  w.switchScreen('screen-plan'); await sleep(60);
  d.querySelector('[data-debt-delete="da"]').click(); await sleep(60);
  d.getElementById('debtDelWithBtn').click(); await sleep(90);
  ok(!st(w).transactions.some(t => t.id === 'sh'), 'a shared entry that reaches 0 is removed');
  ok(b.errors.length === 0, 'no errors (split delete): ' + JSON.stringify(b.errors));

  // ---------- 5. merge: the repayments of the same debt are joined ----------
  const mine = base({ transactions: [dtx('t1', 'expense', 500, { date: '2026-12-01' }), dtx('t2', 'income', 200, { date: '2026-12-11' })],
    debts: [dbt({ payments: [{ id: 'p1', date: '2026-12-11', amount: 200, txId: 't2' }], settledDate: '' })] });
  const theirs = base({ transactions: [dtx('t1', 'expense', 500, { date: '2026-12-01' }), dtx('t2', 'income', 200, { date: '2026-12-11' }), dtx('t3', 'income', 300, { date: '2026-12-14' })],
    debts: [dbt({ payments: [{ id: 'p1', date: '2026-12-11', amount: 200, txId: 't2' }, { id: 'p2', date: '2026-12-14', amount: 300, txId: 't3' }], settledDate: '2026-12-14' })] });
  b = await open(mine); ({ w, d } = b);
  w.applyRestore(JSON.parse(JSON.stringify(theirs)), 'merge', 'test'); await sleep(200);
  s = st(w); dd = s.debts[0];
  ok(s.debts.length === 1 && dd.payments.length === 2 && dd.payments.map(p => p.id).sort().join() === 'p1,p2' && dd.settledDate === '2026-12-14' && s.transactions.length === 3 && balOf(s, 'main') === 0, 'merge: same debt id, the repayments are joined by id and the debt is settled: ' + JSON.stringify(dd));
  const mergedTwice = w.sanitizeDebts(w.mergeDebtLists(s.debts, JSON.parse(JSON.stringify(theirs.debts))));
  ok(mergedTwice.length === 1 && mergedTwice[0].payments.length === 2, 'merging the same file again changes nothing');
  const openMine = w.mergeDebtLists([dbt({ payments: [], settledDate: '', txId: '' })], [dbt({ payments: [{ id: 'p9', date: '2026-12-13', amount: 100, txId: 'tx9' }], settledDate: '', txId: 't1' })]);
  const cleaned = w.sanitizeDebts(openMine);
  ok(cleaned[0].payments.length === 1 && cleaned[0].settledDate === '' && cleaned[0].txId === 't1', 'merge: a partly paid debt stays open, the missing entry link is taken from the file');
  ok(b.errors.length === 0, 'no errors (merge): ' + JSON.stringify(b.errors));

  // ---------- 7. CSV: transfers and duplicates ----------
  const blobText = (w2, blob) => new Promise(r => { const fr = new w2.FileReader(); fr.onload = () => r(fr.result); fr.readAsText(blob); });
  b = await open(base({})); ({ w, d } = b);
  const J = w.JamCsv;
  let captured = null;
  w.URL.createObjectURL = blob => { captured = blob; return 'blob:x'; };
  const WALL2 = [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'sv', name: 'Save', currency: 'THB' }, { id: 'us', name: 'Dollar', currency: 'USD' }];
  const TAGS = [{ id: 'food', name: '🍜 อาหาร', type: 'expense', color: '#C59B47' }, { id: 'other', name: 'อื่นๆ', type: 'expense', color: '#404040' }];
  const cx = o => Object.assign({ tags: TAGS, wallets: WALL2, wallet: WALL2[0], existing: [], now: 5, currencyOk: c => c === 'USD' || c === 'THB', guess: () => TAGS[1] }, o || {});
  const fxT = tx('f1', { date: '2026-12-13', note: 'แลกเงิน', amount: 100, type: 'transfer', tagId: 'transfer', tagName: '🔄 โอนเงิน', accountId: 'us', accountName: 'Dollar', currency: 'USD', toAccountId: 'main', toAccountName: 'Cash', toAmount: 3520, toCurrency: 'THB' });
  const savT = tx('f2', { date: '2026-12-14', note: 'ออม', amount: 500, type: 'transfer', tagId: 'savings', tagName: '🐷 หักเก็บเข้า Save', accountId: 'main', accountName: 'Cash', toAccountId: 'sv', toAccountName: 'Save' });
  w.exportCsvFile('2026-12-15', [fxT, savT, tx('e', { note: 'กาแฟ', amount: 60 })]); await sleep(50);
  const csv = captured ? await blobText(w, captured) : '';
  const headLine = csv.split('\n')[0];
  ok(headLine.startsWith('วันที่ (Date),บัญชีต้นทาง (Account),ไปยังบัญชีปลายทาง (To Account),รายการ (Description),หมวดหมู่ (Tag),ประเภท (Type),สกุลเงิน (Currency),จำนวนเงิน (Amount),เวลา (Time),') && /ยอดที่ได้รับ \(Received Amount\),สกุลที่ได้รับ \(Received Currency\)$/.test(headLine), 'export: the old nine columns keep their places, two new ones at the end: ' + headLine);
  ok(/"แลกเงิน",.*,100,"",3520,THB/.test(csv), 'export: the received amount and currency of the cross-currency transfer: ' + csv.split('\n')[1]);
  const pr2 = J.parse(csv), det2 = J.detect(pr2.rows);
  ok(det2.cols.amount === 7 && det2.cols.currency === 6 && det2.cols.wallet === 1 && det2.cols.toWallet === 2 && det2.cols.toAmount === 9 && det2.cols.toCurrency === 10, 'the new columns are found by name and never taken for the amount / currency: ' + JSON.stringify(det2.cols));
  const back = J.toEntries(pr2.rows, det2, cx());
  const fb = back.entries.find(t => t.note === 'แลกเงิน') || {}, sb = back.entries.find(t => t.note === 'ออม') || {};
  ok(back.entries.length === 3 && back.bad === 0 && back.skipT === 0 && back.transfer === 2, 'round trip of the whole export: 3 entries, 2 transfers, nothing lost: ' + JSON.stringify([back.entries.length, back.bad, back.skipT]));
  ok(fb.type === 'transfer' && fb.accountId === 'us' && fb.toAccountId === 'main' && fb.amount === 100 && fb.currency === 'USD' && fb.toAmount === 3520 && fb.toCurrency === 'THB' && fb.tagId === 'transfer', 'cross-currency transfer restored with the received amount: ' + JSON.stringify(fb));
  ok(sb.type === 'transfer' && sb.tagId === 'savings' && sb.toAccountId === 'sv' && sb.toAmount === undefined, 'savings transfer restored as a savings transfer: ' + JSON.stringify(sb));
  // a wallet that is not on the phone: counted as a skipped transfer, not as an unreadable row
  const few = J.toEntries(pr2.rows, det2, cx({ wallets: [WALL2[0], WALL2[1]] }));
  ok(few.skipT === 1 && few.bad === 0 && few.transfer === 1 && few.entries.length === 2, 'no USD wallet here: the cross-currency transfer is skipped and counted apart: ' + JSON.stringify([few.entries.length, few.bad, few.skipT]));
  const noAmt = J.parse('วันที่,บัญชีต้นทาง,ไปยังบัญชีปลายทาง,รายการ,ประเภท,สกุลเงิน,จำนวนเงิน\n2026-12-13,Dollar,Cash,แลก,โอนเงิน,USD,100\n');
  const noAmtRes = J.toEntries(noAmt.rows, J.detect(noAmt.rows), cx());
  ok(noAmtRes.skipT === 1 && noAmtRes.bad === 0 && noAmtRes.entries.length === 0, 'a transfer between currencies without a received amount is skipped (a guessed balance would be wrong)');
  // re-importing onto the phone that already has them: transfers are duplicates too
  const again = J.toEntries(pr2.rows, det2, cx({ existing: back.entries.map(t => Object.assign({}, t, { id: 'z' + t.id })).concat([tx('x1', { note: 'กาแฟ', amount: 60 })]) }));
  ok(again.entries.length === 0 && again.dup === 3, 're-importing the same export: all 3 rows are duplicates: ' + again.dup);
  // duplicates one for one
  const two = J.parse('date,amount,description\n2026-12-10,60,กาแฟ\n2026-12-10,60,กาแฟ\n2026-12-10,60,กาแฟ\n');
  const d1 = J.toEntries(two.rows, J.detect(two.rows), cx({ existing: [tx('x1', { note: 'กาแฟ', amount: 60 })] }));
  ok(d1.entries.length === 2 && d1.dup === 1, 'one existing entry cancels only one of three identical rows: ' + d1.entries.length + '/' + d1.dup);
  const d0 = J.toEntries(two.rows, J.detect(two.rows), cx({ existing: [] }));
  ok(d0.entries.length === 3 && d0.dup === 0, 'no existing entry: all three identical rows are kept');
  const d2x = J.toEntries(two.rows, J.detect(two.rows), cx({ existing: [tx('x1', { note: 'กาแฟ', amount: 60 }), tx('x2', { note: 'กาแฟ', amount: 60 })] }));
  ok(d2x.entries.length === 1 && d2x.dup === 2, 'two existing entries cancel two rows');
  // the screen says "skipped transfers" apart
  b = await open(base({ transactions: [] })); ({ w, d } = b);
  const fi = d.getElementById('csvFileInput');
  Object.defineProperty(fi, 'files', { value: [new w.Blob(['วันที่,บัญชีต้นทาง,ไปยังบัญชีปลายทาง,รายการ,ประเภท,สกุลเงิน,จำนวนเงิน\n2026-12-13,Cash,Nowhere,โอน,โอนเงิน,THB,100\n2026-12-13,Cash,,ข้าว,รายจ่าย,THB,50\n'], { type: 'text/csv' })], configurable: true });
  fire(w, fi, 'change'); await sleep(450);
  const sm = T(d.getElementById('csvSummary'));
  ok(/จะนำเข้า 1 รายการ/.test(sm) && /ข้าม 0 แถวที่อ่านไม่ได้/.test(sm) && /ข้ามรายการโอน 1 รายการ/.test(sm), 'the preview counts the skipped transfer apart from unreadable rows: ' + sm);
  d.getElementById('csvCancelBtn').click(); await sleep(40);
  ok(b.errors.length === 0, 'no errors (csv transfers): ' + JSON.stringify(b.errors));

  // ---------- 8. every window is in the level-up busy list ----------
  b = await open(base({})); ({ w, d } = b);
  const xpSrc = fs.readFileSync(path.join(ROOT, 'frontend', 'js', 'features', '22b_xp_ui.js'), 'utf8');
  const busyList = ((xpSrc.match(/function xpBusyDialog\(\) \{[\s\S]*?\.some\(/) || [''])[0].match(/'[A-Za-z]+'/g) || []).map(x => x.slice(1, -1));
  const htmlDir = path.join(ROOT, 'frontend', 'html');
  const modalIds = new Set();
  fs.readdirSync(htmlDir).forEach(f => { (fs.readFileSync(path.join(htmlDir, f), 'utf8').match(/\bid="([A-Za-z]+Modal)"/g) || []).forEach(m => modalIds.add(m.slice(4, -1))); });
  const missing = [...modalIds].filter(id => !busyList.includes(id));
  ok(modalIds.size >= 15 && busyList.includes('debtModal') && busyList.includes('csvImportModal') && busyList.includes('fxTransferModal'), 'debtModal, the CSV preview and the FX transfer window are in the list (' + modalIds.size + ' windows)');
  ok(missing.length === 0, 'every ...Modal window of the page is in the busy list; missing: ' + missing.join());
  d.getElementById('debtModal').style.display = 'flex';
  ok(w.xpBusyDialog() === true, 'an open debt window makes the level-up pop-up wait');
  d.getElementById('debtModal').style.display = 'none';
  ok(!w.xpBusyDialog(), 'and not when it is closed');
  ok(b.errors.length === 0, 'no errors (busy list): ' + JSON.stringify(b.errors));

  // ---------- 2 + 9. notes ----------
  const dev = fs.readFileSync(path.join(ROOT, 'docs', 'DEVELOPING.md'), 'utf8');
  ok(/## Never roll back the data format/.test(dev) && /git revert/.test(dev) && /01_storage\.js/.test(dev), 'DEVELOPING.md explains why the data format is never rolled back');
  // the PC keeps the third-party files in frontend/vendor; the GitHub copy only has vendor/
  const vend = fs.readFileSync(path.join(fs.existsSync(path.join(ROOT, 'frontend', 'vendor')) ? path.join(ROOT, 'frontend') : ROOT, 'vendor', 'VENDOR.md'), 'utf8');
  const vf = fs.readFileSync(path.join(ROOT, 'tools', 'build', 'vendor_fetch.js'), 'utf8');
  ok(!/tools\/v159\.js|`src\\|src\/js\/|tools\/build_css|node tools\/vendor_fetch/.test(vend + vf) && /tools\/tests\/build\.test\.js/.test(vend), 'VENDOR.md and vendor_fetch.js name the new paths');

  console.log(`v200g: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
}

// ==================== part: round33 (was round33.js) ====================
async function part_round33() {
// JamNian dev tool (not needed on the phone). The "Salary & monthly bills" card on home folds like "More options". Usage: node round33.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [{ id: 's1', date: '2026-12-01', note: 'เงินเดือน', amount: 45000, type: 'income', tagId: 'salary', tagName: 'เงินเดือน', tagColor: '#10B981', accountId: 'main', accountName: 'Cash', currency: 'THB' }], favorites: [] }, o);
async function open(state) {
  const b = boot(FILE, { thaiDates: true, beforeParse: freeze('2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(500);
  return b;
}

await (async () => {
  let b = await open(base({}));
  let { w, d } = b;
  const card = d.getElementById('monthlyCashflowCard'), body = d.getElementById('cashflowCardBody'), btn = d.getElementById('cashflowCollapseBtn');
  ok(btn && card.contains(btn) && /เงินเดือนรอบนี้/.test(btn.textContent), 'the card title is a fold button (renamed "เงินเดือนรอบนี้" in 1.45)');
  ok(body.style.display !== 'none' && btn.getAttribute('aria-expanded') === 'true' && /45,000/.test(body.textContent), 'open by default, numbers shown');
  btn.click(); await sleep(40);
  ok(body.style.display === 'none' && btn.getAttribute('aria-expanded') === 'false' && card.classList.contains('is-collapsed'), 'tap: folded');
  ok(st(w).cashflowCollapsed === true, 'folded state saved');
  ok(d.getElementById('cashflowPaycheckBtn') && card.contains(d.getElementById('cashflowPaycheckBtn')), 'salary button still on the folded card');
  d.getElementById('cashflowPaycheckBtn').click(); await sleep(40);
  ok(card.classList.contains('is-collapsed'), 'salary button does not unfold the card');
  w.closePaycheckPromptModal && w.closePaycheckPromptModal();
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  b = await open(st(w));
  ({ w, d } = b);
  ok(d.getElementById('cashflowCardBody').style.display === 'none', 'still folded after reopening');
  d.getElementById('cashflowCollapseBtn').click(); await sleep(40);
  ok(d.getElementById('cashflowCardBody').style.display !== 'none' && st(w).cashflowCollapsed === false, 'tap again: open, saved');

  b = await open(base({ cashflowHidden: true }));
  ok(b.d.getElementById('cashflowCardBody').style.display !== 'none', 'old "card hidden" setting does not fold it');

  b = await open(base({ lang: 'en' }));
  ok(/This pay cycle/.test(b.d.getElementById('cashflowCollapseBtn').textContent), 'English title on the button');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log(`round33: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

require('./suite').runSuite('money', [
  { name: 'v168', run: part_v168, weight: 9 },
  { name: 'v146', run: part_v146, weight: 6 },
  { name: 'v161', run: part_v161, weight: 9 },
  { name: 'v200f', run: part_v200f, weight: 73 },
  { name: 'v200g', run: part_v200g, weight: 20 },
  { name: 'round33', run: part_round33, weight: 5 }
]);
