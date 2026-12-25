// JamNian dev tool (not needed on the phone). "ข้อมูลส่วนตัว" + "ความเป็นส่วนตัว" merged into "ข้อมูลส่วนตัวและ PIN". Usage: node round24.js
const { boot, sleep, pinIdle } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 8, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], profile: { name: 'นัท' } }, o);
const shown = (w, el) => !!el && w.getComputedStyle(el).display !== 'none';

(async () => {
  const b = boot(FILE, { thaiDates: true, beforeParse: freeze('2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base()) } });
  await sleep(450);
  const { w, d } = b;
  const secs = [...d.querySelectorAll('#screen-settings details.settings-section')].map(x => x.dataset.section);
  ok(secs.length === 10 && !secs.includes('privacy') && secs.includes('profile') && secs.includes('about') && secs.includes('notify'), 'settings has 10 sections (with About and จำเนียรบอก), no separate privacy: ' + secs.join(','));
  const prof = d.querySelector('details[data-section="profile"]');
  ok(/ข้อมูลส่วนตัวและความปลอดภัย/.test(prof.querySelector('summary').textContent), 'title "ข้อมูลส่วนตัวและความปลอดภัย" (renamed in 1.47)');
  const name = d.getElementById('profileNameInput'), pinForm = d.getElementById('pinForm');
  ok(prof.contains(name) && prof.contains(pinForm), 'name and PIN both in this section');
  ok(!!(name.compareDocumentPosition(pinForm) & 4), 'order: name, PIN');
  ok(!d.getElementById('profileRecoveryForm') && !d.getElementById('pinRecoveryGroup') && !d.getElementById('pinRecoveryIdInput') && !d.getElementById('profileRecoveryId'), 'ID-card recovery removed (1.52)');
  ok(/คุณนัท • ไม่ได้ตั้ง PIN/.test(d.getElementById('settingsSummary-profile').textContent), 'summary: ' + d.getElementById('settingsSummary-profile').textContent);

  // old link names still open the section
  w.openSettingsSection('privacy'); await sleep(40);
  ok(prof.open, 'openSettingsSection("privacy") opens the merged section');

  // set PIN
  d.getElementById('pinNewInput').value = '258013'; d.getElementById('pinConfirmInput').value = '258013';
  fire(w, pinForm, 'submit'); await pinIdle(d);
  ok(!!w.localStorage.getItem('jamnian_pin_v1'), 'PIN set');
  ok(/คุณนัท • ล็อกด้วย PIN • เข้ารหัสแล้ว$/.test(d.getElementById('settingsSummary-profile').textContent), 'summary after PIN: ' + d.getElementById('settingsSummary-profile').textContent);
  ok(!d.getElementById('profileRecoveryEditBtn') && !d.getElementById('profileRecoveryFields') && st(w) === null, 'no recovery controls after setting a PIN; data is encrypted');

  // the PIN still works with the lock
  d.getElementById('pinLockNowBtn').click(); await sleep(20);
  ok(d.documentElement.classList.contains('pin-locked'), 'lock now works from the merged section');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
