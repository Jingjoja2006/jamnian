// Real-browser check of the published page WITH its Content-Security-Policy (1.59). Usage: node e2e_csp.js webkit|edge
// Serves d:\JamNian\pwa (index.html carries the CSP <meta>) on http://127.0.0.1, listens for every `securitypolicyviolation`
// event and CSP console message, and walks the main flows: first-run wizard, typed entries, quick-add favorite, category
// picker, edit / delete from Reports, charts, Plan tab, every Settings section, privacy eye, จำเนียรบอก, Excel and backup
// downloads, dark theme, the receipt reader (real OCR of a generated picture, files from vendor/tesseract/), PIN set + unlock.
// Expect zero violations and no page errors. Needs "node tools/build/build_pwa.js" first.
const http = require('http');
const fs = require('fs');
const path = require('path');
const pw = require('./pw_fast'); // playwright + disk cache for the internet libraries (fonts, receipt reader)
const DIR = path.resolve(fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..', 'pwa') : 'd:/JamNian/pwa');
const which = process.argv[2] || 'webkit';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { failN++; console.log('FAIL ' + m); } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/manifest+json', '.png': 'image/png', '.css': 'text/css', '.woff2': 'font/woff2', '.gz': 'application/gzip' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(DIR, p);
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(fs.readFileSync(f));
});

(async () => {
  if (!fs.existsSync(path.join(DIR, 'index.html'))) { console.log('FAIL run tools/build/build_pwa.js first'); process.exit(1); }
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port + '/';
  const indexHtml = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
  const cspM = indexHtml.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/);
  ok(!!cspM, 'the page served has the CSP <meta>');
  const csp = cspM ? cspM[1] : '';
  const allowedUrls = new Set((csp.match(/https:\/\/[^\s;]+/g) || []));

  const browser = await (which === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'msedge' }));
  console.log('browser: ' + which + ' ' + browser.version());
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 390, height: 844 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok', serviceWorkers: 'block' });
  const violations = [];
  const cspConsole = [];
  const pageErrors = [];
  const thirdParty = [], ownReq = [];
  const failedNet = [];
  await context.exposeFunction('jnCsp', v => { violations.push(v); });
  await context.addInitScript(() => {
    try { if (!localStorage.getItem('jamnian_lang_v1')) localStorage.setItem('jamnian_lang_v1', 'th'); } catch (e) {}
    try { if (!localStorage.getItem('jamnian_simple_v1')) localStorage.setItem('jamnian_simple_v1', '0'); } catch (e) {}
    try { Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true }); } catch (e) {}
    try { Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true }); } catch (e) {}
    // 2.0: the level-up pop-up can come in the middle of this walk-through (as for a real user): close it like a
    // user would, so it does not sit over the next button. Its own look is checked in e2e_layout.js.
    setInterval(() => { try { const m = document.getElementById('levelUpModal'); if (m && m.style.display === 'flex') { window.__jnLevelUps = (window.__jnLevelUps || 0) + 1; const c = m.querySelector('.xp-btn-soft'); if (c) c.click(); else m.style.display = 'none'; } } catch (e) {} }, 100);
    document.addEventListener('securitypolicyviolation', e => {
      try { window.jnCsp({ directive: e.violatedDirective, blocked: e.blockedURI, file: e.sourceFile, line: e.lineNumber, sample: (e.sample || '').slice(0, 80) }); } catch (x) {}
    });
  });
  const page = await context.newPage();
  page.on('pageerror', e => pageErrors.push(e.message));
  page.on('console', m => { const t = m.text(); if (/content[- ]security[- ]policy|refused to|violates the following/i.test(t)) cspConsole.push(t.slice(0, 220)); });
  page.on('request', r => {
    const u = r.url();
    if (u.startsWith(BASE)) ownReq.push(u.split('?')[0]);
    if (u.startsWith(BASE) || /^(data|blob|about):/.test(u)) return;
    thirdParty.push({ url: u, type: r.resourceType() });
  });
  page.on('requestfailed', r => { if (!r.url().startsWith(BASE)) failedNet.push(r.url()); });

  const nav = (id) => page.click(`nav [data-screen="${id}"]`);
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('jamnian_v5_clean') || 'null'));
  const dismissSalary = async () => {
    const p = page.locator('#paycheckPromptModal');
    if (await p.isVisible().catch(() => false)) { await p.getByText('ไว้กรอกทีหลัง').click(); await page.waitForTimeout(300); }
  };
  const chat = async text => { await nav('screen-chat'); await page.fill('#chatInput', text); await page.click('#chatEntryForm button[type="submit"]'); await page.waitForTimeout(450); };
  const openDetailsOf = async sel => {
    const scr = await page.evaluate(s => { const el = document.querySelector(s); let d = el; while ((d = d.parentElement && d.parentElement.closest('details'))) d.open = true; return el.closest('.screen').id; }, sel);
    await nav(scr === 'screen-reports' ? 'screen-list' : scr);
    await page.waitForTimeout(300);
  };
  const noNew = async (label, before) => { ok(violations.length === before && cspConsole.length === 0, label + (violations.length > before ? ' VIOLATION ' + JSON.stringify(violations.slice(before)) : '') + (cspConsole.length ? ' CONSOLE ' + cspConsole.join(' | ') : '')); };

  // ---------- 1. first run: the page loads under the policy, the wizard works ----------
  await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(2500);
  const libs = await page.evaluate(() => ({ lucide: typeof lucide, chart: typeof Chart, xlsx: typeof XLSX, tw: typeof tailwind, icons: document.querySelectorAll('svg.lucide').length,
    styled: getComputedStyle(document.getElementById('setupWizard')).position === 'fixed' }));
  ok(libs.lucide !== 'undefined' && libs.chart !== 'undefined' && libs.xlsx !== 'undefined' && libs.tw === 'undefined' && libs.icons > 3 && libs.styled, 'libraries from vendor/ run under the policy, icons drawn, compiled Tailwind applied: ' + JSON.stringify(libs));
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('setupWizard')).display !== 'none'), 'first-run wizard is shown');
  await page.fill('#wizardNameInput', 'นัท');
  const [wdl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }).catch(() => null), page.click('#wizardCreateVaultBtn')]);
  await page.waitForSelector('#wizardNextBtn', { state: 'visible', timeout: 10000 }); // step 2: "ready to use"
  await page.click('#wizardNextBtn');
  await page.waitForTimeout(800);
  await dismissSalary();
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('setupWizard')).display === 'none'), 'wizard finished (backup file offered: ' + (wdl ? wdl.suggestedFilename() : 'none') + ')');
  await noNew('first run: no violation', 0);

  // ---------- 2. typed entries ----------
  await chat('กาแฟ 65');
  await chat('ข้าว 120');
  let s = await state();
  ok(s && s.transactions.length === 2, 'two typed entries saved');
  await noNew('typing entries: no violation', 0);

  // ---------- 3. quick-add favorite (seed one, reopen) ----------
  await page.evaluate(() => { const o = JSON.parse(localStorage.getItem('jamnian_v5_clean')); o.favorites = [{ id: 'fav_t1', title: 'ชานม', amount: 40 }]; o.savedAt = Date.now() + 1000; localStorage.setItem('jamnian_v5_clean', JSON.stringify(o)); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2500);
  await dismissSalary();
  await nav('screen-chat');
  const favN = await page.locator('#quickFavoritesContainer .favorite-action-btn').count();
  ok(favN === 1, 'favorite button is shown (' + favN + ')');
  await page.click('#quickFavoritesContainer .favorite-action-btn');
  await page.waitForTimeout(500);
  s = await state();
  ok(s.transactions.length === 3 && s.transactions.some(t => t.amount === 40), 'quick-add favorite saved an entry');

  // ---------- 4. category picker (a word the app does not know) ----------
  await nav('screen-chat');
  await page.fill('#chatInput', 'xqzvk 77');
  await page.waitForTimeout(500);
  const pickBtn = page.locator('#previewPickTagBtn');
  if (await pickBtn.isVisible().catch(() => false)) {
    await pickBtn.click();
    await page.waitForSelector('#tagPickModal', { state: 'visible', timeout: 5000 });
    await page.click('#tagPickList [data-pick-tag]');
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => getComputedStyle(document.getElementById('tagPickModal')).display === 'none'), 'category picker: chose a category, picker closed');
  } else ok(false, 'category picker button (#previewPickTagBtn) is shown for an unknown word');
  await page.click('#chatEntryForm button[type="submit"]');
  await page.waitForTimeout(500);
  s = await state();
  ok(s.transactions.length === 4 && s.transactions.some(t => t.amount === 77 && t.tagId !== 'other'), 'entry saved in the chosen category');

  // ---------- 5. Reports: row click opens the edit sheet, then delete with confirm ----------
  await nav('screen-list');
  await page.waitForTimeout(500);
  const rowN = await page.locator('#transactionTableBody tr[data-action="openEditModal"]').count();
  ok(rowN >= 3, 'report rows are clickable (data-action) : ' + rowN);
  await page.click('#transactionTableBody tr[data-action="openEditModal"]');
  await page.waitForSelector('#editModal', { state: 'visible', timeout: 5000 });
  ok((await page.inputValue('#editTxId')).startsWith('tx_'), 'clicking a row opens the edit sheet for that entry');
  await page.click('#editModal [data-action="closeEditModal"]');
  await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.getElementById('editModal').style.display === 'none'), '× closes the edit sheet');
  await page.click('#transactionTableBody tr[data-action="openEditModal"]');
  await page.waitForSelector('#editModal', { state: 'visible', timeout: 5000 });
  await page.click('#editModal [data-action="deleteActiveTransaction"]');
  await page.waitForSelector('#actionConfirmModal', { state: 'visible', timeout: 5000 });
  await page.click('#actionConfirmOkBtn');
  await page.waitForTimeout(500);
  s = await state();
  ok(s.transactions.length === 3, 'delete with confirm removed one entry');
  await noNew('Reports edit/delete: no violation', 0);

  // ---------- 6. charts ----------
  await page.click('#screen-list .report-tab[data-report-view="screen-reports"]');
  await page.waitForTimeout(1200);
  const charts = await page.evaluate(() => ({ canvases: document.querySelectorAll('#screen-reports canvas').length, chartObjs: window.Chart && Chart.instances ? Object.keys(Chart.instances).length : -1 }));
  ok(charts.canvases >= 1 && charts.chartObjs !== 0, 'charts tab draws: ' + JSON.stringify(charts));
  await noNew('charts: no violation', 0);

  // ---------- 7. Plan tab: add a goal and a monthly bill, delete the bill ----------
  await nav('screen-plan');
  await openDetailsOf('#goalForm');
  await page.fill('#goalNameInput', 'ไปญี่ปุ่น');
  await page.fill('#goalTargetInput', '30000');
  await page.click('#goalSaveBtn');
  await page.waitForTimeout(400);
  s = await state();
  ok(s.goals && s.goals.length === 1, 'Plan tab: goal added');
  await openDetailsOf('#addRecurringForm');
  await page.fill('#newRecurringTitle', 'ค่าเน็ต');
  await page.fill('#newRecurringAmount', '599');
  await page.fill('#newRecurringDay', '5');
  await page.click('#recurringSaveBtn');
  await page.waitForTimeout(500);
  s = await state();
  ok(s.recurring && s.recurring.length === 1, 'Plan tab: monthly bill added');
  await page.click('[data-remove-rec]');
  await page.waitForTimeout(300);
  if (await page.locator('#actionConfirmModal').isVisible().catch(() => false)) await page.click('#actionConfirmOkBtn');
  await page.waitForTimeout(500);
  s = await state();
  ok(s.recurring.length === 0, 'Plan tab: monthly bill deleted');
  await noNew('Plan tab: no violation', 0);

  // ---------- 8. every Settings section ----------
  const keys = await page.evaluate(() => [...document.querySelectorAll('details[data-section]')].map(d => d.getAttribute('data-section')));
  for (const k of keys) { await page.evaluate(x => window.openSettingsSection(x), k); await page.waitForTimeout(120); }
  ok(keys.length >= 8, 'opened all ' + keys.length + ' Settings sections');
  await noNew('Settings: no violation', 0);

  // ---------- 9. privacy eye, จำเนียรบอก ----------
  await page.click('#privacyToggleBtn');
  await page.waitForTimeout(300);
  ok((await page.getAttribute('#privacyToggleBtn', 'aria-pressed')) === 'true', 'privacy eye hides the amounts');
  await page.click('#privacyToggleBtn');
  await page.waitForTimeout(300);
  ok((await page.getAttribute('#privacyToggleBtn', 'aria-pressed')) === 'false', 'privacy eye shows them again');
  await page.click('#notificationBellBtn');
  await page.waitForSelector('#notificationCenterModal', { state: 'visible', timeout: 5000 });
  ok(true, 'จำเนียรบอก bell opens the message sheet');
  await page.click('#notifyAckBtn');
  await page.waitForTimeout(400);
  await page.evaluate(() => { const m = document.getElementById('notificationCenterModal'); if (m && m.style.display !== 'none') window.closeNotificationCenterModal(); });
  ok(await page.evaluate(() => document.getElementById('notificationCenterModal').style.display === 'none'), 'จำเนียรบอก closes');
  await noNew('privacy + bell: no violation', 0);

  // ---------- 10. Excel export, backup export ----------
  await page.evaluate(() => window.switchScreen('screen-list')); // the entries view (the charts view was open)
  await page.waitForTimeout(400);
  await page.click('#exportExcelBtn');
  await page.waitForSelector('#excelExportModal', { state: 'visible', timeout: 5000 });
  await page.click('#xpModeBtns [data-xp-mode="year"]');
  const [xdl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('#xpOkBtn')]);
  const xp = path.join(__dirname, 'e2e_csp_' + which + '_report.xlsx');
  await xdl.saveAs(xp);
  ok(/\.xlsx$/i.test(xdl.suggestedFilename()) && fs.statSync(xp).size > 1000, 'Excel file downloaded under the policy: ' + xdl.suggestedFilename() + ' ' + fs.statSync(xp).size + ' bytes');
  try { fs.unlinkSync(xp); } catch (e) {}
  await page.evaluate(() => window.openSettingsSection('backup'));
  await page.waitForTimeout(400);
  const [jdl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('details[data-section="backup"] button[data-action="triggerExportVaultJson"]')]);
  ok(/^JamNian_Vault_\d{4}-\d{2}-\d{2}\.json$/.test(jdl.suggestedFilename()), 'backup file downloaded under the policy: ' + jdl.suggestedFilename());
  await noNew('exports: no violation', 0);

  // ---------- 11. dark theme ----------
  await page.evaluate(() => window.openSettingsSection('display'));
  await page.waitForTimeout(400);
  await page.click('.theme-btn[data-theme="dark"]');
  await page.waitForTimeout(500);
  ok(await page.evaluate(() => document.documentElement.classList.contains('theme-dark')), 'dark theme on');
  await page.reload({ waitUntil: 'domcontentloaded' });
  ok(await page.evaluate(() => document.documentElement.classList.contains('theme-dark')), 'dark theme applied by the first inline script (allowed by its hash)');
  await page.waitForTimeout(2200);
  await dismissSalary();

  // ---------- 12. receipt reader ----------
  await nav('screen-chat');
  await page.click('#receiptOpenBtn');
  await page.waitForSelector('#receiptModal', { state: 'visible', timeout: 5000 });
  ok(true, 'receipt window opens');
  const mark = thirdParty.length, mark2 = ownReq.length;
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 600; c.height = 200; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 200); g.fillStyle = '#000'; g.font = 'bold 48px sans-serif'; g.fillText('TOTAL 125.50', 30, 110);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.setInputFiles('#receiptFileInput', { name: 'r.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.waitForFunction(() => document.getElementById('receiptForm').style.display !== 'none' || /อ่านรูปไม่ได้/.test(document.getElementById('receiptStatus').textContent), null, { timeout: 150000 }).catch(() => {});
  const rr = await page.evaluate(() => ({ form: document.getElementById('receiptForm').style.display !== 'none', amount: document.getElementById('receiptAmount').value, status: document.getElementById('receiptStatus').textContent }));
  // 2.0: the reader's files are same-site (vendor/tesseract/), so this always runs: no internet needed
  const ocrReq = ownReq.filter(u => u.startsWith(BASE + 'vendor/tesseract/')).map(u => u.slice(BASE.length));
  ok(rr.form && Number(rr.amount) === 125.5, 'receipt reader (Tesseract from this site, WebAssembly in a worker file) read the total under the policy: ' + rr.amount + ' ' + rr.status);
  console.log('  receipt reader files: ' + ocrReq.join(' , '));
  const want = ['vendor/tesseract/tesseract.min.js', 'vendor/tesseract/worker.min.js', 'vendor/tesseract/lang/tha.traineddata.gz', 'vendor/tesseract/lang/eng.traineddata.gz'];
  ok(want.every(w => ocrReq.includes(w)) && ocrReq.some(u => /^vendor\/tesseract\/core\/tesseract-core(-simd)?-lstm\.wasm\.js$/.test(u)), 'receipt reader loaded its script, worker, core and both language files from vendor/tesseract/');
  ok(ownReq.slice(mark2).every(u => u.startsWith(BASE)) && thirdParty.slice(mark).every(r => /bot-holidays\.kawin\.dev/.test(r.url)), 'the receipt reader contacted no other site');
  await page.evaluate(() => window.closeReceiptModal());

  // ---------- 13. PIN: set, reload, unlock ----------
  await page.evaluate(() => window.openSettingsSection('privacy'));
  await page.waitForTimeout(500);
  await page.fill('#pinNewInput', '258013');
  await page.fill('#pinConfirmInput', '258013');
  await page.evaluate(() => document.getElementById('pinForm').requestSubmit());
  await page.waitForFunction(() => { const b = document.getElementById('pinSaveBtn'); return !!localStorage.getItem('jamnian_pin_v1') && b && !b.disabled; }, null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1200);
  ok(await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('jamnian_pin_v1')).v === 2 && !!localStorage.getItem('jamnian_vault_v6'); } catch (e) { return false; } }), 'PIN set: data encrypted under the policy');
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2500);
  ok(await page.locator('#pinLockScreen').isVisible(), 'after reload the PIN lock shows');
  for (const k of '258013') await page.click(`[data-pin-key="${k}"]`);
  await page.waitForTimeout(2500);
  await dismissSalary();
  ok(!(await page.locator('#pinLockScreen').isVisible()) && await page.locator('#app-frame').isVisible(), 'the PIN unlocks the app');

  // ---------- result ----------
  const hosts = [...new Set(thirdParty.map(r => new URL(r.url).hostname))].sort();
  console.log('  other sites contacted: ' + hosts.join(', '));
  ok(hosts.every(h => h === 'bot-holidays.kawin.dev'), 'only bot-holidays.kawin.dev was contacted: ' + hosts.join(', '));
  ok(!allowedUrls.size || [...allowedUrls].every(u => /^https:\/\/bot-holidays\.kawin\.dev/.test(u)), 'the policy lists no other https address');
  const fontReq = ownReq.filter(u => /\.woff2$/.test(u));
  ok(fontReq.length > 0, 'fonts came from this site (' + fontReq.length + ' woff2 requests)');
  ok(violations.length === 0, 'zero securitypolicyviolation events: ' + JSON.stringify(violations.slice(0, 5)));
  ok(cspConsole.length === 0, 'zero CSP console messages: ' + cspConsole.slice(0, 3).join(' | '));
  ok(pageErrors.length === 0, 'no page errors: ' + JSON.stringify(pageErrors));
  await browser.close();
  server.close();
  console.log(`\ncsp ${which}: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('FAIL crash ' + (e && e.stack || e)); try { server.close(); } catch (x) {} process.exit(1); });
