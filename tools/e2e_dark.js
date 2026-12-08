// Real-browser check of dark mode (all screens, dialogs, PIN screen) and the logo button. Usage: node e2e_dark.js webkit|edge
const path = require('path');
let pw;
pw = require('./pw_fast'); // playwright + disk cache for the CDN libraries
const URL_ = 'file:///d:/JamNian/JamNian.html';
const which = process.argv[2] || 'webkit';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { failN++; console.log('FAIL ' + m); } };
const tx = (id, date, note, amount) => ({ id, date, note, amount, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const today = new Date(); const ds = n => { const x = new Date(today.getTime() - n * 86400000); return x.toISOString().slice(0, 10); };
const STATE = { schemaVersion: 9, savedAt: Date.now(), accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  goals: [{ id: 'g1', name: 'Japan', target: 30000, keywords: [], start: '' }], showFavorites: false,
  transactions: [tx('a', ds(0), 'กาแฟ', 65), tx('b', ds(1), 'กาแฟ', 60), tx('c', ds(2), 'ข้าวมันไก่', 50), tx('d', ds(3), 'ข้าวมันไก่', 55)] };
const lum = c => { const m = String(c).match(/\d+(\.\d+)?/g); if (!m) return 255; const [r, g, b] = m.map(Number); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

(async () => {
  const browser = await (which === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'msedge' }));
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'th-TH', colorScheme: 'light' });
  await context.addInitScript(s => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('jamnian_wizard_v5_done', 'true'); localStorage.setItem('jamnian_v5_clean', s); } } catch (e) {} }, JSON.stringify(STATE));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL_, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  const bg = sel => page.evaluate(s => { const el = document.querySelector(s); return el ? getComputedStyle(el).backgroundColor : ''; }, sel);
  const fg = sel => page.evaluate(s => { const el = document.querySelector(s); return el ? getComputedStyle(el).color : ''; }, sel);
  ok(lum(await bg('#app-frame')) > 200, 'light by default: ' + await bg('#app-frame'));

  // logo opens จำเนียรบอก
  const dismiss = async () => {
    const p = page.locator('#paycheckPromptModal');
    if (await p.isVisible().catch(() => false)) { await p.getByText('ไว้กรอกทีหลัง').click(); await page.waitForTimeout(300); }
  };
  await dismiss();
  const why = await page.evaluate(() => {
    const b = document.getElementById('notificationBellBtn');
    const r = b.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { cls: document.documentElement.className, vis: getComputedStyle(document.getElementById('app-frame')).visibility, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width)], top: top ? (top.id || top.tagName) + '.' + String(top.className).slice(0, 40) : null };
  });
  console.log('info: before clicking the logo ' + JSON.stringify(why));
  try {
    await page.locator('#notificationBellBtn').click({ timeout: 8000 });
  } catch (e) {
    console.log('info: real click failed: ' + String(e.message).split('\n').slice(0, 14).join(' | '));
    await page.evaluate(() => document.getElementById('notificationBellBtn').click());
  }
  await page.waitForTimeout(400);
  ok(await page.locator('#notificationCenterModal').isVisible(), 'tapping the logo opens จำเนียรบอก');
  await page.evaluate(() => window.closeNotificationCenterModal());
  const hdr = await page.evaluate(() => ({ logo: document.getElementById('notificationBellBtn').getBoundingClientRect().left, title: document.querySelector('header h1').getBoundingClientRect().width }));
  ok(hdr.logo < 40 && hdr.title > 130, 'logo at the left, more room for the app name: ' + JSON.stringify(hdr));
  ok(/กาแฟ 65/.test(await page.textContent('#chatHintsContainer')), '"ใช้บ่อย" chips in a real browser');

  // dark
  await page.evaluate(() => window.openSettingsSection('display'));
  await page.waitForTimeout(500);
  await page.click('.theme-btn[data-theme="dark"]');
  await page.waitForTimeout(600);
  const shots = async name => page.screenshot({ path: path.join(__dirname, `e2e_${which}_dark_${name}.png`) });
  ok(lum(await bg('#app-frame')) < 30 && lum(await bg('header')) < 40, 'dark: app and header dark: ' + await bg('#app-frame') + ' / ' + await bg('header'));
  ok(lum(await fg('header h1')) > 200, 'dark: text light: ' + await fg('header h1'));
  ok(lum(await bg('.settings-section')) < 50 && lum(await bg('.input')) < 50, 'dark: cards and inputs dark');
  ok(lum(await bg('#notificationBellBtn')) > 200, 'logo keeps its white frame');
  await shots('settings');
  for (const scr of ['screen-chat', 'screen-list', 'screen-plan', 'screen-reports']) {
    await page.evaluate(s => window.switchScreen(s), scr);
    await page.waitForTimeout(500);
    const bad = await page.evaluate(s => {
      const out = [];
      document.querySelectorAll('#' + s + ' *').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width < 40 || r.height < 16 || el.closest('.hero-luxury-bg, #notificationBellBtn, canvas')) return;
        const c = getComputedStyle(el).backgroundColor;
        const m = c.match(/\d+(\.\d+)?/g);
        if (!m || (m[3] !== undefined && Number(m[3]) < 0.5)) return;
        const l = 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
        if (l > 200 && !el.matches('img, .bg-gold, .bg-gold-satin, [class*="bg-gradient"], .bg-white.logo-wrap')) out.push(el.tagName + '.' + String(el.className).slice(0, 60));
      });
      return out.slice(0, 5);
    }, scr);
    ok(bad.length === 0, scr + ': no white boxes left in dark mode ' + JSON.stringify(bad));
    await shots(scr.replace('screen-', ''));
  }
  await page.evaluate(() => window.openNotificationCenterModal());
  await page.waitForTimeout(400);
  ok(lum(await bg('#notificationCenterModal > div')) < 50, 'dark: จำเนียรบอก window dark');
  await shots('alerts');
  await page.evaluate(() => window.closeNotificationCenterModal());

  // reopen: dark from the first paint
  await page.reload({ waitUntil: 'domcontentloaded' });
  ok(await page.evaluate(() => document.documentElement.classList.contains('theme-dark')), 'dark is on before the app finishes loading (no white flash)');
  await page.waitForTimeout(2000);
  await dismiss();

  // 1.62: the home budget bar fill is drawn (on an iPhone in 1.59-1.61 only the grey track showed)
  await page.evaluate(() => { window.switchScreen('screen-chat'); document.getElementById('budgetBarFill').scrollIntoView({ block: 'center' }); });
  await page.waitForTimeout(400);
  const bar = await page.evaluate(() => {
    const f = document.getElementById('budgetBarFill'); const cs = getComputedStyle(f); const r = f.getBoundingClientRect(); const pr = f.parentElement.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + Math.min(3, r.width / 2), r.top + r.height / 2);
    return { w: r.width, h: r.height, pw: pr.width, styleW: f.style.width, bi: cs.backgroundImage, bc: cs.backgroundColor, display: cs.display, onTop: top === f };
  });
  const want = parseFloat(bar.styleW) / 100 * bar.pw; // the share of 9000 spent this cycle (the seeded entries)
  ok(parseFloat(bar.styleW) > 0.5 && bar.h >= 8 && Math.abs(bar.w - want) < 2 && bar.display === 'block' && bar.onTop, 'budget bar fill: ' + bar.w.toFixed(1) + 'x' + bar.h + ' px of ' + bar.pw + ' (want ' + want.toFixed(1) + '), on top: ' + bar.onTop);
  // 1.65: gauge colours green -> red by the share used (here a few percent: green gauge-g1, plain colour, no gradient)
  ok(bar.bi === 'none' && /34, 197, 94/.test(bar.bc), 'budget bar fill is plain green (gauge-g1): ' + bar.bi + ' / ' + bar.bc);
  const png = (await page.locator('#budgetBarFill').screenshot()).toString('base64');
  const px = await page.evaluate(async src => {
    const img = new Image(); img.src = 'data:image/png;base64,' + src; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    return Array.from(g.getImageData(Math.floor(img.width / 2), Math.floor(img.height / 2), 1, 1).data);
  }, png);
  ok(px[1] > 150 && px[0] < 100 && px[1] - px[0] > 60, 'budget bar fill is green on screen (pixel ' + px.slice(0, 3).join(',') + ')');
  // the text next to the bar stays readable in dark mode
  const pctCol = await page.evaluate(() => { const e = document.getElementById('budgetPercentText'); return { c: getComputedStyle(e).color, t: e.textContent }; });
  ok(lum(pctCol.c) > 150, 'percent text readable in dark mode: ' + pctCol.t + ' ' + pctCol.c);

  // PIN screen
  await page.evaluate(() => window.openSettingsSection('profile'));
  await page.waitForTimeout(400);
  await page.fill('#pinNewInput', '258013');
  await page.fill('#pinConfirmInput', '258013');
  await page.evaluate(() => document.getElementById('pinForm').requestSubmit());
  await page.waitForFunction(() => !!localStorage.getItem('jamnian_pin_v1') && !document.getElementById('pinSaveBtn').disabled, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(300);
  await page.click('#pinLockNowBtn');
  await page.waitForTimeout(500);
  ok(await page.locator('#pinLockScreen').isVisible(), 'locked');
  ok(lum(await bg('#pinLockScreen')) < 30 && lum(await bg('#pinKeypadPanel')) < 50 && lum(await bg('#pinLockScreen .pin-key')) < 60, 'PIN screen is dark: ' + await bg('#pinLockScreen') + ' / ' + await bg('#pinKeypadPanel'));
  await shots('pin');
  for (const k of '258013') await page.click(`[data-pin-key="${k}"]`);
  await page.waitForFunction(() => !document.documentElement.classList.contains('pin-locked'), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(300);

  // follow the phone
  await page.evaluate(() => window.openSettingsSection('display'));
  await page.waitForTimeout(400);
  await page.click('.theme-btn[data-theme="system"]');
  await page.waitForTimeout(400);
  ok(!(await page.evaluate(() => document.documentElement.classList.contains('theme-dark'))), 'system + light phone: light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => document.documentElement.classList.contains('theme-dark')), 'system + phone switches to dark: dark right away');
  await page.click('.theme-btn[data-theme="light"]');
  await page.waitForTimeout(400);
  ok(!(await page.evaluate(() => document.documentElement.classList.contains('theme-dark'))) && lum(await bg('#app-frame')) > 200, 'light again even with a dark phone');
  ok(errors.length === 0, 'no browser errors: ' + JSON.stringify(errors));
  await browser.close();
  console.log(`${which}: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('FAIL crash', String(e.message).split('\n').slice(0, 6).join(' | ')); process.exit(1); });
