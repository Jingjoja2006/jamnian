// JamNian dev tool (not needed on the phone). Plan tab, grouped settings, notification choices in จำเนียรบอก. Usage: node reorg.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 7, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', budget: { amount: 9000, salaryAmount: 30000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [] }, o);
async function open(state, day) {
  const b = boot(FILE, { beforeParse: freeze(day || '2026-06-12'), storage: Object.assign({ jamnian_wizard_v5_done: 'true' }, state ? { jamnian_v5_clean: JSON.stringify(state) } : {}) });
  await sleep(450);
  b.d.getElementById('paycheckPromptModal').style.display = 'none';
  return b;
}
const secs = (d, scr) => [...d.querySelectorAll(`#${scr} details.settings-section`)].map(x => x.dataset.section).join(',');
const active = d => (d.querySelector('.screen.active') || {}).id;

(async () => {
  let b = await open(base({
    recurring: [{ id: 'r1', title: 'ค่าเน็ต', amount: 599, accountId: 'main', dayOfMonth: 25, lastProcessedMonth: '' }],
    installments: [{ id: 'i1', title: 'มือถือ', total: 3000, months: 3, dayOfMonth: 20, accountId: 'main', paidCount: 0, startDate: '2026-06-01', lastProcessedMonth: '', finishedDate: '' }],
    goals: [{ id: 'g1', name: 'ไปญี่ปุ่น', target: 30000, keywords: [], start: '' }],
    transactions: [{ id: 't1', date: '2026-06-10', note: 'ออม', amount: 1500, type: 'expense', tagId: 'savings', tagName: '🐷', tagColor: '#D4AF37', accountId: 'main', accountName: 'Cash', currency: 'THB', goalId: 'g1' }]
  }));
  let { w, d } = b;

  // ---------- 1. structure ----------
  ok([...d.querySelectorAll('nav .nav-item')].map(x => x.dataset.screen).join(',') === 'screen-chat,screen-list,screen-plan,screen-settings', '4 tabs (History + Stats = Reports), วางแผน in the middle');
  ok(/วางแผน/.test(d.querySelector('nav [data-screen="screen-plan"]').textContent), 'plan tab label');
  ok(secs(d, 'screen-plan') === 'goal,installments,recurring', 'plan tab: goals, installments, monthly bills: ' + secs(d, 'screen-plan'));
  ok(secs(d, 'screen-settings') === 'budget,holidays,accounts,tags,favorites,profile,display,notify,backup,about', 'settings: 10 sections (2.0: จำเนียรบอก after Display): ' + secs(d, 'screen-settings'));
  const groups = [...d.querySelectorAll('#screen-settings .settings-group-title')].map(x => x.textContent.trim());
  ok(groups.length === 3 && /เงินและรอบเงินเดือน/.test(groups[0]) && /การบันทึก/.test(groups[1]) && /แอปและข้อมูล/.test(groups[2]), 'three group titles: ' + groups.join(' | '));
  ok(!d.querySelector('details[data-section="currency"]') && !!d.querySelector('details[data-section="accounts"] #addCurrencyForm'), 'currency settings now inside the wallets section');
  ok(/กระเป๋าเงินและสกุลเงิน/.test(d.querySelector('details[data-section="accounts"] summary').textContent), 'section renamed');
  ok(/สกุลเงิน THB, USD/.test(d.getElementById('settingsSummary-accounts').textContent), 'wallet summary lists currencies: ' + d.getElementById('settingsSummary-accounts').textContent);
  ok(!!d.querySelector('#screen-settings #notifyPrefsList') && !d.querySelector('#notificationCenterModal #notifyPrefsList') && !!d.querySelector('#notificationCenterModal #notifyPrefsLink'), '2.0: notification choices in Settings → จำเนียรบอก, a link in จำเนียรบอก');

  // ---------- 2. plan summary ----------
  w.switchScreen('screen-plan'); await sleep(30);
  ok(d.getElementById('planCommitTotal').textContent === '฿1,599.00', 'monthly commitments = bill 599 + installment 1,000: ' + d.getElementById('planCommitTotal').textContent);
  ok(/บิลรายเดือน 1 รายการ ฿599\.00/.test(d.getElementById('planCommitBreakdown').textContent) && /ผ่อน 1 รายการ ฿1,000\.00/.test(d.getElementById('planCommitBreakdown').textContent), 'breakdown: ' + d.getElementById('planCommitBreakdown').textContent);
  ok(/เงินเดือน ฿30,000\.00 หักภาระประจำแล้วเหลือ ฿28,401\.00/.test(d.getElementById('planSalaryLine').textContent), 'salary after commitments: ' + d.getElementById('planSalaryLine').textContent);
  ok(/1 เป้าหมาย • ออมแล้ว ฿1,500\.00 จาก ฿30,000\.00/.test(d.getElementById('planGoalsLine').textContent), 'goals line: ' + d.getElementById('planGoalsLine').textContent);

  // ---------- 3. one section open per screen ----------
  const det = k => d.querySelector(`details[data-section="${k}"]`);
  det('goal').open = true; await sleep(60);
  det('installments').open = true; await sleep(60);
  ok(!det('goal').open && det('installments').open, 'plan tab: opening one closes the other');
  det('budget').open = true; await sleep(60);
  ok(det('installments').open && det('budget').open, 'settings and plan tab keep their own open section');

  // ---------- 4. links land on the right tab ----------
  w.switchScreen('screen-chat'); await sleep(20);
  const goalsLink = [...d.querySelectorAll('#todaySummaryGoals button')].find(x => /ดูแผนการเงิน/.test(x.textContent));
  ok(!!goalsLink, 'home goals have a link to the plan tab');
  goalsLink.click(); await sleep(40);
  ok(active(d) === 'screen-plan' && det('goal').open, 'home goals link opens the plan tab at goals');
  w.switchScreen('screen-chat'); await sleep(20);
  d.getElementById('installmentsManageBtn').click(); await sleep(40);
  ok(active(d) === 'screen-plan' && det('installments').open, 'installments card opens the plan tab');
  w.switchScreen('screen-chat'); await sleep(20);
  [...d.querySelectorAll('#quickFavoritesPanel button')].find(x => /ตั้งค่า/.test(x.textContent)).click(); await sleep(40);
  ok(active(d) === 'screen-settings' && det('favorites').open, 'shortcuts "ตั้งค่า →" opens the shortcuts section');
  w.openSettingsSection('recurring'); await sleep(30);
  ok(active(d) === 'screen-plan' && det('recurring').open, 'notification link to bills opens the plan tab');
  w.openSettingsSection('currency'); await sleep(30);
  ok(active(d) === 'screen-settings' && det('accounts').open, 'old "currency" link opens wallets & currencies');

  // ---------- 5. notification choices in Settings → จำเนียรบอก (2.0) ----------
  w.openSettingsSection('notify'); await sleep(20);
  ok(active(d) === 'screen-settings' && det('notify').open && d.querySelectorAll('#notifyPrefsList [data-notify-type]').length === 11, 'the "notify" link opens Settings → จำเนียรบอก with the 11 choices');
  ok([...d.querySelectorAll('#notifyPrefsList [data-notify-type]')].every(i => i.classList.contains('sr-only') && i.nextElementSibling && i.nextElementSibling.classList.contains('jn-switch')), '2.0: each choice is an on/off switch like the categories');
  const cb = d.querySelector('[data-notify-type="installment"]'); cb.checked = false; fire(w, cb, 'change'); await sleep(20);
  ok(st(w).notifyPrefs.installment === false && /เปิด 10 จาก 11/.test(d.getElementById('settingsSummary-notify').textContent), 'switching one off is saved: ' + d.getElementById('settingsSummary-notify').textContent);
  det('notify').open = false; await sleep(20);
  w.switchScreen('screen-chat'); await sleep(20);
  w.openNotificationCenterModal(); await sleep(30);
  d.getElementById('notifyPrefsLink').click(); await sleep(40);
  ok(d.getElementById('notificationCenterModal').style.display !== 'flex' && active(d) === 'screen-settings' && det('notify').open, 'the link in จำเนียรบอก closes it and opens Settings → จำเนียรบอก');

  // ---------- 6. simple mode hides rarely used sections ----------
  det('accounts').open = false; await sleep(30);
  const tog = d.getElementById('simpleModeToggle'); tog.checked = true; fire(w, tog, 'change'); await sleep(40);
  const shown = k => w.getComputedStyle(det(k)).display !== 'none';
  ok(shown('holidays') && !shown('tags') && shown('budget') && shown('accounts') && shown('profile'), 'simple mode hides categories only (holidays stay visible)');
  ok(w.getComputedStyle(d.getElementById('currencySubsection')).display === 'none', 'simple mode hides the currency part');
  ok(w.getComputedStyle(d.querySelector('#screen-settings .simple-only')).display !== 'none', 'simple mode explains what is hidden');
  w.openSettingsSection('tags'); await sleep(30);
  ok(shown('tags') && det('tags').open, 'a link to a hidden section still opens it');
  det('tags').open = false; await sleep(30);
  ok(!shown('tags'), 'closing it hides it again in simple mode');
  tog.checked = false; fire(w, tog, 'change'); await sleep(30);
  ok(shown('holidays') && shown('tags'), 'simple mode off shows everything');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- 7. one-time hint for people who used the old layout ----------
  const old = base({ goals: [{ id: 'g1', name: 'x', target: 100, keywords: [], start: '' }] });
  delete old.planTabHintShown;
  b = await open(old);
  await sleep(2600);
  ok(/ย้ายไปแท็บ "วางแผน"/.test(b.d.getElementById('toastMessage').textContent) && st(b.w).planTabHintShown === true, 'old data: hint shown once');
  b = await open(st(b.w));
  await sleep(2600);
  ok(!/ย้ายไปแท็บ/.test(b.d.getElementById('toastMessage').textContent), 'hint not repeated');
  b = await open(null);
  await sleep(2600);
  ok(!/ย้ายไปแท็บ/.test(b.d.getElementById('toastMessage').textContent), 'brand-new user: no "moved" hint');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
