// JamNian dev tool (not needed on the phone). English round 1: header, bottom menu, Settings, PIN lock screen. Usage: node round25.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T18:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date) => ({ id, date, note: 'ข้าว', amount: 100, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'กระเป๋าหลัก', currency: 'THB' });
const base = o => Object.assign({ schemaVersion: 8, savedAt: 1, dateEra: 'be', accounts: [{ id: 'main', name: 'กระเป๋าหลัก', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 25, mode: 'cycleDay', weekendRollback: true, customHolidays: [{ date: '2026-12-31', name: 'หยุดบริษัท' }] },
  transactions: [tx('a', '2026-12-01'), tx('b', '2020-01-01')], profile: { name: 'นัท' } }, o);
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
async function open(state, extra = {}) {
  const b = boot(FILE, { thaiDates: true, beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra) });
  await sleep(500);
  return b;
}
const thaiLeft = (d, sel) => {
  const out = new Set();
  const root = d.querySelector(sel);
  const w = d.createTreeWalker(root, 4);
  let n;
  while ((n = w.nextNode())) { const t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (/[ก-๛]/.test(t)) out.add(t); }
  return [...out];
};

(async () => {
  // ---------- Thai stays the default ----------
  let b = await open(base());
  let { w, d } = b;
  ok(d.documentElement.lang === 'th' && /บันทึกด่วน/.test(T(d.querySelector('nav'))), 'Thai by default');
  ok(d.querySelector('.lang-btn[data-lang="th"]').classList.contains('active'), 'ไทย button active');

  // ---------- switch to English ----------
  d.querySelector('.lang-btn[data-lang="en"]').click(); await sleep(80);
  ok(st(w).lang === 'en' && d.documentElement.lang === 'en', 'English saved');
  const nav = T(d.querySelector('nav'));
  ok(/Quick add/.test(nav) && /Reports/.test(nav) && /Plan/.test(nav) && /Settings/.test(nav) && !/[ก-๛]/.test(nav), 'bottom menu in English (1.45: History + Stats = Reports): ' + nav);
  ok(/Good evening, นัท/.test(T(d.getElementById('headerGreeting'))), 'greeting: ' + T(d.getElementById('headerGreeting')));
  const titles = [...d.querySelectorAll('#screen-settings details.settings-section > summary')].map(s => T(s.querySelector('.text-base')));
  ok(titles.every(t => !/[ก-๛]/.test(t)), 'all section titles in English: ' + titles.join(' | '));
  ok(/Food budget ฿9,000.00 • cycle day 25/.test(T(d.getElementById('settingsSummary-budget'))), 'budget summary: ' + T(d.getElementById('settingsSummary-budget')));
  ok(/Day 25: this cycle 25-Nov-26 ➔ next 25-Dec-26/.test(T(d.getElementById('budgetCyclePreviewText'))), 'cycle preview with English dates: ' + T(d.getElementById('budgetCyclePreviewText')));
  ok(/^(คุณ)?นัท • No PIN$/.test(T(d.getElementById('settingsSummary-profile'))), 'profile summary: ' + T(d.getElementById('settingsSummary-profile')));
  ok(/⚠️ Never backed up • 2 entries only on this phone/.test(T(d.getElementById('lastBackupInfoText'))), 'backup status: ' + T(d.getElementById('lastBackupInfoText')));
  ok(d.getElementById('eraRow').style.display === 'none' && !d.getElementById('langNote'), 'era choice hidden; no extra note under the language buttons (removed in round 34)');
  ok(d.getElementById('newAccountName').getAttribute('placeholder') === 'e.g. Savings account', 'placeholders translated');
  // user data untouched
  ok(/หยุดบริษัท/.test(T(d.getElementById('holidayUpcomingList'))) && /กระเป๋าหลัก/.test(T(d.getElementById('screen-settings'))), 'holiday and account names stay as typed');
  ok(/31-Dec-26/.test(T(d.getElementById('holidayUpcomingList'))), 'holiday dates in English format');
  // dynamic text follows
  const nameIn = d.getElementById('profileNameInput'); nameIn.value = 'Natt'; fire(w, nameIn, 'input'); await sleep(30);
  ok(T(d.getElementById('profileNamePreview')) === 'The app will call you "Natt"', 'live preview translated: ' + T(d.getElementById('profileNamePreview')));
  const sel = d.getElementById('retentionSelect'); sel.value = '3'; fire(w, sel, 'change'); await sleep(30);
  ok(/^Older than 3 years/.test(T(d.getElementById('retentionPreview'))) && /^🗑️ Delete entries older than 3 years/.test(T(d.getElementById('retentionDeleteBtn'))), 'retention texts: ' + T(d.getElementById('retentionPreview')));
  const left = thaiLeft(d, '#screen-settings');
  console.log('  info: Thai left in Settings (user data / not yet translated): ' + JSON.stringify(left));

  // PIN lock screen
  d.getElementById('pinNewInput').value = '258013'; d.getElementById('pinConfirmInput').value = '258013';
  d.getElementById('pinRecoveryIdInput').value = '4821'; d.getElementById('pinRecoveryBirthInput').value = '1988-02-14';
  fire(w, d.getElementById('pinForm'), 'submit'); await sleep(50);
  ok(/✅ PIN (is )?on/.test(T(d.getElementById('pinStatusText'))) && /PIN lock on/.test(T(d.getElementById('settingsSummary-profile'))), 'PIN texts after setting a PIN');
  d.getElementById('pinLockNowBtn').click(); await sleep(50);
  ok(/Enter your 6-digit PIN to open the app/.test(T(d.getElementById('pinLockHint'))), 'lock hint: ' + T(d.getElementById('pinLockHint')));
  ['1', '1', '2', '2', '3', '3'].forEach(k => d.querySelector(`[data-pin-key="${k}"]`).click()); await sleep(40);
  ok(/Wrong PIN \(4 tries left/.test(T(d.getElementById('pinLockError'))), 'lock error: ' + T(d.getElementById('pinLockError')));
  d.getElementById('pinForgetBtn').click(); await sleep(40);
  ok(T(d.getElementById('pinResetIdLabel')) === 'Last 4 digits of your Thai ID card' && /Type "clear" to confirm/.test(T(d.getElementById('pinLockScreen'))), 'forgot-PIN panel in English');
  const lockLeft = thaiLeft(d, '#pinLockScreen').filter(t => /[ก-๛]/.test(t.replace(/นัท/g, '')));
  ok(lockLeft.length === 0, 'no Thai left on the lock screen (apart from the name): ' + JSON.stringify(lockLeft));
  d.getElementById('pinForgetCancelBtn').click(); await sleep(20);
  ['2', '5', '8', '0', '1', '3'].forEach(k => d.querySelector(`[data-pin-key="${k}"]`).click()); await sleep(40);
  ok(!d.documentElement.classList.contains('pin-locked'), 'unlock works');

  // reopen in English
  const pinRec = w.localStorage.getItem('jamnian_pin_v1');
  b = await open(st(w), { jamnian_pin_v1: pinRec });
  ({ w, d } = b);
  ok(/Enter your 6-digit PIN/.test(T(d.getElementById('pinLockHint'))) && /Quick add/.test(T(d.querySelector('nav'))), 'English from the start after reopening');
  ok(/Welcome back, นัท/.test(T(d.getElementById('pinLockWelcome'))), 'welcome: ' + T(d.getElementById('pinLockWelcome')));
  ['2', '5', '8', '0', '1', '3'].forEach(k => d.querySelector(`[data-pin-key="${k}"]`).click()); await sleep(40);

  // back to Thai
  d.querySelector('.lang-btn[data-lang="th"]').click(); await sleep(80);
  ok(st(w).lang === 'th' && d.documentElement.lang === 'th', 'Thai saved');
  ok(/บันทึกด่วน/.test(T(d.querySelector('nav'))) && !/Quick add/.test(T(d.querySelector('nav'))), 'menu back in Thai');
  ok(/งบกิน ฿9,000.00 • ตัดรอบวันที่ 25/.test(T(d.getElementById('settingsSummary-budget'))) && /25 พ.ย. 69/.test(T(d.getElementById('budgetCyclePreviewText'))), 'summaries and Thai dates back');
  ok(d.getElementById('newAccountName').getAttribute('placeholder') === 'เช่น บัญชีเงินออม', 'placeholder back in Thai');
  const visibleText = ['header', 'nav', '#screen-settings', '#pinLockScreen'].map(s => T(d.querySelector(s))).join(' ');
  const engLeft = (visibleText.match(/.{0,40}(Food budget|Never backed up|Quick add).{0,40}/g) || []);
  ok(engLeft.length === 0, 'no English left after switching back: ' + JSON.stringify(engLeft));
  ok(!(d.documentElement.textContent || '').includes('Good evening, นัท'), 'greeting back in Thai');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
