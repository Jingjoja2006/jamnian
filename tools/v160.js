// JamNian dev tool (not needed on the phone). Version 1.60: in English mode the Excel export also writes the categories
// and the wallet that come with the app in English (Food & drinks, Main account (cash) ...). Names the user typed
// stay as typed; Thai mode is unchanged. Usage: node v160.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, note, amount, type, tagId, tagName, acc) => ({ id, date, note, amount, type, tagId, tagName, tagColor: '#C59B47', accountId: acc ? 'a2' : 'main', accountName: acc || '💵 บัญชีหลัก (เงินสด)', currency: 'THB' });
const TX = [
  tx('t1', '2026-12-01', 'เงินเดือน', 30000, 'income', 'salary', 'เงินเดือนและรายรับ'),
  tx('t2', '2026-12-02', 'ข้าว', 120, 'expense', 'food', 'อาหารและเครื่องดื่ม'),
  tx('t3', '2026-12-03', 'BTS', 45, 'expense', 'transport', 'เดินทาง'),
  tx('t4', '2026-12-04', 'ออม', 1000, 'expense', 'savings', '🐷 เงินออมและเงินเก็บ'),
  tx('t5', '2026-12-05', 'ค่าเทอมลูก', 5000, 'expense', 'tag_school', 'ค่าเทอม', 'กระเป๋าของฉัน'),
  tx('t6', '2026-12-06', 'ซื้อของ', 99, 'expense', 'other', 'อื่นๆ')
];
const base = lang => ({ schemaVersion: 9, savedAt: 1, lang, dateEra: 'ce', accounts: [{ id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }, { id: 'a2', name: 'กระเป๋าของฉัน', currency: 'THB' }],
  botHolidaysLastAttempt: 9e15, planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: TX });
let captured = null;
const capture = w => { w.XLSX = { utils: { book_new: () => ({ SheetNames: [], Sheets: {} }), book_append_sheet: (wb, ws, n) => { wb.SheetNames.push(n); wb.Sheets[n] = ws; } }, write: () => new Uint8Array([1]), writeFile: (wb, name) => { captured = { wb, name }; } }; };
async function exportMonth(lang) {
  const storage = { jamnian_wizard_v5_done: 'true', jamnian_lang_v1: lang, jamnian_v5_clean: JSON.stringify(base(lang)) };
  const b = boot(FILE, Object.assign({ beforeParse: w => { freeze('2026-12-15')(w); capture(w); }, storage }, lang === 'en' ? { english: true } : {}));
  await sleep(800);
  captured = null;
  b.d.getElementById('exportExcelBtn').click(); await sleep(30);
  b.d.getElementById('xpOkBtn').click(); await sleep(150);
  return { b, c: captured };
}
const col = (ws, letter) => { const out = []; for (let r = 2; r < 60; r++) { const cl = ws[letter + r]; if (cl) out.push(String(cl.v)); } return out; };

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 60), 'APP_VERSION >= 1.60: ' + v);

  // ---------- English ----------
  let { b, c } = await exportMonth('en');
  ok(c && c.wb.SheetNames.join(',') === 'Summary,Entries', 'English workbook: ' + (c && c.wb.SheetNames.join(',')));
  const E = c.wb.Sheets.Entries, S = c.wb.Sheets.Summary;
  const cats = col(E, 'C');
  ok(cats.includes('Food & drinks') && cats.includes('Transport') && cats.includes('Salary & income') && cats.includes('🐷 Savings') && cats.includes('Other'), 'built-in categories in English: ' + cats.join(' | '));
  ok(cats.includes('ค่าเทอม'), 'a category the user made stays as typed');
  ok(!cats.some(x => /อาหารและเครื่องดื่ม|เดินทาง|อื่นๆ|เงินเดือนและรายรับ/.test(x)), 'no Thai built-in category left');
  const wallets = col(E, 'E');
  ok(wallets.includes('💵 Main account (cash)') && wallets.includes('กระเป๋าของฉัน'), 'built-in wallet in English, own wallet as typed: ' + Array.from(new Set(wallets)).join(' | '));
  const summaryText = Object.keys(S).filter(k => /^A\d+$/.test(k)).map(k => String(S[k].v)).join(' | ');
  ok(/Food & drinks/.test(summaryText) && /Transport/.test(summaryText) && /ค่าเทอม/.test(summaryText) && !/อาหารและเครื่องดื่ม/.test(summaryText), 'summary categories in English: ' + summaryText);
  ok(b.errors.length === 0, 'no errors (en): ' + JSON.stringify(b.errors));

  // ---------- Thai: unchanged ----------
  ({ b, c } = await exportMonth('th'));
  const catsTh = col(c.wb.Sheets['รายการ'], 'C');
  ok(catsTh.includes('อาหารและเครื่องดื่ม') && catsTh.includes('เดินทาง') && catsTh.includes('ค่าเทอม'), 'Thai mode: Thai names: ' + catsTh.join(' | '));
  ok(col(c.wb.Sheets['รายการ'], 'E').includes('💵 บัญชีหลัก (เงินสด)'), 'Thai mode: Thai wallet name');
  ok(b.errors.length === 0, 'no errors (th): ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v160: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
