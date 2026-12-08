// JamNian dev tool (not needed on the phone). Welcome screen with empty optional fields; no salary field in Settings. Usage: node wizard.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const TODAY = '2026-06-12';
const val = (d, id) => d.getElementById(id).value;
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));

(async () => {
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
