// JamNian dev tool (not needed on the phone). Version 1.65:
//  1. bank holiday sync is automatic, once a day (no on/off switch), with "ซิงก์ล่าสุด" and a retry note
//  2. Settings -> holidays: list of this year (rest) and next year, own holidays marked
//  3. the "ย้อนกลับข้อมูล" (safety snapshot) feature is gone
//  4. About: the English maker name is one line   5. category rows are one line, tap the name to open   6. gauge colours g1..g5
// Usage: node v165.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..') : 'd:/JamNian';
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

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 65), 'APP_VERSION >= 1.65: ' + v);
  const appCss = fs.readFileSync(path.join(ROOT, 'src', 'css', 'app.css'), 'utf8');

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
