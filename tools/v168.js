// JamNian dev tool (not needed on the phone). Version 1.68: money correctness.
// B1: monthly bills post the months missed while the app was closed (up to 12 months back), and a bill added on its
//     due day is posted that same day. Opening again never posts twice.
// B2: one meaning of "รายจ่าย": savings is never counted as spending (charts, Reports list summary, chart series),
//     it is shown on its own and still comes off "คงเหลือสุทธิ" / "สุทธิ" (same as the salary card and Excel).
// Usage: node v168.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, note, amount, type, tagId, tagName) => ({ id, date, note, amount, type, tagId, tagName, tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [], recurring: [] }, o);
async function open(state, day) {
  const b = boot(FILE, { beforeParse: freeze(day || '2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(500);
  const pp = b.d.getElementById('paycheckPromptModal'); if (pp) pp.style.display = 'none';
  return b;
}
const bills = (s, id) => s.transactions.filter(t => /^\[บิลรายเดือน\]/.test(t.note) && t.note.includes(id)).map(t => t.date).sort();

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 68), 'APP_VERSION >= 1.68: ' + v);

  // ---------- B1: missed months are posted ----------
  const rec = (id, day, o) => Object.assign({ id, title: 'บิล' + id, amount: 100, accountId: 'main', dayOfMonth: day, lastProcessedMonth: '' }, o);
  let b = await open(base({ recurring: [
    rec('A', 5, { lastProcessedMonth: '2026-09' }),            // missed Oct, Nov, Dec
    rec('B', 20, { lastProcessedMonth: '2026-11' }),           // Dec 20 still ahead
    rec('C', 5),                                               // old record, no start date: this month only
    rec('D', 28, { startDate: '2026-11-25' }),                 // added 25 Nov, app closed until today
    rec('E', 31, { lastProcessedMonth: '2024-01' }),           // very old: 12 months at most, last day of short months
    rec('F', 10, { startDate: '2026-12-12' })                  // added after its day: starts next month
  ] }));
  let s = st(b.w);
  ok(bills(s, 'บิลA').join() === '2026-10-05,2026-11-05,2026-12-05', 'A: Oct, Nov, Dec posted: ' + bills(s, 'บิลA'));
  ok(bills(s, 'บิลB').length === 0 && s.recurring.find(r => r.id === 'B').lastProcessedMonth === '2026-11', 'B: not due yet: ' + bills(s, 'บิลB'));
  ok(bills(s, 'บิลC').join() === '2026-12-05', 'C: only this month: ' + bills(s, 'บิลC'));
  ok(bills(s, 'บิลD').join() === '2026-11-28', 'D: the missed 28 Nov posted, 28 Dec not yet: ' + bills(s, 'บิลD'));
  const e = bills(s, 'บิลE');
  // window = Jan..Dec 2026; 31 Dec is still ahead, so Jan..Nov; short months use their last day
  ok(e.length === 11 && e[0] === '2026-01-31' && e.includes('2026-02-28') && e.includes('2026-04-30') && e[10] === '2026-11-30', 'E: capped at 12 months back: ' + e.join(' '));
  ok(bills(s, 'บิลF').length === 0, 'F: added after its day, nothing this month');
  ok(s.recurring.every(r => /^2026-1[12]$/.test(r.lastProcessedMonth)), 'markers moved forward: ' + s.recurring.map(r => r.id + ':' + r.lastProcessedMonth).join(' '));
  ok(s.transactions.every((t, i, a) => i === 0 || a[i - 1].date >= t.date), 'entries sorted newest first');
  ok(b.errors.length === 0, 'no errors (backfill): ' + JSON.stringify(b.errors));
  // opening again posts nothing new
  const count1 = s.transactions.length;
  b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(s) } });
  await sleep(500);
  ok(st(b.w).transactions.length === count1, 'second open: no double posting: ' + count1 + ' -> ' + st(b.w).transactions.length);

  // ---------- B1: a bill added on its due day is posted now ----------
  b = await open(base({}));
  let { w, d } = b;
  d.getElementById('newRecurringTitle').value = 'ค่าเน็ตวันนี้';
  d.getElementById('newRecurringAmount').value = '599';
  d.getElementById('newRecurringDay').value = '15';
  fire(w, d.getElementById('addRecurringForm'), 'submit'); await sleep(80);
  s = st(w);
  ok(bills(s, 'ค่าเน็ตวันนี้').join() === '2026-12-15', 'due today: posted on adding: ' + bills(s, 'ค่าเน็ตวันนี้'));
  ok(s.recurring[0].startDate === '2026-12-15' && s.recurring[0].lastProcessedMonth === '2026-12', 'start date saved, month marked');
  d.getElementById('newRecurringTitle').value = 'ค่าไฟผ่านแล้ว';
  d.getElementById('newRecurringAmount').value = '800';
  d.getElementById('newRecurringDay').value = '3';
  fire(w, d.getElementById('addRecurringForm'), 'submit'); await sleep(80);
  d.getElementById('newRecurringTitle').value = 'ค่าน้ำอีกไม่กี่วัน';
  d.getElementById('newRecurringAmount').value = '150';
  d.getElementById('newRecurringDay').value = '20';
  fire(w, d.getElementById('addRecurringForm'), 'submit'); await sleep(80);
  s = st(w);
  ok(bills(s, 'ค่าไฟผ่านแล้ว').length === 0 && bills(s, 'ค่าน้ำอีกไม่กี่วัน').length === 0, 'day passed / still ahead: nothing posted now');
  ok(b.errors.length === 0, 'no errors (add bill): ' + JSON.stringify(b.errors));
  // the bill due on the 20th is posted when the app opens that day; the one on the 3rd waits for January
  b = boot(FILE, { beforeParse: freeze('2026-12-20'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(s) } });
  await sleep(500);
  s = st(b.w);
  ok(bills(s, 'ค่าน้ำอีกไม่กี่วัน').join() === '2026-12-20' && bills(s, 'ค่าไฟผ่านแล้ว').length === 0 && bills(s, 'ค่าเน็ตวันนี้').length === 1, '20 Dec: water bill posted once, others unchanged');
  b = boot(FILE, { beforeParse: freeze('2027-01-04'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(s) } });
  await sleep(500);
  s = st(b.w);
  ok(bills(s, 'ค่าไฟผ่านแล้ว').join() === '2027-01-03', 'January: the bill on the 3rd starts: ' + bills(s, 'ค่าไฟผ่านแล้ว'));

  // ---------- B2: savings is not spending ----------
  const TX = [
    tx('i1', '2026-12-15', 'เงินเดือน', 5000, 'income', 'salary', 'เงินเดือน'),
    tx('e1', '2026-12-15', 'ข้าว', 195, 'expense', 'food', 'อาหารและเครื่องดื่ม'),
    tx('s1', '2026-12-15', 'ออมเงิน', 1000, 'expense', 'savings', '🐷 เงินออมและเงินเก็บ')
  ];
  b = await open(base({ transactions: TX }));
  ({ w, d } = b);
  w.switchScreen('screen-reports'); await sleep(80);
  const kpi = T(d.getElementById('multiCurrencyKPIContainer'));
  ok(/รายจ่ายรวม ฿195\.00/.test(kpi), 'charts: spending without savings (was ฿1,195): ' + kpi);
  ok(/ออมได้ในช่วงนี้ ฿1,000\.00/.test(kpi), 'charts: savings on its own');
  ok(/คงเหลือสุทธิ ฿3,805\.00/.test(kpi), 'charts: net = income - spending - savings');
  ok(/รายจ่าย = 3\.9% ของรายรับ • ออม 20%/.test(kpi) || /รายจ่าย = 4% ของรายรับ • ออม 20%/.test(kpi), 'charts: share line: ' + kpi);
  w.switchScreen('screen-list'); await sleep(40);
  d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(60);
  const pills = T(d.getElementById('historySummaryPills'));
  ok(/จ่าย -฿195\.00/.test(pills) && /รับ \+฿5,000\.00/.test(pills) && /สุทธิ \+฿3,805\.00/.test(pills), 'list summary: spending without savings: ' + pills);
  ok(/🐷 ออม ฿1,000\.00/.test(pills), 'list summary: savings line');
  ok(b.errors.length === 0, 'no errors (B2): ' + JSON.stringify(b.errors));
  // no savings: no savings line
  b = await open(base({ transactions: TX.slice(0, 2) }));
  b.w.switchScreen('screen-list'); await sleep(40);
  b.d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(60);
  ok(!/ออม/.test(T(b.d.getElementById('historySummaryPills'))), 'no savings: no savings line');

  console.log((failN ? 'FAILED' : 'OK') + ' v168: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack || e); process.exit(2); });
