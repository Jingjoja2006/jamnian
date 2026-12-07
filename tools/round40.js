// JamNian dev tool (not needed on the phone). Round 40: Face ID removed; date boxes show the app's short date. Usage: node round40.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'be', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 27, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(state, extra) {
  const b = boot(FILE, { thaiDates: true, beforeParse: freeze('2026-12-05'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra || {}) });
  await sleep(700);
  return b;
}
const label = (d, id) => { const i = d.getElementById(id); const l = i && i.parentElement && i.parentElement.querySelector('.date-label .dl-text'); return l ? l.textContent : null; };

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  // ---------- 1. Face ID is gone ----------
  ok(!/pinFaceBtn|faceIdToggle|faceIdRow|navigator\.credentials|faceOnLock/.test(html), 'no Face ID code or buttons left');
  let b = await open(base({ faceId: { credId: 'AbC_d-1234567890xyz', rpId: 'x', alg: -7, pubKey: '', since: '' } }));
  let { w, d } = b;
  ok(!('faceId' in st(w)), 'old backups with Face ID data: dropped on load');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 2. date boxes ----------
  w.switchScreen('screen-reports'); await sleep(150);
  const all = [...d.querySelectorAll('input[type="date"].input')];
  ok(all.length >= 10 && all.every(i => i.parentElement.classList.contains('date-wrap') && i.parentElement.querySelector('.date-label')), 'every date box has the app date on top: ' + all.length);
  ok(label(d, 'statsStartDate') === '27 พ.ย. 69' && label(d, 'statsEndDate') === '5 ธ.ค. 69', 'stats: short Thai dates: ' + label(d, 'statsStartDate') + ' / ' + label(d, 'statsEndDate'));
  d.querySelector('[data-stats-range="month"]').click(); await sleep(900);
  ok(label(d, 'statsStartDate') === '1 ธ.ค. 69', 'quick range: the shown date follows the box: ' + label(d, 'statsStartDate'));
  const s1 = d.getElementById('statsStartDate'); s1.value = '2026-11-10'; fire(w, s1, 'change'); await sleep(80);
  ok(label(d, 'statsStartDate') === '10 พ.ย. 69', 'picking a date: shown at once: ' + label(d, 'statsStartDate'));
  // (the birthday box was removed in 1.52 with the ID-card recovery; the empty holiday date box is used instead)
  ok(/^แตะเพื่อเลือกวันที่$/.test(label(d, 'newHolidayDate')) && d.getElementById('newHolidayDate').parentElement.querySelector('.date-label').classList.contains('is-empty'), 'empty box: "tap to pick a date" in grey');
  const bi = d.getElementById('newHolidayDate'); bi.value = '2026-12-31'; fire(w, bi, 'input'); await sleep(80);
  ok(label(d, 'newHolidayDate') === '31 ธ.ค. 69', 'holiday date: short Thai date: ' + label(d, 'newHolidayDate'));
  ok(/font-size: max\(16px, 1rem\) !important/.test(html), 'the box itself keeps 16px text (iPhone does not zoom in)');
  ok(d.getElementById('statsStartDate').value === '2026-11-10', 'the real value is unchanged');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // year style and English
  b = await open(base({ dateEra: 'ce' }));
  ok(label(b.d, 'statsEndDate') === '5 ธ.ค. 26', 'ค.ศ. setting: ' + label(b.d, 'statsEndDate'));
  b = await open(base({ lang: 'en', dateEra: 'en' }), { jamnian_lang_v1: 'en' });
  ok(label(b.d, 'statsEndDate') === '05-Dec-26' && /^Tap to pick a date$/.test(label(b.d, 'newHolidayDate')), 'English: ' + label(b.d, 'statsEndDate') + ' / ' + label(b.d, 'newHolidayDate'));
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));

  console.log(`round40: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
