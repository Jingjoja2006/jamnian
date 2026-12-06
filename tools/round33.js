// JamNian dev tool (not needed on the phone). The "Salary & monthly bills" card on home folds like "More options". Usage: node round33.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [{ id: 's1', date: '2026-12-01', note: 'เงินเดือน', amount: 45000, type: 'income', tagId: 'salary', tagName: 'เงินเดือน', tagColor: '#10B981', accountId: 'main', accountName: 'Cash', currency: 'THB' }], favorites: [] }, o);
async function open(state) {
  const b = boot(FILE, { thaiDates: true, beforeParse: freeze('2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(500);
  return b;
}

(async () => {
  let b = await open(base({}));
  let { w, d } = b;
  const card = d.getElementById('monthlyCashflowCard'), body = d.getElementById('cashflowCardBody'), btn = d.getElementById('cashflowCollapseBtn');
  ok(btn && card.contains(btn) && /เงินเดือนรอบนี้/.test(btn.textContent), 'the card title is a fold button (renamed "เงินเดือนรอบนี้" in 1.45)');
  ok(body.style.display !== 'none' && btn.getAttribute('aria-expanded') === 'true' && /45,000/.test(body.textContent), 'open by default, numbers shown');
  btn.click(); await sleep(40);
  ok(body.style.display === 'none' && btn.getAttribute('aria-expanded') === 'false' && card.classList.contains('is-collapsed'), 'tap: folded');
  ok(st(w).cashflowCollapsed === true, 'folded state saved');
  ok(d.getElementById('cashflowPaycheckBtn') && card.contains(d.getElementById('cashflowPaycheckBtn')), 'salary button still on the folded card');
  d.getElementById('cashflowPaycheckBtn').click(); await sleep(40);
  ok(card.classList.contains('is-collapsed'), 'salary button does not unfold the card');
  w.closePaycheckPromptModal && w.closePaycheckPromptModal();
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  b = await open(st(w));
  ({ w, d } = b);
  ok(d.getElementById('cashflowCardBody').style.display === 'none', 'still folded after reopening');
  d.getElementById('cashflowCollapseBtn').click(); await sleep(40);
  ok(d.getElementById('cashflowCardBody').style.display !== 'none' && st(w).cashflowCollapsed === false, 'tap again: open, saved');

  b = await open(base({ cashflowHidden: true }));
  ok(b.d.getElementById('cashflowCardBody').style.display !== 'none', 'old "card hidden" setting does not fold it');

  b = await open(base({ lang: 'en' }));
  ok(/This pay cycle/.test(b.d.getElementById('cashflowCollapseBtn').textContent), 'English title on the button');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log(`round33: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
