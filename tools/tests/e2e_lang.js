// Real-browser check of English round 1. Usage: node e2e_lang.js webkit|edge
const path = require('path');
let pw;
pw = require('./pw_fast'); // playwright + disk cache for the CDN libraries
const URL_ = 'file:///d:/JamNian/JamNian.html';
const which = process.argv[2] || 'webkit';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { failN++; console.log('FAIL ' + m); } };
const STATE = { schemaVersion: 8, savedAt: Date.now(), accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 25, mode: 'cycleDay', weekendRollback: true }, transactions: [], profile: { name: 'Natt' } };

(async () => {
  const browser = await (which === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'msedge' }));
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'th-TH' });
  await context.addInitScript(s => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('jamnian_wizard_v5_done', 'true'); localStorage.setItem('jamnian_v5_clean', s); } } catch (e) {} }, JSON.stringify(STATE));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL_, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  const dismiss = async () => {
    const p = page.locator('#paycheckPromptModal');
    // by its action, not its text: after the switch to English the button no longer says "ไว้กรอกทีหลัง"
    if (await p.isVisible().catch(() => false)) { await p.locator('button.w-full[data-action="closePaycheckPromptModal"]').click(); await page.waitForTimeout(300); }
  };
  await dismiss();
  await page.evaluate(() => window.openSettingsSection('display'));
  await page.waitForTimeout(800);
  // the welcome screen has language buttons too: use the ones in Settings
  await page.locator('#screen-settings .lang-btn[data-lang="en"]').scrollIntoViewIfNeeded();
  await page.click('#screen-settings .lang-btn[data-lang="en"]', { timeout: 10000 });
  await page.waitForTimeout(800);
  const nav = await page.textContent('nav');
  ok(/Home/.test(nav) && /Settings/.test(nav) && !/[ก-๛]/.test(nav), 'menu in English');
  const titles = await page.$$eval('#screen-settings details.settings-section > summary .text-base', els => els.map(e => e.textContent.trim()));
  ok(titles.length === 10 && titles.every(t => !/[ก-๛]/.test(t)), 'section titles (10 since จำเนียรบอก in 2.0): ' + titles.join(' | '));
  await page.screenshot({ path: path.join(__dirname, `e2e_${which}_lang_settings.png`) });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2500);
  ok(/Home/.test(await page.textContent('nav')), 'English kept after reopening');
  await dismiss();
  await page.evaluate(() => window.openSettingsSection('display'));
  await page.waitForTimeout(800);
  await page.locator('#screen-settings .lang-btn[data-lang="th"]').scrollIntoViewIfNeeded();
  await page.click('#screen-settings .lang-btn[data-lang="th"]', { timeout: 10000 });
  await page.waitForTimeout(800);
  ok(/หน้าหลัก/.test(await page.textContent('nav')), 'back to Thai');
  ok(errors.length === 0, 'no browser errors: ' + JSON.stringify(errors));
  await browser.close();
  console.log(`${which}: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(async e => {
  console.log('FAIL crash', e.message.split('\n').slice(0, 12).join(' | '));
  process.exit(1);
});
