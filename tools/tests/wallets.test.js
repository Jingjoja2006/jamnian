// JamNian app tests (jsdom): wallets, currencies and transfers
// Covers: currencies and the salary button, wallets (rename, default, kept apart), transfers and top-ups, typed-entry amounts, delete-old-data balances, restore asking about wallets
// Merged from the old files: currency.js, v200r.js.
// Each part below is one old test body, unchanged, in its own function (own variables, own counters).
// Usage: node tools/tests/wallets.test.js [k/n | part name]   (k/n = share k of n, parts dealt out by weight; see suite.js)
// Output: each part prints its own "N passed, M failed" line; the last line is "suite wallets: P parts, N passed, M failed".

// ==================== part: currency (was currency.js) ====================
async function part_currency() {
// JamNian dev tool (not needed on the phone). Currencies, salary button, payday notice, salary-card privacy, credit. Usage: node currency.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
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

await (async () => {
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
  // 2.0: superseded: a cross-currency transfer now asks how much arrived first (tested in v200f.js); nothing is saved before that
  ok(st(b.w).transactions.length === n && d.getElementById('fxTransferModal').style.display === 'flex', 'THB -> USD wallet transfer asks the amount received first');
  d.getElementById('fxTransferCancelBtn').click();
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
  // 1.70: the maker's name is only in Settings → About (no footer on any page)
  ok(!b.d.querySelector('#main-scroll > footer') && !b.d.getElementById('appFooter'), 'no credit footer on the pages');
  ok(/ณัฐฏ์ ทรัพย์อมรพันธ์/.test(b.d.getElementById('aboutMakerName').textContent), 'credit in Settings → About');
  ok(b.errors.length === 0, 'no runtime errors: ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v200r (was v200r.js) ====================
async function part_v200r() {
// JamNian dev tool (not needed on the phone). Version 2.0, whole-app review fixes:
// - "delete old data" keeps every wallet's balance (moved into the opening amount)
// - "+" income and words like ดอกเบี้ย / สะสมแต้ม / ออมสิน are not savings; Thai digits, ล้าน, the amount limit
// - restore: asks when the phone has wallets only, shows counts, undo, keeps settings the file lacks, missing wallets come back
// - edit: a transfer needs another wallet; top-up only in one currency; History uses the salary card's rules
// - Escape / Back close the wallet-move and money-style pop-ups; a double tap on a quick-add button saves once
// - English mode never changes the user's notes
// - section 11: one icon per wallet label, rename / default wallet, holiday reminders, salary wallet, no currency box,
//   no level switches, quick-add rows, the top-up chip, the opening-amount panel
// Usage: node v200r.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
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
const until = async (fn, ms) => { const end = Date.now() + (ms || 4000); while (Date.now() < end) { try { if (fn()) return true; } catch (e) {} await sleep(40); } return false; };
const fire = (w, el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true }));
const tx = (id, o) => Object.assign({ id, date: '2026-12-10', note: 'ข้าว', amount: 100, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const send = async (b, text) => {
  const inp = b.d.getElementById('chatInput');
  inp.value = text; fire(b.w, inp, 'input');
  fire(b.w, b.d.getElementById('chatEntryForm'), 'submit');
  await sleep(200);
};
async function pick(b, obj) {
  const fi = b.d.getElementById('jsonFileInput');
  Object.defineProperty(fi, 'files', { value: [new b.w.Blob([JSON.stringify(obj)], { type: 'application/json' })], configurable: true });
  fire(b.w, fi, 'change'); await sleep(300);
}
const modalOpen = (d, id) => { const m = d.getElementById(id); return !!m && m.style.display === 'flex'; };

await (async () => {
  // ---------- 1. typed entries ----------
  let b = await open(base({ accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'b2', name: 'Bank', currency: 'THB' }, { id: 'sv', name: 'Save', currency: 'THB', kind: 'savings' }] }));
  let { w, d } = b;
  await send(b, '+500 ดอกเบี้ยเงินออม');
  let s = st(w);
  ok(s.transactions.length === 1 && s.transactions[0].type === 'income' && s.transactions[0].tagId !== 'savings', '"+500 ดอกเบี้ยเงินออม" is income: ' + JSON.stringify(s.transactions[0]));
  await send(b, 'แลกสะสมแต้ม 100');
  s = st(w);
  ok(s.transactions.length === 2 && s.transactions[0].type !== 'transfer' && !modalOpen(d, 'savingsPickerModal'), '"สะสมแต้ม" does not move money to savings: ' + s.transactions[0].type);
  await send(b, 'ออม 300');
  s = st(w);
  ok(s.transactions.length === 3 && s.transactions[0].type === 'transfer' && s.transactions[0].toAccountId === 'sv' && !modalOpen(d, 'savingsPickerModal'), '"ออม 300" goes straight to the savings wallet (not asked between Bank and Save): ' + JSON.stringify(s.transactions[0]));
  await send(b, 'ข้าว ๕๐');
  s = st(w);
  ok(s.transactions.length === 4 && s.transactions[0].amount === 50, 'Thai digits: ข้าว ๕๐ = 50: ' + s.transactions[0].amount);
  await send(b, 'คอนโด 1.2ล้าน');
  s = st(w);
  ok(s.transactions.length === 5 && s.transactions[0].amount === 1200000, 'ล้าน: 1.2ล้าน = 1,200,000: ' + s.transactions[0].amount);
  await send(b, 'ผิด 99999999999');
  s = st(w);
  ok(s.transactions.length === 5 && /มากเกินไป/.test(T(d.getElementById('chatPreviewText') || d.body)), 'an amount above 999,999,999.99 is refused with a message');
  await send(b, 'กาแฟ 12.3456');
  s = st(w);
  ok(s.transactions[0].amount === 12.35, 'amounts keep 2 decimals: ' + s.transactions[0].amount);
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 2. bad amounts in saved data ----------
  b = await open(base({ transactions: [tx('big', { amount: 1e23 }), tx('ok1', { amount: 20 })] }));
  ({ w, d } = b);
  ok(!st(w) || !(st(w).transactions || []).some(t => t.id === 'big'), 'an entry with an impossible amount is not loaded as money');

  // ---------- 3. delete old data keeps the balances ----------
  b = await open(base({ accounts: [{ id: 'main', name: 'Cash', currency: 'THB', opening: 1000 }, { id: 'sv', name: 'Save', currency: 'THB', kind: 'savings' }],
    transactions: [tx('o1', { date: '2019-03-01', type: 'income', tagId: 'salary', tagName: 'เงินเดือน', note: 'เงินเดือน', amount: 20000 }),
      tx('o2', { date: '2019-03-02', amount: 700 }),
      tx('o3', { date: '2019-03-03', type: 'transfer', tagId: 'transfer', tagName: 'โอน', amount: 5000, toAccountId: 'sv', toAccountName: 'Save' }),
      tx('n1', { date: '2026-12-10', amount: 100 })] }));
  ({ w, d } = b);
  const ac = () => { const x = st(w).accounts; return x; };
  const balOf = (acc, list) => (Number(acc.opening) || 0) + list.reduce((t, e) => {
    if (e.type === 'income' && e.accountId === acc.id) return t + e.amount;
    if (e.type === 'expense' && e.accountId === acc.id) return t - e.amount;
    if (e.type === 'transfer') return t + (e.toAccountId === acc.id ? e.amount : 0) - (e.accountId === acc.id ? e.amount : 0);
    return t; }, 0);
  const before = ac().map(a => balOf(a, st(w).transactions));
  const rs = d.getElementById('retentionSelect'); rs.value = '5'; fire(w, rs, 'change');
  d.getElementById('retentionDeleteBtn').click(); await sleep(80);
  ok(/ยอดเงินในแต่ละกระเป๋าคงเดิม/.test(T(d.getElementById('actionConfirmModal'))), 'the delete question says the balances stay');
  d.getElementById('actionConfirmOkBtn').click(); await sleep(150);
  s = st(w);
  const after = s.accounts.map(a => balOf(a, s.transactions));
  ok(s.transactions.length === 1 && JSON.stringify(before) === JSON.stringify(after), 'old entries gone, balances the same: ' + JSON.stringify(before) + ' → ' + JSON.stringify(after));
  ok(s.accounts[0].opening === 15300 && s.accounts[1].opening === 5000, 'the removed money is in the opening amounts: ' + s.accounts.map(a => a.opening).join(','));
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));

  // ---------- 4. restore ----------
  const file = base({ theme: undefined, transactions: [tx('f1', { accountId: 'lost', accountName: 'Old bank' }), tx('f2', { date: '2026-11-02' })], goals: [{ id: 'g1', name: 'Japan', target: 30000, keywords: [], start: '' }] });
  delete file.theme; delete file.uiScale;
  b = await open(base({ theme: 'dark', uiScale: 'large', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'sv', name: 'Save', currency: 'THB', kind: 'savings', opening: 5000 }] }));
  ({ w, d } = b);
  await pick(b, file);
  const info = T(d.getElementById('restoreChoiceInfo'));
  ok(modalOpen(d, 'restoreChoiceModal') && /ในไฟล์มี 2 รายการ/.test(info) && /เป้าหมาย 1/.test(info) && /ในเครื่องนี้มี 0 รายการ/.test(info), 'no entries but own wallets: asks first, with the counts: ' + info);
  d.getElementById('restoreReplaceBtn').click(); await sleep(200);
  s = st(w);
  ok(s.transactions.length === 2 && s.theme === 'dark' && s.uiScale === 'large', 'replace: data from the file, this phone\'s theme and text size kept: ' + s.theme + '/' + s.uiScale);
  ok(s.accounts.some(a => a.id === 'lost' && a.name === 'Old bank' && a.currency === 'THB'), 'a wallet named only by entries comes back: ' + s.accounts.map(a => a.id).join(','));
  ok(T(d.getElementById('toastActionBtn')) === 'ย้อนกลับ', 'restore message offers "ย้อนกลับ": ' + T(d.getElementById('toastActionBtn')));
  d.getElementById('toastActionBtn').click(); await sleep(200);
  s = st(w);
  ok(s.transactions.length === 0 && s.accounts.length === 2 && s.accounts[1].opening === 5000, 'undo: this phone\'s data is back: ' + JSON.stringify(s.accounts));
  ok(b.errors.length === 0, 'no errors (4): ' + JSON.stringify(b.errors));

  // a brand-new phone still restores without asking (and without undo)
  b = await open(base({}));
  ({ w, d } = b);
  await pick(b, file);
  ok(!modalOpen(d, 'restoreChoiceModal') && st(w).transactions.length === 2, 'new phone: restores straight away');

  // ---------- 5. edit a transfer; top-up currency; History totals ----------
  b = await open(base({ accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'b2', name: 'Bank', currency: 'THB' }, { id: 'us', name: 'USD', currency: 'USD' }, { id: 'sv', name: 'Save', currency: 'THB', kind: 'savings' }],
    topup: { from: 'us', to: 'main', amount: 100 },
    transactions: [tx('t1', { type: 'transfer', tagId: 'transfer', tagName: 'โอน', toAccountId: 'b2', toAccountName: 'Bank', amount: 300 }),
      tx('i1', { date: '2026-12-15', type: 'income', tagId: 'salary', tagName: 'เงินเดือน', note: 'เงินเดือน', amount: 30000 }),
      tx('i2', { date: '2026-12-15', type: 'income', tagId: 'salary', tagName: 'เงินเดือน', note: 'ดอกเบี้ย', amount: 10000, accountId: 'sv', accountName: 'Save' })] }));
  ({ w, d } = b);
  ok(!d.getElementById('topupQuickBtn'), 'no top-up button between wallets of different currencies');
  w.openEditModal('t1'); await sleep(80);
  d.getElementById('editTxToAccount').value = 'main';
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(80);
  ok(!modalOpen(d, 'actionConfirmModal') && /แตกต่างจากบัญชีต้นทาง/.test(T(d.getElementById('toastMessage'))), 'edit: a transfer to the same wallet is refused: ' + T(d.getElementById('toastMessage')));
  if (typeof w.closeEditModal === 'function') w.closeEditModal();
  const pills = T(d.getElementById('historySummaryPills'));
  ok(/30,000/.test(pills) && !/40,000/.test(pills), 'History: income put straight into a savings wallet is not "รับ" (like the salary card): ' + pills);
  ok(b.errors.length === 0, 'no errors (5): ' + JSON.stringify(b.errors));

  // ---------- 6. Escape / Back layers; double tap ----------
  b = await open(base({ favorites: [{ id: 'f1', title: 'กาแฟ', amount: 65 }] }));
  ({ w, d } = b);
  const ms = d.getElementById('moneyStyleModal');
  ms.style.display = 'flex';
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(30);
  ok(ms.style.display === 'none', 'Escape closes the money-style pop-up');
  const html = fs.readFileSync(FILE, 'utf8');
  ok(/\['walletMoveModal', \(\) => closeWalletMove\(\)\]/.test(html) && /\['moneyStyleModal', \(\) => closeMoneyStyle\(\)\]/.test(html), 'Back closes the wallet-move and money-style pop-ups');
  const fav = () => d.querySelector('.favorite-action-btn');
  fav().click(); fav().click(); await sleep(100);
  ok(st(w).transactions.length === 1, 'double tap on a quick-add button saves once: ' + st(w).transactions.length);
  ok(b.errors.length === 0, 'no errors (6): ' + JSON.stringify(b.errors));

  // ---------- 7. English keeps the user's notes ----------
  b = await open(base({ lang: 'en', transactions: [tx('n1', { date: '2026-12-15', note: 'วันที่ 5 ไปตลาด' })] }));
  ({ w, d } = b);
  await sleep(300);
  ok(/วันที่ 5 ไปตลาด/.test(T(d.getElementById('transactionTableBody'))), 'English: a note is shown as typed: ' + T(d.getElementById('transactionTableBody')).slice(0, 80));
  const row = d.querySelector('#transactionTableBody tr[data-action="openEditModal"]');
  ok(row && row.getAttribute('tabindex') === '0', 'list rows can be reached with the keyboard');
  ok(b.errors.length === 0, 'no errors (7): ' + JSON.stringify(b.errors));

  // ---------- 8. source checks ----------
  const sw = fs.readFileSync(path.join(__dirname, '..', 'build', 'build_pwa.js'), 'utf8');
  ok(/OCR_CACHE = 'jamnian-ocr-\$\{ocrHash\}'/.test(sw) && /k !== CACHE && k !== OCR_CACHE/.test(sw), 'the receipt reader files survive an app update (own cache, named from a hash of vendor/tesseract)');
  ok(/build: VERSION/.test(sw) && /startsWith\('tesseract\/'\)/.test(sw), 'the service worker tells its build id; the OCR cache name comes from the tesseract files');
  ok(!/HTML Keep/.test(fs.readFileSync(path.join(ROOT, 'frontend', 'js', 'features', '13_language.js'), 'utf8')), 'no "HTML Keep" texts left');
  ok(/if \(ok\) \{ try \{ localStorage\.removeItem\(STORAGE_KEY\)/.test(html), 'the plain copy is removed only after the encrypted one is written');

  // ---------- 9. what counts as a bill (hasBillNote): only notes that start like a bill ----------
  b = await open(base({ transactions: [
    tx('k1', { note: 'ข้าว (เก็บบิล)', amount: 100 }),      // mentions "bill" inside: stays lifestyle
    tx('k2', { note: 'บิลค่าไฟ', amount: 200 }),            // starts with บิล: bill
    tx('k3', { note: 'บิลเลียด', amount: 50 }),              // billiards: stays lifestyle
    tx('k4', { note: '[บิลรายเดือน] เน็ต', amount: 300 }),   // the app's own monthly bill note: bill
    tx('k5', { note: 'ค่าบิลน้ำ', amount: 40 }),             // ค่าบิล: bill
    tx('k6', { note: 'จ่ายบิลเน็ต', amount: 20 })            // จ่ายบิล: bill
  ] }));
  ({ w, d } = b);
  await sleep(200);
  const bills = T(d.getElementById('cashflowBillsText')), living = T(d.getElementById('cashflowLivingText'));
  ok(/560\.00/.test(bills) && !/^-?฿?0\.00$/.test(bills), 'home card: bills = บิลค่าไฟ + [บิลรายเดือน] + ค่าบิล + จ่ายบิล = 560: ' + bills);
  ok(/150\.00/.test(living), 'home card: "ข้าว (เก็บบิล)" and "บิลเลียด" stay in lifestyle = 150: ' + living);
  ok(b.errors.length === 0, 'no errors (9): ' + JSON.stringify(b.errors));

  // ---------- 10. changing a wallet between "used" and "kept apart" asks first when it has older entries ----------
  b = await open(base({ accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'b2', name: 'Bank', currency: 'THB' }, { id: 'b3', name: 'New', currency: 'THB' }],
    transactions: [tx('o1', { date: '2026-11-05', accountId: 'b2', accountName: 'Bank' }), tx('o2', { date: '2026-12-10', accountId: 'b3', accountName: 'New' })] }));
  ({ w, d } = b);
  // 2.0 (wallet page): the type is chosen on the wallet's page: tap the wallet row, tap "ประเภท", tap one of the 5 types
  const kindOf = id => ((st(w) || {}).accounts || []).find(a => a.id === id).kind;
  const pageOpen = () => { const s = d.getElementById('walletScreen'); return !!s && s.style.display === 'block'; };
  const setKind = async (id, k) => {
    if (!pageOpen() || !d.querySelector('[data-kind-open="' + id + '"]')) d.querySelector('[data-wallet-open="' + id + '"]').click();
    if (!d.querySelector('[data-kind-panel="' + id + '"]')) d.querySelector('[data-kind-open="' + id + '"]').click();
    d.querySelector('[data-kind-panel="' + id + '"] [data-kind-set="' + k + '"]').click();
  };
  const kindShown = id => { const p = d.querySelector('[data-kind-panel="' + id + '"] [aria-pressed="true"]'); return p ? p.getAttribute('data-kind-set') : ''; };
  d.querySelector('[data-wallet-open="b2"]').click(); d.querySelector('[data-kind-open="b2"]').click();
  ok(d.querySelectorAll('[data-kind-panel="b2"] [data-kind-set]').length === 5 && kindShown('b2') === 'spend' && [...d.querySelectorAll('[data-kind-panel="b2"] [data-kind-set]')].every(x => T(x).length > 12), 'the wallet page offers the 5 types, each with a hint, the current one marked');
  await setKind('b2', 'savings'); await sleep(150);
  ok(modalOpen(d, 'actionConfirmModal') && kindOf('b2') !== 'savings' && kindShown('b2') === 'spend', 'older entries: the confirm pop-up opens, the type is not changed yet: ' + kindOf('b2') + ' / ' + kindShown('b2'));
  d.getElementById('actionConfirmOkBtn').click(); await sleep(200);
  ok(await until(() => kindOf('b2') === 'savings') && !modalOpen(d, 'actionConfirmModal') && /เงินออม/.test(T(d.querySelector('[data-kind-open="b2"]'))), 'after "change type" the wallet is savings: ' + kindOf('b2'));
  // cancel keeps the old type
  await setKind('b2', 'spend'); await sleep(150);
  ok(modalOpen(d, 'actionConfirmModal') && kindOf('b2') === 'savings', 'savings → spend also asks, type still savings');
  const cancelBtn = d.getElementById('actionConfirmCancelBtn');
  if (cancelBtn) cancelBtn.click(); await sleep(150);
  ok(!modalOpen(d, 'actionConfirmModal') && kindOf('b2') === 'savings', 'cancel keeps the type');
  // no entries before this cycle: changes at once
  await setKind('b3', 'savings'); await sleep(200);
  ok(!modalOpen(d, 'actionConfirmModal') && await until(() => kindOf('b3') === 'savings'), 'no older entries: the type changes at once, no pop-up: ' + kindOf('b3'));
  // the same group (spend ↔ hold) never asks
  await setKind('main', 'hold'); await sleep(150);
  ok(!modalOpen(d, 'actionConfirmModal'), 'spend → hold does not ask');
  ok(b.errors.length === 0, 'no errors (10): ' + JSON.stringify(b.errors));

  // ---------- 11. wallets, holidays, salary wallet, settings clean-up, quick-add rows, top-up chip (A–I) ----------
  const EMO2 = /(\p{Extended_Pictographic})\uFE0F?\s*\1/u; // the same emoji twice in a row ("💵 💵 ...")
  const W3 = [{ id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }, { id: 'b2', name: 'Bank', currency: 'THB' },
    { id: 'hd', name: 'พักเงิน', currency: 'THB', kind: 'hold' }, { id: 'sv', name: 'ออม', currency: 'THB', kind: 'savings' }];
  b = await open(base({ accounts: W3, topup: { from: 'hd', to: 'main', amount: 500 },
    transactions: [tx('w1', { accountName: '💵 บัญชีหลัก (เงินสด)' }), tx('w2', { accountId: 'hd', accountName: 'พักเงิน' }),
      tx('w3', { type: 'transfer', tagId: 'transfer', tagName: 'โอน', accountId: 'b2', accountName: 'Bank', toAccountId: 'main', toAccountName: '💵 บัญชีหลัก (เงินสด)' })] }));
  ({ w, d } = b);
  // A. one icon only, in every list that shows a wallet's type
  const optTexts = id => [...d.querySelectorAll('#' + id + ' option')].map(T);
  const labels = [].concat(optTexts('topupFromSelect'), optTexts('topupToSelect'), [...d.querySelectorAll('[data-wallet-name]')].map(T), T(d.getElementById('accountBalancesList')));
  ok(labels.length > 8 && !labels.some(x => EMO2.test(x)), 'A: no wallet label has the same emoji twice: ' + labels.filter(x => EMO2.test(x)).join(' | '));
  ok(optTexts('topupToSelect').includes('💵 บัญชีหลัก (เงินสด)') && optTexts('topupToSelect').includes('🐷 ออม') && optTexts('topupToSelect').includes('🅿️ พักเงิน'), 'A: a name without an emoji gets the type icon, one with an emoji keeps its own: ' + optTexts('topupToSelect').join(', '));
  d.querySelector('[data-wallet-open="hd"]').click();
  d.querySelector('[data-remove-account="hd"]').click(); await sleep(60);
  const mv = optTexts('walletMoveTarget');
  ok(modalOpen(d, 'walletMoveModal') && mv.length === 3 && !mv.some(x => EMO2.test(x)) && !EMO2.test(T(d.getElementById('walletMoveTitle'))), 'A: the delete / move pop-up lists each wallet with one icon: ' + mv.join(', '));
  w.closeWalletMove ? w.closeWalletMove() : (d.getElementById('walletMoveModal').style.display = 'none');
  const tq2 = d.getElementById('topupQuickBtn');
  // H. the top-up chip: no 🔁, its own class, same shape as the quick-add buttons, the wallet's name read aloud
  ok(tq2 && T(tq2) === 'เติมเงิน 500' && /\btopup-chip\b/.test(tq2.className) && /rounded-xl/.test(tq2.className) && /px-3\.5 py-2/.test(tq2.className) && !/🔁/.test(T(tq2)) && /บัญชีหลัก/.test(tq2.getAttribute('aria-label')), 'H: top-up chip "เติมเงิน 500", calm colour class, aria-label has the wallet: ' + (tq2 ? T(tq2) + ' | ' + tq2.className + ' | ' + tq2.getAttribute('aria-label') : 'none'));
  ok(/\.topup-chip \{[^}]*background-color/.test(html) && /html\.theme-dark \.topup-chip \{/.test(html), 'H: the chip colour has a light and a dark style');
  // B. rename: the entries follow the new name; empty or too long names are refused
  d.querySelector('[data-wallet-open="main"]').click();
  d.querySelector('[data-wallet-rename="main"]').click(); await sleep(30);
  let ri = d.getElementById('walletRenameInput');
  ok(!!ri && ri.value === '💵 บัญชีหลัก (เงินสด)' && ri.getAttribute('maxlength') === '60', 'B: rename opens an input with the current name');
  ri.value = '   '; d.querySelector('[data-wallet-rename-save="main"]').click(); await sleep(40);
  ok(st(w).accounts.find(a => a.id === 'main').name === '💵 บัญชีหลัก (เงินสด)' && !!d.getElementById('walletRenameInput'), 'B: an empty name is refused, the panel stays');
  d.getElementById('walletRenameInput').value = 'x'.repeat(61); d.querySelector('[data-wallet-rename-save="main"]').click(); await sleep(40);
  ok(st(w).accounts.find(a => a.id === 'main').name === '💵 บัญชีหลัก (เงินสด)', 'B: a name over 60 characters is refused');
  d.getElementById('walletRenameInput').value = '  เงินสดติดตัว  '; d.querySelector('[data-wallet-rename-save="main"]').click(); await sleep(80);
  s = st(w);
  ok(s.accounts.find(a => a.id === 'main').name === 'เงินสดติดตัว' && s.transactions.find(t => t.id === 'w1').accountName === 'เงินสดติดตัว' && s.transactions.find(t => t.id === 'w3').toAccountName === 'เงินสดติดตัว' && s.transactions.find(t => t.id === 'w2').accountName === 'พักเงิน' && !d.getElementById('walletRenameInput'), 'B: renamed; its entries (also as a transfer target) follow, others stay');
  ok(T(d.querySelector('[data-wallet-name="main"]')) === '💵 เงินสดติดตัว', 'B: the renamed spending wallet now gets the 💵 icon: ' + T(d.querySelector('[data-wallet-name="main"]')));
  // B. default wallet
  ok(!!d.querySelector('[data-wallet-default="main"]') && d.querySelector('[data-wallet-make-default="main"]').checked && /เลือกกระเป๋าอื่นเป็นหลักแทน/.test(T(d.getElementById('walletScreenBody'))), 'B: old data: the first wallet carries "⭐ หลัก" in the list; its page has the switch on with "เลือกกระเป๋าอื่นเป็นหลักแทน"');
  d.querySelector('[data-wallet-make-default="main"]').click(); await sleep(60);
  ok(st(w).defaultAccountId !== 'b2' && d.querySelector('[data-wallet-make-default="main"]').checked && /เลือกกระเป๋าอื่นเป็นหลักแทน/.test(T(d.getElementById('toastMessage'))), 'B: the default wallet cannot be switched off: it says to choose another one');
  d.querySelector('[data-wallet-open="b2"]').click();
  ok(!d.querySelector('[data-wallet-make-default="b2"]').checked && !!d.querySelector('[data-wallet-open="b2"]'), 'B: another wallet\'s page has the switch off');
  d.querySelector('[data-wallet-make-default="b2"]').click(); await sleep(60);
  ok(st(w).defaultAccountId === 'b2' && d.getElementById('transactionAccountSelect').value === 'b2' && !!d.querySelector('[data-wallet-default="b2"]') && !d.querySelector('[data-wallet-default="main"]'), 'B: ⭐ makes Bank the default and picks it in the entry box');
  ok(b.errors.length === 0, 'no errors (11a): ' + JSON.stringify(b.errors));
  // restart: the default wallet is picked everywhere a wallet starts
  const saved11 = st(w);
  b = await open(Object.assign(saved11, { favorites: [{ id: 'f1', title: 'กาแฟ', amount: 65 }] }));
  ({ w, d } = b);
  ok(d.getElementById('transactionAccountSelect').value === 'b2' && d.getElementById('newRecurringAccount').value === 'b2' && d.getElementById('newInstallmentAccount').value === 'b2' && d.getElementById('newDebtAccount').value === 'b2', 'B: after a restart the default wallet is picked in the entry box and the new bill / installment / debt forms');
  d.querySelector('.favorite-action-btn').click(); await sleep(80);
  ok(st(w).transactions[0].note === 'กาแฟ' && st(w).transactions[0].accountId === 'b2', 'B: a quick-add button saves to the default wallet');
  // restore onto a new phone keeps the default wallet
  b = await open(base({}));
  ({ w, d } = b);
  await pick(b, saved11);
  ok(st(w).defaultAccountId === 'b2' && d.getElementById('transactionAccountSelect').value === 'b2', 'B: a restored backup keeps its default wallet: ' + st(w).defaultAccountId);
  // a default that points at no wallet is dropped; deleting the default wallet falls back to the first spending wallet
  b = await open(Object.assign(base({ accounts: W3, defaultAccountId: 'gone' })));
  ({ w, d } = b);
  ok(!!d.querySelector('[data-wallet-default="main"]') && d.getElementById('transactionAccountSelect').value === 'main', 'B: an unknown default wallet is not kept (the first wallet is used)');
  b = await open(Object.assign(base({ accounts: [{ id: 'sv', name: 'ออม', currency: 'THB', kind: 'savings' }, { id: 'main', name: 'Cash', currency: 'THB' }, { id: 'b2', name: 'Bank', currency: 'THB' }], defaultAccountId: 'b2' })));
  ({ w, d } = b);
  d.querySelector('[data-wallet-open="b2"]').click();
  d.querySelector('[data-remove-account="b2"]').click(); await sleep(60);
  const delB = [...d.querySelectorAll('#actionConfirmModal button')].find(x => /ลบกระเป๋า/.test(T(x)));
  if (delB) delB.click(); await sleep(80);
  ok(!st(w).accounts.some(a => a.id === 'b2') && st(w).defaultAccountId === 'main' && d.getElementById('transactionAccountSelect').value === 'main', 'B: deleting the default wallet makes the first spending wallet the default: ' + st(w).defaultAccountId);
  ok(!pageOpen() && !d.querySelector('[data-wallet-open="b2"]'), 'B: after deleting, the wallet page closes back to the list');
  // I. the opening amount and the bank match are buttons; one panel at a time
  d.querySelector('[data-wallet-open="main"]').click();
  ok(!d.querySelector('[data-account-opening]') && !d.querySelector('[data-opening-open]') && /^🏦 ยอดเงินตอนนี้ .* ›$/.test(T(d.querySelector('[data-reconcile="main"]'))), 'I: one row "ยอดเงินตอนนี้", no opening-amount row: ' + T(d.querySelector('[data-reconcile="main"]')));
  d.querySelector('[data-reconcile="main"]').click(); await sleep(30);
  ok(!!d.getElementById('reconcileInput') && /ใส่ยอดที่เห็นในแอปธนาคาร/.test(T(d.getElementById('walletScreenBody'))), 'I: the row opens the input');
  d.querySelector('[data-wallet-panel-close="main"]').click(); await sleep(30);
  ok(!d.getElementById('reconcileInput'), 'I: cancel closes the panel');
  d.querySelector('[data-reconcile="main"]').click(); await sleep(30);
  d.getElementById('reconcileInput').value = ''; d.querySelector('[data-reconcile-save="main"]').click(); await sleep(40);
  ok(!!d.getElementById('reconcileInput'), 'I: an empty amount is refused, the panel stays');
  ok(b.errors.length === 0, 'no errors (11b): ' + JSON.stringify(b.errors));

  // C. holiday reminders: Thu 15 + Fri 16 Apr 2027 are bank holidays → Thu–Sun = 4 days off; Mon 3 May is the user's own
  const hol = o => base(Object.assign({ botHolidays: { '2027-04-15': 'วันสงกรานต์', '2027-04-16': 'วันสงกรานต์' },
    budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false, customHolidays: [{ date: '2027-05-03', name: 'ลาพักร้อน' }] } }, o || {}));
  const soon = bb => bb.w.buildNotifications().filter(n => n.type === 'holidaysoon');
  b = await open(hol(), '2027-04-12');
  let hs = soon(b);
  ok(hs.length === 1 && hs[0].title === 'อีก 3 วันหยุดยาว 4 วัน (วันสงกรานต์)' && /วางแผนการใช้เงินช่วงวันหยุดไว้ก่อนนะ/.test(hs[0].desc), 'C: D-3 before the long weekend: ' + JSON.stringify(hs.map(h => h.title + ' | ' + h.desc)));
  ok(!!b.d.querySelector('[data-notify-type="holidaysoon"]') && /เตือนก่อนวันหยุด/.test(T(b.d.getElementById('notifyPrefsList'))), 'C: its own switch "เตือนก่อนวันหยุด"');
  b = await open(hol(), '2027-04-14');
  hs = soon(b);
  ok(hs.length === 1 && hs[0].title === 'พรุ่งนี้หยุดยาว 4 วัน (วันสงกรานต์)', 'C: D-1: ' + hs.map(h => h.title).join(' | '));
  b = await open(hol(), '2027-04-13');
  ok(soon(b).length === 0, 'C: D-2: no reminder');
  b = await open(hol(), '2027-04-15');
  ok(soon(b).length === 0, 'C: on the first day off (the next days are in the same run): no reminder for the 2nd day');
  b = await open(hol(), '2027-04-21');
  ok(soon(b).length === 0, 'C: a plain weekend (Sat 24 Apr) is not told');
  b = await open(hol(), '2027-04-28');
  hs = soon(b);
  ok(hs.length === 1 && hs[0].title === 'อีก 3 วันหยุดยาว 3 วัน (ลาพักร้อน)', 'C: the user\'s own Monday holiday: the run starts on Saturday: ' + hs.map(h => h.title).join(' | '));
  b = await open(hol({ notifyPrefs: { paycheck: false, holidaysoon: false } }), '2027-04-12');
  ok(soon(b).length === 0 && !b.d.querySelector('[data-notify-type="holidaysoon"]').checked, 'C: switched off: no reminder');
  b = await open(hol({ lang: 'en' }), '2027-04-12');
  hs = soon(b);
  ok(hs.length === 1 && /^In 3 days: 4 days off in a row/.test(hs[0].title) && /Plan your holiday spending/.test(hs[0].desc) && /Before a holiday/.test(T(b.d.getElementById('notifyPrefsList'))), 'C: English: ' + hs.map(h => h.title).join(' | '));
  ok(b.errors.length === 0, 'no errors (11c): ' + JSON.stringify(b.errors));

  // D. the salary wallet: baht wallets listed, default wallet first, remembered, savings note
  const salBase = o => base(Object.assign({ accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'b2', name: 'Bank', currency: 'THB' }, { id: 'sv', name: 'Save', currency: 'THB', kind: 'savings' }, { id: 'us', name: 'Dollar', currency: 'USD' }],
    defaultAccountId: 'b2', lastSalaryProcessedCycle: '2026-12-01', // (the prompt was already shown by itself this cycle: opened by hand below)
    budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false, salaryAmount: 30000 } }, o || {}));
  b = await open(salBase());
  ({ w, d } = b);
  w.openPaycheckPromptModal(); await sleep(60);
  const ps = d.getElementById('promptPaycheckAccount');
  ok(modalOpen(d, 'paycheckPromptModal') && d.getElementById('promptPaycheckAccountGroup').style.display !== 'none' && ps.options.length === 3 && ps.value === 'b2', 'D: 2+ baht wallets: a wallet list (baht only), the default wallet first: ' + [...ps.options].map(T).join(', '));
  ok(/ไม่นับเป็นรายรับ/.test(T([...ps.options].find(o => o.value === 'sv'))) && d.getElementById('promptPaycheckAccountNote').style.display === 'none', 'D: the savings wallet is marked; no note for a spending wallet');
  ps.value = 'sv'; fire(w, ps, 'change');
  ok(d.getElementById('promptPaycheckAccountNote').style.display !== 'none' && /ไม่นับเป็นรายรับของรอบนี้/.test(T(d.getElementById('promptPaycheckAccountNote'))), 'D: picking the savings wallet shows the note');
  ps.value = 'main'; fire(w, ps, 'change');
  d.getElementById('promptPaycheckAmount').value = '31000';
  d.getElementById('submitPaycheckPromptBtn').click(); await sleep(80);
  s = st(w);
  const sal = s.transactions.find(t => t.type === 'income');
  ok(sal && sal.accountId === 'main' && sal.accountName === 'Cash' && sal.amount === 31000 && s.salaryAccountId === 'main', 'D: the salary goes to the chosen wallet and the choice is remembered: ' + JSON.stringify(sal && sal.accountId) + ' / ' + s.salaryAccountId);
  b = await open(Object.assign(st(w), { lastSalaryProcessedCycle: '2027-01-01' }), '2027-01-05');
  ({ w, d } = b);
  w.openPaycheckPromptModal(); await sleep(60);
  ok(d.getElementById('promptPaycheckAccount').value === 'main', 'D: next cycle the remembered wallet is picked (not the default Bank)');
  b = await open(base({}));
  b.w.openPaycheckPromptModal(); await sleep(60);
  ok(b.d.getElementById('promptPaycheckAccountGroup').style.display === 'none', 'D: one wallet: no wallet list');
  b = await open(salBase({ lang: 'en' }));
  b.w.openPaycheckPromptModal(); await sleep(60);
  ok(/Salary goes to/.test(T(b.d.querySelector('label[for="promptPaycheckAccount"]'))) && /not income/.test(T(b.d.getElementById('promptPaycheckAccount'))), 'D: English label and mark');
  ok(b.errors.length === 0, 'no errors (11d): ' + JSON.stringify(b.errors));

  // E + F. the currency box is gone (controls stay); the level switches are gone and the level row always shows
  b = await open(base({ levelsOn: false, celebrateOn: false }));
  ({ w, d } = b);
  const cur = d.getElementById('currencySubsection');
  ok(!/ใช้ได้ทันที/.test(T(cur)) && !/ราเมง 800/.test(T(cur)) && !!d.getElementById('currencyList') && !!d.getElementById('addCurrencyForm') && !!d.getElementById('newCurrencySelect'), 'E: no 💡 box in Settings → currencies; the controls are there');
  ok(!d.getElementById('levelsOnToggle') && !d.getElementById('celebrateToggle') && !/แสดงเลเวลและ EXP|แจ้งเมื่อเลเวลอัป/.test(T(d.body)), 'F: no level switches in Settings → Display');
  ok(d.getElementById('xpHeaderRow').style.display !== 'none' && d.getElementById('xpHeaderRow').parentElement.style.display !== 'none', 'F: old data levelsOn:false: the level row shows');
  await send(b, 'ข้าว 40');
  ok(st(w).levelsOn === true && st(w).celebrateOn === true, 'F: saved data says on');

  // G. quick-add card: the collapsed view ends at the bottom of a whole row (rows measured from the buttons)
  ok(!/max-h-\[82px\]/.test(d.getElementById('quickFavoritesContainer').className) && /\brelative\b/.test(d.getElementById('quickFavoritesContainer').className), 'G: no fixed 82px cap; the box is the buttons\' offset parent');
  const lay = w.favRowsLayout([{ top: 0, height: 40 }, { top: 0, height: 42 }, { top: 50, height: 40 }, { top: 100, height: 40 }, { top: 100, height: 40 }], 2);
  ok(lay.rows === 3 && lay.height === 90 && lay.hidden === 2, 'G: 3 rows → 2 shown, the cut at the bottom of row 2 (90), 2 hidden: ' + JSON.stringify(lay));
  ok(w.favRowsLayout([{ top: 0, height: 40 }, { top: 48, height: 40 }], 2).hidden === 0, 'G: 2 rows: nothing hidden');
  b = await open(base({ favorites: [1, 2, 3, 4, 5, 6, 7].map(i => ({ id: 'f' + i, title: 'ปุ่ม' + i, amount: i * 10 })) }));
  ({ w, d } = b);
  const box = d.getElementById('quickFavoritesContainer'), tgl = d.getElementById('toggleFavoritesExpandBtn');
  ok(tgl.style.display === 'none' && box.style.maxHeight === 'none', 'G: no layout (jsdom) → nothing cut, no toggle');
  const stub = tops => [...box.children].forEach((k, i) => { Object.defineProperty(k, 'offsetTop', { configurable: true, get: () => tops[i] }); Object.defineProperty(k, 'offsetHeight', { configurable: true, get: () => 40 }); });
  stub([0, 0, 0, 48, 48, 96, 96]);
  w.layoutFavorites();
  const hiddenBtns = [...box.children].filter(k => k.getAttribute('aria-hidden') === 'true').length;
  ok(box.style.maxHeight === '88px' && tgl.style.display !== 'none' && T(tgl) === '▼ ดูเพิ่มเติม (2)' && hiddenBtns === 2, 'G: 3 rows: collapsed to 88px (2 whole rows), "ดูเพิ่มเติม (2)", the 2 cut buttons out of reach: ' + box.style.maxHeight + ' | ' + T(tgl) + ' | ' + hiddenBtns);
  tgl.click(); await sleep(20);
  ok(box.style.maxHeight === 'none' && T(tgl) === '▲ ย่อลง' && ![...box.children].some(k => k.getAttribute('aria-hidden') === 'true'), 'G: expanded: the whole card, "▲ ย่อลง"');
  tgl.click(); await sleep(20);
  ok(box.style.maxHeight === '88px', 'G: collapsed again');
  stub([0, 0, 0, 48, 48, 48, 48]);
  w.layoutFavorites();
  ok(tgl.style.display === 'none' && box.style.maxHeight === 'none', 'G: everything fits in 2 rows: no toggle');
  ok(b.errors.length === 0, 'no errors (11e): ' + JSON.stringify(b.errors));

  console.log(`v200r: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v200c ====================
async function part_v200c() {
// 2.0: A. the credit-card wallet (💳 บัตรเครดิต): numbers, Home group, pay modal (full / round-off / any amount),
// reminders, card settings, sanitizer, restore, privacy, English.
// B. "เลือกแบบการใช้เงินของฉัน" as short questions: each question, skip, new wallets, summary, save, cancel,
// the at-least-one-spending-wallet rule, English.
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const TH = /[\u0E01-\u0E3A\u0E40-\u0E5B]/; // Thai letters (not the baht sign ฿)
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', simpleMode: false, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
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
const modalOpen = (d, id) => { const m = d.getElementById(id); return !!m && m.style.display === 'flex'; };
const setVal = (w, el, v, ev) => { el.value = v; fire(w, el, ev || 'change'); };
const ACCS = () => [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'b2', name: 'Bank', currency: 'THB', opening: 1234.75 },
  { id: 'kc', name: 'KTC', currency: 'THB', kind: 'credit', limit: 120000, statementDay: 25, dueDay: 18, payFrom: 'b2' }, { id: 'us', name: 'USD', currency: 'USD', opening: 50 }];
const INST = () => [{ id: 'in1', title: 'TV', total: 7560, months: 10, dayOfMonth: 20, paidCount: 2, startDate: '2026-10-01', lastProcessedMonth: '2026-11', accountId: 'b2', cardId: 'kc' }];
const SWIPE = () => [tx('s1', { amount: 113.75, accountId: 'kc', accountName: 'KTC', note: 'ร้านกาแฟ' }), tx('inc', { type: 'income', tagId: 'salary', tagName: 'เงินเดือน', note: 'เงินเดือน', amount: 30000, date: '2026-12-01' })];
const cardState = o => base(Object.assign({ accounts: ACCS(), installments: INST(), transactions: SWIPE() }, o));

await (async () => {
  // ---------- A1. the numbers of a card ----------
  let b = await open(cardState({}));
  let { w, d } = b;
  const kc = () => st(w).accounts.find(a => a.id === 'kc');
  let ci = w.cardInfo(kc());
  ok(ci.owed === 113.75 && ci.overpaid === 0 && ci.instLeft === 6048 && ci.limit === 120000 && ci.available === 113838.25,
    'A1: limit 120,000, owed 113.75, installment 7,560 / 10 with 2 paid → 6,048 left → available 113,838.25: ' + JSON.stringify(ci));
  const homeTxt = () => T(d.getElementById('accountBalancesList'));
  let h = homeTxt();
  ok(/💳 บัตรเครดิต \(ไม่รวมในยอดใช้ได้\)/.test(h) && /KTC/.test(h) && /ค้างชำระ ฿113\.75/.test(h), 'A1: Home: own group "บัตรเครดิต", "ค้างชำระ ฿113.75": ' + h);
  ok(/วงเงินคงเหลือ ฿113,838\.25 \/ ฿120,000\.00/.test(h) && /ผ่อนในบัตร ฿6,048\.00/.test(h) && /ครบกำหนด/.test(h), 'A1: Home: limit left / limit, installments on the card, due date: ' + h);
  ok(/รวมเงินที่ใช้ได้ \(บาท\) ?฿31,234\.75/.test(h), 'A1: the card is not in "รวมเงินที่ใช้ได้" (Cash 30,000 + Bank 1,234.75, not − 113.75): ' + h);
  ok(!!d.querySelector('[data-card-pay="kc"]') && d.querySelector('[data-card-pay="kc"]').className.includes('min-h-[44px]'), 'A1: a "💳 ชำระบัตร" button, 44 px');
  ok(T(d.getElementById('cashflowLivingText')) === '-฿113.75', 'A1: a swipe is ordinary spending (lifestyle) on the salary card: ' + T(d.getElementById('cashflowLivingText')));
  const cf = () => ['cashflowIncomeText', 'cashflowBillsText', 'cashflowSavingsText', 'cashflowLivingText', 'cashflowNetRemainingText'].map(id => T(d.getElementById(id))).join(' | ');
  const cf0 = cf();

  // ---------- A2. the pay modal ----------
  d.querySelector('[data-card-pay="kc"]').click(); await sleep(40);
  const pm = d.getElementById('cardPayModal');
  ok(modalOpen(d, 'cardPayModal') && /💳 ชำระบัตร KTC/.test(T(d.getElementById('cardPayTitle'))), 'A2: the pay modal opens: ' + T(d.getElementById('cardPayTitle')));
  const fromOpts = [...d.getElementById('cardPayFrom').options].map(o => o.value);
  ok(d.getElementById('cardPayFrom').value === 'b2' && fromOpts.join(',') === 'main,b2', 'A2: pay-from = the card\'s pay-from wallet; same currency only, not the card, not USD: ' + fromOpts.join(','));
  const full = d.querySelector('[data-card-quick="full"]');
  ok(full && /จ่ายเต็มยอดค้าง ฿113\.75/.test(T(full)), 'A2: "จ่ายเต็มยอดค้าง ฿113.75": ' + T(full));
  full.click(); await sleep(20);
  ok(d.getElementById('cardPayAmount').value === '113.75' && /หลังจ่าย: Bank เหลือ ฿1,121\.00 • บัตร ไม่มียอดค้าง/.test(T(d.getElementById('cardPayAfter'))), 'A2: full: live "หลังจ่าย": ' + T(d.getElementById('cardPayAfter')));
  ok(!d.querySelector('[data-card-quick="round"]') && !d.querySelector('[data-card-round]') && !d.getElementById('cardPayRoundBox') && !/ตกเศษ|ลงตัวทีละ/.test(T(d.getElementById('cardPayBody'))) && st(w).cardPayRound === undefined,
    'A2: the round-off option (and its 10 / 100 / 1,000 choice) is gone: ' + T(d.getElementById('cardPayBody')));
  const amt = d.getElementById('cardPayAmount');
  setVal(w, amt, '500', 'input'); await sleep(20);
  ok(/บัตร จ่ายเกิน ฿386\.25/.test(T(d.getElementById('cardPayAfter'))) && d.getElementById('cardPayOverNote').style.display !== 'none' && /จ่ายเกินยอดค้าง ฿386\.25/.test(T(d.getElementById('cardPayOverNote'))), 'A2: paying more than owed is allowed, with a note: ' + T(d.getElementById('cardPayOverNote')));
  d.getElementById('cardPaySaveBtn').click(); await sleep(60);
  const pt = st(w).transactions.find(t => t.toAccountId === 'kc');
  ok(!modalOpen(d, 'cardPayModal') && pt && pt.type === 'transfer' && pt.tagId === 'transfer' && pt.accountId === 'b2' && pt.amount === 500 && pt.note === 'ชำระบัตร KTC' && pt.currency === 'THB' && pt.date === '2026-12-15',
    'A2: save: a transfer Bank → KTC 500, note "ชำระบัตร KTC": ' + JSON.stringify(pt));
  ci = w.cardInfo(kc());
  ok(ci.owed === 0 && ci.overpaid === 386.25 && ci.available === 114338.25, 'A2: after paying: overpaid 386.25, available grows: ' + JSON.stringify(ci));
  ok(cf() === cf0, 'A2: paying the card is not income, spending or savings (salary card unchanged): ' + cf() + ' vs ' + cf0);
  h = homeTxt();
  ok(/จ่ายเกิน ฿386\.25/.test(h) && /\(หักกับยอดรูดครั้งถัดไป\)/.test(h) && !/-฿386/.test(h), 'A2: Home shows "จ่ายเกิน" instead of a minus: ' + h);
  ok(!/500/.test(T(d.getElementById('historySummaryPills'))), 'A2: History totals do not count the card payment: ' + T(d.getElementById('historySummaryPills')));
  w.openCardPay('kc'); await sleep(30);
  ok(!d.querySelector('[data-card-round]') && !d.querySelector('[data-card-quick="full"]'), 'A2: reopened: no "pay all" when nothing is owed, still no round-off');
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(30);
  ok(!modalOpen(d, 'cardPayModal'), 'A2: Escape closes the pay modal');
  const html = fs.readFileSync(FILE, 'utf8');
  ok(/\['cardPayModal', \(\) => closeCardPay\(\)\]/.test(html) && /'cardPayModal'/.test(html.slice(html.indexOf('function xpBusyDialog'), html.indexOf('function xpBusyDialog') + 900)), 'A2: the pay modal is in BACK_LAYERS and the level-up busy list');
  ok(b.errors.length === 0, 'no errors (A1-A2): ' + JSON.stringify(b.errors));

  // ---------- A3. overpaid 253; an empty round-off; privacy ----------
  b = await open(base({ accounts: [{ id: 'main', name: 'Cash', currency: 'THB', opening: 1553 }, { id: 'kc', name: 'KTC', currency: 'THB', kind: 'credit' }],
    transactions: [tx('s1', { accountId: 'kc', accountName: 'KTC', amount: 100 }), tx('p1', { type: 'transfer', tagId: 'transfer', tagName: 'โอน', accountId: 'main', toAccountId: 'kc', toAccountName: 'KTC', amount: 353, date: '2026-12-11' })] }));
  ({ w, d } = b);
  h = homeTxt();
  ok(w.cardInfo(st(w).accounts[1]).overpaid === 253 && /จ่ายเกิน ฿253\.00/.test(h) && /\(หักกับยอดรูดครั้งถัดไป\)/.test(h) && !/-฿253/.test(h) && !/วงเงินคงเหลือ/.test(h), 'A3: overpaid 253: "จ่ายเกิน ฿253.00 (หักกับยอดรูดครั้งถัดไป)", no limit line without a limit: ' + h);
  w.openCardPay('kc'); await sleep(30);
  ok(!d.querySelector('[data-card-quick="round"]') && !d.getElementById('cardPayRoundBox'), 'A3: no round-off box in the pay modal');
  w.closeCardPay();
  b = await open(cardState({ privacyMode: true }));
  ({ w, d } = b);
  h = homeTxt();
  ok(/ค้างชำระ ฿•••••/.test(h) && !/113\.75|113,838|6,048/.test(h), 'A3: privacy mode hides the card amounts: ' + h);
  ok(b.errors.length === 0, 'no errors (A3): ' + JSON.stringify(b.errors));

  // ---------- A4. reminders: D-3, D-1, D0 only, only when something is owed ----------
  const cardNotes = bb => bb.w.buildNotifications().filter(n => n.type === 'carddue');
  for (const [iso, want] of [['2026-12-15', 1], ['2026-12-16', 0], ['2026-12-17', 1], ['2026-12-18', 1], ['2026-12-19', 0]]) {
    b = await open(cardState({}), iso);
    const ns = cardNotes(b);
    ok(ns.length === want && (!want || (/KTC ครบกำหนดชำระ .+ • ยอดค้าง ฿113\.75/.test(ns[0].title) && ns[0].action && ns[0].action.kind === 'cardpay')), 'A4: ' + iso + ': ' + want + ' card reminder(s): ' + JSON.stringify(ns.map(n => n.title + ' / ' + n.severity)));
    if (iso === '2026-12-18' && ns.length) {
      ok(ns[0].severity === 'urgent', 'A4: on the due day it is urgent');
      b.w.openNotificationCenterModal(); await sleep(30);
      const btn = [...b.d.querySelectorAll('[data-n-act]')].find(x => /ชำระบัตร/.test(T(x)));
      if (btn) btn.click(); await sleep(40);
      ok(!!btn && modalOpen(b.d, 'cardPayModal') && !modalOpen(b.d, 'notificationCenterModal'), 'A4: the reminder\'s button opens the pay modal');
    }
  }
  b = await open(cardState({ transactions: [] }), '2026-12-18');
  ok(cardNotes(b).length === 0, 'A4: nothing owed: no reminder');
  b = await open(cardState({ notifyPrefs: { paycheck: false, carddue: false } }), '2026-12-18');
  ok(cardNotes(b).length === 0 && !!b.d.querySelector('[data-notify-type="carddue"]') && !b.d.querySelector('[data-notify-type="carddue"]').checked && /บัตรเครดิตใกล้ครบกำหนดชำระ/.test(T(b.d.getElementById('notifyPrefsList'))), 'A4: its own switch "carddue" (off: no reminder)');
  ok(b.errors.length === 0, 'no errors (A4): ' + JSON.stringify(b.errors));

  // ---------- A5. settings: the card panel, kinds, default, salary prompt ----------
  b = await open(cardState({}));
  ({ w, d } = b);
  d.querySelector('[data-wallet-open="main"]').click();
  ok(!d.querySelector('[data-wallet-card-section]') && !d.querySelector('[data-card-save]') && !d.querySelector('[data-wallet-card-pay]'), 'A5: the card section (settings, 💳 ชำระบัตร) is only on a card\'s page');
  d.querySelector('[data-wallet-open="kc"]').click(); await sleep(30);
  d.querySelector('[data-kind-open="kc"]').click();
  ok([...d.querySelectorAll('[data-kind-set="credit"]')].some(o => /💳 บัตรเครดิต/.test(T(o))) && d.querySelector('[data-kind-set="credit"]').getAttribute('aria-pressed') === 'true', 'A5: the type list has 💳 บัตรเครดิต, chosen');
  d.querySelector('[data-kind-open="kc"]').click();
  ok(!!d.querySelector('[data-wallet-card-section]') && !!d.querySelector('[data-card-save="kc"]') && !!d.querySelector('[data-wallet-card-pay="kc"]') && /ชำระบัตร/.test(T(d.querySelector('[data-wallet-card-pay="kc"]'))), 'A5: the card\'s page has the card settings form and "💳 ชำระบัตร"');
  ok(/รอบบัตรนี้: .+ – .+ • รูดในรอบนี้ ฿113\.75/.test(T(d.getElementById('cardCycleText'))) && d.getElementById('cardLimitInput').value === '120000' && d.getElementById('cardDueDayInput').value === '18' && d.getElementById('cardPayFromSelect').value === 'b2',
    'A5: the card panel: statement period and what was swiped, the saved settings: ' + T(d.getElementById('cardCycleText')));
  ok(JSON.stringify(w.cardStatementPeriod({ statementDay: 25 }, '2026-12-15')) === '{"start":"2026-11-26","end":"2026-12-25"}' && JSON.stringify(w.cardStatementPeriod({ statementDay: 31 }, '2027-02-10')) === '{"start":"2027-02-01","end":"2027-02-28"}' && w.cardNextDue({ dueDay: 18 }, '2026-12-19') === '2027-01-18',
    'A5: statement period (25 → 26 Nov – 25 Dec; day 31 in February = the 28th) and the next due date');
  setVal(w, d.getElementById('cardDueDayInput'), '32');
  d.querySelector('[data-card-save="kc"]').click(); await sleep(30);
  ok(kc().dueDay === 18 && /1–31/.test(T(d.getElementById('toastMessage'))), 'A5: a due day of 32 is refused');
  setVal(w, d.getElementById('cardDueDayInput'), '5'); setVal(w, d.getElementById('cardLimitInput'), '50000'); setVal(w, d.getElementById('cardStatementDayInput'), '');
  setVal(w, d.getElementById('cardPayFromSelect'), 'main');
  d.querySelector('[data-card-save="kc"]').click(); await sleep(30);
  ok(kc().dueDay === 5 && kc().limit === 50000 && kc().statementDay === undefined && kc().payFrom === 'main', 'A5: settings saved (limit 50,000, due 5, no statement day, pay from Cash): ' + JSON.stringify(kc()));
  d.querySelector('[data-wallet-make-default="kc"]').click(); await sleep(30);
  ok(st(w).defaultAccountId === 'kc', 'A5: a credit card can be the default wallet');
  // only one spending wallet: it cannot become a card
  b = await open(base({ accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'kc', name: 'KTC', currency: 'THB', kind: 'credit' }] }));
  ({ w, d } = b);
  d.querySelector('[data-wallet-open="main"]').click(); d.querySelector('[data-kind-open="main"]').click();
  d.querySelector('[data-kind-set="credit"]').click(); await sleep(40);
  ok(st(w).accounts[0].kind !== 'credit' && /อย่างน้อย 1/.test(T(d.getElementById('toastMessage'))), 'A5: the last spending wallet cannot become a card (a card does not count as spending for that rule)');
  d.querySelector('[data-remove-account="main"]').click(); await sleep(40);
  ok(st(w).accounts.some(a => a.id === 'main'), 'A5: the last spending wallet cannot be deleted while the other is a card');
  // the salary prompt does not list cards
  b = await open(cardState({ transactions: [] }));
  ({ w, d } = b);
  w.openPaycheckPromptModal(); await sleep(40);
  const payOpts = [...d.getElementById('promptPaycheckAccount').options].map(o => o.value);
  ok(payOpts.length > 0 && !payOpts.includes('kc') && payOpts.includes('b2'), 'A5: the salary prompt lists no credit card: ' + payOpts.join(','));
  ok(b.errors.length === 0, 'no errors (A5): ' + JSON.stringify(b.errors));

  // ---------- A6. sanitizer, restore ----------
  b = await open(base({ cardPayRound: 7, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' },
    { id: 'k1', name: 'A', currency: 'THB', kind: 'credit', limit: -5, statementDay: 0, dueDay: 32, payFrom: 'nope' },
    { id: 'k2', name: 'B', currency: 'THB', kind: 'credit', limit: 1e12, statementDay: 2.5, dueDay: '7', payFrom: 'k2' },
    { id: 'k3', name: 'C', currency: 'THB', kind: 'credit', limit: 99999.999, statementDay: 31, dueDay: 1, payFrom: 'main' }] }));
  ({ w, d } = b);
  let s = st(w);
  const k = id => s.accounts.find(a => a.id === id);
  ok(k('k1').kind === 'credit' && k('k1').limit === undefined && k('k1').statementDay === undefined && k('k1').dueDay === undefined && k('k1').payFrom === undefined, 'A6: bad card fields are dropped: ' + JSON.stringify(k('k1')));
  ok(k('k2').limit === undefined && k('k2').statementDay === undefined && k('k2').dueDay === 7 && k('k2').payFrom === undefined, 'A6: too big a limit, a half day, paying from itself: dropped; "7" → 7: ' + JSON.stringify(k('k2')));
  ok(k('k3').limit === 100000 && k('k3').statementDay === 31 && k('k3').dueDay === 1 && k('k3').payFrom === 'main' && s.cardPayRound === undefined, 'A6: good fields kept (limit rounded to 2 places), an old stored round-off choice is dropped: ' + JSON.stringify(k('k3')));
  b = await open(base({}));
  ({ w, d } = b);
  w.applyRestore(cardState({ cardPayRound: 10 }), 'replace'); await sleep(80);
  s = st(w);
  const rk = s.accounts.find(a => a.id === 'kc');
  ok(rk && rk.kind === 'credit' && rk.limit === 120000 && rk.statementDay === 25 && rk.dueDay === 18 && rk.payFrom === 'b2' && s.cardPayRound === undefined, 'A6: restore (replace) keeps the card and its settings: ' + JSON.stringify(rk));
  b = await open(base({ transactions: [tx('x1')] }));
  ({ w, d } = b);
  w.applyRestore(cardState({}), 'merge'); await sleep(80);
  const mk = st(w).accounts.find(a => a.id === 'kc');
  ok(mk && mk.kind === 'credit' && mk.limit === 120000 && mk.dueDay === 18, 'A6: restore (merge) adds the card with its settings: ' + JSON.stringify(mk));
  ok(b.errors.length === 0, 'no errors (A6): ' + JSON.stringify(b.errors));

  // ---------- A7. English ----------
  b = await open(cardState({ lang: 'en' }));
  ({ w, d } = b);
  h = homeTxt();
  ok(/Credit cards/.test(h) && /Owed ฿113\.75/.test(h) && /Limit left ฿113,838\.25/.test(h) && /Pay the card/.test(h) && !TH.test(h), 'A7: English Home card group, no Thai: ' + h);
  w.openCardPay('kc'); await sleep(30);
  ok(!TH.test(T(d.getElementById('cardPayModal'))), 'A7: English pay modal has no Thai: ' + (T(d.getElementById('cardPayModal')).match(/.{0,25}[ก-๛]+.{0,25}/) || [''])[0]);
  w.closeCardPay();
  b = await open(cardState({ lang: 'en' }), '2026-12-17');
  const en = cardNotes(b)[0];
  ok(en && /KTC payment due .+ • owed ฿113\.75/.test(en.title) && !TH.test(en.title + en.desc + en.action.label), 'A7: English reminder: ' + (en ? en.title + ' | ' + en.desc : 'none'));
  ok(b.errors.length === 0, 'no errors (A7): ' + JSON.stringify(b.errors));

  // ---------- B1. the questions, one at a time ----------
  const FOUR = () => [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'd1', name: 'Dime', currency: 'THB' }, { id: 's1', name: 'Save', currency: 'THB' }, { id: 'k1', name: 'KTC', currency: 'THB' }];
  b = await open(base({ accounts: FOUR() }));
  ({ w, d } = b);
  const box = () => d.getElementById('moneyStyleChoices');
  const click = async sel => { const el = d.querySelector(sel); if (el) el.click(); await sleep(20); return !!el; };
  const prog = () => T(d.getElementById('msProgress'));
  d.getElementById('moneyStyleOpenBtn').click(); await sleep(30);
  ok(modalOpen(d, 'moneyStyleModal') && prog() === 'ข้อ 1/4' && /เงินเดือนเข้าบัญชีเดียวกับที่ใช้จ่ายไหม\?/.test(T(box())) && !d.getElementById('msBackBtn') && !!d.getElementById('msSkipQBtn'), 'B1: Q1 first, "ข้อ 1/4", no Back yet: ' + T(box()).slice(0, 90));
  ok(d.querySelectorAll('[data-money-style]').length === 0 && d.querySelectorAll('[data-ms-q="q1"]').length === 2, 'B1: yes / no buttons replace the 3 fixed choices');
  await click('[data-ms-q="q1"][data-ms-v="no"]');
  ok(d.getElementById('msMainSel').value === 'main' && d.getElementById('msSalarySel').value === 'd1' && /กระเป๋าไหนใช้จ่ายเป็นหลัก\?/.test(T(box())) && /เงินเดือนเข้ากระเป๋าไหน\?/.test(T(box())), 'B1: "no": the main wallet and the salary wallet are asked');
  ok([...d.getElementById('msSalarySel').options].some(o => o.value === '__new' && /➕ สร้างกระเป๋าใหม่/.test(T(o))), 'B1: every wallet list has "➕ สร้างกระเป๋าใหม่"');
  await click('#msNextBtn');
  ok(prog() === 'ข้อ 2/4' && /มีบัญชีเงินออมหรือลงทุนไหม\?/.test(T(box())), 'B1: Q2: ' + prog());
  await click('[data-ms-q="q2"][data-ms-v="yes"]');
  setVal(w, d.querySelector('[data-ms-save="s1"]'), 'savings');
  await click('#msNextBtn');
  ok(prog() === 'ข้อ 3/4' && /พักเงินไว้ แล้วค่อยโอนมาใช้ทีละก้อนไหม\?/.test(T(box())), 'B1: Q3');
  await click('[data-ms-q="q3"][data-ms-v="yes"]');
  ok(d.getElementById('msHoldSel').value === 'd1' && d.getElementById('msTopupAmount').value === '1000', 'B1: Q3: the salary wallet parks the money, top-up 1,000 by default');
  await click('#msNextBtn');
  ok(prog() === 'ข้อ 4/4' && /ใช้บัตรเครดิตไหม\?/.test(T(box())), 'B1: Q4');
  await click('[data-ms-q="q4"][data-ms-v="yes"]');
  setVal(w, d.getElementById('msCardSel'), 'k1'); await sleep(20);
  setVal(w, d.getElementById('msCardLimit'), '120000', 'input'); setVal(w, d.getElementById('msCardDue'), '18', 'input');
  await click('#msBackBtn');
  ok(prog() === 'ข้อ 3/4' && d.getElementById('msHoldSel').value === 'd1', 'B1: Back keeps the answers');
  await click('#msNextBtn');
  ok(d.getElementById('msCardSel').value === 'k1' && d.getElementById('msCardLimit').value === '120000', 'B1: ... forward again too');
  await click('#msNextBtn');
  const sum = T(d.getElementById('msSummary'));
  ok(prog() === 'สรุป' && /💵 Cash = ใช้จ่าย \(หลัก\)/.test(sum) && /🅿️ Dime = พักเงิน, เงินเดือนเข้า, ปุ่มเติมเงิน ฿1,000\.00/.test(sum) && /🐷 Save = เงินออม/.test(sum) && /💳 KTC = บัตรเครดิต วงเงิน ฿120,000\.00 ครบกำหนดทุกวันที่ 18/.test(sum),
    'B1: the summary says what will be set: ' + sum);
  ok(st(w).accounts.every(a => !a.kind || a.kind === 'spend'), 'B1: nothing is set before "บันทึก"');
  await click('#msApplyBtn');
  s = st(w);
  const kk = id => (s.accounts.find(a => a.id === id) || {}).kind;
  ok(!modalOpen(d, 'moneyStyleModal') && kk('main') === 'spend' && kk('d1') === 'hold' && kk('s1') === 'savings' && kk('k1') === 'credit', 'B1: saved: the types: ' + s.accounts.map(a => a.id + ':' + a.kind).join(','));
  ok(s.defaultAccountId === 'main' && s.salaryAccountId === 'd1' && JSON.stringify(s.topup) === '{"from":"d1","to":"main","amount":1000}' && s.accounts.find(a => a.id === 'k1').limit === 120000 && s.accounts.find(a => a.id === 'k1').dueDay === 18 && s.moneyStyleAsked === true,
    'B1: saved: default, salary wallet, top-up, card limit and due day: ' + JSON.stringify(s.topup));
  ok(b.errors.length === 0, 'no errors (B1): ' + JSON.stringify(b.errors));

  // ---------- B2. cancel changes nothing; skip every question; a new wallet ----------
  b = await open(base({ accounts: FOUR() }));
  ({ w, d } = b);
  const before = JSON.stringify(st(w).accounts) + JSON.stringify(st(w).topup);
  w.openMoneyStyle(); await sleep(20);
  await click('[data-ms-q="q1"][data-ms-v="yes"]'); await click('#msNextBtn');
  await click('[data-ms-q="q2"][data-ms-v="yes"]'); setVal(w, d.querySelector('[data-ms-save="d1"]'), 'invest'); await click('#msNextBtn');
  await click('#msNextBtn'); await click('#msNextBtn');
  ok(/Dime = ลงทุน/.test(T(d.getElementById('msSummary'))), 'B2: summary before cancel: ' + T(d.getElementById('msSummary')));
  d.getElementById('moneyStyleSkipBtn').click(); await sleep(30);
  ok(!modalOpen(d, 'moneyStyleModal') && JSON.stringify(st(w).accounts) + JSON.stringify(st(w).topup) === before && T(d.getElementById('moneyStyleSkipBtn')) === 'ยกเลิก', 'B2: "ยกเลิก" changes nothing');
  w.openMoneyStyle(); await sleep(20);
  ok(prog() === 'ข้อ 1/4' && !d.querySelector('[data-ms-q][aria-pressed="true"]'), 'B2: opened again: starts fresh at question 1');
  for (let i = 0; i < 4; i++) await click('#msSkipQBtn');
  ok(prog() === 'สรุป' && /ไม่มีอะไรเปลี่ยน/.test(T(d.getElementById('msSummary'))), 'B2: every question skipped: "ไม่มีอะไรเปลี่ยน"');
  await click('#msBackBtn');
  await click('[data-ms-q="q4"][data-ms-v="yes"]');
  ok(d.getElementById('msCardSel').value === '__new' && !!d.getElementById('msCardName'), 'B2: no card yet: "สร้างกระเป๋าใหม่" chosen, a name box');
  setVal(w, d.getElementById('msCardName'), 'KBank Card', 'input');
  await click('#msNextBtn');
  ok(/💳 KBank Card = บัตรเครดิต \(สร้างใหม่\)/.test(T(d.getElementById('msSummary'))), 'B2: the new wallet is in the summary: ' + T(d.getElementById('msSummary')));
  await click('#msApplyBtn');
  s = st(w);
  const nk = s.accounts.find(a => a.name === 'KBank Card');
  ok(nk && nk.kind === 'credit' && nk.currency === 'THB' && s.accounts.length === 5 && s.accounts.filter(a => a.kind === 'spend' || !a.kind).length === 4, 'B2: saved: a new card wallet, the others unchanged: ' + JSON.stringify(nk));
  ok(b.errors.length === 0, 'no errors (B2): ' + JSON.stringify(b.errors));

  // ---------- B3. at least one spending wallet; shown once after the 2nd wallet ----------
  b = await open(base({ accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'd1', name: 'Dime', currency: 'THB' }] }));
  ({ w, d } = b);
  w.openMoneyStyle(); await sleep(20);
  await click('#msSkipQBtn');
  await click('[data-ms-q="q2"][data-ms-v="yes"]');
  setVal(w, d.querySelector('[data-ms-save="main"]'), 'savings'); setVal(w, d.querySelector('[data-ms-save="d1"]'), 'invest');
  await click('#msNextBtn'); await click('#msSkipQBtn'); await click('#msSkipQBtn');
  ok(!!d.getElementById('msSpendWarn') && /อย่างน้อย 1 ใบ/.test(T(d.getElementById('msSpendWarn'))), 'B3: no spending wallet left: a message on the summary');
  await click('#msApplyBtn');
  ok(modalOpen(d, 'moneyStyleModal') && st(w).accounts.every(a => !a.kind || a.kind === 'spend'), 'B3: "บันทึก" refuses, nothing changes');
  d.getElementById('moneyStyleSkipBtn').click(); await sleep(20);
  b = await open(base({ moneyStyleAsked: false }));
  ({ w, d } = b);
  d.getElementById('newAccountName').value = 'B'; fire(w, d.getElementById('addAccountForm'), 'submit');
  await sleep(700);
  ok(modalOpen(d, 'moneyStyleModal') && prog() === 'ข้อ 1/4', 'B3: adding the 2nd wallet opens the questions once');
  d.getElementById('moneyStyleSkipBtn').click(); await sleep(20);
  ok(st(w).moneyStyleAsked === true, 'B3: ... and not again (moneyStyleAsked)');
  ok(b.errors.length === 0, 'no errors (B3): ' + JSON.stringify(b.errors));

  // ---------- B4. English ----------
  b = await open(base({ lang: 'en', accounts: FOUR() }));
  ({ w, d } = b);
  w.openMoneyStyle(); await sleep(20);
  const mtxt = () => T(d.getElementById('moneyStyleModal'));
  const thaiBits = [];
  const chk = () => { const m = mtxt().match(/.{0,25}[\u0E01-\u0E3A\u0E40-\u0E5B]+.{0,25}/); if (m) thaiBits.push(prog() + ': ' + m[0]); };
  await click('[data-ms-q="q1"][data-ms-v="no"]'); chk(); await click('#msNextBtn');
  await click('[data-ms-q="q2"][data-ms-v="yes"]'); chk(); await click('#msNextBtn');
  await click('[data-ms-q="q3"][data-ms-v="yes"]'); chk(); await click('#msNextBtn');
  await click('[data-ms-q="q4"][data-ms-v="yes"]'); chk(); await click('#msNextBtn'); chk();
  ok(thaiBits.length === 0 && /Question|Summary/.test(mtxt()) && /Cancel/.test(mtxt()), 'B4: English labels on every step: ' + thaiBits.join(' || '));
  ok(/Cash = Spending \(default\)/.test(T(d.getElementById('msSummary'))), 'B4: English summary: ' + T(d.getElementById('msSummary')));
  ok(b.errors.length === 0, 'no errors (B4): ' + JSON.stringify(b.errors));

  console.log(`v200c: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v200b (one "ยอดเงินตอนนี้" row per wallet; the card's two ways to match the bank) ====================
async function part_v200b() {
const { boot, sleep } = require('./harness');
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', '..', 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const TH = /[\u0E01-\u0E3A\u0E40-\u0E5B]/;
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', simpleMode: false, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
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
const ACCS = () => [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'b2', name: 'Bank', currency: 'THB', opening: 1234.75 },
  { id: 'kc', name: 'KTC', currency: 'THB', kind: 'credit', limit: 120000, statementDay: 25, dueDay: 18, payFrom: 'b2' },
  { id: 'k2', name: 'Visa', currency: 'THB', kind: 'credit', reconcileBy: 'available' }, { id: 'kx', name: 'Mast', currency: 'THB', kind: 'credit', limit: 50000, reconcileBy: 'bogus' }];
const INST = () => [{ id: 'in1', title: 'TV', total: 7560, months: 10, dayOfMonth: 20, paidCount: 2, startDate: '2026-10-01', lastProcessedMonth: '2026-11', accountId: 'b2', cardId: 'kc' }];
const SWIPE = () => [tx('s1', { amount: 113.75, accountId: 'kc', accountName: 'KTC', note: 'ร้านกาแฟ' }), tx('inc', { type: 'income', tagId: 'salary', tagName: 'เงินเดือน', note: 'เงินเดือน', amount: 30000, date: '2026-12-01' })];
const state0 = o => base(Object.assign({ accounts: ACCS(), installments: INST(), transactions: SWIPE() }, o));

await (async () => {
  let b = await open(state0({}));
  let { w, d } = b;
  const acc = id => st(w).accounts.find(a => a.id === id);
  const body = () => T(d.getElementById('walletScreenBody'));
  const kick = async (id, v, by) => {
    d.querySelector('[data-reconcile="' + id + '"]').click(); await sleep(30);
    if (by) { const r = d.querySelector('[data-reconcile-by="' + by + '"]'); r.checked = true; fire(w, r, 'change'); await sleep(30); }
    const inp = d.getElementById('reconcileInput'); inp.value = v; fire(w, inp, 'input');
  };
  const save = async id => { d.querySelector('[data-reconcile-save="' + id + '"]').click(); await sleep(70); };

  // ---------- 1. a spending wallet: one row, balance now ----------
  w.openWalletScreen('b2');
  ok(!d.querySelector('[data-opening-open]') && !d.querySelector('[data-account-opening]') && !d.getElementById('walletOpeningInput') && !/ยอดยกมา/.test(body()), 'spend: the opening-amount row is gone');
  ok(/^🏦 ยอดเงินตอนนี้ ฿1,234\.75 ›$/.test(T(d.querySelector('[data-reconcile="b2"]'))), 'spend: one row "🏦 ยอดเงินตอนนี้ ฿1,234.75 ›": ' + T(d.querySelector('[data-reconcile="b2"]')));
  d.querySelector('[data-reconcile="b2"]').click(); await sleep(30);
  ok(!!d.getElementById('reconcileInput') && /ใส่ยอดที่เห็นในแอปธนาคาร/.test(T(d.querySelector('label[for="reconcileInput"]'))), 'spend: the row opens the input "ใส่ยอดที่เห็นในแอปธนาคาร"');
  const nTx = st(w).transactions.length, nInc = st(w).transactions.filter(t => t.type === 'income').length;
  d.getElementById('reconcileInput').value = '2000'; await save('b2');
  ok(acc('b2').opening === 2000 && st(w).transactions.length === nTx && st(w).transactions.filter(t => t.type === 'income').length === nInc, 'spend: the balance now 2,000 sets the opening amount (no entry, no income): ' + acc('b2').opening);
  ok(/฿2,000\.00/.test(T(d.querySelector('[data-reconcile="b2"]'))) && T(d.querySelector('[data-wallet-big]')) === '฿2,000.00', 'spend: the row and the big number show 2,000');
  w.closeWalletScreen(); w.openWalletScreen('main');
  d.querySelector('[data-reconcile="main"]').click(); await sleep(30);
  d.getElementById('reconcileInput').value = '30100'; await save('main');
  ok(acc('main').opening === 100 && T(d.querySelector('[data-wallet-big]')) === '฿30,100.00', 'spend: with entries (+30,000) typing 30,100 sets opening 100: ' + acc('main').opening);
  d.querySelector('[data-reconcile="main"]').click(); await sleep(30);
  d.getElementById('reconcileInput').value = 'abc'; await save('main');
  ok(!!d.getElementById('reconcileInput') && acc('main').opening === 100, 'spend: a non-number is refused');

  // ---------- 2. the add-wallet form ----------
  const lab = d.querySelector('label[for="newAccountOpening"]');
  ok(T(lab) === 'ยอดเงินตอนนี้ (ไม่ใส่ก็ได้)' && !/ยอดยกมา/.test(T(d.getElementById('addAccountForm'))), 'add form: the field reads "ยอดเงินตอนนี้ (ไม่ใส่ก็ได้)": ' + T(lab));
  d.getElementById('newAccountName').value = 'ใหม่'; d.getElementById('newAccountOpening').value = '750';
  fire(w, d.getElementById('addAccountForm'), 'submit'); await sleep(70);
  const made = st(w).accounts.find(a => a.name === 'ใหม่');
  ok(made && made.opening === 750 && /฿750\.00/.test(T(d.querySelector('[data-wallet-sub="' + made.id + '"]'))), 'add form: a new wallet starts with that balance now: ' + JSON.stringify(made));
  d.getElementById('newAccountName').value = 'ว่าง'; fire(w, d.getElementById('addAccountForm'), 'submit'); await sleep(70);
  ok(st(w).accounts.find(a => a.name === 'ว่าง') && !('opening' in st(w).accounts.find(a => a.name === 'ว่าง')), 'add form: left empty, no opening amount');
  const ms = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'js', 'features', '11_tags_accounts.js'), 'utf8');
  ok(!/msOpening|ถามยอดยกมา/.test(ms), 'money-style questions do not ask an opening amount');

  // ---------- 3. a credit card with a limit: by limit left ----------
  w.closeWalletScreen(); w.openWalletScreen('kc');
  ok(/^🏦 ปรับยอดให้ตรงกับธนาคาร ค้างชำระ ฿113\.75 ›$/.test(T(d.querySelector('[data-reconcile="kc"]'))), 'card: the row reads "🏦 ปรับยอดให้ตรงกับธนาคาร" with the owed amount: ' + T(d.querySelector('[data-reconcile="kc"]')));
  d.querySelector('[data-reconcile="kc"]').click(); await sleep(30);
  const rA = d.querySelector('[data-reconcile-by="available"]'), rO = d.querySelector('[data-reconcile-by="owed"]');
  ok(rA && rO && rA.checked && !rO.checked && !rA.disabled && /วงเงินคงเหลือ/.test(T(rA.parentElement)) && /ยอดค้างชำระ/.test(T(rO.parentElement)), 'card: two choices, "วงเงินคงเหลือ" is the default when a limit is set');
  const inp = d.getElementById('reconcileInput'); inp.value = '113988'; fire(w, inp, 'input');
  const pv = () => T(d.querySelector('[data-reconcile-preview]'));
  ok(/^ใช้วงเงินไปแล้ว 6,012 \(120,000 − 113,988\) − ผ่อนที่ยังไม่ตัดงวด 6,048 = จ่ายเกิน ฿36\.00$/.test(pv()), 'card: live preview: ' + pv());
  const n1 = st(w).transactions.length;
  await save('kc');
  ok(acc('kc').opening === 149.75 && acc('kc').reconcileBy === 'available' && st(w).transactions.length === n1, 'card: available 113,988 → overpaid 36.00: opening 149.75: ' + JSON.stringify(acc('kc')));
  ok(T(d.querySelector('[data-wallet-hero-label]')) === 'จ่ายเกิน' && T(d.querySelector('[data-wallet-big]')) === '฿36.00' && /จ่ายเกิน ฿36\.00/.test(T(d.querySelector('[data-reconcile="kc"]'))) && /จ่ายเกิน ฿36\.00/.test(T(d.getElementById('toastMessage'))), 'card: the page and the toast say overpaid 36.00: ' + T(d.getElementById('toastMessage')));

  // ---------- 4. by amount owed, remembered choice ----------
  await kick('kc', '113.75', 'owed');
  ok(/^= ค้างชำระ ฿113\.75$/.test(pv()) && /ยอดค้างชำระ/.test(T(d.querySelector('label[for="reconcileInput"]'))), 'card: owed preview: ' + pv());
  await save('kc');
  ok(!('opening' in acc('kc')) && acc('kc').reconcileBy === 'owed' && T(d.querySelector('[data-wallet-big]')) === '฿113.75' && T(d.querySelector('[data-wallet-hero-label]')) === 'ค้างชำระ', 'card: owed 113.75 → balance −113.75 (opening back to none), choice "owed" kept: ' + JSON.stringify(acc('kc')));
  d.querySelector('[data-reconcile="kc"]').click(); await sleep(30);
  ok(d.querySelector('[data-reconcile-by="owed"]').checked && !d.querySelector('[data-reconcile-by="available"]').checked, 'card: the next time the last choice is selected');
  w.closeWalletScreen();
  // invalid input is refused and nothing changes
  b = await open(state0({})); ({ w, d } = b);
  w.openWalletScreen('kc');
  for (const [by, v] of [['owed', '-5'], ['owed', '1000000000'], ['owed', ''], ['owed', 'abc'], ['available', '240001'], ['available', '-1'], ['available', '']]) {
    await kick('kc', v, by); await save('kc');
    ok(!!d.getElementById('reconcileInput') && !('opening' in acc('kc')) && !('reconcileBy' in acc('kc')), 'card: ' + by + ' "' + v + '" is refused, nothing saved: ' + JSON.stringify(acc('kc')));
    ok(pv() === '', 'card: no preview for "' + v + '"');
    d.querySelector('[data-wallet-panel-close="kc"]').click(); await sleep(20);
  }
  await kick('kc', '240000', 'available'); await save('kc');
  ok(acc('kc').reconcileBy === 'available' && !d.getElementById('reconcileInput'), 'card: limit left = 2 × limit is accepted');

  // ---------- 5. a card without a limit ----------
  w.closeWalletScreen(); w.openWalletScreen('k2');
  d.querySelector('[data-reconcile="k2"]').click(); await sleep(30);
  const nA = d.querySelector('[data-reconcile-by="available"]');
  ok(nA.disabled && !nA.checked && d.querySelector('[data-reconcile-by="owed"]').checked && /ตั้งวงเงินก่อน/.test(T(nA.parentElement)), 'no limit: "วงเงินคงเหลือ" is disabled with "ตั้งวงเงินก่อน", "ยอดค้างชำระ" is chosen (even if "available" was saved)');
  d.getElementById('reconcileInput').value = '300'; fire(w, d.getElementById('reconcileInput'), 'input'); await save('k2');
  ok(acc('k2').opening === -300 && acc('k2').reconcileBy === 'owed' && T(d.querySelector('[data-wallet-big]')) === '฿300.00', 'no limit: owed 300 → opening −300');
  w.closeWalletScreen(); w.openWalletScreen('kx');
  d.querySelector('[data-reconcile="kx"]').click(); await sleep(30);
  ok(d.querySelector('[data-reconcile-by="available"]').checked && !('reconcileBy' in acc('kx')), 'a bad saved choice is dropped: the default applies');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  // ---------- 6. English ----------
  b = await open(state0({ lang: 'en' })); ({ w, d } = b);
  w.openWalletScreen('b2');
  ok(/^🏦 Balance now ฿1,234\.75 ›$/.test(T(d.querySelector('[data-reconcile="b2"]'))), 'English: the row reads "Balance now": ' + T(d.querySelector('[data-reconcile="b2"]')));
  d.querySelector('[data-reconcile="b2"]').click(); await sleep(30);
  ok(/Type the balance you see in your bank app/.test(body()) && !TH.test(body()), 'English: spend panel has no Thai');
  w.closeWalletScreen(); w.openWalletScreen('kc');
  d.querySelector('[data-reconcile="kc"]').click(); await sleep(30);
  d.getElementById('reconcileInput').value = '113988'; fire(w, d.getElementById('reconcileInput'), 'input');
  ok(!TH.test(body()) && /Limit left/.test(body()) && /Amount owed/.test(body()) && /Limit used 6,012 \(120,000 − 113,988\) − installments not posted yet 6,048 = overpaid ฿36\.00/.test(body()), 'English: card panel and preview: ' + body().slice(0, 300));
  w.closeWalletScreen(); w.openWalletScreen('k2');
  d.querySelector('[data-reconcile="k2"]').click(); await sleep(30);
  ok(!TH.test(body()) && /Set the limit first/.test(body()), 'English: "Set the limit first"');
  ok(!!d.getElementById('addAccountForm') && T(d.querySelector('label[for="newAccountOpening"]')) === 'Balance now (optional)', 'English: the add-wallet field reads "Balance now (optional)": ' + T(d.querySelector('label[for="newAccountOpening"]')));
  w.openManual(); await sleep(30);
  ok(/Balance now/.test(T(d.getElementById('manualBody'))) && /limit left/.test(T(d.getElementById('manualBody'))) && /check the installments/.test(T(d.getElementById('manualBody'))), 'English manual explains balance now and the card\'s two ways');
  w.closeManual();
  b = await open(state0({})); ({ w, d } = b);
  w.openManual(); await sleep(30);
  ok(/ยอดเงินตอนนี้/.test(T(d.getElementById('manualBody'))) && /วงเงินคงเหลือ/.test(T(d.getElementById('manualBody'))) && /ตรวจรายการผ่อนในแอป/.test(T(d.getElementById('manualBody'))), 'Thai manual explains ยอดเงินตอนนี้ and the card\'s two ways');
  ok(b.errors.length === 0, 'no errors (manual): ' + JSON.stringify(b.errors));

  console.log(`v200b: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v200w (Settings → wallets: one row per wallet + the wallet page) ====================
async function part_v200w() {
// The list (label, ⭐ badge, type • balance, card owed / overpaid, other currency, privacy), a tap opens the wallet page, and every
// setting on the page: name, type, default switch, bank match, opening amount, card settings, delete; Back / Escape / phone Back close it.
const { boot, sleep } = require('./harness');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const TH = /[\u0E01-\u0E3A\u0E40-\u0E5B]/;
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
const setVal = (w, el, v) => { el.value = v; fire(w, el, 'input'); fire(w, el, 'change'); };
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = o => Object.assign({ id: 'x' + Math.random().toString(36).slice(2, 8), date: '2026-12-10', note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const base = o => Object.assign({ schemaVersion: 7, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, budget: { amount: 5000, startDay: 10, mode: 'cycleDay', weekendRollback: true } }, o);
async function open(state, day) {
  const b = boot(FILE, { beforeParse: freeze(day || '2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(450);
  b.d.getElementById('paycheckPromptModal').style.display = 'none';
  return b;
}
const WAL = () => [
  { id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB', opening: 5000 },
  { id: 'sv', name: 'ออม', currency: 'THB', kind: 'savings', opening: 12000 },
  { id: 'us', name: 'Dollar', currency: 'USD', opening: 100 },
  { id: 'kc', name: 'KTC', currency: 'THB', kind: 'credit', limit: 120000, statementDay: 25, dueDay: 18, payFrom: 'main' },
  { id: 'k2', name: 'Visa', currency: 'THB', kind: 'credit', opening: 200 }];
const TXS = () => [tx({ id: 'e1', amount: 65.49 }), tx({ id: 'e2', amount: 113.75, accountId: 'kc', accountName: 'KTC' })];
const pageShown = d => d.getElementById('walletScreen').style.display === 'block';
const openRow = (d, id) => d.querySelector('[data-wallet-open="' + id + '"]').click();

await (async () => {
  // ---------- 1. the list: one row per wallet ----------
  let b = await open(base({ accounts: WAL(), transactions: TXS() }));
  let { w, d } = b;
  const rows = [...d.querySelectorAll('#accountListContainer [data-wallet-row]')];
  ok(rows.length === 5 && rows.every(r => r.tagName === 'BUTTON' && /min-h-\[56px\]/.test(r.className) && /›/.test(T(r))), 'list: 5 wallets, each one button row (≥ 56 px) with a ›');
  ok(!d.querySelector('#accountListContainer [data-wallet-rename], #accountListContainer [data-reconcile], #accountListContainer [data-opening-open], #accountListContainer select, #accountListContainer [data-remove-account]'), 'list: no per-wallet buttons or selectors any more');
  const sub = id => T(d.querySelector('[data-wallet-sub="' + id + '"]'));
  ok(T(d.querySelector('[data-wallet-name="main"]')) === '💵 บัญชีหลัก (เงินสด)' && !/(\p{Extended_Pictographic})\uFE0F?\s*\1/u.test(T(rows[0])), 'list: line 1 is the label, one emoji only: ' + T(rows[0]));
  ok(sub('main') === 'ใช้จ่าย • ฿4,934.51', 'list: line 2 = type • balance (5,000 − 65.49): ' + sub('main'));
  ok(sub('sv') === 'เงินออม • ฿12,000.00' && T(d.querySelector('[data-wallet-name="sv"]')) === '🐷 ออม', 'list: savings wallet: ' + sub('sv'));
  ok(/^ใช้จ่าย • /.test(sub('us')) && /100\.00/.test(sub('us')) && !/฿/.test(sub('us')), 'list: another currency is shown in its own currency: ' + sub('us'));
  ok(sub('kc') === 'บัตรเครดิต • ค้างชำระ ฿113.75' && sub('k2') === 'บัตรเครดิต • จ่ายเกิน ฿200.00', 'list: a card says owed / overpaid: ' + sub('kc') + ' | ' + sub('k2'));
  ok(d.querySelectorAll('.wallet-default-badge').length === 1 && !!d.querySelector('[data-wallet-default="main"]') && /⭐ หลัก/.test(T(d.querySelector('[data-wallet-default="main"]'))), 'list: the ⭐ หลัก badge sits on the default wallet only');
  ok(!!d.getElementById('addAccountToggleBtn') && /\+ เพิ่มกระเป๋า/.test(T(d.getElementById('addAccountToggleBtn'))) && d.getElementById('addAccountForm').style.display === 'none', 'list: "+ เพิ่มกระเป๋า" with the add form folded');
  d.getElementById('addAccountToggleBtn').click(); await sleep(20);
  ok(d.getElementById('addAccountForm').style.display !== 'none' && d.getElementById('addAccountToggleBtn').getAttribute('aria-expanded') === 'true', 'list: the button unfolds the add form');
  d.getElementById('newAccountName').value = 'ใหม่'; fire(w, d.getElementById('addAccountForm'), 'submit'); await sleep(60);
  ok(st(w).accounts.length === 6 && d.getElementById('addAccountForm').style.display === 'none' && !!d.querySelector('[data-wallet-open="' + st(w).accounts[5].id + '"]'), 'list: adding a wallet works and folds the form; the new row is there');
  const order = [...d.querySelectorAll('#settingsSummary-accounts, #moneyStyleOpenBtn, #topupSettingsBox')].length;
  ok(order === 3 && /ตั้งค่าตามการใช้เงินของฉัน/.test(T(d.getElementById('moneyStyleOpenBtn'))), 'list: top-up settings and "🧭 ตั้งค่าตามการใช้เงินของฉัน" are still there');
  ok(b.errors.length === 0, 'no errors (list): ' + JSON.stringify(b.errors));

  // privacy and a single wallet
  b = await open(base({ accounts: WAL(), transactions: TXS(), privacyMode: true }));
  ({ w, d } = b);
  const ptxt = [...d.querySelectorAll('#accountListContainer [data-wallet-row]')].map(T).join(' | ');
  ok(/•••/.test(ptxt) && !/\d{2,}\.\d\d/.test(ptxt), 'privacy: the list hides every amount: ' + ptxt);
  openRow(d, 'kc');
  ok(T(d.querySelector('[data-wallet-big]')) === '•••' && /•••/.test(T(d.querySelector('[data-wallet-limit-left]'))) && !/\d{2,}\.\d\d/.test(T(d.querySelector('[data-wallet-hero]'))), 'privacy: the big balance and the limit left are hidden: ' + T(d.querySelector('[data-wallet-hero]')));
  b = await open(base({}));
  ({ w, d } = b);
  ok(d.querySelectorAll('#accountListContainer [data-wallet-row]').length === 1 && !d.querySelector('#accountListContainer .wallet-default-badge'), 'one wallet: a row and no badge');
  openRow(d, 'main');
  ok(pageShown(d) && !d.querySelector('[data-remove-account]') && !!d.querySelector('[data-wallet-make-default="main"]').checked, 'one wallet: its page has no delete button; the default switch is on');
  ok(b.errors.length === 0, 'no errors (single): ' + JSON.stringify(b.errors));

  // ---------- 2. tap opens the page ----------
  b = await open(base({ accounts: WAL(), transactions: TXS() }));
  ({ w, d } = b);
  ok(!pageShown(d), 'page: closed at the start');
  openRow(d, 'main');
  const body = () => T(d.getElementById('walletScreenBody'));
  ok(pageShown(d) && T(d.getElementById('walletScreenTitle')) === '💵 บัญชีหลัก (เงินสด)' && T(d.getElementById('walletScreenBackBtn')) === '‹ กลับ', 'page: opens full screen, "‹ กลับ" + the wallet label: ' + T(d.getElementById('walletScreenTitle')));
  ok(T(d.querySelector('[data-wallet-hero-label]')) === 'ยอดตอนนี้' && T(d.querySelector('[data-wallet-big]')) === '฿4,934.51', 'page: big "ยอดตอนนี้ ฿4,934.51": ' + T(d.querySelector('[data-wallet-hero]')));
  ok(/ข้อมูล/.test(body()) && /ยอดเงิน/.test(body()) && /ชื่อ/.test(T(d.querySelector('[data-wallet-rename="main"]'))) && /ประเภท/.test(T(d.querySelector('[data-kind-open="main"]'))) && /กระเป๋าหลัก/.test(body()) && /สกุลเงิน/.test(body()) && T(d.querySelector('[data-wallet-currency]')) === 'THB', 'page: sections ข้อมูล / ยอดเงิน with name, type, default, currency (read-only)');
  ok(/^🏦 ยอดเงินตอนนี้ ฿4,934\.51 ›$/.test(T(d.querySelector('[data-reconcile="main"]'))) && !d.querySelector('[data-opening-open]') && !d.querySelector('[data-account-opening]') && !/💼|ยอดยกมา/.test(body()), 'page: one 🏦 row shows the current balance, no 💼 opening row: ' + T(d.querySelector('[data-reconcile="main"]')));
  ok(!d.querySelector('[data-wallet-card-section]') && /🗑️ ลบกระเป๋านี้/.test(T(d.querySelector('[data-remove-account="main"]'))) && /rose/.test(d.querySelector('[data-remove-account="main"]').className), 'page: a spend wallet has no card section; the red delete button is at the end');
  ok(w.xpBusyDialog() === true, 'page: the level-up pop-up waits while the page is open');
  ok(/\['walletScreen'/.test(fs.readFileSync(path.join(ROOT, 'frontend', 'js', 'features', '26_manual.js'), 'utf8')) && /'walletScreen'/.test(fs.readFileSync(path.join(ROOT, 'frontend', 'js', 'features', '22b_xp_ui.js'), 'utf8')), 'page: listed in BACK_LAYERS and in the level-up busy list');
  // switch to the card's page (the list stays reachable in jsdom)
  openRow(d, 'kc');
  ok(T(d.querySelector('[data-wallet-hero-label]')) === 'ค้างชำระ' && T(d.querySelector('[data-wallet-big]')) === '฿113.75' && /วงเงินคงเหลือ ฿119,886\.25 \/ ฿120,000\.00/.test(T(d.querySelector('[data-wallet-limit-left]'))), 'card page: ค้างชำระ + limit left: ' + T(d.querySelector('[data-wallet-hero]')));
  ok(!!d.querySelector('[data-wallet-card-section]') && d.getElementById('cardLimitInput').value === '120000' && d.getElementById('cardStatementDayInput').value === '25' && d.getElementById('cardDueDayInput').value === '18' && d.getElementById('cardPayFromSelect').value === 'main' && /รอบบัตรนี้/.test(T(d.getElementById('cardCycleText'))) && /💳 ชำระบัตร/.test(T(d.querySelector('[data-wallet-card-pay="kc"]'))), 'card page: limit, statement day, due day, pay-from, the cycle line and 💳 ชำระบัตร');
  openRow(d, 'k2');
  ok(T(d.querySelector('[data-wallet-hero-label]')) === 'จ่ายเกิน' && T(d.querySelector('[data-wallet-big]')) === '฿200.00', 'card page: overpaid: ' + T(d.querySelector('[data-wallet-hero]')));
  openRow(d, 'us');
  ok(/100\.00/.test(T(d.querySelector('[data-wallet-big]'))) && !/฿/.test(T(d.querySelector('[data-wallet-big]'))) && T(d.querySelector('[data-wallet-currency]')) === 'USD', 'page: another currency shows in its currency: ' + T(d.querySelector('[data-wallet-big]')));

  // ---------- 3. settings on the page ----------
  // rename (inline: tap, edit, save / cancel)
  openRow(d, 'main');
  d.querySelector('[data-wallet-rename="main"]').click(); await sleep(30);
  const ri = d.getElementById('walletRenameInput');
  ok(!!ri && ri.value === '💵 บัญชีหลัก (เงินสด)' && d.activeElement === ri, 'rename: tapping the name opens an input with the current name (focused)');
  fire(w, ri, 'input'); ri.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await sleep(30);
  ok(!d.getElementById('walletRenameInput') && pageShown(d), 'rename: Escape closes only the edit box, the page stays');
  d.querySelector('[data-wallet-rename="main"]').click(); await sleep(30);
  d.querySelector('[data-wallet-panel-close="main"]').click(); await sleep(30);
  ok(!d.getElementById('walletRenameInput') && st(w).accounts[0].name === '💵 บัญชีหลัก (เงินสด)', 'rename: cancel changes nothing');
  d.querySelector('[data-wallet-rename="main"]').click(); await sleep(30);
  d.getElementById('walletRenameInput').value = '  เงินสด  '; d.querySelector('[data-wallet-rename-save="main"]').click(); await sleep(80);
  ok(st(w).accounts[0].name === 'เงินสด' && st(w).transactions.find(t => t.id === 'e1').accountName === 'เงินสด' && T(d.getElementById('walletScreenTitle')) === '💵 เงินสด' && T(d.querySelector('[data-wallet-name="main"]')) === '💵 เงินสด' && /เงินสด/.test(T(d.querySelector('[data-wallet-rename="main"]'))), 'rename: saved; the title, the list and the name row follow: ' + T(d.getElementById('walletScreenTitle')));
  // type: one hint each, chosen with a tap
  d.querySelector('[data-kind-open="main"]').click(); await sleep(20);
  const kopts = [...d.querySelectorAll('[data-kind-panel="main"] [data-kind-set]')];
  ok(kopts.length === 5 && kopts.every(x => x.querySelectorAll('span').length === 2 && T(x.querySelectorAll('span')[1]).length > 10) && kopts.find(x => x.getAttribute('aria-pressed') === 'true').getAttribute('data-kind-set') === 'spend', 'type: 5 types with a one-line hint each, the current one marked: ' + kopts.map(T).join(' | '));
  d.querySelector('[data-kind-set="hold"]').click(); await sleep(60);
  ok(st(w).accounts[0].kind === 'hold' && /พักเงิน/.test(T(d.querySelector('[data-kind-open="main"]'))) && sub('main') === 'พักเงิน • ฿4,934.51', 'type: spend → hold (same group: no question); the list follows: ' + sub('main'));
  d.querySelector('[data-kind-open="main"]').click(); await sleep(20);
  ok(!!d.querySelector('[data-kind-set="spend"]'), 'type: the chooser opens again');
  d.querySelector('[data-kind-set="spend"]').click(); await sleep(60);
  ok(st(w).accounts[0].kind === 'spend' || st(w).accounts[0].kind === undefined, 'type: back to spend');
  // default switch
  openRow(d, 'sv');
  ok(!d.querySelector('[data-wallet-make-default="sv"]').checked && !/เลือกกระเป๋าอื่นเป็นหลักแทน/.test(body()), 'default: another wallet\'s switch is off');
  d.querySelector('[data-wallet-make-default="sv"]').click(); await sleep(60);
  ok(st(w).defaultAccountId === 'sv' && d.querySelector('[data-wallet-make-default="sv"]').checked && !!d.querySelector('[data-wallet-default="sv"]') && !d.querySelector('[data-wallet-default="main"]') && /เลือกกระเป๋าอื่นเป็นหลักแทน/.test(body()), 'default: switching on makes it the default; the badge moves; the note shows');
  d.querySelector('[data-wallet-make-default="sv"]').click(); await sleep(60);
  ok(st(w).defaultAccountId === 'sv' && d.querySelector('[data-wallet-make-default="sv"]').checked && /เลือกกระเป๋าอื่นเป็นหลักแทน/.test(T(d.getElementById('toastMessage'))), 'default: the default cannot be switched off, it says "เลือกกระเป๋าอื่นเป็นหลักแทน"');
  // bank match
  openRow(d, 'main');
  d.querySelector('[data-reconcile="main"]').click(); await sleep(30);
  ok(!!d.getElementById('reconcileInput') && /ใส่ยอดที่เห็นในแอปธนาคาร/.test(T(d.querySelector('label[for="reconcileInput"]'))) && /฿4,934\.51/.test(T(d.querySelector('[data-reconcile="main"]'))), 'bank: the row shows the balance now and opens the input');
  d.getElementById('reconcileInput').value = '6000'; d.querySelector('[data-reconcile-save="main"]').click(); await sleep(80);
  ok(st(w).accounts[0].opening === 6065.49 && !d.getElementById('reconcileInput') && T(d.querySelector('[data-wallet-big]')) === '฿6,000.00' && sub('main') === 'ใช้จ่าย • ฿6,000.00' && /฿6,000\.00/.test(T(d.querySelector('[data-reconcile="main"]'))) && !d.querySelector('[data-opening-open]'), 'bank: the difference goes into the opening amount; the page and the list show 6,000: ' + T(d.querySelector('[data-wallet-big]')));
  d.querySelector('[data-reconcile="main"]').click(); await sleep(30);
  d.getElementById('reconcileInput').value = '934.51'; d.querySelector('[data-reconcile-save="main"]').click(); await sleep(60);
  ok(st(w).accounts[0].opening === 1000 && T(d.querySelector('[data-wallet-big]')) === '฿934.51', 'bank: typing again sets the opening amount again (1,000 − 65.49): ' + T(d.querySelector('[data-wallet-big]')));
  // card settings
  openRow(d, 'kc');
  setVal(w, d.getElementById('cardDueDayInput'), '32'); d.querySelector('[data-card-save="kc"]').click(); await sleep(30);
  ok(st(w).accounts.find(a => a.id === 'kc').dueDay === 18, 'card: a due day of 32 is refused');
  openRow(d, 'kc');
  setVal(w, d.getElementById('cardLimitInput'), '50000'); setVal(w, d.getElementById('cardDueDayInput'), '5'); setVal(w, d.getElementById('cardStatementDayInput'), '');
  d.querySelector('[data-card-save="kc"]').click(); await sleep(60);
  const kc = st(w).accounts.find(a => a.id === 'kc');
  ok(kc.limit === 50000 && kc.dueDay === 5 && kc.statementDay === undefined && pageShown(d) && d.getElementById('cardLimitInput').value === '50000' && /วงเงินคงเหลือ ฿49,886\.25/.test(T(d.querySelector('[data-wallet-limit-left]'))), 'card: saved; the page stays open and shows the new limit left: ' + JSON.stringify(kc));
  d.querySelector('[data-wallet-card-pay="kc"]').click(); await sleep(40);
  ok(d.getElementById('cardPayModal').style.display === 'flex' && /KTC/.test(T(d.getElementById('cardPayTitle'))), 'card: "💳 ชำระบัตร" opens the pay pop-up');
  d.getElementById('cardPayAmount').value = '13.75'; fire(w, d.getElementById('cardPayAmount'), 'input');
  d.getElementById('cardPaySaveBtn').click(); await sleep(80);
  ok(T(d.querySelector('[data-wallet-big]')) === '฿100.00' && sub('kc') === 'บัตรเครดิต • ค้างชำระ ฿100.00' && pageShown(d), 'card: after paying, the page and the list show the new owed amount: ' + T(d.querySelector('[data-wallet-big]')));
  // delete: no entries → confirm, page closes
  openRow(d, 'k2');
  d.querySelector('[data-remove-account="k2"]').click(); await sleep(60);
  ok(d.getElementById('actionConfirmModal').style.display === 'flex' && st(w).accounts.some(a => a.id === 'k2'), 'delete: asks first');
  const delB = [...d.querySelectorAll('#actionConfirmModal button')].find(x => /ลบกระเป๋า/.test(T(x)));
  if (delB) delB.click(); await sleep(80);
  ok(!st(w).accounts.some(a => a.id === 'k2') && !pageShown(d) && !d.querySelector('[data-wallet-open="k2"]'), 'delete: the wallet is gone and the page closes back to the list');
  // delete with entries: the move pop-up, then the page closes
  openRow(d, 'kc');
  d.querySelector('[data-remove-account="kc"]').click(); await sleep(60);
  ok(d.getElementById('walletMoveModal').style.display === 'flex' && pageShown(d), 'delete: a wallet with entries opens the move pop-up over the page');
  d.getElementById('walletMoveOkBtn').click(); await sleep(80);
  ok(!st(w).accounts.some(a => a.id === 'kc') && !pageShown(d), 'delete: after moving the entries the page closes');
  ok(b.errors.length === 0, 'no errors (page): ' + JSON.stringify(b.errors));

  // ---------- 4. closing: Back button, Escape, the phone's Back ----------
  b = await open(base({ accounts: WAL(), transactions: TXS() }));
  ({ w, d } = b);
  openRow(d, 'sv');
  d.getElementById('walletScreenBackBtn').click(); await sleep(30);
  ok(!pageShown(d), 'close: the "‹ กลับ" button');
  openRow(d, 'sv');
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await sleep(30);
  ok(!pageShown(d), 'close: Escape');
  openRow(d, 'sv');
  w.dispatchEvent(new w.PopStateEvent('popstate', { state: null })); await sleep(40);
  ok(!pageShown(d), 'close: the phone\'s Back button (popstate)');
  openRow(d, 'sv');
  d.querySelector('[data-wallet-rename="sv"]').click(); await sleep(20);
  d.querySelector('[data-kind-open="sv"]').click(); await sleep(20);
  d.getElementById('walletScreenBackBtn').click(); openRow(d, 'sv');
  ok(!d.getElementById('walletRenameInput') && !d.querySelector('[data-kind-panel]'), 'close: opening a page again starts with every edit box closed');
  // a confirm over the page closes first (Escape cancels it, the page stays)
  d.querySelector('[data-kind-open="sv"]').click(); await sleep(20);
  d.querySelector('[data-kind-set="spend"]').click(); await sleep(60); // the savings wallet has no entries: changes at once
  ok(pageShown(d) && st(w).accounts.find(a => a.id === 'sv').kind === 'spend', 'type: savings → spend changes at once when the wallet has no older entries');
  ok(b.errors.length === 0, 'no errors (close): ' + JSON.stringify(b.errors));

  // ---------- 5. English ----------
  const ENW = () => [{ id: 'main', name: 'Cash', currency: 'THB', opening: 5000 }, { id: 'sv', name: 'Piggy', currency: 'THB', kind: 'savings', opening: 12000 },
    { id: 'kc', name: 'KTC', currency: 'THB', kind: 'credit', limit: 120000, statementDay: 25, dueDay: 18, payFrom: 'main' }];
  b = await open(base({ lang: 'en', accounts: ENW(), transactions: [tx({ id: 'e1', amount: 65.49 }), tx({ id: 'e2', amount: 113.75, accountId: 'kc', accountName: 'KTC' })] }));
  ({ w, d } = b);
  const listEn = T(d.getElementById('accountListContainer'));
  ok(!TH.test(listEn) && /Spending • ฿4,934\.51/.test(listEn) && /Savings • ฿12,000\.00/.test(listEn) && /Credit card • Owed ฿113\.75/.test(listEn) && /⭐ Default/.test(listEn) && /\+ Add wallet/.test(T(d.getElementById('addAccountToggleBtn'))) && /Set up by how I use my money/.test(T(d.getElementById('moneyStyleOpenBtn'))), 'English list: ' + listEn);
  openRow(d, 'kc');
  d.querySelector('[data-kind-open="kc"]').click(); await sleep(20);
  const enPage = T(d.getElementById('walletScreenBody')) + ' | ' + T(d.getElementById('walletScreenBackBtn')) + ' | ' + T(d.getElementById('walletScreenTitle'));
  ok(!TH.test(enPage) && /Owed/.test(enPage) && /Limit left/.test(enPage) && /Details/.test(enPage) && /Balance/.test(enPage) && /Credit card/.test(enPage) && /Pay the card/.test(enPage) && /Delete this wallet/.test(enPage) && /‹ Back/.test(enPage) && /Default wallet/.test(enPage) && /Match the bank/.test(enPage) && !/Opening amount/.test(enPage), 'English wallet page has no Thai: ' + ((enPage.match(/.{0,25}[ก-๛]+.{0,25}/) || [''])[0] || enPage.slice(0, 120)));
  openRow(d, 'main');
  d.querySelector('[data-wallet-rename="main"]').click(); d.querySelector('[data-reconcile="main"]').click(); await sleep(20);
  ok(!TH.test(T(d.getElementById('walletScreenBody'))), 'English: the reconcile panel has no Thai');
  ok(/Balance now/.test(T(d.querySelector('[data-reconcile="main"]'))) && /Type the balance you see in your bank app/.test(T(d.getElementById('walletScreenBody'))), 'English: the row reads "Balance now", the panel asks for the bank app balance');
  d.querySelector('[data-wallet-rename="main"]').click(); await sleep(20);
  ok(!TH.test(T(d.getElementById('walletScreenBody'))), 'English: the rename panel has no Thai');
  w.openManual(); await sleep(30);
  ok(/Tap a wallet to see and set it up/.test(T(d.getElementById('manualBody'))), 'English manual: "Tap a wallet to see and set it up"');
  w.closeManual();
  b = await open(base({}));
  ({ w, d } = b);
  w.openManual(); await sleep(30);
  ok(/แตะกระเป๋าเพื่อดูและตั้งค่า/.test(T(d.getElementById('manualBody'))) && !/ปุ่ม 💳 ตั้งค่าบัตร|ในแถวของกระเป๋า|แตะ × ที่ชื่อบัญชี/.test(T(d.getElementById('manualBody'))), 'Thai manual: "แตะกระเป๋าเพื่อดูและตั้งค่า", no old button hints');
  ok(b.errors.length === 0, 'no errors (English): ' + JSON.stringify(b.errors));

  console.log(`v200w: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v200p (Home entry card: the "จ่ายจาก" wallet picker) ====================
async function part_v200p() {
// The wallet select moved onto the card (same id): shown with 2+ payable wallets (simple mode too), only spending wallets and
// credit cards for an ordinary entry, every wallet for a transfer, a non-payable choice falls back, the default wallet is pre-selected.
const { boot, sleep } = require('./harness');
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', '..', 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 7, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, budget: { amount: 5000, startDay: 10, mode: 'cycleDay', weekendRollback: true } }, o);
async function open(state) {
  const b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(450);
  b.d.getElementById('paycheckPromptModal').style.display = 'none';
  return b;
}
const WAL = () => [
  { id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB', opening: 5000 },
  { id: 'sv', name: 'ออม', currency: 'THB', kind: 'savings', opening: 12000 },
  { id: 'hd', name: 'เก็บไว้', currency: 'THB', kind: 'hold' },
  { id: 'iv', name: 'หุ้น', currency: 'THB', kind: 'invest' },
  { id: 'kc', name: 'KTC', currency: 'THB', kind: 'credit', limit: 120000, statementDay: 25, dueDay: 18, payFrom: 'main' }];
const opts = d => [...d.getElementById('transactionAccountSelect').options].map(o => o.value);
const sel = d => d.getElementById('transactionAccountSelect');
const row = d => d.getElementById('entryWalletRow');
const setType = (w, d, v) => { const ov = d.getElementById('overrideTagSelect'); ov.value = v; fire(w, ov, 'change'); };

await (async () => {
  // ---------- 1. payable wallets only, shown with 2 or more ----------
  let b = await open(base({ accounts: WAL(), transactions: [] }));
  let { w, d } = b;
  ok(JSON.stringify(opts(d)) === JSON.stringify(['main', 'kc']), 'ordinary entry: only the spending wallet and the card are listed: ' + opts(d));
  ok(row(d).style.display === 'flex' && row(d).contains(sel(d)) && !row(d).closest('.adv-only') && !row(d).closest('details'), 'picker is on the card (not inside the advanced block) and shown');
  ok(T(d.getElementById('accountSelectLabel')) === 'จ่ายจาก:' && T(sel(d)) === '💵 บัญชีหลัก (เงินสด)💳 KTC', 'Thai label "จ่ายจาก:" and wallet labels: ' + T(d.getElementById('accountSelectLabel')) + ' | ' + T(sel(d)));
  ok(/min-h-\[44px\]/.test(sel(d).className) && d.querySelectorAll('#transactionAccountSelect').length === 1, 'the select is ≥ 44 px and there is one select with that id');
  ok(sel(d).value === 'main', 'the default wallet is pre-selected: ' + sel(d).value);

  // ---------- 2. transfer mode lists every wallet, and back ----------
  setType(w, d, 'transfer');
  ok(JSON.stringify(opts(d)) === JSON.stringify(['main', 'sv', 'hd', 'iv', 'kc']) && T(d.getElementById('accountSelectLabel')) === 'โอนจาก:', 'transfer: every wallet is a source, label "โอนจาก:": ' + opts(d));
  sel(d).value = 'sv'; fire(w, sel(d), 'change');
  ok(sel(d).value === 'sv', 'transfer: a savings wallet can be the source');
  setType(w, d, 'auto');
  ok(JSON.stringify(opts(d)) === JSON.stringify(['main', 'kc']) && sel(d).value === 'main' && T(d.getElementById('accountSelectLabel')) === 'จ่ายจาก:', 'back to an ordinary entry: payable only, the non-payable choice falls back to the default wallet: ' + opts(d) + ' ' + sel(d).value);
  // a payable choice survives a round trip through transfer mode
  sel(d).value = 'kc'; fire(w, sel(d), 'change'); setType(w, d, 'transfer'); setType(w, d, 'auto');
  ok(sel(d).value === 'kc', 'a payable choice is kept after a transfer round trip');

  // ---------- 3. an entry goes to the chosen card ----------
  const chat = text => { const i = d.getElementById('chatInput'); i.value = text; fire(w, i, 'input'); fire(w, d.getElementById('chatEntryForm'), 'submit'); };
  sel(d).value = 'kc'; fire(w, sel(d), 'change');
  chat('ข้าว 100'); await sleep(150);
  const t0 = (st(w).transactions || [])[0];
  ok(t0 && t0.accountId === 'kc' && t0.amount === 100, 'the entry is saved to the chosen card wallet: ' + JSON.stringify(t0 && [t0.accountId, t0.amount]));
  ok(/ค้างชำระ ฿100\.00/.test(T(d.querySelector('[data-wallet-sub="kc"]'))), 'the card owed went up: ' + T(d.querySelector('[data-wallet-sub="kc"]')));
  ok(b.errors.length === 0, 'no errors (payable list): ' + JSON.stringify(b.errors));

  // ---------- 4. fallbacks at start ----------
  b = await open(base({ accounts: WAL(), defaultAccountId: 'sv' })); ({ w, d } = b);
  ok(sel(d).value === 'main', 'a non-payable default wallet: the first payable wallet is picked: ' + sel(d).value);
  b = await open(base({ accounts: WAL(), defaultAccountId: 'kc' })); ({ w, d } = b);
  ok(sel(d).value === 'kc', 'a card as the default wallet is pre-selected: ' + sel(d).value);

  // ---------- 5. hidden with one payable wallet ----------
  b = await open(base({ accounts: WAL().slice(0, 2) })); ({ w, d } = b);
  ok(row(d).style.display === 'none' && sel(d).value === 'main', 'one payable wallet (+ a savings wallet): no picker');
  b = await open(base({})); ({ w, d } = b);
  ok(row(d).style.display === 'none', 'a single wallet: no picker');

  // ---------- 6. simple mode ----------
  b = await open(base({ accounts: WAL(), simpleMode: true })); ({ w, d } = b);
  ok(d.body.classList.contains('simple-mode') && row(d).style.display === 'flex' && !row(d).closest('.adv-only'), 'simple mode: the picker stays on the card');
  ok(!d.getElementById('chatAdvancedDetails').contains(sel(d)), 'the advanced block no longer holds the wallet select');

  // ---------- 7. English and the manual ----------
  b = await open(base({ accounts: WAL(), lang: 'en' })); ({ w, d } = b);
  ok(T(d.getElementById('accountSelectLabel')) === 'Pay from:', 'English label: ' + T(d.getElementById('accountSelectLabel')));
  setType(w, d, 'transfer');
  ok(T(d.getElementById('accountSelectLabel')) === 'Transfer from:', 'English transfer label: ' + T(d.getElementById('accountSelectLabel')));
  w.openManual(); await sleep(30);
  ok(/Pay from/.test(T(d.getElementById('manualBody'))) && /spending wallets and credit cards/.test(T(d.getElementById('manualBody'))), 'English manual mentions "Pay from"');
  w.closeManual();
  b = await open(base({ accounts: WAL() })); ({ w, d } = b);
  w.openManual(); await sleep(30);
  ok(/จ่ายจาก/.test(T(d.getElementById('manualBody'))) && /กระเป๋าใช้จ่ายและบัตรเครดิต/.test(T(d.getElementById('manualBody'))), 'Thai manual mentions "จ่ายจาก"');
  ok(b.errors.length === 0, 'no errors (English): ' + JSON.stringify(b.errors));

  console.log(`v200p: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v200i ====================
async function part_v200i() {
// 2.0: installments bought with a credit card (cardId: each period goes onto the card, the spending wallet pays when the card is
// paid) and the card's automatic payment (acc.autoPay / acc.lastAutoPay: the full amount owed on each due date).
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const TH = /[\u0E01-\u0E3A\u0E40-\u0E5B]/;
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', simpleMode: false, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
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
const modalOpen = (d, id) => { const m = d.getElementById(id); return !!m && m.style.display === 'flex'; };
const setVal = (w, el, v, ev) => { el.value = v; fire(w, el, ev || 'change'); };
const WAL = () => [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'b2', name: 'Bank', currency: 'THB', opening: 5000 }, { id: 'h1', name: 'Safe', currency: 'THB', kind: 'hold' },
  { id: 'kc', name: 'KTC', currency: 'THB', kind: 'credit', limit: 100000, statementDay: 25, dueDay: 18, payFrom: 'b2' }, { id: 'kn', name: 'Nopay', currency: 'THB', kind: 'credit' }];
const I = o => Object.assign({ id: 'in1', title: 'TV', total: 6000, months: 6, dayOfMonth: 10, paidCount: 0, startDate: '2026-12-01', lastProcessedMonth: '', accountId: 'b2', cardId: 'kc' }, o);
const S = o => base(Object.assign({ accounts: WAL(), installments: [I()] }, o));
const card = (o, id) => WAL().map(a => a.id === (id || 'kc') ? Object.assign(a, o) : a);
const swipe = (id, date, amount) => tx(id, { date, amount, accountId: 'kc', accountName: 'KTC', note: 'รูดบัตร' });
const transfers = w => st(w).transactions.filter(t => t.type === 'transfer');
const force = w => w.setCardAutoPay('kn', false); // saves the state the app holds now
const cardNotes = bb => bb.w.buildNotifications().filter(n => n.type === 'carddue');

await (async () => {
  let b, w, d;
  // ---------- 1. a period goes onto the card: owed up, installments left down, the limit left unchanged ----------
  const b0 = await open(S({}), '2026-12-09'); // before the first due day (the 10th)
  const kcOf = bb => st(bb.w).accounts.find(a => a.id === 'kc');
  const ci0 = b0.w.cardInfo(kcOf(b0));
  ok(ci0.owed === 0 && ci0.instLeft === 6000 && ci0.available === 94000, '1: before the period: owed 0, 6,000 to come, 94,000 left: ' + JSON.stringify(ci0));
  b = await open(S({}), '2026-12-15'); ({ w, d } = b);
  const ci1 = w.cardInfo(kcOf(b));
  const posted = st(w).transactions.filter(t => t.installmentId === 'in1');
  ok(posted.length === 1 && posted[0].accountId === 'kc' && posted[0].amount === 1000 && posted[0].date === '2026-12-10' && posted[0].type === 'expense', '1: the period is an expense ON the card: ' + JSON.stringify(posted));
  ok(ci1.owed === 1000 && ci1.instLeft === 5000 && ci1.available === ci0.available, '1: owed 1,000 up, installments left 5,000 down, limit left unchanged: ' + JSON.stringify(ci1));
  ok(st(w).transactions.every(t => t.accountId !== 'b2' && t.toAccountId !== 'b2'), '1: the spending wallet has no entry yet (it pays when the card is paid)');
  ok(st(w).installments[0].accountId === 'b2' && st(w).installments[0].cardId === 'kc', '1: the installment keeps cardId + the spending wallet');
  w.openCardPay('kc'); await sleep(30);
  setVal(w, d.getElementById('cardPayAmount'), '1000', 'input');
  d.getElementById('cardPaySaveBtn').click(); await sleep(60);
  const tr1 = transfers(w);
  ok(tr1.length === 1 && tr1[0].accountId === 'b2' && tr1[0].toAccountId === 'kc' && tr1[0].amount === 1000, '1: paying the card moves the money from the spending wallet: ' + JSON.stringify(tr1.map(t => [t.accountId, t.toAccountId, t.amount])));
  const ci2 = w.cardInfo(kcOf(b));
  ok(ci2.owed === 0 && ci2.instLeft === 5000, '1: after paying: owed 0, 5,000 still to come: ' + JSON.stringify(ci2));
  const h = T(d.getElementById('accountBalancesList'));
  ok(/ผ่อนในบัตร ฿5,000\.00/.test(h), '1: Home shows the installments on the card: ' + h);
  ok(b.errors.length === 0, '1: no errors: ' + JSON.stringify(b.errors));

  // ---------- 2. old data moves over (and stays the same the second time) ----------
  const legacy = S({ installments: [I({ id: 'l1', accountId: 'kc', cardId: undefined, paidCount: 1, lastProcessedMonth: '2026-12' }),
    I({ id: 'l2', title: 'Fan', accountId: 'kn', cardId: undefined, dayOfMonth: 28 }), I({ id: 'l3', title: 'Bad', accountId: 'main', cardId: 'nope', dayOfMonth: 28 }),
    I({ id: 'l4', title: 'NotCard', accountId: 'b2', cardId: 'b2', dayOfMonth: 28 }), I({ id: 'l5', title: 'Hold', accountId: 'h1', cardId: undefined, dayOfMonth: 28 })],
    transactions: [tx('old', { accountId: 'kc', accountName: 'KTC', amount: 1000, installmentId: 'l1' })] });
  b = await open(legacy); ({ w, d } = b);
  force(w);
  const pick = (bb, id) => st(bb.w).installments.find(i => i.id === id);
  ok(pick(b, 'l1').cardId === 'kc' && pick(b, 'l1').accountId === 'b2', '2: an old card installment: cardId = the card, accountId = the card\'s pay-from wallet: ' + JSON.stringify(pick(b, 'l1')));
  ok(pick(b, 'l2').cardId === 'kn' && pick(b, 'l2').accountId === 'main', '2: a card without a pay-from wallet: the default spending wallet: ' + JSON.stringify(pick(b, 'l2')));
  ok(!('cardId' in pick(b, 'l3')) && pick(b, 'l3').accountId === 'main', '2: a cardId that is no wallet is dropped: ' + JSON.stringify(pick(b, 'l3')));
  ok(!('cardId' in pick(b, 'l4')) && pick(b, 'l4').accountId === 'b2', '2: a cardId that is not a card is dropped: ' + JSON.stringify(pick(b, 'l4')));
  ok(!('cardId' in pick(b, 'l5')) && pick(b, 'l5').accountId === 'h1', '2: a hold-wallet installment is left alone: ' + JSON.stringify(pick(b, 'l5')));
  ok(st(w).transactions.find(t => t.id === 'old').accountId === 'kc', '2: entries posted before stay on the card');
  const once = JSON.stringify(st(w).installments);
  b = await open(st(w)); ({ w, d } = b);
  force(w);
  ok(JSON.stringify(st(w).installments) === once, '2: a second load changes nothing (idempotent)');
  ok(w.cardInfo(kcOf(b)).instLeft === 5000, '2: the migrated installment counts on the card: ' + w.cardInfo(kcOf(b)).instLeft);

  // ---------- 3. the form, the list, the card page, the early payoff ----------
  b = await open(S({ installments: [] })); ({ w, d } = b);
  const opts = id => [...d.getElementById(id).options].map(o => o.value);
  ok(opts('newInstallmentAccount').join() === 'main,b2', '3: "จ่ายจากกระเป๋า" lists spending wallets only: ' + opts('newInstallmentAccount').join());
  ok(opts('newInstallmentCard').join() === ',kc,kn' && d.getElementById('newInstallmentCardWrap').style.display !== 'none', '3: "ผ่อนผ่านบัตรเครดิต" offers "no" + each card: ' + opts('newInstallmentCard').join());
  ok(/ไม่ใช่ \(ตัดจากบัญชีโดยตรง\)/.test(T(d.getElementById('newInstallmentCard').options[0])), '3: the first choice is "ไม่ใช่ (ตัดจากบัญชีโดยตรง)"');
  ok(d.getElementById('newInstallmentAccountWrap').style.display !== 'none' && d.getElementById('newInstallmentCardNote').style.display === 'none', '3: no card: the wallet field shows, no note');
  setVal(w, d.getElementById('newInstallmentCard'), 'kc');
  ok(d.getElementById('newInstallmentAccountWrap').style.display === 'none' && /ค่างวดเข้ายอดค้างบัตร KTC • จ่ายตอนชำระบัตรจาก Bank/.test(T(d.getElementById('newInstallmentCardNote'))),
    '3: a card: the wallet field gives way to the note: ' + T(d.getElementById('newInstallmentCardNote')));
  const fill = (title, total, months, day) => { setVal(w, d.getElementById('newInstallmentTitle'), title, 'input'); setVal(w, d.getElementById('newInstallmentTotal'), total, 'input'); setVal(w, d.getElementById('newInstallmentMonths'), months, 'input'); setVal(w, d.getElementById('newInstallmentDay'), day, 'input'); };
  fill('Phone', '3000', '3', '20');
  fire(w, d.getElementById('addInstallmentForm'), 'submit'); await sleep(80);
  let ph = st(w).installments.find(i => i.title === 'Phone');
  ok(ph && ph.cardId === 'kc' && ph.accountId === 'b2', '3: saved with cardId and the card\'s pay-from wallet: ' + JSON.stringify(ph));
  ok(/💳 ผ่อนผ่าน KTC/.test(T(d.getElementById('installmentsList'))), '3: the plan list shows "💳 ผ่อนผ่าน KTC": ' + T(d.getElementById('installmentsList')));
  ok(d.getElementById('newInstallmentCard').value === '', '3: the form is reset after saving');
  d.querySelector('[data-inst-edit="' + ph.id + '"]').click(); await sleep(30);
  ok(d.getElementById('newInstallmentCard').value === 'kc', '3: edit: the card is chosen in the form');
  setVal(w, d.getElementById('newInstallmentCard'), ''); setVal(w, d.getElementById('newInstallmentAccount'), 'main');
  fire(w, d.getElementById('addInstallmentForm'), 'submit'); await sleep(80);
  ph = st(w).installments.find(i => i.title === 'Phone');
  ok(ph && !('cardId' in ph) && ph.accountId === 'main' && !/ผ่อนผ่าน/.test(T(d.getElementById('installmentsList'))), '3: edit to "no card": paid from the chosen spending wallet: ' + JSON.stringify(ph));
  d.querySelector('[data-inst-edit="' + ph.id + '"]').click(); await sleep(30);
  setVal(w, d.getElementById('newInstallmentCard'), 'kc');
  fire(w, d.getElementById('addInstallmentForm'), 'submit'); await sleep(80);
  ph = st(w).installments.find(i => i.title === 'Phone');
  ok(ph && ph.cardId === 'kc' && ph.accountId === 'b2', '3: edit back onto the card');
  w.openWalletScreen('kc'); await sleep(40);
  let body = T(d.getElementById('walletScreenBody'));
  ok(/ผ่อนในบัตรนี้/.test(body) && /Phone/.test(body) && /งวด 0\/3 • เหลือ ฿3,000\.00/.test(body), '3: the card page lists "ผ่อนในบัตรนี้" with period n/m and what is left: ' + body.slice(-260));
  w.closeWalletScreen(); w.openWalletScreen('b2'); await sleep(30);
  ok(!/ผ่อนในบัตรนี้/.test(T(d.getElementById('walletScreenBody'))), '3: a bank wallet page has no such list');
  w.closeWalletScreen();
  d.querySelector('[data-inst-pay="' + ph.id + '"]').click(); await sleep(40);
  ok(/เข้ายอดค้างบัตร KTC/.test(T(d.getElementById('instPayModal'))) && !d.getElementById('instPayFrom'), '3: the pay pop-up says it goes onto the card (no pay-from select)');
  { const r = d.querySelector('#instPayModal input[value="payoff"]'); r.checked = true; r.dispatchEvent(new w.Event('change', { bubbles: true })); }
  d.getElementById('instPaySaveBtn').click(); await sleep(80);
  const off = st(w).transactions.filter(t => t.installmentId === ph.id);
  ok(off.length === 1 && off[0].accountId === 'kc' && off[0].amount === 3000 && /โปะปิดยอด/.test(off[0].note) && st(w).installments.find(i => i.id === ph.id).finishedDate, '3: early payoff posts the rest ON the card: ' + JSON.stringify(off));
  ok(w.cardInfo(kcOf(b)).owed === 3000 && w.cardInfo(kcOf(b)).instLeft === 0, '3: the card owes 3,000, nothing left to come: ' + JSON.stringify(w.cardInfo(kcOf(b))));
  setVal(w, d.getElementById('newInstallmentCard'), '');
  ok(b.errors.length === 0, '3: no errors: ' + JSON.stringify(b.errors));

  // ---------- 4. the switch on the card page ----------
  const extra = [{ id: 'k3', name: 'NoDue', currency: 'THB', kind: 'credit', payFrom: 'b2' }, { id: 'k4', name: 'NoFrom', currency: 'THB', kind: 'credit', dueDay: 5 },
    { id: 'k5', name: 'HoldFrom', currency: 'THB', kind: 'credit', dueDay: 5, payFrom: 'h1' }];
  b = await open(S({ accounts: WAL().concat(extra), transactions: [swipe('a1', '2026-11-05', 500)] })); ({ w, d } = b);
  const sw = id => d.querySelector('[data-card-autopay="' + id + '"]');
  const wp = async id => { w.closeWalletScreen(); w.openWalletScreen(id); await sleep(40); return T(d.getElementById('walletScreenBody')); };
  body = await wp('kn');
  ok(sw('kn') && sw('kn').disabled && /เลือกบัญชีที่ใช้จ่ายบัตรก่อน/.test(body) && /ตั้งวันครบกำหนดชำระก่อน/.test(body), '4: no due day and no pay-from wallet: disabled with both reasons: ' + body.slice(-300));
  body = await wp('k3');
  ok(sw('k3').disabled && /ตั้งวันครบกำหนดชำระก่อน/.test(body) && !/เลือกบัญชีที่ใช้จ่ายบัตรก่อน/.test(body), '4: no due day: disabled, only the due-day reason');
  body = await wp('k4');
  ok(sw('k4').disabled && /เลือกบัญชีที่ใช้จ่ายบัตรก่อน/.test(body) && !/ตั้งวันครบกำหนดชำระก่อน/.test(body), '4: no pay-from wallet: disabled, only that reason');
  body = await wp('k5');
  ok(sw('k5').disabled && /เลือกบัญชีที่ใช้จ่ายบัตรก่อน/.test(body), '4: a pay-from wallet that is not a spending wallet: disabled');
  body = await wp('kc');
  ok(sw('kc') && !sw('kc').disabled && !sw('kc').checked && /ชำระบัตรอัตโนมัติ/.test(body) && /ยอดที่ตัด: เต็มยอดค้าง/.test(body) && /ปิดไว้ = จ่ายเองตามสะดวก จะจ่ายเท่าไรก็ได้/.test(body),
    '4: default off, labels and the hint: ' + body.slice(-320));
  const swBox = d.querySelector('[data-card-autopay-box="kc"]');
  ok(swBox && swBox.querySelector('label').className.includes('min-h-[48px]'), '4: the switch row is at least 44 px tall');
  sw('kc').checked = true; fire(w, sw('kc'), 'change'); await sleep(90);
  ok(kcOf(b).autoPay === true && kcOf(b).lastAutoPay === '2026-11-18' && transfers(w).length === 0, '4: on: lastAutoPay = the latest past due date, nothing paid for the past (owed 500): ' + JSON.stringify(kcOf(b)));
  ok(sw('kc').checked && /ตัดครั้งถัดไป/.test(T(d.getElementById('walletScreenBody'))), '4: the page shows it is on and the next payment');
  sw('kc').checked = false; fire(w, sw('kc'), 'change'); await sleep(90);
  ok(!kcOf(b).autoPay && !sw('kc').checked, '4: off again');
  // saving a card without a due day turns a switch that was on back off
  b = await open(S({ accounts: card({ autoPay: true, lastAutoPay: '2026-11-18' }) })); ({ w, d } = b);
  w.openWalletScreen('kc'); await sleep(40);
  ok(sw('kc').checked, '4: a stored autoPay shows as on');
  setVal(w, d.getElementById('cardDueDayInput'), '', 'input');
  d.querySelector('[data-card-save="kc"]').click(); await sleep(90);
  ok(!kcOf(b).autoPay && !kcOf(b).dueDay, '4: the due day was removed: the switch goes back off: ' + JSON.stringify(kcOf(b)));
  ok(b.errors.length === 0, '4: no errors: ' + JSON.stringify(b.errors));

  // ---------- 5. paying on the due date ----------
  const AP = o => S(Object.assign({ accounts: card({ autoPay: true, lastAutoPay: '2026-11-18' }), installments: [I({ dayOfMonth: 18 })],
    transactions: [swipe('a1', '2026-11-05', 500), swipe('a2', '2026-12-10', 300), swipe('a3', '2026-12-19', 200)] }, o));
  b = await open(AP({}), '2026-12-17'); ({ w, d } = b);
  ok(transfers(w).length === 0, '5: the day before the due date: nothing paid');
  b = await open(AP({}), '2026-12-18'); ({ w, d } = b);
  let tf = transfers(w);
  ok(tf.length === 1 && tf[0].amount === 1800 && tf[0].date === '2026-12-18' && tf[0].accountId === 'b2' && tf[0].toAccountId === 'kc' && tf[0].tagId === 'transfer' && tf[0].note === 'ชำระบัตรอัตโนมัติ KTC' && tf[0].type === 'transfer',
    '5: on the due date the full owed that day (500 + 300 + the period due that day 1,000; not the 19th) goes bank → card: ' + JSON.stringify(tf));
  ok(kcOf(b).lastAutoPay === '2026-12-18', '5: lastAutoPay is the due date');
  const ciA = w.cardInfo(kcOf(b));
  ok(ciA.owed === 0, '5: the card owes nothing after it: ' + JSON.stringify(ciA));
  ok(w.processCardAutoPay() === 0 && transfers(w).length === 1, '5: once per due date: another pass pays nothing');
  const again = await open(st(w), '2026-12-18');
  ok(transfers(again.w).length === 1, '5: a reload the same day pays nothing more');
  // manual payment still works with the switch on
  w.openCardPay('kc'); await sleep(30);
  setVal(w, d.getElementById('cardPayAmount'), '50', 'input');
  d.getElementById('cardPaySaveBtn').click(); await sleep(60);
  tf = transfers(w);
  ok(tf.length === 2 && tf.some(t => t.note === 'ชำระบัตร KTC' && t.amount === 50), '5: a manual payment of any amount still works: ' + JSON.stringify(tf.map(t => [t.note, t.amount])));
  // notifications on the due day
  let ns = cardNotes(b);
  ok(ns.length === 1 && /ตัดชำระ KTC อัตโนมัติแล้ว ฿1,800\.00 จาก Bank/.test(ns[0].title) && ns[0].severity === 'info' && !ns[0].action, '5: the due-day note says it was paid and from which wallet, no "pay" button: ' + JSON.stringify(ns.map(n => n.title)));
  // the same day with the switch off: no payment, the normal reminder
  b = await open(AP({ accounts: card({ lastAutoPay: '2026-11-18' }) }), '2026-12-18'); ({ w, d } = b);
  ns = cardNotes(b);
  ok(transfers(w).length === 0 && ns.length === 1 && /ครบกำหนดชำระ/.test(ns[0].title) && ns[0].action && ns[0].action.kind === 'cardpay', '5: switch off: nothing paid, the reminder asks you to pay: ' + JSON.stringify(ns.map(n => n.title)));
  // nothing owed: no payment, the due date is still counted as handled
  b = await open(AP({ transactions: [], installments: [] }), '2026-12-18'); ({ w, d } = b);
  force(w);
  ok(transfers(w).length === 0 && kcOf(b).lastAutoPay === '2026-12-18' && cardNotes(b).length === 0, '5: nothing owed: no payment, no note: ' + JSON.stringify(kcOf(b)));
  // the app was closed over two due dates
  b = await open(S({ accounts: card({ autoPay: true, lastAutoPay: '2026-09-18' }), installments: [], transactions: [swipe('c1', '2026-09-20', 400), swipe('c2', '2026-10-25', 600)] }), '2026-12-15'); ({ w, d } = b);
  tf = transfers(w).sort((x, y) => x.date.localeCompare(y.date));
  ok(tf.length === 2 && tf[0].date === '2026-10-18' && tf[0].amount === 400 && tf[1].date === '2026-11-18' && tf[1].amount === 600 && kcOf(b).lastAutoPay === '2026-11-18',
    '5: catching up: one payment per missed due date, each for what was owed that day: ' + JSON.stringify(tf.map(t => [t.date, t.amount])));
  // a switch that is on without its settings pays nothing
  b = await open(S({ accounts: card({ autoPay: true, lastAutoPay: '2026-11-18', payFrom: 'h1' }), installments: [], transactions: [swipe('d1', '2026-11-05', 500)] }), '2026-12-18'); ({ w, d } = b);
  ok(transfers(w).length === 0 && cardNotes(b).every(n => n.action), '5: a pay-from wallet that is not a spending wallet: nothing paid, the normal reminders stay');
  ok(b.errors.length === 0, '5: no errors: ' + JSON.stringify(b.errors));

  // ---------- 6. the day before: is there enough in the wallet? ----------
  const LOW = bank => S({ accounts: card({ autoPay: true, lastAutoPay: '2026-11-18' }).map(a => a.id === 'b2' ? Object.assign(a, { opening: bank }) : a), installments: [], transactions: [swipe('e1', '2026-12-10', 500)] });
  b = await open(LOW(100), '2026-12-17'); ({ w, d } = b);
  ns = cardNotes(b);
  ok(ns.length === 1 && /ยอดใน Bank อาจไม่พอตัดบัตรพรุ่งนี้/.test(ns[0].title) && ns[0].severity === 'warning' && !ns[0].action && !/ครบกำหนดชำระ/.test(ns[0].title), '6: not enough: a warning, no "please pay": ' + JSON.stringify(ns.map(n => n.title)));
  b = await open(LOW(5000), '2026-12-17'); ({ w, d } = b);
  ok(cardNotes(b).length === 0, '6: enough: no note, no reminder');
  for (const iso of ['2026-12-15', '2026-12-16']) { b = await open(LOW(100), iso); ok(cardNotes(b).length === 0, '6: ' + iso + ': no reminder while the switch is on'); }

  // ---------- 7. backup / restore / English / manual ----------
  const file = S({ accounts: card({ autoPay: true, lastAutoPay: '2026-11-18' }), installments: [I({ paidCount: 1, lastProcessedMonth: '2026-12' }), I({ id: 'bad', title: 'Bad', cardId: 'nope', dayOfMonth: 28 })] });
  b = await open(base({})); ({ w, d } = b);
  w.applyRestore(JSON.parse(JSON.stringify(file)), 'replace', 'test'); await sleep(250);
  ok(kcOf(b).autoPay === true && kcOf(b).lastAutoPay === '2026-11-18', '7: restore keeps autoPay and lastAutoPay: ' + JSON.stringify(kcOf(b)));
  ok(pick(b, 'in1').cardId === 'kc' && !('cardId' in pick(b, 'bad')), '7: restore keeps cardId and drops one that is no card: ' + JSON.stringify(st(w).installments.map(i => [i.id, i.cardId])));
  b = await open(S({ installments: [] })); ({ w, d } = b);
  w.applyRestore(JSON.parse(JSON.stringify(file)), 'merge', 'test'); await sleep(250);
  ok(pick(b, 'in1') && pick(b, 'in1').cardId === 'kc', '7: a merge keeps the card installment: ' + JSON.stringify(st(w).installments.map(i => [i.id, i.cardId])));

  b = await open(S({ lang: 'en', accounts: card({ autoPay: true, lastAutoPay: '2026-11-18' }), installments: [I({ paidCount: 1, lastProcessedMonth: '2026-12' })], transactions: [swipe('f1', '2026-12-10', 500)] }), '2026-12-18'); ({ w, d } = b);
  w.openWalletScreen('kc'); await sleep(40);
  body = T(d.getElementById('walletScreenBody'));
  ok(/Pay the card automatically/.test(body) && /Amount paid: all that is owed/.test(body) && /Off = you pay yourself, any amount you like/.test(body) && /Installments on this card/.test(body) && /Payment 1\/6/.test(body) && !TH.test(body),
    'English: the card page: ' + body.slice(-360));
  ok(/On card KTC/.test(T(d.getElementById('installmentsList'))) && T(d.querySelector('label[for="newInstallmentCard"]')) === 'On a credit card' && /No \(paid from the wallet directly\)/.test(T(d.getElementById('newInstallmentCard').options[0])), 'English: the form and the list label');
  setVal(w, d.getElementById('newInstallmentCard'), 'kc');
  ok(/Each payment goes into the owed amount of KTC • paid when you pay the card, from Bank/.test(T(d.getElementById('newInstallmentCardNote'))), 'English: the note: ' + T(d.getElementById('newInstallmentCardNote')));
  ns = cardNotes(b);
  ok(ns.length === 1 && /KTC was paid automatically: ฿500\.00 from Bank/.test(ns[0].title), 'English: the due-day note: ' + JSON.stringify(ns.map(n => n.title)));
  b = await open(S({ lang: 'en', accounts: card({ autoPay: true, lastAutoPay: '2026-11-18' }).map(a => a.id === 'b2' ? Object.assign(a, { opening: 100 }) : a), installments: [], transactions: [swipe('f1', '2026-12-10', 500)] }), '2026-12-17');
  ns = cardNotes(b);
  ok(ns.length === 1 && /Bank may not have enough to pay the card tomorrow/.test(ns[0].title) && !TH.test(ns[0].title + ns[0].desc), 'English: the low-balance warning: ' + JSON.stringify(ns.map(n => n.title + ' / ' + n.desc)));
  b.w.openManual(); await sleep(30);
  ok(/Pay the card automatically/.test(T(b.d.getElementById('manualBody'))) && /On a credit card/.test(T(b.d.getElementById('manualBody'))), 'English manual explains both');
  b.w.closeManual();
  b = await open(S({})); ({ w, d } = b);
  w.openManual(); await sleep(30);
  ok(/ชำระบัตรอัตโนมัติ/.test(T(d.getElementById('manualBody'))) && /ผ่อนผ่านบัตรเครดิต/.test(T(d.getElementById('manualBody'))) && !/ไม่มีการตัดชำระอัตโนมัติ/.test(T(d.getElementById('manualBody'))), 'Thai manual explains both');
  ok(b.errors.length === 0, '7: no errors: ' + JSON.stringify(b.errors));

  console.log(`v200i: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v200n (card pay modal without round-off; Home wallet row → History for this cycle; Home installment line → Plan card) ====================
async function part_v200n() {
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const TH = /[\u0E01-\u0E3A\u0E40-\u0E5B]/;
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', simpleMode: false, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  vaultInitialized: true, planTabHintShown: true, firstBackupTipShown: true, moneyStyleAsked: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false },
  budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(state) {
  const b = boot(FILE, { beforeParse: freeze('2026-12-15'),
    storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, state.lang === 'en' ? { jamnian_lang_v1: 'en' } : {}) });
  await sleep(550);
  const pp = b.d.getElementById('paycheckPromptModal'); if (pp) pp.style.display = 'none';
  return b;
}
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const tx = (id, o) => Object.assign({ id, date: '2026-12-10', note: 'ข้าว', amount: 100, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const ACCS = () => [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'b2', name: 'Bank', currency: 'THB', opening: 1234.75 },
  { id: 'kc', name: 'KTC', currency: 'THB', kind: 'credit', limit: 120000, statementDay: 25, dueDay: 18, payFrom: 'b2' }];
const INST = () => [
  { id: 'in1', title: 'TV', total: 7560, months: 10, dayOfMonth: 20, paidCount: 2, startDate: '2026-10-01', lastProcessedMonth: '2026-11', accountId: 'b2', cardId: 'kc' },
  { id: 'in2', title: 'Phone', total: 12000, months: 12, dayOfMonth: 5, paidCount: 3, startDate: '2026-09-01', lastProcessedMonth: '2026-12', accountId: 'main' }];
const TXS = () => [
  tx('i1', { type: 'income', tagId: 'salary', tagName: 'เงินเดือน', note: 'เงินเดือน', amount: 30000, date: '2026-12-01' }),
  tx('b1', { accountId: 'b2', accountName: 'Bank', amount: 200, date: '2026-12-08' }),
  tx('b2', { accountId: 'b2', accountName: 'Bank', type: 'income', tagId: 'other', tagName: 'อื่นๆ', note: 'ขายของ', amount: 1000, date: '2026-12-09' }),
  tx('bo', { accountId: 'b2', accountName: 'Bank', amount: 999, date: '2026-11-03' }),
  tx('c1', { amount: 333, date: '2026-12-05' })];
const mk = o => base(Object.assign({ accounts: ACCS(), installments: INST(), transactions: TXS() }, o));
const active = (d, id) => d.getElementById(id).classList.contains('active');

await (async () => {
  // ---------- 1. the card pay modal: no round-off ----------
  let b = await open(mk({ transactions: TXS().concat([tx('s1', { accountId: 'kc', accountName: 'KTC', amount: 113.75 })]), cardPayRound: 1000 }));
  let { w, d } = b;
  ok(st(w).cardPayRound === undefined, '1: an old stored cardPayRound is dropped');
  d.querySelector('[data-card-pay="kc"]').click(); await sleep(40);
  const body = () => T(d.getElementById('cardPayBody'));
  ok(!d.querySelector('[data-card-round],[data-card-quick="round"],#cardPayRoundBox') && !/ตกเศษ|ลงตัวทีละ|Round off/.test(body()), '1: no round-off, no 10 / 100 / 1,000: ' + body());
  const full = d.querySelector('[data-card-quick="full"]');
  ok(full && /จ่ายเต็มยอดค้าง ฿113\.75/.test(T(full)), '1: "จ่ายเต็มยอดค้าง" stays');
  full.click(); await sleep(20);
  ok(d.getElementById('cardPayAmount').value === '113.75' && /หลังจ่าย: Bank เหลือ/.test(T(d.getElementById('cardPayAfter'))), '1: full amount fills, live "หลังจ่าย": ' + T(d.getElementById('cardPayAfter')));
  const amt = d.getElementById('cardPayAmount');
  amt.value = '500'; amt.dispatchEvent(new w.Event('input', { bubbles: true })); await sleep(20);
  ok(/จ่ายเกินยอดค้าง ฿386\.25/.test(T(d.getElementById('cardPayOverNote'))) && /หลังจ่าย/.test(T(d.getElementById('cardPayAfter'))), '1: a typed amount and the overpay note work');
  d.getElementById('cardPaySaveBtn').click(); await sleep(60);
  const pt = st(w).transactions.find(t => t.toAccountId === 'kc');
  ok(pt && pt.amount === 500 && pt.accountId === 'b2', '1: a typed amount is saved as a transfer');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 2. Home wallet row → this cycle's list ----------
  b = await open(mk({}));
  ({ w, d } = b);
  const win = { start: '2026-12-01', end: '2026-12-31' }; // startDay 1, cycleDay mode, frozen on 2026-12-15
  const row = d.querySelector('[data-wallet-row="b2"]');
  ok(row && row.tagName === 'BUTTON' && row.className.includes('min-h-[44px]') && /›/.test(T(row)), '2: the wallet row is a button, 44 px, with ›');
  const before = { p: st(w).activePeriod };
  row.click(); await sleep(60);
  let s = st(w);
  ok(active(d, 'screen-list') && s.accountFilter === 'b2' && s.activePeriod === 'custom' && s.historyCustomStart === win.start && s.historyCustomEnd === win.end,
    '2: tap → screen-list, accountFilter b2, custom range = the cycle: ' + JSON.stringify([s.accountFilter, s.activePeriod, s.historyCustomStart, s.historyCustomEnd, win]));
  const chip = d.getElementById('historyWalletChip');
  ok(chip.style.display !== 'none' && /กำลังดู: .*Bank.* • รอบนี้ /.test(T(d.getElementById('historyWalletText'))) && / – /.test(T(d.getElementById('historyWalletText'))), '2: chip text: ' + T(d.getElementById('historyWalletText')));
  const sum = T(d.getElementById('historySummaryCard'));
  ok(/1,000\.00/.test(sum) && /200\.00/.test(sum) && !/999|30,000|333/.test(sum), '2: summary = Bank in this cycle (รับ 1,000, จ่าย 200; not 999, 30,000, 333): ' + sum);
  const clr = d.getElementById('historyWalletClear');
  ok(clr.className.includes('min-h-[44px]') && /✕/.test(T(clr)), '2: ✕ is a 44 px button');
  clr.click(); await sleep(40);
  s = st(w);
  ok(chip.style.display === 'none' && s.accountFilter === 'all' && s.activePeriod === before.p && d.getElementById('filterAccountSelect').value === 'all', '2: ✕ clears the wallet filter and range: ' + JSON.stringify([s.accountFilter, s.activePeriod, before.p]));
  // the card row and its pay button
  w.switchScreen('screen-home'); await sleep(20);
  const head = d.querySelector('[data-card-row="kc"] [data-wallet-row="kc"]');
  ok(head && head.getAttribute('role') === 'button' && head.getAttribute('tabindex') === '0', '2: the card block has a keyboard-reachable head');
  d.querySelector('[data-card-pay="kc"]').click(); await sleep(40);
  ok(d.getElementById('cardPayModal').style.display === 'flex' && !active(d, 'screen-list'), '2: "💳 ชำระบัตร" opens its modal and does not navigate');
  w.closeCardPay();
  head.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await sleep(40);
  ok(active(d, 'screen-list') && st(w).accountFilter === 'kc' && /KTC/.test(T(d.getElementById('historyWalletText'))), '2: Enter on the card head opens its list');
  w.switchScreen('screen-home'); await sleep(20);
  ok(!!d.querySelector('#accountBalancesList [data-action="openSettingsSection"][data-arg="accounts"]'), '2: "ยอดไม่ตรงกับธนาคาร?" button is still there');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));
  // privacy mode
  b = await open(mk({ privacyMode: true }));
  ({ w, d } = b);
  const prow = d.querySelector('[data-wallet-row="b2"]');
  ok(prow && !/1,234|1234/.test(T(prow)) && /•••/.test(T(prow)), '2: privacy mode still hides the amount on the row: ' + T(prow));
  prow.click(); await sleep(60);
  ok(active(d, 'screen-list') && !/1,000\.00|200\.00/.test(T(d.getElementById('historySummaryCard'))), '2: privacy mode hides the summary amounts: ' + T(d.getElementById('historySummaryCard')));
  // English
  b = await open(mk({ lang: 'en' }));
  ({ w, d } = b);
  d.querySelector('[data-wallet-row="b2"]').click(); await sleep(60);
  ok(/Showing: .*Bank.* • this cycle /.test(T(d.getElementById('historyWalletText'))) && !TH.test(T(d.getElementById('historyWalletText'))) && /Back/.test(T(d.getElementById('historyWalletClear'))), '2: English chip: ' + T(d.getElementById('historyWalletText')));
  ok(b.errors.length === 0, 'no errors (2 en): ' + JSON.stringify(b.errors));

  // ---------- 3. Home installment line → the Plan card ----------
  b = await open(mk({}));
  ({ w, d } = b);
  const line = d.querySelector('#installmentsHomeList [data-inst-go="in2"]');
  ok(line && line.getAttribute('role') === 'button' && line.getAttribute('tabindex') === '0' && /›/.test(T(line)) && line.className.includes('min-h-[44px]'), '3: the line looks tappable (›, 44 px, keyboard)');
  line.click(); await sleep(60);
  const pc = d.querySelector('[data-inst-card="in2"]');
  ok(active(d, 'screen-plan') && pc && pc.classList.contains('inst-flash') && !d.querySelector('[data-inst-card="in1"]').classList.contains('inst-flash'), '3: tap → screen-plan, the right card is highlighted');
  const det = d.querySelector('details.settings-section[data-section="installments"]');
  ok(det && det.open, '3: the installments section is open');
  await sleep(2200);
  ok(!pc.classList.contains('inst-flash'), '3: the highlight goes away after about 2 seconds');
  w.switchScreen('screen-home'); await sleep(20);
  d.querySelector('#installmentsHomeList [data-inst-go="in1"]').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await sleep(60);
  ok(active(d, 'screen-plan') && d.querySelector('[data-inst-card="in1"]').classList.contains('inst-flash'), '3: Enter on a line does the same');
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));
  b = await open(mk({ lang: 'en' }));
  ({ w, d } = b);
  d.querySelector('#installmentsHomeList [data-inst-go="in1"]').click(); await sleep(60);
  ok(active(d, 'screen-plan') && d.querySelector('[data-inst-card="in1"]').classList.contains('inst-flash'), '3: English: same');
  ok(b.errors.length === 0, 'no errors (3 en): ' + JSON.stringify(b.errors));

  console.log(`v200n: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

require('./suite').runSuite('wallets', [
  { name: 'currency', run: part_currency, weight: 11 },
  { name: 'v200r', run: part_v200r, weight: 37 },
  { name: 'v200c', run: part_v200c, weight: 20 },
  { name: 'v200b', run: part_v200b, weight: 10 },
  { name: 'v200w', run: part_v200w, weight: 10 },
  { name: 'v200p', run: part_v200p, weight: 8 },
  { name: 'v200i', run: part_v200i, weight: 20 },
  { name: 'v200n', run: part_v200n, weight: 12 }
]);
