// JamNian dev tool (not needed on the phone). Installments, home card order, today/budget wording. Usage: node installments.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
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

(async () => {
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
  d.querySelector('[data-inst-payoff]').click(); await sleep(30);
  ok(/12,000\.00/.test(d.getElementById('actionConfirmModal').textContent), 'confirm shows what is left (5 x 2,400)');
  d.getElementById('actionConfirmOkBtn').click(); await sleep(80);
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
