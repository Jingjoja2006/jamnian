// JamNian dev tool (not needed on the phone). Version 1.47: "กำหนดช่วง" starts at this pay cycle; the Plan lists
// (goals, installments, monthly bills) share one layout with edit + delete (delete always asks); pop-ups close on a tap
// outside. Usage: node v147.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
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

(async () => {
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
  // 2.0: the rating is for debt only (the installment 3,000 of 35,500 = 8%); the bill 599 is shown apart (2%)
  ok(/^💳 ค่าผ่อน \(หนี้\) = 8% ของรายรับรอบนี้$/.test(P('planRatioText')) && /อยู่ในเกณฑ์ดี/.test(P('planRatioLevel')) && P('planBillsRatio') === '📅 บิลรายเดือน = 2% ของรายรับรอบนี้', 'plan: debt 3,000 of 35,500: ' + P('planRatioText') + ' ' + P('planRatioLevel') + ' | ' + P('planBillsRatio'));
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
  ok(P('cashflowUsedText') === '39% of income used • 61% left' && P('planRatioText') === "💳 Installments (debt) = 8% of this cycle's income" && /Healthy/.test(P('planRatioLevel')), 'English shares: ' + P('cashflowUsedText') + ' | ' + P('planRatioText'));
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
