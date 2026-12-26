// JamNian dev tool (not needed on the phone). Version 1.80: time of day on entries.
// - an entry logged today keeps the time it is saved (tx.time 'HH:MM'); a back-dated one keeps only a period the user picks (tx.period m/n/e)
// - the history row shows "🌄 08:15" (time) or "🌃" (period only) under the date; old entries show nothing
// - the edit window can set a time, only a period, or nothing; moving an entry to another day turns its time into a period
// - Reports: spending by time of day and by day of the week; Excel has a Time column; a restore drops invalid values
// - a user manual inside the app (Settings → คู่มือการใช้งาน), Thai and English
// - 1.82: quick button keeps the picked period, English labels, CSV time column, manual closes on lock, old home backup code gone
// Usage: node v180.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null') || {};
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso).getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, amount, o) => Object.assign({ id, date, note: 'ข้าว', amount, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o || {});
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  vaultInitialized: true, planTabHintShown: true, firstBackupTipShown: true, everExported: true, unsavedChangesCount: 0, backupRemindDay: '2026-12-15', backupRemindDue: false,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [], recurring: [] }, o);
async function open(state, now) {
  const b = boot(FILE, { beforeParse: freeze(now || '2026-12-15T14:35:00'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, state.lang === 'en' ? { jamnian_lang_v1: 'en' } : {}) });
  await sleep(550);
  const pp = b.d.getElementById('paycheckPromptModal'); if (pp) pp.style.display = 'none';
  return b;
}
async function enter(b, text) {
  const inp = b.d.getElementById('chatInput');
  inp.value = text; fire(b.w, inp, 'input'); await sleep(30);
}
async function submit(b) { fire(b.w, b.d.getElementById('chatEntryForm'), 'submit'); await sleep(120); }
const chips = b => [...b.d.querySelectorAll('#periodChips [data-period]')];
const rowsOf = b => [...b.d.querySelectorAll('#transactionTableBody tr')];

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  ok((m => !!m && (Number(m[1]) > 1 || Number(m[2]) >= 80))(html.match(/var APP_VERSION = '(\d+)\.(\d+)'/)), 'APP_VERSION >= 1.80');

  // ---------- 1. logged today: the time it is saved ----------
  let b = await open(base({}));
  await enter(b, 'กาแฟ 65');
  ok(b.d.getElementById('periodChips').style.display === 'none', 'today: no period buttons');
  await submit(b);
  let t = st(b.w).transactions[0] || {};
  ok(t.note === 'กาแฟ' && t.time === '14:35' && !t.period, 'live entry gets the time now: ' + JSON.stringify(t));

  // ---------- 2. back-dated with a word: optional period buttons ----------
  b = await open(base({}));
  await enter(b, 'เมื่อวาน ข้าว 50');
  ok(b.d.getElementById('periodChips').style.display !== 'none' && chips(b).map(x => T(x)).join('|') === '🌄 เช้า|☀️ เที่ยง|🌃 เย็น–ค่ำ', 'yesterday: 3 period buttons: ' + chips(b).map(x => T(x)).join('|'));
  ok(chips(b).every(x => x.getAttribute('aria-pressed') === 'false'), 'no period is chosen by default');
  chips(b)[2].click(); await sleep(20);
  ok(chips(b)[2].getAttribute('aria-pressed') === 'true' && chips(b)[0].getAttribute('aria-pressed') === 'false', 'tap: evening-night chosen');
  chips(b)[2].click(); await sleep(20);
  ok(chips(b)[2].getAttribute('aria-pressed') === 'false', 'tap again: back to none');
  chips(b)[2].click(); await sleep(20);
  await submit(b);
  t = st(b.w).transactions[0] || {};
  ok(t.date === '2026-12-14' && t.period === 'e' && !t.time, 'back-dated with a period: ' + JSON.stringify(t));
  ok(b.d.getElementById('periodChips').style.display === 'none', 'after saving the buttons are gone');
  // not chosen: neither field
  await enter(b, 'เมื่อวานซืน น้ำ 20'); await submit(b);
  t = st(b.w).transactions[0] || {};
  ok(t.date === '2026-12-13' && !t.period && !t.time, 'back-dated without a choice has no time or period: ' + JSON.stringify(t));

  // ---------- 3. back-dated with the date field ----------
  b = await open(base({}));
  const dateIn = b.d.getElementById('entryDateInput');
  dateIn.value = '2026-12-10'; fire(b.w, dateIn, 'change'); await sleep(30);
  ok(b.d.getElementById('periodChips').style.display !== 'none' && chips(b).length === 3, 'another date in the date field shows the buttons');
  await enter(b, 'ข้าว 40');
  chips(b)[1].click(); await sleep(20);
  await submit(b);
  t = st(b.w).transactions[0] || {};
  ok(t.date === '2026-12-10' && t.period === 'n' && !t.time, 'date field + noon: ' + JSON.stringify(t));
  await enter(b, 'ข้าว 45');
  ok(chips(b).length === 3 && chips(b).every(x => x.getAttribute('aria-pressed') === 'false'), 'the choice is cleared after each save');
  dateIn.value = '2026-12-15'; fire(b.w, dateIn, 'change'); await sleep(30);
  ok(b.d.getElementById('periodChips').style.display === 'none', 'date back to today: buttons hidden');

  // ---------- 4. several lines: today gets the time, the back-dated line the period ----------
  b = await open(base({}));
  await enter(b, 'ข้าว 30\nเมื่อวาน กาแฟ 40');
  chips(b)[0].click(); await sleep(20);
  await submit(b);
  const ts = st(b.w).transactions;
  const today = ts.find(x => x.amount === 30) || {}, yest = ts.find(x => x.amount === 40) || {};
  ok(today.time === '14:35' && !today.period && yest.date === '2026-12-14' && yest.period === 'm' && !yest.time, 'batch: ' + JSON.stringify([today.time, today.period, yest.date, yest.period, yest.time]));

  // ---------- 5. the history row ----------
  b = await open(base({ transactions: [tx('a1', '2026-12-15', 10, { note: 'AAA', time: '08:15' }), tx('a2', '2026-12-15', 20, { note: 'BBB', period: 'e' }), tx('a3', '2026-12-15', 30, { note: 'CCC' }), tx('a4', '2026-12-15', 40, { note: 'DDD', time: '23:59' })] }));
  b.w.switchScreen('screen-list'); await sleep(40);
  b.d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(60);
  const row = n => rowsOf(b).find(r => new RegExp(n).test(r.textContent));
  const badge = n => { const r = row(n); const e = r && r.querySelector('[data-time-badge]'); return e ? T(e) : null; };
  ok(badge('AAA') === '🌄 08:15', 'time: ' + badge('AAA'));
  ok(badge('BBB') === '🌃', 'period only: icon alone: ' + badge('BBB'));
  ok(badge('CCC') === null && T(row('CCC').querySelector('td')) === '15 ธ.ค.', 'old entry: nothing added under the date: ' + T(row('CCC').querySelector('td')));
  ok(badge('DDD') === '🌃 23:59', '23:59 is evening-night: ' + badge('DDD'));
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // period boundaries
  const edges = { '04:59': '🌃', '05:00': '🌄', '10:59': '🌄', '11:00': '☀️', '15:59': '☀️', '16:00': '🌃' };
  b = await open(base({ transactions: Object.keys(edges).map((k, i) => tx('e' + i, '2026-12-15', 1 + i, { note: 'E' + i, time: k })) }));
  b.w.switchScreen('screen-list'); await sleep(40);
  b.d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(60);
  Object.keys(edges).forEach((k, i) => {
    const r = rowsOf(b).find(x => new RegExp('E' + i + '\\b').test(x.textContent));
    const e = r && r.querySelector('[data-time-badge]');
    ok(e && T(e) === edges[k] + ' ' + k, 'boundary ' + k + ' -> ' + edges[k] + ': ' + (e ? T(e) : 'none'));
  });

  // ---------- 6. edit window ----------
  b = await open(base({ transactions: [tx('x1', '2026-12-15', 100, { note: 'XXX', time: '09:30' }), tx('x2', '2026-12-14', 200, { note: 'YYY', period: 'n' }), tx('x3', '2026-12-13', 300, { note: 'ZZZ' })] }));
  const d = b.d, w = b.w;
  const saveEdit = async () => { fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(40); const ok1 = d.getElementById('actionConfirmOkBtn'); if (d.getElementById('actionConfirmModal').style.display === 'flex') { ok1.click(); await sleep(60); } };
  const editChips = () => [...d.querySelectorAll('#editTxPeriodChips [data-period]')];
  w.openEditModal('x1');
  ok(d.getElementById('editTxTime').value === '09:30' && editChips().map(x => x.getAttribute('aria-pressed')).join() === 'true,false,false', 'exact time shown, its period lit: ' + d.getElementById('editTxTime').value);
  await saveEdit();
  ok(d.getElementById('actionConfirmModal').style.display !== 'flex' && st(w).transactions.find(x => x.id === 'x1').time === '09:30', 'no change: nothing to confirm');
  w.openEditModal('x1');
  d.getElementById('editTxTime').value = '13:05'; fire(w, d.getElementById('editTxTime'), 'input'); await sleep(20);
  ok(editChips().map(x => x.getAttribute('aria-pressed')).join() === 'false,true,false', 'typing a time lights its period');
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(40);
  ok(/เวลา: 🌄 09:30 → ☀️ 13:05/.test(T(d.getElementById('actionConfirmModal'))), 'confirm shows the change: ' + T(d.getElementById('actionConfirmModal')).slice(0, 160));
  d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  ok(st(w).transactions.find(x => x.id === 'x1').time === '13:05', 'time saved');
  // tap a period: only the period stays
  w.openEditModal('x1');
  editChips()[2].click(); await sleep(20);
  ok(d.getElementById('editTxTime').value === '', 'tapping a period clears the exact time');
  await saveEdit();
  let x1 = st(w).transactions.find(x => x.id === 'x1');
  ok(x1.period === 'e' && !x1.time, 'period only saved: ' + JSON.stringify([x1.time, x1.period]));
  // none
  w.openEditModal('x1');
  d.getElementById('editTxTimeClear').click(); await sleep(20);
  await saveEdit();
  x1 = st(w).transactions.find(x => x.id === 'x1');
  ok(!x1.period && !x1.time, 'cleared with "ไม่ระบุ": ' + JSON.stringify([x1.time, x1.period]));
  // add to an old entry
  w.openEditModal('x3');
  d.getElementById('editTxTime').value = '07:45'; fire(w, d.getElementById('editTxTime'), 'input'); await sleep(20);
  await saveEdit();
  ok(st(w).transactions.find(x => x.id === 'x3').time === '07:45', 'time added to an old entry');
  // period-only entry opens with its period lit and no time
  w.openEditModal('x2');
  ok(d.getElementById('editTxTime').value === '' && editChips().map(x => x.getAttribute('aria-pressed')).join() === 'false,true,false', 'period-only entry opens with its period lit');
  w.closeEditModal();
  // moving an entry to another day turns the time into a period
  w.openEditModal('x3');
  d.getElementById('editTxDate').value = '2026-12-01'; fire(w, d.getElementById('editTxDate'), 'change'); await sleep(20);
  ok(d.getElementById('editTxTime').value === '' && editChips().map(x => x.getAttribute('aria-pressed')).join() === 'true,false,false', 'new date: exact time dropped, period kept');
  await saveEdit();
  const x3 = st(w).transactions.find(x => x.id === 'x3');
  ok(x3.date === '2026-12-01' && x3.period === 'm' && !x3.time, 'saved on the new day with the period only: ' + JSON.stringify([x3.date, x3.time, x3.period]));
  // undo brings the old values back
  const undo = d.getElementById('toastActionBtn');
  if (undo) { undo.click(); await sleep(40); }
  const x3u = st(w).transactions.find(x => x.id === 'x3');
  ok(x3u.date === '2026-12-13' && x3u.time === '07:45', 'undo restores the day and the time: ' + JSON.stringify([x3u.date, x3u.time]));
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // ---------- 7. loading / restoring: only valid values survive ----------
  b = await open(base({ transactions: [
    tx('s1', '2026-12-15', 1, { time: '08:05' }), tx('s2', '2026-12-15', 2, { time: '25:61' }), tx('s3', '2026-12-15', 3, { period: 'm' }),
    tx('s4', '2026-12-15', 4, { period: 'x' }), tx('s5', '2026-12-15', 5, { time: '07:00', period: 'e' }), tx('s6', '2026-12-15', 6, { time: 730 }),
    tx('s7', '2026-12-15', 7, { time: '7:30' }), tx('s8', '2026-12-15', 8, { time: '<b>9</b>', period: {} })] }));
  await enter(b, 'ข้าว 9'); await submit(b);
  const sv = id => st(b.w).transactions.find(x => x.id === id) || {};
  ok(sv('s1').time === '08:05' && sv('s3').period === 'm', 'valid values kept');
  ok(!('time' in sv('s2')) && !('period' in sv('s4')) && !('time' in sv('s6')) && !('time' in sv('s7')) && !('time' in sv('s8')) && !('period' in sv('s8')), 'invalid values dropped: ' + JSON.stringify([sv('s2'), sv('s4'), sv('s6'), sv('s7'), sv('s8')].map(x => [x.time, x.period])));
  ok(sv('s5').time === '07:00' && !('period' in sv('s5')), 'time and period together: the time wins');

  // ---------- 8. Reports: time of day and day of the week ----------
  b = await open(base({ transactions: [
    tx('r1', '2026-12-15', 100, { time: '08:00' }), tx('r2', '2026-12-15', 50, { time: '12:00' }), tx('r3', '2026-12-14', 70, { period: 'e' }),
    tx('r4', '2026-12-14', 30), tx('r5', '2026-12-13', 500, { tagId: 'savings', tagName: '🐷 เงินออมและเงินเก็บ', time: '09:00' })] }));
  b.w.switchScreen('screen-reports'); await sleep(120);
  const note = T(b.d.getElementById('timeChartNote'));
  ok(/คำนวณจาก 3 จาก 4 รายการ ที่มีเวลาหรือช่วง/.test(note), 'note counts spending with a time or period (savings left out): ' + note);
  ok(!!b.d.getElementById('timeChartCanvas') && !!b.d.getElementById('weekdayChartCanvas') && /ตามช่วงเวลาของวัน/.test(T(b.d.getElementById('timeChartTitle'))) && /ตามวันในสัปดาห์/.test(T(b.d.getElementById('weekdayChartTitle'))), 'both charts and titles are there');
  b = await open(base({ transactions: [tx('r9', '2026-12-15', 10)] }));
  b.w.switchScreen('screen-reports'); await sleep(120);
  ok(/ยังไม่มีรายการที่ระบุเวลา/.test(T(b.d.getElementById('timeChartNote'))), 'no entry with a time: a hint instead of a chart: ' + T(b.d.getElementById('timeChartNote')));
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));

  // ---------- 9. English ----------
  b = await open(base({ lang: 'en' }));
  await enter(b, 'yesterday coffee 40');
  ok(chips(b).map(x => T(x)).join('|') === '🌄 Morning|☀️ Noon|🌃 Evening–Night' && /Time of day \(optional\)/.test(T(b.d.getElementById('periodChips'))), 'English buttons: ' + chips(b).map(x => T(x)).join('|'));
  ok(!/[ก-๛]/.test(T(b.d.getElementById('periodChips'))), 'no Thai left in the buttons');
  await submit(b);
  b = await open(base({ lang: 'en', transactions: [tx('n1', '2026-12-15', 10, { time: '09:30' })] }));
  b.w.openEditModal('n1');
  ok(T(b.d.querySelector('label[for="editTxTime"]')) === 'Time' && T(b.d.getElementById('editTxTimeClear')) === 'Not set' && /Morning/.test(T(b.d.getElementById('editTxPeriodChips'))), 'English edit window: ' + T(b.d.getElementById('editTxTimeGroup')));
  b.d.getElementById('editTxTime').value = '14:00'; fire(b.w, b.d.getElementById('editTxTime'), 'input'); await sleep(20);
  fire(b.w, b.d.getElementById('editTxForm'), 'submit'); await sleep(40);
  ok(/Time: 🌄 09:30 → ☀️ 14:00/.test(T(b.d.getElementById('actionConfirmModal'))), 'English change line: ' + T(b.d.getElementById('actionConfirmModal')).slice(0, 140));

  // ---------- 10. automatic entries carry no time ----------
  ok((html.match(/stampNewTx\(/g) || []).length === 9, 'stampNewTx: 1 definition + 8 user entry points (chat x4 incl. savings x2, quick buttons, receipt, 2.0 top-up button): ' + (html.match(/stampNewTx\(/g) || []).length);
  b = await open(base({ recurring: [{ id: 'rc1', title: 'ค่าเน็ต', amount: 599, dayOfMonth: 1, accountId: 'main', lastProcessedMonth: '2026-11' }] }), '2026-12-15T09:00:00');
  await sleep(300);
  const rec = (st(b.w).transactions || []).filter(x => /tx_rec_/.test(x.id));
  ok(rec.length >= 1 && rec.every(x => !x.time && !x.period), 'a monthly bill posted by the app has no time: ' + JSON.stringify(rec.map(x => [x.id, x.time, x.period])));

  // ---------- 11. user manual (Settings → คู่มือการใช้งาน) ----------
  b = await open(base({}));
  const sd = b.d;
  const mBtn = sd.getElementById('openManualBtn');
  const about = sd.querySelector('#screen-settings details[data-section="about"]');
  ok(!!mBtn && !!about && mBtn.nextElementSibling === about, 'menu row sits right before เกี่ยวกับแอป');
  ok(sd.querySelectorAll('#screen-settings details.settings-section').length === 10, '10 settings sections (the manual is a plain row; 2.0: + จำเนียรบอก)');
  ok(/'openManual'/.test(html) && /'closeManual'/.test(html), 'open / close are in the data-action allow-list');
  ok(sd.getElementById('manualScreen').style.display === 'none', 'manual hidden at start');
  mBtn.click(); await sleep(40);
  const ms = sd.getElementById('manualScreen');
  ok(ms.style.display === 'block', 'tap: manual opens');
  const secTitles = [...sd.querySelectorAll('#manualBody .man-sec h3')].map(T);
  ok(secTitles.length === 14 && /เริ่มต้นใช้งาน/.test(secTitles[0]) && /เลเวลและ EXP/.test(secTitles[5]) && /คำถามที่พบบ่อย/.test(secTitles[13]), 'Thai: 14 sections (2.0: levels added): ' + secTitles.join(' | '));
  ok(sd.querySelectorAll('#manualBody [data-man-jump]').length === 14, 'contents list has 14 links');
  ok(/คล่องตัว/.test(T(ms)) && /🌄/.test(T(ms)) && /จำเนียรบอก/.test(T(ms)) && /สำรองแล้ว ข้อมูลปลอดภัย/.test(T(ms)), 'manual covers moods, time of day, alerts and backup');
  ok(new RegExp('เวอร์ชัน ' + (html.match(/var APP_VERSION = '([\d.]+)'/) || [])[1]).test(T(ms)), 'shows the version');
  let jumped = '';
  sd.getElementById('man-backup').scrollIntoView = () => { jumped = 'backup'; };
  sd.querySelector('#manualBody [data-man-jump="backup"]').click(); await sleep(20);
  ok(jumped === 'backup', 'contents link jumps to its section');
  sd.getElementById('manualCloseBtn').click(); await sleep(20);
  ok(ms.style.display === 'none', 'กลับ closes the manual');
  ok(b.errors.length === 0, 'no errors (manual): ' + JSON.stringify(b.errors));
  b = await open(base({ lang: 'en' }));
  b.d.getElementById('openManualBtn').click(); await sleep(60);
  const enMs = b.d.getElementById('manualScreen');
  ok(T(b.d.getElementById('manualTitle')) === '📖 User manual' && T(b.d.getElementById('manualCloseBtn')) === '‹ Back' && /Getting started/.test(T(enMs)) && /Questions/.test(T(enMs)), 'English manual: ' + T(b.d.getElementById('manualTitle')));
  const thaiLeft = (T(enMs).replace(/฿/g, '').match(/[ก-๛][^ ]*/g) || []);
  ok(thaiLeft.length === 0, 'no Thai left in the English manual: ' + thaiLeft.slice(0, 5).join(' '));
  ok(T(b.d.getElementById('openManualBtn')).includes('User manual'), 'menu row in English: ' + T(b.d.getElementById('openManualBtn')));

  // ---------- 12. 1.82 fixes ----------
  // a quick button for today does not take the period picked for the typed back-dated entry
  b = await open(base({ favorites: [{ id: 'f1', title: 'กาแฟ', amount: 65 }], showFavorites: true }));
  await enter(b, 'เมื่อวาน ข้าว 50');
  chips(b)[0].click(); await sleep(20);
  const fav = b.d.querySelector('.favorite-action-btn');
  ok(!!fav, 'quick button there');
  if (fav) { fav.click(); await sleep(80); }
  const favTx = st(b.w).transactions.find(x => x.note === 'กาแฟ') || {};
  ok(favTx.time === '14:35' && !favTx.period, 'quick button today: gets the time: ' + JSON.stringify([favTx.time, favTx.period]));
  ok(chips(b).length === 3 && chips(b)[0].getAttribute('aria-pressed') === 'true', 'the picked period is still chosen');
  await submit(b);
  const yTx = st(b.w).transactions.find(x => x.note === 'ข้าว') || {};
  ok(yTx.date === '2026-12-14' && yTx.period === 'm', 'the typed back-dated entry still gets its period: ' + JSON.stringify([yTx.date, yTx.period]));
  // English: bill alert button and category names in the screen-reader labels
  b = await open(base({ lang: 'en', notifyPrefs: { paycheck: false }, recurring: [{ id: 'rc9', title: 'Internet', amount: 599, dayOfMonth: 16, accountId: 'main', lastProcessedMonth: '2026-11' }] }));
  b.w.openNotificationCenterModal(); await sleep(40);
  const nTxt = T(b.d.getElementById('notificationListContainer'));
  ok(/See monthly bills/.test(nTxt) && !/ดูบิลรายเดือน/.test(nTxt), 'English bill button: ' + nTxt.slice(0, 160));
  b.w.closeNotificationCenterModal();
  const labels = [...b.d.querySelectorAll('#tagListContainer [aria-label]')].map(x => x.getAttribute('aria-label'));
  ok(labels.length > 5 && labels.every(l => !/[ก-๛]/.test(l)), 'English category labels have no Thai: ' + labels.filter(l => /[ก-๛]/.test(l)).slice(0, 3).join(' | '));
  // the CSV fallback has a time column
  ok(/'เวลา \(Time\)'\]/.test(html) && /csvCell\(csvTime\(t\)\)/.test(html), 'CSV has a Time column');
  // the manual closes when the app locks
  ok(/pinPurpose === 'unlock' && typeof window\.closeManual === 'function'\) window\.closeManual\(\)/.test(html), 'a real lock closes the manual');
  ok(/#manualScreen \{ overscroll-behavior: contain; \}/.test(html), 'manual scroll does not move the page behind');
  ok(!/renderHomeBackupCard|BACKUP_REMIND_HOUR|oneTapSnapshotBtn|homeBackupStatus/.test(html), 'old home backup code removed');
  ok(b.errors.length === 0, 'no errors (1.82): ' + JSON.stringify(b.errors));

  // ---------- 13. 1.83: the phone's Back button ----------
  b = await open(base({ transactions: [tx('bk1', '2026-12-15', 10, { note: 'BACK' })] }));
  const hw = b.w, hd = b.d;
  const pop = async () => { hw.history.back(); await sleep(120); };
  // the salary prompt can open by itself shortly after start: Back would (rightly) close it first, so close it here
  await sleep(300); hw.closePaycheckPromptModal(); await sleep(60);
  const startLen = hw.history.length;
  hw.openManual(); await sleep(60);
  ok(hw.history.state && hw.history.state.jamnianBack === 1, 'opening the manual adds one back step');
  await pop();
  ok(hd.getElementById('manualScreen').style.display === 'none', 'Back closes the manual');
  ok(!(hw.history.state && hw.history.state.jamnianBack), 'and the extra step is used up');
  // two layers: Back closes the top one first
  hw.openEditModal('bk1'); await sleep(40);
  hw.deleteActiveTransaction(); await sleep(60);
  ok(hd.getElementById('actionConfirmModal').style.display === 'flex', 'confirm open over the edit window');
  await pop();
  ok(hd.getElementById('actionConfirmModal').style.display !== 'flex' && hd.getElementById('editModal').style.display === 'flex', 'Back closes the confirm, the edit window stays');
  ok(st(hw).transactions.some(x => x.id === 'bk1'), 'nothing was deleted');
  await pop();
  ok(hd.getElementById('editModal').style.display === 'none', 'Back again closes the edit window');
  // another tab: Back goes Home first
  hw.switchScreen('screen-settings'); await sleep(60);
  await pop();
  ok(hd.getElementById('screen-chat').classList.contains('active'), 'Back on Settings goes to Home');
  // closing with the pop-up's own button takes the extra step back (history does not grow)
  hw.openNotificationCenterModal(); await sleep(60);
  hw.closeNotificationCenterModal(); await sleep(150);
  ok(!(hw.history.state && hw.history.state.jamnianBack) && hw.history.length <= startLen + 4, 'closed by its button: no extra step left (length ' + hw.history.length + ')');
  ok(b.errors.length === 0, 'no errors (back): ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v180: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack || e); process.exit(2); });
