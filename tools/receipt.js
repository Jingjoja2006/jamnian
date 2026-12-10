// JamNian dev tool (not needed on the phone). 1.47: reading receipts (text from a photo or pasted text) into an expense.
// The photo reader itself (Tesseract.js) needs the internet and a real browser, so here the text step is tested.
// Usage: node receipt.js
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
const html = fs.readFileSync(FILE, 'utf8');
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(state, extra) {
  const b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, extra || {}) });
  await sleep(600);
  return b;
}
const SEVEN = ['7-Eleven สาขา 12345', 'ใบเสร็จรับเงิน/ใบกำกับภาษีอย่างย่อ', 'TAX ID 0107542000011', 'วันที่ 15/12/2569 14:32',
  'น้ำดื่ม 1 14.00', 'ขนมปัง 1 25.00', 'ยอดรวม 39.00', 'เงินสด 100.00', 'เงินทอน 61.00'].join('\n');

(async () => {
  ok(!/<script[^>]+tesseract/i.test(html), 'the photo reader is not loaded with the app (only when a photo is chosen)');
  let b = await open(base({}));
  let { w, d } = b;
  const P = (t, today) => w.parseReceiptText(t, today || '2026-12-15');

  // ---------- reading the text ----------
  let r = P(SEVEN);
  ok(r.amount === 39 && r.date === '2026-12-15' && r.shop === '7-Eleven', 'Thai receipt: total 39 (not cash 100 / change 61), date พ.ศ., shop: ' + JSON.stringify(r));
  r = P(['STARBUCKS COFFEE', 'Date: 12-Dec-2026', 'Latte 1 140.00', 'Subtotal 140.00', 'Discount -20.00', 'TOTAL 120.00', 'CASH 200.00', 'CHANGE 80.00'].join('\n'));
  ok(r.amount === 120 && r.date === '2026-12-12' && r.shop === 'STARBUCKS COFFEE', 'English receipt: TOTAL after discount, not subtotal: ' + JSON.stringify(r));
  r = P('ร้านข้าวมันไก่\nรวม ๑๒๐,๐๐');
  ok(r.amount === 120 && r.shop === 'ร้านข้าวมันไก่', 'Thai digits, comma as decimal point: ' + JSON.stringify(r));
  r = P('ร้านยา\nยอดสุทธิ 1,250.00\nVAT 7% 81.78');
  ok(r.amount === 1250, 'thousands separator, VAT line ignored: ' + r.amount);
  r = P('ABC SHOP\nitem 35.00\nitem 45.50');
  ok(r.amount === 45.5 && r.candidates.includes(35) && r.candidates.includes(45.5), 'no total line: the largest amount, others offered as choices: ' + JSON.stringify(r.candidates));
  r = P('ร้านกาแฟ\n14/12/69\nรวม 85.00');
  ok(r.date === '2026-12-14', 'short พ.ศ. year 69 = 2026: ' + r.date);
  r = P('ร้านกาแฟ\n20 ธ.ค. 2569\nรวม 85.00');
  ok(r.date === '', 'a date after tomorrow is not used: ' + r.date);
  r = P('ร้านกาแฟ\n10 ธันวาคม 2569\nรวม 85.00');
  ok(r.date === '2026-12-10', 'Thai month name: ' + r.date);
  r = P('ร้านกาแฟ\nรวม\n85.00');
  ok(r.amount === 85, 'total on the next line: ' + r.amount);
  r = P('');
  ok(r.amount === 0 && r.date === '' && r.shop === '', 'empty text: nothing made up');

  // ---------- from the button to a saved expense ----------
  d.getElementById('receiptOpenBtn').click(); await sleep(30);
  const modal = d.getElementById('receiptModal');
  ok(modal.style.display === 'flex' && d.getElementById('receiptPick').style.display !== 'none', 'button opens the receipt window');
  ok(d.getElementById('receiptCameraInput').getAttribute('capture') === 'environment' && d.getElementById('receiptFileInput').getAttribute('accept') === 'image/*', 'camera and photo choices');
  // 1.47 (later): photo only, no "paste text"; the item name is left empty for the user
  ok(!d.getElementById('receiptTextInput') && !d.getElementById('receiptPasteBtn'), 'no paste-text box any more');
  w.receiptShowText(SEVEN); await sleep(30); // what the photo reader hands over
  ok(d.getElementById('receiptForm').style.display !== 'none' && d.getElementById('receiptAmount').value === '39' && d.getElementById('receiptNote').value === '' && d.getElementById('receiptDate').value === '2026-12-15', 'form: amount and date filled, item left empty');
  ok(/ชื่อรายการ/.test(T(d.querySelector('label[for="receiptNote"]'))) && !/ร้าน/.test(T(d.querySelector('label[for="receiptNote"]'))), 'field is called "ชื่อรายการ" only');
  ok(d.querySelectorAll('[data-receipt-amount]').length >= 2, 'numbers found offered as chips');
  d.querySelector('[data-receipt-amount="25"]').click(); await sleep(10);
  ok(d.getElementById('receiptAmount').value === '25', 'tapping a chip sets the amount');
  d.getElementById('receiptAmount').value = '39';
  fire(w, d.getElementById('receiptForm'), 'submit'); await sleep(30);
  ok(st(w).transactions.length === 0 && /ใส่ชื่อรายการ/.test(T(d.getElementById('receiptStatus'))), 'no item name: asks for it, nothing saved');
  d.getElementById('receiptNote').value = 'ของกินเล่น';
  fire(w, d.getElementById('receiptForm'), 'submit'); await sleep(60);
  const tx = st(w).transactions[0];
  ok(tx && tx.amount === 39 && tx.note === 'ของกินเล่น' && tx.date === '2026-12-15' && tx.type === 'expense' && tx.currency === 'THB', 'saved as an expense: ' + JSON.stringify(tx));
  ok(modal.style.display === 'none' && /บันทึก "ของกินเล่น"/.test(T(d.getElementById('toastNotification'))), 'window closes, message shown');
  // no amount: not saved
  d.getElementById('receiptOpenBtn').click(); await sleep(20);
  w.receiptShowText('ร้านอะไรสักอย่าง'); await sleep(20);
  ok(/หายอดรวมไม่เจอ/.test(T(d.getElementById('receiptStatus'))) && d.getElementById('receiptAmount').value === '', 'no total found: asks to type it');
  d.getElementById('receiptNote').value = 'ของ';
  fire(w, d.getElementById('receiptForm'), 'submit'); await sleep(30);
  ok(st(w).transactions.length === 1 && modal.style.display === 'flex', 'no amount: nothing saved');
  // a future date is not used
  d.getElementById('receiptAmount').value = '10'; d.getElementById('receiptDate').value = '2027-01-30';
  fire(w, d.getElementById('receiptForm'), 'submit'); await sleep(40);
  ok(st(w).transactions.find(t => t.amount === 10).date === '2026-12-15', 'a future date becomes today');
  // tap outside closes
  d.getElementById('receiptOpenBtn').click(); await sleep(20);
  fire(w, modal, 'pointerdown'); modal.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await sleep(20);
  ok(modal.style.display === 'none', 'tap outside closes the receipt window');
  ok(b.errors.length === 0, 'no errors (1): ' + JSON.stringify(b.errors));

  // ---------- English + maker name ----------
  // 1.70: the name is only in Settings → About
  ok(!d.getElementById('appFooter') && T(d.getElementById('aboutMakerName')) === 'ณัฐฏ์ ทรัพย์อมรพันธ์', 'Thai maker name in About: ' + T(d.getElementById('aboutMakerName')));
  b = await open(base({ lang: 'en' }), { jamnian_lang_v1: 'en' }); ({ w, d } = b);
  ok(T(d.getElementById('aboutMakerName')) === 'Natt Tsub-amornphan', 'English maker name in About: ' + T(d.getElementById('aboutMakerName')));
  d.getElementById('receiptOpenBtn').click(); await sleep(40);
  const THAI = /[\u0E01-\u0E3A\u0E40-\u0E5B]/;
  const en = T(d.getElementById('receiptModal')) + ' ' + T(d.getElementById('receiptOpenBtn'));
  ok(!THAI.test(en), 'English receipt window: ' + (en.match(/.{0,40}[\u0E01-\u0E3A\u0E40-\u0E5B]+.{0,40}/) || [''])[0]);
  ok(b.errors.length === 0, 'no errors (2): ' + JSON.stringify(b.errors));

  console.log(`receipt: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
