// JamNian dev tool (not needed on the phone). Version 1.66: Settings -> categories: tapping a name opens the row and shows the FULL NAME;
// the keyword line stays the short 3-word version.
// Usage: node v166.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 66), 'APP_VERSION >= 1.66: ' + v);
  const appCss = fs.readFileSync(path.join(ROOT, 'src', 'css', 'app.css'), 'utf8');
  const state = { schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'be', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }],
    planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
    budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] };
  const LONG = 'Very long category name that cannot fit on one line of a small phone screen';
  // first open: get the default categories, then reopen with a long name and many keywords on "food"
  const b0 = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(400);
  const s1 = st(b0.w);
  const food = s1.tags.find(t => t.id === 'food');
  food.name = LONG; food.keywords = ['a1', 'b2', 'c3', 'd4', 'e5', 'f6'];
  const b = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(s1) } });
  await sleep(500);
  const { d } = b;
  const row = () => d.querySelector('[data-tag-row="food"]');
  const nm = () => row().querySelector('.tag-name');
  const closedKw = row().querySelector('.tag-kw').textContent;
  ok(closedKw && closedKw !== 'a1, b2, c3, d4, e5, f6', 'closed: keyword line is the short version: ' + closedKw);
  ok(nm().textContent.trim() === LONG, 'long name rendered in full in the DOM: ' + nm().textContent);
  row().querySelector('[data-tag-toggle]').click();
  ok(row().classList.contains('tag-row-open'), 'tap opens the row');
  ok(row().querySelector('.tag-kw').textContent === closedKw, 'open: keyword line equals the closed text: ' + closedKw);
  ok(nm().textContent.trim() === LONG && !row().hasAttribute('data-kw-full'), 'open: full name, no keyword swap');
  const rule = (appCss.match(/\.tag-row-open \.tag-name \{([^}]*)\}/) || [])[1] || '';
  ok(/white-space:\s*normal/.test(rule) && /overflow:\s*visible/.test(rule) && /text-overflow:\s*clip/.test(rule), 'open name is not truncated (css): ' + rule);
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));
  console.log((failN ? 'FAILED' : 'OK') + ' v166: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack || e); process.exit(2); });
