const { boot, sleep, until } = require('./harness');
const FILE = process.argv[2] || 'd:/JamNian/JamNian.html';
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

(async () => {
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
