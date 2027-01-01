// Real-browser check (round 36): PIN keys work by touch with the invisible switches; messages sit above the menu and close on tap. Usage: node e2e_r36.js webkit|edge
let pw;
pw = require('./pw_fast'); // playwright + disk cache for the CDN libraries
const URL_ = 'file:///d:/JamNian/JamNian.html';
const which = process.argv[2] || 'webkit';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { failN++; console.log('FAIL ' + m); } };
const STATE = { schemaVersion: 9, savedAt: Date.now(), lang: 'en', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [] };

(async () => {
  const browser = await (which === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'msedge' }));
  for (const vp of [{ width: 375, height: 812 }, { width: 320, height: 568 }]) {
    const context = await browser.newContext({ viewport: vp, hasTouch: true });
    await context.addInitScript(s => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('jamnian_wizard_v5_done', 'true'); localStorage.setItem('jamnian_lang_v1', 'en'); localStorage.setItem('jamnian_v5_clean', s); } } catch (e) {} }, JSON.stringify(STATE));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL_, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const tag = vp.width + 'px';

    // toast: above the menu, closes on tap
    await page.evaluate(() => triggerToast('Hello test', '✨'));
    await page.waitForTimeout(400);
    const pos = await page.evaluate(() => { const t = document.querySelector('#toastBody').getBoundingClientRect(); const n = document.querySelector('nav').getBoundingClientRect(); return { tb: t.bottom, tt: t.top, nt: n.top, vh: innerHeight }; });
    ok(pos.tb <= pos.nt && pos.tt > pos.vh / 2, `${tag}: message sits at the bottom, above the menu ${JSON.stringify(pos)}`);
    const box = await page.locator('#toastMessage').boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(400);
    ok(await page.evaluate(() => document.getElementById('toastNotification').classList.contains('opacity-0')), `${tag}: tap closes the message`);

    // PIN: set, lock, unlock by touch
    await page.evaluate(() => {
      document.getElementById('pinNewInput').value = '258013'; document.getElementById('pinConfirmInput').value = '258013';
      document.getElementById('pinForm').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await page.waitForFunction(() => !!localStorage.getItem('jamnian_pin_v1') && !document.getElementById('pinSaveBtn').disabled, null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(300);
    await page.evaluate(() => document.getElementById('pinLockNowBtn').click());
    await page.waitForTimeout(500);
    ok(await page.evaluate(() => document.documentElement.classList.contains('pin-locked')), `${tag}: locked`);
    const sizes = await page.evaluate(() => [...document.querySelectorAll('#pinKeypad [data-pin-key]')].map(k => Math.round(k.getBoundingClientRect().width)));
    ok(sizes.length === 11 && Math.min(...sizes) >= 56, `${tag}: keys at least 56px: ${sizes.join(',')}`);
    const allIn = await page.evaluate(() => { const r = document.getElementById('pinKeypadPanel').getBoundingClientRect(); return [...document.querySelectorAll('#pinKeypad [data-pin-key]')].every(k => { const b = k.getBoundingClientRect(); return b.left >= r.left && b.right <= r.right; }); });
    ok(allIn, `${tag}: keys stay inside the panel`);
    for (const k of '1111') { const b = await page.locator(`[data-pin-key="${k}"]`).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(60); }
    const dots = await page.evaluate(() => document.querySelectorAll('#pinLockDots span.bg-gold').length);
    ok(dots === 4, `${tag}: 4 taps = 4 dots (one entry per tap): ${dots}`);
    for (let i = 0; i < 4; i++) { const b = await page.locator('[data-pin-key="del"]').boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(60); }
    for (const k of '258013') { const b = await page.locator(`[data-pin-key="${k}"]`).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(60); }
    await page.waitForFunction(() => !document.documentElement.classList.contains('pin-locked'), null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(300);
    ok(!(await page.evaluate(() => document.documentElement.classList.contains('pin-locked'))), `${tag}: delete + the right PIN by touch unlocks`);
    ok(errors.length === 0, `${tag}: no browser errors ` + JSON.stringify(errors));
    await context.close();
  }
  await browser.close();
  console.log(`${which}: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('FAIL crash ' + e.message.split('\n')[0]); process.exit(1); });
