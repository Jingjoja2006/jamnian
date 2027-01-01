// Real-browser end-to-end test of JamNian.html opened from disk (file://), like HTML Keep.
// Covers the only outside connections: holiday sync (internet), JSON backup/restore, Excel export.
// Usage: node e2e.js edge|webkit
const fs = require('fs');
const path = require('path');
let pw;
pw = require('./pw_fast'); // playwright + disk cache for the CDN libraries
const FILE = 'd:/JamNian/JamNian.html';
const URL_ = 'file:///' + FILE.replace(/\\/g, '/');
const OUT = __dirname;
const which = process.argv[2] || 'edge';

let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { failN++; console.log('FAIL ' + m); } };

async function newPage(browser, { wizardDone = true } = {}) {
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 390, height: 844 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await context.addInitScript(done => {
    if (done) { try { localStorage.setItem('jamnian_wizard_v5_done', 'true'); } catch (e) {} }
    // these checks were written in Thai; a new install would start in English
    try { if (!localStorage.getItem('jamnian_lang_v1')) localStorage.setItem('jamnian_lang_v1', 'th'); } catch (e) {}
    try { if (!localStorage.getItem('jamnian_simple_v1')) localStorage.setItem('jamnian_simple_v1', '0'); } catch (e) {}
    // no OS share sheet during automated runs: the app falls back to a normal download
    try { Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true }); } catch (e) {}
    try { Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true }); } catch (e) {}
    // 2.0: a level-up pop-up in the middle of the walk-through is closed like a user would (checked in e2e_layout.js)
    setInterval(() => { try { const m = document.getElementById('levelUpModal'); if (m && m.style.display === 'flex') { const c = m.querySelector('.xp-btn-soft'); if (c) c.click(); else m.style.display = 'none'; } } catch (e) {} }, 100);
  }, wizardDone);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(URL_, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(2500);
  // first open of a new budget cycle asks for the salary: answer "later", like a user would
  await dismissSalaryPrompt(page);
  return { context, page, errors };
}
async function dismissSalaryPrompt(page) {
  const prompt = page.locator('#paycheckPromptModal');
  if (await prompt.isVisible().catch(() => false)) {
    page.paycheckPromptSeen = true;
    await prompt.getByText('ไว้กรอกทีหลัง').click();
    await page.waitForTimeout(300);
    return true;
  }
  return false;
}
const promptVisible = page => page.locator('#paycheckPromptModal').isVisible().catch(() => false);
const state = page => page.evaluate(() => JSON.parse(localStorage.getItem('jamnian_v5_clean') || 'null'));
const nav = (page, id) => page.click(`nav [data-screen="${id}"], [data-screen="${id}"]`);
async function openSection(page, key) {
  const scr = await page.evaluate(k => document.querySelector(`details[data-section="${k}"]`).closest('.screen').id, key);
  await nav(page, scr);
  const open = await page.evaluate(k => document.querySelector(`details[data-section="${k}"]`).open, key);
  if (!open) await page.click(`details[data-section="${key}"] > summary`);
  await page.waitForTimeout(400);
}
async function chat(page, text) {
  await nav(page, 'screen-chat');
  await page.fill('#chatInput', text);
  await page.click('#chatEntryForm button[type="submit"]');
  await page.waitForTimeout(400);
}

(async () => {
  const launch = which === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'msedge' });
  const browser = await launch;
  console.log('browser: ' + which + ' ' + browser.version());

  // ---------- 1. load from disk, libraries from vendor\ (1.59: no Tailwind script any more; its styles are compiled) ----------
  let { context, page, errors } = await newPage(browser);
  const libs = await page.evaluate(() => ({ tw: typeof tailwind, lucide: typeof lucide, chart: typeof Chart, xlsx: typeof XLSX,
    styled: getComputedStyle(document.getElementById('setupWizard')).position === 'fixed' }));
  ok(libs.tw === 'undefined' && libs.lucide !== 'undefined' && libs.chart !== 'undefined' && libs.xlsx !== 'undefined' && libs.styled, 'vendor libraries loaded, compiled Tailwind applied: ' + JSON.stringify(libs));
  ok(!(await page.locator('#paycheckPromptModal').isVisible()), 'salary prompt closes with "ไว้กรอกทีหลัง" (shown: ' + !!page.paycheckPromptSeen + ')');
  await page.screenshot({ path: path.join(OUT, `e2e_${which}_1_home.png`) });

  // ---------- 2. holiday sync over the internet ----------
  await openSection(page, 'holidays');
  const synced = async () => page.evaluate(() => document.getElementById('holidaySyncStatus').textContent);
  // 1.65: the sync runs by itself on the first open of the day; Settings shows "ซิงก์ล่าสุด: <date time>"
  let st = await synced();
  if (!/ซิงก์ล่าสุด: /.test(st)) {
    await page.waitForTimeout(3000);
    if (!/ซิงก์ล่าสุด: /.test(await synced()) && !(await page.locator('#holidaySyncBtn').isDisabled())) await page.click('#holidaySyncBtn');
    try { await page.waitForFunction(() => /ซิงก์ล่าสุด: /.test(document.getElementById('holidaySyncStatus').textContent), null, { timeout: 30000 }); } catch (e) {}
    st = await synced();
  }
  ok(/ซิงก์ล่าสุด: /.test(st) && /ซิงก์สำเร็จ/.test((await state(page)).botHolidaysStatus || ''), 'holiday sync from the internet: ' + st);
  let s = await state(page);
  const yearsSynced = [...new Set(Object.keys(s.botHolidays || {}).map(d => d.slice(0, 4)))].sort();
  ok(Object.keys(s.botHolidays || {}).length > 10 && s.botHolidaysSyncedAt > 0, 'synced holidays stored: ' + Object.keys(s.botHolidays || {}).length + ' days, years ' + yearsSynced.join(','));
  const upcoming = await page.evaluate(() => document.getElementById('holidayPlanList').textContent.replace(/\s+/g, ' ').trim());
  ok(upcoming.length > 10, 'upcoming holiday list: ' + upcoming.slice(0, 160));
  await page.screenshot({ path: path.join(OUT, `e2e_${which}_2_holidays.png`), fullPage: false });

  // custom holiday
  await page.fill('#newHolidayDate', '2027-03-15');
  await page.fill('#newHolidayName', 'หยุดบริษัท');
  await page.click('#addCustomHolidayForm button[type="submit"]');
  await page.waitForTimeout(300);
  s = await state(page);
  ok((s.budget.customHolidays || []).some(h => h.date === '2027-03-15'), 'custom holiday saved');

  // ---------- 3. goals + typed entries ----------
  await openSection(page, 'goal');
  await page.fill('#goalNameInput', 'ไปญี่ปุ่น');
  await page.fill('#goalTargetInput', '30000');
  await page.click('#goalSaveBtn');
  await page.waitForTimeout(300);
  s = await state(page);
  ok(s.goals.length === 1 && s.goals[0].name === 'ไปญี่ปุ่น', 'goal created from the form');
  await chat(page, 'กาแฟ 65');
  await chat(page, 'ญี่ปุ่น 500');
  await chat(page, 'ข้าว 120');
  s = await state(page);
  const jp = s.transactions.find(t => t.amount === 500);
  ok(s.transactions.length === 3 && jp && jp.tagId === 'savings' && jp.goalId === s.goals[0].id, 'typed entries saved, "ญี่ปุ่น 500" went to the goal');
  await page.screenshot({ path: path.join(OUT, `e2e_${which}_3_chat.png`) });

  // ---------- 4. history summary card ----------
  await nav(page, 'screen-list');
  await page.waitForTimeout(400);
  const sumTxt = await page.evaluate(() => document.getElementById('historySummaryCard').textContent.replace(/\s+/g, ' ').trim());
  // 1.67: the list opens on รายวัน (today)
  ok(/สรุปวันนี้/.test(sumTxt) && /฿685\.00/.test(sumTxt) && /3 รายการ/.test(sumTxt), 'history summary card: ' + sumTxt);
  const cardBox = await page.locator('#historySummaryCard').boundingBox();
  ok(cardBox && cardBox.y + cardBox.height <= 844 + 400, 'summary card position y=' + (cardBox && Math.round(cardBox.y)));
  await page.locator('#historySummaryCard').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(OUT, `e2e_${which}_4_history.png`) });

  // ---------- 5. Excel export, then read the real file ----------
  // 1.58: the button opens a period picker; choose the whole year (holds today's entries), then export
  await page.click('#exportExcelBtn');
  await page.waitForSelector('#excelExportModal', { state: 'visible', timeout: 5000 });
  await page.click('#xpModeBtns [data-xp-mode="year"]');
  ok(!(await page.locator('#xpOkBtn').isDisabled()) && /3/.test(await page.locator('#xpCount').textContent()), 'period picker counts 3 entries: ' + (await page.locator('#xpCount').textContent()).trim());
  const [xdl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('#xpOkBtn')]);
  const xlsxPath = path.join(OUT, `e2e_${which}_report` + path.extname(xdl.suggestedFilename() || '.xlsx'));
  await xdl.saveAs(xlsxPath);
  const xb64 = fs.readFileSync(xlsxPath).toString('base64');
  ok(fs.statSync(xlsxPath).size > 1000 && /\.xlsx$/i.test(xdl.suggestedFilename()), 'Excel file downloaded: ' + xdl.suggestedFilename() + ' ' + fs.statSync(xlsxPath).size + ' bytes');
  const sheet = await page.evaluate(b64 => {
    const wb = XLSX.read(b64, { type: 'base64', cellStyles: true });
    const E = wb.Sheets['รายการ'];
    const a1 = E && E.A1;
    const s = a1 && a1.s;
    const styleInfo = s ? JSON.stringify(s) : '';
    return { sheets: wb.SheetNames, rows: E ? XLSX.utils.sheet_to_json(E) : [], styleInfo, hasA1: !!a1 };
  }, xb64);
  const goalRow = sheet.rows.find(r => r['เป้าหมายออม'] === 'ไปญี่ปุ่น');
  const entryRows = sheet.rows.filter(r => r['รายการ'] !== undefined && r['รายการ'] !== '');
  ok(sheet.sheets.join('|') === 'สรุป|รายการ' && entryRows.length === 3 && goalRow && [goalRow['รายจ่าย'], goalRow['เงินออม'], goalRow['โอนเงิน']].includes(500), 'Excel content readable, sheet "รายการ", goal column filled: sheets=' + sheet.sheets.join('|') + ' rows=' + entryRows.length);
  ok(sheet.rows.some(r => String(r['วันที่']).startsWith('รวม')), 'total row present');
  // style (bold header): only checked when the library hands styles back on read
  if (/"bold":true|"b":1|"b":true/.test(sheet.styleInfo)) ok(true, 'header cell is bold');
  else if (sheet.styleInfo) { ok(/EADBC0/i.test(sheet.styleInfo), 'header cell keeps its style in the real file (fill colour; bold flag is not read back by the library)'); }
  else console.log('  note: library does not expose styles on read, bold check skipped');

  // ---------- 6. JSON backup from Settings ----------
  await openSection(page, 'backup');
  const [jdl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('details[data-section="backup"] button[data-action="triggerExportVaultJson"]')]);
  const jsonPath = path.join(OUT, `e2e_${which}_vault.json`);
  await jdl.saveAs(jsonPath);
  const vault = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  ok(/^JamNian_Vault_\d{4}-\d{2}-\d{2}\.json$/.test(jdl.suggestedFilename()) && vault.transactions.length === 3 && vault.goals.length === 1 && Object.keys(vault.botHolidays || {}).length > 10, 'JSON backup file complete (transactions, goals, synced holidays)');
  s = await state(page);
  ok(s.everExported === true && s.unsavedChangesCount === 0, 'backup marked as done after the download');
  // backup from the notification center button too
  // 1.49: จำเนียรบอก has no backup button any more, only "รับทราบ"
  const nb = await page.evaluate(() => { openNotificationCenterModal(); const m = document.getElementById('notificationCenterModal'); const r = { backup: !!m.querySelector('.pt-2 button[data-action="triggerExportVaultJson"]'), ack: (document.getElementById('notifyAckBtn') || {}).textContent }; closeNotificationCenterModal(); return r; });
  ok(!nb.backup && /รับทราบ/.test(nb.ack || '') && !/อ่านแล้ว/.test(nb.ack || ''), 'จำเนียรบอก: only "รับทราบ": ' + JSON.stringify(nb));
  // close and reopen the app (same storage): data stays, salary prompt answered "later" does not come back
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2500);
  ok(!(await promptVisible(page)), 'reopen: salary prompt does not come back after "ไว้กรอกทีหลัง"');
  s = await state(page);
  ok(s.transactions.length === 3 && s.goals.length === 1 && Object.keys(s.botHolidays || {}).length > 10, 'reopen: data and synced holidays still there');
  ok(errors.length === 0, 'no browser errors (device 1): ' + JSON.stringify(errors));
  await context.close();

  // ---------- 7. restore on a brand-new device (Settings) ----------
  ({ context, page, errors } = await newPage(browser));
  await page.setInputFiles('#jsonFileInput', jsonPath);
  await page.waitForTimeout(2500);
  ok(!(await promptVisible(page)), 'restore: salary prompt already answered on the old device does not pop up');
  await dismissSalaryPrompt(page);
  s = await state(page);
  ok(s && s.transactions.length === 3 && s.goals.length === 1 && s.transactions.find(t => t.amount === 500).goalId === s.goals[0].id, 'restore: entries and goal link back');
  ok((s.budget.customHolidays || []).some(h => h.date === '2027-03-15') && Object.keys(s.botHolidays || {}).length > 10, 'restore: custom and synced holidays back');
  await nav(page, 'screen-list');
  await page.waitForTimeout(300);
  const sum2 = await page.evaluate(() => document.getElementById('historySummaryCard').textContent.replace(/\s+/g, ' ').trim());
  ok(sum2 === sumTxt, 'restored history summary identical');
  ok(errors.length === 0, 'no browser errors (device 2): ' + JSON.stringify(errors));
  await context.close();

  // ---------- 8. restore from the first-run setup screen ----------
  ({ context, page, errors } = await newPage(browser, { wizardDone: false }));
  const wizardShown = await page.evaluate(() => { const w = document.getElementById('setupWizard'); return !!w && getComputedStyle(w).display !== 'none'; });
  await page.setInputFiles('#jsonFileInput', jsonPath);
  await page.waitForTimeout(2500);
  await dismissSalaryPrompt(page);
  s = await state(page);
  const wizardAfter = await page.evaluate(() => { const w = document.getElementById('setupWizard'); return !!w && getComputedStyle(w).display !== 'none'; });
  ok(wizardShown && !wizardAfter && s.transactions.length === 3, 'first-run restore closes the setup screen and loads data');
  // a broken file is rejected and keeps data
  const badPath = path.join(OUT, 'e2e_bad.json');
  fs.writeFileSync(badPath, '{not json');
  await page.setInputFiles('#jsonFileInput', badPath);
  await page.waitForTimeout(600);
  s = await state(page);
  ok(s.transactions.length === 3, 'broken file rejected, data kept');
  ok(errors.length === 0, 'no browser errors (device 3): ' + JSON.stringify(errors));
  await context.close();

  await browser.close();
  console.log(`\n${which}: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH ' + (e && e.stack || e)); process.exit(2); });
