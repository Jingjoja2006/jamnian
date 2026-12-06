// JamNian dev tool (not needed on the phone). Currencies, salary button, payday notice, salary-card privacy, credit. Usage: node currency.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = o => Object.assign({ id: 'x' + Math.random().toString(36).slice(2, 8), date: '2026-06-12', note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const base = o => Object.assign({ schemaVersion: 7, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, budget: { amount: 5000, startDay: 10, mode: 'cycleDay', weekendRollback: true } }, o);
async function open(day, state) {
  const b = boot(FILE, { beforeParse: freeze(day), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(450);
  b.d.getElementById('paycheckPromptModal').style.display = 'none';
  return b;
}
const chat = (b, text) => { const i = b.d.getElementById('chatInput'); i.value = text; fire(b.w, i, 'input'); fire(b.w, b.d.getElementById('chatEntryForm'), 'submit'); };
const opts = (d, id) => [...d.getElementById(id).options].map(o => o.value);

(async () => {
  // ---------- 1. only THB + USD by default; a currency menu in Settings ----------
  let b = await open('2026-06-12', base({ transactions: [tx({})] }));
  let d = b.d;
  ok(opts(d, 'transactionCurrencySelect').join() === 'THB,USD', 'chat offers THB, USD: ' + opts(d, 'transactionCurrencySelect'));
  ok(opts(d, 'newAccountCurrency').join() === 'THB,USD', 'new wallet offers THB, USD');
  ok(!!d.querySelector('details[data-section="accounts"] #addCurrencyForm'), 'currency settings inside wallets & currencies');
  ok(/THB, USD/.test(d.getElementById('settingsSummary-accounts').textContent), 'currency summary: ' + d.getElementById('settingsSummary-accounts').textContent);
  ok(!d.querySelector('[data-remove-currency="THB"]') && !!d.querySelector('[data-remove-currency="USD"]'), 'THB cannot be removed, USD can');
  ok(d.getElementById('filterCurrencySelect').style.display !== 'none', 'history currency filter shown (2 currencies)');

  // a switched-off currency typed in the chat is stopped (not saved as baht)
  let n = st(b.w).transactions.length;
  chat(b, 'ราเมง 800 เยน'); await sleep(60);
  ok(st(b.w).transactions.length === n, 'JPY not switched on: entry not saved');
  ok(/JPY ยังไม่ได้เปิดใช้/.test(d.getElementById('toastMessage').textContent), 'toast explains: ' + d.getElementById('toastMessage').textContent);
  chat(b, 'ค่าเรียน php 500'); await sleep(60);
  ok(st(b.w).transactions[0].note.includes('php') && st(b.w).transactions[0].currency === 'THB', 'lower-case "php" in a note is just text');
  chat(b, 'กาแฟ 5 USD'); await sleep(60);
  ok(st(b.w).transactions[0].currency === 'USD' && st(b.w).transactions[0].amount === 5, 'USD works');

  // add JPY from the catalog
  const sel = d.getElementById('newCurrencySelect');
  sel.value = 'JPY'; fire(b.w, sel, 'change');
  fire(b.w, d.getElementById('addCurrencyForm'), 'submit'); await sleep(60);
  ok(st(b.w).currencies.join() === 'THB,USD,JPY', 'JPY added: ' + st(b.w).currencies);
  ok(opts(d, 'transactionCurrencySelect').includes('JPY') && opts(d, 'newAccountCurrency').includes('JPY'), 'JPY now in the selects');
  chat(b, 'ราเมง 800 เยน'); await sleep(60);
  let t = st(b.w).transactions[0];
  ok(t.currency === 'JPY' && t.amount === 800 && t.note === 'ราเมง', 'Thai word "เยน" -> JPY: ' + JSON.stringify([t.note, t.amount, t.currency]));
  chat(b, 'ซูชิ ¥1200'); await sleep(60);
  ok(st(b.w).transactions[0].currency === 'JPY', '¥ -> JPY');
  // custom code
  sel.value = 'OTHER'; fire(b.w, sel, 'change');
  d.getElementById('newCurrencyCustomCode').value = 'nzd';
  fire(b.w, d.getElementById('addCurrencyForm'), 'submit'); await sleep(60);
  ok(st(b.w).currencies.includes('NZD'), 'custom ISO code NZD added');
  sel.value = 'OTHER'; fire(b.w, sel, 'change');
  d.getElementById('newCurrencyCustomCode').value = 'ZZZ';
  fire(b.w, d.getElementById('addCurrencyForm'), 'submit'); await sleep(60);
  ok(!st(b.w).currencies.includes('ZZZ'), 'unknown code ZZZ rejected');
  // remove: blocked when used, allowed when unused
  d.querySelector('[data-remove-currency="JPY"]').click(); await sleep(40);
  ok(st(b.w).currencies.includes('JPY'), 'JPY in use cannot be removed');
  d.querySelector('[data-remove-currency="NZD"]').click(); await sleep(40);
  ok(!st(b.w).currencies.includes('NZD'), 'unused NZD removed');

  // ---------- 2. history and statistics per currency ----------
  b.w.switchScreen('screen-list'); await sleep(40);
  d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(40);
  ok(/JPY/.test(d.getElementById('historySummaryPills').textContent), 'history summary has a JPY row');
  const fc = d.getElementById('filterCurrencySelect'); fc.value = 'JPY'; fire(b.w, fc, 'change'); await sleep(40);
  const rows = [...d.querySelectorAll('#transactionTableBody tr')];
  ok(rows.length === 2 && rows.every(r => /¥|￥/.test(r.textContent)), 'currency filter shows JPY rows only: ' + rows.length);
  fc.value = 'all'; fire(b.w, fc, 'change'); await sleep(20);
  b.w.switchScreen('screen-reports'); await sleep(60);
  ok(opts(d, 'chartCurrencySelect').join() === 'THB,USD,JPY', 'stats currency choices = switched-on currencies: ' + opts(d, 'chartCurrencySelect'));
  const cc = d.getElementById('chartCurrencySelect'); cc.value = 'JPY'; fire(b.w, cc, 'change'); await sleep(60);
  const kpi = d.getElementById('multiCurrencyKPIContainer').textContent;
  ok(/สกุลเงิน JPY/.test(kpi) && !/สกุลเงิน THB/.test(kpi), 'stats KPI follows the chosen currency');
  ok(/JPY/.test(d.getElementById('trendChartTitle') ? d.getElementById('trendChartTitle').textContent : 'JPY'), 'chart title follows the chosen currency');

  // ---------- 3. holes: old data, imports, transfers ----------
  b = await open('2026-06-12', base({ transactions: [tx({ currency: 'EUR' }), tx({ currency: 'SGD' })] }));
  ok(['THB', 'USD', 'EUR', 'SGD'].every(c => st(b.w).currencies.includes(c)), 'currencies already in old data stay switched on: ' + st(b.w).currencies);
  ok(st(b.w).transactions.some(x => x.currency === 'SGD'), 'SGD entry kept as SGD (old code turned it into THB)');
  b = await open('2026-06-12', base({ accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'us', name: 'US', currency: 'USD' }], transactions: [tx({})] }));
  d = b.d;
  n = st(b.w).transactions.length;
  const ov = d.getElementById('overrideTagSelect'); ov.value = 'transfer'; fire(b.w, ov, 'change');
  d.getElementById('transactionToAccountSelect').value = 'us';
  chat(b, 'โอน 100'); await sleep(60);
  ok(st(b.w).transactions.length === n && /โอนข้ามสกุลเงิน/.test(d.getElementById('toastMessage').textContent), 'THB -> USD wallet transfer blocked');
  ov.value = 'auto'; fire(b.w, ov, 'change');
  chat(b, 'ออม 200'); await sleep(60);
  t = st(b.w).transactions[0];
  ok(t.type === 'expense' && t.tagId === 'savings' && t.currency === 'THB', 'saving does not move baht into the USD wallet: ' + t.type);
  const id0 = st(b.w).transactions.find(x => x.type === 'expense' && x.tagId === 'food').id;
  b.w.openEditModal(id0);
  const et = d.getElementById('editTxType'); et.value = 'transfer'; fire(b.w, et, 'change');
  d.getElementById('editTxToAccount').value = 'us';
  fire(b.w, d.getElementById('editTxForm'), 'submit'); await sleep(40);
  ok(d.getElementById('actionConfirmModal').style.display !== 'flex' && /โอนข้ามสกุลเงิน/.test(d.getElementById('toastMessage').textContent), 'edit into a cross-currency transfer blocked');
  b.w.closeEditModal();

  // ---------- 4/5. salary button only once per cycle, from payday (moved before holidays) ----------
  // startDay 10: 10 Jan 2027 is Sunday -> payday Fri 8 Jan 2027
  b = await open('2027-01-08', base({ budget: { amount: 5000, startDay: 10, mode: 'cycleDay', weekendRollback: true }, transactions: [] }));
  d = b.d;
  const btn = d.getElementById('cashflowPaycheckBtn');
  ok(!btn.disabled && /ลงเงินเดือนรอบนี้/.test(btn.textContent), 'payday (moved to Fri 8 Jan): salary button active');
  b.w.openPaycheckPromptModal(); await sleep(30);
  ok(/08-Jan-27/.test(d.getElementById('paycheckPromptCycleText').textContent), 'prompt cycle starts on the moved payday: ' + d.getElementById('paycheckPromptCycleText').textContent);
  d.getElementById('promptPaycheckAmount').value = '30000';
  d.getElementById('submitPaycheckPromptBtn').click(); await sleep(60);
  t = st(b.w).transactions.find(x => x.type === 'income');
  ok(t && t.date === '2027-01-08' && t.amount === 30000, 'salary dated on the moved payday');
  ok(btn.disabled && /ลงเงินเดือนแล้ว/.test(btn.textContent), 'after entering: button off');
  ok(/ลงเงินเดือนรอบถัดไปได้วันที่ 10-Feb-27/.test(d.getElementById('cashflowPaycheckHint').textContent) && /โบนัส \+5000/.test(d.getElementById('cashflowPaycheckHint').textContent), 'hint: next payday + other income in chat: ' + d.getElementById('cashflowPaycheckHint').textContent);
  b.w.openPaycheckPromptModal(); await sleep(30);
  ok(d.getElementById('paycheckPromptModal').style.display !== 'flex', 'prompt cannot be reopened in the same cycle');
  // next cycle opens again and pre-fills the last salary
  b = await open('2027-02-10', st(b.w));
  ok(!b.d.getElementById('cashflowPaycheckBtn').disabled, 'next payday: button active again');
  b.w.openPaycheckPromptModal(); await sleep(30);
  ok(b.d.getElementById('promptPaycheckAmount').value === '30000', 'pre-filled with last salary');

  // ---------- 6. payday notice every cycle, kept visible ----------
  const notifState = base({ budget: { amount: 100, startDay: 10, mode: 'cycleDay', weekendRollback: true }, transactions: [tx({ date: '2027-03-10', amount: 500 })], unsavedChangesCount: 80, everExported: false });
  b = await open('2027-03-10', notifState);
  b.w.openNotificationCenterModal(); await sleep(30);
  let nt = b.d.getElementById('notificationListContainer').textContent;
  ok(/ถึงรอบเงินเดือนออกใหม่แล้ว/.test(nt) && /วันนี้เงินเดือนออก/.test(nt), 'payday notice shown on payday even with other alerts');
  b = await open('2027-04-09', Object.assign({}, notifState, { transactions: [] }));
  b.w.openNotificationCenterModal(); await sleep(30);
  ok(/ถึงรอบเงินเดือนออกใหม่แล้ว/.test(b.d.getElementById('notificationListContainer').textContent), 'new cycle (10 Apr is Sat -> 9 Apr): notice again');

  // ---------- 7. salary card can be hidden, remembered ----------
  b = await open('2027-04-12', base({ transactions: [tx({ type: 'income', tagId: 'salary', tagName: 'เงินเดือน', note: 'เงินเดือน', amount: 45000, date: '2027-04-09' })] }));
  d = b.d;
  ok(/45,000/.test(d.getElementById('cashflowCardBody').textContent), 'salary visible by default');
  ok(!d.getElementById('cashflowToggleBtn') && !d.getElementById('cashflowHiddenNote'), 'no separate 🙈 button on the salary card (one switch at the top)');
  d.getElementById('privacyToggleBtn').click(); await sleep(40);
  ok(!/45,000/.test(d.getElementById('cashflowCardBody').textContent), 'the top 👁 button hides the salary card numbers');
  b = await open('2027-04-12', Object.assign(st(b.w), { cashflowHidden: true, privacyMode: false }));
  ok(b.d.getElementById('cashflowCardBody').style.display !== 'none' && /45,000/.test(b.d.getElementById('cashflowCardBody').textContent), 'old "card hidden" setting no longer hides the card');

  // ---------- 8/9. wording and credit ----------
  ok(/สำรองข้อมูลตอนนี้/.test(b.d.querySelector('details[data-section="backup"]').textContent), 'backup button renamed');
  const footer = b.d.querySelector('#main-scroll > footer');
  // 1.47: the name follows the app's language (this test runs in Thai)
  ok(footer && footer.textContent.trim().startsWith('พัฒนาโดย ณัฐฏ์ ทรัพย์อมรพันธ์'), 'credit footer in the scroll area: ' + footer.textContent.trim().slice(0, 50));
  for (const scr of ['screen-chat', 'screen-list', 'screen-plan', 'screen-reports']) {
    b.w.switchScreen(scr); await sleep(20);
    ok(b.w.getComputedStyle(footer).display !== 'none', 'credit visible on ' + scr);
  }
  b.w.switchScreen('screen-settings'); await sleep(20);
  ok(b.w.getComputedStyle(footer).display === 'none', 'no credit footer on Settings (it is in About)');
  ok(b.errors.length === 0, 'no runtime errors: ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
