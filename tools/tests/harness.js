const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');

function boot(file, opts = {}) {
  const html = fs.readFileSync(file, 'utf8');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push('jsdomError: ' + (e.detail && e.detail.message || e.message)));
  vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));
  const dom = new JSDOM(html, {
    url: 'https://example.test/JamNian.html',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      w.tailwind = { config: {} };
      w.HTMLCanvasElement.prototype.getContext = () => ({});
      w.lucide = { createIcons() {} };
      w.Chart = function () { this.destroy = () => {}; this.update = () => {}; };
      w.Chart.defaults = { font: {}, color: '' };
      w.XLSX = { utils: { json_to_sheet: () => ({}), book_new: () => ({}), book_append_sheet() {}, aoa_to_sheet: () => ({}) }, writeFile() {}, write: () => '' };
      // 1.52: the app encrypts data with Web Crypto. jsdom has no crypto.subtle, so Node's is plugged in (same API).
      if (w.crypto && !w.crypto.subtle) { try { Object.defineProperty(w.crypto, 'subtle', { value: require('crypto').webcrypto.subtle, configurable: true }); } catch (e) {} }
      w.addEventListener('error', e => errors.push('window error: ' + e.message));
      w.scrollTo = () => {};
      w.Element.prototype.scrollTo = () => {};
      w.HTMLElement.prototype.scrollIntoView = () => {};
      if (opts.storage) for (const [k, v] of Object.entries(opts.storage)) {
        let val = v;
        // older tests were written for dd-MMM-yy dates: seeded data without a date setting uses that style
        if (k === 'jamnian_v5_clean' && !opts.thaiDates) {
          try { const o = JSON.parse(v); if (o && typeof o === 'object' && !o.dateEra) { o.dateEra = 'en'; val = JSON.stringify(o); } } catch (e) {}
        }
        w.localStorage.setItem(k, val);
      }
      // a new install starts in English; older tests were written for Thai, so they pretend the phone chose Thai
      if (!opts.english && !w.localStorage.getItem('jamnian_lang_v1')) w.localStorage.setItem('jamnian_lang_v1', 'th');
      // a new install starts in simple mode; older tests were written for the full screen
      if (!opts.simple && !w.localStorage.getItem('jamnian_simple_v1')) w.localStorage.setItem('jamnian_simple_v1', '0');
      if (opts.beforeParse) opts.beforeParse(w);
    }
  });
  // Speed: every open app keeps its timers running (date labels every 0.7 s, reminders, ...). Tests open the app
  // many times, so the old copies piled up and made each later step slower. Only the last few stay open.
  OPEN.push(dom);
  while (OPEN.length > KEEP_OPEN) { const old = OPEN.shift(); try { old.window.close(); } catch (e) {} }
  return { dom, w: dom.window, d: dom.window.document, errors };
}
const OPEN = [];
const KEEP_OPEN = 3;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 1.52: with a PIN the app keeps its data encrypted (localStorage 'jamnian_vault_v6', record 'jamnian_pin_v1' v:2).
// readState(w, pin) returns the saved data as an object: plain data as before, or the encrypted data opened with the PIN.
// Without a PIN argument it returns the plain copy only (null when the data is encrypted).
async function readState(w, pin) {
  const plain = w.localStorage.getItem('jamnian_v5_clean');
  const venv = w.localStorage.getItem('jamnian_vault_v6');
  if (!venv) return plain ? JSON.parse(plain) : null;
  if (!pin) return null;
  const subtle = require('crypto').webcrypto.subtle;
  const rec = JSON.parse(w.localStorage.getItem('jamnian_pin_v1') || 'null');
  if (!rec || rec.v !== 2) return null;
  const b = s => Uint8Array.from(Buffer.from(s, 'base64'));
  const baseKey = await subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveKey']);
  const kek = await subtle.deriveKey({ name: 'PBKDF2', salt: b(rec.salt), iterations: rec.iter, hash: 'SHA-256' }, baseKey, { name: 'AES-GCM', length: 256 }, false, ['unwrapKey']);
  const dek = await subtle.unwrapKey('raw', b(rec.wrap.ct), kek, { name: 'AES-GCM', iv: b(rec.wrap.iv) }, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const env = JSON.parse(venv);
  return JSON.parse(new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv: b(env.iv) }, dek, b(env.ct))));
}
// every localStorage key, for reopening the app with the same saved data (encrypted or not)
function allStorage(w) { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; }
// wait until fn() is true (polling), up to ms; the PIN is checked/set asynchronously since 1.52
async function until(fn, ms) { for (let i = 0; i < (ms || 4000) / 40; i++) { let v = false; try { v = fn(); } catch (e) {} if (v) return true; await sleep(40); } try { return !!fn(); } catch (e) { return false; } }
// wait until the PIN save/remove button is enabled again (the work is done), then a short settle
async function pinIdle(d, ms) { await sleep(30); await until(() => !d.getElementById('pinSaveBtn').disabled && !d.getElementById('pinRemoveBtn').disabled, ms || 8000); await sleep(60); }
// wait until the lock screen has finished checking the typed PIN (the "checking" text is gone)
async function lockIdle(d, ms) { await sleep(30); await until(() => !/กำลังตรวจ|Checking/.test(d.getElementById('pinLockError').textContent), ms || 8000); await sleep(40); }
// close every app window that is still open (a merged suite calls this between its parts so no timers pile up)
function closeAll() { while (OPEN.length) { const old = OPEN.shift(); try { old.window.close(); } catch (e) {} } }
module.exports = { boot, closeAll, sleep, readState, allStorage, until, pinIdle, lockIdle };
