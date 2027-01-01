// Real-browser check of the old-data maintenance box. Usage: node e2e_retention.js webkit|edge
const path = require('path');
let pw;
pw = require('./pw_fast'); // playwright + disk cache for the CDN libraries
const URL_ = 'file:///d:/JamNian/JamNian.html';
const which = process.argv[2] || 'webkit';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { failN++; console.log('FAIL ' + m); } };
const tx = (id, date) => ({ id, date, note: 'n' + id, amount: 100, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const STATE = { schemaVersion: 7, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [tx('a', '2019-03-05'), tx('b', '2020-01-10'), tx('c', '2026-11-20')] };

(async () => {
  const browser = await (which === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'msedge' }));
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'th-TH' });
  await context.addInitScript(s => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('jamnian_wizard_v5_done', 'true'); localStorage.setItem('jamnian_v5_clean', s); } } catch (e) {} }, JSON.stringify(STATE));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL_, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  const count = () => page.evaluate(() => JSON.parse(localStorage.getItem('jamnian_v5_clean')).transactions.length);
  ok(await count() === 3, 'nothing deleted on open');

  await page.evaluate(() => window.openSettingsSection('backup'));
  await page.waitForTimeout(600);
  await page.locator('#retentionBox').scrollIntoViewIfNeeded();
  ok(await page.locator('#retentionBox').isVisible(), 'box visible in the backup section');
  ok(/KB/.test(await page.textContent('#dataUsageText')), 'usage text shown');
  ok(/: 2 รายการ/.test(await page.textContent('#retentionPreview')), '5 years: 2 old items in preview');
  const box = await page.locator('#retentionBox').boundingBox();
  ok(box && box.width <= 390 && box.x >= 0, 'fits a 390px phone: ' + JSON.stringify(box));
  await page.locator('#retentionBox').screenshot({ path: path.join(__dirname, `e2e_${which}_retention.png`) });

  const p = page.locator('#paycheckPromptModal');
  if (await p.isVisible().catch(() => false)) { await p.getByText('ไว้กรอกทีหลัง').click(); await page.waitForTimeout(300); }
  await page.selectOption('#retentionSelect', '3');
  await page.waitForTimeout(200);
  ok(/3 ปี/.test(await page.textContent('#retentionDeleteBtn')), 'switching to 3 years updates the button');
  await page.click('#retentionDeleteBtn');
  await page.waitForTimeout(400);
  ok(await page.locator('#actionConfirmModal').isVisible(), 'confirm dialog shown');
  await page.click('#actionConfirmOkBtn');
  await page.waitForTimeout(600);
  ok(await count() === 1, 'confirm: old items deleted');
  ok(await page.locator('#restoreSnapshotBtn').count() === 0, 'no undo button (removed in 1.65)');
  ok(await page.locator('#retentionDeleteBtn').isDisabled(), 'button disabled when nothing old left');

  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2000);
  ok(await count() === 1, 'reload keeps the result, no re-seed');
  ok(errors.length === 0, 'no browser errors: ' + JSON.stringify(errors));
  await browser.close();
  console.log(`${which}: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('FAIL crash', e.message); process.exit(1); });
