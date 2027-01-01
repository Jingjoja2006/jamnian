// Real-browser check: the PIN survives a restart that clears localStorage (IndexedDB copy). Usage: node e2e_pinpersist.js webkit|edge
let pw;
pw = require('./pw_fast'); // playwright + disk cache for the CDN libraries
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

  // set a PIN (data becomes encrypted)
  await page.evaluate(() => window.openSettingsSection('privacy'));
  await page.waitForTimeout(500);
  await page.fill('#pinNewInput', '258013');
  await page.fill('#pinConfirmInput', '258013');
  await page.evaluate(() => document.getElementById('pinForm').requestSubmit());
  await page.waitForFunction(() => { const b = document.getElementById('pinSaveBtn'); return !!localStorage.getItem('jamnian_pin_v1') && b && !b.disabled; }, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1200); // the IndexedDB copies (PIN record, encrypted data) are written a moment after localStorage
  ok(await page.evaluate(() => { try { const r = JSON.parse(localStorage.getItem('jamnian_pin_v1')); return r.v === 2 && !r.hash && !!localStorage.getItem('jamnian_vault_v6') && !localStorage.getItem('jamnian_v5_clean'); } catch (e) { return false; } }), 'PIN set (v2 record, encrypted data, no plain copy)');

  // simulate a restart that wipes localStorage but keeps IndexedDB
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2500);
  ok(await page.locator('#pinLockScreen').isVisible(), 'after the restart the PIN lock is back');
  ok(!(await page.locator('#app-frame').isVisible()), 'app content hidden behind the lock');
  for (const k of '258013') await page.click(`[data-pin-key="${k}"]`);
  await page.waitForTimeout(2500);
  await dismiss();
  ok(!(await page.locator('#pinLockScreen').isVisible()) && await page.locator('#app-frame').isVisible(), 'same PIN unlocks, no need to set it again');
  await page.waitForTimeout(1500); // the unlocked data is saved again (encrypted) right after the PIN
  // open the saved (encrypted) data in the page with the PIN, the same way the app does
  const s = await page.evaluate(async pin => {
    const b = x => Uint8Array.from(atob(x), c => c.charCodeAt(0));
    const rec = JSON.parse(localStorage.getItem('jamnian_pin_v1'));
    const env = JSON.parse(localStorage.getItem('jamnian_vault_v6'));
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
    const kek = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b(rec.salt), iterations: rec.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['unwrapKey']);
    const dek = await crypto.subtle.unwrapKey('raw', b(rec.wrap.ct), kek, { name: 'AES-GCM', iv: b(rec.wrap.iv) }, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(env.iv) }, dek, b(env.ct))));
  }, '258013').catch(e => ({ err: String(e) }));
  ok(s && s.transactions && s.transactions.length === 3, 'data came back from IndexedDB (3 entries in the encrypted data) ' + (s && s.err || ''));
  ok(await page.evaluate(() => !localStorage.getItem('jamnian_v5_clean') && !!localStorage.getItem('jamnian_vault_v6')), 'still no plain copy after unlocking');
  ok(await page.evaluate(() => !!localStorage.getItem('jamnian_pin_v1')), 'PIN written back to localStorage');

  // second restart, then forget PIN -> wipe
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2500);
  ok(await page.locator('#pinLockScreen').isVisible(), 'second restart: still locked');
  await page.click('#pinForgetBtn');
  await page.fill('#pinForgetConfirmInput', 'ล้าง');
  await page.click('#pinForgetWipeBtn');
  await page.waitForTimeout(2500);
  ok(!(await page.locator('#pinLockScreen').isVisible()), 'forgot PIN: wipe opens the app with no lock ' + await page.evaluate(() => JSON.stringify({ locked: document.documentElement.className, keys: Object.keys(localStorage), err: (document.getElementById('pinLockError') || {}).textContent, forget: (document.getElementById('pinForgetPanel') || {}).style && document.getElementById('pinForgetPanel').style.display, inp: (document.getElementById('pinForgetConfirmInput') || {}).value, toast: (document.getElementById('toastMessage') || {}).textContent })));
  ok(await page.evaluate(() => !localStorage.getItem('jamnian_pin_v1') && !localStorage.getItem('jamnian_vault_v6') && !localStorage.getItem('jamnian_pin_recovery_v1')), 'wipe removed the PIN record and the encrypted data');
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2500);
  ok(!(await page.locator('#pinLockScreen').isVisible()), 'after the wipe the IndexedDB copy is gone too (no lock after a restart)');

  // set a PIN again, then remove it: the copy goes too (the welcome screen shows after the wipe: skip it)
  await page.evaluate(() => { const s = document.getElementById('wizardSkipBtn'); const w = document.getElementById('setupWizard'); if (w && w.style.display === 'flex' && s) s.click(); });
  await page.waitForTimeout(500);
  await dismiss();
  await page.evaluate(() => window.openSettingsSection('privacy'));
  await page.waitForTimeout(500);
  await page.fill('#pinNewInput', '739104');
  await page.fill('#pinConfirmInput', '739104');
  await page.evaluate(() => document.getElementById('pinForm').requestSubmit());
  await page.waitForFunction(() => !!localStorage.getItem('jamnian_pin_v1') && !document.getElementById('pinSaveBtn').disabled, null, { timeout: 15000 }).catch(() => {});
  await page.fill('#pinCurrentInput', '739104');
  await page.evaluate(() => document.getElementById('pinRemoveBtn').click());
  await page.waitForFunction(() => !localStorage.getItem('jamnian_pin_v1') && !document.getElementById('pinRemoveBtn').disabled, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2500);
  ok(!(await page.locator('#pinLockScreen').isVisible()) && await page.locator('#app-frame').isVisible(), 'PIN removed: no lock after a restart');  ok(errors.length === 0, 'no browser errors: ' + JSON.stringify(errors));
  await browser.close();
  console.log(`${which}: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('FAIL crash', e.message); process.exit(1); });
