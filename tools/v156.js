// JamNian dev tool (not needed on the phone). Version 1.56: when a typed entry would go to "อื่นๆ" (the app does not
// know the word), the preview offers "เลือกหมวด ▾" before saving, and the saved message offers "เลือกหมวด" after saving.
// The chosen category is remembered for that word (with a way back). Works in simple mode. Usage: node v156.js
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
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', simpleMode: true, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [] }, o);
async function open(state, extra) {
  const b = boot(FILE, Object.assign({ simple: true, beforeParse: freeze('2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_simple_v1: '1', jamnian_v5_clean: JSON.stringify(state) } }, extra || {}));
  await sleep(600);
  return b;
}
const pickerShown = d => d.getElementById('tagPickModal').style.display === 'flex';

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 56), 'APP_VERSION >= 1.56: ' + v);
  let b = await open(base({}));
  let { w, d } = b;
  ok(d.body.classList.contains('simple-mode'), 'simple mode on (category box hidden)');
  const ci = d.getElementById('chatInput');
  const type = async s => { ci.value = s; fire(w, ci, 'input'); await sleep(30); };
  const send = async () => { fire(w, d.getElementById('chatEntryForm'), 'submit'); await sleep(120); };
  const toast = () => T(d.getElementById('toastMessage'));
  const toastBtn = () => d.getElementById('toastActionBtn');

  // known word: no button
  await type('กาแฟ 65');
  ok(!d.getElementById('previewPickTagBtn'), 'known word: normal label, no button');

  // ---------- before saving ----------
  await type('ฟิกเกอร์ 350');
  const btn = d.getElementById('previewPickTagBtn');
  ok(btn && /อื่นๆ • เลือกหมวด/.test(T(btn)), 'unknown word: "อื่นๆ • เลือกหมวด ▾" button: ' + T(d.getElementById('previewTagBadge')));
  btn.click(); await sleep(30);
  ok(pickerShown(d) && /ฟิกเกอร์/.test(T(d.getElementById('tagPickNote'))), 'picker opens with the word');
  const opts = [...d.querySelectorAll('#tagPickList [data-pick-tag]')].map(x => x.getAttribute('data-pick-tag'));
  ok(opts.includes('shopping') && !opts.includes('other') && !opts.includes('savings') && !opts.includes('salary'), 'picker: expense categories only: ' + opts.join(','));
  d.querySelector('#tagPickList [data-pick-tag="shopping"]').click(); await sleep(30);
  ok(!pickerShown(d), 'picker closes');
  const shopName = st(w).tags.find(t => t.id === 'shopping').name;
  ok(/เปลี่ยน/.test(T(d.getElementById('previewTagBadge'))) && T(d.getElementById('previewTagBadge')).includes(shopName), 'preview shows the chosen category, changeable: ' + T(d.getElementById('previewTagBadge')));
  await send();
  let s = st(w);
  ok(s.transactions[0].note === 'ฟิกเกอร์' && s.transactions[0].tagId === 'shopping', 'saved in the chosen category');
  ok(s.tags.find(t => t.id === 'shopping').keywords.includes('ฟิกเกอร์'), 'word remembered for that category');
  ok(/จำไว้ว่า "ฟิกเกอร์"/.test(toast()) && toastBtn().style.display !== 'none' && /ไม่ต้องจำ/.test(T(toastBtn())), 'message says it was remembered, with "ไม่ต้องจำ": ' + toast());
  ok(d.getElementById('overrideTagSelect').value === 'auto', 'choice was for that entry only');
  await type('ฟิกเกอร์ 120');
  ok(!d.getElementById('previewPickTagBtn') && T(d.getElementById('previewTagBadge')).includes(shopName), 'next time: category picked automatically');
  await type('');
  // "ไม่ต้องจำ"
  await type('ตุ๊กตาหมี 200');
  d.getElementById('previewPickTagBtn').click(); await sleep(20);
  d.querySelector('#tagPickList [data-pick-tag="shopping"]').click(); await sleep(20);
  await send();
  toastBtn().click(); await sleep(50);
  ok(!st(w).tags.find(t => t.id === 'shopping').keywords.includes('ตุ๊กตาหมี') && st(w).transactions[0].tagId === 'shopping', '"ไม่ต้องจำ": word forgotten, entry stays');
  // choose, then empty the box: the choice is dropped
  await type('ของเล่นเด็ก 99');
  d.getElementById('previewPickTagBtn').click(); await sleep(20);
  d.querySelector('#tagPickList [data-pick-tag="shopping"]').click(); await sleep(20);
  await type('');
  ok(d.getElementById('overrideTagSelect').value === 'auto', 'emptying the box drops the choice');
  // "อื่นๆ ไว้ก่อน"
  await type('ของเล่นเด็ก 99');
  d.getElementById('previewPickTagBtn').click(); await sleep(20);
  d.getElementById('tagPickCancelBtn').click(); await sleep(20);
  ok(!pickerShown(d) && d.getElementById('previewPickTagBtn'), '"อื่นๆ ไว้ก่อน" closes, still "อื่นๆ"');

  // ---------- after saving ----------
  await send();
  s = st(w);
  const tx = s.transactions[0];
  ok(tx.note === 'ของเล่นเด็ก' && tx.tagId === 'other', 'saved as อื่นๆ');
  ok(/อยู่ในหมวด อื่นๆ/.test(toast()) && /เลือกหมวด/.test(T(toastBtn())), 'message offers "เลือกหมวด": ' + toast());
  toastBtn().click(); await sleep(30);
  ok(pickerShown(d), 'picker opens from the message');
  d.querySelector('#tagPickList [data-pick-tag="shopping"]').click(); await sleep(60);
  s = st(w);
  ok(s.transactions.find(t => t.id === tx.id).tagId === 'shopping', 'entry moved to the chosen category');
  ok(s.tags.find(t => t.id === 'shopping').keywords.includes('ของเล่นเด็ก'), 'word remembered');
  ok(/ย้าย "ของเล่นเด็ก"/.test(toast()) && /เลิกทำ/.test(T(toastBtn())), 'message with เลิกทำ: ' + toast());
  toastBtn().click(); await sleep(60);
  s = st(w);
  ok(s.transactions.find(t => t.id === tx.id).tagId === 'other' && !s.tags.find(t => t.id === 'shopping').keywords.includes('ของเล่นเด็ก'), 'เลิกทำ: back to อื่นๆ, word forgotten');

  // known word: the usual message, no button
  await type('กาแฟ 65'); await send();
  ok(/บันทึก "กาแฟ"/.test(toast()) && toastBtn().style.display === 'none', 'known word: usual message, no button');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  // English
  b = await open(base({ lang: 'en' }), { storage: { jamnian_wizard_v5_done: 'true', jamnian_lang_v1: 'en', jamnian_simple_v1: '1', jamnian_v5_clean: JSON.stringify(base({ lang: 'en' })) } });
  ({ w, d } = b); await sleep(200);
  const ci2 = d.getElementById('chatInput'); ci2.value = 'zorblax 50'; fire(w, ci2, 'input'); await sleep(30);
  ok(/choose a category/.test(T(d.getElementById('previewTagBadge'))), 'English button: ' + T(d.getElementById('previewTagBadge')));

  console.log((failN ? 'FAILED' : 'OK') + ' v156: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
