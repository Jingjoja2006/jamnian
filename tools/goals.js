// JamNian dev tool: multi-goal savings tests (needs `npm i jsdom`). Run: node tools/goals.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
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

(async () => {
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
