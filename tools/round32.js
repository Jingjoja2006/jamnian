// JamNian dev tool (not needed on the phone). Simple mode on a new install; existing users keep their screen. Usage: node round32.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(storage) {
  const b = boot(FILE, { simple: true, thaiDates: true, beforeParse: freeze('2026-12-15'), storage });
  await sleep(500);
  return b;
}
const hidden = (w, el) => !!el && w.getComputedStyle(el).display === 'none';

(async () => {
  // ---------- 1. brand-new install: simple mode on ----------
  let b = await open({});
  let { w, d } = b;
  const tog = d.getElementById('simpleModeToggle');
  ok(d.body.classList.contains('simple-mode') && tog.checked, 'new install: simple mode on, switch ticked');
  ok(w.localStorage.getItem('jamnian_simple_v1') === '1', 'choice remembered: ' + w.localStorage.getItem('jamnian_simple_v1'));
  ok(hidden(w, d.getElementById('currencySubsection')) && hidden(w, d.querySelector('details[data-section="tags"]')), 'currencies and categories are hidden');
  ok(/ปิดเพื่อแสดงหมวดหมู่ สกุลเงิน และตัวเลือกขั้นสูง/.test(tog.closest('div.flex').textContent), 'switch explains what turning it off shows');
  ok(d.getElementById('setupWizard').style.display !== 'none', 'welcome screen still opens');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 2. untick = full screen, remembered ----------
  tog.checked = false; tog.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(60);
  ok(!d.body.classList.contains('simple-mode') && !hidden(w, d.getElementById('currencySubsection')), 'untick: categories and currencies shown');
  ok(w.localStorage.getItem('jamnian_simple_v1') === '0' && st(w).simpleMode === false, 'full screen saved (key and app data)');
  b = await open({ jamnian_simple_v1: '0' });
  ok(!b.d.body.classList.contains('simple-mode'), 'cleared data after choosing the full screen: stays full');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // ---------- 3. existing users ----------
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({})) });
  ok(!b.d.body.classList.contains('simple-mode') && b.w.localStorage.getItem('jamnian_simple_v1') === '0', 'old data without the setting: full screen as before');
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({ simpleMode: false })) });
  ok(!b.d.body.classList.contains('simple-mode'), 'saved full screen: full screen');
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({ simpleMode: true })) });
  ok(b.d.body.classList.contains('simple-mode') && b.d.getElementById('simpleModeToggle').checked, 'saved simple mode: simple mode');

  // ---------- 4. English text ----------
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({ lang: 'en', simpleMode: true })) });
  ({ w, d } = b);
  const row = d.getElementById('simpleModeToggle').closest('div.flex').textContent.replace(/\s+/g, ' ');
  ok(/Turn off to show categories, currencies and advanced options/.test(row), 'English switch text: ' + row.trim());
  ok(b.errors.length === 0, 'no errors (4): ' + JSON.stringify(b.errors));

  console.log(`round32: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
