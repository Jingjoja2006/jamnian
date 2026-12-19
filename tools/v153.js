// JamNian dev tool (not needed on the phone). Version 1.53: "ลืม PIN → ล้าง" done before the start-up read of the
// IndexedDB copy comes back must stay cleared (before 1.53 the late answer could bring the old PIN and data back and
// lock the app again). A fake, slow IndexedDB answers with what was stored when it was asked, like the real one.
// Usage: node v153.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
const LS = w => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
async function until(fn, ms) { for (let i = 0; i < (ms || 4000) / 50; i++) { if (fn()) return true; await sleep(50); } return !!fn(); }

function fakeIdb(map, delay) {
  return {
    open() {
      const req = {};
      setTimeout(() => {
        const db = {
          objectStoreNames: { contains: () => true }, createObjectStore() {}, close() {},
          transaction() {
            const tx = {};
            tx.objectStore = () => ({
              get(key) { const value = map.get(key); const r = {}; setTimeout(() => { r.result = value; if (r.onsuccess) r.onsuccess(); }, delay); return r; },
              put(value, key) { map.set(key, value); setTimeout(() => { if (tx.oncomplete) tx.oncomplete(); }, 0); }
            });
            return tx;
          }
        };
        req.result = db;
        if (req.onsuccess) req.onsuccess({ target: req });
      }, 0);
      return req;
    }
  };
}
const base = { schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [{ id: 'a1', date: '2026-12-15', note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }] };

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 53), 'APP_VERSION >= 1.53: ' + v);
  const map = new Map();

  // 1. set a PIN: the PIN record and the encrypted data also go to the (fake) IndexedDB
  let b = boot(FILE, { beforeParse: w => { w.indexedDB = fakeIdb(map, 0); }, storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(base) } });
  await sleep(700);
  let { w, d } = b;
  d.getElementById('pinNewInput').value = '482913'; d.getElementById('pinConfirmInput').value = '482913';
  fire(w, d.getElementById('pinForm'), 'submit');
  await until(() => map.get('vault_state') && map.get('pin_record'), 5000);
  ok(!!map.get('vault_state') && !!map.get('pin_record'), 'IndexedDB holds the PIN record and the encrypted data');
  const stored = LS(w);
  // The first copy is closed, as on the phone when the app is reopened. Left open, it shares the fake IndexedDB and its
  // own later saves (1.65: the daily holiday sync saves once it ran) would write its PIN data back after the clearing.
  w.close();

  // 2. reopen with a slow IndexedDB (answers after 1.2 s) and clear right away
  b = boot(FILE, { beforeParse: w2 => { w2.indexedDB = fakeIdb(map, 1200); }, storage: stored });
  ({ w, d } = b);
  await sleep(150);
  ok(d.documentElement.classList.contains('pin-locked'), 'reopen: locked');
  d.getElementById('pinForgetBtn').click(); await sleep(20);
  d.getElementById('pinForgetConfirmInput').value = 'ล้าง';
  d.getElementById('pinForgetWipeBtn').click(); await sleep(50);
  ok(!d.documentElement.classList.contains('pin-locked'), 'cleared: unlocked');
  await sleep(2500); // the late IndexedDB answers arrive now
  const ls = LS(w);
  ok(!d.documentElement.classList.contains('pin-locked'), 'still unlocked after the late IndexedDB answers');
  ok(!ls.jamnian_pin_v1 && !ls.jamnian_vault_v6, 'old PIN and encrypted data not brought back: ' + Object.keys(ls).join(','));
  ok(!map.get('pin_record') && !map.get('vault_state'), 'IndexedDB copies stay cleared');
  ok(d.getElementById('setupWizard').style.display === 'flex', 'welcome screen shown to restore a backup');
  const plain = JSON.parse(ls.jamnian_v5_clean || 'null');
  ok(!plain || plain.transactions.length === 0, 'no old entries came back');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v153: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
