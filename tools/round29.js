// JamNian dev tool (not needed on the phone). จำเนียรบอก on the logo, shorter Plan texts, "ใช้บ่อย" chips, dark mode switch. Usage: node round29.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, note, amount, o = {}) => Object.assign({ id, date, note, amount, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, dateEra: 'be', lang: 'th', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [],
  showFavorites: false }, o); // 1.49: the "ใช้บ่อย" chips show only when the quick-add buttons are off
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
async function open(state, extra = {}) {
  const b = boot(FILE, { thaiDates: true, beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra) });
  await sleep(500);
  return b;
}
const chips = d => [...d.querySelectorAll('#chatHintsContainer .hint-chip')].map(c => c.getAttribute('data-sample'));

(async () => {
  // ---------- 1. the logo is จำเนียรบอก ----------
  let b = await open(base({ transactions: [tx('a', '2026-12-15', 'ข้าว', 5000)], budget: { amount: 1000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, notifyPrefs: { paycheck: false } }));
  let { w, d } = b;
  const bell = d.getElementById('notificationBellBtn');
  const header = d.querySelector('header');
  ok(bell && bell.querySelector('img') && header.firstElementChild.firstElementChild.contains(bell), 'the logo at the top left is the จำเนียรบอก button');
  // 2.0: the level row (#xpHeaderRow) is the only other button in the header
  ok([...header.querySelectorAll('button')].filter(x => x.id !== 'xpHeaderRow').length === 2 && !!d.getElementById('privacyToggleBtn'), 'header has the logo button and 👁 only (plus the 2.0 level row): ' + header.querySelectorAll('button').length);
  ok(bell.contains(d.getElementById('notificationBadgeCount')) && d.getElementById('notificationBadgeCount').style.display !== 'none', 'unread badge sits on the logo: ' + T(d.getElementById('notificationBadgeCount')));
  ok(d.querySelector('#pinLockLogo') && /^data:image/.test(d.getElementById('pinLockLogo').getAttribute('src') || ''), 'PIN screen still gets the logo');
  bell.click(); await sleep(40);
  ok(d.getElementById('notificationCenterModal').style.display === 'flex', 'tapping the logo opens จำเนียรบอก');
  w.closeNotificationCenterModal();

  // ---------- 2. short texts ----------
  const plan = T(d.getElementById('screen-plan'));
  ok(/💡 พิมพ์ชื่อเป้าหมาย \+ จำนวนเงิน เช่น "ญี่ปุ่น 500"/.test(plan) && !/ระบบจะบันทึกเป็นเงินออม/.test(plan), 'goal tip is short');
  ok(/ไม่บังคับ ชื่อเป้าหมายใช้ได้อยู่แล้ว/.test(plan) && !/ตั้งชื่อ "ไปญี่ปุ่น"/.test(plan), 'goal keyword note is short');
  ok(/💡 แอปจดค่าผ่อนให้เองทุกเดือน ไม่นับในงบไลฟ์สไตล์/.test(plan) && !/ผ่อนครบแล้วรายการจะย้ายไป/.test(plan), 'installment tip is short');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 3. chips ----------
  b = await open(base());
  ({ w, d } = b);
  ok(chips(d).join(',') === 'ข้าวผัดปู 120,BTS 45,กาแฟ 65' && d.getElementById('chatHintsContainer').style.display === 'flex', 'new user: example chips: ' + chips(d).join(','));
  const many = [tx('1', '2026-12-14', 'กาแฟ', 60), tx('2', '2026-12-13', 'กาแฟ', 65), tx('3', '2026-12-10', 'กาแฟ', 70), tx('4', '2026-12-12', 'ข้าวมันไก่', 50), tx('5', '2026-12-11', 'ข้าวมันไก่', 55),
    tx('6', '2026-12-09', 'วิน', 20, { tagId: 'transport' }), tx('7', '2026-12-08', 'วิน', 20, { tagId: 'transport' }), tx('8', '2026-12-07', 'ค่าน้ำ', 300, { tagId: 'bills' }),
    tx('9', '2026-12-06', 'โบนัส', 2000, { type: 'income', tagId: 'salary' }), tx('10', '2026-12-05', 'โบนัส', 3000, { type: 'income', tagId: 'salary' }),
    tx('11', '2026-09-01', 'ของเก่า', 10), tx('12', '2026-09-02', 'ของเก่า', 10), tx('13', '2026-12-04', 'Coffee', 5, { currency: 'USD' }), tx('14', '2026-12-03', 'coffee', 6, { currency: 'USD' }),
    tx('15', '2026-12-02', 'ชานม', 45), tx('16', '2026-12-01', 'ชานม', 45), tx('17', '2026-12-01', '[ผ่อน] ทีวี งวด 1/3', 1000, { tagId: 'installment' }), tx('18', '2026-11-01', '[ผ่อน] ทีวี งวด 1/3', 1000, { tagId: 'installment' })];
  b = await open(base({ transactions: many, favorites: [{ id: 'f1', title: 'ชานม', amount: 45 }] }));
  ({ w, d } = b);
  const c = chips(d);
  ok(/🕘 ใช้บ่อย/.test(T(d.getElementById('chatHintsContainer'))), 'label "ใช้บ่อย"');
  ok(c[0] === 'กาแฟ 60' && c.length === 4, 'most used first with its latest amount: ' + c.join(' | '));
  ok(c.includes('ข้าวมันไก่ 50') && c.includes('วิน 20') && (c.includes('โบนัส +2000') || c.includes('coffee 6 USD') || c.includes('Coffee 5 USD')), 'others by count, income gets +, foreign currency gets its code: ' + c.join(' | '));
  ok(!c.some(x => /ชานม|ของเก่า|ผ่อน|ค่าน้ำ/.test(x)), 'no favourite, nothing older than 60 days, no installment lines, nothing used once');
  ok(d.getElementById('quickFavoritesPanel').style.display === 'none' && d.getElementById('chatHintsContainer').style.display === 'flex', '1.49: quick-add buttons off: chips instead');
  const n0 = st(w).transactions.length;
  d.querySelector('#chatHintsContainer .hint-chip').click(); await sleep(30);
  ok(d.getElementById('chatInput').value === 'กาแฟ 60' && st(w).transactions.length === n0, 'tapping a chip fills the box and saves nothing yet');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  // ---------- 4. theme ----------
  const btn = t => d.querySelector(`.theme-btn[data-theme="${t}"]`);
  ok(btn('light') && btn('dark') && btn('system') && d.querySelector('details[data-section="display"]').contains(btn('dark')), 'theme choices are in Display');
  ok(btn('light').classList.contains('active') && !d.documentElement.classList.contains('theme-dark'), 'light by default');
  btn('dark').click(); await sleep(40);
  ok(d.documentElement.classList.contains('theme-dark') && st(w).theme === 'dark' && w.localStorage.getItem('jamnian_theme_v1') === 'dark', 'dark: class on, saved in the data and in its own key');
  ok(/ธีมมืด/.test(T(d.getElementById('settingsSummary-display'))), 'display summary: ' + T(d.getElementById('settingsSummary-display')));
  const saved = st(w);
  b = await open(saved, { jamnian_theme_v1: 'dark' });
  ok(b.d.documentElement.classList.contains('theme-dark'), 'dark after reopening');
  ({ w, d } = b);
  btn('system').click(); await sleep(40);
  ok(st(w).theme === 'system' && !d.documentElement.classList.contains('theme-dark'), 'system without a dark phone setting: light');
  btn('light').click(); await sleep(40);
  ok(!d.documentElement.classList.contains('theme-dark') && w.localStorage.getItem('jamnian_theme_v1') === 'light', 'back to light');
  // a backup with dark mode restores it
  b = await open(base({ theme: 'dark' }));
  ok(b.d.documentElement.classList.contains('theme-dark') && b.w.localStorage.getItem('jamnian_theme_v1') === 'dark', 'theme from the app data (backup) is applied and remembered');
  ok(b.errors.length === 0, 'no errors (3): ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
