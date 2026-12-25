const { boot, sleep } = require('./harness');
const FILE = 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const pad = n => String(n).padStart(2, '0');
function freeze(iso) {
  return w => {
    const Real = w.Date; const FIXED = new Real(iso + 'T10:00:00').getTime();
    w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(FIXED); else super(...a); } static now() { return FIXED; } };
  };
}
const tx = (date, amount, o = {}) => Object.assign({ id: 'x' + Math.random().toString(36).slice(2, 8), date, note: 'ข้าว', amount, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const base = o => Object.assign({ schemaVersion: 6, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  // 1.76: backed up with nothing new, so the daily backup reminder stays out of the other checks
  everExported: true, unsavedChangesCount: 0, budget: { amount: 1000, salaryAmount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: true } }, o);
async function open(today, state, extra) {
  const b = boot(FILE, Object.assign({ beforeParse: freeze(today), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } }, extra || {}));
  await sleep(450);
  return b;
}
const titles = b => [...b.d.querySelectorAll('#notificationListContainer strong')].map(e => e.textContent);
const openModal = async b => { b.w.openNotificationCenterModal(); await sleep(30); };
const salary = date => tx(date, 30000, { type: 'income', note: '💰 เงินเดือน', tagId: 'salary', tagName: 'เงินเดือน' });

(async () => {
  // 1. quiet by default
  let b = await open('2026-06-10', base({ transactions: [salary('2026-06-01')] }));
  ok(b.errors.length === 0, 'boot clean ' + JSON.stringify(b.errors));
  ok(b.d.getElementById('notificationBadgeCount').style.display === 'none', 'no badge when nothing to say');

  // 2. budget thresholds + order + cap
  b = await open('2026-06-10', base({ transactions: [salary('2026-06-01'), tx('2026-06-09', 850)] }));
  await openModal(b);
  ok(titles(b).some(t => /ใกล้แตะวงเงิน/.test(t)), 'warning at 85%: ' + titles(b));
  b = await open('2026-06-10', base({ transactions: [salary('2026-06-01'), tx('2026-06-09', 1100)] }));
  await openModal(b);
  ok(titles(b)[0] && /เกินวงเงิน/.test(titles(b)[0]), 'urgent first at 110%: ' + titles(b));
  ok(b.d.getElementById('notificationBadgeCount').classList.contains('bg-rose-600'), 'red badge for urgent');

  // 3. pace
  b = await open('2026-06-12', base({ transactions: [salary('2026-06-01'), tx('2026-06-11', 740)] }));
  await openModal(b);
  ok(titles(b).some(t => /เร็วกว่าเวลา/.test(t)), 'pace warning (74% used, ~45% of time): ' + titles(b));
  b = await open('2026-06-12', base({ transactions: [salary('2026-06-01'), tx('2026-06-11', 450)] }));
  await openModal(b);
  ok(!titles(b).some(t => /เร็วกว่าเวลา/.test(t)), 'no pace warning when spending matches time');

  // 4. bills due soon
  b = await open('2026-06-10', base({ transactions: [salary('2026-06-01')], recurring: [{ id: 'r1', title: 'ค่าเน็ต', amount: 599, accountId: 'main', dayOfMonth: 12, lastProcessedMonth: '' }, { id: 'r2', title: 'ค่าไฟ', amount: 800, accountId: 'main', dayOfMonth: 28, lastProcessedMonth: '' }] }));
  await openModal(b);
  ok(titles(b).some(t => /ค่าเน็ต.*อีก 2 วัน/.test(t)), 'bill in 2 days: ' + titles(b));
  ok(!titles(b).some(t => /ค่าไฟ/.test(t)), 'bill in 18 days not shown');
  b = await open('2026-06-29', base({ transactions: [salary('2026-06-01')], recurring: [{ id: 'r3', title: 'ค่าเช่า', amount: 5000, accountId: 'main', dayOfMonth: 1, lastProcessedMonth: '2026-06' }] }));
  await openModal(b);
  ok(titles(b).some(t => /ค่าเช่า/.test(t)), 'bill due next month (1st) seen on the 29th: ' + titles(b));

  // 5. cycle summary
  b = await open('2026-07-03', base({ transactions: [salary('2026-07-01'), tx('2026-06-10', 600), tx('2026-06-20', 100, { tagId: 'savings', tagName: 'ออม' })] }));
  await openModal(b);
  ok(titles(b).some(t => /รอบที่แล้ว ใช้ไม่เกินงบ/.test(t)), 'cycle summary shown: ' + titles(b));
  const desc = b.d.querySelector('#notificationListContainer p').textContent;
  ok(/฿600\.00/.test(desc) && /70%|60%/.test(desc), 'summary numbers: ' + desc);
  b.d.querySelector('[data-n-act]').click(); await sleep(60);
  ok(b.d.getElementById('statsStartDate').value === '2026-05-29' && b.d.getElementById('statsEndDate').value === '2026-06-30', 'summary action opens reports for that cycle: ' + b.d.getElementById('statsStartDate').value + '..' + b.d.getElementById('statsEndDate').value);
  b = await open('2026-07-20', base({ transactions: [salary('2026-07-01'), tx('2026-06-10', 600)] }));
  await openModal(b);
  ok(!titles(b).some(t => /รอบที่แล้ว/.test(t)), 'summary only in the first 7 days of the cycle');

  // 6. goal milestones
  const goalState = (saved, extra) => base(Object.assign({ goalName: 'โทรศัพท์', goalTarget: 1000, goalStart: '2026-06-01', transactions: [salary('2026-06-01'), tx('2026-06-05', saved, { tagId: 'savings', tagName: 'ออม' })] }, extra));
  b = await open('2026-06-10', goalState(300));
  await openModal(b);
  ok(titles(b).some(t => /25%/.test(t)), 'goal 25%: ' + titles(b));
  b = await open('2026-06-10', goalState(800));
  await openModal(b);
  ok(titles(b).some(t => /75%/.test(t)) && !titles(b).some(t => /25%/.test(t)), 'goal shows highest milestone only: ' + titles(b));
  b = await open('2026-06-10', goalState(1000));
  await openModal(b);
  ok(titles(b).some(t => /ถึงเป้าหมาย/.test(t)), 'goal reached');
  b = await open('2026-06-20', base({ goalName: 'โทรศัพท์', goalTarget: 1000, goalStart: '2026-06-01', transactions: [salary('2026-06-01')] }));
  await openModal(b);
  ok(titles(b).some(t => /ยังไม่ได้ออมเลย/.test(t)), 'no savings this cycle after half-way: ' + titles(b));

  // 7. uncategorised
  const others = [1, 2, 3, 4, 5].map(i => tx('2026-05-0' + i, 10 * i, { tagId: 'other', tagName: 'อื่นๆ' }));
  b = await open('2026-06-10', base({ transactions: [salary('2026-06-01'), ...others] }));
  await openModal(b);
  ok(titles(b).some(t => /5 รายการที่ยังไม่มีหมวดหมู่/.test(t)), 'uncategorised notice: ' + titles(b));
  b.d.querySelector('[data-n-act]').click(); await sleep(80);
  ok(b.d.getElementById('filterTagSelect').value === 'other' && b.d.querySelector('.period-segment-btn.active').getAttribute('data-period') === 'custom' && b.d.getElementById('screen-list').classList.contains('active'), 'action filters history to uncategorised');

  // 8. mute + settings switch
  b = await open('2026-06-10', base({ transactions: [salary('2026-06-01'), tx('2026-06-09', 850)] }));
  await openModal(b);
  b.d.querySelector('[data-n-mute]').click(); await sleep(60);
  ok(st(b.w).notifyPrefs.budget === false, 'mute saved');
  ok(!titles(b).some(t => /ใกล้แตะวงเงิน/.test(t)), 'muted type disappears');
  const cb = b.d.querySelector('[data-notify-type="budget"]');
  ok(cb && cb.checked === false, 'settings switch reflects mute');
  cb.checked = true; cb.dispatchEvent(new b.w.Event('change', { bubbles: true })); await sleep(60);
  await openModal(b);
  ok(titles(b).some(t => /ใกล้แตะวงเงิน/.test(t)), 'switching back on restores it');
  ok(/เปิด 11 จาก 11/.test(b.d.getElementById('settingsSummary-notify').textContent), 'settings summary: ' + b.d.getElementById('settingsSummary-notify').textContent);

  // 9. cap of 3 + acknowledge flow
  b = await open('2026-06-29', base({
    goalName: 'โทรศัพท์', goalTarget: 1000, goalStart: '2026-06-01',
    transactions: [tx('2026-06-20', 1200), tx('2026-06-05', 300, { tagId: 'savings', tagName: 'ออม' }), ...others],
    recurring: [{ id: 'r9', title: 'ค่าเช่า', amount: 5000, accountId: 'main', dayOfMonth: 1, lastProcessedMonth: '2026-06' }],
    unsavedChangesCount: 60
  }));
  await openModal(b);
  const shown = titles(b);
  ok(shown.length === 3, 'only 3 shown at once: ' + shown.length);
  ok(/เกินวงเงิน/.test(shown[0]), 'most urgent first: ' + shown[0]);
  ok(/และอีก \d+ ข้อความ/.test(b.d.getElementById('notificationListContainer').textContent), 'shows how many more');
  const totalBadge = b.d.getElementById('notificationBadgeCount').textContent;
  ok(parseInt(totalBadge, 10) > 3 || totalBadge === '9+', 'badge counts all unread: ' + totalBadge);
  b.w.acknowledgeAllNotifications(); await sleep(60);
  ok(b.d.getElementById('notificationCenterModal').style.display !== 'none', 'modal stays open while more messages wait');
  ok(!titles(b).some(t => /เกินวงเงิน/.test(t)), 'read ones are gone');
  for (let i = 0; i < 6; i++) { b.w.acknowledgeAllNotifications(); await sleep(30); }
  ok(b.d.getElementById('notificationBadgeCount').style.display === 'none' && b.d.getElementById('notificationCenterModal').style.display === 'none', 'everything read: badge hidden, modal closed');
  ok(st(b.w).readNotificationKeys.length >= 4, 'read keys saved');

  // 10. holidays
  const nowMs = new Date('2026-11-20T10:00:00').getTime();
  b = await open('2026-11-20', base({ transactions: [salary('2026-11-01')], botHolidays: { '2027-01-01': 'วันขึ้นปีใหม่', '2027-02-22': 'ชดเชยมาฆบูชา' }, botHolidaysFailSince: nowMs - 9 * 86400000 }));
  await openModal(b);
  ok(titles(b).some(t => /ปฏิทินวันหยุดธนาคารปี พ.ศ. 2570/.test(t)), 'next-year calendar notice: ' + titles(b));
  ok(titles(b).some(t => /ซิงก์วันหยุดธนาคารไม่สำเร็จ/.test(t)), 'failed-sync warning after 7+ days');
  // next cycle shifted: startDay 1, today 2026-12-28 -> next start Jan 1 2027 is a holiday -> Dec 31 is also holiday -> Dec 30
  b = await open('2026-12-28', base({ transactions: [salary('2026-12-01')] }));
  await openModal(b);
  ok(titles(b).some(t => /รอบงบถัดไปเริ่ม/.test(t)), 'next cycle shift notice: ' + titles(b));
  b.w.localStorage.clear();

  // 11. info-only badge is not red
  b = await open('2026-06-10', goalState(300));
  ok(b.d.getElementById('notificationBadgeCount').style.display === 'flex' && b.d.getElementById('notificationBadgeCount').classList.contains('bg-neutral-600') && !b.d.getElementById('notificationBadgeCount').classList.contains('bg-rose-600'), 'info-only => grey badge');

  // 13. daily allowance (cycle 29 May - 30 Jun, today 12 Jun => 19 days left incl. today, limit = 1000/19 = 52.63)
  b = await open('2026-06-12', base({ transactions: [salary('2026-06-01'), tx('2026-06-12', 45)] }));
  await openModal(b);
  ok(titles(b).some(t => /ใกล้ถึงงบวันนี้/.test(t)), 'daily 80% info: ' + titles(b));
  ok(b.d.getElementById('todaySummarySub').textContent.includes('/ ฿52.63'), 'card shows the fixed daily allowance: ' + b.d.getElementById('todaySummarySub').textContent);
  ok(b.d.getElementById('todayBarFill').style.width === '86%' && b.d.getElementById('todayBarFill').classList.contains('gauge-g4'), 'bar 86% orange (gauge-g4)');
  b = await open('2026-06-12', base({ transactions: [salary('2026-06-01'), tx('2026-06-12', 60)] }));
  await openModal(b);
  ok(titles(b).some(t => /ใช้เกินงบวันนี้แล้ว/.test(t)), 'daily 100% warning: ' + titles(b));
  ok(/พรุ่งนี้จะเหลือวันละ ฿52\.22/.test(b.d.getElementById('notificationListContainer').textContent), 'tells tomorrow allowance: ' + b.d.getElementById('notificationListContainer').textContent.slice(0, 200));
  ok(b.d.getElementById('todayBarFill').classList.contains('gauge-g5') && !b.d.getElementById('notificationBadgeCount').classList.contains('bg-neutral-600'), 'over-limit bar red (gauge-g5); badge shows attention');
  b = await open('2026-06-12', base({ transactions: [salary('2026-06-01'), tx('2026-06-10', 500), tx('2026-06-12', 22)] }));
  await openModal(b);
  ok(titles(b).some(t => /ใกล้ถึงงบวันนี้/.test(t)) && b.d.getElementById('todaySummarySub').textContent.includes('/ ฿26.32'), 'earlier spending lowers today\'s allowance (26.32): ' + b.d.getElementById('todaySummarySub').textContent);
  b = await open('2026-06-12', base({ budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: true }, transactions: [salary('2026-06-01'), tx('2026-06-12', 900)] }));
  await openModal(b);
  ok(!titles(b).some(t => /งบวันนี้/.test(t)), 'no daily messages without a budget');
  b = await open('2026-06-30', base({ transactions: [salary('2026-06-01'), tx('2026-06-30', 300)] }));
  await openModal(b);
  ok(!titles(b).some(t => /งบวันนี้/.test(t)), 'no daily alert on the last day of the cycle');
  // toast: once per level per day, after the entry
  b = await open('2026-06-12', base({ transactions: [salary('2026-06-01')] }));
  const inp = b.d.getElementById('chatInput');
  inp.value = 'ข้าว 45'; inp.dispatchEvent(new b.w.Event('input', { bubbles: true }));
  b.d.getElementById('chatEntryForm').dispatchEvent(new b.w.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(2100);
  ok(/ใช้ไป 86% ของงบวันนี้/.test(b.d.getElementById('toastMessage').textContent), 'toast after crossing 80%: ' + b.d.getElementById('toastMessage').textContent);
  ok(st(b.w).dailyAlertSeen.date === '2026-06-12' && st(b.w).dailyAlertSeen.level === 80, 'level remembered for the day');
  inp.value = 'น้ำ 2'; inp.dispatchEvent(new b.w.Event('input', { bubbles: true }));
  b.d.getElementById('chatEntryForm').dispatchEvent(new b.w.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(2100);
  ok(!/งบวันนี้/.test(b.d.getElementById('toastMessage').textContent), 'no second toast for the same level');
  inp.value = 'ข้าว 30'; inp.dispatchEvent(new b.w.Event('input', { bubbles: true }));
  b.d.getElementById('chatEntryForm').dispatchEvent(new b.w.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(2100);
  ok(/เกินงบวันนี้แล้ว/.test(b.d.getElementById('toastMessage').textContent) && st(b.w).dailyAlertSeen.level === 100, 'toast again when crossing 100%: ' + b.d.getElementById('toastMessage').textContent);

  // 14. backup status left the header; reminders
  b = await open('2026-06-10', base({ transactions: [salary('2026-06-01')] }));
  ok(b.d.getElementById('headerVaultBadge') === null && b.d.getElementById('headerVaultBadgeText') === null, 'header backup badge removed');
  ok(b.d.querySelector('header h1').textContent.includes('JamNian'), 'app name still in the header');
  const ten = Array.from({ length: 10 }, (_, i) => tx('2026-06-0' + (i % 9 + 1), 5 + i));
  b = await open('2026-06-10', base({ everExported: false, transactions: [salary('2026-06-01'), ...ten] }));
  await openModal(b);
  ok(titles(b).some(t => /ยังไม่เคยสำรองข้อมูลเลย/.test(t)), 'first-backup nudge at 10+ items: ' + titles(b));
  b = await open('2026-06-10', base({ transactions: [salary('2026-06-01')], everExported: true, lastVaultExportDate: '2026-06-05', unsavedChangesCount: 25 }));
  await openModal(b);
  ok(titles(b).some(t => /มีรายการใหม่ 25 รายการ/.test(t)), 'daily nudge with unsaved entries: ' + titles(b));
  b = await open('2026-06-10', base({ transactions: [salary('2026-06-01')], everExported: true, lastVaultExportDate: '2026-05-05', unsavedChangesCount: 2 }));
  await openModal(b);
  ok(titles(b).some(t => /ไม่ได้สำรองข้อมูลมา 1 เดือน/.test(t)), 'monthly reminder after 30+ days: ' + titles(b));
  b = await open('2026-06-10', base({ transactions: [salary('2026-06-01')], everExported: true, lastVaultExportDate: '2026-05-25', unsavedChangesCount: 2 }));
  await openModal(b);
  ok(!titles(b).some(t => /ครบ 1 เดือน/.test(t)), 'no monthly reminder at 16 days');

  // 12. settings: 9 sections
  b = await open('2026-06-10', base({ transactions: [salary('2026-06-01')] }));
  const secs = [...b.d.querySelectorAll('#screen-settings details.settings-section')].map(x => x.dataset.section);
  const planSecs = [...b.d.querySelectorAll('#screen-plan details.settings-section')].map(x => x.dataset.section);
  ok(secs.length === 10 && secs.includes('notify') && planSecs.join(',') === 'goal,installments,recurring' && !!b.d.querySelector('#screen-settings #notifyPrefsList'), 'settings 10 (2.0: + จำเนียรบอก) + plan 3: ' + planSecs.join(',') + ' | ' + secs.join(','));
  ok(b.errors.length === 0, 'no runtime errors: ' + JSON.stringify(b.errors));

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
