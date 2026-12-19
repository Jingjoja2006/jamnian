// JamNian dev tool (not needed on the phone). Version 1.54, two bugs from 1.52 (data encrypted with the PIN):
// 1. the PIN lock screen was light although the app is dark (the display settings were locked inside the data);
// 2. "ใส่เงินเดือนรอบใหม่" popped up although this cycle's salary was already there (the check ran on the empty
//    start-up data before the PIN opened the real data). Usage: node v154.js
const fs = require('fs');
const path = require('path');
const { boot, sleep, allStorage } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
async function until(fn, ms) { for (let i = 0; i < (ms || 4000) / 50; i++) { if (fn()) return true; await sleep(50); } return !!fn(); }
const TODAY = '2026-12-15';
const tx = (id, note, amount, type, tagId) => ({ id, date: '2026-12-01', note, amount, type, tagId, tagName: note, tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
// salary of this cycle already recorded; the "already asked" marker is from an older cycle
const base = { schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', theme: 'dark', uiScale: 'large', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2026-11-01', notifyPrefs: { backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [tx('s1', 'เงินเดือน', 30000, 'income', 'salary'), tx('a1', 'ข้าว', 50, 'expense', 'food')] };
const open = storage => { const b = boot(FILE, { beforeParse: freeze(TODAY), storage: Object.assign({ jamnian_wizard_v5_done: 'true' }, storage) }); return b; };
const dark = d => d.documentElement.classList.contains('theme-dark');
const paycheckShown = d => d.getElementById('paycheckPromptModal').style.display === 'flex';
const locked = d => d.documentElement.classList.contains('pin-locked');
async function typePin(d, pin) { for (const c of pin) { d.querySelector(`#pinLockScreen [data-pin-key="${c}"]`).click(); await sleep(5); } }

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 54), 'APP_VERSION >= 1.54: ' + v);

  // set a PIN on a dark app
  let b = open({ jamnian_v5_clean: JSON.stringify(base) }); await sleep(700);
  let { w, d } = b;
  ok(dark(d) && !paycheckShown(d), 'no PIN: dark, no salary question (salary already there)');
  d.getElementById('pinNewInput').value = '482913'; d.getElementById('pinConfirmInput').value = '482913';
  fire(w, d.getElementById('pinForm'), 'submit');
  await until(() => !!w.localStorage.getItem('jamnian_vault_v6'), 5000); await sleep(200);
  const env = JSON.parse(w.localStorage.getItem('jamnian_vault_v6'));
  ok(env.ui && env.ui.theme === 'dark' && env.ui.lang === 'th' && env.ui.uiScale === 'large', 'display settings saved next to the encrypted data: ' + JSON.stringify(env.ui));
  ok(!/เงินเดือน|30000|ข้าว/.test(JSON.stringify(env.ui)), 'only display settings are readable');
  const stored = allStorage(w);

  // 1. reopen: the lock screen is dark (and the text size kept)
  b = open(stored); ({ w, d } = b); await sleep(1500);
  ok(locked(d), 'reopen: locked');
  ok(dark(d), 'lock screen in dark mode');
  ok(d.documentElement.getAttribute('data-scale') === 'large', 'lock screen keeps the text size');
  ok(w.localStorage.getItem('jamnian_theme_v1') === 'dark', 'theme key not overwritten with light');
  // 2. no salary question behind the lock
  ok(!paycheckShown(d), 'no salary question while locked');
  await typePin(d, '482913');
  await until(() => !locked(d), 5000); await sleep(1500);
  ok(!locked(d) && dark(d), 'unlocked, still dark');
  ok(!paycheckShown(d), 'no salary question after unlocking (this cycle already has the salary)');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // data saved by 1.52-1.53 (no display settings next to it): the theme key is used
  const oldEnv = Object.assign({}, env); delete oldEnv.ui;
  b = open(Object.assign({}, stored, { jamnian_vault_v6: JSON.stringify(oldEnv), jamnian_theme_v1: 'dark' })); ({ w, d } = b); await sleep(1000);
  ok(locked(d) && dark(d), '1.52 data: lock screen dark from the theme key');

  // the salary question still comes when it is really due (no salary yet in this cycle), after unlocking
  b = open({ jamnian_v5_clean: JSON.stringify(Object.assign({}, base, { transactions: [base.transactions[1]] })) }); ({ w, d } = b); await sleep(700);
  d.getElementById('pinNewInput').value = '482913'; d.getElementById('pinConfirmInput').value = '482913';
  if (paycheckShown(d)) w.closePaycheckPromptModal();
  fire(w, d.getElementById('pinForm'), 'submit');
  await until(() => !!w.localStorage.getItem('jamnian_vault_v6'), 5000); await sleep(200);
  const st2 = allStorage(w);
  const s2 = JSON.parse(JSON.stringify(st2));
  b = open(s2); ({ w, d } = b); await sleep(1200);
  ok(!paycheckShown(d), 'due salary: not asked while locked');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v154: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
