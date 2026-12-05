// JamNian dev tool (not needed on the phone). English round 3: typing entries in English, short messages in English. Usage: node round27.js
const fs = require('fs');
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, dateEra: 'be', lang: 'en', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [],
  goals: [{ id: 'g1', name: 'Japan', target: 30000, keywords: ['japan'], start: '2026-01-01' }] }, o);
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
async function open(state) {
  const b = boot(FILE, { thaiDates: true, beforeParse: freeze('2026-12-15'), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(500);
  return b;
}
let lastAmt = 0;
const chat = (b, text) => { lastAmt = Number(text.match(/(\d+)(?!.*\d)/)[1]); b.d.getElementById('chatInput').value = text; fire(b.w, b.d.getElementById('chatEntryForm'), 'submit'); };
const lastTx = b => st(b.w).transactions.find(t => t.amount === lastAmt) || {};

(async () => {
  let b = await open(base());
  let { w, d } = b;
  const cases = [
    ['coffee 65', 'food', '2026-12-15'], ['fried rice 120', 'food', '2026-12-15'], ['taxi 130 yesterday', 'transport', '2026-12-14'],
    ['day before yesterday dinner 310', 'food', '2026-12-13'], ['electricity 1500', 'bills', '2026-12-15'], ['movie 250', 'entertainment', '2026-12-15'],
    ['pharmacy 89', 'health', '2026-12-15'], ['cat food 420', 'pets', '2026-12-15'], ['gift for mom 1000', 'family', '2026-12-15'], ['shampoo 159', 'shopping', '2026-12-15'],
    ['lunch 75 baht', 'food', '2026-12-15'], ['ข้าวมันไก่ 55', 'food', '2026-12-15']
  ];
  for (const [text, tag, date] of cases) {
    chat(b, text); await sleep(60);
    const t = lastTx(b);
    ok(t.tagId === tag && t.date === date, `"${text}" -> ${tag} ${date} (got ${t.tagId} ${t.date}, note "${t.note}")`);
  }
  ok(lastTx(b).note === 'ข้าวมันไก่', 'Thai typing still works in English mode');
  chat(b, 'salary 30000'); await sleep(60);
  ok(lastTx(b).type === 'income' && lastTx(b).tagId === 'salary', 'salary 30000 -> income');
  chat(b, 'coffee 66'); await sleep(60);
  ok(/"coffee" \(฿66.00\) saved/.test(T(d.getElementById('toastMessage'))), 'toast in English: ' + T(d.getElementById('toastMessage')));
  chat(b, 'japan 700'); await sleep(60);
  ok(lastTx(b).goalId === 'g1' && /saved to goal "Japan"/.test(T(d.getElementById('toastMessage'))), 'goal word -> goal, English toast: ' + T(d.getElementById('toastMessage')));
  chat(b, 'save 800'); await sleep(60);
  ok(lastTx(b).goalId === 'g1' && lastTx(b).tagId === 'savings', '"save 800" with one goal -> savings for that goal (got ' + lastTx(b).tagId + ')');
  ok(/🐷 ฿800.00 saved/.test(T(d.getElementById('toastMessage'))), 'savings toast: ' + T(d.getElementById('toastMessage')));
  // edit + learning toast
  chat(b, 'figurine 999'); await sleep(60);
  const fig = lastTx(b);
  w.openEditModal(fig.id);
  d.getElementById('editTxTag').value = 'entertainment';
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(60);
  if (d.getElementById('actionConfirmModal').style.display === 'flex') {
    ok(/Category: Other → Entertainment & lifestyle/.test(T(d.getElementById('actionConfirmMessage'))), 'confirm lines in English: ' + T(d.getElementById('actionConfirmMessage')));
    d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  }
  ok(/Saved\. "figurine" will go to this category/.test(T(d.getElementById('toastMessage'))), 'learned toast: ' + T(d.getElementById('toastMessage')));
  ok(T(d.getElementById('toastActionBtn')) === 'Undo', 'toast button in English');
  // hint chips
  const chips = [...d.querySelectorAll('#chatHintsContainer .hint-chip')].map(c => c.getAttribute('data-sample'));
  ok(chips.includes('coffee 66') && chips.length <= 4, 'chips show what is typed most often: ' + chips.join(', '));
  // many messages: no Thai letters left in the toast
  const toasts = [];
  const orig = T;
  const watch = new w.MutationObserver(() => toasts.push(T(d.getElementById('toastMessage'))));
  watch.observe(d.getElementById('toastNotification'), { subtree: true, childList: true, characterData: true });
  d.getElementById('privacyToggleBtn').click(); await sleep(40);
  d.getElementById('privacyToggleBtn').click(); await sleep(40);
  w.acknowledgeAllNotifications && w.acknowledgeAllNotifications(); await sleep(40);
  const nameIn = d.getElementById('profileNameInput'); nameIn.value = 'Natt'; d.getElementById('profileNameSaveBtn').click(); await sleep(40);
  await sleep(50);
  const thaiToasts = toasts.filter(t => /[ก-ฺเ-๛]/.test(t));
  ok(toasts.length > 0 && thaiToasts.length === 0, 'toasts in English: ' + JSON.stringify(toasts.slice(0, 8)) + ' thai: ' + JSON.stringify(thaiToasts));
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- Thai mode unchanged ----------
  b = await open(base({ lang: 'th' }));
  ({ w, d } = b);
  chat(b, 'coffee 67'); await sleep(60);
  ok(lastTx(b).tagId === 'food' && /บันทึก "coffee" \(฿67.00\) เรียบร้อย/.test(T(d.getElementById('toastMessage'))), 'Thai mode: English words work, toast in Thai: ' + T(d.getElementById('toastMessage')));
  const chipsTh = [...d.querySelectorAll('#chatHintsContainer .hint-chip')].map(c => c.getAttribute('data-sample'));
  ok(chipsTh.includes('กาแฟ 65') && chipsTh.includes('ข้าวผัดปู 120'), 'Thai chips in Thai mode');

  // ---------- current users get the English words once ----------
  const FOOD_OLD = { id: 'food', name: 'อาหารและเครื่องดื่ม', type: 'expense', color: '#C59B47', keywords: ['ข้าว', 'กาแฟ'] };
  const FUN = { id: 'entertainment', name: 'บันเทิงและไลฟ์สไตล์', type: 'expense', color: '#9333ea', keywords: ['หนัง', 'coffee'] };
  const OTHER = { id: 'other', name: 'อื่นๆ', type: 'expense', color: '#404040', keywords: [] };
  b = await open(base({ lang: 'th', schemaVersion: 8, tags: [FOOD_OLD, FUN, OTHER] }));
  const s = st(b.w);
  const food = s.tags.find(t => t.id === 'food');
  ok(s.schemaVersion === 9 && food.keywords.includes('lunch') && s.tags.find(t => t.id === 'entertainment').keywords.includes('movie'), 'v9: English words added');
  ok(!food.keywords.includes('coffee') && s.tags.find(t => t.id === 'entertainment').keywords.includes('coffee'), 'v9: a word the user put elsewhere stays there');
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
