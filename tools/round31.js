// JamNian dev tool (not needed on the phone). English on a new install, Thai switch on the welcome screen, shorter English. Usage: node round31.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
async function open(storage) {
  const b = boot(FILE, { english: true, thaiDates: true, beforeParse: freeze('2026-12-15'), storage });
  await sleep(500);
  return b;
}
const visible = el => el && el.style.display !== 'none' && !el.classList.contains('hidden');

(async () => {
  // ---------- 1. brand-new install: English ----------
  let b = await open({});
  let { w, d } = b;
  const wiz = d.getElementById('setupWizard');
  ok(d.documentElement.lang === 'en', 'new install: page language is English: ' + d.documentElement.lang);
  ok(visible(wiz) && /Setup — JamNian/.test(T(wiz)) && !/ตั้งค่าเริ่มต้น/.test(T(wiz)), 'welcome screen in English: ' + T(wiz).slice(0, 80));
  ok(/Quick add/.test(T(d.querySelector('nav'))), 'menu in English: ' + T(d.querySelector('nav')));
  ok(w.localStorage.getItem('jamnian_lang_v1') === 'en', 'choice remembered: ' + w.localStorage.getItem('jamnian_lang_v1'));
  const wl = [...wiz.querySelectorAll('.lang-btn')];
  ok(wl.length === 2 && wl.find(x => x.dataset.lang === 'en').classList.contains('active'), 'welcome screen has English / ไทย buttons, English on');
  ok(/All optional\. Change them later in Settings\./.test(T(wiz)) && !/Every field is optional/.test(T(wiz)), 'welcome note is short');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 2. switch to Thai on the welcome screen ----------
  wl.find(x => x.dataset.lang === 'th').click(); await sleep(60);
  ok(d.documentElement.lang === 'th' && /ตั้งค่าเริ่มต้น — JamNian/.test(T(wiz)) && /บันทึกด่วน/.test(T(d.querySelector('nav'))), 'tap ไทย: everything back to Thai');
  ok(wl.find(x => x.dataset.lang === 'th').classList.contains('active'), 'ไทย button on');
  ok(w.localStorage.getItem('jamnian_lang_v1') === 'th' && st(w) && st(w).lang === 'th', 'Thai saved (key and app data)');
  ok(visible(wiz), 'welcome screen still open after switching');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // ---------- 3. the phone chose Thai before (e.g. data cleared): stays Thai ----------
  b = await open({ jamnian_lang_v1: 'th' });
  ({ w, d } = b);
  ok(d.documentElement.lang === 'th' && /ตั้งค่าเริ่มต้น/.test(T(d.getElementById('setupWizard'))), 'cleared data, Thai chosen before: welcome screen in Thai');
  b = await open({ jamnian_lang_v1: 'en' });
  ({ w, d } = b);
  ok(d.documentElement.lang === 'en', 'cleared data, English chosen before: English');

  // ---------- 4. existing users ----------
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({})) });
  ({ w, d } = b);
  ok(d.documentElement.lang === 'th' && /บันทึกด่วน/.test(T(d.querySelector('nav'))), 'old data without a language: stays Thai');
  ok(w.localStorage.getItem('jamnian_lang_v1') === 'th', 'old data: key set to Thai');
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({ lang: 'th' })) });
  ok(b.d.documentElement.lang === 'th', 'saved Thai: Thai');
  b = await open({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base({ lang: 'en' })) });
  ({ w, d } = b);
  ok(d.documentElement.lang === 'en' && /Quick add/.test(T(d.querySelector('nav'))), 'saved English: English');

  // ---------- 5. shorter English ----------
  const all = [...d.body.children].filter(e => e.tagName !== 'SCRIPT').map(T).join(' '); // page text, not the app code
  ok(/Turn off to show categories, currencies and advanced options/.test(all) && !/keep the input and quick buttons/.test(all), 'simple mode text is short');
  ok(/Food & living budget/.test(all) && !/bills not included/.test(all), 'home budget title is short');
  ok(/Salary left/.test(all) && !/after everything/.test(all), 'salary left title is short');
  ok(/Tap Back up, then "Save to Files"/.test(all) && !/iCloud or this phone\)/.test(all), 'backup tip is short');
  ok(/Shown when you open the app, once per cycle/.test(all), 'alerts note is short');
  ok(/Add a currency first, then type e\.g\. "ramen 800 JPY"/.test(all) && !/history and stats show each currency separately/.test(all), 'currency help is short');
  ok(/Never deleted automatically/.test(all) && !/Nothing is deleted automatically/.test(all), 'clean-up note is short');
  ok(!/Left to spend/.test(all) && !/in other currencies not included/.test(all), 'budget left line uses the short rule');
  ok(/ left/.test(T(d.getElementById('screen-chat'))), 'home shows "... left": ' + T(d.getElementById('screen-chat')).slice(0, 160));
  ok(b.errors.length === 0, 'no errors (5): ' + JSON.stringify(b.errors));

  // ---------- 6. Settings switch still works both ways ----------
  const sl = [...d.querySelectorAll('#screen-settings .lang-btn')];
  ok(sl.length === 2, 'Settings has the language buttons');
  sl.find(x => x.dataset.lang === 'th').click(); await sleep(60);
  ok(d.documentElement.lang === 'th' && st(w).lang === 'th' && w.localStorage.getItem('jamnian_lang_v1') === 'th', 'Settings → ไทย: Thai, saved');
  sl.find(x => x.dataset.lang === 'en').click(); await sleep(60);
  ok(d.documentElement.lang === 'en' && st(w).lang === 'en' && w.localStorage.getItem('jamnian_lang_v1') === 'en', 'Settings → English: English, saved');
  ok(b.errors.length === 0, 'no errors (6): ' + JSON.stringify(b.errors));

  console.log(`round31: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
