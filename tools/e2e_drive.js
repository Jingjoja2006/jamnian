// Real-browser check of the Google Drive backup with a pretend Google (no real account needed). Usage: node tools/e2e_drive.js
// Serves JamNian.html on http://localhost. Google's sign-in script and the Drive API are replaced by small fakes,
// so this checks the app's side: connect, automatic upload after an entry, the "tap again" bar, getting data back.
const http = require('http');
const fs = require('fs');
const path = require('path');
let pw;
try { pw = require('playwright'); } catch (e) { pw = require('playwright-core'); }
const FILE = fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..', 'JamNian.html') : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { failN++; console.log('FAIL ' + m); } };
const server = http.createServer((req, res) => {
  const p = req.url.split('?')[0];
  if (p === '/' || p === '/index.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(fs.readFileSync(FILE)); return; }
  res.writeHead(404); res.end('');
});
const tx = (id, note, amount) => ({ id, date: new Date().toISOString().slice(0, 10), note, amount, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const STATE = { schemaVersion: 9, savedAt: Date.now(), lang: 'th', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [tx('a', 'ข้าว', 50), tx('b', 'กาแฟ', 65)], firstBackupTipShown: true };

// pretend Drive: one file in the app folder
const drive = { file: null, uploads: 0, keyAsks: 0 };
async function fakeGoogle(context) {
  await context.route('https://accounts.google.com/gsi/client', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: `
    window.__keyAsks = 0;
    window.google = { accounts: { oauth2: {
      initTokenClient: cfg => ({ requestAccessToken: () => { window.__keyAsks++; setTimeout(() => cfg.callback({ access_token: 'tok' + window.__keyAsks, expires_in: 3600 }), 20); } }),
      revoke: (t, cb) => cb && cb()
    } } };` }));
  await context.route('https://www.googleapis.com/**', async r => {
    const req = r.request();
    const url = new URL(req.url());
    if (!/^Bearer tok/.test(req.headers()['authorization'] || '')) return r.fulfill({ status: 401, body: '{}' });
    if (url.pathname === '/drive/v3/files' && req.method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ files: drive.file ? [{ id: 'f1', modifiedTime: new Date().toISOString() }] : [] }) });
    if (url.pathname === '/drive/v3/files/f1' && url.searchParams.get('alt') === 'media') return r.fulfill({ status: 200, contentType: 'application/json', body: drive.file || '{}' });
    if (url.pathname === '/upload/drive/v3/files' && req.method() === 'POST') {
      const body = req.postData() || '';
      const parts = body.split(/--jamnian\d+/);
      const meta = JSON.parse(parts[1].split('\r\n\r\n')[1]);
      if (!(meta.parents || []).includes('appDataFolder')) return r.fulfill({ status: 400, body: 'not in app folder' });
      drive.file = parts[2].split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, '');
      drive.uploads++;
      return r.fulfill({ status: 200, contentType: 'application/json', body: '{"id":"f1"}' });
    }
    if (url.pathname === '/upload/drive/v3/files/f1' && req.method() === 'PATCH') { drive.file = req.postData(); drive.uploads++; return r.fulfill({ status: 200, contentType: 'application/json', body: '{"id":"f1"}' }); }
    return r.fulfill({ status: 404, body: '{}' });
  });
}

(async () => {
  await new Promise(r => server.listen(0, '::', r));
  const URL_ = 'http://localhost:' + server.address().port + '/';
  const browser = await pw.chromium.launch({ channel: 'msedge' });
  let context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await fakeGoogle(context);
  await context.addInitScript(s => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('jamnian_wizard_v5_done', 'true'); localStorage.setItem('jamnian_lang_v1', 'th'); localStorage.setItem('jamnian_simple_v1', '0'); localStorage.setItem('jamnian_v5_clean', s); } } catch (e) {} }, JSON.stringify(STATE));
  let page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL_, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('jamnian_v5_clean')));
  const text = id => page.evaluate(id => (document.getElementById(id) || {}).textContent || '', id);

  // 1. connect: one tap, first backup goes up
  await page.evaluate(() => window.openSettingsSection && window.openSettingsSection('backup'));
  await page.waitForTimeout(800);
  ok(await page.evaluate(() => document.getElementById('driveConnectBtn').style.display !== 'none'), 'Settings shows "Connect Google Drive"');
  await page.evaluate(() => document.getElementById('driveConnectBtn').click());
  await page.waitForTimeout(1500);
  let s = await st();
  ok(s.drive && s.drive.connected && s.drive.lastAt > 0 && drive.uploads === 1, 'connected and the first backup is in Drive');
  ok(JSON.parse(drive.file).transactions.length === 2, 'the Drive copy has both entries');
  ok(s.unsavedChangesCount === 0 && s.everExported === true, 'a Drive copy counts as backed up');
  ok(/สำรองอัตโนมัติอยู่/.test(await text('driveStatusText')), 'status: backing up automatically: ' + await text('driveStatusText'));
  ok(await page.evaluate(() => document.getElementById('homeBackupCard').style.display === 'none'), 'home: no backup reminder when all is safe');

  // 2. a new entry goes up by itself
  await page.evaluate(() => window.switchScreen('screen-chat'));
  await page.fill('#chatInput', 'ส้มตำ 60');
  await page.evaluate(() => document.querySelector('#chatEntryForm button[type="submit"]').click());
  await page.waitForTimeout(6000);
  ok(drive.uploads === 2 && JSON.parse(drive.file).transactions.length === 3, 'new entry: uploaded automatically after a few seconds (uploads: ' + drive.uploads + ')');
  // several quick entries: one upload
  for (const t of ['น้ำ 10', 'ขนม 20', 'ชา 30']) { await page.fill('#chatInput', t); await page.evaluate(() => document.querySelector('#chatEntryForm button[type="submit"]').click()); await page.waitForTimeout(300); }
  await page.waitForTimeout(6000);
  ok(drive.uploads === 3 && JSON.parse(drive.file).transactions.length === 6, '3 quick entries: one upload with all of them (uploads: ' + drive.uploads + ')');

  // 3. Google's key ran out: a bar asks for one tap
  await page.evaluate(() => localStorage.removeItem('jamnian_gdrive_token_v1'));
  await page.fill('#chatInput', 'ข้าวมันไก่ 50');
  await page.evaluate(() => document.querySelector('#chatEntryForm button[type="submit"]').click());
  await page.waitForTimeout(6000);
  ok(drive.uploads === 3, 'no key: nothing uploaded in the background');
  ok(await page.evaluate(() => document.getElementById('homeBackupCard').style.display === 'flex') && /แตะเพื่อสำรองขึ้น Google Drive/.test(await text('homeBackupCard')), 'home shows "tap to back up to Google Drive": ' + await text('homeBackupCard'));
  await page.evaluate(() => document.getElementById('homeBackupBtn').click());
  await page.waitForTimeout(1500);
  ok(drive.uploads === 4 && JSON.parse(drive.file).transactions.length === 7, 'one tap: new key and the backup is up');
  ok(await page.evaluate(() => document.getElementById('homeBackupCard').style.display === 'none'), 'bar gone after the backup');
  ok(errors.length === 0, 'no browser errors (1): ' + JSON.stringify(errors));
  await context.close();

  // 4. new phone: welcome screen -> get data from Google Drive
  context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await fakeGoogle(context);
  await context.addInitScript(() => { try { if (!localStorage.getItem('jamnian_lang_v1')) localStorage.setItem('jamnian_lang_v1', 'th'); } catch (e) {} });
  page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL_, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  ok(await page.evaluate(() => { const b = document.getElementById('wizardDriveRestoreBtn'); return !!b && b.style.display !== 'none' && getComputedStyle(document.getElementById('setupWizard')).display !== 'none'; }), 'new phone: welcome screen has "Get data from Google Drive"');
  await page.evaluate(() => document.getElementById('wizardDriveRestoreBtn').click());
  await page.waitForTimeout(2000);
  // if Google's script was not ready yet, the app asks for a second tap
  if (!(await page.evaluate(() => { const x = JSON.parse(localStorage.getItem('jamnian_v5_clean') || 'null'); return x && x.transactions && x.transactions.length; }))) {
    await page.evaluate(() => document.getElementById('wizardDriveRestoreBtn').click());
    await page.waitForTimeout(2000);
  }
  s = await page.evaluate(() => JSON.parse(localStorage.getItem('jamnian_v5_clean') || 'null'));
  ok(s && s.transactions.length === 7 && s.drive && s.drive.connected, 'all 7 entries back on the new phone, and Drive stays connected: ' + (s && s.transactions.length));
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('setupWizard')).display === 'none'), 'welcome screen closed after getting the data');
  ok(errors.length === 0, 'no browser errors (2): ' + JSON.stringify(errors));

  await browser.close();
  server.close();
  console.log(`drive: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('FAIL crash ' + e.message.split('\n')[0]); server.close(); process.exit(1); });
