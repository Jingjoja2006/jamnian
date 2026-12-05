// Real-browser check: the PIN survives a restart that clears localStorage (IndexedDB copy). Usage: node e2e_pinpersist.js webkit|edge
let pw;
try { pw = require('playwright'); } catch (e) { pw = require('playwright-core'); }
const URL_ = 'file:///d:/JamNian/JamNian.html';
const which = process.argv[2] || 'webkit';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { failN++; console.log('FAIL ' + m); } };
const tx = (id, date) => ({ id, date, note: 'n' + id, amount: 100, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const STATE = { schemaVersion: 8, savedAt: Date.now(), accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [tx('a', '2026-11-20'), tx('b', '2026-11-21'), tx('c', '2026-11-22')] };

(async () => {
  const browser = await (which === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'msedge' }));
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'th-TH' });
  await context.addInitScript(s => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('jamnian_wizard_v5_done', 'true'); localStorage.setItem('jamnian_v5_clean', s); } } catch (e) {} }, JSON.stringify(STATE));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const dismiss = async () => {
    const p = page.locator('#paycheckPromptModal');
    if (await p.isVisible().catch(() => false)) { await p.getByText('ไว้กรอกทีหลัง').click(); await page.waitForTimeout(300); }
  };
  await page.goto(URL_, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  await dismiss();
  ok(await page.locator('#app-frame').isVisible(), 'app visible (no PIN yet)');

  // set a PIN with ID last 4 digits + birthday
  await page.evaluate(() => window.openSettingsSection('privacy'));
  await page.waitForTimeout(500);
  await page.fill('#pinNewInput', '258013');
  await page.fill('#pinConfirmInput', '258013');
  await page.fill('#pinRecoveryIdInput', '4821');
  await page.fill('#pinRecoveryBirthInput', '1988-02-14');
  await page.evaluate(() => document.getElementById('pinForm').requestSubmit());
  await page.waitForTimeout(1200);
  ok(await page.evaluate(() => !!localStorage.getItem('jamnian_pin_v1')), 'PIN set');

  // simulate a restart that wipes localStorage but keeps IndexedDB
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2500);
  ok(await page.locator('#pinLockScreen').isVisible(), 'after the restart the PIN lock is back');
  ok(!(await page.locator('#app-frame').isVisible()), 'app content hidden behind the lock');
  for (const k of '258013') await page.click(`[data-pin-key="${k}"]`);
  await page.waitForTimeout(800);
  await dismiss();
  ok(!(await page.locator('#pinLockScreen').isVisible()) && await page.locator('#app-frame').isVisible(), 'same PIN unlocks, no need to set it again');
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('jamnian_v5_clean')));
  ok(s && s.transactions.length === 3, 'data came back from IndexedDB');
  ok(s && s.pinRecovery && s.pinRecovery.v === 2, 'recovery (ID last 4 + birthday) came back too');
  ok(await page.evaluate(() => !!localStorage.getItem('jamnian_pin_v1')), 'PIN written back to localStorage');

  // second restart, then forget PIN -> reset with last 4 digits
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2500);
  ok(await page.locator('#pinLockScreen').isVisible(), 'second restart: still locked');
  await page.click('#pinForgetBtn');
  await page.fill('#pinResetId', '4821');
  await page.fill('#pinResetBirth', '1988-02-14');
  await page.fill('#pinResetNew', '739104');
  await page.fill('#pinResetConfirm', '739104');
  await page.click('#pinResetBtn');
  await page.waitForTimeout(800);
  ok(!(await page.locator('#pinLockScreen').isVisible()), 'reset with last 4 digits + birthday works after a restart');

  // removing the PIN removes the copy too
  await dismiss();
  await page.evaluate(() => window.openSettingsSection('privacy'));
  await page.waitForTimeout(400);
  await page.fill('#pinCurrentInput', '739104');
  await page.click('#pinRemoveBtn');
  await page.waitForTimeout(800);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2500);
  ok(!(await page.locator('#pinLockScreen').isVisible()) && await page.locator('#app-frame').isVisible(), 'PIN removed: no lock after a restart');
  ok(errors.length === 0, 'no browser errors: ' + JSON.stringify(errors));
  await browser.close();
  console.log(`${which}: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('FAIL crash', e.message); process.exit(1); });
