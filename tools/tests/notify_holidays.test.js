// JamNian app tests (jsdom): notifications, holidays and updates
// Covers: the alert centre (budget, pace, bills, goals, backup reminders), bank-holiday sync and lists, app update checks, install help card
// Merged from the old files: notify.js, holidays.js, holidays_menu.js, v165.js, v173.js, v174.js, round42.js, v151.js.
// Each part below is one old test body, unchanged, in its own function (own variables, own counters).
// Usage: node tools/tests/notify_holidays.test.js [k/n | part name]   (k/n = share k of n, parts dealt out by weight; see suite.js)
// Output: each part prints its own "N passed, M failed" line; the last line is "suite notify_holidays: P parts, N passed, M failed".

// ==================== part: notify (was notify.js) ====================
async function part_notify() {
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

await (async () => {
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
  ok(/เปิด 15 จาก 15/.test(b.d.getElementById('settingsSummary-notify').textContent) /* 2.0: + เตือนก่อนวันหยุด, + บัตรเครดิตใกล้ครบกำหนด */, 'settings summary: ' + b.d.getElementById('settingsSummary-notify').textContent);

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
  ok(secs.length === 10 && secs.includes('notify') && planSecs.join(',') === 'goal,installments,debts,recurring' && !!b.d.querySelector('#screen-settings #notifyPrefsList'), 'settings 10 (2.0: + จำเนียรบอก) + plan 4 (2.0: + หนี้ยืม): ' + planSecs.join(',') + ' | ' + secs.join(','));
  ok(b.errors.length === 0, 'no runtime errors: ' + JSON.stringify(b.errors));

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
}

// ==================== part: holidays (was holidays.js) ====================
async function part_holidays() {
const fs = require('fs');
const { boot, sleep } = require('./harness');
const feed = JSON.parse(fs.readFileSync(require('path').join(__dirname, 'kawin.json'), 'utf8')); // saved copy of the holiday feed
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const pad = n => String(n).padStart(2, '0');
const ds = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hol = new Set(feed.holidays.map(h => h.date));
// on-screen date format dd-MMM-yy
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = iso => iso.slice(8, 10) + '-' + MON[+iso.slice(5, 7) - 1] + '-' + iso.slice(2, 4);

function freezeTime(iso) {
  return w => {
    const Real = w.Date; const FIXED = new Real(iso + 'T10:00:00').getTime();
    w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(FIXED); else super(...a); } static now() { return FIXED; } };
  };
}
// independent reference implementation of the cycle start
function refStart(y, m0, day, today) {
  const last = new Date(y, m0 + 1, 0).getDate();
  const d = new Date(y, m0, Math.min(day, last));
  while (d.getDay() === 0 || d.getDay() === 6 || hol.has(ds(d))) d.setDate(d.getDate() - 1);
  return d;
}
// the cycle containing today: latest rolled-back start that is <= today (starts may roll into the previous month)
function refWindow(todayStr, day) {
  const [y, m] = todayStr.split('-').map(Number);
  const t = new Date(y, m - 1, +todayStr.slice(8));
  let best = null;
  for (let k = -2; k <= 1; k++) {
    const mm = new Date(y, m - 1 + k, 1);
    const st = refStart(mm.getFullYear(), mm.getMonth(), day);
    if (st <= t && (!best || st > best)) best = st;
  }
  return ds(best);
}
const okFetch = (log) => async (url) => { log.push(url); return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(feed)) }; };

await (async () => {
  // 1. offline-safe: works with embedded data, no fetch available
  let b = boot('d:/JamNian/JamNian.html', { storage: { jamnian_wizard_v5_done: 'true' } });
  await sleep(500);
  ok(b.errors.length === 0, 'boot without fetch: ' + JSON.stringify(b.errors));
  ok(/ยังไม่เคยซิงก์/.test(b.d.getElementById('holidaySyncStatus').textContent), 'never synced shown: ' + b.d.getElementById('holidaySyncStatus').textContent);

  // 2. cycle window uses BOT data across 2026-2027 (compare to independent reference)
  const checks = [['2026-12-15', 31], ['2026-12-15', 1], ['2027-01-10', 1], ['2027-01-02', 1], ['2027-04-20', 13], ['2027-04-20', 6], ['2026-05-05', 4], ['2027-12-30', 31], ['2026-06-15', 3], ['2027-02-25', 21]];
  for (const [today, day] of checks) {
    const bb = boot('d:/JamNian/JamNian.html', {
      beforeParse: freezeTime(today),
      storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify({ schemaVersion: 6, savedAt: 1, budget: { startDay: day, mode: 'cycleDay', weekendRollback: true }, botHolidaysLastAttempt: Date.now() + 1e12 }) }
    });
    await sleep(350);
    const label = bb.d.getElementById('budgetPeriodLabel').textContent;
    const expected = fmt(refWindow(today, day));
    // 1.73: the card shows "📅 start – end"
    ok(label.includes('📅 ' + expected + ' – '), `today ${today} startDay ${day}: expected start ${expected}, label "${label}"`);
    ok(bb.errors.length === 0, 'no errors for ' + today);
  }

  // 3. sync: success path
  const calls = [];
  b = boot('d:/JamNian/JamNian.html', { storage: { jamnian_wizard_v5_done: 'true' }, beforeParse: w => { w.fetch = okFetch(calls); } });
  await sleep(2600);   // auto sync fires 1.5s after boot
  ok(calls.length === 1 && calls[0].startsWith('https://bot-holidays.kawin.dev/api/holidays'), 'auto-sync called once on boot: ' + calls.join(','));
  let s = st(b.w);
  ok(Object.keys(s.botHolidays).length === 58, 'synced holidays stored: ' + Object.keys(s.botHolidays).length);
  ok(s.botHolidaysSyncedAt > 0 && /ซิงก์สำเร็จ 58 วัน/.test(s.botHolidaysStatus), 'status: ' + s.botHolidaysStatus);
  ok(/ซิงก์ล่าสุด: /.test(b.d.getElementById('holidaySyncStatus').textContent), 'UI shows last sync');
  // throttled: no second call right away
  b.w.document.dispatchEvent(new b.w.Event('visibilitychange'));
  await sleep(300);
  ok(calls.length === 1, 'no second sync on the same day');
  // survives reload
  const saved = b.w.localStorage.getItem('jamnian_v5_clean');
  const calls2 = [];
  const b2 = boot('d:/JamNian/JamNian.html', { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: saved }, beforeParse: w => { w.fetch = okFetch(calls2); } });
  await sleep(2600);
  ok(b2.errors.length === 0, 'reload with synced data clean: ' + JSON.stringify(b2.errors));
  ok(Object.keys(st(b2.w).botHolidays).length === 58, 'synced data persisted');
  ok(calls2.length === 0, 'no re-sync when data is fresh');

  // 4. failure path keeps working
  const b3 = boot('d:/JamNian/JamNian.html', { storage: { jamnian_wizard_v5_done: 'true' }, beforeParse: w => { w.fetch = async () => { throw new Error('offline'); }; } });
  await sleep(2600);
  const s3 = st(b3.w);
  ok(/ซิงก์ไม่สำเร็จ/.test(s3.botHolidaysStatus), 'failure status: ' + s3.botHolidaysStatus);
  ok(b3.errors.length === 0, 'failure is silent/safe');
  ok(s3.botHolidaysSyncedAt === 0, 'no false success timestamp');

  // 5. bad payload is rejected (does not wipe good data)
  const b4 = boot('d:/JamNian/JamNian.html', { storage: { jamnian_wizard_v5_done: 'true' }, beforeParse: w => { w.fetch = async () => ({ ok: true, status: 200, json: async () => ({ holidays: [{ date: '2030-01-01', nameTh: 'x' }] }) }); } });
  await sleep(2600);
  ok(Object.keys(st(b4.w).botHolidays).length === 0, 'tiny/invalid payload rejected');

  // 6. manual button; old botHolidaysAuto=false is ignored since 1.65 (always automatic, once a day); an old custom url is ignored since 1.59
  const calls5 = [];
  const b5 = boot('d:/JamNian/JamNian.html', { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify({ schemaVersion: 6, savedAt: 1, botHolidaysAuto: false, botHolidaysUrl: 'https://example.test/h.json' }) }, beforeParse: w => { w.fetch = async (u) => { calls5.push(u); if (u.includes('example.test')) throw new Error('down'); return { ok: true, status: 200, json: async () => feed }; }; } });
  await sleep(2600);
  ok(calls5.length === 1 && calls5[0].includes('bot-holidays.kawin.dev'), 'old auto=false is ignored: first open of the day syncs: ' + calls5.join(' , '));
  calls5.length = 0;
  b5.d.getElementById('holidaySyncBtn').click();
  await sleep(500);
  // 1.59: an old saved custom address is ignored (the page's security policy only allows the default feed)
  ok(calls5.length === 1 && calls5[0].includes('bot-holidays.kawin.dev'), 'only the default feed is used, old custom url ignored: ' + calls5.join(' , '));
  ok(Object.keys(st(b5.w).botHolidays).length === 58, 'default source worked');

  // 7. the custom address input is gone
  ok(!b5.d.getElementById('holidayUrlInput'), 'no custom feed address input in Settings');

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
}

// ==================== part: holidays_menu (was holidays_menu.js) ====================
async function part_holidays_menu() {
const { boot, sleep } = require('./harness');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
function freezeTime(iso) {
  return w => {
    const Real = w.Date; const FIXED = new Real(iso + 'T10:00:00').getTime();
    w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(FIXED); else super(...a); } static now() { return FIXED; } };
  };
}
function seed(extra) {
  return { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(Object.assign({ schemaVersion: 6, savedAt: 1, budget: { startDay: 11, mode: 'cycleDay', weekendRollback: true }, botHolidaysLastAttempt: Date.now() + 1e12 }, extra || {})) };
}
await (async () => {
  const b = boot('d:/JamNian/JamNian.html', { beforeParse: freezeTime('2026-12-15'), storage: seed() });
  await sleep(400);
  const d = b.d;
  const det = d.querySelector('details[data-section="holidays"]');
  ok(!!det, 'holidays section exists');
  ok(det && !det.querySelector('#addCustomHolidayForm').closest('.adv-only'), 'custom holiday form is shown in simple mode too');
  ok(det && !det.querySelector('#holidaySyncBtn').closest('.adv-only') && !det.classList.contains('adv-only'), 'holidays section and sync button shown in every mode');
  ok(!d.querySelector('details[data-section="budget"] #addCustomHolidayForm'), 'cards no longer inside budget section');
  ok(/ธปท\./.test(d.getElementById('settingsSummary-holidays').textContent), 'summary: ' + d.getElementById('settingsSummary-holidays').textContent);
  ok(/ตรงวันทำการ/.test(d.getElementById('holidayPayPreview').textContent), 'preview before custom: ' + d.getElementById('holidayPayPreview').textContent);
  ok(d.querySelectorAll('#holidayPlanList li').length > 0, 'holiday list filled');

  // add a custom holiday on the day after-next paydays: 2027-01-11 is Monday
  d.getElementById('newHolidayDate').value = '2027-01-11';
  d.getElementById('newHolidayName').value = 'หยุดบริษัท';
  d.getElementById('addCustomHolidayForm').dispatchEvent(new b.w.Event('submit', { cancelable: true, bubbles: true }));
  await sleep(100);
  const pv = d.getElementById('holidayPayPreview').textContent;
  ok(/หยุดบริษัท/.test(pv) && /เลื่อน/.test(pv), 'custom holiday shifts the next cycle: ' + pv);
  ok(/หยุดบริษัท/.test(d.getElementById('holidayPlanList').textContent), 'custom holiday listed in upcoming');
  ok(/เพิ่มเอง 1 วัน/.test(d.getElementById('settingsSummary-holidays').textContent), 'summary counts custom: ' + d.getElementById('settingsSummary-holidays').textContent);

  // rollback off -> no shift
  const rb = d.getElementById('budgetWeekendRollbackInput');
  rb.checked = false; rb.dispatchEvent(new b.w.Event('change', { bubbles: true }));
  await sleep(100);
  ok(/ไม่เลื่อน/.test(d.getElementById('holidayPayPreview').textContent), 'rollback off: ' + d.getElementById('holidayPayPreview').textContent);
  rb.checked = true; rb.dispatchEvent(new b.w.Event('change', { bubbles: true }));
  await sleep(100);

  // delete custom holiday
  d.querySelector('[data-remove-holiday]').click();
  await sleep(100);
  ok(/ตรงวันทำการ/.test(d.getElementById('holidayPayPreview').textContent), 'after delete: ' + d.getElementById('holidayPayPreview').textContent);
  ok(b.errors.length === 0, 'no errors ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v165 (was v165.js) ====================
async function part_v165() {
// JamNian dev tool (not needed on the phone). Version 1.65:
//  1. bank holiday sync is automatic, once a day (no on/off switch), with "ซิงก์ล่าสุด" and a retry note
//  2. Settings -> holidays: list of this year (rest) and next year, own holidays marked
//  3. the "ย้อนกลับข้อมูล" (safety snapshot) feature is gone
//  4. About: the English maker name is one line   5. category rows are one line, tap the name to open   6. gauge colours g1..g5
// Usage: node v165.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
const feed = JSON.parse(fs.readFileSync(path.join(__dirname, 'kawin.json'), 'utf8'));
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
// a clock the test can move: w.__t is "now" (ms)
function clock(iso, hhmm) {
  return w => {
    const Real = w.Date;
    w.__t = new Real(iso + 'T' + (hhmm || '10:00') + ':00').getTime();
    w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(w.__t); else super(...a); } static now() { return w.__t; } };
  };
}
const setDay = (w, iso, hhmm) => { w.__t = new (Object.getPrototypeOf(w.Date))(iso + 'T' + (hhmm || '10:00') + ':00').getTime(); };
const addMin = (w, m) => { w.__t += m * 60000; };
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'be', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }],
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
function open(state, opts) {
  opts = opts || {};
  const storage = Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, opts.storage || {});
  return boot(FILE, Object.assign({ beforeParse: w => { if (opts.iso) clock(opts.iso, opts.hhmm)(w); if (opts.pre) opts.pre(w); }, storage }, opts.english ? { english: true } : {}));
}
const okFetch = log => async url => { log.push(url); return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(feed)) }; };
const badFetch = log => async url => { log.push(url); throw new Error('offline'); };
const vis = (w) => w.document.dispatchEvent(new w.Event('visibilitychange'));

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 65), 'APP_VERSION >= 1.65: ' + v);
  const appCss = fs.readFileSync(path.join(ROOT, 'frontend', 'css', 'app.css'), 'utf8');

  // ================= 1. automatic holiday sync, once a day =================
  let b = open(base({}), { iso: '2026-06-15' });
  await sleep(500);
  ok(!b.d.getElementById('holidayAutoToggle'), 'no auto-sync switch in Settings');
  ok(!/ซิงก์อัตโนมัติ/.test(T(b.d.querySelector('details[data-section="holidays"]'))), 'no "ซิงก์อัตโนมัติ" text in the holidays section');
  ok(T(b.d.getElementById('holidaySyncBtn')) === '🔄 ซิงก์ตอนนี้', 'manual button "ซิงก์ตอนนี้": ' + T(b.d.getElementById('holidaySyncBtn')));
  ok(T(b.d.getElementById('holidaySyncStatus')) === 'ยังไม่เคยซิงก์', 'never synced: ' + T(b.d.getElementById('holidaySyncStatus')));

  // first open of a day syncs once (old botHolidaysAuto=false is ignored); a second open the same day does not; the next day does
  let calls = [];
  b = open(base({ botHolidaysAuto: false }), { iso: '2026-06-15', pre: w => { w.fetch = okFetch(calls); } });
  await sleep(2400);
  let { w, d } = b;
  ok(calls.length === 1 && /bot-holidays\.kawin\.dev/.test(calls[0]), 'first open of the day: one sync even with old auto=false: ' + calls.length);
  ok(st(w).botHolidaysSyncedAt > 0 && !('botHolidaysAuto' in st(w)), 'success saved; the old flag is not written any more');
  ok(/^ซิงก์ล่าสุด: .+ 10:00$/.test(T(d.getElementById('holidaySyncStatus'))), 'Settings shows last sync with the time: ' + T(d.getElementById('holidaySyncStatus')));
  ok(d.getElementById('holidaySyncNote').style.display === 'none', 'no failure note after a success');
  vis(w); await sleep(200);
  w.dispatchEvent(new w.Event('focus')); await sleep(100);
  ok(calls.length === 1, 'second open the same day: no sync (' + calls.length + ')');
  addMin(w, 5 * 60); vis(w); await sleep(200);
  ok(calls.length === 1, 'later the same day: still no sync');
  setDay(w, '2026-06-16', '08:00'); vis(w); await sleep(400);
  ok(calls.length === 2, 'next day: syncs again (' + calls.length + ')');
  // a reload the same day (saved state with today's sync) does not sync
  const saved = w.localStorage.getItem('jamnian_v5_clean');
  const calls2 = [];
  const b2 = open(JSON.parse(saved), { iso: '2026-06-16', hhmm: '20:00', pre: x => { x.fetch = okFetch(calls2); } });
  await sleep(2300);
  ok(calls2.length === 0, 'reopen later the same day: no sync');

  // offline: nothing tried
  calls = [];
  b = open(base({}), { iso: '2026-06-15', pre: x => { x.fetch = okFetch(calls); Object.defineProperty(x.navigator, 'onLine', { value: false, configurable: true }); } });
  await sleep(2300);
  ok(calls.length === 0, 'offline: no attempt');

  // failure: one try, retry only after an hour, note shown
  calls = [];
  b = open(base({}), { iso: '2026-06-15', pre: x => { x.fetch = badFetch(calls); } });
  await sleep(2400);
  ({ w, d } = b);
  ok(calls.length === 1, 'failed attempt: one try at start (' + calls.length + ')');
  ok(st(w).botHolidaysSyncedAt === 0 && st(w).botHolidaysLastAttempt > 0, 'no false success, attempt time kept');
  ok(T(d.getElementById('holidaySyncStatus')) === 'ยังไม่เคยซิงก์', 'still "never synced": ' + T(d.getElementById('holidaySyncStatus')));
  ok(d.getElementById('holidaySyncNote').style.display !== 'none' && /ลองใหม่/.test(T(d.getElementById('holidaySyncNote'))), 'note: will retry next time: ' + T(d.getElementById('holidaySyncNote')));
  vis(w); await sleep(150);
  ok(calls.length === 1, 'reopened at once: no retry');
  addMin(w, 30); vis(w); await sleep(150);
  ok(calls.length === 1, '30 minutes later: no retry');
  addMin(w, 31); vis(w); await sleep(300);
  ok(calls.length === 2, '61 minutes later: retried (' + calls.length + ')');
  // the manual button works at any time
  d.getElementById('holidaySyncBtn').click(); await sleep(300);
  ok(calls.length === 3, 'manual "ซิงก์ตอนนี้" works');
  ok(b.errors.length === 0, 'no errors (sync): ' + JSON.stringify(b.errors));

  // English text
  b = open(base({ lang: 'en' }), { iso: '2026-06-15', english: true });
  await sleep(500);
  ok(T(b.d.getElementById('holidaySyncStatus')) === 'Never synced', 'English: ' + T(b.d.getElementById('holidaySyncStatus')));
  ok(T(b.d.getElementById('holidaySyncBtn')) === '🔄 Sync now', 'English button: ' + T(b.d.getElementById('holidaySyncBtn')));
  calls = [];
  b = open(base({ lang: 'en', botHolidaysSyncedAt: 0 }), { iso: '2026-06-15', english: true, pre: x => { x.fetch = badFetch(calls); } });
  await sleep(2400);
  ok(/Last sync failed|last sync failed/i.test(T(b.d.getElementById('holidaySyncNote'))) && /try again/.test(T(b.d.getElementById('holidaySyncNote'))), 'English failure note: ' + T(b.d.getElementById('holidaySyncNote')));

  // ================= 2. holiday list for planning =================
  const custom = [{ date: '2026-03-01', name: 'OLDCUSTOM' }, { date: '2026-09-10', name: 'หยุดบริษัท' }, { date: '2027-02-02', name: 'NEXTCUSTOM' }];
  b = open(base({ budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false, customHolidays: custom } }), { iso: '2026-06-15' });
  await sleep(500);
  ({ w, d } = b);
  const heads = [...d.querySelectorAll('#holidayPlanList .holiday-year-head')].map(T);
  ok(heads.length === 2 && heads[0] === 'ปี พ.ศ. 2569 (ที่เหลือ)' && heads[1] === 'ปี พ.ศ. 2570', 'year headings follow พ.ศ.: ' + heads.join(' | '));
  const lists = [...d.querySelectorAll('#holidayPlanList > ul')];
  const rowsOf = ul => [...ul.querySelectorAll('li[data-holiday-date]')].map(li => li.getAttribute('data-holiday-date'));
  const cur = rowsOf(lists[0]), nxt = rowsOf(lists[1]);
  ok(cur.length > 3 && cur.every(x => x.startsWith('2026') && x >= '2026-06-15'), 'this year: only holidays from today on: ' + cur.join(','));
  ok(!cur.includes('2026-03-01') && !/OLDCUSTOM/.test(T(d.getElementById('holidayPlanList'))), 'past holidays (bank and own) are hidden');
  ok(nxt.length > 8 && nxt.every(x => x.startsWith('2027')) && nxt.includes('2027-01-01'), 'next year: all shown: ' + nxt.length);
  ok(cur.concat([]).join() === cur.slice().sort().join() && nxt.join() === nxt.slice().sort().join(), 'both lists are sorted by date');
  ok(cur.includes('2026-09-10') && nxt.includes('2027-02-02'), 'own holidays merged in');
  const ownRow = lists[0].querySelector('[data-holiday-date="2026-09-10"]');
  ok(ownRow && ownRow.querySelector('.holiday-own-badge') && T(ownRow.querySelector('.holiday-own-badge')) === 'วันหยุดเพิ่มเอง', 'own badge on the company holiday: ' + T(ownRow));
  ok(T(ownRow.querySelector('.holiday-row-date')) === 'พฤ. 10 ก.ย. 69' && /หยุดบริษัท/.test(T(ownRow)), 'row: weekday + date + name: ' + T(ownRow));
  ok(lists[0].querySelectorAll('.holiday-own-badge').length === 1, 'bank holidays have no badge');
  ok([...d.querySelectorAll('#holidayPlanList li')].every(li => /^(อา\.|จ\.|อ\.|พ\.|พฤ\.|ศ\.|ส\.) \d{1,2} \S+ \d{2}/.test(T(li.querySelector('.holiday-row-date')))), 'every row starts with a short weekday and the พ.ศ. date');
  ok(/ธปท|วันหยุด/.test(T(d.getElementById('settingsSummary-holidays'))), 'summary still there');
  // ค.ศ. and English
  b = open(base({ dateEra: 'ce', budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false, customHolidays: custom } }), { iso: '2026-06-15' });
  await sleep(450);
  ok([...b.d.querySelectorAll('#holidayPlanList .holiday-year-head')].map(T).join('|') === 'ปี ค.ศ. 2026 (ที่เหลือ)|ปี ค.ศ. 2027', 'year headings follow ค.ศ.: ' + [...b.d.querySelectorAll('#holidayPlanList .holiday-year-head')].map(T).join('|'));
  b = open(base({ lang: 'en', budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false, customHolidays: custom } }), { iso: '2026-06-15', english: true });
  await sleep(450);
  ({ w, d } = b);
  ok([...d.querySelectorAll('#holidayPlanList .holiday-year-head')].map(T).join('|') === 'Year 2026 (remaining)|Year 2027', 'English headings: ' + [...d.querySelectorAll('#holidayPlanList .holiday-year-head')].map(T).join('|'));
  const ownEn = d.querySelector('#holidayPlanList [data-holiday-date="2026-09-10"]');
  ok(ownEn && T(ownEn.querySelector('.holiday-row-date')) === 'Thu 10-Sep-26' && T(ownEn.querySelector('.holiday-own-badge')) === 'Own', 'English row + badge: ' + T(ownEn));
  // next year without data
  b = open(base({}), { iso: '2027-12-15' });
  await sleep(450);
  const emptyNext = b.d.querySelector('#holidayPlanList .holiday-next-empty');
  ok(emptyNext && T(emptyNext) === 'ยังไม่มีข้อมูลปี พ.ศ. 2571 จะซิงก์ให้เมื่อประกาศ', 'next year without data: ' + T(emptyNext));
  ok(b.errors.length === 0, 'no errors (list): ' + JSON.stringify(b.errors));

  // ================= 3. no safety snapshot / undo =================
  const snapKey = 'jamnian_safety_snapshot_v1';
  b = open(base({ transactions: [{ id: 'k1', date: '2026-06-15', note: 'keep me', amount: 9, type: 'expense', tagId: 'other', tagName: 'o', tagColor: '#000', accountId: 'main', accountName: 'c', currency: 'THB' }] }),
    { iso: '2026-06-15', storage: { [snapKey]: JSON.stringify({ reason: 'x', takenAt: 1, state: { transactions: [] } }) } });
  await sleep(600);
  ({ w, d } = b);
  ok(!d.getElementById('restoreSnapshotBtn') && !/ย้อนกลับข้อมูล/.test(T(d.getElementById('screen-settings'))), 'no undo button or text in Settings');
  ok(w.localStorage.getItem(snapKey) === null, 'an old snapshot is removed when the app starts');
  const backup = T(d.querySelector('details[data-section="backup"]'));
  ok(/สำรองข้อมูลตอนนี้/.test(backup) && /กู้คืนข้อมูลจากไฟล์/.test(backup), 'backup section keeps "สำรองข้อมูลตอนนี้" and "กู้คืนข้อมูลจากไฟล์"');
  // restore from a file (replace)
  const fileInput = d.getElementById('jsonFileInput');
  const payload = JSON.stringify({ transactions: [{ id: 'n1', date: '2026-06-15', note: 'imported', amount: 77, type: 'income', tagId: 'salary', tagName: 's', tagColor: '#0a0', accountId: 'main', accountName: 'c', currency: 'THB' }], tags: [] });
  Object.defineProperty(fileInput, 'files', { value: [new w.File([payload], 'v.json', { type: 'application/json' })], configurable: true });
  fire(w, fileInput, 'change'); await sleep(400);
  ok(d.getElementById('restoreChoiceModal').style.display === 'flex', 'phone has data: asks merge or replace');
  d.getElementById('restoreReplaceBtn').click(); await sleep(300);
  ok(st(w).transactions.length === 1 && st(w).transactions[0].note === 'imported', 'restore from file replaced the data');
  ok(w.localStorage.getItem(snapKey) === null && !d.getElementById('restoreSnapshotBtn'), 'no snapshot written by the restore');
  // factory reset
  w.triggerFactoryResetModal();
  const inp = d.getElementById('resetConfirmInput'); inp.value = 'ล้าง'; fire(w, inp, 'input');
  d.getElementById('resetConfirmBtn').click(); await sleep(300);
  ok(st(w).transactions.length === 0, 'factory reset cleared the data');
  ok(w.localStorage.getItem(snapKey) === null, 'no snapshot written by the factory reset');
  ok(/ล้างข้อมูลทั้งหมดเรียบร้อย/.test(T(d.getElementById('toastMessage'))) && !/ย้อนกลับ/.test(T(d.getElementById('toastMessage'))), 'reset toast does not promise an undo: ' + T(d.getElementById('toastMessage')));
  ok(!/ย้อนกลับข้อมูลก่อน|ย้อนกลับได้ที่/.test(html.slice(html.indexOf('<body'))), 'no "ย้อนกลับข้อมูลก่อน…" / "ย้อนกลับได้ที่…" promise left in the page: ' + (html.match(/.{30}(ย้อนกลับข้อมูลก่อน|ย้อนกลับได้ที่).{30}/) || [''])[0]);
  ok(b.errors.length === 0, 'no errors (snapshot): ' + JSON.stringify(b.errors));

  // ================= 4. About: English maker name on one line =================
  b = open(base({ lang: 'en' }), { iso: '2026-06-15', english: true });
  await sleep(450);
  const mk = b.d.getElementById('aboutMakerName');
  ok(T(mk) === 'Natt Tsub-amornphan' && mk.classList.contains('maker-en') && mk.classList.contains('maker-name'), 'English maker name has maker-en: ' + mk.className);
  ok(/\.maker-name\.maker-en \{[^}]*white-space:\s*nowrap/.test(appCss) && /\.maker-name\.maker-en \{[^}]*font-size:\s*clamp\(/.test(appCss), 'maker-en: nowrap + smaller clamp() font in app.css');
  b = open(base({}), { iso: '2026-06-15' });
  await sleep(450);
  ok(!b.d.getElementById('aboutMakerName').classList.contains('maker-en') && T(b.d.getElementById('aboutMakerName')) === 'ณัฐฏ์ ทรัพย์อมรพันธ์', 'Thai name unchanged');

  // ================= 5. category rows: one line, tap the name to open =================
  b = open(base({}), { iso: '2026-06-15' });
  await sleep(450);
  ({ w, d } = b);
  const rows = [...d.querySelectorAll('#tagListContainer [data-tag-row]')];
  ok(rows.length === st(w).tags.length && rows.length > 5, 'one row per category: ' + rows.length);
  ok(rows.every(r => !r.classList.contains('flex-wrap') && r.classList.contains('flex-nowrap')), 'no row can wrap (flex-nowrap)');
  ok(rows.every(r => r.querySelector('[data-tag-toggle]')) && d.querySelector('[data-toggle-living="food"]') && d.querySelector('[data-remove-tag="food"]'), 'data-tag-toggle / data-toggle-living / data-remove-tag are there');
  const food = () => d.querySelector('[data-tag-row="food"]');
  const fullKw = (st(w).tags.find(t => t.id === 'food').keywords || []).join(', ');
  ok(fullKw.split(',').length > 3, 'food has more than 3 words: ' + fullKw.split(',').length);
  const closedKw = food().querySelector('.tag-kw').textContent;
  ok(!food().classList.contains('tag-row-open') && closedKw !== fullKw, 'closed: short words');
  food().querySelector('[data-tag-toggle]').click();
  ok(food().classList.contains('tag-row-open') && food().querySelector('[data-tag-toggle]').getAttribute('aria-expanded') === 'true', 'tap the name: row opens');
  ok(food().querySelector('.tag-kw').textContent === closedKw && closedKw !== fullKw, 'open: keyword line unchanged (short), not the full list');
  ok(!!food().querySelector('.tag-name') && /\.tag-row-open \.tag-name \{[^}]*white-space:\s*normal/.test(appCss) && !/\.tag-row-open \.tag-kw/.test(appCss), 'open: full name wraps (css), keywords stay one line');
  ok(d.getElementById('actionConfirmModal').style.display !== 'flex', 'no popup');
  const other = d.querySelector('[data-tag-row="transport"]') || rows[1];
  other.querySelector('[data-tag-toggle]').click();
  ok(other.classList.contains('tag-row-open') && !food().classList.contains('tag-row-open') && d.querySelectorAll('.tag-row-open').length === 1, 'only one row open at a time');
  other.querySelector('[data-tag-toggle]').click();
  ok(d.querySelectorAll('.tag-row-open').length === 0 && other.querySelector('[data-tag-toggle]').getAttribute('aria-expanded') === 'false', 'tap again: closes');
  food().querySelector('[data-tag-toggle]').click();
  const sw = d.querySelector('[data-toggle-living="food"]'); sw.checked = !sw.checked; fire(w, sw, 'change'); await sleep(50);
  ok(food().classList.contains('tag-row-open'), 'the open row stays open after the switch is used');
  d.querySelector('[data-remove-tag="food"]').click();
  ok(d.getElementById('actionConfirmModal').style.display === 'flex', 'delete still asks first');
  d.getElementById('actionConfirmCancelBtn').click();
  ok(/\.tag-live-word \{ display: none; \}/.test(appCss), 'css hides the word "ไลฟ์สไตล์" on very narrow screens (the switch keeps its aria-label)');
  ok(/นับ ".+" เป็นไลฟ์สไตล์/.test(d.querySelector('[data-toggle-living="food"]').getAttribute('aria-label')), 'switch aria-label kept');
  ok(b.errors.length === 0, 'no errors (categories): ' + JSON.stringify(b.errors));

  // ================= 6. gauge colours =================
  // today is the last day of the cycle (1-30 Jun), so today's allowance is the whole budget and both bars show the same share
  const tx = amount => ({ id: 'a', date: '2026-06-30', note: 'x', amount, type: 'expense', tagId: 'food', tagName: 'food', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
  for (const [pct, cls] of [[30, 'gauge-g1'], [49, 'gauge-g1'], [50, 'gauge-g2'], [60, 'gauge-g2'], [75, 'gauge-g3'], [90, 'gauge-g4'], [99, 'gauge-g4'], [110, 'gauge-g5']]) {
    const amount = 14000 * pct / 100;
    b = open(base({ budget: { amount: 14000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [tx(amount)] }), { iso: '2026-06-30' });
    await sleep(350);
    const f = b.d.getElementById('budgetBarFill'), t = b.d.getElementById('todayBarFill');
    // 2.0: the lifestyle card bar uses 3 steps (under 80% green, 80-89% orange, 90%+ red); the today bar keeps 5
    const homeCls = pct >= 90 ? 'gauge-g5' : (pct >= 80 ? 'gauge-g4' : 'gauge-g1');
    ok(f.classList.contains(homeCls), `${pct}% used: home bar is ${homeCls}: "${f.className}"`);
    ok(t.classList.contains(cls) && b.d.getElementById('todayBarTrack').style.display === 'block', `${pct}% used: today bar is ${cls}: "${t.className}"`);
    ok(!/transition/.test(f.className) && !/transition/.test(t.className), 'no transition classes on the bars');
    ok(T(b.d.getElementById('budgetPercentText')) === pct + '%', 'percent text kept: ' + T(b.d.getElementById('budgetPercentText')));
    ok(b.errors.length === 0, 'no errors (gauge): ' + JSON.stringify(b.errors));
  }
  const cols = { 1: '#22C55E', 2: '#84CC16', 3: '#F59E0B', 4: '#F97316', 5: '#EF4444' };
  Object.keys(cols).forEach(n => ok(new RegExp('\\.gauge-g' + n + ' \\{[^}]*background-color:\\s*' + cols[n], 'i').test(appCss), 'gauge-g' + n + ' colour ' + cols[n]));
  ok(/#budgetBarFill, #budgetBarFill\.bar-anim, #todayBarFill \{ transition: none; \}/.test(appCss), 'transition none on both bars');

  console.log((failN ? 'FAILED' : 'OK') + ' v165: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack || e); process.exit(2); });
}

// ==================== part: v173 (was v173.js) ====================
async function part_v173() {
// JamNian dev tool (not needed on the phone). Version 1.73: updates that were missed.
// - Settings → About has "🔄 ตรวจหาอัปเดต" / "⬆️ อัปเดตตอนนี้" (hidden where there is no service worker, e.g. a test page)
// - the "อัปเดต" message waits until the PIN screen is gone; SECURITY_MIN_VERSION 1.73 makes 1.70-1.72 phones update by themselves
// - the stuck-copy repair clears only the app's cached files and its service worker, never the saved data
// The real update flow (service worker, reload) is checked in a browser by e2e_pwa.js; this test checks the page side.
// Usage: node v173.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const base = { schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] };

// a fake service worker registration, so the About box can be driven without a real browser
function fakeSw(win, o) {
  const calls = { posted: [], updates: 0, unregistered: 0, cachesDeleted: [], reloaded: 0 };
  win.__calls = calls;
  const waitingWorker = { postMessage: m => calls.posted.push(m && m.type) };
  const reg = { waiting: o.waiting ? waitingWorker : null, installing: null,
    update: () => { calls.updates++; if (o.updateBrings) reg.waiting = waitingWorker; return Promise.resolve(); },
    addEventListener() {}, unregister: () => { calls.unregistered++; return Promise.resolve(true); } };
  Object.defineProperty(win.navigator, 'serviceWorker', { configurable: true, value: {
    controller: {}, register: () => Promise.resolve(reg), addEventListener() {}, getRegistrations: () => Promise.resolve([reg]) } });
  win.caches = { keys: () => Promise.resolve(['jamnian-old', 'other-site']), delete: k => { calls.cachesDeleted.push(k); return Promise.resolve(true); } };
  win.fetch = () => Promise.resolve({ ok: true, text: () => Promise.resolve(`const APP_VERSION = '${o.live || '1.73'}';`) });
  win.__reg = reg;
}
async function open(o, lang) {
  const st = Object.assign({}, base, { lang: lang || 'th' });
  const b = boot(FILE, { beforeParse: w => fakeSw(w, o), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(st) }, lang === 'en' ? { jamnian_lang_v1: 'en' } : {}) });
  await sleep(500);
  return b;
}

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const vm = html.match(/var APP_VERSION = '(\d+)\.(\d+)'/) || [];
  const v = vm[2];
  ok(Number(vm[1]) > 1 || Number(v) >= 73, 'APP_VERSION >= 1.73: ' + vm[1] + '.' + v);
  ok(Number((html.match(/var SECURITY_MIN_VERSION = '1\.(\d+)'/) || [])[1]) >= 73, 'SECURITY_MIN_VERSION >= 1.73: phones on 1.70-1.72 update by themselves');

  // a test page (no service worker): the box stays hidden
  let b = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base) } });
  await sleep(400);
  ok(b.d.getElementById('aboutUpdateBox').style.display === 'none', 'no service worker (test page): no update box');

  // jsdom pages are https://example.test, so the box is usable with the fake service worker
  // 1. nothing new on the website
  b = await open({ live: vm[1] + '.' + v });
  let { w, d } = b;
  const box = d.getElementById('aboutUpdateBox'), btn = d.getElementById('aboutUpdateBtn');
  ok(box.style.display !== 'none' && T(btn) === '🔄 ตรวจหาอัปเดต', 'About: "ตรวจหาอัปเดต" button: ' + T(btn));
  btn.click(); await sleep(2600);
  ok(w.__calls.updates === 1 && /✅ เป็นเวอร์ชันล่าสุดแล้ว/.test(T(d.getElementById('aboutUpdateText'))) && w.__calls.unregistered === 0, 'latest already: says so, nothing cleared: ' + T(d.getElementById('aboutUpdateText')));
  // 1.84: changing the language redraws the message and the button in the new language (no tap needed)
  d.querySelector('.lang-btn[data-lang="en"]').click(); await sleep(120);
  ok(/✅ You have the latest version/.test(T(d.getElementById('aboutUpdateText'))) && T(btn) === '🔄 Check for updates', 'switch to English: message follows: ' + T(d.getElementById('aboutUpdateBox')));
  d.querySelector('.lang-btn[data-lang="th"]').click(); await sleep(120);
  ok(/✅ เป็นเวอร์ชันล่าสุดแล้ว/.test(T(d.getElementById('aboutUpdateText'))) && T(btn) === '🔄 ตรวจหาอัปเดต', 'back to Thai: message follows: ' + T(d.getElementById('aboutUpdateBox')));

  // 2. a new version comes in when checking: installed at once
  b = await open({ updateBrings: true });
  ({ w, d } = b);
  d.getElementById('aboutUpdateBtn').click(); await sleep(400);
  ok(w.__calls.posted.includes('SKIP_WAITING') && w.__calls.unregistered === 0, 'check finds a new version: installs it (SKIP_WAITING)');

  // 3. already waiting: the box says so; one tap installs
  b = await open({ waiting: true });
  ({ w, d } = b);
  ok(T(d.getElementById('aboutUpdateBtn')) === '⬆️ อัปเดตตอนนี้' && /มีเวอร์ชันใหม่/.test(T(d.getElementById('aboutUpdateText'))), 'waiting version: "อัปเดตตอนนี้": ' + T(d.getElementById('aboutUpdateText')));
  d.getElementById('aboutUpdateBtn').click(); await sleep(100);
  ok(w.__calls.posted.includes('SKIP_WAITING'), 'tap installs the waiting version');

  // 4. stuck copy: the website is newer but no update arrives -> only the app's caches and its worker are cleared
  b = await open({ live: vm[1] + '.' + (Number(v) + 5) });
  ({ w, d } = b);
  const before = JSON.stringify(Object.keys(w.localStorage).sort());
  w.location.reload = () => { w.__calls.reloaded++; };
  d.getElementById('aboutUpdateBtn').click(); await sleep(2800);
  ok(w.__calls.unregistered === 1 && w.__calls.cachesDeleted.join() === 'jamnian-old', 'stuck copy: app caches + worker cleared (not other sites\' caches): ' + w.__calls.cachesDeleted.join());
  ok(JSON.stringify(Object.keys(w.localStorage).sort()) === before && !!w.localStorage.getItem('jamnian_v5_clean'), 'saved data untouched');

  // 5. offline
  b = await open({});
  ({ w, d } = b);
  Object.defineProperty(w.navigator, 'onLine', { configurable: true, get: () => false });
  d.getElementById('aboutUpdateBtn').click(); await sleep(100);
  ok(/ไม่มีอินเทอร์เน็ต/.test(T(d.getElementById('aboutUpdateText'))) && w.__calls.updates === 0, 'offline: asks to connect: ' + T(d.getElementById('aboutUpdateText')));

  // 6. English
  b = await open({}, 'en');
  ok(T(b.d.getElementById('aboutUpdateBtn')) === '🔄 Check for updates' && !/[ก-๛]/.test(T(b.d.getElementById('aboutUpdateBox'))), 'English: ' + T(b.d.getElementById('aboutUpdateBox')));

  // 7. the message waits for the PIN screen (source check; the real flow needs a browser)
  ok(/if \(typeof appLocked !== 'undefined' && appLocked && left > 0\)/.test(html), 'update message waits until the PIN screen is gone');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v173: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack || e); process.exit(2); });
}

// ==================== part: v174 (was v174.js) ====================
async function part_v174() {
// JamNian dev tool (not needed on the phone). Version 1.74:
// - the mood legend: one row per level with the owner's words (1.75: คล่องตัว, เพียงพอ, เริ่มตึงมือ, ตึงมือ, ขาดดุล)
// - backup reminders only in จำเนียรบอก: no card or line on Home; the alert's button opens Settings → Backup
// - 1.75: the backup reminder comes every day from the first open (no 08:00 wait) while anything is not backed up
// - 1.77: only once a day: decided at the first open of the day; entries added later that day bring nothing
// - 1.78: backup / restore messages no longer stay on the Excel card in Reports (toast only)
// Usage: node v174.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, amount) => ({ id, date, note: 'ข้าว', amount, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  // vaultInitialized: the "restore from an old phone?" welcome banner is about restoring, not a backup reminder
  vaultInitialized: true, planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false },
  budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [tx('a', '2026-12-15', 120)], favorites: [] }, o);
async function open(state) {
  const b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, state.lang === 'en' ? { jamnian_lang_v1: 'en' } : {}) });
  await sleep(550);
  const pp = b.d.getElementById('paycheckPromptModal'); if (pp) pp.style.display = 'none';
  return b;
}

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  ok((m => !!m && (Number(m[1]) > 1 || Number(m[2]) >= 74))(html.match(/var APP_VERSION = '(\d+)\.(\d+)'/)), 'APP_VERSION >= 1.74');

  // ---------- 1. mood legend words ----------
  let b = await open(base({}));
  let { w, d } = b;
  d.getElementById('todayPctBadge').click(); await sleep(40);
  const rows = [...d.querySelectorAll('#todayMoodLegend .mood-cell')];
  ok(rows.map(r => T(r.querySelector('.mood-word'))).join(',') === 'คล่องตัว,เพียงพอ,เริ่มตึงมือ,ตึงมือ,ขาดดุล', 'Thai words: ' + rows.map(r => T(r.querySelector('.mood-word'))).join(','));
  ok(rows.map(r => T(r.firstElementChild)).join('') === '😊🙂😐😬😭', 'faces unchanged');
  ok(rows.map(r => T(r.querySelector('.mood-range'))).join(',') === '0–49%,50–69%,70–84%,85–99%,100%+', 'ranges: ' + rows.map(r => T(r.querySelector('.mood-range'))).join(','));
  ok(rows[0].classList.contains('mood-now') && rows[0].getAttribute('aria-label') === 'คล่องตัว 0–49% (ตอนนี้)', 'level now outlined, read aloud with "(ตอนนี้)": ' + rows[0].getAttribute('aria-label'));
  b = await open(base({ lang: 'en' }));
  b.d.getElementById('todayPctBadge').click(); await sleep(40);
  const en = [...b.d.querySelectorAll('#todayMoodLegend .mood-word')].map(T).join(',');
  ok(en === 'Comfortable,Sufficient,Getting tight,Tight,Deficit' && !/[ก-๛]/.test(T(b.d.getElementById('todayMoodLegend'))), 'English words: ' + en);

  // ---------- 2. backup: no reminder on Home; จำเนียรบอก opens Settings → Backup ----------
  b = await open(base({ everExported: true, lastVaultExportDate: '2026-11-01', unsavedChangesCount: 12 }));
  ({ w, d } = b);
  // visible Home text only (hidden parts are not seen)
  const home = d.getElementById('screen-chat').cloneNode(true);
  home.querySelectorAll('[style*="display: none"], [style*="display:none"], [hidden]').forEach(x => x.remove());
  ok(!d.getElementById('homeBackupCard') && !d.getElementById('homeBackupStatus'), 'Home: no backup card or last-backup line (1.82: removed)');
  ok(!/สำรองข้อมูลแล้วหรือยัง|สำรองล่าสุด|ยังไม่เคยสำรอง/.test(T(home)), 'Home text has no backup reminder: ' + (T(home).match(/.{0,20}สำรอง.{0,20}/) || [''])[0]);
  w.openNotificationCenterModal(); await sleep(40);
  const items = [...d.querySelectorAll('#notificationListContainer [data-n-act]')];
  const bkBtn = items.find(x => /ไปหน้าสำรองข้อมูล/.test(T(x)));
  ok(!!bkBtn && /สำรอง/.test(T(d.getElementById('notificationListContainer'))), 'จำเนียรบอก has the backup alert with "ไปหน้าสำรองข้อมูล": ' + items.map(T).join(' | '));
  if (bkBtn) bkBtn.click();
  await sleep(80);
  ok(d.getElementById('screen-settings').classList.contains('active') && d.querySelector('details[data-section="backup"]').open, 'tap: Settings → Backup opens');
  ok(d.getElementById('notificationCenterModal').style.display !== 'flex', 'จำเนียรบอก closes');
  ok(!/kind: 'export'/.test(html), 'no alert backs up straight away any more');
  // never backed up (the alert starts at 10 entries)
  b = await open(base({ everExported: false, lastVaultExportDate: '', unsavedChangesCount: 10,
    transactions: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'].map(day => tx('n' + day, '2026-12-' + day, 50)) }));
  b.w.openNotificationCenterModal(); await sleep(40);
  ok([...b.d.querySelectorAll('#notificationListContainer [data-n-act]')].some(x => /ไปหน้าสำรองข้อมูล/.test(T(x))), 'never backed up: the alert also goes to Backup');
  // 1.75: daily reminder from the first open of the day (any hour) when anything is not backed up
  const bkTitles = bb => [...bb.d.querySelectorAll('#notificationListContainer')].map(T).join(' ');
  const early = iso => w0 => { const Real = w0.Date; const F = new Real(iso).getTime(); w0.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; };
  b = boot(FILE, { beforeParse: early('2026-12-15T06:30:00'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({ everExported: true, lastVaultExportDate: '2026-12-14', unsavedChangesCount: 1 })) } });
  await sleep(550); b.w.openNotificationCenterModal(); await sleep(40);
  ok(/มีรายการใหม่ 1 รายการ ยังไม่ได้สำรอง/.test(bkTitles(b)), '1 new entry, 06:30: reminder shown (no 08:00 wait): ' + bkTitles(b));
  ok(/`backup_\$\{todayStr\}`/.test(html), 'one key per day: a reminder read today comes back tomorrow');
  const saved = bb => JSON.parse(bb.w.localStorage.getItem('jamnian_v5_clean') || 'null') || {};
  ok(saved(b).backupRemindDay === '2026-12-15' && saved(b).backupRemindDue === true, 'decided at the first open and kept: ' + saved(b).backupRemindDay);
  // 1.77: only once a day. Backed up with nothing new at the first open: new entries later that day bring nothing
  const addEntry = async bb => {
    const inp = bb.d.getElementById('chatInput');
    inp.value = 'ข้าว 30'; inp.dispatchEvent(new bb.w.Event('input', { bubbles: true }));
    bb.d.getElementById('chatEntryForm').dispatchEvent(new bb.w.Event('submit', { bubbles: true, cancelable: true }));
    await sleep(300);
  };
  b = await open(base({ everExported: true, lastVaultExportDate: '2026-12-14', unsavedChangesCount: 0 }));
  await addEntry(b); await addEntry(b);
  b.w.openNotificationCenterModal(); await sleep(40);
  ok(saved(b).unsavedChangesCount >= 2 && !/สำรอง/.test(bkTitles(b)), 'entries added after the first open: no reminder today: ' + saved(b).unsavedChangesCount + ' ' + bkTitles(b));
  // the next day's first open: the 2 entries are not backed up, so the reminder comes
  b = await open(base({ everExported: true, lastVaultExportDate: '2026-12-14', unsavedChangesCount: 2, backupRemindDay: '2026-12-14', backupRemindDue: false }));
  b.w.openNotificationCenterModal(); await sleep(40);
  ok(/มีรายการใหม่ 2 รายการ ยังไม่ได้สำรอง/.test(bkTitles(b)), 'next day, first open: reminder: ' + bkTitles(b));
  // decided earlier today with nothing to say: reopening later the same day still brings nothing
  b = await open(base({ everExported: true, lastVaultExportDate: '2026-12-14', unsavedChangesCount: 5, backupRemindDay: '2026-12-15', backupRemindDue: false }));
  b.w.openNotificationCenterModal(); await sleep(40);
  ok(!/สำรอง/.test(bkTitles(b)), 'reopened the same day: still no reminder: ' + bkTitles(b));
  ok(!/alertMessages\.push\(`💾/.test(html), 'Home banner has no backup reminder');
  // backing up clears it until tomorrow
  ok(/state\.lastVaultExportDate = todayStr;\s*state\.backupRemindDay = todayStr; state\.backupRemindDue = false;/.test(html), 'backup clears the reminder for the rest of the day');
  b = await open(base({ everExported: true, lastVaultExportDate: '2026-12-15', unsavedChangesCount: 0 }));
  b.w.openNotificationCenterModal(); await sleep(40);
  ok(!/สำรอง/.test(bkTitles(b)), 'backed up, nothing new: no reminder: ' + bkTitles(b));
  b = await open(base({ everExported: false, lastVaultExportDate: '', unsavedChangesCount: 1 }));
  b.w.openNotificationCenterModal(); await sleep(40);
  ok(/ยังไม่เคยสำรองข้อมูลเลย/.test(bkTitles(b)), 'never backed up, 1 entry: reminder shown: ' + bkTitles(b));
  // 1.78: the Excel card's line in Reports shows only Excel / CSV results and hides itself after 10 s
  ok(!/showPortabilityNotice\('(สำรอง|ยกเลิกแล้ว ยังไม่ได้สำรอง|ไฟล์ใหญ่เกินไป|รูปแบบไฟล์ฐานข้อมูล|ไม่สามารถอ่านไฟล์ JSON)/.test(html) && !/showPortabilityNotice\(msg/.test(html), 'backup / restore messages no longer go to the Excel card');
  ok(/portabilityHideTimer = setTimeout\([^\n]+, 10000\)/.test(html), 'the Excel card line hides itself after 10 seconds');
  ok(/showPortabilityNotice\(tr\(`ส่งออก Excel แล้ว/.test(html), 'Excel results still shown on the card (bugfix.js checks the cancel message)');
  // English
  b = await open(base({ lang: 'en', everExported: true, lastVaultExportDate: '2026-11-01', unsavedChangesCount: 12 }));
  b.w.openNotificationCenterModal(); await sleep(60);
  ok([...b.d.querySelectorAll('#notificationListContainer [data-n-act]')].some(x => T(x) === 'Open Backup'), 'English button: Open Backup');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v174: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack || e); process.exit(2); });
}

// ==================== part: round42 (was round42.js) ====================
async function part_round42() {
// JamNian dev tool (not needed on the phone). Round 42: no Google Drive; morning backup reminder (8:00) that goes away
// once backed up; tap outside the edit window to cancel; "More options" hidden in simple mode; on/off switch with a word.
// Usage: node round42.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true }));
function freeze(iso, hour) { return w => { const Real = w.Date; const F = new Real(iso + 'T' + hour + ':00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const tx = (id, date) => ({ id, date, note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true, firstBackupTipShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [tx('a', '2026-12-14')], favorites: [], unsavedChangesCount: 3, everExported: true, lastVaultExportDate: '2026-12-12' }, o);
async function open(state, hour, extra, beforeParse) {
  const b = boot(FILE, { beforeParse: w => { freeze('2026-12-15', hour || '10:00')(w); if (beforeParse) beforeParse(w); }, storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra || {}) });
  await sleep(600);
  return b;
}
const shown = d => { const c = d.getElementById('homeBackupCard'); return !!c && c.style.display === 'flex'; };

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  // ---------- 1. no Google Drive ----------
  ok(!/Google Drive/.test(html.replace(/Google Drive backup was removed|\/Google Drive\/\.test/g, '')) && !/accounts\.google\.com|googleapis\.com\/upload/.test(html), 'no Google Drive backup left');
  let b = await open(base({ drive: { connected: true, lastAt: 5 } }));
  let { w, d } = b;
  ok(!d.getElementById('driveCard') && !d.getElementById('wizardDriveRestoreBtn') && !('drive' in st(w)), 'no Drive card or button; old Drive data dropped');

  // ---------- 2. History: no "back up in Settings" line ----------
  ok(!/สำรองหรือกู้คืนข้อมูลได้ที่/.test(T(d.getElementById('screen-list'))), 'History: backup hint removed');

  // ---------- 3. 1.74: the home backup card is gone (backup reminders are in จำเนียรบอก, tested in v174.js) ----------
  ok(!shown(d) && !/สำรองข้อมูลแล้วหรือยัง/.test(T(d.getElementById('screen-chat'))), 'no backup card on Home');
  b = await open(base({ everExported: false, lastVaultExportDate: '' }));
  ok(!shown(b.d), 'never backed up: still no card on Home');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 4. edit window: tap outside = cancel ----------
  b = await open(base({}));
  ({ w, d } = b);
  w.openEditModal('a'); await sleep(40);
  const modal = d.getElementById('editModal');
  ok(modal.style.display === 'flex', 'edit window open');
  d.getElementById('editTxNote').value = 'changed';
  fire(w, modal.firstElementChild, 'pointerdown'); modal.firstElementChild.click(); await sleep(20);
  ok(modal.style.display === 'flex', 'tap inside the window: stays open');
  fire(w, modal, 'pointerdown'); modal.click(); await sleep(20);
  ok(modal.style.display === 'none' && st(w).transactions[0].note === 'ข้าว', 'tap outside: closed, nothing saved');
  w.openEditModal('a'); await sleep(40);
  fire(w, modal.firstElementChild, 'pointerdown'); modal.click(); await sleep(20);
  ok(modal.style.display === 'flex', 'touch starts inside and ends outside: stays open');
  w.closeEditModal();

  // ---------- 5. simple mode hides "More options" ----------
  b = await open(base({ simpleMode: true }), '10:00', { jamnian_simple_v1: '1' });
  ({ w, d } = b);
  const adv = d.getElementById('chatAdvancedDetails');
  ok(adv.classList.contains('adv-only') && d.body.classList.contains('simple-mode') && /body\.simple-mode \.adv-only \{ display: none !important; \}/.test(html), 'simple mode: "More options" is hidden, not just folded');
  ok(d.getElementById('entryDateInput').value === '2026-12-15', 'simple mode: date set to today');
  b = await open(base({ simpleMode: false }));
  ok(!b.d.body.classList.contains('simple-mode') && b.d.getElementById('chatAdvancedDetails').open, 'normal mode: "More options" shown');

  // ---------- 6. switch with a word ----------
  ok(b.d.querySelectorAll('.jn-switch').length >= 2 && b.d.getElementById('simpleModeToggle').nextElementSibling.classList.contains('jn-switch'), 'simple mode uses the new switch');
  ok(/\.jn-switch::before \{ content: 'ปิด';/.test(html) && /input:checked \+ \.jn-switch::before \{ content: 'เปิด';/.test(html) && /html\[lang="en"\] \.jn-switch::before \{ content: 'OFF'; \}/.test(html) && /html\[lang="en"\] input:checked \+ \.jn-switch::before \{ content: 'ON'; \}/.test(html), 'switch says ปิด/เปิด (OFF/ON)');
  ok(/input:checked \+ \.jn-switch \{ background: #C59B47; \}/.test(html) && /html\.theme-dark input:checked \+ \.jn-switch \{ background: #D4AF37; \}/.test(html), 'on = gold, also in dark mode');
  ok(!/peer-checked:bg-gold/.test(html), 'old switch style gone');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log(`round42: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
}

// ==================== part: v151 (was v151.js) ====================
async function part_v151() {
// JamNian dev tool (not needed on the phone). Version 1.51: the install card warns that Safari may delete the data when
// the app is not on the home screen, shows Chrome steps on Android, and "ซ่อน" hides it for 7 days only;
// the home backup card says how many days without a backup once it is more than 7 (at any hour). Usage: node v151.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
function setup(iso, hour, ua) {
  return w => {
    const Real = w.Date; const F = new Real(iso + 'T' + String(hour).padStart(2, '0') + ':00:00').getTime();
    w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } };
    if (ua) Object.defineProperty(w.navigator, 'userAgent', { get: () => ua, configurable: true });
  };
}
const tx = n => Array.from({ length: n }, (_, i) => ({ id: 't' + i, date: '2026-12-1' + (i % 5), type: 'expense', amount: 50, currency: 'THB', tagId: 'food', note: 'ข้าว', accountId: 'main' }));
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [] }, o);
async function open(state, iso, hour, ua, extra) {
  const b = boot(FILE, Object.assign({ beforeParse: setup(iso, hour, ua), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } }, extra || {}));
  await sleep(600);
  return b;
}
const shown = el => !!el && el.style.display !== 'none';

await (async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 51), 'APP_VERSION >= 1.51: ' + v);

  // ---------- iPhone Safari, not installed ----------
  let b = await open(base({}), '2026-12-15', 10, IOS);
  let { w, d } = b;
  const card = () => d.getElementById('installHelpCard');
  ok(shown(card()), 'install card shown in iPhone Safari');
  ok(shown(d.getElementById('installHelpSafari')) && !shown(d.getElementById('installHelpAndroid')), 'iPhone steps, not Android steps');
  ok(/Safari อาจลบข้อมูลทั้งหมดทิ้ง/.test(T(d.getElementById('installHelpRisk'))), 'data-loss warning: ' + T(d.getElementById('installHelpRisk')));
  d.getElementById('installHelpHideBtn').click();
  await sleep(50);
  ok(!shown(card()), 'hidden after ซ่อน');
  ok(st(w).installHelpHiddenOn === '2026-12-15', 'hidden date saved: ' + st(w).installHelpHiddenOn);
  const hiddenState = st(w);
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // 6 days later: still hidden; 7 days later: back
  b = await open(hiddenState, '2026-12-21', 10, IOS); d = b.d;
  ok(!shown(d.getElementById('installHelpCard')), 'still hidden 6 days later');
  b = await open(hiddenState, '2026-12-22', 10, IOS); d = b.d;
  ok(shown(d.getElementById('installHelpCard')), 'back 7 days later');

  // an old "hidden for good" setting now counts from the first open after the update
  b = await open(base({ installHelpHidden: true }), '2026-12-15', 10, IOS); ({ w, d } = b);
  ok(!shown(d.getElementById('installHelpCard')), 'old hidden setting: hidden on the first day');
  ok(st(w).installHelpHiddenOn === '2026-12-15' && st(w).installHelpHidden === false, 'old setting turned into a date: ' + st(w).installHelpHiddenOn);

  // ---------- Android Chrome ----------
  b = await open(base({}), '2026-12-15', 10, ANDROID); d = b.d;
  ok(shown(d.getElementById('installHelpCard')) && shown(d.getElementById('installHelpAndroid')) && !shown(d.getElementById('installHelpSafari')), 'Android shows Chrome steps');
  ok(/ติดตั้งแอป/.test(T(d.getElementById('installHelpAndroid'))), 'Android text: ' + T(d.getElementById('installHelpAndroid')));

  // ---------- English ----------
  b = await open(base({ lang: 'en' }), '2026-12-15', 10, IOS, { storage: { jamnian_wizard_v5_done: 'true', jamnian_lang_v1: 'en', jamnian_v5_clean: JSON.stringify(base({ lang: 'en' })) } }); d = b.d;
  await sleep(300);
  ok(/Safari may delete all the data/.test(T(d.getElementById('installHelpRisk'))), 'English warning: ' + T(d.getElementById('installHelpRisk')));

  // ---------- computer: no card ----------
  b = await open(base({}), '2026-12-15', 10, null); d = b.d;
  ok(!shown(d.getElementById('installHelpCard')), 'no install card on a computer');

  // ---------- backup card ----------
  const bk = o => base(Object.assign({ transactions: tx(6), everExported: true, unsavedChangesCount: 6 }, o));
  // 1.74: the home backup card is gone; backup reminders are in จำเนียรบอก (see v174.js)
  b = await open(bk({ lastVaultExportDate: '2026-12-05' }), '2026-12-15', 6, null); d = b.d;
  ok(!d.getElementById('homeBackupCard') && !/สำรองข้อมูลแล้วหรือยัง|ไม่ได้สำรองข้อมูลมา/.test(T(d.getElementById('screen-chat'))), '10 days without backup: no reminder card on Home');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v151: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
}

require('./suite').runSuite('notify_holidays', [
  { name: 'notify', run: part_notify, weight: 36 },
  { name: 'holidays', run: part_holidays, weight: 25 },
  { name: 'holidays_menu', run: part_holidays_menu, weight: 3 },
  { name: 'v165', run: part_v165, weight: 33 },
  { name: 'v173', run: part_v173, weight: 14 },
  { name: 'v174', run: part_v174, weight: 13 },
  { name: 'round42', run: part_round42, weight: 7 },
  { name: 'v151', run: part_v151, weight: 10 }
]);
