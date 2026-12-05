// JamNian dev tool (not needed on the phone). Manual old-data maintenance (keep 5 or 3 years). Usage: node retention.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const TODAY = '2026-12-15';
const tx = (id, date, o = {}) => Object.assign({ id, date, note: 'n' + id, amount: 100, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const sav = (id, date, goalId) => tx(id, date, { tagId: 'savings', tagName: '🐷 เงินออม', goalId });
const INST = [{ id: 'i1', title: 'ผ่อนทีวี', total: 12000, months: 12, dayOfMonth: 25, paidCount: 5, startDate: '2026-07-01', lastProcessedMonth: '2026-11' }];
const base = o => Object.assign({ schemaVersion: 7, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  goals: [{ id: 'g_open', name: 'บ้าน', target: 1000000, keywords: [], start: '2020-01-01' }, { id: 'g_done', name: 'มือถือ', target: 10, keywords: [], start: '2020-01-01' }],
  installments: INST }, o);
const FULL = [tx('a', '2021-11-30'), tx('b', '2021-12-01'), tx('c', '2023-11-30'), tx('d', '2023-12-01'), tx('e', '2026-12-10'), sav('g1', '2020-05-01', 'g_open'), sav('g2', '2020-06-01', 'g_done')];
async function open(state, extra = {}) {
  const b = boot(FILE, { beforeParse: freeze(TODAY), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra) });
  await sleep(450);
  return b;
}
const $ = (b, id) => b.d.getElementById(id);
const setYears = async (b, y) => { const s = $(b, 'retentionSelect'); s.value = String(y); fire(b.w, s, 'change'); await sleep(20); };
const ids = b => st(b.w).transactions.map(t => t.id).sort().join(',');

(async () => {
  // ---------- placement and nothing old ----------
  let b = await open(base({ transactions: [tx('d', '2023-12-01'), tx('e', '2026-12-10')] }));
  const box = $(b, 'retentionBox');
  ok(box && box.closest('[data-section="backup"]'), 'box is in the backup section');
  ok(box && box.compareDocumentPosition($(b, 'openWizardBtn')) & 4, 'box sits above the wizard/reset buttons');
  ok($(b, 'retentionSelect').value === '5' && $(b, 'retentionSelect').options[0].value === '5', 'default 5 years, listed first');
  const usage = $(b, 'dataUsageText').textContent;
  ok(/\d+ KB/.test(usage) && /2 รายการ/.test(usage) && /01-Dec-23/.test(usage), 'usage text: size, count, first date: ' + usage);
  ok($(b, 'retentionDeleteBtn').disabled && /ยังไม่มีรายการที่เก่ากว่า 5 ปี/.test($(b, 'retentionPreview').textContent) && /01-Dec-21/.test($(b, 'retentionPreview').textContent), 'nothing old: button disabled, preview says so with cutoff');
  await setYears(b, 3);
  ok($(b, 'retentionDeleteBtn').disabled && /3 ปี/.test($(b, 'retentionPreview').textContent) && /01-Dec-23/.test($(b, 'retentionPreview').textContent), '3 years: cutoff 01-Dec-23, still nothing');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- old data: preview ----------
  b = await open(base({ transactions: FULL }));
  ok(ids(b) === 'a,b,c,d,e,g1,g2', 'nothing deleted automatically on open');
  let pv = $(b, 'retentionPreview').textContent;
  ok(!$(b, 'retentionDeleteBtn').disabled && /: 2 รายการ/.test(pv) && /01-Jun-20 ถึง 30-Nov-21/.test(pv), '5 years: 2 items, range: ' + pv);
  ok(/เก็บรายการออมของเป้าหมายที่ยังไม่ครบไว้ 1 รายการ/.test(pv), '5 years: open-goal savings kept and mentioned');
  ok(/\(2 รายการ\)/.test($(b, 'retentionDeleteBtn').textContent), 'button shows the count');
  await setYears(b, 3);
  pv = $(b, 'retentionPreview').textContent;
  ok(/: 4 รายการ/.test(pv) && /01-Jun-20 ถึง 30-Nov-23/.test(pv), '3 years: 4 items, range: ' + pv);

  // cancel keeps data
  $(b, 'retentionDeleteBtn').click(); await sleep(30);
  ok($(b, 'actionConfirmModal').style.display === 'flex', 'confirm dialog opens');
  const msg = $(b, 'actionConfirmMessage').textContent;
  ok(/เก่ากว่า 3 ปี/.test($(b, 'actionConfirmTitle').textContent) && /4 รายการ/.test(msg), 'confirm shows years and count');
  ok(/⚠️ ยังไม่ได้สำรองข้อมูลล่าสุด/.test(msg), 'confirm warns: no recent backup');
  $(b, 'actionConfirmCancelBtn').click(); await sleep(30);
  ok(ids(b) === 'a,b,c,d,e,g1,g2' && $(b, 'actionConfirmModal').style.display === 'none', 'cancel keeps everything');
  ok(!b.w.localStorage.getItem('jamnian_safety_snapshot_v1'), 'cancel: no snapshot taken');

  // confirm deletes
  $(b, 'retentionDeleteBtn').click(); await sleep(30);
  $(b, 'actionConfirmOkBtn').click(); await sleep(60);
  ok(ids(b) === 'd,e,g1', 'confirm: old items removed, open-goal savings kept: ' + ids(b));
  ok(st(b.w).installments.length === 1 && st(b.w).installments[0].paidCount === 5 && st(b.w).installments[0].startDate === '2026-07-01', 'installment counting untouched');
  ok(!!b.w.localStorage.getItem('jamnian_safety_snapshot_v1'), 'safety snapshot taken');
  ok($(b, 'restoreSnapshotBtn').style.display !== 'none', 'undo button shown');
  ok(/ลบข้อมูลเก่ากว่า 3 ปีแล้ว 4 รายการ/.test($(b, 'toastMessage').textContent), 'toast confirms');
  ok($(b, 'retentionDeleteBtn').disabled && / 3 รายการ/.test($(b, 'dataUsageText').textContent), 'UI refreshed after delete');
  ok((st(b.w).unsavedChangesCount || 0) > 0, 'counts as a change to back up');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // undo with the snapshot button (tap twice)
  $(b, 'restoreSnapshotBtn').click(); await sleep(20);
  $(b, 'restoreSnapshotBtn').click(); await sleep(80);
  ok(ids(b) === 'a,b,c,d,e,g1,g2', 'undo brings the old items back: ' + ids(b));

  // reload after delete: nothing more removed
  const after = base({ transactions: [tx('d', '2023-12-01'), tx('e', '2026-12-10'), sav('g1', '2020-05-01', 'g_open')] });
  b = await open(after);
  ok(ids(b) === 'd,e,g1', 'reload: no automatic deletion');
  ok(st(b.w).installments.length === 1 && st(b.w).installments[0].paidCount === 5, 'installment still there with its count');
  // next month: the installment keeps counting from งวด 6 even though old entries are gone
  const nb = boot(FILE, { beforeParse: freeze('2026-12-26'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(st(b.w)) } });
  await sleep(450);
  const inst = st(nb.w).installments[0];
  ok(inst.paidCount === 6 && st(nb.w).transactions.some(t => /งวด 6\/12/.test(t.note)), 'installment posts งวด 6/12 after old data was deleted');
  ok(nb.errors.length === 0, 'no errors (installment): ' + JSON.stringify(nb.errors));

  // recent backup -> confirm says so
  b = await open(base({ transactions: FULL, everExported: true, lastVaultExportDate: '2026-12-01', unsavedChangesCount: 0 }));
  $(b, 'retentionDeleteBtn').click(); await sleep(30);
  ok(/✅ สำรองล่าสุด 01-Dec-26/.test($(b, 'actionConfirmMessage').textContent), 'recent backup: confirm says it is covered');
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
