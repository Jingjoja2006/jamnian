// Real-browser check of hide-amounts mode and the PIN lock. Usage: node e2e_privacy.js webkit|edge
const path = require('path');
let pw;
pw = require('./pw_fast'); // playwright + disk cache for the CDN libraries
const URL_ = 'file:///d:/JamNian/JamNian.html';
const which = process.argv[2] || 'webkit';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { failN++; console.log('FAIL ' + m); } };

(async () => {
  const browser = await (which === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'msedge' }));
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'th-TH' });
  await context.addInitScript(() => { try { localStorage.setItem('jamnian_wizard_v5_done', 'true'); if (!localStorage.getItem('jamnian_lang_v1')) localStorage.setItem('jamnian_lang_v1', 'th'); if (!localStorage.getItem('jamnian_simple_v1')) localStorage.setItem('jamnian_simple_v1', '0'); } catch (e) {} });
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

  // an entry so there is something to hide
  await page.fill('#chatInput', 'ข้าวมันไก่ 1234');
  await page.click('#chatEntryForm button[type="submit"]');
  await page.waitForTimeout(400);

  // header fits on a 390px phone
  const hdr = await page.evaluate(() => {
    const b = document.getElementById('notificationBellBtn').getBoundingClientRect();
    const h = document.querySelector('header').getBoundingClientRect();
    return { bellRight: Math.round(b.right), headerRight: Math.round(h.right), title: getComputedStyle(document.querySelector('header h1')).width };
  });
  ok(hdr.bellRight <= hdr.headerRight && parseFloat(hdr.title) >= 100, 'header buttons fit and the app name has room: ' + JSON.stringify(hdr));
  await page.screenshot({ path: path.join(__dirname, `e2e_${which}_privacy_header.png`), clip: { x: 0, y: 0, width: 390, height: 90 } });

  await page.click('#privacyToggleBtn');
  await page.waitForTimeout(500);
  const homeText = await page.evaluate(() => document.getElementById('screen-chat').innerText);
  ok(!/1,234/.test(homeText) && /฿•••••/.test(homeText), 'home: amounts hidden');
  await page.screenshot({ path: path.join(__dirname, `e2e_${which}_privacy_home.png`) });
  await page.click('[data-screen="screen-list"]');
  await page.waitForTimeout(400);
  const listText = await page.evaluate(() => document.getElementById('screen-list').innerText);
  ok(!/1,234/.test(listText), 'history: amounts hidden');
  await page.click('#screen-list .report-tab[data-report-view="screen-reports"]');
  await page.waitForTimeout(600);
  const repText = await page.evaluate(() => document.getElementById('screen-reports').innerText);
  ok(!/1,234/.test(repText), 'statistics: amounts hidden');
  await page.click('#privacyToggleBtn');
  await page.waitForTimeout(400);

  // 1.63 set-up: a limited budget of 14000 with about 48% spent (1234 from the entry above + 5552.59), saved before the PIN encrypts it
  await page.waitForTimeout(800);
  const seeded = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('jamnian_v5_clean') || 'null'); if (!st) return false;
    const first = (st.transactions || [])[0] || {};
    st.budget = { amount: 14000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false };
    st.transactions.push(Object.assign({}, first, { id: 'bar63', note: 'x', amount: 5552.59, type: 'expense' }));
    localStorage.setItem('jamnian_v5_clean', JSON.stringify(st));
    return true;
  });
  ok(seeded, 'budget data seeded');
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2000);
  await dismiss();
  // set a PIN in Settings
  await page.click('[data-screen="screen-settings"]');
  await page.click('details[data-section="profile"] > summary');
  await page.waitForTimeout(400);
  await page.fill('#pinNewInput', '258013');
  await page.fill('#pinConfirmInput', '258013');
  await page.click('#pinSaveBtn');
  await page.waitForFunction(() => !!localStorage.getItem('jamnian_pin_v1') && !document.getElementById('pinSaveBtn').disabled, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => !!localStorage.getItem('jamnian_pin_v1') && !!localStorage.getItem('jamnian_vault_v6') && !localStorage.getItem('jamnian_v5_clean')), 'PIN saved, data encrypted (no plain copy)');

  // reopen: lock shown, nothing of the app visible
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1500);
  ok(await page.locator('#pinLockScreen').isVisible(), 'reopen: lock screen shown');
  ok(await page.evaluate(() => [...document.querySelectorAll('#pinLockDots span')].filter(x => x.style.display !== 'none').length) === 6, 'six PIN dots');
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('app-frame')).visibility === 'hidden'), 'reopen: app hidden behind the lock');
  await page.screenshot({ path: path.join(__dirname, `e2e_${which}_privacy_lock.png`) });
  for (const k of ['1', '1', '2', '2', '3', '3']) await page.click(`[data-pin-key="${k}"]`);
  await page.waitForFunction(() => !/Checking|กำลังตรวจ/.test(document.getElementById('pinLockError').textContent) && /ไม่ถูกต้อง|Wrong/.test(document.getElementById('pinLockError').textContent), null, { timeout: 15000 }).catch(() => {});
  ok(await page.locator('#pinLockScreen').isVisible(), 'wrong PIN keeps it locked');
  for (const k of ['2', '5', '8', '0', '1', '3']) await page.click(`[data-pin-key="${k}"]`);
  await page.waitForFunction(() => !document.documentElement.classList.contains('pin-locked'), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(300);
  ok(!(await page.locator('#pinLockScreen').isVisible()), 'right PIN opens the app');
  await dismiss();
  ok(/1,234|6,786/.test(await page.evaluate(() => document.getElementById('screen-chat').innerText)), 'app usable after unlock (amount visible again)');

  // keyboard entry also works (desktop)
  await page.evaluate(() => document.getElementById('pinLockNowBtn').click());
  await page.waitForTimeout(200);
  await page.keyboard.type('258013');
  await page.waitForFunction(() => !document.documentElement.classList.contains('pin-locked'), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(300);
  ok(!(await page.locator('#pinLockScreen').isVisible()), 'keyboard digits unlock too');
  // 1.63: iPhone flow. PIN set, limited budget ~48% spent; reload, type the PIN, and the bar is filled right after unlock (no screen switch)
  await page.evaluate(() => document.getElementById('pinLockNowBtn').click());
  await page.waitForTimeout(200);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1500);
  ok(await page.locator('#pinLockScreen').isVisible(), 'bar flow: lock screen shown after reload');
  await page.keyboard.type('258013');
  await page.waitForFunction(() => !document.documentElement.classList.contains('pin-locked'), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(300); // no screen switch, only ~300 ms after unlock
  const bar = await page.evaluate(() => {
    const f = document.getElementById('budgetBarFill'), r = f.getBoundingClientRect(), p = f.parentElement.getBoundingClientRect();
    return { w: parseFloat(f.style.width), px: Math.round(r.width), trackPx: Math.round(p.width), bg: getComputedStyle(f).backgroundColor, cls: f.className, x: r.left, y: r.top, h: r.height, pct: document.getElementById('budgetPercentText').textContent };
  });
  ok(Math.round(bar.w) === 48 && bar.pct === '48%' && bar.px > 0 && Math.abs(bar.px / bar.trackPx - 0.48) < 0.03, 'bar filled right after unlock, width matches 48%: ' + JSON.stringify(bar));
  ok(/gauge-g1/.test(bar.cls) && /rgb\(34, 197, 94\)/.test(bar.bg), 'bar is green (48% used): ' + bar.bg);
  const shot = await page.locator('#budgetBarFill').screenshot(); // scrolls the bar into view (it sits below the first screen)
  const px = await page.evaluate(src => new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(Math.floor(im.width / 2), Math.floor(im.height / 2), 1, 1).data; res([d[0], d[1], d[2]]); }; im.src = src; }), 'data:image/png;base64,' + shot.toString('base64'));
  ok(px[1] > 150 && px[0] < 100 && px[1] > px[0] + 60, 'screenshot pixel in the bar is green: rgb(' + px.join(',') + ')');
  // 2.0: auto-lock after 3 minutes. Leaving the app covers it (so the phone's saved picture shows the lock screen, not
  // the home page); coming back within 3 minutes takes the cover away, after 3 minutes the app is locked.
  const leave = vis => page.evaluate(v => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, vis);
  await page.evaluate(() => { const s = document.getElementById('pinAutoLockSelect'); s.value = '3'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await leave('hidden');
  // (the app itself is not hidden under the cover: hiding and showing it left the iPhone top bar blank)
  const away = await page.evaluate(() => { const l = document.getElementById('pinLockScreen'), r = l.getBoundingClientRect(), bg = getComputedStyle(l).backgroundColor;
    return { cover: document.documentElement.classList.contains('pin-cover'), lock: getComputedStyle(l).display, full: r.width >= innerWidth - 1 && r.height >= innerHeight - 1, opaque: !/rgba\(.*, 0(\.\d+)?\)$|transparent/.test(bg), bg, z: getComputedStyle(l).zIndex }; });
  ok(away.cover && away.lock === 'flex' && away.full && away.opaque, 'leaving the app (3-min auto-lock): an opaque lock screen covers the whole page at once: ' + JSON.stringify(away));
  await leave('visible');
  const back = await page.evaluate(() => ({ cls: document.documentElement.className, frame: getComputedStyle(document.getElementById('app-frame')).visibility }));
  ok(!/pin-cover|pin-locked/.test(back.cls) && back.frame !== 'hidden', 'back within 3 minutes: app open again, no PIN asked: ' + back.cls);
  await leave('hidden');
  await page.evaluate(() => { const R = Date.now; Date.now = () => R() + 4 * 60000; });
  await leave('visible');
  ok(await page.evaluate(() => document.documentElement.classList.contains('pin-locked') && !document.documentElement.classList.contains('pin-cover')), 'back after 4 minutes: locked');
  ok(errors.length === 0, 'no browser errors: ' + JSON.stringify(errors));
  await browser.close();
  console.log(`\n${which}: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH ' + (e && e.stack || e)); process.exit(2); });
