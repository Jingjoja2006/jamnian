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
  const kindSel = id => d.querySelector('[data-account-kind="' + id + '"]');
  const kindOf = id => ((st(w) || {}).accounts || []).find(a => a.id === id).kind;
  ok(!!kindSel('b2') && !!kindSel('b3'), 'the wallet list has a type selector per wallet');
  kindSel('b2').value = 'savings'; fire(w, kindSel('b2'), 'change'); await sleep(150);
  ok(modalOpen(d, 'actionConfirmModal') && kindOf('b2') !== 'savings' && kindSel('b2').value === 'spend', 'older entries: the confirm pop-up opens, the type is not changed yet: ' + kindOf('b2') + ' / ' + kindSel('b2').value);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(200);
  ok(await until(() => kindOf('b2') === 'savings') && !modalOpen(d, 'actionConfirmModal') && kindSel('b2').value === 'savings', 'after "change type" the wallet is savings: ' + kindOf('b2'));
  // cancel keeps the old type
  kindSel('b2').value = 'spend'; fire(w, kindSel('b2'), 'change'); await sleep(150);
  ok(modalOpen(d, 'actionConfirmModal') && kindOf('b2') === 'savings', 'savings → spend also asks, type still savings');
  const cancelBtn = d.getElementById('actionConfirmCancelBtn');
  if (cancelBtn) cancelBtn.click(); await sleep(150);
  ok(!modalOpen(d, 'actionConfirmModal') && kindOf('b2') === 'savings', 'cancel keeps the type');
  // no entries before this cycle: changes at once
  kindSel('b3').value = 'savings'; fire(w, kindSel('b3'), 'change'); await sleep(200);
  ok(!modalOpen(d, 'actionConfirmModal') && await until(() => kindOf('b3') === 'savings'), 'no older entries: the type changes at once, no pop-up: ' + kindOf('b3'));
  // the same group (spend ↔ hold) never asks
  kindSel('main').value = 'hold'; fire(w, kindSel('main'), 'change'); await sleep(150);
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
  d.querySelector('[data-remove-account="hd"]').click(); await sleep(60);
  const mv = optTexts('walletMoveTarget');
  ok(modalOpen(d, 'walletMoveModal') && mv.length === 3 && !mv.some(x => EMO2.test(x)) && !EMO2.test(T(d.getElementById('walletMoveTitle'))), 'A: the delete / move pop-up lists each wallet with one icon: ' + mv.join(', '));
  w.closeWalletMove ? w.closeWalletMove() : (d.getElementById('walletMoveModal').style.display = 'none');
  const tq2 = d.getElementById('topupQuickBtn');
  // H. the top-up chip: no 🔁, its own class, same shape as the quick-add buttons, the wallet's name read aloud
  ok(tq2 && T(tq2) === 'เติมเงิน 500' && /\btopup-chip\b/.test(tq2.className) && /rounded-xl/.test(tq2.className) && /px-3\.5 py-2/.test(tq2.className) && !/🔁/.test(T(tq2)) && /บัญชีหลัก/.test(tq2.getAttribute('aria-label')), 'H: top-up chip "เติมเงิน 500", calm colour class, aria-label has the wallet: ' + (tq2 ? T(tq2) + ' | ' + tq2.className + ' | ' + tq2.getAttribute('aria-label') : 'none'));
  ok(/\.topup-chip \{[^}]*background-color/.test(html) && /html\.theme-dark \.topup-chip \{/.test(html), 'H: the chip colour has a light and a dark style');
  // B. rename: the entries follow the new name; empty or too long names are refused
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
  ok(!!d.querySelector('[data-wallet-default="main"]') && !d.querySelector('[data-wallet-make-default="main"]') && !!d.querySelector('[data-wallet-make-default="b2"]'), 'B: old data: the first wallet carries "⭐ หลัก", the others a "ตั้งเป็นกระเป๋าหลัก" button');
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
  d.querySelector('[data-remove-account="b2"]').click(); await sleep(60);
  const delB = [...d.querySelectorAll('#actionConfirmModal button')].find(x => /ลบกระเป๋า/.test(T(x)));
  if (delB) delB.click(); await sleep(80);
  ok(!st(w).accounts.some(a => a.id === 'b2') && st(w).defaultAccountId === 'main' && d.getElementById('transactionAccountSelect').value === 'main', 'B: deleting the default wallet makes the first spending wallet the default: ' + st(w).defaultAccountId);
  // I. the opening amount and the bank match are buttons; one panel at a time
  ok(!d.querySelector('[data-account-opening]') && /^💼 ยอดยกมา$/.test(T(d.querySelector('[data-opening-open="main"]'))) && /ปรับยอดให้ตรงกับธนาคาร/.test(T(d.querySelector('[data-reconcile="main"]'))), 'I: no opening-amount box in the row, two buttons instead');
  d.querySelector('[data-reconcile="main"]').click(); await sleep(30);
  d.querySelector('[data-opening-open="main"]').click(); await sleep(30);
  ok(!d.getElementById('reconcileInput') && !!d.getElementById('walletOpeningInput') && /เงินที่มีอยู่ก่อนเริ่มใช้แอป ไม่นับเป็นรายรับ/.test(T(d.querySelector('[data-wallet-row="main"]'))), 'I: opening the opening-amount panel closes the bank panel; it explains the amount');
  d.getElementById('walletOpeningInput').value = '5000'; d.querySelector('[data-opening-save="main"]').click(); await sleep(60);
  ok(st(w).accounts.find(a => a.id === 'main').opening === 5000 && !d.getElementById('walletOpeningInput') && T(d.querySelector('[data-opening-open="main"]')) === '💼 ยอดยกมา 5,000', 'I: saved; the button shows the amount: ' + T(d.querySelector('[data-opening-open="main"]')));
  d.querySelector('[data-opening-open="main"]').click(); await sleep(30);
  d.querySelector('[data-wallet-panel-close="main"]').click(); await sleep(30);
  ok(!d.getElementById('walletOpeningInput') && st(w).accounts.find(a => a.id === 'main').opening === 5000, 'I: cancel closes the panel, nothing changes');
  d.querySelector('[data-opening-open="main"]').click(); await sleep(30);
  d.getElementById('walletOpeningInput').value = ''; d.querySelector('[data-opening-save="main"]').click(); await sleep(60);
  ok(!('opening' in st(w).accounts.find(a => a.id === 'main')) && T(d.querySelector('[data-opening-open="main"]')) === '💼 ยอดยกมา', 'I: an empty amount removes the opening amount');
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

require('./suite').runSuite('wallets', [
  { name: 'currency', run: part_currency, weight: 11 },
  { name: 'v200r', run: part_v200r, weight: 37 }
]);
