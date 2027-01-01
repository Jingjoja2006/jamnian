// JamNian dev tool (not needed on the phone). Version 2.0, whole-app review fixes:
// - "delete old data" keeps every wallet's balance (moved into the opening amount)
// - "+" income and words like ดอกเบี้ย / สะสมแต้ม / ออมสิน are not savings; Thai digits, ล้าน, the amount limit
// - restore: asks when the phone has wallets only, shows counts, undo, keeps settings the file lacks, missing wallets come back
// - edit: a transfer needs another wallet; top-up only in one currency; History uses the salary card's rules
// - Escape / Back close the wallet-move and money-style pop-ups; a double tap on a quick-add button saves once
// - English mode never changes the user's notes
// Usage: node v200r.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..') : 'd:/JamNian';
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

(async () => {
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
  const sw = fs.readFileSync(path.join(__dirname, 'build_pwa.js'), 'utf8');
  ok(/OCR_CACHE = 'jamnian-ocr-v1'/.test(sw) && /k !== CACHE && k !== OCR_CACHE/.test(sw), 'the receipt reader files survive an app update (own cache)');
  ok(!/HTML Keep/.test(fs.readFileSync(path.join(ROOT, 'src', 'js', '13_language.js'), 'utf8')), 'no "HTML Keep" texts left');
  ok(/if \(ok\) \{ try \{ localStorage\.removeItem\(STORAGE_KEY\)/.test(html), 'the plain copy is removed only after the encrypted one is written');

  console.log(`v200r: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
