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

(async () => {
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
