// JamNian app tests (jsdom): entries, chat parsing, categories, history and reports
// Covers: typing an entry and the parser, categories and keywords, time of day on entries, quick-add chips, receipts, the History list and summary, Reports periods and stats ranges, Excel export, general smoke test
// Merged from the old files: smoke.js, bugfix.js, v156.js, v155.js, v166.js, v180.js, v149.js, v158.js, v160.js, receipt.js, history.js, v164.js, v145.js, round35.js.
// Each part below is one old test body, unchanged, in its own function (own variables, own counters).
// Usage: node tools/tests/entries.test.js [k/n | part name]   (k/n = share k of n, parts dealt out by weight; see suite.js)
// Output: each part prints its own "N passed, M failed" line; the last line is "suite entries: P parts, N passed, M failed".

// ==================== part: smoke (was smoke.js) ====================
async function part_smoke() {
const { boot, sleep, until } = require('./harness');
const FILE = 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
// 1.70: wait for the expected result (up to 4 s) instead of a fixed pause, so a busy computer (tests running side by
// side before an upload) no longer fails a step that is only slow
const waitFor = (fn, ms) => until(fn, ms || 4000);

function fire(w, el, type) { el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true })); }
function chat(w, d, text) {
  const inp = d.getElementById('chatInput');
  inp.value = text; fire(w, inp, 'input');
  fire(w, d.getElementById('chatEntryForm'), 'submit');
}
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const today = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };

await (async () => {
  // ---- 1. fresh boot ----
  let { w, d, errors } = boot(FILE);
  await waitFor(() => d.getElementById('setupWizard').style.display === 'flex');
  await sleep(100);
  ok(errors.length === 0, 'fresh boot has no errors: ' + JSON.stringify(errors));
  ok(d.getElementById('setupWizard').style.display === 'flex', 'wizard shown on fresh start');
  // 1.48: no skip button; finish the setup with a name
  d.getElementById('wizardNameInput').value = 'ทดสอบ';
  d.getElementById('wizardNextBtn').click(); await sleep(60);
  w.closeSetupWizard();
  await waitFor(() => d.getElementById('setupWizard').style.display === 'none');
  ok(d.getElementById('setupWizard').style.display === 'none', 'wizard closes after the setup');

  // ---- 2. parser through the UI ----
  const cases = [
    ['กาแฟ 65', 'food', 65],
    ['สายชาร์จ 199', 'shopping', 199],
    ['ซื้อทอง 5000', 'savings', 5000],
    ['เซเว่น 7-11 กาแฟ 60', 'food', 60],
    ['ข้าว 2k', 'food', 2000],
    ['ค่าน้ำมัน 1.5พัน', 'transport', 1500],
    ['+ เงินเดือน 30000', 'salary', 30000]
  ];
  for (const [text, tag] of cases) chat(w, d, text);
  await waitFor(() => { const x = st(w); return x && x.transactions.length >= cases.length; });
  let s = st(w);
  ok(s.transactions.length >= cases.length, 'transactions saved: ' + s.transactions.length);
  const find = (amt) => s.transactions.find(t => t.amount === amt);
  ok(find(65) && find(65).tagId === 'food', 'coffee -> food');
  ok(find(199) && find(199).tagId === 'shopping', 'สายชาร์จ -> shopping (not food)');
  ok(find(5000) && find(5000).tagId === 'savings', 'ซื้อทอง -> savings');
  ok(find(60) && find(60).amount === 60, '7-11 not parsed as number');
  ok(find(2000) && find(1500) && find(30000), '2k / 1.5พัน / +30000 parsed');
  ok(find(30000) && find(30000).type === 'income', 'income type');

  chat(w, d, 'ข้าว 50 เมื่อวาน');
  await waitFor(() => st(w).transactions.some(t => t.amount === 50));
  s = st(w);
  const yday = s.transactions.find(t => t.amount === 50);
  const yd = new Date(); yd.setDate(yd.getDate() - 1);
  const ydStr = `${yd.getFullYear()}-${String(yd.getMonth() + 1).padStart(2, '0')}-${String(yd.getDate()).padStart(2, '0')}`;
  ok(yday && yday.date === ydStr && yday.note.indexOf('เมื่อวาน') < 0, 'เมื่อวาน sets yesterday and is stripped from note');

  // multi-line batch
  chat(w, d, 'ข้าว 40\nกาแฟ 55\nไม่มีเลข');
  await waitFor(() => { const x = st(w); return x.transactions.some(t => t.amount === 40) && x.transactions.some(t => t.amount === 55); });
  s = st(w);
  ok(s.transactions.some(t => t.amount === 40) && s.transactions.some(t => t.amount === 55), 'batch saved');

  // ---- 3. delete + undo ----
  const before = s.transactions.length;
  const target = s.transactions[0];
  w.openEditModal(target.id);
  w.deleteActiveTransaction();
  await waitFor(() => d.getElementById('actionConfirmModal').style.display === 'flex');
  ok(d.getElementById('actionConfirmModal').style.display === 'flex', 'delete asks for confirmation');
  ok(st(w).transactions.length === before, 'nothing deleted before confirming');
  d.getElementById('actionConfirmCancelBtn').click();
  await waitFor(() => d.getElementById('actionConfirmModal').style.display === 'none');
  ok(st(w).transactions.length === before && d.getElementById('actionConfirmModal').style.display === 'none', 'cancel keeps the item');
  w.deleteActiveTransaction();
  d.getElementById('actionConfirmOkBtn').click();
  await waitFor(() => st(w).transactions.length === before - 1);
  ok(st(w).transactions.length === before - 1, 'confirmed delete removes one');
  d.getElementById('toastActionBtn').click();
  await waitFor(() => st(w).transactions.length === before);
  ok(st(w).transactions.length === before, 'undo restores');

  // ---- 4. tag budget toggle ----
  const toggle = d.querySelector('[data-toggle-living="food"]');
  ok(!!toggle, 'living toggle rendered');
  toggle.click();
  await waitFor(() => st(w).tags.find(t => t.id === 'food').inLiving === false);
  ok(st(w).tags.find(t => t.id === 'food').inLiving === false, 'food excluded from living budget');

  // ---- 5. savedAt / everExported ----
  ok(typeof st(w).savedAt === 'number' && st(w).savedAt > 0, 'savedAt stamped');
  ok(st(w).everExported === false, 'not exported yet');
  ok(errors.length === 0, 'no runtime errors during use: ' + JSON.stringify(errors));

  // ---- 6. corrupt data is sanitised, not crashing ----
  const bad = {
    schemaVersion: 6, savedAt: 5,
    transactions: [
      { id: 'a"><img src=x onerror=alert(1)>', date: today(), note: 'ok', amount: 10, type: 'expense', tagId: 'food', tagName: 'x', tagColor: 'red;}</style>', currency: 'ZZZ' },
      { id: 'b', date: 'garbage', amount: 5 },
      { id: 'c', date: today(), amount: -3 },
      null, 7,
      { id: 'd', date: today(), amount: '12.5', type: 'weird' }
    ],
    tags: [{ name: 'x', id: 'q' }, { }],
    accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }],
    budget: { amount: 'abc', startDay: 99, mode: 'nope', customHolidays: [{ date: 'x' }] }
  };
  const b2 = boot(FILE, { storage: { jamnian_v5_clean: JSON.stringify(bad), jamnian_wizard_v5_done: 'true' } });
  await waitFor(() => { const x = st(b2.w); return x && Array.isArray(x.quarantine) && x.quarantine.length === 4; });
  await sleep(100);
  const s2 = st(b2.w);
  ok(b2.errors.length === 0, 'corrupt data boots clean: ' + JSON.stringify(b2.errors));
  ok(s2.transactions.length === 2, 'only valid transactions kept: ' + s2.transactions.length);
  ok(/^[\w.\-]+$/.test(s2.transactions[0].id), 'ids sanitised');
  ok(s2.transactions.every(t => /^#[0-9a-f]{3,8}$/i.test(t.tagColor)), 'colors sanitised');
  ok(s2.quarantine.length === 4, 'rejected rows kept in quarantine: ' + s2.quarantine.length);
  ok(s2.tags.some(t => t.id === 'other'), 'other tag guaranteed');
  ok(s2.budget.startDay === 29 || (s2.budget.startDay >= 1 && s2.budget.startDay <= 31), 'budget sanitised');
  ok(b2.d.getElementById('setupWizard').style.display !== 'flex', 'wizard not shown when flag set');

  // ---- 7. recurring bills: per-bill processing ----
  const t0 = today();
  const day = parseInt(t0.slice(8), 10);
  const rec = {
    schemaVersion: 6, savedAt: 9, transactions: [],
    accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }],
    recurring: [
      { id: 'r1', title: 'Rent', amount: 100, accountId: 'main', dayOfMonth: 1 },
      { id: 'r2', title: 'Later', amount: 50, accountId: 'main', dayOfMonth: 31 }
    ],
    lastRecurringProcessedMonth: t0.slice(0, 7)   // legacy marker
  };
  const b3 = boot(FILE, { storage: { jamnian_v5_clean: JSON.stringify(rec), jamnian_wizard_v5_done: 'true' } });
  await waitFor(() => { const x = st(b3.w); return x && x.lastRecurringProcessedMonth === '' && x.recurring[0].lastProcessedMonth === t0.slice(0, 7); });
  const s3 = st(b3.w);
  const lastDay = new Date(parseInt(t0.slice(0, 4)), parseInt(t0.slice(5, 7)), 0).getDate();
  console.log('  info: today day', day, 'last day', lastDay, 'recurring txs:', s3.transactions.length, 'markers:', s3.recurring.map(r => r.lastProcessedMonth).join(','));
  ok(b3.errors.length === 0, 'recurring boot clean: ' + JSON.stringify(b3.errors));
  ok(s3.lastRecurringProcessedMonth === '', 'legacy month marker converted');
  ok(s3.recurring[0].lastProcessedMonth === t0.slice(0, 7), 'bill due earlier marked processed (legacy)');

  // ---- 8. fresh month, nothing processed yet -> both due bills created, once ----
  const rec2 = JSON.parse(JSON.stringify(rec)); rec2.lastRecurringProcessedMonth = '2000-01'; rec2.savedAt = 11;
  const b4 = boot(FILE, { storage: { jamnian_v5_clean: JSON.stringify(rec2), jamnian_wizard_v5_done: 'true' } });
  const expected = 1 + (lastDay <= day ? 1 : 0);
  await waitFor(() => { const x = st(b4.w); return x && x.transactions.length === expected; });
  await sleep(100);
  const s4 = st(b4.w);
  ok(s4.transactions.length === expected, `recurring created ${s4.transactions.length}, expected ${expected}`);
  b4.w.document.dispatchEvent(new b4.w.Event('visibilitychange'));
  await sleep(150);
  ok(st(b4.w).transactions.length === expected, 'no duplicates on re-render');

  // ---- 9. export: cancel must not mark as backed up ----
  const b5 = boot(FILE, {
    storage: { jamnian_v5_clean: JSON.stringify({ schemaVersion: 6, savedAt: 3, transactions: [{ id: 'z', date: today(), note: 'n', amount: 1, type: 'expense', tagId: 'other', tagName: 'o', tagColor: '#000', accountId: 'main', accountName: 'c', currency: 'THB' }], unsavedChangesCount: 7 }), jamnian_wizard_v5_done: 'true' },
    beforeParse(win) {
      win.File = function (parts, name, o) { this.name = name; };
      Object.defineProperty(win.navigator, 'canShare', { value: () => true, configurable: true });
      Object.defineProperty(win.navigator, 'share', { value: () => Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' })), configurable: true });
    }
  });
  await waitFor(() => !!st(b5.w));
  await sleep(200);
  const r1 = await b5.w.triggerExportVaultJson(false);
  ok(r1 === false, 'cancelled export returns false');
  ok(st(b5.w).everExported === false && st(b5.w).unsavedChangesCount === 7, 'cancelled export does not mark data as backed up');
  Object.defineProperty(b5.w.navigator, 'share', { value: () => Promise.resolve(), configurable: true });
  const r2 = await b5.w.triggerExportVaultJson(false);
  ok(r2 === true && st(b5.w).everExported === true && st(b5.w).unsavedChangesCount === 0, 'successful export marks backed up');
  ok(st(b5.w).lastVaultExportDate === today(), 'export date stored');

  // ---- 10. persisted export date survives reload ----
  const b6 = boot(FILE, { storage: { jamnian_v5_clean: JSON.stringify(Object.assign(st(b5.w), { lastVaultExportDate: '2020-01-01' })), jamnian_wizard_v5_done: 'true' } });
  await waitFor(() => b6.d.getElementById('notificationBadgeCount').style.display === 'flex');
  ok(st(b6.w).lastVaultExportDate === '2020-01-01', 'lastVaultExportDate is not reset on launch');
  ok(b6.d.getElementById('notificationBadgeCount').style.display === 'flex', 'old backup triggers a notification badge');

  // ---- 11. import (replace); since 1.65 there is no safety snapshot / undo ----
  const b7 = boot(FILE, { storage: { jamnian_v5_clean: JSON.stringify({ schemaVersion: 6, savedAt: 3, transactions: [{ id: 'k1', date: today(), note: 'keep me', amount: 9, type: 'expense', tagId: 'other', tagName: 'o', tagColor: '#000', accountId: 'main', accountName: 'c', currency: 'THB' }] }), jamnian_wizard_v5_done: 'true' } });
  await waitFor(() => !!st(b7.w));
  await sleep(200);
  const fileInput = b7.d.getElementById('jsonFileInput');
  const payload = JSON.stringify({ transactions: [{ id: 'n1', date: today(), note: 'imported', amount: 77, type: 'income', tagId: 'salary', tagName: 's', tagColor: '#0a0', accountId: 'main', accountName: 'c', currency: 'THB' }], tags: [] });
  const fakeFile = new b7.w.File([payload], 'v.json', { type: 'application/json' });
  Object.defineProperty(fileInput, 'files', { value: [fakeFile], configurable: true });
  fileInput.dispatchEvent(new b7.w.Event('change', { bubbles: true }));
  // reading the file is asynchronous: wait for the question instead of a fixed 0.4 s
  await waitFor(() => b7.d.getElementById('restoreChoiceModal').style.display === 'flex');
  // the phone already has an entry, so the app asks: merge or replace. This check is about "replace".
  ok(b7.d.getElementById('restoreChoiceModal').style.display === 'flex', 'phone has data: asks merge or replace');
  b7.d.getElementById('restoreReplaceBtn').click();
  await waitFor(() => { const x = st(b7.w); return x && x.transactions.length === 1 && x.transactions[0].note === 'imported'; });
  const s7 = st(b7.w);
  ok(s7.transactions.length === 1 && s7.transactions[0].note === 'imported', 'import replaced data');
  ok(!b7.w.localStorage.getItem('jamnian_safety_snapshot_v1'), 'no safety snapshot is written any more (1.65)');
  ok(!b7.d.getElementById('restoreSnapshotBtn'), 'no undo button in Settings (1.65)');
  ok(b7.errors.length === 0, 'import/restore no errors: ' + JSON.stringify(b7.errors));

  // ---- 12. day rollover ----
  const b8 = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true' } });
  await waitFor(() => !!b8.d.getElementById('entryDateInput').value);
  await sleep(200);
  let fakeNow = new Date(); fakeNow.setDate(fakeNow.getDate() + 1);
  const RealDate = b8.w.Date;
  b8.w.Date = class extends RealDate { constructor(...a) { if (a.length === 0) { super(fakeNow.getTime()); } else { super(...a); } } static now() { return fakeNow.getTime(); } };
  b8.w.document.dispatchEvent(new b8.w.Event('visibilitychange'));
  const tmr = `${fakeNow.getFullYear()}-${String(fakeNow.getMonth() + 1).padStart(2, '0')}-${String(fakeNow.getDate()).padStart(2, '0')}`;
  await waitFor(() => b8.d.getElementById('entryDateInput').value === tmr);
  ok(b8.d.getElementById('entryDateInput').value === tmr, 'entry date follows the new day');

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
}

// ==================== part: bugfix (was bugfix.js) ====================
async function part_bugfix() {
const { boot, sleep } = require('./harness');
const FILE = 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
const TODAY = '2026-06-12';
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (o) => Object.assign({ id: 'x' + Math.random().toString(36).slice(2, 8), date: TODAY, note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const base = o => Object.assign({ schemaVersion: 6, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15 }, o);
async function open(state, extra) {
  const b = boot(FILE, Object.assign({ beforeParse: freeze(TODAY), storage: Object.assign({ jamnian_wizard_v5_done: 'true' }, state ? { jamnian_v5_clean: JSON.stringify(state) } : {}) }, extra || {}));
  await sleep(450);
  return b;
}

await (async () => {
  // ---- 1. history rows are never truncated ----
  const longNote = 'ค่าอาหารกลางวันร้านอร่อยมากกับเพื่อนร่วมงานทั้งแผนกที่ห้างใหญ่ใจกลางเมือง';
  let b = await open(base({ transactions: [tx({ note: longNote, amount: 12345.5 })] }));
  const row = b.d.querySelector('#transactionTableBody tr');
  ok(!!row, 'history row rendered');
  ok(row.textContent.includes(longNote), 'full description is in the row');
  ok(!/truncate|max-w-\[120px\]/.test(row.innerHTML), 'row has no truncating classes');
  const amountCell = row.querySelectorAll('td')[2];
  ok(/whitespace-nowrap/.test(amountCell.className) && /฿12,345\.50/.test(amountCell.textContent), 'amount cell never wraps and shows the whole amount: ' + amountCell.textContent.trim());
  ok(b.d.querySelectorAll('thead th').length === 3, 'header matches 3 columns');
  // 1.67: the list starts on รายวัน (today), so the row shows the short dd-MMM date
  ok(b.d.querySelector('#transactionTableBody td').textContent.trim() === '12-Jun', 'date column present (dd-MMM): ' + b.d.querySelector('#transactionTableBody td').textContent.trim());

  // ---- 2. editing a savings transfer keeps it a savings transfer ----
  const accounts = [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'sav', name: 'Savings', currency: 'THB' }, { id: 'bk', name: 'Bank', currency: 'THB' }];
  const savTx = tx({ id: 'sv1', note: 'ออม', amount: 500, type: 'transfer', tagId: 'savings', tagName: '🐷 หักเก็บเข้า Savings', tagColor: '#D4AF37', toAccountId: 'sav', toAccountName: 'Savings' });
  b = await open(base({ accounts, goalName: 'g', goalTarget: 1000, goalStart: '2026-06-01', transactions: [savTx] }));
  b.w.openEditModal('sv1');
  b.d.getElementById('editTxAmount').value = '800';
  fire(b.w, b.d.getElementById('editTxForm'), 'submit'); await sleep(40);
  b.d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  let t = st(b.w).transactions.find(x => x.id === 'sv1');
  ok(t.amount === 800 && t.tagId === 'savings' && /🐷/.test(t.tagName) && t.type === 'transfer', 'savings transfer stays savings after edit: ' + t.tagId + ' / ' + t.tagName);
  ok(/80%/.test(b.d.getElementById('todaySummaryGoals').textContent), 'goal still counts it: ' + b.d.getElementById('todaySummaryGoals').textContent);
  b.w.openEditModal('sv1');
  // (2.0: a transfer must go to another wallet, so the new destination is Bank, not the source Cash)
  b.d.getElementById('editTxToAccount').value = 'bk';
  fire(b.w, b.d.getElementById('editTxForm'), 'submit'); await sleep(40);
  b.d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  t = st(b.w).transactions.find(x => x.id === 'sv1');
  ok(t.tagId === 'savings' && /หักเก็บเข้า Bank/.test(t.tagName), 'destination name updates in the label: ' + t.tagName);
  // an ordinary transfer is unaffected
  const plain = tx({ id: 'pl1', note: 'โอน', amount: 100, type: 'transfer', tagId: 'transfer', tagName: '🔄 โอนเงิน', toAccountId: 'sav', toAccountName: 'Savings' });
  b = await open(base({ accounts, transactions: [plain] }));
  b.w.openEditModal('pl1'); b.d.getElementById('editTxAmount').value = '120';
  fire(b.w, b.d.getElementById('editTxForm'), 'submit'); await sleep(40);
  b.d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  t = st(b.w).transactions.find(x => x.id === 'pl1');
  ok(t.tagId === 'transfer' && !/🐷/.test(t.tagName), 'plain transfer is still plain');

  // ---- 3. foreign-currency entries survive editing ----
  for (const id of ['transactionCurrencySelect', 'newAccountCurrency', 'wizardCurrencySelect']) {
    const vals = [...b.d.getElementById(id).options].map(o => o.value).join(',');
    ok(vals === 'THB,USD', `${id} offers only THB and USD by default (${vals})`);
  }
  b = await open(base({ transactions: [tx({ id: 'eu1', note: 'ของฝาก', amount: 20, currency: 'EUR' })] }));
  ok(st(b.w).currencies.includes('EUR'), 'a currency already used by old data is switched on automatically');
  b.w.openEditModal('eu1');
  ok(b.d.getElementById('editTxCurrency').value === 'EUR', 'edit form shows EUR');
  fire(b.w, b.d.getElementById('editTxForm'), 'submit'); await sleep(40);
  ok(b.d.getElementById('actionConfirmModal').style.display === 'none' && st(b.w).transactions[0].currency === 'EUR', 'no-op edit keeps EUR and asks nothing');
  b.w.openEditModal('eu1'); b.d.getElementById('editTxAmount').value = '25';
  fire(b.w, b.d.getElementById('editTxForm'), 'submit'); await sleep(40);
  b.d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  ok(st(b.w).transactions[0].currency === 'EUR' && st(b.w).transactions[0].amount === 25, 'edit of a EUR entry keeps EUR');

  // ---- 4. wizard: skip invents nothing ----
  b = boot(FILE, { beforeParse: freeze(TODAY) });
  await sleep(500);
  ok(b.d.getElementById('setupWizard').style.display === 'flex', 'wizard shown on first run');
  // 1.48: no skip button; the setup with only a name invents nothing either
  ok(!b.d.getElementById('wizardSkipBtn'), 'no skip button');
  b.d.getElementById('wizardNameInput').value = 'นัท';
  b.d.getElementById('wizardNextBtn').click(); await sleep(60);
  b.w.closeSetupWizard(); await sleep(20);
  ok(st(b.w).transactions.length === 0, 'setup with no salary creates no entries (was: a fake 35,000 salary)');
  ok(b.d.getElementById('setupWizard').style.display === 'none' && b.w.localStorage.getItem('jamnian_wizard_v5_done') === 'true', 'wizard closed and remembered');

  // ---- 5. wizard re-run never overwrites real data ----
  const salaryTx = tx({ id: 'sal1', note: '💰 เงินเดือน (แก้เอง)', amount: 41000, type: 'income', tagId: 'salary', tagName: 'เงินเดือน', date: '2026-06-01' });
  b = await open(base({ accounts: [{ id: 'main', name: 'Old name', currency: 'THB' }], transactions: [salaryTx, tx({ id: 'o1', accountName: 'Old name' })] }));
  b.w.openSetupWizard();
  b.d.getElementById('wizardNameInput').value = 'นัท'; // 1.47: a name is required
  b.d.getElementById('wizardAccountNameInput').value = 'กระเป๋าใหม่';
  b.d.getElementById('wizardCurrencySelect').value = 'USD';
  b.d.getElementById('wizardSalaryInput').value = '99999';
  b.d.getElementById('wizardCreateVaultBtn').click(); await sleep(400);
  const s5 = st(b.w);
  ok(s5.transactions.filter(x => /เงินเดือน/.test(x.note)).length === 1 && s5.transactions.find(x => x.id === 'sal1').amount === 41000, 'existing salary entry kept as it was');
  ok(s5.accounts[0].name === 'กระเป๋าใหม่' && s5.transactions.every(x => x.accountName === 'กระเป๋าใหม่'), 'account rename propagates to entries');
  ok(s5.accounts[0].currency === 'THB', 'currency of a wallet with entries is not changed');

  // ---- 6. CSV export neutralises spreadsheet formulas ----
  // 1.58: the Excel button opens a period picker; choose "own dates" with a wide range, then press the export button
  const exportAll = async (bb) => {
    const dd = bb.d, ww = bb.w;
    dd.getElementById('exportExcelBtn').click(); await sleep(30);
    dd.querySelector('#xpModeBtns [data-xp-mode="custom"]').click(); await sleep(20);
    for (const [id, v] of [['xpStart', '2000-01-01'], ['xpEnd', '2099-12-31']]) { dd.getElementById(id).value = v; fire(ww, dd.getElementById(id), 'change'); }
    await sleep(20);
    dd.getElementById('xpOkBtn').click(); await sleep(150);
  };
  let captured = null;
  b = await open(base({ transactions: [tx({ note: '=HYPERLINK("http://x")', amount: 5 }), tx({ note: '+1+1', amount: 6 }), tx({ note: 'ปกติ "quote"', amount: 7 })] }), {
    beforeParse(w) { w.XLSX = undefined; w.URL.createObjectURL = blob => { captured = blob; return 'blob:x'; }; w.URL.revokeObjectURL = () => {}; }
  });
  await exportAll(b);
  ok(!!captured, 'CSV fallback produced a file when XLSX is unavailable');
  if (captured) {
    const text = await new Promise(res => { const fr = new b.w.FileReader(); fr.onload = () => res(fr.result); fr.readAsText(captured); });
    ok(text.includes('"\'=HYPERLINK(""http://x"")"') && text.includes('"\'+1+1"'), 'formulas are prefixed with an apostrophe');
    ok(text.includes('"ปกติ ""quote"""'), 'quotes are escaped');
  }

  // ---- 7. Excel export: share sheet first, fall back to download ----
  let written = 0, shared = 0, sharedName = '';
  const xlsxStub = (w) => { w.XLSX.write = () => new Uint8Array([1, 2, 3]); w.XLSX.writeFile = () => { written++; }; };
  b = await open(base({ transactions: [tx({})] }), { beforeParse(w) { xlsxStub(w); Object.defineProperty(w.navigator, 'canShare', { value: () => true, configurable: true }); Object.defineProperty(w.navigator, 'share', { value: async (o) => { shared++; sharedName = o.files[0].name; }, configurable: true }); } });
  await exportAll(b);
  ok(shared === 1 && written === 0 && /\.xlsx$/.test(sharedName), 'xlsx goes to the share sheet: ' + sharedName);
  written = 0; shared = 0;
  b = await open(base({ transactions: [tx({})] }), { beforeParse(w) { xlsxStub(w); Object.defineProperty(w.navigator, 'canShare', { value: () => true, configurable: true }); Object.defineProperty(w.navigator, 'share', { value: async () => { const e = new Error('x'); e.name = 'AbortError'; throw e; }, configurable: true }); } });
  await exportAll(b);
  ok(written === 0 && /ยกเลิก/.test(b.d.getElementById('portabilityStatus').textContent), 'cancelling the share sheet does not trigger a second download');
  written = 0;
  b = await open(base({ transactions: [tx({})] }), { beforeParse(w) { xlsxStub(w); } });
  await exportAll(b);
  ok(written === 1, 'without share support it falls back to a file download');

  ok(b.errors.length === 0, 'no runtime errors: ' + JSON.stringify(b.errors));

  // ---- review round: budget window must always contain today ----
  {
    const openAt = async (day, extra) => {
      const bb = boot(FILE, { beforeParse: freeze(day), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base(extra)) } });
      await sleep(400);
      return bb;
    };
    const label = bb => bb.d.getElementById('budgetPeriodLabel').textContent;
    // start day 1; 1 Aug 2026 is Saturday so the next start rolls back to Fri 31 Jul
    let bb = await openAt('2026-07-31', { budget: { startDay: 1, mode: 'cycleDay', weekendRollback: true } });
    // 1.73: the card shows "📅 first day – last day"; a moved start is explained behind ⓘ (#budgetShiftInfo)
    ok(/31-Jul-26 – 31-Aug-26/.test(label(bb)), 'on 31 Jul the new cycle has started (today inside the window): ' + label(bb));
    bb = await openAt('2026-07-30', { budget: { startDay: 1, mode: 'cycleDay', weekendRollback: true } });
    ok(/01-Jul-26 – 30-Jul-26/.test(label(bb)), 'on 30 Jul still the July cycle (ends the day before the moved start): ' + label(bb));
    // start day 31 in a 30-day month without a holiday: no "shifted" note
    bb = await openAt('2026-09-30', { budget: { startDay: 31, mode: 'cycleDay', weekendRollback: true } });
    ok(/30-Sep-26 –/.test(label(bb)) && bb.d.getElementById('budgetShiftInfoBtn').style.display === 'none' && !/เลื่อน/.test(bb.d.getElementById('budgetShiftInfo').textContent), 'clamp to month end is not called a holiday shift: ' + label(bb));
    // goal percentage never rounds up to 100
    bb = await openAt('2026-07-15', { goals: [{ id: 'g1', name: 'เที่ยว', target: 30000, keywords: [], start: '' }], transactions: [tx({ date: '2026-07-15', tagId: 'savings', tagName: '🐷 เงินออมและเงินเก็บ', amount: 29900, goalId: 'g1' })] });
    ok(/\(99%\)/.test(bb.d.getElementById('todaySummaryGoals').textContent) && !/🏆/.test(bb.d.getElementById('todaySummaryGoals').textContent), '29,900 / 30,000 shows 99%: ' + bb.d.getElementById('todaySummaryGoals').textContent);
    // a longer normal-category keyword beats a short goal keyword
    bb = await openAt('2026-07-15', { goals: [{ id: 'g2', name: 'ซื้อรถ', target: 100000, keywords: [], start: '' }] });
    bb.d.getElementById('newTagName').value = 'รถสาธารณะ';
    bb.d.getElementById('newTagKeywords').value = 'รถเมล์';
    bb.d.getElementById('newTagType').value = 'expense';
    fire(bb.w, bb.d.getElementById('addTagForm'), 'submit'); await sleep(40);
    const chatB = text => { const i = bb.d.getElementById('chatInput'); i.value = text; fire(bb.w, i, 'input'); fire(bb.w, bb.d.getElementById('chatEntryForm'), 'submit'); };
    chatB('ค่ารถเมล์ 20'); await sleep(60);
    let lt = st(bb.w).transactions[0];
    ok(lt.tagId !== 'savings' && !lt.goalId, '"ค่ารถเมล์ 20" stays a normal expense with goal "ซื้อรถ": ' + lt.tagName);
    chatB('รถ 500'); await sleep(60);
    lt = st(bb.w).transactions[0];
    ok(lt.goalId === 'g2' && lt.tagId === 'savings', '"รถ 500" still goes to the goal');
    // a custom holiday on an excluded date counts (1 Dec 2026 is Tuesday)
    bb = await openAt('2026-11-15', { budget: { startDay: 1, mode: 'cycleDay', weekendRollback: true, excludedHolidays: ['2026-12-01'] } });
    bb.d.getElementById('newHolidayDate').value = '2026-12-01';
    bb.d.getElementById('newHolidayName').value = 'หยุดบริษัท';
    fire(bb.w, bb.d.getElementById('addCustomHolidayForm'), 'submit'); await sleep(60);
    ok(/หยุดบริษัท/.test(bb.d.getElementById('holidayPayPreview').textContent), 'custom holiday on an excluded date shifts the cycle: ' + bb.d.getElementById('holidayPayPreview').textContent);
    ok(bb.errors.length === 0, 'no runtime errors (review round): ' + JSON.stringify(bb.errors));

    // salary prompt answered for this cycle must not return after reopening the app (10 Jun 2026 is a Wednesday)
    const cyc = { budget: { startDay: 10, mode: 'cycleDay', weekendRollback: true } };
    bb = await openAt('2026-06-12', cyc);
    await sleep(900);
    ok(bb.d.getElementById('paycheckPromptModal').style.display === 'flex', 'control: prompt shows on the first open of the cycle');
    bb = await openAt('2026-06-12', Object.assign({ lastSalaryProcessedCycle: '2026-06-10' }, cyc));
    await sleep(900);
    ok(bb.d.getElementById('paycheckPromptModal').style.display !== 'flex', 'reopen: prompt stays closed once shown for this cycle');
    ok(st(bb.w).lastSalaryProcessedCycle === '2026-06-10', 'lastSalaryProcessedCycle survives loading');
  }
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
}

// ==================== part: v156 (was v156.js) ====================
async function part_v156() {
// JamNian dev tool (not needed on the phone). Version 1.56: when a typed entry would go to "อื่นๆ" (the app does not
// know the word), the preview offers "เลือกหมวด ▾" before saving, and the saved message offers "เลือกหมวด" after saving.
// The chosen category is remembered for that word (with a way back). Works in simple mode. Usage: node v156.js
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
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', simpleMode: true, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [] }, o);
async function open(state, extra) {
  const b = boot(FILE, Object.assign({ simple: true, beforeParse: freeze('2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_simple_v1: '1', jamnian_v5_clean: JSON.stringify(state) } }, extra || {}));
  await sleep(600);
  return b;
}
const pickerShown = d => d.getElementById('tagPickModal').style.display === 'flex';

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 56), 'APP_VERSION >= 1.56: ' + v);
  let b = await open(base({}));
  let { w, d } = b;
  ok(d.body.classList.contains('simple-mode'), 'simple mode on (category box hidden)');
  const ci = d.getElementById('chatInput');
  const type = async s => { ci.value = s; fire(w, ci, 'input'); await sleep(30); };
  const send = async () => { fire(w, d.getElementById('chatEntryForm'), 'submit'); await sleep(120); };
  const toast = () => T(d.getElementById('toastMessage'));
  const toastBtn = () => d.getElementById('toastActionBtn');

  // known word: no button
  await type('กาแฟ 65');
  ok(!d.getElementById('previewPickTagBtn'), 'known word: normal label, no button');

  // ---------- before saving ----------
  await type('ฟิกเกอร์ 350');
  const btn = d.getElementById('previewPickTagBtn');
  ok(btn && /อื่นๆ • เลือกหมวด/.test(T(btn)), 'unknown word: "อื่นๆ • เลือกหมวด ▾" button: ' + T(d.getElementById('previewTagBadge')));
  btn.click(); await sleep(30);
  ok(pickerShown(d) && /ฟิกเกอร์/.test(T(d.getElementById('tagPickNote'))), 'picker opens with the word');
  const opts = [...d.querySelectorAll('#tagPickList [data-pick-tag]')].map(x => x.getAttribute('data-pick-tag'));
  ok(opts.includes('shopping') && !opts.includes('other') && !opts.includes('savings') && !opts.includes('salary'), 'picker: expense categories only: ' + opts.join(','));
  d.querySelector('#tagPickList [data-pick-tag="shopping"]').click(); await sleep(30);
  ok(!pickerShown(d), 'picker closes');
  const shopName = st(w).tags.find(t => t.id === 'shopping').name;
  ok(/เปลี่ยน/.test(T(d.getElementById('previewTagBadge'))) && T(d.getElementById('previewTagBadge')).includes(shopName), 'preview shows the chosen category, changeable: ' + T(d.getElementById('previewTagBadge')));
  await send();
  let s = st(w);
  ok(s.transactions[0].note === 'ฟิกเกอร์' && s.transactions[0].tagId === 'shopping', 'saved in the chosen category');
  ok(s.tags.find(t => t.id === 'shopping').keywords.includes('ฟิกเกอร์'), 'word remembered for that category');
  ok(/จำไว้ว่า "ฟิกเกอร์"/.test(toast()) && toastBtn().style.display !== 'none' && /ไม่ต้องจำ/.test(T(toastBtn())), 'message says it was remembered, with "ไม่ต้องจำ": ' + toast());
  ok(d.getElementById('overrideTagSelect').value === 'auto', 'choice was for that entry only');
  await type('ฟิกเกอร์ 120');
  ok(!d.getElementById('previewPickTagBtn') && T(d.getElementById('previewTagBadge')).includes(shopName), 'next time: category picked automatically');
  await type('');
  // "ไม่ต้องจำ"
  await type('ตุ๊กตาหมี 200');
  d.getElementById('previewPickTagBtn').click(); await sleep(20);
  d.querySelector('#tagPickList [data-pick-tag="shopping"]').click(); await sleep(20);
  await send();
  toastBtn().click(); await sleep(50);
  ok(!st(w).tags.find(t => t.id === 'shopping').keywords.includes('ตุ๊กตาหมี') && st(w).transactions[0].tagId === 'shopping', '"ไม่ต้องจำ": word forgotten, entry stays');
  // choose, then empty the box: the choice is dropped
  await type('ของเล่นเด็ก 99');
  d.getElementById('previewPickTagBtn').click(); await sleep(20);
  d.querySelector('#tagPickList [data-pick-tag="shopping"]').click(); await sleep(20);
  await type('');
  ok(d.getElementById('overrideTagSelect').value === 'auto', 'emptying the box drops the choice');
  // "อื่นๆ ไว้ก่อน"
  await type('ของเล่นเด็ก 99');
  d.getElementById('previewPickTagBtn').click(); await sleep(20);
  d.getElementById('tagPickCancelBtn').click(); await sleep(20);
  ok(!pickerShown(d) && d.getElementById('previewPickTagBtn'), '"อื่นๆ ไว้ก่อน" closes, still "อื่นๆ"');

  // ---------- after saving ----------
  await send();
  s = st(w);
  const tx = s.transactions[0];
  ok(tx.note === 'ของเล่นเด็ก' && tx.tagId === 'other', 'saved as อื่นๆ');
  ok(/อยู่ในหมวด อื่นๆ/.test(toast()) && /เลือกหมวด/.test(T(toastBtn())), 'message offers "เลือกหมวด": ' + toast());
  toastBtn().click(); await sleep(30);
  ok(pickerShown(d), 'picker opens from the message');
  d.querySelector('#tagPickList [data-pick-tag="shopping"]').click(); await sleep(60);
  s = st(w);
  ok(s.transactions.find(t => t.id === tx.id).tagId === 'shopping', 'entry moved to the chosen category');
  ok(s.tags.find(t => t.id === 'shopping').keywords.includes('ของเล่นเด็ก'), 'word remembered');
  ok(/ย้าย "ของเล่นเด็ก"/.test(toast()) && /เลิกทำ/.test(T(toastBtn())), 'message with เลิกทำ: ' + toast());
  toastBtn().click(); await sleep(60);
  s = st(w);
  ok(s.transactions.find(t => t.id === tx.id).tagId === 'other' && !s.tags.find(t => t.id === 'shopping').keywords.includes('ของเล่นเด็ก'), 'เลิกทำ: back to อื่นๆ, word forgotten');

  // known word: the usual message, no button
  await type('กาแฟ 65'); await send();
  ok(/บันทึก "กาแฟ"/.test(toast()) && toastBtn().style.display === 'none', 'known word: usual message, no button');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  // English
  b = await open(base({ lang: 'en' }), { storage: { jamnian_wizard_v5_done: 'true', jamnian_lang_v1: 'en', jamnian_simple_v1: '1', jamnian_v5_clean: JSON.stringify(base({ lang: 'en' })) } });
  ({ w, d } = b); await sleep(200);
  const ci2 = d.getElementById('chatInput'); ci2.value = 'zorblax 50'; fire(w, ci2, 'input'); await sleep(30);
  ok(/choose a category/.test(T(d.getElementById('previewTagBadge'))), 'English button: ' + T(d.getElementById('previewTagBadge')));

  console.log((failN ? 'FAILED' : 'OK') + ' v156: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v155 (was v155.js) ====================
async function part_v155() {
// JamNian dev tool (not needed on the phone). Version 1.55: Settings → หมวดหมู่ shows one row per category with a
// "ไลฟ์สไตล์" switch (was a small 🍽️✓/✗ button), the add form has the same switch, and deleting a category asks first.
// Usage: node v155.js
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
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [{ id: 'a1', date: '2026-12-15', note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }] }, o);
async function open(state, extra) {
  const b = boot(FILE, Object.assign({ beforeParse: freeze('2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } }, extra || {}));
  await sleep(600);
  return b;
}
const confirmShown = d => d.getElementById('actionConfirmModal').style.display === 'flex';

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 55), 'APP_VERSION >= 1.55: ' + v);
  let b = await open(base({}));
  let { w, d } = b;
  const list = d.getElementById('tagListContainer');
  const row = id => list.querySelector(`[data-tag-row="${id}"]`);
  const sw = id => list.querySelector(`input[data-toggle-living="${id}"]`);
  ok(list.querySelectorAll('[data-tag-row]').length === st(w).tags.length, 'one row per category');
  ok(!/🍽️[✓✗]/.test(T(list)), 'no 🍽️✓ / ✗ buttons left');
  ok(sw('food') && sw('food').type === 'checkbox' && sw('food').checked, 'food: a switch, on');
  ok(sw('food').nextElementSibling && sw('food').nextElementSibling.classList.contains('jn-switch'), 'same switch look as "จำกัดงบไลฟ์สไตล์"');
  ok(sw('bills') && !sw('bills').checked, 'bills: switch off by default');
  ok(!sw('savings') && !sw('salary'), 'no switch on savings and income categories');
  ok(/ไลฟ์สไตล์/.test(T(row('food'))) && /ข้าว/.test(T(row('food'))), 'row shows the name, words and "ไลฟ์สไตล์": ' + T(row('food')));
  ok(/สวิตช์ "ไลฟ์สไตล์" เปิด/.test(T(d.querySelector('[data-section="tags"]') || d.body)), 'explanation above the list');

  // switch off / on
  sw('food').click(); await sleep(50);
  ok(st(w).tags.find(t => t.id === 'food').inLiving === false && !sw('food').checked, 'switch off: food no longer counts');
  sw('food').click(); await sleep(50);
  ok(st(w).tags.find(t => t.id === 'food').inLiving === true && sw('food').checked, 'switch on again');

  // delete asks first
  const n0 = st(w).tags.length;
  row('food').querySelector('[data-remove-tag]').click(); await sleep(30);
  ok(confirmShown(d) && /ลบหมวดหมู่นี้ใช่หรือไม่/.test(T(d.getElementById('actionConfirmModal'))), 'delete: confirm shown');
  ok(/1 รายการที่ใช้หมวดนี้อยู่/.test(T(d.getElementById('actionConfirmModal'))), 'confirm says how many entries use it');
  d.getElementById('actionConfirmCancelBtn').click(); await sleep(30);
  ok(st(w).tags.length === n0 && !!row('food'), 'cancel: category kept');
  row('bills').querySelector('[data-remove-tag]').click(); await sleep(30);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(50);
  ok(st(w).tags.length === n0 - 1 && !st(w).tags.some(t => t.id === 'bills') && !row('bills'), 'confirm: category deleted');
  ok(!row('other') || !row('other').querySelector('[data-remove-tag]'), '"อื่นๆ" cannot be deleted');

  // add form
  const grp = d.getElementById('newTagLivingGroup');
  ok(grp && grp.style.display !== 'none' && d.getElementById('newTagLiving').checked, 'add form: switch shown, on by default');
  d.getElementById('newTagName').value = 'ค่าเทอม';
  d.getElementById('newTagLiving').checked = false;
  fire(w, d.getElementById('addTagForm'), 'submit'); await sleep(50);
  const t1 = st(w).tags.find(t => t.name === 'ค่าเทอม');
  ok(t1 && t1.inLiving === false && sw(t1.id) && !sw(t1.id).checked, 'new category with the switch off does not count');
  ok(d.getElementById('newTagLiving').checked, 'form switch back on for the next one');
  d.getElementById('newTagType').value = 'income'; fire(w, d.getElementById('newTagType'), 'change');
  ok(grp.style.display === 'none', 'income type: switch hidden');
  d.getElementById('newTagName').value = 'โบนัสพิเศษ';
  fire(w, d.getElementById('addTagForm'), 'submit'); await sleep(50);
  const t2 = st(w).tags.find(t => t.name === 'โบนัสพิเศษ');
  ok(t2 && t2.type === 'income' && typeof t2.inLiving === 'undefined' && !sw(t2.id), 'income category: no switch');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  // English
  b = await open(base({ lang: 'en' }), { storage: { jamnian_wizard_v5_done: 'true', jamnian_lang_v1: 'en', jamnian_v5_clean: JSON.stringify(base({ lang: 'en' })) } });
  ({ w, d } = b); await sleep(300);
  ok(/Lifestyle/.test(T(d.querySelector('[data-tag-row="food"]'))) && /Counts as lifestyle/.test(T(d.getElementById('newTagLivingGroup'))), 'English labels');

  console.log((failN ? 'FAILED' : 'OK') + ' v155: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v166 (was v166.js) ====================
async function part_v166() {
// JamNian dev tool (not needed on the phone). Version 1.66: Settings -> categories: tapping a name opens the row and shows the FULL NAME;
// the keyword line stays the short 3-word version.
// Usage: node v166.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 66), 'APP_VERSION >= 1.66: ' + v);
  const appCss = fs.readFileSync(path.join(ROOT, 'frontend', 'css', 'app.css'), 'utf8');
  const state = { schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'be', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }],
    planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
    budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] };
  const LONG = 'Very long category name that cannot fit on one line of a small phone screen';
  // first open: get the default categories, then reopen with a long name and many keywords on "food"
  const b0 = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(400);
  const s1 = st(b0.w);
  const food = s1.tags.find(t => t.id === 'food');
  food.name = LONG; food.keywords = ['a1', 'b2', 'c3', 'd4', 'e5', 'f6'];
  const b = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(s1) } });
  await sleep(500);
  const { d } = b;
  const row = () => d.querySelector('[data-tag-row="food"]');
  const nm = () => row().querySelector('.tag-name');
  const closedKw = row().querySelector('.tag-kw').textContent;
  ok(closedKw && closedKw !== 'a1, b2, c3, d4, e5, f6', 'closed: keyword line is the short version: ' + closedKw);
  ok(nm().textContent.trim() === LONG, 'long name rendered in full in the DOM: ' + nm().textContent);
  row().querySelector('[data-tag-toggle]').click();
  ok(row().classList.contains('tag-row-open'), 'tap opens the row');
  ok(row().querySelector('.tag-kw').textContent === closedKw, 'open: keyword line equals the closed text: ' + closedKw);
  ok(nm().textContent.trim() === LONG && !row().hasAttribute('data-kw-full'), 'open: full name, no keyword swap');
  const rule = (appCss.match(/\.tag-row-open \.tag-name \{([^}]*)\}/) || [])[1] || '';
  ok(/white-space:\s*normal/.test(rule) && /overflow:\s*visible/.test(rule) && /text-overflow:\s*clip/.test(rule), 'open name is not truncated (css): ' + rule);
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));
  console.log((failN ? 'FAILED' : 'OK') + ' v166: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack || e); process.exit(2); });
}

// ==================== part: v180 (was v180.js) ====================
async function part_v180() {
// JamNian dev tool (not needed on the phone). Version 1.80: time of day on entries.
// - an entry logged today keeps the time it is saved (tx.time 'HH:MM'); a back-dated one keeps only a period the user picks (tx.period m/n/e)
// - the history row shows "🌄 08:15" (time) or "🌃" (period only) under the date; old entries show nothing
// - the edit window can set a time, only a period, or nothing; moving an entry to another day turns its time into a period
// - Reports: spending by time of day and by day of the week; Excel has a Time column; a restore drops invalid values
// - a user manual inside the app (Settings → คู่มือการใช้งาน), Thai and English
// - 1.82: quick button keeps the picked period, English labels, CSV time column, manual closes on lock, old home backup code gone
// Usage: node v180.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null') || {};
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso).getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, amount, o) => Object.assign({ id, date, note: 'ข้าว', amount, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o || {});
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  vaultInitialized: true, planTabHintShown: true, firstBackupTipShown: true, everExported: true, unsavedChangesCount: 0, backupRemindDay: '2026-12-15', backupRemindDue: false,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [], recurring: [] }, o);
async function open(state, now) {
  const b = boot(FILE, { beforeParse: freeze(now || '2026-12-15T14:35:00'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, state.lang === 'en' ? { jamnian_lang_v1: 'en' } : {}) });
  await sleep(550);
  const pp = b.d.getElementById('paycheckPromptModal'); if (pp) pp.style.display = 'none';
  return b;
}
async function enter(b, text) {
  const inp = b.d.getElementById('chatInput');
  inp.value = text; fire(b.w, inp, 'input'); await sleep(30);
}
async function submit(b) { fire(b.w, b.d.getElementById('chatEntryForm'), 'submit'); await sleep(120); }
const chips = b => [...b.d.querySelectorAll('#periodChips [data-period]')];
const rowsOf = b => [...b.d.querySelectorAll('#transactionTableBody tr')];

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  ok((m => !!m && (Number(m[1]) > 1 || Number(m[2]) >= 80))(html.match(/var APP_VERSION = '(\d+)\.(\d+)'/)), 'APP_VERSION >= 1.80');

  // ---------- 1. logged today: the time it is saved ----------
  let b = await open(base({}));
  await enter(b, 'กาแฟ 65');
  ok(b.d.getElementById('periodChips').style.display === 'none', 'today: no period buttons');
  await submit(b);
  let t = st(b.w).transactions[0] || {};
  ok(t.note === 'กาแฟ' && t.time === '14:35' && !t.period, 'live entry gets the time now: ' + JSON.stringify(t));

  // ---------- 2. back-dated with a word: optional period buttons ----------
  b = await open(base({}));
  await enter(b, 'เมื่อวาน ข้าว 50');
  ok(b.d.getElementById('periodChips').style.display !== 'none' && chips(b).map(x => T(x)).join('|') === '🌄 เช้า|☀️ เที่ยง|🌃 เย็น–ค่ำ', 'yesterday: 3 period buttons: ' + chips(b).map(x => T(x)).join('|'));
  ok(chips(b).every(x => x.getAttribute('aria-pressed') === 'false'), 'no period is chosen by default');
  chips(b)[2].click(); await sleep(20);
  ok(chips(b)[2].getAttribute('aria-pressed') === 'true' && chips(b)[0].getAttribute('aria-pressed') === 'false', 'tap: evening-night chosen');
  chips(b)[2].click(); await sleep(20);
  ok(chips(b)[2].getAttribute('aria-pressed') === 'false', 'tap again: back to none');
  chips(b)[2].click(); await sleep(20);
  await submit(b);
  t = st(b.w).transactions[0] || {};
  ok(t.date === '2026-12-14' && t.period === 'e' && !t.time, 'back-dated with a period: ' + JSON.stringify(t));
  ok(b.d.getElementById('periodChips').style.display === 'none', 'after saving the buttons are gone');
  // not chosen: neither field
  await enter(b, 'เมื่อวานซืน น้ำ 20'); await submit(b);
  t = st(b.w).transactions[0] || {};
  ok(t.date === '2026-12-13' && !t.period && !t.time, 'back-dated without a choice has no time or period: ' + JSON.stringify(t));

  // ---------- 3. back-dated with the date field ----------
  b = await open(base({}));
  const dateIn = b.d.getElementById('entryDateInput');
  dateIn.value = '2026-12-10'; fire(b.w, dateIn, 'change'); await sleep(30);
  ok(b.d.getElementById('periodChips').style.display !== 'none' && chips(b).length === 3, 'another date in the date field shows the buttons');
  await enter(b, 'ข้าว 40');
  chips(b)[1].click(); await sleep(20);
  await submit(b);
  t = st(b.w).transactions[0] || {};
  ok(t.date === '2026-12-10' && t.period === 'n' && !t.time, 'date field + noon: ' + JSON.stringify(t));
  await enter(b, 'ข้าว 45');
  ok(chips(b).length === 3 && chips(b).every(x => x.getAttribute('aria-pressed') === 'false'), 'the choice is cleared after each save');
  dateIn.value = '2026-12-15'; fire(b.w, dateIn, 'change'); await sleep(30);
  ok(b.d.getElementById('periodChips').style.display === 'none', 'date back to today: buttons hidden');

  // ---------- 4. several lines: today gets the time, the back-dated line the period ----------
  b = await open(base({}));
  await enter(b, 'ข้าว 30\nเมื่อวาน กาแฟ 40');
  chips(b)[0].click(); await sleep(20);
  await submit(b);
  const ts = st(b.w).transactions;
  const today = ts.find(x => x.amount === 30) || {}, yest = ts.find(x => x.amount === 40) || {};
  ok(today.time === '14:35' && !today.period && yest.date === '2026-12-14' && yest.period === 'm' && !yest.time, 'batch: ' + JSON.stringify([today.time, today.period, yest.date, yest.period, yest.time]));

  // ---------- 5. the history row ----------
  b = await open(base({ transactions: [tx('a1', '2026-12-15', 10, { note: 'AAA', time: '08:15' }), tx('a2', '2026-12-15', 20, { note: 'BBB', period: 'e' }), tx('a3', '2026-12-15', 30, { note: 'CCC' }), tx('a4', '2026-12-15', 40, { note: 'DDD', time: '23:59' })] }));
  b.w.switchScreen('screen-list'); await sleep(40);
  b.d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(60);
  const row = n => rowsOf(b).find(r => new RegExp(n).test(r.textContent));
  const badge = n => { const r = row(n); const e = r && r.querySelector('[data-time-badge]'); return e ? T(e) : null; };
  ok(badge('AAA') === '🌄 08:15', 'time: ' + badge('AAA'));
  ok(badge('BBB') === '🌃', 'period only: icon alone: ' + badge('BBB'));
  ok(badge('CCC') === null && T(row('CCC').querySelector('td')) === '15 ธ.ค.', 'old entry: nothing added under the date: ' + T(row('CCC').querySelector('td')));
  ok(badge('DDD') === '🌃 23:59', '23:59 is evening-night: ' + badge('DDD'));
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // period boundaries
  const edges = { '04:59': '🌃', '05:00': '🌄', '10:59': '🌄', '11:00': '☀️', '15:59': '☀️', '16:00': '🌃' };
  b = await open(base({ transactions: Object.keys(edges).map((k, i) => tx('e' + i, '2026-12-15', 1 + i, { note: 'E' + i, time: k })) }));
  b.w.switchScreen('screen-list'); await sleep(40);
  b.d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(60);
  Object.keys(edges).forEach((k, i) => {
    const r = rowsOf(b).find(x => new RegExp('E' + i + '\\b').test(x.textContent));
    const e = r && r.querySelector('[data-time-badge]');
    ok(e && T(e) === edges[k] + ' ' + k, 'boundary ' + k + ' -> ' + edges[k] + ': ' + (e ? T(e) : 'none'));
  });

  // ---------- 6. edit window ----------
  b = await open(base({ transactions: [tx('x1', '2026-12-15', 100, { note: 'XXX', time: '09:30' }), tx('x2', '2026-12-14', 200, { note: 'YYY', period: 'n' }), tx('x3', '2026-12-13', 300, { note: 'ZZZ' })] }));
  const d = b.d, w = b.w;
  const saveEdit = async () => { fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(40); const ok1 = d.getElementById('actionConfirmOkBtn'); if (d.getElementById('actionConfirmModal').style.display === 'flex') { ok1.click(); await sleep(60); } };
  const editChips = () => [...d.querySelectorAll('#editTxPeriodChips [data-period]')];
  w.openEditModal('x1');
  ok(d.getElementById('editTxTime').value === '09:30' && editChips().map(x => x.getAttribute('aria-pressed')).join() === 'true,false,false', 'exact time shown, its period lit: ' + d.getElementById('editTxTime').value);
  await saveEdit();
  ok(d.getElementById('actionConfirmModal').style.display !== 'flex' && st(w).transactions.find(x => x.id === 'x1').time === '09:30', 'no change: nothing to confirm');
  w.openEditModal('x1');
  d.getElementById('editTxTime').value = '13:05'; fire(w, d.getElementById('editTxTime'), 'input'); await sleep(20);
  ok(editChips().map(x => x.getAttribute('aria-pressed')).join() === 'false,true,false', 'typing a time lights its period');
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(40);
  ok(/เวลา: 🌄 09:30 → ☀️ 13:05/.test(T(d.getElementById('actionConfirmModal'))), 'confirm shows the change: ' + T(d.getElementById('actionConfirmModal')).slice(0, 160));
  d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  ok(st(w).transactions.find(x => x.id === 'x1').time === '13:05', 'time saved');
  // tap a period: only the period stays
  w.openEditModal('x1');
  editChips()[2].click(); await sleep(20);
  ok(d.getElementById('editTxTime').value === '', 'tapping a period clears the exact time');
  await saveEdit();
  let x1 = st(w).transactions.find(x => x.id === 'x1');
  ok(x1.period === 'e' && !x1.time, 'period only saved: ' + JSON.stringify([x1.time, x1.period]));
  // none
  w.openEditModal('x1');
  d.getElementById('editTxTimeClear').click(); await sleep(20);
  await saveEdit();
  x1 = st(w).transactions.find(x => x.id === 'x1');
  ok(!x1.period && !x1.time, 'cleared with "ไม่ระบุ": ' + JSON.stringify([x1.time, x1.period]));
  // add to an old entry
  w.openEditModal('x3');
  d.getElementById('editTxTime').value = '07:45'; fire(w, d.getElementById('editTxTime'), 'input'); await sleep(20);
  await saveEdit();
  ok(st(w).transactions.find(x => x.id === 'x3').time === '07:45', 'time added to an old entry');
  // period-only entry opens with its period lit and no time
  w.openEditModal('x2');
  ok(d.getElementById('editTxTime').value === '' && editChips().map(x => x.getAttribute('aria-pressed')).join() === 'false,true,false', 'period-only entry opens with its period lit');
  w.closeEditModal();
  // moving an entry to another day turns the time into a period
  w.openEditModal('x3');
  d.getElementById('editTxDate').value = '2026-12-01'; fire(w, d.getElementById('editTxDate'), 'change'); await sleep(20);
  ok(d.getElementById('editTxTime').value === '' && editChips().map(x => x.getAttribute('aria-pressed')).join() === 'true,false,false', 'new date: exact time dropped, period kept');
  await saveEdit();
  const x3 = st(w).transactions.find(x => x.id === 'x3');
  ok(x3.date === '2026-12-01' && x3.period === 'm' && !x3.time, 'saved on the new day with the period only: ' + JSON.stringify([x3.date, x3.time, x3.period]));
  // undo brings the old values back
  const undo = d.getElementById('toastActionBtn');
  if (undo) { undo.click(); await sleep(40); }
  const x3u = st(w).transactions.find(x => x.id === 'x3');
  ok(x3u.date === '2026-12-13' && x3u.time === '07:45', 'undo restores the day and the time: ' + JSON.stringify([x3u.date, x3u.time]));
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // ---------- 7. loading / restoring: only valid values survive ----------
  b = await open(base({ transactions: [
    tx('s1', '2026-12-15', 1, { time: '08:05' }), tx('s2', '2026-12-15', 2, { time: '25:61' }), tx('s3', '2026-12-15', 3, { period: 'm' }),
    tx('s4', '2026-12-15', 4, { period: 'x' }), tx('s5', '2026-12-15', 5, { time: '07:00', period: 'e' }), tx('s6', '2026-12-15', 6, { time: 730 }),
    tx('s7', '2026-12-15', 7, { time: '7:30' }), tx('s8', '2026-12-15', 8, { time: '<b>9</b>', period: {} })] }));
  await enter(b, 'ข้าว 9'); await submit(b);
  const sv = id => st(b.w).transactions.find(x => x.id === id) || {};
  ok(sv('s1').time === '08:05' && sv('s3').period === 'm', 'valid values kept');
  ok(!('time' in sv('s2')) && !('period' in sv('s4')) && !('time' in sv('s6')) && !('time' in sv('s7')) && !('time' in sv('s8')) && !('period' in sv('s8')), 'invalid values dropped: ' + JSON.stringify([sv('s2'), sv('s4'), sv('s6'), sv('s7'), sv('s8')].map(x => [x.time, x.period])));
  ok(sv('s5').time === '07:00' && !('period' in sv('s5')), 'time and period together: the time wins');

  // ---------- 8. Reports: time of day and day of the week ----------
  b = await open(base({ transactions: [
    tx('r1', '2026-12-15', 100, { time: '08:00' }), tx('r2', '2026-12-15', 50, { time: '12:00' }), tx('r3', '2026-12-14', 70, { period: 'e' }),
    tx('r4', '2026-12-14', 30), tx('r5', '2026-12-13', 500, { tagId: 'savings', tagName: '🐷 เงินออมและเงินเก็บ', time: '09:00' })] }));
  b.w.switchScreen('screen-reports'); await sleep(120);
  const note = T(b.d.getElementById('timeChartNote'));
  ok(/คำนวณจาก 3 จาก 4 รายการ ที่มีเวลาหรือช่วง/.test(note), 'note counts spending with a time or period (savings left out): ' + note);
  ok(!!b.d.getElementById('timeChartCanvas') && !!b.d.getElementById('weekdayChartCanvas') && /ตามช่วงเวลาของวัน/.test(T(b.d.getElementById('timeChartTitle'))) && /ตามวันในสัปดาห์/.test(T(b.d.getElementById('weekdayChartTitle'))), 'both charts and titles are there');
  b = await open(base({ transactions: [tx('r9', '2026-12-15', 10)] }));
  b.w.switchScreen('screen-reports'); await sleep(120);
  ok(/ยังไม่มีรายการที่ระบุเวลา/.test(T(b.d.getElementById('timeChartNote'))), 'no entry with a time: a hint instead of a chart: ' + T(b.d.getElementById('timeChartNote')));
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));

  // ---------- 9. English ----------
  b = await open(base({ lang: 'en' }));
  await enter(b, 'yesterday coffee 40');
  ok(chips(b).map(x => T(x)).join('|') === '🌄 Morning|☀️ Noon|🌃 Evening–Night' && /Time of day \(optional\)/.test(T(b.d.getElementById('periodChips'))), 'English buttons: ' + chips(b).map(x => T(x)).join('|'));
  ok(!/[ก-๛]/.test(T(b.d.getElementById('periodChips'))), 'no Thai left in the buttons');
  await submit(b);
  b = await open(base({ lang: 'en', transactions: [tx('n1', '2026-12-15', 10, { time: '09:30' })] }));
  b.w.openEditModal('n1');
  ok(T(b.d.querySelector('label[for="editTxTime"]')) === 'Time' && T(b.d.getElementById('editTxTimeClear')) === 'Not set' && /Morning/.test(T(b.d.getElementById('editTxPeriodChips'))), 'English edit window: ' + T(b.d.getElementById('editTxTimeGroup')));
  b.d.getElementById('editTxTime').value = '14:00'; fire(b.w, b.d.getElementById('editTxTime'), 'input'); await sleep(20);
  fire(b.w, b.d.getElementById('editTxForm'), 'submit'); await sleep(40);
  ok(/Time: 🌄 09:30 → ☀️ 14:00/.test(T(b.d.getElementById('actionConfirmModal'))), 'English change line: ' + T(b.d.getElementById('actionConfirmModal')).slice(0, 140));

  // ---------- 10. automatic entries carry no time ----------
  ok((html.match(/stampNewTx\(/g) || []).length === 10, 'stampNewTx: 1 definition + 9 user entry points (chat x4 incl. savings x2, quick buttons, receipt, 2.0 top-up button, 2.0 💳 pay the card): ' + (html.match(/stampNewTx\(/g) || []).length);
  b = await open(base({ recurring: [{ id: 'rc1', title: 'ค่าเน็ต', amount: 599, dayOfMonth: 1, accountId: 'main', lastProcessedMonth: '2026-11' }] }), '2026-12-15T09:00:00');
  await sleep(300);
  const rec = (st(b.w).transactions || []).filter(x => /tx_rec_/.test(x.id));
  ok(rec.length >= 1 && rec.every(x => !x.time && !x.period), 'a monthly bill posted by the app has no time: ' + JSON.stringify(rec.map(x => [x.id, x.time, x.period])));

  // ---------- 11. user manual (Settings → คู่มือการใช้งาน) ----------
  b = await open(base({}));
  const sd = b.d;
  const mBtn = sd.getElementById('openManualBtn');
  const about = sd.querySelector('#screen-settings details[data-section="about"]');
  ok(!!mBtn && !!about && mBtn.nextElementSibling === about, 'menu row sits right before เกี่ยวกับแอป');
  ok(sd.querySelectorAll('#screen-settings details.settings-section').length === 10, '10 settings sections (the manual is a plain row; 2.0: + จำเนียรบอก)');
  ok(/'openManual'/.test(html) && /'closeManual'/.test(html), 'open / close are in the data-action allow-list');
  ok(sd.getElementById('manualScreen').style.display === 'none', 'manual hidden at start');
  mBtn.click(); await sleep(40);
  const ms = sd.getElementById('manualScreen');
  ok(ms.style.display === 'block', 'tap: manual opens');
  const secTitles = [...sd.querySelectorAll('#manualBody .man-sec h3')].map(T);
  ok(secTitles.length === 14 && /เริ่มต้นใช้งาน/.test(secTitles[0]) && /เลเวลและ EXP/.test(secTitles[5]) && /คำถามที่พบบ่อย/.test(secTitles[13]), 'Thai: 14 sections (2.0: levels added): ' + secTitles.join(' | '));
  ok(sd.querySelectorAll('#manualBody [data-man-jump]').length === 14, 'contents list has 14 links');
  ok(/คล่องตัว/.test(T(ms)) && /🌄/.test(T(ms)) && /จำเนียรบอก/.test(T(ms)) && /สำรองแล้ว ข้อมูลปลอดภัย/.test(T(ms)), 'manual covers moods, time of day, alerts and backup');
  ok(new RegExp('เวอร์ชัน ' + (html.match(/var APP_VERSION = '([\d.]+)'/) || [])[1]).test(T(ms)), 'shows the version');
  let jumped = '';
  sd.getElementById('man-backup').scrollIntoView = () => { jumped = 'backup'; };
  sd.querySelector('#manualBody [data-man-jump="backup"]').click(); await sleep(20);
  ok(jumped === 'backup', 'contents link jumps to its section');
  sd.getElementById('manualCloseBtn').click(); await sleep(20);
  ok(ms.style.display === 'none', 'กลับ closes the manual');
  ok(b.errors.length === 0, 'no errors (manual): ' + JSON.stringify(b.errors));
  b = await open(base({ lang: 'en' }));
  b.d.getElementById('openManualBtn').click(); await sleep(60);
  const enMs = b.d.getElementById('manualScreen');
  ok(T(b.d.getElementById('manualTitle')) === '📖 User manual' && T(b.d.getElementById('manualCloseBtn')) === '‹ Back' && /Getting started/.test(T(enMs)) && /Questions/.test(T(enMs)), 'English manual: ' + T(b.d.getElementById('manualTitle')));
  const thaiLeft = (T(enMs).replace(/฿/g, '').match(/[ก-๛][^ ]*/g) || []);
  ok(thaiLeft.length === 0, 'no Thai left in the English manual: ' + thaiLeft.slice(0, 5).join(' '));
  ok(T(b.d.getElementById('openManualBtn')).includes('User manual'), 'menu row in English: ' + T(b.d.getElementById('openManualBtn')));

  // ---------- 12. 1.82 fixes ----------
  // a quick button for today does not take the period picked for the typed back-dated entry
  b = await open(base({ favorites: [{ id: 'f1', title: 'กาแฟ', amount: 65 }], showFavorites: true }));
  await enter(b, 'เมื่อวาน ข้าว 50');
  chips(b)[0].click(); await sleep(20);
  const fav = b.d.querySelector('.favorite-action-btn');
  ok(!!fav, 'quick button there');
  if (fav) { fav.click(); await sleep(80); }
  const favTx = st(b.w).transactions.find(x => x.note === 'กาแฟ') || {};
  ok(favTx.time === '14:35' && !favTx.period, 'quick button today: gets the time: ' + JSON.stringify([favTx.time, favTx.period]));
  ok(chips(b).length === 3 && chips(b)[0].getAttribute('aria-pressed') === 'true', 'the picked period is still chosen');
  await submit(b);
  const yTx = st(b.w).transactions.find(x => x.note === 'ข้าว') || {};
  ok(yTx.date === '2026-12-14' && yTx.period === 'm', 'the typed back-dated entry still gets its period: ' + JSON.stringify([yTx.date, yTx.period]));
  // English: bill alert button and category names in the screen-reader labels
  b = await open(base({ lang: 'en', notifyPrefs: { paycheck: false }, recurring: [{ id: 'rc9', title: 'Internet', amount: 599, dayOfMonth: 16, accountId: 'main', lastProcessedMonth: '2026-11' }] }));
  b.w.openNotificationCenterModal(); await sleep(40);
  const nTxt = T(b.d.getElementById('notificationListContainer'));
  ok(/See monthly bills/.test(nTxt) && !/ดูบิลรายเดือน/.test(nTxt), 'English bill button: ' + nTxt.slice(0, 160));
  b.w.closeNotificationCenterModal();
  const labels = [...b.d.querySelectorAll('#tagListContainer [aria-label]')].map(x => x.getAttribute('aria-label'));
  ok(labels.length > 5 && labels.every(l => !/[ก-๛]/.test(l)), 'English category labels have no Thai: ' + labels.filter(l => /[ก-๛]/.test(l)).slice(0, 3).join(' | '));
  // the CSV fallback has a time column
  ok(/'เวลา \(Time\)',/.test(html) && /csvCell\(csvTime\(t\)\)/.test(html), 'CSV has a Time column (the received-amount columns come after it)');
  // the manual closes when the app locks
  ok(/pinPurpose === 'unlock' && typeof window\.closeManual === 'function'\) window\.closeManual\(\)/.test(html), 'a real lock closes the manual');
  ok(/#manualScreen \{ overscroll-behavior: contain; \}/.test(html), 'manual scroll does not move the page behind');
  ok(!/renderHomeBackupCard|BACKUP_REMIND_HOUR|oneTapSnapshotBtn|homeBackupStatus/.test(html), 'old home backup code removed');
  ok(b.errors.length === 0, 'no errors (1.82): ' + JSON.stringify(b.errors));

  // ---------- 13. 1.83: the phone's Back button ----------
  b = await open(base({ transactions: [tx('bk1', '2026-12-15', 10, { note: 'BACK' })] }));
  const hw = b.w, hd = b.d;
  const pop = async () => { hw.history.back(); await sleep(120); };
  // the salary prompt can open by itself shortly after start: Back would (rightly) close it first, so close it here
  await sleep(300); hw.closePaycheckPromptModal(); await sleep(60);
  const startLen = hw.history.length;
  hw.openManual(); await sleep(60);
  ok(hw.history.state && hw.history.state.jamnianBack === 1, 'opening the manual adds one back step');
  await pop();
  ok(hd.getElementById('manualScreen').style.display === 'none', 'Back closes the manual');
  ok(!(hw.history.state && hw.history.state.jamnianBack), 'and the extra step is used up');
  // two layers: Back closes the top one first
  hw.openEditModal('bk1'); await sleep(40);
  hw.deleteActiveTransaction(); await sleep(60);
  ok(hd.getElementById('actionConfirmModal').style.display === 'flex', 'confirm open over the edit window');
  await pop();
  ok(hd.getElementById('actionConfirmModal').style.display !== 'flex' && hd.getElementById('editModal').style.display === 'flex', 'Back closes the confirm, the edit window stays');
  ok(st(hw).transactions.some(x => x.id === 'bk1'), 'nothing was deleted');
  await pop();
  ok(hd.getElementById('editModal').style.display === 'none', 'Back again closes the edit window');
  // another tab: Back goes Home first
  hw.switchScreen('screen-settings'); await sleep(60);
  await pop();
  ok(hd.getElementById('screen-chat').classList.contains('active'), 'Back on Settings goes to Home');
  // closing with the pop-up's own button takes the extra step back (history does not grow)
  hw.openNotificationCenterModal(); await sleep(60);
  hw.closeNotificationCenterModal(); await sleep(150);
  ok(!(hw.history.state && hw.history.state.jamnianBack) && hw.history.length <= startLen + 4, 'closed by its button: no extra step left (length ' + hw.history.length + ')');
  ok(b.errors.length === 0, 'no errors (back): ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v180: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack || e); process.exit(2); });
}

// ==================== part: v149 (was v149.js) ====================
async function part_v149() {
// JamNian dev tool (not needed on the phone). Version 1.49: home shows the quick-add buttons, or the "ใช้บ่อย" chips when
// they are switched off; deleting a quick-add button asks first; charts open on "รอบนี้"; จำเนียรบอก has only "รับทราบ";
// no pig on the "ออมได้ในช่วงนี้" box. Usage: node v149.js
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
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [{ id: 'f1', title: 'กาแฟ', amount: 65 }] }, o);
async function open(state, extra) {
  const b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra || {}) });
  await sleep(600);
  return b;
}

await (async () => {
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 49), 'APP_VERSION >= 1.49: ' + v);
  let b = await open(base({}));
  let { w, d } = b;
  const panel = d.getElementById('quickFavoritesPanel'), hints = d.getElementById('chatHintsContainer');
  // 1. one or the other
  ok(panel.style.display !== 'none' && hints.style.display === 'none', 'quick-add buttons on: buttons shown, no "ใช้บ่อย" chips');
  w.switchScreen('screen-settings'); await sleep(20);
  const tg = d.getElementById('settingsShowFavoritesToggle'); tg.checked = false; fire(w, tg, 'change'); await sleep(40);
  ok(panel.style.display === 'none' && hints.style.display === 'flex', 'switched off: "ใช้บ่อย" chips instead');
  b = await open(st(w)); ({ w, d } = b);
  ok(d.getElementById('quickFavoritesPanel').style.display === 'none' && d.getElementById('chatHintsContainer').style.display === 'flex', 'still so after reopening');
  // 2. delete asks first
  b = await open(base({})); ({ w, d } = b);
  const modal = d.getElementById('actionConfirmModal');
  d.querySelector('[data-remove-fav="f1"]').click(); await sleep(30);
  ok(modal.style.display === 'flex' && st(w).favorites.length === 1 && /กาแฟ/.test(T(d.getElementById('actionConfirmMessage'))), 'delete: asks first, nothing deleted yet');
  d.getElementById('actionConfirmCancelBtn').click(); await sleep(20);
  ok(st(w).favorites.length === 1, 'cancel keeps it');
  d.querySelector('[data-remove-fav="f1"]').click(); await sleep(30);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(40);
  ok(st(w).favorites.length === 0, 'confirm deletes it');
  // 3. charts open on "รอบนี้"
  w.switchScreen('screen-list'); await sleep(20);
  d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(20);
  d.querySelector('#screen-list .report-tab[data-report-view="screen-reports"]').click(); await sleep(60);
  ok(d.querySelector('[data-stats-range="cycle"]').classList.contains('active') && d.getElementById('statsStartDate').value === '2026-12-01', 'charts open on รอบนี้ (highlighted)');
  // 5. no pig on the savings box
  ok(/ออมได้ในช่วงนี้/.test(T(d.getElementById('multiCurrencyKPIContainer'))) && !/🐷 ออมได้ในช่วงนี้/.test(T(d.getElementById('multiCurrencyKPIContainer'))), 'no 🐷 on "ออมได้ในช่วงนี้"');
  // 4. จำเนียรบอก: only "รับทราบ"
  const nc = d.getElementById('notificationCenterModal');
  ok(!/สำรองข้อมูลตอนนี้/.test(T(nc.querySelector('.pt-2'))) && T(d.getElementById('notifyAckBtn')) === 'รับทราบ', 'จำเนียรบอก: only "รับทราบ"');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));
  // English
  b = await open(base({ lang: 'en' }), { jamnian_lang_v1: 'en' }); ({ w, d } = b);
  ok(T(d.getElementById('notifyAckBtn')) === 'Got it', 'English: Got it: ' + T(d.getElementById('notifyAckBtn')));
  d.querySelector('[data-remove-fav="f1"]').click(); await sleep(30);
  ok(!/[\u0E01-\u0E3A\u0E40-\u0E5B]/.test(T(d.getElementById('actionConfirmTitle')).replace(/กาแฟ/g, '')), 'English confirm: ' + T(d.getElementById('actionConfirmTitle')));
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));
  console.log(`v149: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v158 (was v158.js) ====================
async function part_v158() {
// JamNian dev tool (not needed on the phone). Version 1.58: Excel export asks for the period (month, year, pay cycle,
// own dates) and writes two sheets: "สรุป" (totals, categories, months) and "รายการ" (entries with separate income /
// expense / transfer columns, real dates, number formats, a THB total row with SUMIF, a filter). Text is always a text
// cell, so "=..." never becomes a formula. The test captures the workbook and checks the cells. Usage: node v158.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, note, amount, type, tagId, tagName, currency) => ({ id, date, note, amount, type, tagId, tagName, tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: currency || 'THB' });
const TX = [
  tx('t1', '2026-11-28', 'เงินเดือน', 30000, 'income', 'salary', 'เงินเดือน'),
  tx('t2', '2026-12-02', 'ข้าวมันไก่', 120, 'expense', 'food', 'อาหารและเครื่องดื่ม'),
  tx('t3', '2026-12-05', '=HYPERLINK("http://x")', 300, 'expense', 'shopping', 'ช้อปปิ้ง'),
  tx('t4', '2026-12-10', 'ออมเงิน', 1000, 'expense', 'savings', '🐷 เงินออมและเงินเก็บ'),
  tx('t5', '2026-12-20', 'BTS', 45, 'expense', 'transport', 'เดินทาง'),
  tx('t6', '2026-10-03', 'กาแฟ', 99, 'expense', 'food', 'อาหารและเครื่องดื่ม'),
  tx('t7', '2026-12-12', 'coffee', 10, 'expense', 'food', 'อาหารและเครื่องดื่ม', 'USD')
];
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], currencies: ['THB', 'USD'], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 25, mode: 'cycleDay', weekendRollback: false }, transactions: TX }, o);
let captured = null;
const capture = w => {
  w.XLSX = { utils: { book_new: () => ({ SheetNames: [], Sheets: {} }), book_append_sheet: (wb, ws, n) => { wb.SheetNames.push(n); wb.Sheets[n] = ws; } },
    write: () => new Uint8Array([1]), writeFile: (wb, name) => { captured = { wb, name }; } };
};
async function open(state, extra) {
  const b = boot(FILE, Object.assign({ beforeParse: w => { freeze('2026-12-15')(w); capture(w); }, storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } }, extra || {}));
  await sleep(600);
  return b;
}
const cell = (ws, ref) => ws && ws[ref];
const val = (ws, ref) => (cell(ws, ref) || {}).v;
const findRow = (ws, col, re) => { for (let r = 1; r < 200; r++) { const c = ws[col + r]; if (c && re.test(String(c.v))) return r; } return 0; };

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 58), 'APP_VERSION >= 1.58: ' + v);
  // 1.59: the library is vendored (vendor\xlsx.bundle.js = xlsx-js-style 1.2.0, see vendor\VENDOR.md)
  ok(/<script src="vendor\/xlsx\.bundle\.js">/.test(html) && /\| xlsx\.bundle\.js \| xlsx-js-style \| 1\.2\.0 \|/.test(fs.readFileSync(path.join(fs.existsSync(path.join(path.dirname(FILE), 'frontend', 'vendor')) ? path.join(path.dirname(FILE), 'frontend') : path.dirname(FILE), 'vendor', 'VENDOR.md'), 'utf8')) && !/npm\/xlsx@0\.18\.5/.test(html), 'Excel library with styles (xlsx-js-style)');
  let b = await open(base({}));
  let { w, d } = b;
  const m = d.getElementById('excelExportModal');
  const mode = async k => { d.querySelector(`#xpModeBtns [data-xp-mode="${k}"]`).click(); await sleep(20); };
  const pick = async (id, value) => { const el = d.getElementById(id); el.value = value; fire(w, el, 'change'); await sleep(20); };
  const exportNow = async () => { captured = null; d.getElementById('xpOkBtn').click(); await sleep(150); return captured; };

  // ---------- the pop-up ----------
  d.getElementById('exportExcelBtn').click(); await sleep(30);
  ok(m.style.display === 'flex', 'Excel button opens the period picker');
  ok(['month', 'year', 'cycle', 'custom'].every(k => d.querySelector(`#xpModeBtns [data-xp-mode="${k}"]`)), 'four choices: month, year, pay cycle, own dates');
  ok(d.querySelector('[data-xp-mode="month"]').getAttribute('aria-pressed') === 'true' && d.getElementById('xpMonth').value === '2026-12', 'starts on this month');
  ok(/พบ 5 รายการ/.test(T(d.getElementById('xpCount'))), 'count for December: ' + T(d.getElementById('xpCount')));
  ok([...d.getElementById('xpMonth').options].map(o => o.value).join(',') === '2026-12,2026-11,2026-10', 'months with entries listed newest first');
  // a period with no entries cannot be exported
  await mode('custom'); await pick('xpStart', '2025-01-01'); await pick('xpEnd', '2025-01-31');
  ok(d.getElementById('xpOkBtn').disabled && /ไม่มีรายการ/.test(T(d.getElementById('xpCount'))), 'empty period: export disabled');
  d.getElementById('xpCancelBtn').click(); await sleep(20);
  ok(m.style.display === 'none', 'cancel closes');

  // ---------- monthly ----------
  d.getElementById('exportExcelBtn').click(); await sleep(30);
  let c = await exportNow();
  ok(c && c.name === 'JamNian_2026-12.xlsx', 'file name: ' + (c && c.name));
  ok(c && c.wb.SheetNames.join(',') === 'สรุป,รายการ', 'two sheets: ' + (c && c.wb.SheetNames.join(',')));
  let S = c.wb.Sheets['สรุป'], E = c.wb.Sheets['รายการ'];
  ok(/สรุปรายรับรายจ่าย/.test(val(S, 'A1')) && cell(S, 'A1').s && cell(S, 'A1').s.font.bold, 'summary title, bold');
  ok(/ธ\.ค\./.test(val(S, 'A2')) || /Dec/.test(val(S, 'A2')), 'period line: ' + val(S, 'A2'));
  ok(findRow(S, 'A', /สกุลเงินอื่น/) > 0, 'summary says 1 entry is in another currency');
  const rIncome = findRow(S, 'A', /^รายรับ$/), rExp = findRow(S, 'A', /^รายจ่าย$/), rSav = findRow(S, 'A', /^เงินออม$/), rNet = findRow(S, 'A', /^คงเหลือ$/);
  ok(val(S, 'B' + rIncome) === 0 && val(S, 'B' + rExp) === 465 && val(S, 'B' + rSav) === 1000 && val(S, 'B' + rNet) === -1465, 'totals in baht: income 0, expense 465, savings 1000, left -1465');
  ok(cell(S, 'B' + rExp).z === '#,##0.00', 'money format #,##0.00');
  const rCatHead = findRow(S, 'A', /^หมวดหมู่$/);
  ok(rCatHead && cell(S, 'A' + rCatHead).s.fill, 'category table header with a fill colour');
  ok(/^ช้อปปิ้ง/.test(val(S, 'A' + (rCatHead + 1))) && val(S, 'C' + (rCatHead + 1)) === 300, 'biggest category first: ' + val(S, 'A' + (rCatHead + 1)));
  ok(Math.abs(val(S, 'D' + (rCatHead + 1)) - 300 / 465) < 1e-9 && cell(S, 'D' + (rCatHead + 1)).z === '0%', '% of expenses');
  ok(!findRow(S, 'A', /แยกรายเดือน/), 'one month: no month table');
  // entries sheet
  ok(val(E, 'A1') === 'วันที่' && val(E, 'F1') === 'รายรับ' && val(E, 'G1') === 'รายจ่าย' && val(E, 'H1') === 'เงินออม' && val(E, 'I1') === 'โอนเงิน' && cell(E, 'A1').s.font.bold, 'entries header, bold (1.68: savings column)');
  ok(cell(E, 'A2').t === 'n' && cell(E, 'A2').z === 'dd/mm/yyyy' && val(E, 'A2') === 46358, 'real Excel date (2 Dec 2026 = 46358): ' + val(E, 'A2'));
  ok(val(E, 'D2') === 'ข้าวมันไก่' && val(E, 'G2') === 120 && val(E, 'F2') === '', 'expense in its own column');
  const rF = findRow(E, 'D', /HYPERLINK/);
  ok(rF && cell(E, 'D' + rF).t === 's' && !cell(E, 'D' + rF).f, '"=HYPERLINK..." stays plain text, never a formula');
  ok(findRow(E, 'D', /coffee/) && val(E, 'J' + findRow(E, 'D', /coffee/)) === 'USD', 'other currency listed with its code');
  const rTot = findRow(E, 'A', /^รวม/);
  ok(rTot === 7 && cell(E, 'G7').f === 'SUMIF($J$2:$J$6,"THB",G2:G6)' && val(E, 'G7') === 465, 'total row: SUMIF baht only, expense without savings: ' + (cell(E, 'G7') || {}).f + ' = ' + val(E, 'G7'));
  ok(cell(E, 'H7').f === 'SUMIF($J$2:$J$6,"THB",H2:H6)' && val(E, 'H7') === 1000, 'savings total in its own column: ' + val(E, 'H7'));
  ok(E['!autofilter'] && E['!autofilter'].ref === 'A1:M6' && Array.isArray(E['!cols']) && E['!cols'].length === 13, 'filter and column widths (1.80: a Time column L; 2.0: a loan column M)');
  ok(E['!ref'] === 'A1:M7', 'sheet range: ' + E['!ref']);
  ok(/ส่งออก Excel แล้ว 5 รายการ/.test(T(d.getElementById('toastMessage'))), 'done message: ' + T(d.getElementById('toastMessage')));

  // ---------- yearly: month table ----------
  d.getElementById('exportExcelBtn').click(); await sleep(30);
  await mode('year');
  ok(/พบ 7 รายการ/.test(T(d.getElementById('xpCount'))), 'year 2026: 7 entries');
  c = await exportNow();
  S = c.wb.Sheets['สรุป'];
  const rMon = findRow(S, 'A', /^เดือน$/);
  ok(c.name === 'JamNian_2026.xlsx' && rMon > 0, 'yearly file with a month table');
  ok(/ต\.ค\./.test(val(S, 'A' + (rMon + 1))) && /ธ\.ค\./.test(val(S, 'A' + (rMon + 3))) && /^รวม$/.test(val(S, 'A' + (rMon + 4))), 'months Oct, Nov, Dec and a total row');
  ok(val(S, 'B' + (rMon + 2)) === 30000 && cell(S, 'E' + (rMon + 2)).f === `B${rMon + 2}-C${rMon + 2}-D${rMon + 2}`, 'November income and "left" formula');

  // ---------- pay cycle ----------
  d.getElementById('exportExcelBtn').click(); await sleep(30);
  await mode('cycle');
  const opts = [...d.getElementById('xpCycle').options];
  ok(opts.length >= 2 && opts[0].value === '2026-11-25|2026-12-24' && /รอบนี้/.test(opts[0].textContent), 'this cycle first: ' + (opts[0] && opts[0].value));
  ok(opts[1] && opts[1].value === '2026-10-25|2026-11-24', 'previous cycle next: ' + (opts[1] && opts[1].value));
  ok(/พบ 6 รายการ/.test(T(d.getElementById('xpCount'))), 'this cycle: 6 entries: ' + T(d.getElementById('xpCount')));
  c = await exportNow();
  ok(c && c.name === 'JamNian_2026-11-25_2026-12-24.xlsx' && /รอบเงินเดือน/.test(val(c.wb.Sheets['สรุป'], 'A2')), 'cycle file: ' + (c && c.name));

  // ---------- own dates (reversed on purpose) ----------
  d.getElementById('exportExcelBtn').click(); await sleep(30);
  await mode('custom'); await pick('xpStart', '2026-12-10'); await pick('xpEnd', '2026-12-01');
  ok(/พบ 3 รายการ/.test(T(d.getElementById('xpCount'))), 'own dates swapped into order: ' + T(d.getElementById('xpCount')));
  c = await exportNow();
  ok(c && c.name === 'JamNian_2026-12-01_2026-12-10.xlsx', 'custom file: ' + (c && c.name));
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  // ---------- English ----------
  b = await open(base({ lang: 'en' }), { storage: { jamnian_wizard_v5_done: 'true', jamnian_lang_v1: 'en', jamnian_v5_clean: JSON.stringify(base({ lang: 'en' })) } });
  ({ w, d } = b); await sleep(200);
  d.getElementById('exportExcelBtn').click(); await sleep(30);
  ok(/Monthly/.test(T(d.getElementById('xpModeBtns'))) && /Pay cycle/.test(T(d.getElementById('xpModeBtns'))), 'English choices: ' + T(d.getElementById('xpModeBtns')));
  captured = null; d.getElementById('xpOkBtn').click(); await sleep(150);
  ok(captured && captured.wb.SheetNames.join(',') === 'Summary,Entries' && captured.wb.Sheets.Entries.F1.v === 'Income', 'English workbook');

  console.log((failN ? 'FAILED' : 'OK') + ' v158: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v160 (was v160.js) ====================
async function part_v160() {
// JamNian dev tool (not needed on the phone). Version 1.60: in English mode the Excel export also writes the categories
// and the wallet that come with the app in English (Food & drinks, Main account (cash) ...). Names the user typed
// stay as typed; Thai mode is unchanged. Usage: node v160.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, note, amount, type, tagId, tagName, acc) => ({ id, date, note, amount, type, tagId, tagName, tagColor: '#C59B47', accountId: acc ? 'a2' : 'main', accountName: acc || '💵 บัญชีหลัก (เงินสด)', currency: 'THB' });
const TX = [
  tx('t1', '2026-12-01', 'เงินเดือน', 30000, 'income', 'salary', 'เงินเดือนและรายรับ'),
  tx('t2', '2026-12-02', 'ข้าว', 120, 'expense', 'food', 'อาหารและเครื่องดื่ม'),
  tx('t3', '2026-12-03', 'BTS', 45, 'expense', 'transport', 'เดินทาง'),
  tx('t4', '2026-12-04', 'ออม', 1000, 'expense', 'savings', '🐷 เงินออมและเงินเก็บ'),
  tx('t5', '2026-12-05', 'ค่าเทอมลูก', 5000, 'expense', 'tag_school', 'ค่าเทอม', 'กระเป๋าของฉัน'),
  tx('t6', '2026-12-06', 'ซื้อของ', 99, 'expense', 'other', 'อื่นๆ')
];
const base = lang => ({ schemaVersion: 9, savedAt: 1, lang, dateEra: 'ce', accounts: [{ id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }, { id: 'a2', name: 'กระเป๋าของฉัน', currency: 'THB' }],
  botHolidaysLastAttempt: 9e15, planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: TX });
let captured = null;
const capture = w => { w.XLSX = { utils: { book_new: () => ({ SheetNames: [], Sheets: {} }), book_append_sheet: (wb, ws, n) => { wb.SheetNames.push(n); wb.Sheets[n] = ws; } }, write: () => new Uint8Array([1]), writeFile: (wb, name) => { captured = { wb, name }; } }; };
async function exportMonth(lang) {
  const storage = { jamnian_wizard_v5_done: 'true', jamnian_lang_v1: lang, jamnian_v5_clean: JSON.stringify(base(lang)) };
  const b = boot(FILE, Object.assign({ beforeParse: w => { freeze('2026-12-15')(w); capture(w); }, storage }, lang === 'en' ? { english: true } : {}));
  await sleep(800);
  captured = null;
  b.d.getElementById('exportExcelBtn').click(); await sleep(30);
  b.d.getElementById('xpOkBtn').click(); await sleep(150);
  return { b, c: captured };
}
const col = (ws, letter) => { const out = []; for (let r = 2; r < 60; r++) { const cl = ws[letter + r]; if (cl) out.push(String(cl.v)); } return out; };

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 60), 'APP_VERSION >= 1.60: ' + v);

  // ---------- English ----------
  let { b, c } = await exportMonth('en');
  ok(c && c.wb.SheetNames.join(',') === 'Summary,Entries', 'English workbook: ' + (c && c.wb.SheetNames.join(',')));
  const E = c.wb.Sheets.Entries, S = c.wb.Sheets.Summary;
  const cats = col(E, 'C');
  ok(cats.includes('Food & drinks') && cats.includes('Transport') && cats.includes('Salary & income') && cats.includes('🐷 Savings') && cats.includes('Other'), 'built-in categories in English: ' + cats.join(' | '));
  ok(cats.includes('ค่าเทอม'), 'a category the user made stays as typed');
  ok(!cats.some(x => /อาหารและเครื่องดื่ม|เดินทาง|อื่นๆ|เงินเดือนและรายรับ/.test(x)), 'no Thai built-in category left');
  const wallets = col(E, 'E');
  ok(wallets.includes('💵 Main account (cash)') && wallets.includes('กระเป๋าของฉัน'), 'built-in wallet in English, own wallet as typed: ' + Array.from(new Set(wallets)).join(' | '));
  const summaryText = Object.keys(S).filter(k => /^A\d+$/.test(k)).map(k => String(S[k].v)).join(' | ');
  ok(/Food & drinks/.test(summaryText) && /Transport/.test(summaryText) && /ค่าเทอม/.test(summaryText) && !/อาหารและเครื่องดื่ม/.test(summaryText), 'summary categories in English: ' + summaryText);
  ok(b.errors.length === 0, 'no errors (en): ' + JSON.stringify(b.errors));

  // ---------- Thai: unchanged ----------
  ({ b, c } = await exportMonth('th'));
  const catsTh = col(c.wb.Sheets['รายการ'], 'C');
  ok(catsTh.includes('อาหารและเครื่องดื่ม') && catsTh.includes('เดินทาง') && catsTh.includes('ค่าเทอม'), 'Thai mode: Thai names: ' + catsTh.join(' | '));
  ok(col(c.wb.Sheets['รายการ'], 'E').includes('💵 บัญชีหลัก (เงินสด)'), 'Thai mode: Thai wallet name');
  ok(b.errors.length === 0, 'no errors (th): ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v160: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: receipt (was receipt.js) ====================
async function part_receipt() {
// JamNian dev tool (not needed on the phone). 1.47: reading receipts (text from a photo or pasted text) into an expense.
// The photo reader itself (Tesseract.js) needs the internet and a real browser, so here the text step is tested.
// Usage: node receipt.js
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
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(state, extra) {
  const b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra || {}) });
  await sleep(600);
  return b;
}
const SEVEN = ['7-Eleven สาขา 12345', 'ใบเสร็จรับเงิน/ใบกำกับภาษีอย่างย่อ', 'TAX ID 0107542000011', 'วันที่ 15/12/2569 14:32',
  'น้ำดื่ม 1 14.00', 'ขนมปัง 1 25.00', 'ยอดรวม 39.00', 'เงินสด 100.00', 'เงินทอน 61.00'].join('\n');

await (async () => {
  ok(!/<script[^>]+tesseract/i.test(html), 'the photo reader is not loaded with the app (only when a photo is chosen)');
  let b = await open(base({}));
  let { w, d } = b;
  const P = (t, today) => w.parseReceiptText(t, today || '2026-12-15');

  // ---------- reading the text ----------
  let r = P(SEVEN);
  ok(r.amount === 39 && r.date === '2026-12-15' && r.shop === '7-Eleven', 'Thai receipt: total 39 (not cash 100 / change 61), date พ.ศ., shop: ' + JSON.stringify(r));
  r = P(['STARBUCKS COFFEE', 'Date: 12-Dec-2026', 'Latte 1 140.00', 'Subtotal 140.00', 'Discount -20.00', 'TOTAL 120.00', 'CASH 200.00', 'CHANGE 80.00'].join('\n'));
  ok(r.amount === 120 && r.date === '2026-12-12' && r.shop === 'STARBUCKS COFFEE', 'English receipt: TOTAL after discount, not subtotal: ' + JSON.stringify(r));
  r = P('ร้านข้าวมันไก่\nรวม ๑๒๐,๐๐');
  ok(r.amount === 120 && r.shop === 'ร้านข้าวมันไก่', 'Thai digits, comma as decimal point: ' + JSON.stringify(r));
  r = P('ร้านยา\nยอดสุทธิ 1,250.00\nVAT 7% 81.78');
  ok(r.amount === 1250, 'thousands separator, VAT line ignored: ' + r.amount);
  r = P('ABC SHOP\nitem 35.00\nitem 45.50');
  ok(r.amount === 45.5 && r.candidates.includes(35) && r.candidates.includes(45.5), 'no total line: the largest amount, others offered as choices: ' + JSON.stringify(r.candidates));
  r = P('ร้านกาแฟ\n14/12/69\nรวม 85.00');
  ok(r.date === '2026-12-14', 'short พ.ศ. year 69 = 2026: ' + r.date);
  r = P('ร้านกาแฟ\n20 ธ.ค. 2569\nรวม 85.00');
  ok(r.date === '', 'a date after tomorrow is not used: ' + r.date);
  r = P('ร้านกาแฟ\n10 ธันวาคม 2569\nรวม 85.00');
  ok(r.date === '2026-12-10', 'Thai month name: ' + r.date);
  r = P('ร้านกาแฟ\nรวม\n85.00');
  ok(r.amount === 85, 'total on the next line: ' + r.amount);
  r = P('');
  ok(r.amount === 0 && r.date === '' && r.shop === '', 'empty text: nothing made up');

  // ---------- from the button to a saved expense ----------
  d.getElementById('receiptOpenBtn').click(); await sleep(30);
  const modal = d.getElementById('receiptModal');
  ok(modal.style.display === 'flex' && d.getElementById('receiptPick').style.display !== 'none', 'button opens the receipt window');
  ok(d.getElementById('receiptCameraInput').getAttribute('capture') === 'environment' && d.getElementById('receiptFileInput').getAttribute('accept') === 'image/*', 'camera and photo choices');
  // 1.47 (later): photo only, no "paste text"; the item name is left empty for the user
  ok(!d.getElementById('receiptTextInput') && !d.getElementById('receiptPasteBtn'), 'no paste-text box any more');
  w.receiptShowText(SEVEN); await sleep(30); // what the photo reader hands over
  ok(d.getElementById('receiptForm').style.display !== 'none' && d.getElementById('receiptAmount').value === '39' && d.getElementById('receiptNote').value === '' && d.getElementById('receiptDate').value === '2026-12-15', 'form: amount and date filled, item left empty');
  ok(/ชื่อรายการ/.test(T(d.querySelector('label[for="receiptNote"]'))) && !/ร้าน/.test(T(d.querySelector('label[for="receiptNote"]'))), 'field is called "ชื่อรายการ" only');
  ok(d.querySelectorAll('[data-receipt-amount]').length >= 2, 'numbers found offered as chips');
  d.querySelector('[data-receipt-amount="25"]').click(); await sleep(10);
  ok(d.getElementById('receiptAmount').value === '25', 'tapping a chip sets the amount');
  d.getElementById('receiptAmount').value = '39';
  fire(w, d.getElementById('receiptForm'), 'submit'); await sleep(30);
  ok(st(w).transactions.length === 0 && /ใส่ชื่อรายการ/.test(T(d.getElementById('receiptStatus'))), 'no item name: asks for it, nothing saved');
  d.getElementById('receiptNote').value = 'ของกินเล่น';
  fire(w, d.getElementById('receiptForm'), 'submit'); await sleep(60);
  const tx = st(w).transactions[0];
  ok(tx && tx.amount === 39 && tx.note === 'ของกินเล่น' && tx.date === '2026-12-15' && tx.type === 'expense' && tx.currency === 'THB', 'saved as an expense: ' + JSON.stringify(tx));
  ok(modal.style.display === 'none' && /บันทึก "ของกินเล่น"/.test(T(d.getElementById('toastNotification'))), 'window closes, message shown');
  // no amount: not saved
  d.getElementById('receiptOpenBtn').click(); await sleep(20);
  w.receiptShowText('ร้านอะไรสักอย่าง'); await sleep(20);
  ok(/หายอดรวมไม่เจอ/.test(T(d.getElementById('receiptStatus'))) && d.getElementById('receiptAmount').value === '', 'no total found: asks to type it');
  d.getElementById('receiptNote').value = 'ของ';
  fire(w, d.getElementById('receiptForm'), 'submit'); await sleep(30);
  ok(st(w).transactions.length === 1 && modal.style.display === 'flex', 'no amount: nothing saved');
  // a future date is not used
  d.getElementById('receiptAmount').value = '10'; d.getElementById('receiptDate').value = '2027-01-30';
  fire(w, d.getElementById('receiptForm'), 'submit'); await sleep(40);
  ok(st(w).transactions.find(t => t.amount === 10).date === '2026-12-15', 'a future date becomes today');
  // tap outside closes
  d.getElementById('receiptOpenBtn').click(); await sleep(20);
  fire(w, modal, 'pointerdown'); modal.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await sleep(20);
  ok(modal.style.display === 'none', 'tap outside closes the receipt window');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- English + maker name ----------
  // 1.70: the name is only in Settings → About
  ok(!d.getElementById('appFooter') && T(d.getElementById('aboutMakerName')) === 'ณัฐฏ์ ทรัพย์อมรพันธ์', 'Thai maker name in About: ' + T(d.getElementById('aboutMakerName')));
  b = await open(base({ lang: 'en' }), { jamnian_lang_v1: 'en' }); ({ w, d } = b);
  ok(T(d.getElementById('aboutMakerName')) === 'Natt Tsub-amornphan', 'English maker name in About: ' + T(d.getElementById('aboutMakerName')));
  d.getElementById('receiptOpenBtn').click(); await sleep(40);
  const THAI = /[\u0E01-\u0E3A\u0E40-\u0E5B]/;
  const en = T(d.getElementById('receiptModal')) + ' ' + T(d.getElementById('receiptOpenBtn'));
  ok(!THAI.test(en), 'English receipt window: ' + (en.match(/.{0,40}[\u0E01-\u0E3A\u0E40-\u0E5B]+.{0,40}/) || [''])[0]);
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log(`receipt: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: history (was history.js) ====================
async function part_history() {
// JamNian dev tool (not needed on the phone). History summary card and export card. Usage: node history.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
const TODAY = '2026-11-29';
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = o => Object.assign({ id: 'x' + Math.random().toString(36).slice(2, 8), date: TODAY, note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);

await (async () => {
  const state = { schemaVersion: 7, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'b', name: 'B', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
    transactions: [
      tx({ amount: 120 }), tx({ amount: 60 }), tx({ amount: 1000, type: 'income', tagId: 'salary', tagName: 'เงินเดือน' }),
      tx({ amount: 500, type: 'transfer', tagId: 'transfer', toAccountId: 'b', toAccountName: 'B' }),
      tx({ date: '2026-11-03', amount: 300 }), tx({ date: '2026-02-10', amount: 40 }), tx({ amount: 5, currency: 'USD' })
    ] };
  const b = boot(FILE, { beforeParse: freeze(TODAY), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(450);
  const { w, d } = b;
  w.switchScreen('screen-list'); await sleep(60);
  // 1.67: the list starts on รายวัน (today)
  ok(d.querySelector('.period-segment-btn.active').getAttribute('data-period') === 'daily', 'list starts on รายวัน (daily)');
  d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(60);
  const card = d.getElementById('historySummaryCard');
  const wrap = d.getElementById('transactionTableWrapper');
  ok(card && !wrap.contains(card), 'summary card is outside the scrolling list');
  ok(card.compareDocumentPosition(wrap) & w.Node.DOCUMENT_POSITION_FOLLOWING, 'summary card sits above the list');
  const txt = () => d.getElementById('historySummaryPills').textContent.replace(/\s+/g, ' ');
  const title = () => d.getElementById('historySummaryTitle').textContent;
  ok(title() === '📊 สรุปวันนี้', 'daily title: ' + title());
  ok(/จ่าย -฿180\.00/.test(txt()) && /รับ \+฿1,000\.00/.test(txt()) && /สุทธิ \+฿820\.00/.test(txt()), 'daily totals (transfer excluded): ' + txt());
  ok(/USD/.test(txt()) && /THB/.test(txt()), 'other currency shown separately');
  ok(d.getElementById('historySummaryCount').textContent === '5 รายการ', 'count: ' + d.getElementById('historySummaryCount').textContent);

  const seg = p => { d.querySelector('.period-segment-btn[data-period="' + p + '"]').click(); };
  seg('monthly'); await sleep(60);
  ok(/สรุปเดือนพฤศจิกายน 2569/.test(title()), 'monthly title: ' + title());
  ok(/จ่าย -฿480\.00/.test(txt()), 'monthly totals: ' + txt());
  seg('yearly'); await sleep(60);
  ok(/สรุปทั้งปี พ\.ศ\. 2569/.test(title()), 'yearly title: ' + title());
  ok(/จ่าย -฿520\.00/.test(txt()), 'yearly totals: ' + txt());
  seg('custom'); await sleep(60);
  ok(/สรุปช่วงที่เลือก/.test(title()), 'custom title: ' + title());

  // empty period must reset (old footer kept stale numbers)
  seg('daily'); await sleep(30);
  const di = d.getElementById('historyDayInput'); di.value = '2026-11-28'; fire(w, di, 'change'); fire(w, di, 'input'); await sleep(60);
  ok(title() === '📊 สรุปเมื่อวาน', 'yesterday title: ' + title());
  ok(/จ่าย ฿0\.00/.test(txt()) && /สุทธิ ฿0\.00/.test(txt()) && d.getElementById('historySummaryCount').textContent === '0 รายการ', 'empty day resets to zero: ' + txt());
  ok(card.style.display !== 'none', 'card visible on empty period');

  // export card: only Excel
  const sec = d.getElementById('screen-list');
  ok(!!d.getElementById('exportExcelBtn') && sec.contains(d.getElementById('exportExcelBtn')), 'excel button stays');
  ok(!/นำเข้าไฟล์ \(\.json\)|💾 สำรองไฟล์ \(\.json\)/.test(sec.textContent), 'json buttons removed from history');
  // the "back up in Settings → ..." hint was removed from History in round 42 (on request)
  ok(!/สำรองหรือกู้คืนข้อมูลได้ที่/.test(sec.textContent), 'no backup hint in History');
  ok(/กู้คืนข้อมูล/.test(d.getElementById('screen-settings').textContent), 'restore still in settings');
  ok(b.errors.length === 0, 'no errors ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v164 (was v164.js) ====================
async function part_v164() {
// JamNian dev tool (not needed on the phone). Version 1.64 (changed in 1.67): Reports → รายการ opens on รายวัน = today; กำหนดช่วง starts on the pay cycle
// (type filter ทั้งหมด). A period picked inside Reports stays while the user stays there.
// Usage: node v164.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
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
await (async () => {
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
}

// ==================== part: v145 (was v145.js) ====================
async function part_v145() {
// JamNian dev tool (not needed on the phone). Version 1.45: History + Stats = one "รายงาน" tab, lifestyle budget switch,
// shorter salary card whose boxes open their entries, month box stays in its frame. Usage: node v145.js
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

await (async () => {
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
}

// ==================== part: round35 (was round35.js) ====================
async function part_round35() {
// JamNian dev tool (not needed on the phone). Stats quick ranges: the tapped button is always the one marked, even when two ranges cover the same days. Usage: node round35.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const base = (startDay, lang) => ({ schemaVersion: 9, savedAt: 1, lang, dateEra: 'en', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] });
async function open(today, startDay, lang) {
  const b = boot(FILE, { english: lang === 'en', beforeParse: freeze(today), storage: { jamnian_wizard_v5_done: 'true', jamnian_lang_v1: lang, jamnian_v5_clean: JSON.stringify(base(startDay, lang)) } });
  await sleep(500);
  b.w.switchScreen('screen-reports'); await sleep(80);
  return b;
}
const marked = d => [...d.querySelectorAll('[data-stats-range].active')].map(x => x.getAttribute('data-stats-range')).join();
async function tap(b, k) { b.d.querySelector(`[data-stats-range="${k}"]`).click(); await sleep(60); }

await (async () => {
  // cycle starts on the 1st: "this cycle" and "this month" are the same days
  let b = await open('2026-12-15', 1, 'en');
  let d = b.d;
  ok(marked(d) === 'cycle', 'opens on this cycle: ' + marked(d));
  await tap(b, 'month');
  ok(marked(d) === 'month' && /^This month • /.test(T(d.getElementById('reportsPeriodBadge'))), 'tap This month: it is marked (same days as the cycle): ' + marked(d) + ' | ' + T(d.getElementById('reportsPeriodBadge')));
  await tap(b, 'cycle');
  ok(marked(d) === 'cycle', 'tap This cycle: marked again');
  await tap(b, 'year');
  ok(marked(d) === 'year' && d.getElementById('statsStartDate').value === '2026-01-01', 'tap This year');
  await tap(b, 'month');
  ok(marked(d) === 'month' && d.getElementById('statsStartDate').value === '2026-12-01' && d.getElementById('statsEndDate').value === '2026-12-15', 'tap This month again: 1–15 Dec');

  // January 1st: cycle, month and year are all the same day
  b = await open('2026-01-01', 1, 'en'); d = b.d;
  for (const k of ['year', 'month', 'cycle', 'month']) { await tap(b, k); ok(marked(d) === k, 'on 1 Jan, tap ' + k + ': marked ' + marked(d)); }

  // cycle on the 27th: ranges differ, every button works
  b = await open('2026-12-05', 27, 'en'); d = b.d;
  for (const k of ['month', 'prevcycle', 'year', 'cycle']) { await tap(b, k); ok(marked(d) === k, 'cycle day 27, tap ' + k + ': marked ' + marked(d)); }

  // typing your own dates that equal a range still marks a button; other dates mark none
  const s = d.getElementById('statsStartDate'), e = d.getElementById('statsEndDate');
  s.value = '2026-12-01'; e.value = '2026-12-05'; s.dispatchEvent(new b.w.Event('change', { bubbles: true })); await sleep(60);
  ok(marked(d) === 'month', 'own dates equal to this month: month marked');
  s.value = '2026-12-02'; s.dispatchEvent(new b.w.Event('change', { bubbles: true })); await sleep(60);
  ok(marked(d) === '', 'other dates: nothing marked');

  // Thai too
  b = await open('2026-12-15', 1, 'th'); d = b.d;
  await tap(b, 'month');
  ok(marked(d) === 'month' && /^เดือนนี้ • /.test(T(d.getElementById('reportsPeriodBadge'))), 'Thai: เดือนนี้ marked: ' + T(d.getElementById('reportsPeriodBadge')));
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  console.log(`round35: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

require('./suite').runSuite('entries', [
  { name: 'smoke', run: part_smoke, weight: 7 },
  { name: 'bugfix', run: part_bugfix, weight: 21 },
  { name: 'v156', run: part_v156, weight: 6 },
  { name: 'v155', run: part_v155, weight: 4 },
  { name: 'v166', run: part_v166, weight: 3 },
  { name: 'v180', run: part_v180, weight: 25 },
  { name: 'v149', run: part_v149, weight: 6 },
  { name: 'v158', run: part_v158, weight: 5 },
  { name: 'v160', run: part_v160, weight: 4 },
  { name: 'receipt', run: part_receipt, weight: 4 },
  { name: 'history', run: part_history, weight: 3 },
  { name: 'v164', run: part_v164, weight: 8 },
  { name: 'v145', run: part_v145, weight: 7 },
  { name: 'round35', run: part_round35, weight: 7 }
]);
