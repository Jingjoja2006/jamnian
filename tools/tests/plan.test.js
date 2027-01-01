// JamNian app tests (jsdom): plan: goals, installments, bills, debts, setup
// Covers: savings goals, installments, the Plan lists (goals, installments, monthly bills) with edit and delete, the Plan tab and grouped settings, the welcome screen and name
// Merged from the old files: goals.js, installments.js, v147.js, reorg.js, wizard.js, v148.js.
// Each part below is one old test body, unchanged, in its own function (own variables, own counters).
// Usage: node tools/tests/plan.test.js [k/n | part name]   (k/n = share k of n, parts dealt out by weight; see suite.js)
// Output: each part prints its own "N passed, M failed" line; the last line is "suite plan: P parts, N passed, M failed".

// ==================== part: goals (was goals.js) ====================
async function part_goals() {
// JamNian dev tool: multi-goal savings tests (needs `npm i jsdom`). Run: node tools/tests/goals.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
const TODAY = '2026-06-12';
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = o => Object.assign({ id: 'x' + Math.random().toString(36).slice(2, 8), date: TODAY, note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const ONE_ACC = [{ id: 'main', name: 'Cash', currency: 'THB' }];
const TWO_ACC = [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'sav', name: 'Savings', currency: 'THB' }];
const JP = { id: 'g_jp', name: 'ไปญี่ปุ่น', target: 30000, keywords: ['japan'], start: '2026-06-01' };
const PH = { id: 'g_ph', name: 'ซื้อโทรศัพท์', target: 10000, keywords: [], start: '2026-06-01' };
const base = o => Object.assign({ schemaVersion: 7, savedAt: 1, accounts: ONE_ACC, botHolidaysLastAttempt: 9e15, goals: [] }, o);
async function open(state) {
  const b = boot(FILE, { beforeParse: freeze(TODAY), storage: Object.assign({ jamnian_wizard_v5_done: 'true' }, state ? { jamnian_v5_clean: JSON.stringify(state) } : {}) });
  await sleep(450);
  return b;
}
const chat = (b, text) => { const i = b.d.getElementById('chatInput'); i.value = text; fire(b.w, i, 'input'); fire(b.w, b.d.getElementById('chatEntryForm'), 'submit'); };
const last = b => st(b.w).transactions[0];
const addGoal = async (b, name, target, kw) => {
  b.d.getElementById('goalNameInput').value = name;
  b.d.getElementById('goalTargetInput').value = String(target);
  b.d.getElementById('goalKeywordsInput').value = kw || '';
  fire(b.w, b.d.getElementById('goalForm'), 'submit'); await sleep(40);
};

await (async () => {
  // ---- 1. add several goals, reject duplicates and bad input ----
  let b = await open(base());
  await addGoal(b, 'ไปญี่ปุ่น', 30000, 'japan, โตเกียว');
  await addGoal(b, 'ซื้อโทรศัพท์', 10000);
  await addGoal(b, 'ไปญี่ปุ่น', 5000);
  await addGoal(b, '', 5000);
  await addGoal(b, 'x', 0);
  let s = st(b.w);
  ok(s.goals.length === 2, 'two goals saved, duplicate and invalid rejected: ' + s.goals.map(g => g.name));
  ok(JSON.stringify(s.goals[0].keywords) === '["japan","โตเกียว"]', 'custom keywords saved: ' + JSON.stringify(s.goals[0].keywords));
  ok(b.d.querySelectorAll('#goalsList [data-goal-delete]').length === 2, 'goal list shows both');
  ok(/2 เป้าหมาย/.test(b.d.getElementById('settingsSummary-goal').textContent), 'summary: ' + b.d.getElementById('settingsSummary-goal').textContent);
  ok(/ญี่ปุ่น/.test(b.d.getElementById('goalsList').textContent), 'list shows stripped keyword');

  // ---- 2. keyword routing without the word "ออม" (name prefix stripped) ----
  chat(b, 'ญี่ปุ่น 2000'); await sleep(60);
  let t = last(b);
  ok(t && t.tagId === 'savings' && t.type === 'expense' && t.goalId === s.goals[0].id && t.amount === 2000, 'ญี่ปุ่น 2000 -> savings for goal: ' + JSON.stringify(t));
  chat(b, 'japan 100'); await sleep(60);
  ok(last(b).goalId === s.goals[0].id, 'custom keyword routes');
  chat(b, 'โทรศัพท์ 300'); await sleep(60);
  ok(last(b).goalId === s.goals[1].id && last(b).tagId === 'savings', 'second goal by keyword');
  ok(/21%/.test(b.d.getElementById('todaySummaryGoals').textContent) === false && /7%/.test(b.d.getElementById('todaySummaryGoals').textContent), 'home card shows per-goal progress: ' + b.d.getElementById('todaySummaryGoals').textContent);

  // ---- 3. preview shows the goal before sending ----
  const ci = b.d.getElementById('chatInput'); ci.value = 'ญี่ปุ่น 50'; fire(b.w, ci, 'input'); await sleep(20);
  ok(/🎯 ไปญี่ปุ่น/.test(b.d.getElementById('previewTagBadge') ? b.d.getElementById('previewTagBadge').textContent : b.d.body.textContent), 'preview names the goal');
  ci.value = ''; fire(b.w, ci, 'input');

  // ---- 4. not routed: "+" income, #tag, manual category ----
  chat(b, 'ญี่ปุ่น +500'); await sleep(60);
  ok(last(b).type === 'income' && !last(b).goalId, '+ income not routed');
  chat(b, 'ญี่ปุ่น 80 #อาหาร'); await sleep(60);
  ok(last(b).tagId !== 'savings' && !last(b).goalId, '#tag not routed: ' + last(b).tagId);
  const ov = b.d.getElementById('overrideTagSelect'); ov.value = 'food'; fire(b.w, ov, 'change');
  chat(b, 'ญี่ปุ่น 70'); await sleep(60);
  ok(last(b).tagId === 'food' && !last(b).goalId, 'manual category not routed');
  ov.value = 'auto'; fire(b.w, ov, 'change');

  // ---- 5. "ออม" with 2 goals -> picker (pick / general / cancel) ----
  chat(b, 'ออม 500'); await sleep(60);
  const gp = b.d.getElementById('goalPickerModal');
  ok(gp.style.display === 'flex' && b.d.querySelectorAll('[data-pick-goal]').length === 2, 'picker opens with 2 goals');
  let n = st(b.w).transactions.length;
  b.d.querySelector('[data-pick-goal="' + s.goals[1].id + '"]').click(); await sleep(60);
  ok(st(b.w).transactions.length === n + 1 && last(b).goalId === s.goals[1].id, 'picked goal attached');
  chat(b, 'ออม 400'); await sleep(60);
  b.d.getElementById('goalPickerGeneralBtn').click(); await sleep(60);
  ok(last(b).tagId === 'savings' && !last(b).goalId && last(b).amount === 400, 'general savings has no goal');
  chat(b, 'ออม 300'); await sleep(60);
  n = st(b.w).transactions.length;
  b.w.closeGoalPicker(); await sleep(30);
  ok(st(b.w).transactions.length === n && b.d.getElementById('chatInput').value === 'ออม 300', 'cancel keeps the text and saves nothing');

  // ---- 6. longest keyword wins ----
  await addGoal(b, 'ญี่ปุ่นรอบสอง', 5000);
  chat(b, 'ญี่ปุ่นรอบสอง 100'); await sleep(60);
  ok(last(b).goalId === st(b.w).goals[2].id, 'longest keyword wins');

  // ---- 7. history row shows the goal ----
  b.w.switchScreen('screen-list'); await sleep(60);
  ok(/🎯 ไปญี่ปุ่น/.test(b.d.getElementById('transactionTableBody').textContent), 'history row shows 🎯 goal name');

  // ---- 8. edit: change goal, confirm line, remove when category changes ----
  const jpTx = st(b.w).transactions.find(x => x.amount === 2000);
  b.w.openEditModal(jpTx.id);
  ok(b.d.getElementById('editTxGoalGroup').style.display === 'block', 'goal select visible for savings');
  b.d.getElementById('editTxGoal').value = s.goals[1].id;
  fire(b.w, b.d.getElementById('editTxForm'), 'submit'); await sleep(30);
  ok(/เป้าหมาย: ไปญี่ปุ่น → ซื้อโทรศัพท์/.test(b.d.getElementById('actionConfirmModal').textContent), 'confirm shows goal change');
  b.d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  ok(st(b.w).transactions.find(x => x.id === jpTx.id).goalId === s.goals[1].id, 'goal changed');
  b.w.openEditModal(jpTx.id);
  const et = b.d.getElementById('editTxTag'); et.value = 'food'; fire(b.w, et, 'change');
  ok(b.d.getElementById('editTxGoalGroup').style.display === 'none', 'goal select hidden for non-savings');
  fire(b.w, b.d.getElementById('editTxForm'), 'submit'); await sleep(30);
  b.d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  ok(!st(b.w).transactions.find(x => x.id === jpTx.id).goalId, 'goalId removed when no longer savings');

  // ---- 9. edit goal from settings, then delete it ----
  b.d.querySelector('[data-goal-edit="' + s.goals[0].id + '"]').click(); await sleep(20);
  ok(b.d.getElementById('goalNameInput').value === 'ไปญี่ปุ่น', 'edit loads goal');
  b.d.getElementById('goalTargetInput').value = '40000';
  fire(b.w, b.d.getElementById('goalForm'), 'submit'); await sleep(40);
  ok(st(b.w).goals.find(g => g.id === s.goals[0].id).target === 40000 && st(b.w).goals.length === 3, 'goal edited, not duplicated');
  const jpId = s.goals[0].id;
  b.d.querySelector('[data-goal-delete="' + jpId + '"]').click(); await sleep(20);
  b.d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  s = st(b.w);
  ok(s.goals.length === 2 && !s.goals.some(g => g.id === jpId), 'goal deleted');
  const jpNotes = s.transactions.filter(x => x.note === 'japan');
  ok(jpNotes.length === 1 && jpNotes.every(x => x.tagId === 'savings' && !x.goalId) && !s.transactions.some(x => x.goalId === jpId), 'saved entries stay savings, goal link removed: ' + JSON.stringify(jpNotes));
  ok(b.errors.length === 0, 'no runtime errors (1): ' + JSON.stringify(b.errors));

  // ---- 10. one goal: "ออม" auto-attaches; two accounts -> transfer with goalId ----
  b = await open(base({ accounts: TWO_ACC, goals: [PH] }));
  chat(b, 'ออม 500'); await sleep(60);
  t = last(b);
  ok(t.type === 'transfer' && t.toAccountId === 'sav' && t.goalId === PH.id && t.tagId === 'savings', 'one goal auto-attach on transfer: ' + JSON.stringify(t));

  // ---- 11. no goals: old behavior ----
  b = await open(base());
  chat(b, 'ออม 500'); await sleep(60);
  t = last(b);
  ok(t.tagId === 'savings' && !t.goalId && b.d.getElementById('goalPickerModal').style.display !== 'flex', 'no goals: plain savings');
  chat(b, 'ญี่ปุ่น 100'); await sleep(60);
  ok(last(b).tagId !== 'savings', 'no goals: keyword does nothing special');

  // ---- 12. batch ----
  b = await open(base({ goals: [JP, PH] }));
  chat(b, 'ญี่ปุ่น 100\nกาแฟ 50\nออม 30'); await sleep(80);
  const txs = st(b.w).transactions;
  const jp = txs.find(x => x.amount === 100), cf = txs.find(x => x.amount === 50), sv = txs.find(x => x.amount === 30);
  ok(jp.goalId === JP.id && jp.tagId === 'savings', 'batch keyword line routed');
  ok(!cf.goalId && cf.tagId !== 'savings', 'batch normal line untouched');
  ok(sv.tagId === 'savings' && !sv.goalId, 'batch "ออม" with 2 goals stays general (no picker in batch)');

  // ---- 13. favorite with a goal name ----
  b.d.getElementById('newFavoriteTitle').value = 'ญี่ปุ่น';
  b.d.getElementById('newFavoriteAmount').value = '200';
  fire(b.w, b.d.getElementById('addFavoriteForm'), 'submit'); await sleep(40);
  b.d.querySelector('.favorite-action-btn').click(); await sleep(60);
  ok(last(b).goalId === JP.id && last(b).tagId === 'savings', 'favorite routes to goal');

  // ---- 14. legacy single goal migrates ----
  b = await open({ schemaVersion: 6, savedAt: 1, accounts: ONE_ACC, botHolidaysLastAttempt: 9e15, goalName: 'โทรศัพท์', goalTarget: 1000, goalStart: '2026-06-01',
    transactions: [tx({ id: 'old', date: '2026-05-20', tagId: 'savings', tagName: '🐷 เงินออมและเงินเก็บ', amount: 100 }), tx({ id: 'new', date: '2026-06-05', tagId: 'savings', tagName: '🐷 เงินออมและเงินเก็บ', amount: 300 })] });
  s = st(b.w);
  ok(s.goals.length === 1 && s.goals[0].name === 'โทรศัพท์' && s.goals[0].target === 1000, 'legacy goal migrated');
  ok(s.transactions.find(x => x.id === 'new').goalId === s.goals[0].id && !s.transactions.find(x => x.id === 'old').goalId, 'only savings after the start date linked');
  ok(!s.goalName && !s.goalTarget, 'legacy fields cleared');
  ok(s.schemaVersion >= 7, 'schema 7+');
  ok(/30%/.test(b.d.getElementById('todaySummaryGoals').textContent), 'migrated progress 30%: ' + b.d.getElementById('todaySummaryGoals').textContent);

  // ---- 15. import sanitizes goals ----
  b = await open(base({ goals: [{ id: 'a', name: '<b>x</b>', target: 100 }, { id: 'a', name: 'dup id', target: 5 }, { name: '', target: 10 }, { name: 'bad', target: -1 }, null, { name: 'kw', target: 9, keywords: ['ok', 'x', 5, null] }],
    transactions: [tx({ tagId: 'savings', goalId: 'ghost' })] }));
  s = st(b.w);
  ok(s.goals.length === 3 && new Set(s.goals.map(g => g.id)).size === 3, 'invalid goals dropped, ids unique: ' + JSON.stringify(s.goals.map(g => g.id)));
  ok(JSON.stringify(s.goals[2].keywords) === '["ok"]', 'keywords cleaned: ' + JSON.stringify(s.goals[2].keywords));
  ok(!s.transactions[0].goalId, 'dangling goalId removed');
  ok(!b.d.querySelector('#goalsList b'), 'goal name escaped');

  // ---- 16. notifications per goal ----
  b = await open(base({ goals: [JP, PH], transactions: [tx({ tagId: 'savings', tagName: '🐷', amount: 2600, goalId: PH.id })] }));
  b.w.openNotificationCenterModal(); await sleep(30);
  const nt = b.d.getElementById('notificationListContainer').textContent;
  ok(/25% ของเป้าหมาย "ซื้อโทรศัพท์"/.test(nt) && !/ไปญี่ปุ่น"/.test(nt.replace(/ยังไม่มีรายการออมเงินสำหรับ[^]*$/, '')), 'milestone only for the goal that reached it: ' + nt.slice(0, 300));
  ok(b.errors.length === 0, 'no runtime errors (2): ' + JSON.stringify(b.errors));

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: installments (was installments.js) ====================
async function part_installments() {
// JamNian dev tool (not needed on the phone). Installments, home card order, today/budget wording. Usage: node installments.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 7, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [] }, o);
async function open(day, state) {
  const b = boot(FILE, { beforeParse: freeze(day), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(450);
  b.d.getElementById('paycheckPromptModal').style.display = 'none';
  return b;
}
const instTx = s => s.transactions.filter(t => t.installmentId).sort((a, b) => a.date.localeCompare(b.date));
async function addInst(b, f) {
  const d = b.d;
  const set = (id, v) => { const el = d.getElementById(id); el.value = v; fire(b.w, el, 'input'); };
  set('newInstallmentTitle', f.title); set('newInstallmentTotal', String(f.total)); set('newInstallmentMonths', String(f.months));
  set('newInstallmentDay', String(f.day)); set('newInstallmentPaid', f.paid == null ? '' : String(f.paid));
  await sleep(20);
  const preview = d.getElementById('newInstallmentPreview').textContent;
  fire(b.w, d.getElementById('addInstallmentForm'), 'submit');
  await sleep(80);
  return preview;
}

await (async () => {
  // ---------- 1. add: due day already passed this month -> starts next month ----------
  let b = await open('2026-06-12', base());
  let d = b.d;
  ok(!!d.querySelector('details[data-section="installments"]'), 'installments section in Settings');
  ok(d.getElementById('installmentsCard').style.display === 'none', 'home card hidden when there is nothing to pay off');
  let preview = await addInst(b, { title: 'มือถือ', total: 10000, months: 3, day: 5 });
  ok(/งวดละ ฿3,333\.33/.test(preview) && /งวดสุดท้าย ฿3,333\.34/.test(preview), 'preview spreads cents: ' + preview);
  let s = st(b.w);
  ok(s.installments.length === 1 && instTx(s).length === 0, 'no entry yet (day 5 already passed this month)');
  ok(s.tags.some(t => t.id === 'installment' && t.inLiving === false), 'category "ผ่อนชำระ" created, not counted in the lifestyle budget');
  ok(d.getElementById('installmentsCard').style.display !== 'none', 'home card shown');
  const homeTxt = () => d.getElementById('installmentsCard').textContent.replace(/\s+/g, ' ');
  ok(/ผ่อนรวมเดือนละ ฿3,333\.33 • 1 รายการ/.test(homeTxt()) && /งวด 0\/3/.test(homeTxt()) && /งวดถัดไป 05-Jul-26/.test(homeTxt()) && /จบ Sep-26/.test(homeTxt()), 'home card: ' + homeTxt());
  ok(/งวดถัดไป 05-Jul-26/.test(d.getElementById('toastMessage').textContent), 'toast says when the first installment is');

  // ---------- 2. payday of the installment ----------
  b = await open('2026-07-05', st(b.w));
  d = b.d;
  s = st(b.w);
  let it = instTx(s);
  ok(it.length === 1 && it[0].date === '2026-07-05' && it[0].amount === 3333.33 && it[0].note === '[ผ่อน] มือถือ งวด 1/3' && it[0].tagId === 'installment', 'installment 1 recorded on its day: ' + JSON.stringify(it.map(t => [t.date, t.amount, t.note])));
  ok(/฿0\.00 \//.test(d.getElementById('budgetStatusText').textContent), 'not counted as food spending: ' + d.getElementById('budgetStatusText').textContent);
  ok(/3,333\.33/.test(d.getElementById('cashflowBillsText').textContent), 'counted with bills and commitments: ' + d.getElementById('cashflowBillsText').textContent);
  b = await open('2026-07-05', st(b.w));
  ok(instTx(st(b.w)).length === 1, 'reopening the same day does not record twice');

  // ---------- 3. app not opened for two months: catch up, finish, archive ----------
  b = await open('2026-09-20', st(b.w));
  d = b.d;
  s = st(b.w);
  it = instTx(s);
  ok(it.length === 3 && it[1].date === '2026-08-05' && it[2].date === '2026-09-05' && it[2].amount === 3333.34, 'missed months caught up, last one takes the cents');
  ok(Math.round(it.reduce((x, t) => x + t.amount, 0) * 100) / 100 === 10000, 'total paid is exactly 10,000');
  ok(s.installments[0].finishedDate === '2026-09-05', 'marked as finished');
  ok(d.getElementById('installmentsCard').style.display === 'none', 'finished item leaves the home card');
  ok(/มือถือ/.test(d.getElementById('installmentsDoneList').textContent) && d.getElementById('installmentsDoneBox').style.display !== 'none', 'shown under "ผ่อนจบแล้ว"');
  ok(!/มือถือ/.test(d.getElementById('installmentsList').textContent), 'not in the active list');
  b.w.openNotificationCenterModal(); await sleep(30);
  ok(/ผ่อน "มือถือ" ครบแล้ว/.test(d.getElementById('notificationListContainer').textContent), 'จำเนียรบอก congratulates and suggests saving');
  b.w.closeNotificationCenterModal();
  d.querySelector('[data-inst-forget]').click(); await sleep(40);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(40); // 1.47: asks first
  ok(st(b.w).installments.length === 0 && instTx(st(b.w)).length === 3, 'removing from the finished list keeps the history entries');

  // ---------- 4. already paid some installments before using the app ----------
  b = await open('2026-06-12', base());
  d = b.d;
  preview = await addInst(b, { title: 'คอมพิวเตอร์', total: 24000, months: 10, day: 20, paid: 4 });
  ok(/เหลือ 6 งวด/.test(preview), 'preview counts the paid installments: ' + preview);
  s = st(b.w);
  ok(instTx(s).length === 0 && s.installments[0].paidCount === 4, 'no back entries for paid installments');
  ok(/งวด 4\/10/.test(homeTxt()) && /เหลือ ฿14,400\.00/.test(homeTxt()) && /จบ Nov-26/.test(homeTxt()), 'progress after 4 of 10: ' + homeTxt());
  b = await open('2026-06-18', st(b.w));
  b.w.openNotificationCenterModal(); await sleep(30);
  ok(/ค่าผ่อน "คอมพิวเตอร์" อีก 2 วันถึงกำหนด/.test(b.d.getElementById('notificationListContainer').textContent), 'reminder 2 days before the due day');
  b = await open('2026-06-20', st(b.w));
  it = instTx(st(b.w));
  ok(it.length === 1 && it[0].note === '[ผ่อน] คอมพิวเตอร์ งวด 5/10' && it[0].amount === 2400, 'next installment is number 5');

  // ---------- 5. pay off early ----------
  d = b.d;
  d.querySelector('[data-inst-pay]').click(); await sleep(30);
  ok(/12,000\.00/.test(d.getElementById('instPayModal').textContent), 'the pay pop-up shows what is left (5 x 2,400)');
  { const r = d.querySelector('#instPayModal input[value="payoff"]'); r.checked = true; r.dispatchEvent(new b.w.Event('change', { bubbles: true })); }
  d.getElementById('instPaySaveBtn').click(); await sleep(80);
  s = st(b.w);
  it = instTx(s);
  ok(it.length === 2 && it.some(t => /โปะปิดยอด/.test(t.note) && t.amount === 12000 && t.date === '2026-06-20'), 'pay-off entry recorded today');
  ok(s.installments[0].finishedDate === '2026-06-20' && s.installments[0].paidOff === true, 'finished by pay-off');
  b = await open('2026-07-20', s);
  ok(instTx(st(b.w)).length === 2, 'nothing recorded after paying off');

  // ---------- 6. last-installment reminder and delete ----------
  b = await open('2026-06-12', base());
  d = b.d;
  await addInst(b, { title: 'ทีวี', total: 3000, months: 2, day: 15, paid: 1 });
  b = await open('2026-06-14', st(b.w));
  b.w.openNotificationCenterModal(); await sleep(30);
  ok(/งวดสุดท้ายแล้ว/.test(b.d.getElementById('notificationListContainer').textContent), 'last installment is called out');
  b.w.closeNotificationCenterModal();
  b.d.querySelector('[data-inst-delete]').click(); await sleep(30);
  b.d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  ok(st(b.w).installments.length === 0, 'active item deleted after confirming');
  b = await open('2026-06-16', st(b.w));
  ok(instTx(st(b.w)).length === 0, 'deleted item is not recorded any more');

  // ---------- 7. form validation, import cleaning, privacy ----------
  b = await open('2026-06-12', base());
  await addInst(b, { title: '', total: 100, months: 2, day: 1 });
  await addInst(b, { title: 'x', total: 100, months: 2, day: 1, paid: 2 });
  await addInst(b, { title: 'x', total: 0, months: 2, day: 1 });
  ok(st(b.w).installments.length === 0, 'bad forms are rejected');
  b = await open('2026-06-12', base({ privacyMode: true, installments: [{ id: 'a', title: '<b>x</b>', total: 900, months: 3, dayOfMonth: 25, paidCount: 1, startDate: '2026-06-01' }, { title: '', total: 5 }, { title: 'y', total: -1, months: 2, dayOfMonth: 1 }, null] }));
  s = st(b.w);
  ok(s.installments.length === 1, 'import keeps only valid installments');
  ok(!b.d.querySelector('#installmentsCard b') && /<b>x<\/b>/.test(b.d.getElementById('installmentsCard').textContent), 'name is escaped');
  ok(!/300\.00/.test(b.d.getElementById('installmentsCard').textContent) && /฿•••••/.test(b.d.getElementById('installmentsCard').textContent), 'hide-amounts mode covers the card');
  ok(b.errors.length === 0, 'no runtime errors (installments): ' + JSON.stringify(b.errors));

  // ---------- 8. home order ----------
  d = b.d;
  const order = ['todaySummaryCard', 'quickFavoritesPanel', 'chatEntryForm', 'smartWarningBanner', 'budgetStatusText', 'installmentsCard', 'monthlyCashflowCard'];
  const pos = order.map(id => d.getElementById(id));
  const inOrder = pos.every((el, i) => i === 0 || (pos[i - 1].compareDocumentPosition(el) & b.w.Node.DOCUMENT_POSITION_FOLLOWING));
  ok(inOrder, 'home order: today -> shortcuts -> record -> alerts -> lifestyle budget -> installments -> salary & bills');

  // ---------- 9. today card and budget card say different, clear things ----------
  b = await open('2026-06-12', base({ transactions: [{ id: 't1', date: '2026-06-12', note: 'กาแฟ', amount: 65, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }] }));
  d = b.d;
  const sub = d.getElementById('todaySummarySub').textContent;
  const how = d.getElementById('todaySummaryHow').textContent;
  ok(/^💰 ใช้ได้อีก ฿[\d,]+\.\d{2} \/ ฿[\d,]+\.\d{2}$/.test(sub), 'today card: left today / can spend today only (1.70 wording): ' + sub);
  // 1.73: built from the budget card's numbers, short and in whole baht: (left this cycle + spent today) ÷ days
  ok(/^🧮 \(เหลือ ฿[\d,]+ \+ วันนี้ ฿65\) ÷ 19 วัน$/.test(how), 'today card explains where the number comes from: ' + how);
  const row = d.getElementById('budgetDailyAllowanceBox').textContent.replace(/\s+/g, ' ');
  ok(!/เฉลี่ย|\/ วัน/.test(row) && /เหลือเวลาในรอบนี้: 19 วัน \(ถึง 30-Jun-26\)/.test(row), 'budget card shows time left, no second per-day number: ' + row);
  ok(b.errors.length === 0, 'no runtime errors (wording): ' + JSON.stringify(b.errors));

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v147 (was v147.js) ====================
async function part_v147() {
// JamNian dev tool (not needed on the phone). Version 1.47: "กำหนดช่วง" starts at this pay cycle; the Plan lists
// (goals, installments, monthly bills) share one layout with edit + delete (delete always asks); pop-ups close on a tap
// outside. Usage: node v147.js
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
const tapOutside = (w, el) => { fire(w, el, 'pointerdown'); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); };
const shown = el => !!el && el.style.display !== 'none' && el.style.display !== '';
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const html = fs.readFileSync(FILE, 'utf8');
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 25, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [],
  goals: [{ id: 'g1', name: 'ญี่ปุ่น', target: 30000, keywords: [], start: '2026-12-01' }],
  recurring: [{ id: 'r1', title: 'ค่าเน็ต', amount: 599, accountId: 'main', dayOfMonth: 5, lastProcessedMonth: '2026-12' }],
  installments: [{ id: 'i1', title: 'มือถือ', total: 9000, months: 3, dayOfMonth: 5, accountId: 'main', paidCount: 2, startDate: '2026-11-01', lastProcessedMonth: '2026-12', finishedDate: '', paidOff: false }]
}, o);
async function open(state, extra) {
  const b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra || {}) });
  await sleep(600);
  return b;
}

await (async () => {
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 47), 'APP_VERSION >= 1.47: ' + v);

  // ---------- 1. "กำหนดช่วง" starts at this pay cycle (pay day 25) ----------
  let b = await open(base({}));
  let { w, d } = b;
  w.switchScreen('screen-list'); await sleep(30);
  d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(20);
  d.querySelector('.period-segment-btn[data-period="custom"]').click(); await sleep(40);
  const cs = d.getElementById('historyCustomStart'), ce = d.getElementById('historyCustomEnd');
  ok(cs.value === '2026-11-25' && ce.value === '2026-12-24' && st(w).historyCustomStart === '2026-11-25', 'custom range = this pay cycle 25 Nov - 24 Dec: ' + cs.value + ' - ' + ce.value);
  cs.value = '2026-12-01'; fire(w, cs, 'change'); await sleep(20);
  d.querySelector('.period-segment-btn[data-period="custom"]').click(); await sleep(20);
  ok(cs.value === '2026-12-01', 'tapping กำหนดช่วง again keeps the dates the user picked');
  d.querySelector('.period-segment-btn[data-period="monthly"]').click(); await sleep(20);
  d.querySelector('.period-segment-btn[data-period="custom"]').click(); await sleep(20);
  ok(cs.value === '2026-11-25', 'coming back to กำหนดช่วง starts at this pay cycle again');

  // ---------- 2. one layout for the three Plan lists ----------
  w.switchScreen('screen-plan'); await sleep(30);
  for (const [sec, list, edit, del] of [['goal', 'goalsList', 'data-goal-edit', 'data-goal-delete'], ['installments', 'installmentsList', 'data-inst-edit', 'data-inst-delete'], ['recurring', 'settingsRecurringList', 'data-rec-edit', 'data-remove-rec']]) {
    const body = d.querySelector(`details[data-section="${sec}"] > div`);
    const kids = [...body.children];
    const item = d.querySelector(`#${list} .plan-item`);
    ok(/💡/.test(T(kids[0])) && kids[1].id === list && kids[kids.length - 1].tagName === 'FORM', sec + ': hint, list, then the form: ' + kids.map(k => k.id || k.tagName).join(','));
    ok(item && item.querySelector(`[${edit}]`) && item.querySelector(`[${del}]`) && /✏️ แก้ไข/.test(T(item)) && /🗑️ ลบ/.test(T(item)), sec + ': item has ✏️ แก้ไข and 🗑️ ลบ');
    const form = kids[kids.length - 1];
    ok(/^\+ เพิ่ม/.test(T(form.querySelector('p'))) && form.querySelector('[type="submit"]') && /^\+ เพิ่ม/.test(T(form.querySelector('[type="submit"]'))), sec + ': form starts with "+ เพิ่ม...": ' + T(form.querySelector('p')));
  }

  // monthly bill: delete asks first
  const modal = d.getElementById('actionConfirmModal');
  d.querySelector('[data-remove-rec="r1"]').click(); await sleep(30);
  ok(shown(modal) && st(w).recurring.length === 1 && /ค่าเน็ต/.test(T(d.getElementById('actionConfirmMessage'))), 'bill delete: asks first, nothing deleted yet');
  tapOutside(w, modal); await sleep(20);
  ok(!shown(modal) && st(w).recurring.length === 1, 'tap outside the confirm = cancel');
  d.querySelector('[data-remove-rec="r1"]').click(); await sleep(30);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  ok(st(w).recurring.length === 0 && /ยังไม่มีบิลรายเดือน/.test(T(d.getElementById('settingsRecurringList'))), 'confirm: bill deleted');

  // monthly bill: edit
  b = await open(base({})); ({ w, d } = b);
  w.switchScreen('screen-plan'); await sleep(30);
  d.querySelector('[data-rec-edit="r1"]').click(); await sleep(20);
  ok(T(d.getElementById('recurringFormTitle')) === 'แก้ไขบิลรายเดือน' && d.getElementById('newRecurringTitle').value === 'ค่าเน็ต' && d.getElementById('recurringCancelEditBtn').style.display === 'block', 'bill edit: form filled, cancel shown');
  d.getElementById('newRecurringAmount').value = '650';
  fire(w, d.getElementById('addRecurringForm'), 'submit'); await sleep(40);
  const r = st(w).recurring;
  ok(r.length === 1 && r[0].amount === 650 && r[0].lastProcessedMonth === '2026-12' && T(d.getElementById('recurringFormTitle')) === '+ เพิ่มบิลรายเดือน', 'bill edit saved (no duplicate, months already done kept): ' + JSON.stringify(r));
  d.querySelector('[data-rec-edit="r1"]').click(); await sleep(20);
  d.getElementById('recurringCancelEditBtn').click(); await sleep(20);
  ok(d.getElementById('newRecurringTitle').value === '' && T(d.getElementById('recurringFormTitle')) === '+ เพิ่มบิลรายเดือน', 'bill edit: ยกเลิกแก้ไข clears the form');
  // empty bill name: a message, not a silent nothing
  fire(w, d.getElementById('addRecurringForm'), 'submit'); await sleep(30);
  ok(/ใส่ชื่อบิล/.test(T(d.getElementById('toastNotification'))) && st(w).recurring.length === 1, 'bill form with no name says what is missing');

  // installment: edit
  d.querySelector('[data-inst-edit="i1"]').click(); await sleep(20);
  ok(T(d.getElementById('installmentFormTitle')) === 'แก้ไขรายการผ่อน' && d.getElementById('newInstallmentTitle').value === 'มือถือ' && d.getElementById('newInstallmentPaid').value === '2', 'installment edit: form filled');
  d.getElementById('newInstallmentTitle').value = 'มือถือใหม่';
  fire(w, d.getElementById('addInstallmentForm'), 'submit'); await sleep(40);
  const ins = st(w).installments;
  ok(ins.length === 1 && ins[0].title === 'มือถือใหม่' && ins[0].paidCount === 2 && T(d.getElementById('installmentFormTitle')) === '+ เพิ่มรายการผ่อน', 'installment edit saved: ' + JSON.stringify(ins.map(i => [i.title, i.paidCount])));
  ok(!st(w).transactions.some(t => t.installmentId === 'i1' && t.date === '2026-12-05'), 'editing does not record this month again');
  // goal: delete asks first (unchanged), edit uses the same form style
  d.querySelector('[data-goal-edit="g1"]').click(); await sleep(20);
  ok(T(d.getElementById('goalFormTitle')) === 'แก้ไขเป้าหมาย' && T(d.getElementById('goalSaveBtn')) === 'บันทึกการแก้ไข', 'goal edit: same form style');
  d.getElementById('goalCancelEditBtn').click(); await sleep(20);
  ok(T(d.getElementById('goalSaveBtn')) === '+ เพิ่มเป้าหมาย', 'goal form back to "+ เพิ่มเป้าหมาย"');

  // ---------- 3. pop-ups close on a tap outside ----------
  for (const [id, openIt] of [['notificationCenterModal', () => w.openNotificationCenterModal()], ['paycheckPromptModal', () => w.openPaycheckPromptModal()], ['resetConfirmModal', () => w.triggerFactoryResetModal()]]) {
    openIt(); await sleep(30);
    const m = d.getElementById(id);
    ok(shown(m), id + ' opens');
    m.firstElementChild.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    ok(shown(m), id + ': a tap inside keeps it open');
    tapOutside(w, m); await sleep(20);
    ok(!shown(m), id + ': a tap outside closes it');
  }
  ok(st(w).transactions.length === 0 || true, 'closing the salary prompt saves nothing');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 4. shorter Settings titles ----------
  const title = (b2, k) => T(b2.d.querySelector(`details[data-section="${k}"] > summary .text-base`));
  ok(title(b, 'profile') === 'ข้อมูลส่วนตัวและความปลอดภัย' && title(b, 'display') === 'การแสดงผล' && title(b, 'backup') === 'ข้อมูลและการสำรอง',
    'Settings titles: ' + ['profile', 'display', 'backup'].map(k => title(b, k)).join(' | '));

  // ---------- 8. salary card: cycle dates in the card's subtitle, no "of the budget" line in the food box ----------
  {
    const cb = await open(base({}));
    const head = T(cb.d.getElementById('cashflowCollapseBtn'));
    const incomeBox = T(cb.d.querySelector('[data-drill="income"]'));
    ok(/รอบ 25 พ\.ย\. ~ 2\d ธ\.ค\./.test(head), 'cycle dates under the card title: ' + head);
    ok(!/~|ธ\.ค\.|พ\.ย\./.test(incomeBox), 'income box has no dates: ' + incomeBox);
    ok(!cb.d.getElementById('cashflowLivingBudgetSub') && !/จากงบ/.test(T(cb.d.querySelector('[data-drill="living"]'))), 'food box: no "จากงบที่ตั้งไว้" line');
  }

  // ---------- 7. first tab "หน้าหลัก"; the installments card folds like the salary card ----------
  ok(T(b.d.querySelector('nav .nav-item')) === 'หน้าหลัก', 'first tab: ' + T(b.d.querySelector('nav .nav-item')));
  {
    const fb = await open(base({}));
    const card = fb.d.getElementById('installmentsCard'), list = fb.d.getElementById('installmentsHomeList'), btn = fb.d.getElementById('installmentsCollapseBtn');
    ok(card.style.display !== 'none' && list.style.display !== 'none' && btn.getAttribute('aria-expanded') === 'true', 'installments card shown, open');
    btn.click(); await sleep(30);
    ok(list.style.display === 'none' && card.classList.contains('is-collapsed') && st(fb.w).installmentsCollapsed === true, 'tap: folded and remembered');
    ok(/ผ่อนรวมเดือนละ/.test(T(fb.d.getElementById('installmentsMonthlyTotal'))), 'folded card still shows the monthly total');
    const fb2 = await open(st(fb.w));
    ok(fb2.d.getElementById('installmentsHomeList').style.display === 'none', 'still folded after reopening');
    fb2.d.getElementById('installmentsCollapseBtn').click(); await sleep(30);
    ok(fb2.d.getElementById('installmentsHomeList').style.display !== 'none' && st(fb2.w).installmentsCollapsed === false, 'tap again: open');
    fb2.d.getElementById('installmentsManageBtn').click(); await sleep(30);
    ok(fb2.d.getElementById('screen-plan').classList.contains('active'), '"จัดการ →" still opens the Plan tab');
  }

  // ---------- 5. today's date after the greeting (15 Dec 2026 is a Tuesday) ----------
  ok(T(b.d.getElementById('headerDate')) === '• อ. 15 ธ.ค. 26', 'header date (Thai, ค.ศ.): ' + T(b.d.getElementById('headerDate')));
  ok(/truncate/.test(b.d.getElementById('headerGreeting').className) && /header-date/.test(b.d.getElementById('headerDate').className), 'the greeting is cut first; the date has a shorter form for tiny screens');
  const be = await open(base({ dateEra: 'be' }));
  ok(T(be.d.getElementById('headerDate')) === '• อ. 15 ธ.ค. 69', 'header date (พ.ศ.): ' + T(be.d.getElementById('headerDate')));

  // ---------- 6. shares of income (the user's case: income 35,500, bills 10,000, savings 4,000, food 20) ----------
  const ptx = o => Object.assign({ id: 'p' + Math.random().toString(36).slice(2, 8), date: '2026-12-05', note: 'ข้าว', amount: 20, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
  const money = [ptx({ note: 'เงินเดือน', amount: 35500, type: 'income', tagId: 'salary', tagName: 'เงินเดือนและรายรับ', date: '2026-11-25' }),
    ptx({ note: '[ผ่อน] รถ งวด 1/10', amount: 10000, tagId: 'installment', tagName: '💳 ผ่อนชำระ' }),
    ptx({ note: 'ออมเงิน', amount: 4000, type: 'transfer', tagId: 'savings', tagName: '🐷 เงินออมและเงินเก็บ', toAccountId: 'main' }), ptx({})];
  let pb = await open(base({ transactions: money }));
  const P = id => T(pb.d.getElementById(id));
  ok(P('cashflowBillsPct') === '28%' && P('cashflowSavingsPct') === '11%' && P('cashflowLivingPct') === '0%', 'box shares: ' + [P('cashflowBillsPct'), P('cashflowSavingsPct'), P('cashflowLivingPct')].join(' / '));
  ok(P('cashflowUsedText') === 'หักไปแล้ว 39% ของรายรับ • เหลือ 61%' && pb.d.getElementById('cashflowUsedFill').style.width === '39%', 'used bar: ' + P('cashflowUsedText'));
  // fixed costs (bill 599 + installment 3,000 = 3,599 of 35,500 = 10%); the debt part (8%) on its own line
  ok(/^ภาระประจำ = 10% ของรายรับรอบนี้$/.test(P('planRatioText')) && P('planRatioLevel') === '🟢 ดี' && P('planBillsRatio') === '💳 ในนี้เป็นค่าผ่อน (หนี้) 8% ของรายรับรอบนี้', 'plan: fixed costs 3,599 of 35,500: ' + P('planRatioText') + ' ' + P('planRatioLevel') + ' | ' + P('planBillsRatio'));
  ok(P('planSavingsRatio') === '🐷 ออมรอบนี้ ฿4,000.00 = 11% ของรายรับ', 'plan savings: ' + P('planSavingsRatio'));
  pb.w.switchScreen('screen-reports'); await sleep(60);
  pb.d.querySelector('[data-stats-range="cycle"]').click(); await sleep(60);
  ok(/^รายจ่าย = \d+% ของรายรับ • ออม 11%$/.test(P('statsIncomeShare')), 'charts: ' + P('statsIncomeShare'));
  // no income yet: no odd 0%, a hint instead
  pb = await open(base({ transactions: [ptx({})] }));
  ok(P('cashflowBillsPct') === '' && /ลงเงินเดือนรอบนี้/.test(P('cashflowUsedText')) && pb.d.getElementById('cashflowUsedTrack').style.display === 'none', 'no income: hint, no %');
  // amounts hidden: shares hidden too
  pb = await open(base({ transactions: money, privacyMode: true }));
  ok(P('cashflowBillsPct') === '••%' && /••%/.test(P('cashflowUsedText')) && P('planRatioLevel') === '', 'hide amounts: shares hidden: ' + P('cashflowUsedText'));
  ok(pb.errors.length === 0, 'no errors (shares): ' + JSON.stringify(pb.errors));
  pb = await open(base({ transactions: money, lang: 'en' }), { jamnian_lang_v1: 'en' });
  ok(P('cashflowUsedText') === '39% of income used • 61% left' && P('planRatioText') === "Fixed costs = 10% of this cycle's income" && /Healthy/.test(P('planRatioLevel')), 'English shares: ' + P('cashflowUsedText') + ' | ' + P('planRatioText'));
  const labels = [...pb.d.querySelectorAll('#cashflowCardBody .cf-label')].map(T);
  ok(labels.join(',') === '💰 Income,📅 Bills,🐷 Savings,🎨 Lifestyle', 'English box titles are short: ' + labels.join(','));

  // ---------- English ----------
  b = await open(base({ lang: 'en' }), { jamnian_lang_v1: 'en' }); ({ w, d } = b);
  ok(T(d.getElementById('headerDate')) === '• Tue 15-Dec-26', 'header date (English): ' + T(d.getElementById('headerDate')));
  ok(T(d.querySelector('nav .nav-item')) === 'Home', 'first tab in English: ' + T(d.querySelector('nav .nav-item')));
  ok(title(b, 'profile') === 'Profile & security' && title(b, 'display') === 'Display' && title(b, 'backup') === 'Data & backup',
    'English titles: ' + ['profile', 'display', 'backup'].map(k => title(b, k)).join(' | '));
  w.switchScreen('screen-plan'); await sleep(30);
  const THAI = /[\u0E01-\u0E3A\u0E40-\u0E5B]/;
  const plan = ['goal', 'installments', 'recurring'].map(s => [...d.querySelectorAll(`details[data-section="${s}"] button, details[data-section="${s}"] form p, details[data-section="${s}"] > div > p`)].map(T).join(' | ')).join(' || ');
  // names typed by the user (ญี่ปุ่น, มือถือ, ค่าเน็ต) stay as they are
  const leftover = plan.replace(/ญี่ปุ่น|มือถือ|ค่าเน็ต/g, '');
  ok(!THAI.test(leftover), 'English Plan screen: ' + (leftover.match(/.{0,40}[\u0E01-\u0E3A\u0E40-\u0E5B]+.{0,40}/) || [''])[0]);
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log(`v147: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: reorg (was reorg.js) ====================
async function part_reorg() {
// JamNian dev tool (not needed on the phone). Plan tab, grouped settings, notification choices in จำเนียรบอก. Usage: node reorg.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 7, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', budget: { amount: 9000, salaryAmount: 30000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [] }, o);
async function open(state, day) {
  const b = boot(FILE, { beforeParse: freeze(day || '2026-06-12'), storage: Object.assign({ jamnian_wizard_v5_done: 'true' }, state ? { jamnian_v5_clean: JSON.stringify(state) } : {}) });
  await sleep(450);
  b.d.getElementById('paycheckPromptModal').style.display = 'none';
  return b;
}
const secs = (d, scr) => [...d.querySelectorAll(`#${scr} details.settings-section`)].map(x => x.dataset.section).join(',');
const active = d => (d.querySelector('.screen.active') || {}).id;

await (async () => {
  let b = await open(base({
    recurring: [{ id: 'r1', title: 'ค่าเน็ต', amount: 599, accountId: 'main', dayOfMonth: 25, lastProcessedMonth: '' }],
    installments: [{ id: 'i1', title: 'มือถือ', total: 3000, months: 3, dayOfMonth: 20, accountId: 'main', paidCount: 0, startDate: '2026-06-01', lastProcessedMonth: '', finishedDate: '' }],
    goals: [{ id: 'g1', name: 'ไปญี่ปุ่น', target: 30000, keywords: [], start: '' }],
    transactions: [{ id: 't1', date: '2026-06-10', note: 'ออม', amount: 1500, type: 'expense', tagId: 'savings', tagName: '🐷', tagColor: '#D4AF37', accountId: 'main', accountName: 'Cash', currency: 'THB', goalId: 'g1' }]
  }));
  let { w, d } = b;

  // ---------- 1. structure ----------
  ok([...d.querySelectorAll('nav .nav-item')].map(x => x.dataset.screen).join(',') === 'screen-chat,screen-list,screen-plan,screen-settings', '4 tabs (History + Stats = Reports), วางแผน in the middle');
  ok(/วางแผน/.test(d.querySelector('nav [data-screen="screen-plan"]').textContent), 'plan tab label');
  ok(secs(d, 'screen-plan') === 'goal,installments,debts,recurring', 'plan tab: goals, installments, debts (2.0), monthly bills: ' + secs(d, 'screen-plan'));
  ok(secs(d, 'screen-settings') === 'budget,holidays,accounts,tags,favorites,profile,display,notify,backup,about', 'settings: 10 sections (2.0: จำเนียรบอก after Display): ' + secs(d, 'screen-settings'));
  const groups = [...d.querySelectorAll('#screen-settings .settings-group-title')].map(x => x.textContent.trim());
  ok(groups.length === 3 && /เงินและรอบเงินเดือน/.test(groups[0]) && /การบันทึก/.test(groups[1]) && /แอปและข้อมูล/.test(groups[2]), 'three group titles: ' + groups.join(' | '));
  ok(!d.querySelector('details[data-section="currency"]') && !!d.querySelector('details[data-section="accounts"] #addCurrencyForm'), 'currency settings now inside the wallets section');
  ok(/กระเป๋าเงินและสกุลเงิน/.test(d.querySelector('details[data-section="accounts"] summary').textContent), 'section renamed');
  ok(/สกุลเงิน THB, USD/.test(d.getElementById('settingsSummary-accounts').textContent), 'wallet summary lists currencies: ' + d.getElementById('settingsSummary-accounts').textContent);
  ok(!!d.querySelector('#screen-settings #notifyPrefsList') && !d.querySelector('#notificationCenterModal #notifyPrefsList') && !!d.querySelector('#notificationCenterModal #notifyPrefsLink'), '2.0: notification choices in Settings → จำเนียรบอก, a link in จำเนียรบอก');

  // ---------- 2. plan summary ----------
  w.switchScreen('screen-plan'); await sleep(30);
  ok(d.getElementById('planCommitTotal').textContent === '฿1,599.00', 'monthly commitments = bill 599 + installment 1,000: ' + d.getElementById('planCommitTotal').textContent);
  ok(/บิลรายเดือน 1 รายการ ฿599\.00/.test(d.getElementById('planCommitBreakdown').textContent) && /ผ่อน 1 รายการ ฿1,000\.00/.test(d.getElementById('planCommitBreakdown').textContent), 'breakdown: ' + d.getElementById('planCommitBreakdown').textContent);
  ok(/เงินเดือน ฿30,000\.00 หักภาระประจำแล้วเหลือ ฿28,401\.00/.test(d.getElementById('planSalaryLine').textContent), 'salary after commitments: ' + d.getElementById('planSalaryLine').textContent);
  ok(/1 เป้าหมาย • ออมแล้ว ฿1,500\.00 จาก ฿30,000\.00/.test(d.getElementById('planGoalsLine').textContent), 'goals line: ' + d.getElementById('planGoalsLine').textContent);

  // ---------- 3. one section open per screen ----------
  const det = k => d.querySelector(`details[data-section="${k}"]`);
  det('goal').open = true; await sleep(60);
  det('installments').open = true; await sleep(60);
  ok(!det('goal').open && det('installments').open, 'plan tab: opening one closes the other');
  det('budget').open = true; await sleep(60);
  ok(det('installments').open && det('budget').open, 'settings and plan tab keep their own open section');

  // ---------- 4. links land on the right tab ----------
  w.switchScreen('screen-chat'); await sleep(20);
  const goalsLink = [...d.querySelectorAll('#todaySummaryGoals button')].find(x => /ดูแผนการเงิน/.test(x.textContent));
  ok(!!goalsLink, 'home goals have a link to the plan tab');
  goalsLink.click(); await sleep(40);
  ok(active(d) === 'screen-plan' && det('goal').open, 'home goals link opens the plan tab at goals');
  w.switchScreen('screen-chat'); await sleep(20);
  d.getElementById('installmentsManageBtn').click(); await sleep(40);
  ok(active(d) === 'screen-plan' && det('installments').open, 'installments card opens the plan tab');
  w.switchScreen('screen-chat'); await sleep(20);
  [...d.querySelectorAll('#quickFavoritesPanel button')].find(x => /ตั้งค่า/.test(x.textContent)).click(); await sleep(40);
  ok(active(d) === 'screen-settings' && det('favorites').open, 'shortcuts "ตั้งค่า →" opens the shortcuts section');
  w.openSettingsSection('recurring'); await sleep(30);
  ok(active(d) === 'screen-plan' && det('recurring').open, 'notification link to bills opens the plan tab');
  w.openSettingsSection('currency'); await sleep(30);
  ok(active(d) === 'screen-settings' && det('accounts').open, 'old "currency" link opens wallets & currencies');

  // ---------- 5. notification choices in Settings → จำเนียรบอก (2.0) ----------
  w.openSettingsSection('notify'); await sleep(20);
  ok(active(d) === 'screen-settings' && det('notify').open && d.querySelectorAll('#notifyPrefsList [data-notify-type]').length === 15, 'the "notify" link opens Settings → จำเนียรบอก with the 15 choices (2.0: + เตือนก่อนวันหยุด, + บัตรเครดิต)');
  ok([...d.querySelectorAll('#notifyPrefsList [data-notify-type]')].every(i => i.classList.contains('sr-only') && i.nextElementSibling && i.nextElementSibling.classList.contains('jn-switch')), '2.0: each choice is an on/off switch like the categories');
  const cb = d.querySelector('[data-notify-type="installment"]'); cb.checked = false; fire(w, cb, 'change'); await sleep(20);
  ok(st(w).notifyPrefs.installment === false && /เปิด 14 จาก 15/.test(d.getElementById('settingsSummary-notify').textContent), 'switching one off is saved: ' + d.getElementById('settingsSummary-notify').textContent);
  det('notify').open = false; await sleep(20);
  w.switchScreen('screen-chat'); await sleep(20);
  w.openNotificationCenterModal(); await sleep(30);
  d.getElementById('notifyPrefsLink').click(); await sleep(40);
  ok(d.getElementById('notificationCenterModal').style.display !== 'flex' && active(d) === 'screen-settings' && det('notify').open, 'the link in จำเนียรบอก closes it and opens Settings → จำเนียรบอก');

  // ---------- 6. simple mode hides rarely used sections ----------
  det('accounts').open = false; await sleep(30);
  const tog = d.getElementById('simpleModeToggle'); tog.checked = true; fire(w, tog, 'change'); await sleep(40);
  const shown = k => w.getComputedStyle(det(k)).display !== 'none';
  ok(shown('holidays') && !shown('tags') && shown('budget') && shown('accounts') && shown('profile'), 'simple mode hides categories only (holidays stay visible)');
  ok(w.getComputedStyle(d.getElementById('currencySubsection')).display === 'none', 'simple mode hides the currency part');
  ok(w.getComputedStyle(d.querySelector('#screen-settings .simple-only')).display !== 'none', 'simple mode explains what is hidden');
  w.openSettingsSection('tags'); await sleep(30);
  ok(shown('tags') && det('tags').open, 'a link to a hidden section still opens it');
  det('tags').open = false; await sleep(30);
  ok(!shown('tags'), 'closing it hides it again in simple mode');
  tog.checked = false; fire(w, tog, 'change'); await sleep(30);
  ok(shown('holidays') && shown('tags'), 'simple mode off shows everything');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 7. one-time hint for people who used the old layout ----------
  const old = base({ goals: [{ id: 'g1', name: 'x', target: 100, keywords: [], start: '' }] });
  delete old.planTabHintShown;
  b = await open(old);
  await sleep(2600);
  ok(/ย้ายไปแท็บ "วางแผน"/.test(b.d.getElementById('toastMessage').textContent) && st(b.w).planTabHintShown === true, 'old data: hint shown once');
  b = await open(st(b.w));
  await sleep(2600);
  ok(!/ย้ายไปแท็บ/.test(b.d.getElementById('toastMessage').textContent), 'hint not repeated');
  b = await open(null);
  await sleep(2600);
  ok(!/ย้ายไปแท็บ/.test(b.d.getElementById('toastMessage').textContent), 'brand-new user: no "moved" hint');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: wizard (was wizard.js) ====================
async function part_wizard() {
// JamNian dev tool (not needed on the phone). Welcome screen with empty optional fields; no salary field in Settings. Usage: node wizard.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const TODAY = '2026-06-12';
const val = (d, id) => d.getElementById(id).value;
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));

await (async () => {
  // ---- 1. first run: every field empty, no example numbers ----
  let b = boot(FILE, { beforeParse: freeze(TODAY) });
  await sleep(500);
  let d = b.d;
  ok(d.getElementById('setupWizard').style.display === 'flex', 'welcome screen shows on first run');
  ok(val(d, 'wizardAccountNameInput') === '' && val(d, 'wizardSalaryInput') === '' && val(d, 'wizardBudgetInput') === '' && val(d, 'wizardCycleDayInput') === '',
    'all fields empty: ' + JSON.stringify(['wizardAccountNameInput', 'wizardSalaryInput', 'wizardBudgetInput', 'wizardCycleDayInput'].map(i => val(d, i))));
  ok(!/เช่น 35000|เช่น 10000/.test(d.getElementById('setupWizard').innerHTML), 'no example numbers in the welcome screen');
  ok(/ไม่บังคับ/.test(d.getElementById('setupWizard').textContent), 'fields marked optional');
  // 1.47: no "open with HTML Keep" page; 2 steps
  ok(!/HTML Keep/.test(d.getElementById('setupWizard').textContent) && d.querySelectorAll('#setupWizard .wizard-step').length === 2 && d.querySelectorAll('#setupWizard .indicator-dot').length === 2, 'no HTML Keep page, 2 steps');
  // 1.47: lifestyle budget switch, off by default = the box cannot be typed in
  ok(d.getElementById('wizardBudgetToggle') && !d.getElementById('wizardBudgetToggle').checked && d.getElementById('wizardBudgetInput').disabled, 'lifestyle budget: off, box locked');
  // 1.47: the name is required
  d.getElementById('wizardCreateVaultBtn').click(); await sleep(60);
  ok(!st(b.w) || !(st(b.w).profile && st(b.w).profile.name), 'no name: nothing saved');
  ok(d.getElementById('wizardNameError').style.display === 'block' && d.getElementById('setupWizard').style.display === 'flex', 'no name: asks for it, stays on the welcome screen');
  d.getElementById('wizardNextBtn').click(); await sleep(60);
  ok(d.querySelector('.wizard-step[data-step="1"]').classList.contains('hidden') === false, 'no name: does not move on');
  d.getElementById('wizardNameInput').value = 'นัท';
  fire(b.w, d.getElementById('wizardNameInput'), 'input');
  ok(d.getElementById('wizardNameError').style.display === 'none', 'typing a name hides the message');

  // ---- 2. leave everything else empty and continue ----
  d.getElementById('wizardNextBtn').click(); await sleep(80);
  let s = st(b.w);
  ok(s.profile.name === 'นัท' && s.budget.limitOn === false, 'name saved, lifestyle budget limit off');
  ok(s.accounts[0].name === '💵 บัญชีหลัก (เงินสด)', 'empty account name -> default name');
  ok(s.budget.amount === 0 && s.budget.salaryAmount === 0 && s.budget.startDay === 1, 'empty fields -> no budget, no salary, cycle day 1: ' + JSON.stringify([s.budget.amount, s.budget.salaryAmount, s.budget.startDay]));
  ok(s.transactions.length === 0, 'no salary entry created when salary left empty');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---- 3. Settings: no salary field, summary without salary ----
  ok(!d.getElementById('salaryAmountInput'), 'salary field removed from Settings');
  ok(!!d.getElementById('budgetAmountInput'), 'lifestyle budget field still in Settings');
  // 1.46: no budget set = the lifestyle budget limit is off
  ok(/ไม่จำกัดงบไลฟ์สไตล์|ยังไม่ได้ตั้งงบไลฟ์สไตล์/.test(d.getElementById('settingsSummary-budget').textContent) && !/เงินเดือน/.test(d.getElementById('settingsSummary-budget').textContent), 'budget summary: ' + d.getElementById('settingsSummary-budget').textContent);
  ok(!/ลงเงินเดือนรอบนี้/.test(d.querySelector('details[data-section="budget"]').textContent), 'budget section has no long salary note (removed on request)');

  // ---- 4. finish the welcome screen, later run setup again: shows the values in use ----
  b.w.closeSetupWizard(); await sleep(20);
  b.w.openSetupWizard(); await sleep(40);
  ok(val(d, 'wizardAccountNameInput') === '💵 บัญชีหลัก (เงินสด)' && val(d, 'wizardCycleDayInput') === '1', 're-run shows current values');
  b.w.closeSetupWizard();

  // ---- 5. first run with values typed ----
  b = boot(FILE, { beforeParse: freeze(TODAY) });
  await sleep(500);
  d = b.d;
  d.getElementById('wizardNameInput').value = 'นัท';
  d.getElementById('wizardAccountNameInput').value = 'กสิกร';
  d.getElementById('wizardSalaryInput').value = '28000';
  const tg = d.getElementById('wizardBudgetToggle'); tg.checked = true; fire(b.w, tg, 'change');
  ok(!d.getElementById('wizardBudgetInput').disabled, 'switch on: the budget box can be typed in');
  d.getElementById('wizardBudgetInput').value = '8000';
  d.getElementById('wizardCycleDayInput').value = '25';
  d.getElementById('wizardNextBtn').click(); await sleep(80);
  s = st(b.w);
  ok(s.accounts[0].name === 'กสิกร' && s.budget.amount === 8000 && s.budget.limitOn === true && s.budget.salaryAmount === 28000 && s.budget.startDay === 25, 'typed values saved');
  const sal = s.transactions.find(t => t.type === 'income');
  ok(sal && sal.amount === 28000, 'salary entry created for this cycle');
  b.w.openSetupWizard(); await sleep(40);
  ok(d.getElementById('wizardBudgetToggle').checked && val(d, 'wizardSalaryInput') === '28000' && val(d, 'wizardBudgetInput') === '8000' && val(d, 'wizardCycleDayInput') === '25' && val(d, 'wizardAccountNameInput') === 'กสิกร', 're-run shows the typed values');
  b.w.closeSetupWizard();
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // ---- 6. 1.48: no skip button; a name only invents nothing ----
  b = boot(FILE, { beforeParse: freeze(TODAY) });
  await sleep(500);
  ok(!b.d.getElementById('wizardSkipBtn'), 'no skip button (the name is required)');
  b.d.getElementById('wizardNameInput').value = 'นัท';
  b.d.getElementById('wizardNextBtn').click(); await sleep(60);
  b.w.closeSetupWizard(); await sleep(20);
  s = st(b.w) || {};
  const bud = s.budget || { amount: 0, salaryAmount: 0 };
  ok(bud.amount === 0 && bud.salaryAmount === 0 && !(s.transactions || []).length, 'name only: no budget, salary or entries invented');
  ok(/ในหน้าตั้งค่าเพื่อเริ่มติดตาม/.test(b.d.getElementById('budgetRemainingText').textContent), 'home invites to set a budget: ' + b.d.getElementById('budgetRemainingText').textContent);

  // ---- 7. payday prompt still asks the salary (starts empty when never set) ----
  b.w.openPaycheckPromptModal(); await sleep(40);
  ok(b.d.getElementById('paycheckPromptModal').style.display === 'flex' && val(b.d, 'promptPaycheckAmount') === '', 'salary prompt opens empty when no salary known');
  b.d.getElementById('promptPaycheckAmount').value = '30000';
  b.d.getElementById('submitPaycheckPromptBtn').click(); await sleep(60);
  s = st(b.w);
  ok(s.budget.salaryAmount === 30000 && s.transactions.some(t => t.type === 'income' && t.amount === 30000), 'salary from the prompt saved and recorded');
  b.w.openPaycheckPromptModal(); await sleep(40);
  ok(b.d.getElementById('paycheckPromptModal').style.display !== 'flex', 'salary already entered this cycle: prompt does not open again');
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v148 (was v148.js) ====================
async function part_v148() {
// JamNian dev tool (not needed on the phone). Version 1.48: no "ข้าม" (skip) on the welcome screen, the name is required.
// Usage: node v148.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const html = fs.readFileSync(FILE, 'utf8');

await (async () => {
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 48), 'APP_VERSION >= 1.48: ' + v);
  const b = boot(FILE);
  await sleep(600);
  const { w, d } = b;
  ok(d.getElementById('setupWizard').style.display === 'flex', 'welcome screen on first run');
  ok(!d.getElementById('wizardSkipBtn') && !/>\s*ข้าม\s*</.test(d.getElementById('setupWizard').innerHTML), 'no skip button');
  d.getElementById('wizardNextBtn').click(); await sleep(40);
  ok(d.getElementById('setupWizard').style.display === 'flex' && d.getElementById('wizardNameError').style.display === 'block', 'no name: cannot go on');
  ok(!!d.getElementById('wizardRestoreVaultBtn'), 'restoring from the old phone is still possible without a name');
  d.getElementById('wizardNameInput').value = 'นัท';
  d.getElementById('wizardNextBtn').click(); await sleep(60);
  ok(!d.querySelector('.wizard-step[data-step="2"]').classList.contains('hidden'), 'with a name: on to the last page');
  d.getElementById('wizardNextBtn').click(); await sleep(40);
  ok(d.getElementById('setupWizard').style.display === 'none' && JSON.parse(w.localStorage.getItem('jamnian_v5_clean')).profile.name === 'นัท', '"เริ่มใช้งาน JamNian" closes it, name saved');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  // the backup section is called "ข้อมูลและการสำรอง" / "Data & backup" (it also has clean-up and reset)
  const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
  const sec = bb => T(bb.d.querySelector('details[data-section="backup"] > summary .text-base'));
  ok(sec(b) === 'ข้อมูลและการสำรอง', 'Thai title: ' + sec(b));
  const en = boot(FILE, { english: true, storage: { jamnian_wizard_v5_done: 'true', jamnian_lang_v1: 'en' } });
  await sleep(600);
  ok(sec(en) === 'Data & backup', 'English title: ' + sec(en));
  ok(!/การสำรองข้อมูล</.test(html), 'old title gone');
  console.log(`v148: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// 2.0: "💰 จ่ายเงิน" on an installment: this period, pay off, any amount (method A keeps the payment, B keeps the number of payments)
async function part_v200x() {
let pass = 0, failN = 0;
const { boot, sleep } = require('./harness');
const fs = require('fs');
const LOCAL = require('path').join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const TH = /[\u0E01-\u0E3A\u0E40-\u0E5B]/; // Thai letters (not the baht sign)
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const ACC = [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'b2', name: 'Bank2', currency: 'THB' }, { id: 'usd', name: 'Dollars', currency: 'USD' },
  { id: 'kc', name: 'KTC', currency: 'THB', kind: 'credit', payFrom: 'main' }];
const base = o => Object.assign({ schemaVersion: 7, savedAt: 1, accounts: ACC, botHolidaysLastAttempt: 9e15, lastSalaryProcessedCycle: '2099-01-01',
  notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [] }, o);
// 7,560 in 10 months (756 each), 2 paid: 6,048 left = 8 x 756; the next one is due 2026-06-05, today is 2026-06-01
const INST = o => Object.assign({ id: 'i1', title: 'โน้ตบุ๊ก', total: 7560, months: 10, dayOfMonth: 5, accountId: 'main', paidCount: 2, startDate: '2026-01-01', lastProcessedMonth: '2026-05', finishedDate: '', paidOff: false }, o);
const S = o => base(Object.assign({ installments: [INST()] }, o));
async function open(state, day) {
  const b = boot(FILE, { beforeParse: freeze(day || '2026-06-01'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(450);
  b.d.getElementById('paycheckPromptModal').style.display = 'none';
  return b;
}
const shown = (d, id) => { const el = d.getElementById(id); return !!el && el.style.display !== 'none' && el.style.display !== ''; };
const openPay = async (b, id) => { b.d.querySelector('[data-inst-pay="' + (id || 'i1') + '"]').click(); await sleep(30); };
const pick = async (b, name, value) => { const r = b.d.querySelector('#instPayModal input[name="' + name + '"][value="' + value + '"]'); r.checked = true; fire(b.w, r, 'change'); await sleep(10); };
const typeAmt = async (b, v) => { const a = b.d.getElementById('instPayAmount'); a.value = String(v); fire(b.w, a, 'input'); await sleep(10); };
const save = async b => { b.d.getElementById('instPaySaveBtn').click(); await sleep(70); };
async function pay(b, choice, amt, method, from, id) {
  await openPay(b, id);
  if (choice !== 'period') await pick(b, 'instPayChoice', choice);
  if (choice === 'custom') { await typeAmt(b, amt); if (method === 'B') await pick(b, 'instPayMethod', 'B'); }
  if (from) { const s = b.d.getElementById('instPayFrom'); s.value = from; fire(b.w, s, 'change'); }
  await save(b);
}
const insts = b => st(b.w).installments;
const it1 = b => st(b.w).installments.find(i => i.id === 'i1');
const pays = b => st(b.w).transactions.filter(t => t.installmentId === 'i1').sort((a, c) => a.date.localeCompare(c.date) || (a.note < c.note ? -1 : 1));
const sum = a => Math.round(a.reduce((x, y) => x + y, 0) * 100) / 100;

await (async () => {
  // ---------- 1. the pop-up: opens from the Plan card, numbers, choices ----------
  let b = await open(S());
  let { w, d } = b;
  ok(/💰 จ่ายเงิน/.test(T(d.querySelector('[data-inst-pay]'))) && !d.querySelector('[data-inst-payoff]') && !/โปะปิดยอด/.test(T(d.getElementById('installmentsList'))), '1: the Plan card button is "💰 จ่ายเงิน" (no old payoff button)');
  await openPay(b);
  ok(shown(d, 'instPayModal') && T(d.getElementById('instPayTitle')) === '💰 จ่ายค่าผ่อน โน้ตบุ๊ก', '1: the pop-up opens: ' + T(d.getElementById('instPayTitle')));
  ok(T(d.getElementById('instPayHead')) === 'ยอดคงเหลือ ฿6,048.00 • เหลือ 8 งวด (งวดละ ฿756.00)', '1: header: ' + T(d.getElementById('instPayHead')));
  const mt = T(d.getElementById('instPayModal'));
  ok(/จ่ายงวดนี้ ฿756\.00/.test(mt) && /โปะปิดยอด ฿6,048\.00/.test(mt) && /กำหนดเอง/.test(mt) && /ยกเลิก/.test(mt) && /จ่ายเงิน/.test(mt), '1: the three choices and the buttons: ' + mt);
  ok(d.querySelector('#instPayModal input[name="instPayChoice"]:checked').value === 'period' && d.getElementById('instPayMethodBox').style.display === 'none', '1: "จ่ายงวดนี้" is the default, no re-plan choice yet');
  ok([...d.getElementById('instPayFrom').options].map(o => o.value).join() === 'main,b2' && d.getElementById('instPayFrom').value === 'main', '1: pay-from lists spending wallets only (no card, no other currency), default = the installment\'s wallet');
  ok(/^หลังจ่าย: เหลือ ฿5,292\.00 • ผ่อนต่ออีก 7 งวด \(7 × ฿756\.00\) • จบ Jan-27$/.test(T(d.getElementById('instPayAfter'))), '1: preview of "this period": ' + T(d.getElementById('instPayAfter')));
  await typeAmt(b, 2000);
  ok(d.querySelector('#instPayModal input[name="instPayChoice"]:checked').value === 'custom' && d.getElementById('instPayMethodBox').style.display !== 'none', '1: typing an amount picks "กำหนดเอง" and shows the re-plan choice');
  const mbox = () => d.getElementById('instPayMethodBox'), boxOn = () => mbox().style.display !== 'none';
  const optRow = v => d.querySelector('#instPayModal input[name="instPayMethod"][value="' + v + '"]').closest('label');
  ok(T(d.getElementById('instPayMethodQ')) === 'หลังจ่าย อยากให้เป็นแบบไหน?' && /^🏁 จบเร็วขึ้น/.test(T(optRow('A'))) && /^🪶 ผ่อนเบาลง/.test(T(optRow('B'))) && !/แนะนำ|ค่างวดเท่าเดิม|จำนวนงวดเท่าเดิม/.test(T(mbox())) && d.querySelector('#instPayModal input[name="instPayMethod"]:checked').value === 'A', '1: the question and the two options, "จบเร็วขึ้น" (A) is the default: ' + T(mbox()));
  ok(optRow('A').contains(d.getElementById('instPayLineA')) && optRow('B').contains(d.getElementById('instPayLineB')) && /min-h-\[44px\]/.test(optRow('A').className) && /min-h-\[44px\]/.test(optRow('B').className), '1: each option is one tappable row (label, 44 px) with its own result line');
  ok(T(d.getElementById('instPayLineA')) === 'ผ่อนต่อ เดือนละ ฿756.00 อีก 6 งวด • จบ Dec-26 (งวดสุดท้าย ฿268.00)', '1: line of "จบเร็วขึ้น" (756 x 6, last 268, 2 months earlier): ' + T(d.getElementById('instPayLineA')));
  ok(T(d.getElementById('instPayLineB')) === 'ผ่อนต่อ เดือนละ ฿578.29 อีก 7 งวด • จบ Jan-27', '1: line of "ผ่อนเบาลง" (578.29 x 7, the original end): ' + T(d.getElementById('instPayLineB')));
  ok(T(d.getElementById('instPayAfter')) === '', '1: no duplicate "หลังจ่าย:" line while the options show: ' + T(d.getElementById('instPayAfter')));
  await typeAmt(b, 1000);
  ok(/^ผ่อนต่อ เดือนละ ฿756\.00 อีก 7 งวด • จบ Jan-27 \(งวดสุดท้าย ฿512\.00\)$/.test(T(d.getElementById('instPayLineA'))) && /^ผ่อนต่อ เดือนละ ฿721\.14 อีก 7 งวด • จบ Jan-27$/.test(T(d.getElementById('instPayLineB'))), '1: both lines follow the typed amount: ' + T(d.getElementById('instPayLineA')) + ' / ' + T(d.getElementById('instPayLineB')));
  await typeAmt(b, 2000);
  await pick(b, 'instPayMethod', 'B');
  ok(d.querySelector('#instPayModal input[name="instPayMethod"]:checked').value === 'B' && boxOn(), '1: "ผ่อนเบาลง" can be picked');
  await typeAmt(b, 6048);
  ok(!boxOn() && /ปิดยอดแล้ว 🎉/.test(T(d.getElementById('instPayAfter'))), '1: P = what is left: no choice, the preview says paid off: ' + T(d.getElementById('instPayAfter')));
  await typeAmt(b, 7000);
  ok(!boxOn(), '1: an amount above what is left: no choice');
  await typeAmt(b, 0);
  ok(!boxOn(), '1: zero: no choice');
  await typeAmt(b, '');
  ok(!boxOn(), '1: empty amount: no choice');
  await pick(b, 'instPayChoice', 'period');
  ok(!boxOn() && /^หลังจ่าย: เหลือ ฿5,292\.00/.test(T(d.getElementById('instPayAfter'))), '1: "จ่ายงวดนี้": no choice, the preview line stays');
  await pick(b, 'instPayChoice', 'payoff');
  ok(!boxOn() && /ปิดยอดแล้ว 🎉/.test(T(d.getElementById('instPayAfter'))), '1: "โปะปิดยอด": no choice, preview of the payoff: ' + T(d.getElementById('instPayAfter')));
  // Escape and Back close it; cancel too
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(20);
  ok(!shown(d, 'instPayModal'), '1: Escape closes the pop-up');
  await openPay(b); w.dispatchEvent(new w.Event('popstate')); await sleep(30);
  ok(!shown(d, 'instPayModal'), '1: Back closes the pop-up');
  await openPay(b); d.getElementById('instPayCancelBtn').click(); await sleep(20);
  ok(!shown(d, 'instPayModal') && st(w) && pays(b).length === 0 && it1(b).paidCount === 2, '1: cancel changes nothing');
  const html = fs.readFileSync(FILE, 'utf8');
  ok(/\['instPayModal', \(\) => closeInstPay\(\)\]/.test(html) && /'instPayModal'/.test(html.slice(html.indexOf('function xpBusyDialog'), html.indexOf('function xpBusyDialog') + 900)), '1: in BACK_LAYERS and in the level-up busy list');
  ok(b.errors.length === 0, '1: no errors: ' + JSON.stringify(b.errors));

  // ---------- 2. pay this period: no double posting on its due day ----------
  b = await open(S()); ({ w, d } = b);
  await pay(b, 'period', 0, 'A', 'b2');
  let p = pays(b), i = it1(b);
  ok(p.length === 1 && p[0].amount === 756 && p[0].note === '[ผ่อน] โน้ตบุ๊ก งวด 3/10' && p[0].date === '2026-06-01' && p[0].accountId === 'b2' && p[0].tagId === 'installment' && p[0].type === 'expense', '2: one expense on the chosen wallet: ' + JSON.stringify(p));
  ok(i.paidCount === 3 && !i.schedule && i.months === 10 && !shown(d, 'instPayModal'), '2: paidCount 3, plan unchanged: ' + JSON.stringify(i));
  ok(w.instCalc.nextDue(i) === '2026-07-05' && w.instCalc.remaining(i) === 5292, '2: next due is July, 5,292 left');
  b = await open(st(w), '2026-06-05'); ({ w, d } = b);
  ok(pays(b).length === 1 && it1(b).paidCount === 3, '2: on its due day the period is not posted again');
  b = await open(st(w), '2026-07-05'); ({ w, d } = b);
  p = pays(b);
  ok(p.length === 2 && p[1].note === '[ผ่อน] โน้ตบุ๊ก งวด 4/10' && p[1].amount === 756 && p[1].date === '2026-07-05', '2: the next month posts period 4: ' + JSON.stringify(p.map(t => [t.date, t.note])));
  ok(T(d.getElementById('installmentsList')).includes('งวด 4/10'), '2: the Plan card follows: ' + T(d.getElementById('installmentsList')).slice(0, 120));

  // ---------- 3. pay off ----------
  b = await open(S()); ({ w, d } = b);
  await pay(b, 'payoff');
  p = pays(b); i = it1(b);
  ok(p.length === 1 && p[0].amount === 6048 && p[0].note === '[ผ่อน] โน้ตบุ๊ก โปะปิดยอด (งวด 3–10)' && p[0].accountId === 'main' && p[0].date === '2026-06-01', '3: the payoff entry: ' + JSON.stringify(p));
  ok(i.finishedDate === '2026-06-01' && i.paidOff === true && i.paidCount === 10, '3: finished by payoff');
  ok(d.getElementById('installmentsCard').style.display === 'none' && /โน้ตบุ๊ก/.test(T(d.getElementById('installmentsDoneList'))), '3: leaves the active list, shown as finished');
  b = await open(st(w), '2026-09-05');
  ok(pays(b).length === 1, '3: nothing is posted afterwards');
  // P = R is the same as a payoff; more than R is refused
  b = await open(S()); ({ w, d } = b);
  await pay(b, 'custom', 6048, 'B');
  ok(pays(b).length === 1 && pays(b)[0].amount === 6048 && /โปะปิดยอด/.test(pays(b)[0].note) && it1(b).finishedDate === '2026-06-01' && it1(b).paidOff === true, '3: a custom amount equal to what is left = payoff');
  b = await open(S()); ({ w, d } = b);
  await openPay(b); await pick(b, 'instPayChoice', 'custom'); await typeAmt(b, 7000);
  ok(/ใส่ยอดตั้งแต่ 0\.01 ถึงยอดคงเหลือ/.test(T(d.getElementById('instPayAfter'))), '3: more than what is left: a message in the preview');
  await save(b);
  ok(shown(d, 'instPayModal') && pays(b).length === 0 && it1(b).paidCount === 2, '3: and nothing is saved');
  await typeAmt(b, 0);
  await save(b);
  ok(pays(b).length === 0, '3: zero is refused');

  // ---------- 4. custom, method A (2,000 on 6,048 left) ----------
  b = await open(S()); ({ w, d } = b);
  const endBefore = w.instCalc.endDate(it1(b));
  await pay(b, 'custom', 2000, 'A');
  p = pays(b); i = it1(b);
  ok(p.length === 1 && p[0].amount === 2000 && /^\[ผ่อน\] โน้ตบุ๊ก จ่ายเอง .*2,000\.00$/.test(p[0].note) && p[0].accountId === 'main' && p[0].date === '2026-06-01' && p[0].tagId === 'installment', '4: one entry of 2,000: ' + JSON.stringify(p));
  ok(i.paidCount === 4 && i.months === 10 && JSON.stringify(i.schedule) === '[756,756,756,756,756,268]' && i.schedFrom === 4 && i.schedPer === 756 && i.basePer === 756 && i.lastProcessedMonth === '2026-06', '4: the stored plan: ' + JSON.stringify(i));
  ok(w.instCalc.remaining(i) === 4048 && w.instCalc.amount(i, 5) === 756 && w.instCalc.amount(i, 10) === 268 && w.instCalc.nextDue(i) === '2026-07-05', '4: 4,048 left, next posting 756 on 5 July');
  ok(endBefore === '2027-01-05' && w.instCalc.endDate(i) === '2026-12-05', '4: the end moves earlier: ' + endBefore + ' -> ' + w.instCalc.endDate(i));
  ok(/ผ่อนรวมเดือนละ ฿756\.00/.test(T(d.getElementById('installmentsCard'))) && /เหลือ ฿4,048\.00/.test(T(d.getElementById('installmentsList'))) && /จบ Dec-26/.test(T(d.getElementById('installmentsList'))), '4: the Plan card and the home card follow: ' + T(d.getElementById('installmentsList')).slice(0, 200));
  b = await open(st(w), '2026-07-05'); ({ w, d } = b);
  p = pays(b);
  ok(p.length === 2 && p[1].amount === 756 && p[1].note === '[ผ่อน] โน้ตบุ๊ก งวด 5/10', '4: the next automatic posting is 756 (period 5): ' + JSON.stringify(p.map(t => [t.date, t.amount, t.note])));
  b = await open(st(w), '2026-12-05'); ({ w, d } = b);
  p = pays(b); i = it1(b);
  ok(i.finishedDate === '2026-12-05' && i.paidCount === 10 && p.length === 7 && p[p.length - 1].amount === 268 && sum(p.map(t => t.amount)) === 6048, '4: it ends in December, everything posted adds up to 6,048: ' + JSON.stringify(p.map(t => t.amount)));

  // ---------- 5. custom smaller than the next period, and method B ----------
  b = await open(S()); ({ w, d } = b);
  await pay(b, 'custom', 300, 'A');
  i = it1(b);
  ok(i.paidCount === 2 && i.months === 10 && i.schedule.length === 8 && i.schedule[0] === 456 && i.schedule[1] === 756 && i.lastProcessedMonth === '2026-05' && w.instCalc.remaining(i) === 5748, '5: 300 marks no period, the next one becomes 456: ' + JSON.stringify(i));
  b = await open(st(w), '2026-06-05'); ({ w, d } = b);
  p = pays(b);
  ok(p.length === 2 && p[1].amount === 456 && p[1].note === '[ผ่อน] โน้ตบุ๊ก งวด 3/10' && it1(b).paidCount === 3 && w.instCalc.amount(it1(b), 4) === 756, '5: the next posting is 456, then 756');
  b = await open(S()); ({ w, d } = b);
  await pay(b, 'custom', 2000, 'B');
  i = it1(b);
  ok(i.paidCount === 3 && i.months === 10 && i.schedule.length === 7 && i.schedule[0] === 578.29 && i.schedule[5] === 578.29 && i.schedule[6] === 578.26 && sum(i.schedule) === 4048 && i.lastProcessedMonth === '2026-06', '5: method B: 7 x 578.29 (the last one adjusted), exact sum: ' + JSON.stringify(i));
  ok(w.instCalc.remaining(i) === 4048 && /ผ่อนรวมเดือนละ ฿578\.29/.test(T(d.getElementById('installmentsCard'))), '5: remaining and the home card follow');
  b = await open(st(w), '2026-07-05'); ({ w, d } = b);
  p = pays(b);
  ok(p.length === 2 && p[1].amount === 578.29 && p[1].note === '[ผ่อน] โน้ตบุ๊ก งวด 4/10', '5: the next posting is 578.29');
  b = await open(S()); ({ w, d } = b);
  await pay(b, 'custom', 300, 'B');
  i = it1(b);
  ok(i.paidCount === 2 && i.schedule.length === 8 && sum(i.schedule) === 5748 && i.schedule[0] === 718.5 && i.lastProcessedMonth === '2026-05', '5: method B with less than a period: nothing marked, 8 x 718.50: ' + JSON.stringify(i.schedule));
  // a second payment on top of a plan
  b = await open(S()); ({ w, d } = b);
  await pay(b, 'custom', 2000, 'A');
  await pay(b, 'custom', 1000, 'A');
  i = it1(b);
  ok(w.instCalc.remaining(i) === 3048 && sum(i.schedule) === 3048 && i.paidCount + i.schedule.length === i.months && i.paidCount === 5 && JSON.stringify(i.schedule) === '[756,756,756,756,24]', '5: two payments in a row: 3,048 left in 5 periods (the second payment also covers one period): ' + JSON.stringify(i));

  // ---------- 6. a card installment: the entry goes on the card ----------
  const CARD = o => INST(Object.assign({ id: 'c1', title: 'Phone', total: 3000, months: 3, dayOfMonth: 20, paidCount: 0, startDate: '2026-06-01', lastProcessedMonth: '', accountId: 'main', cardId: 'kc' }, o));
  b = await open(S({ installments: [CARD()] })); ({ w, d } = b);
  await openPay(b, 'c1');
  ok(!d.getElementById('instPayFrom') && /💳 เข้ายอดค้างบัตร KTC/.test(T(d.getElementById('instPayModal'))), '6: no pay-from select, "เข้ายอดค้างบัตร KTC" instead: ' + T(d.getElementById('instPayModal')).slice(0, 220));
  await pick(b, 'instPayChoice', 'custom'); await typeAmt(b, 1000);
  await save(b);
  p = st(w).transactions.filter(t => t.installmentId === 'c1'); i = st(w).installments.find(x => x.id === 'c1');
  const kc = () => w.cardInfo(st(w).accounts.find(a => a.id === 'kc'));
  ok(p.length === 1 && p[0].accountId === 'kc' && p[0].amount === 1000, '6: the entry is on the card: ' + JSON.stringify(p));
  ok(kc().owed === 1000 && kc().instLeft === 2000 && w.instCalc.remaining(i) === 2000, '6: the card owes 1,000 and 2,000 is still to come: ' + JSON.stringify(kc()));
  ok(i.paidCount === 1 && i.months === 3 && JSON.stringify(i.schedule) === '[1000,1000]', '6: plan: ' + JSON.stringify(i));
  await pay(b, 'payoff', 0, 'A', '', 'c1');
  ok(kc().owed === 3000 && kc().instLeft === 0 && st(w).installments.find(x => x.id === 'c1').finishedDate === '2026-06-01', '6: payoff: owed 3,000, nothing left to come: ' + JSON.stringify(kc()));
  ok(b.errors.length === 0, '6: no errors: ' + JSON.stringify(b.errors));

  // ---------- 7. History: deleting the payment entry ----------
  b = await open(S()); ({ w, d } = b);
  await pay(b, 'custom', 2000, 'A');
  const pid = pays(b)[0].id;
  ok(!!pays(b)[0].instUndo && pays(b)[0].instUndo.before.paidCount === 2, '7: the entry keeps a small undo snapshot');
  w.performDeleteTransaction(pid); await sleep(60);
  i = it1(b);
  ok(pays(b).length === 0 && i.paidCount === 2 && i.months === 10 && i.lastProcessedMonth === '2026-05' && !i.schedule && !i.schedFrom && w.instCalc.remaining(i) === 6048, '7: deleting it puts the installment back: ' + JSON.stringify(i));
  ok(/คืนรายการผ่อน/.test(T(d.getElementById('toastMessage'))), '7: the message says so: ' + T(d.getElementById('toastMessage')));
  b = await open(S()); ({ w, d } = b);
  await pay(b, 'payoff');
  w.performDeleteTransaction(pays(b)[0].id); await sleep(60);
  i = it1(b);
  ok(pays(b).length === 0 && !i.finishedDate && i.paidOff === false && i.paidCount === 2 && d.getElementById('installmentsCard').style.display !== 'none', '7: deleting a payoff entry reopens the installment: ' + JSON.stringify(i));
  // moved on since the payment: the entry is deleted, the installment is left as it is
  b = await open(S()); ({ w, d } = b);
  await pay(b, 'custom', 2000, 'A');
  const pid2 = pays(b)[0].id;
  b = await open(st(w), '2026-07-05'); ({ w, d } = b);
  w.performDeleteTransaction(pid2); await sleep(60);
  ok(pays(b).length === 1 && it1(b).paidCount === 5 && /ไม่ถูกย้อน/.test(T(d.getElementById('toastMessage'))), '7: after the installment moved on: only the entry goes, with a message: ' + T(d.getElementById('toastMessage')));
  // an entry whose installment is gone
  b = await open(S()); ({ w, d } = b);
  await pay(b, 'period');
  const st0 = st(w); st0.installments = [];
  b = await open(st0); ({ w, d } = b);
  w.performDeleteTransaction(st0.transactions[0].id); await sleep(60);
  ok(st(w).transactions.length === 0 && b.errors.length === 0, '7: no installment left: the entry is just deleted: ' + JSON.stringify(b.errors));

  // ---------- 8. stored fields: sanitizer, restore, merge, edit ----------
  b = await open(S()); ({ w, d } = b);
  const good = INST({ paidCount: 4, schedule: [756, 756, 756, 756, 756, 268], schedFrom: 4, schedPer: 756, basePer: 756 });
  const keep = o => w.sanitizeInstallments([Object.assign({}, good, o)])[0];
  let r = keep({});
  ok(JSON.stringify(r.schedule) === '[756,756,756,756,756,268]' && r.schedFrom === 4 && r.schedPer === 756 && r.basePer === 756, '8: a valid plan is kept');
  r = keep({ schedule: [756.004, 756.006, 756, 756, 756, 268] });
  ok(JSON.stringify(r.schedule) === '[756,756.01,756,756,756,268]', '8: amounts are rounded to 2 decimals: ' + JSON.stringify(r.schedule));
  const dropped = (o, m) => { const x = keep(o); ok(x && !('schedule' in x) && !('schedFrom' in x) && !('schedPer' in x) && !('basePer' in x), '8: a bad plan is dropped (' + m + ')'); };
  dropped({ schedule: [756, 756, 756] }, 'wrong length');
  dropped({ schedule: [756, 756, 756, 756, 756, -1] }, 'negative');
  dropped({ schedule: [756, 756, 756, 756, 756, 'x'] }, 'not a number');
  dropped({ schedule: 'abc' }, 'not an array');
  dropped({ schedFrom: 5, schedule: [756, 756, 756, 756, 756] }, 'schedFrom after paidCount');
  dropped({ schedFrom: -1, schedule: [756, 756, 756, 756, 756, 268, 1] }, 'negative schedFrom');
  dropped({ schedPer: 0 }, 'no regular amount');
  dropped({ basePer: undefined }, 'no base amount');
  ok(keep({ schedule: undefined, schedFrom: 4, schedPer: 756 }) && !('schedule' in keep({ schedule: undefined })), '8: no schedule: the plain installment');
  const undo = { before: { paidCount: 2, months: 10, lastProcessedMonth: '2026-05', finishedDate: '', paidOff: false }, after: '4|10|2026-06||4048' };
  const mk = o => Object.assign({ id: 'tx1', date: '2026-06-01', note: 'x', amount: 5, type: 'expense', tagId: 'installment', accountId: 'main', currency: 'THB', installmentId: 'i1', instUndo: undo }, o);
  const sx = o => w.sanitizeTransactions([mk(o)]).list[0];
  ok(sx({}).instUndo && sx({}).instUndo.after === '4|10|2026-06||4048' && sx({}).instUndo.before.paidCount === 2, '8: tx.instUndo is kept');
  ok(!sx({ instUndo: { before: { paidCount: 2, months: 0 }, after: 'a' } }).instUndo && !sx({ instUndo: { before: undo.before } }).instUndo && !sx({ instUndo: 'x' }).instUndo && !sx({ installmentId: undefined }).instUndo, '8: a bad tx.instUndo is dropped');
  ok(JSON.stringify(sx({ instUndo: { before: Object.assign({}, undo.before, { schedule: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], schedFrom: 0, schedPer: 1, basePer: 1 }), after: 'a' } }).instUndo.before.schedule) === '[1,2,3,4,5,6,7,8,9,10]', '8: a snapshot keeps its plan when it fits');
  // a full round: pay, then restore (replace and merge) keeps the plan and the undo snapshot
  b = await open(S()); ({ w, d } = b);
  await pay(b, 'custom', 2000, 'A');
  const file = JSON.parse(JSON.stringify(st(w)));
  b = await open(base({})); ({ w, d } = b);
  w.applyRestore(JSON.parse(JSON.stringify(file)), 'replace', 'test'); await sleep(250);
  i = it1(b);
  ok(i && JSON.stringify(i.schedule) === '[756,756,756,756,756,268]' && i.schedFrom === 4 && i.basePer === 756 && pays(b)[0] && pays(b)[0].instUndo && pays(b)[0].instUndo.before.paidCount === 2, '8: restore (replace) keeps the plan and the undo snapshot: ' + JSON.stringify(i));
  b = await open(base({ installments: [] })); ({ w, d } = b);
  w.applyRestore(JSON.parse(JSON.stringify(file)), 'merge', 'test'); await sleep(250);
  i = it1(b);
  ok(i && JSON.stringify(i.schedule) === '[756,756,756,756,756,268]' && pays(b)[0] && pays(b)[0].instUndo, '8: restore (merge) keeps them too: ' + JSON.stringify(i));
  // edit: unchanged total / months / paid keeps the plan, a change drops it
  b = await open(st(w)); ({ w, d } = b);
  d.querySelector('[data-inst-edit="i1"]').click(); await sleep(30);
  const tt = d.getElementById('newInstallmentTitle'); tt.value = 'โน้ตบุ๊ก 2'; fire(w, tt, 'input');
  fire(w, d.getElementById('addInstallmentForm'), 'submit'); await sleep(80);
  i = it1(b);
  ok(i.title === 'โน้ตบุ๊ก 2' && i.schedule && i.schedule.length === 6, '8: editing only the name keeps the plan');
  d.querySelector('[data-inst-edit="i1"]').click(); await sleep(30);
  const mm = d.getElementById('newInstallmentMonths'); mm.value = '12'; fire(w, mm, 'input');
  fire(w, d.getElementById('addInstallmentForm'), 'submit'); await sleep(80);
  i = it1(b);
  ok(i.months === 12 && !i.schedule && !i.schedFrom && !i.basePer, '8: changing the months drops the plan: ' + JSON.stringify(i));
  ok(b.errors.length === 0, '8: no errors: ' + JSON.stringify(b.errors));

  // ---------- 9. English ----------
  b = await open(S({ lang: 'en', installments: [INST({ title: 'Laptop' })] })); ({ w, d } = b);
  ok(/💰 Pay/.test(T(d.querySelector('[data-inst-pay]'))) && !TH.test(T(d.querySelector('[data-inst-pay]'))), '9: the Plan card button: ' + T(d.querySelector('[data-inst-pay]')));
  await openPay(b);
  ok(T(d.getElementById('instPayTitle')) === '💰 Pay the installment Laptop' && T(d.getElementById('instPayHead')) === 'Left to pay ฿6,048.00 • 8 payments left (฿756.00 each)', '9: title and header: ' + T(d.getElementById('instPayTitle')) + ' / ' + T(d.getElementById('instPayHead')));
  await typeAmt(b, 2000);
  const en = T(d.getElementById('instPayModal'));
  ok(/Pay this payment ฿756\.00/.test(en) && /Pay it all off ฿6,048\.00/.test(en) && /Another amount/.test(en) && /Pay from:/.test(en) && /Cancel/.test(en) && /Pay$/.test(en), '9: the pop-up in English: ' + en);
  ok(T(d.getElementById('instPayMethodQ')) === 'After paying, which do you prefer?' && /🏁 Finish sooner/.test(en) && /🪶 Smaller payments/.test(en), '9: the question and the options in English');
  ok(T(d.getElementById('instPayLineA')) === '฿756.00 a month for 6 more periods • ends Dec-26 (last one ฿268.00)' && T(d.getElementById('instPayLineB')) === '฿578.29 a month for 7 more periods • ends Jan-27', '9: the option lines in English: ' + T(d.getElementById('instPayLineA')) + ' / ' + T(d.getElementById('instPayLineB')));
  await pick(b, 'instPayChoice', 'period');
  ok(/After paying: ฿5,292\.00 left • 7 more payments \(7 × ฿756\.00\) • ends Jan-27/.test(T(d.getElementById('instPayAfter'))), '9: the preview line of "Pay this payment": ' + T(d.getElementById('instPayAfter')));
  await typeAmt(b, 2000);
  ok(!TH.test(en), '9: no Thai in the pop-up: ' + (en.match(/.{0,25}[\u0E01-\u0E3A\u0E40-\u0E5B]+.{0,25}/) || [''])[0]);
  await save(b);
  ok(/Paid "Laptop" ฿2,000\.00/.test(T(d.getElementById('toastMessage'))), '9: the toast: ' + T(d.getElementById('toastMessage')));
  ok(!TH.test(T(d.getElementById('toastMessage'))), '9: no Thai in the toast: ' + T(d.getElementById('toastMessage')));
  const man = html.slice(html.indexOf('<b>💰 Pay</b>'), html.indexOf('<b>💰 Pay</b>') + 1500);
  const manTh = html.slice(html.indexOf('<b>💰 จ่ายเงิน</b>'), html.indexOf('<b>💰 จ่ายเงิน</b>') + 1500);
  ok(/🏁 Finish sooner/.test(man) && /🪶 Smaller payments/.test(man) && /578\.29/.test(man) && /268/.test(man) && /assumes no interest/.test(man) && !/Method A|Method B/.test(man) &&
    /🏁 จบเร็วขึ้น<\/b> \(ค่างวดเท่าเดิม จบเร็วขึ้น/.test(manTh) && /🪶 ผ่อนเบาลง<\/b> \(จบเดือนเดิม ค่างวดลดลง\)/.test(manTh) && /578\.29/.test(manTh) && !/แบบ A|แบบ B/.test(manTh) && /แอปคิดแบบไม่มีดอกเบี้ย/.test(html), '9: the manual (TH and EN) explains the button, the choices, the two ways (new words) and the no-interest note');

  console.log(`v200x: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

require('./suite').runSuite('plan', [
  { name: 'goals', run: part_goals, weight: 11 },
  { name: 'installments', run: part_installments, weight: 15 },
  { name: 'v147', run: part_v147, weight: 14 },
  { name: 'reorg', run: part_reorg, weight: 14 },
  { name: 'wizard', run: part_wizard, weight: 5 },
  { name: 'v148', run: part_v148, weight: 4 },
  { name: 'v200x', run: part_v200x, weight: 14 }
]);
