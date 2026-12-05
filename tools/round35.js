// JamNian dev tool (not needed on the phone). Stats quick ranges: the tapped button is always the one marked, even when two ranges cover the same days. Usage: node round35.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const base = (startDay, lang) => ({ schemaVersion: 9, savedAt: 1, lang, dateEra: 'en', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] });
async function open(today, startDay, lang) {
  const b = boot(FILE, { english: lang === 'en', beforeParse: freeze(today), storage: { jamnian_wizard_v5_done: 'true', jamnian_lang_v1: lang, jamnian_v5_clean: JSON.stringify(base(startDay, lang)) } });
  await sleep(500);
  b.w.switchScreen('screen-reports'); await sleep(80);
  return b;
}
const marked = d => [...d.querySelectorAll('[data-stats-range].active')].map(x => x.getAttribute('data-stats-range')).join();
async function tap(b, k) { b.d.querySelector(`[data-stats-range="${k}"]`).click(); await sleep(60); }

(async () => {
  // cycle starts on the 1st: "this cycle" and "this month" are the same days
  let b = await open('2026-12-15', 1, 'en');
  let d = b.d;
  ok(marked(d) === 'cycle', 'opens on this cycle: ' + marked(d));
  await tap(b, 'month');
  ok(marked(d) === 'month' && /^This month • /.test(T(d.getElementById('reportsPeriodBadge'))), 'tap This month: it is marked (same days as the cycle): ' + marked(d) + ' | ' + T(d.getElementById('reportsPeriodBadge')));
  await tap(b, 'cycle');
  ok(marked(d) === 'cycle', 'tap This cycle: marked again');
  await tap(b, 'year');
  ok(marked(d) === 'year' && d.getElementById('statsStartDate').value === '2026-01-01', 'tap This year');
  await tap(b, 'month');
  ok(marked(d) === 'month' && d.getElementById('statsStartDate').value === '2026-12-01' && d.getElementById('statsEndDate').value === '2026-12-15', 'tap This month again: 1–15 Dec');

  // January 1st: cycle, month and year are all the same day
  b = await open('2026-01-01', 1, 'en'); d = b.d;
  for (const k of ['year', 'month', 'cycle', 'month']) { await tap(b, k); ok(marked(d) === k, 'on 1 Jan, tap ' + k + ': marked ' + marked(d)); }

  // cycle on the 27th: ranges differ, every button works
  b = await open('2026-12-05', 27, 'en'); d = b.d;
  for (const k of ['month', 'prevcycle', 'year', 'cycle']) { await tap(b, k); ok(marked(d) === k, 'cycle day 27, tap ' + k + ': marked ' + marked(d)); }

  // typing your own dates that equal a range still marks a button; other dates mark none
  const s = d.getElementById('statsStartDate'), e = d.getElementById('statsEndDate');
  s.value = '2026-12-01'; e.value = '2026-12-05'; s.dispatchEvent(new b.w.Event('change', { bubbles: true })); await sleep(60);
  ok(marked(d) === 'month', 'own dates equal to this month: month marked');
  s.value = '2026-12-02'; s.dispatchEvent(new b.w.Event('change', { bubbles: true })); await sleep(60);
  ok(marked(d) === '', 'other dates: nothing marked');

  // Thai too
  b = await open('2026-12-15', 1, 'th'); d = b.d;
  await tap(b, 'month');
  ok(marked(d) === 'month' && /^เดือนนี้ • /.test(T(d.getElementById('reportsPeriodBadge'))), 'Thai: เดือนนี้ marked: ' + T(d.getElementById('reportsPeriodBadge')));
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  console.log(`round35: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
