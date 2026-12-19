// JamNian dev tool (not needed on the phone). Version 1.55: Settings → หมวดหมู่ shows one row per category with a
// "ไลฟ์สไตล์" switch (was a small 🍽️✓/✗ button), the add form has the same switch, and deleting a category asks first.
// Usage: node v155.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [{ id: 'a1', date: '2026-12-15', note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }] }, o);
async function open(state, extra) {
  const b = boot(FILE, Object.assign({ beforeParse: freeze('2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } }, extra || {}));
  await sleep(600);
  return b;
}
const confirmShown = d => d.getElementById('actionConfirmModal').style.display === 'flex';

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 55), 'APP_VERSION >= 1.55: ' + v);
  let b = await open(base({}));
  let { w, d } = b;
  const list = d.getElementById('tagListContainer');
  const row = id => list.querySelector(`[data-tag-row="${id}"]`);
  const sw = id => list.querySelector(`input[data-toggle-living="${id}"]`);
  ok(list.querySelectorAll('[data-tag-row]').length === st(w).tags.length, 'one row per category');
  ok(!/🍽️[✓✗]/.test(T(list)), 'no 🍽️✓ / ✗ buttons left');
  ok(sw('food') && sw('food').type === 'checkbox' && sw('food').checked, 'food: a switch, on');
  ok(sw('food').nextElementSibling && sw('food').nextElementSibling.classList.contains('jn-switch'), 'same switch look as "จำกัดงบไลฟ์สไตล์"');
  ok(sw('bills') && !sw('bills').checked, 'bills: switch off by default');
  ok(!sw('savings') && !sw('salary'), 'no switch on savings and income categories');
  ok(/ไลฟ์สไตล์/.test(T(row('food'))) && /ข้าว/.test(T(row('food'))), 'row shows the name, words and "ไลฟ์สไตล์": ' + T(row('food')));
  ok(/สวิตช์ "ไลฟ์สไตล์" เปิด/.test(T(d.querySelector('[data-section="tags"]') || d.body)), 'explanation above the list');

  // switch off / on
  sw('food').click(); await sleep(50);
  ok(st(w).tags.find(t => t.id === 'food').inLiving === false && !sw('food').checked, 'switch off: food no longer counts');
  sw('food').click(); await sleep(50);
  ok(st(w).tags.find(t => t.id === 'food').inLiving === true && sw('food').checked, 'switch on again');

  // delete asks first
  const n0 = st(w).tags.length;
  row('food').querySelector('[data-remove-tag]').click(); await sleep(30);
  ok(confirmShown(d) && /ลบหมวดหมู่นี้ใช่หรือไม่/.test(T(d.getElementById('actionConfirmModal'))), 'delete: confirm shown');
  ok(/1 รายการที่ใช้หมวดนี้อยู่/.test(T(d.getElementById('actionConfirmModal'))), 'confirm says how many entries use it');
  d.getElementById('actionConfirmCancelBtn').click(); await sleep(30);
  ok(st(w).tags.length === n0 && !!row('food'), 'cancel: category kept');
  row('bills').querySelector('[data-remove-tag]').click(); await sleep(30);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(50);
  ok(st(w).tags.length === n0 - 1 && !st(w).tags.some(t => t.id === 'bills') && !row('bills'), 'confirm: category deleted');
  ok(!row('other') || !row('other').querySelector('[data-remove-tag]'), '"อื่นๆ" cannot be deleted');

  // add form
  const grp = d.getElementById('newTagLivingGroup');
  ok(grp && grp.style.display !== 'none' && d.getElementById('newTagLiving').checked, 'add form: switch shown, on by default');
  d.getElementById('newTagName').value = 'ค่าเทอม';
  d.getElementById('newTagLiving').checked = false;
  fire(w, d.getElementById('addTagForm'), 'submit'); await sleep(50);
  const t1 = st(w).tags.find(t => t.name === 'ค่าเทอม');
  ok(t1 && t1.inLiving === false && sw(t1.id) && !sw(t1.id).checked, 'new category with the switch off does not count');
  ok(d.getElementById('newTagLiving').checked, 'form switch back on for the next one');
  d.getElementById('newTagType').value = 'income'; fire(w, d.getElementById('newTagType'), 'change');
  ok(grp.style.display === 'none', 'income type: switch hidden');
  d.getElementById('newTagName').value = 'โบนัสพิเศษ';
  fire(w, d.getElementById('addTagForm'), 'submit'); await sleep(50);
  const t2 = st(w).tags.find(t => t.name === 'โบนัสพิเศษ');
  ok(t2 && t2.type === 'income' && typeof t2.inLiving === 'undefined' && !sw(t2.id), 'income category: no switch');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  // English
  b = await open(base({ lang: 'en' }), { storage: { jamnian_wizard_v5_done: 'true', jamnian_lang_v1: 'en', jamnian_v5_clean: JSON.stringify(base({ lang: 'en' })) } });
  ({ w, d } = b); await sleep(300);
  ok(/Lifestyle/.test(T(d.querySelector('[data-tag-row="food"]'))) && /Counts as lifestyle/.test(T(d.getElementById('newTagLivingGroup'))), 'English labels');

  console.log((failN ? 'FAILED' : 'OK') + ' v155: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
