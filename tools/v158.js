// JamNian dev tool (not needed on the phone). Version 1.58: Excel export asks for the period (month, year, pay cycle,
// own dates) and writes two sheets: "สรุป" (totals, categories, months) and "รายการ" (entries with separate income /
// expense / transfer columns, real dates, number formats, a THB total row with SUMIF, a filter). Text is always a text
// cell, so "=..." never becomes a formula. The test captures the workbook and checks the cells. Usage: node v158.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, note, amount, type, tagId, tagName, currency) => ({ id, date, note, amount, type, tagId, tagName, tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: currency || 'THB' });
const TX = [
  tx('t1', '2026-11-28', 'เงินเดือน', 30000, 'income', 'salary', 'เงินเดือน'),
  tx('t2', '2026-12-02', 'ข้าวมันไก่', 120, 'expense', 'food', 'อาหารและเครื่องดื่ม'),
  tx('t3', '2026-12-05', '=HYPERLINK("http://x")', 300, 'expense', 'shopping', 'ช้อปปิ้ง'),
  tx('t4', '2026-12-10', 'ออมเงิน', 1000, 'expense', 'savings', '🐷 เงินออมและเงินเก็บ'),
  tx('t5', '2026-12-20', 'BTS', 45, 'expense', 'transport', 'เดินทาง'),
  tx('t6', '2026-10-03', 'กาแฟ', 99, 'expense', 'food', 'อาหารและเครื่องดื่ม'),
  tx('t7', '2026-12-12', 'coffee', 10, 'expense', 'food', 'อาหารและเครื่องดื่ม', 'USD')
];
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], currencies: ['THB', 'USD'], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 25, mode: 'cycleDay', weekendRollback: false }, transactions: TX }, o);
let captured = null;
const capture = w => {
  w.XLSX = { utils: { book_new: () => ({ SheetNames: [], Sheets: {} }), book_append_sheet: (wb, ws, n) => { wb.SheetNames.push(n); wb.Sheets[n] = ws; } },
    write: () => new Uint8Array([1]), writeFile: (wb, name) => { captured = { wb, name }; } };
};
async function open(state, extra) {
  const b = boot(FILE, Object.assign({ beforeParse: w => { freeze('2026-12-15')(w); capture(w); }, storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } }, extra || {}));
  await sleep(600);
  return b;
}
const cell = (ws, ref) => ws && ws[ref];
const val = (ws, ref) => (cell(ws, ref) || {}).v;
const findRow = (ws, col, re) => { for (let r = 1; r < 200; r++) { const c = ws[col + r]; if (c && re.test(String(c.v))) return r; } return 0; };

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 58), 'APP_VERSION >= 1.58: ' + v);
  // 1.59: the library is vendored (vendor\xlsx.bundle.js = xlsx-js-style 1.2.0, see vendor\VENDOR.md)
  ok(/<script src="vendor\/xlsx\.bundle\.js">/.test(html) && /\| xlsx\.bundle\.js \| xlsx-js-style \| 1\.2\.0 \|/.test(fs.readFileSync(path.join(path.dirname(FILE), 'vendor', 'VENDOR.md'), 'utf8')) && !/npm\/xlsx@0\.18\.5/.test(html), 'Excel library with styles (xlsx-js-style)');
  let b = await open(base({}));
  let { w, d } = b;
  const m = d.getElementById('excelExportModal');
  const mode = async k => { d.querySelector(`#xpModeBtns [data-xp-mode="${k}"]`).click(); await sleep(20); };
  const pick = async (id, value) => { const el = d.getElementById(id); el.value = value; fire(w, el, 'change'); await sleep(20); };
  const exportNow = async () => { captured = null; d.getElementById('xpOkBtn').click(); await sleep(150); return captured; };

  // ---------- the pop-up ----------
  d.getElementById('exportExcelBtn').click(); await sleep(30);
  ok(m.style.display === 'flex', 'Excel button opens the period picker');
  ok(['month', 'year', 'cycle', 'custom'].every(k => d.querySelector(`#xpModeBtns [data-xp-mode="${k}"]`)), 'four choices: month, year, pay cycle, own dates');
  ok(d.querySelector('[data-xp-mode="month"]').getAttribute('aria-pressed') === 'true' && d.getElementById('xpMonth').value === '2026-12', 'starts on this month');
  ok(/พบ 5 รายการ/.test(T(d.getElementById('xpCount'))), 'count for December: ' + T(d.getElementById('xpCount')));
  ok([...d.getElementById('xpMonth').options].map(o => o.value).join(',') === '2026-12,2026-11,2026-10', 'months with entries listed newest first');
  // a period with no entries cannot be exported
  await mode('custom'); await pick('xpStart', '2025-01-01'); await pick('xpEnd', '2025-01-31');
  ok(d.getElementById('xpOkBtn').disabled && /ไม่มีรายการ/.test(T(d.getElementById('xpCount'))), 'empty period: export disabled');
  d.getElementById('xpCancelBtn').click(); await sleep(20);
  ok(m.style.display === 'none', 'cancel closes');

  // ---------- monthly ----------
  d.getElementById('exportExcelBtn').click(); await sleep(30);
  let c = await exportNow();
  ok(c && c.name === 'JamNian_2026-12.xlsx', 'file name: ' + (c && c.name));
  ok(c && c.wb.SheetNames.join(',') === 'สรุป,รายการ', 'two sheets: ' + (c && c.wb.SheetNames.join(',')));
  let S = c.wb.Sheets['สรุป'], E = c.wb.Sheets['รายการ'];
  ok(/สรุปรายรับรายจ่าย/.test(val(S, 'A1')) && cell(S, 'A1').s && cell(S, 'A1').s.font.bold, 'summary title, bold');
  ok(/ธ\.ค\./.test(val(S, 'A2')) || /Dec/.test(val(S, 'A2')), 'period line: ' + val(S, 'A2'));
  ok(findRow(S, 'A', /สกุลเงินอื่น/) > 0, 'summary says 1 entry is in another currency');
  const rIncome = findRow(S, 'A', /^รายรับ$/), rExp = findRow(S, 'A', /^รายจ่าย$/), rSav = findRow(S, 'A', /^เงินออม$/), rNet = findRow(S, 'A', /^คงเหลือ$/);
  ok(val(S, 'B' + rIncome) === 0 && val(S, 'B' + rExp) === 465 && val(S, 'B' + rSav) === 1000 && val(S, 'B' + rNet) === -1465, 'totals in baht: income 0, expense 465, savings 1000, left -1465');
  ok(cell(S, 'B' + rExp).z === '#,##0.00', 'money format #,##0.00');
  const rCatHead = findRow(S, 'A', /^หมวดหมู่$/);
  ok(rCatHead && cell(S, 'A' + rCatHead).s.fill, 'category table header with a fill colour');
  ok(/^ช้อปปิ้ง/.test(val(S, 'A' + (rCatHead + 1))) && val(S, 'C' + (rCatHead + 1)) === 300, 'biggest category first: ' + val(S, 'A' + (rCatHead + 1)));
  ok(Math.abs(val(S, 'D' + (rCatHead + 1)) - 300 / 465) < 1e-9 && cell(S, 'D' + (rCatHead + 1)).z === '0%', '% of expenses');
  ok(!findRow(S, 'A', /แยกรายเดือน/), 'one month: no month table');
  // entries sheet
  ok(val(E, 'A1') === 'วันที่' && val(E, 'F1') === 'รายรับ' && val(E, 'G1') === 'รายจ่าย' && val(E, 'H1') === 'เงินออม' && val(E, 'I1') === 'โอนเงิน' && cell(E, 'A1').s.font.bold, 'entries header, bold (1.68: savings column)');
  ok(cell(E, 'A2').t === 'n' && cell(E, 'A2').z === 'dd/mm/yyyy' && val(E, 'A2') === 46358, 'real Excel date (2 Dec 2026 = 46358): ' + val(E, 'A2'));
  ok(val(E, 'D2') === 'ข้าวมันไก่' && val(E, 'G2') === 120 && val(E, 'F2') === '', 'expense in its own column');
  const rF = findRow(E, 'D', /HYPERLINK/);
  ok(rF && cell(E, 'D' + rF).t === 's' && !cell(E, 'D' + rF).f, '"=HYPERLINK..." stays plain text, never a formula');
  ok(findRow(E, 'D', /coffee/) && val(E, 'J' + findRow(E, 'D', /coffee/)) === 'USD', 'other currency listed with its code');
  const rTot = findRow(E, 'A', /^รวม/);
  ok(rTot === 7 && cell(E, 'G7').f === 'SUMIF($J$2:$J$6,"THB",G2:G6)' && val(E, 'G7') === 465, 'total row: SUMIF baht only, expense without savings: ' + (cell(E, 'G7') || {}).f + ' = ' + val(E, 'G7'));
  ok(cell(E, 'H7').f === 'SUMIF($J$2:$J$6,"THB",H2:H6)' && val(E, 'H7') === 1000, 'savings total in its own column: ' + val(E, 'H7'));
  ok(E['!autofilter'] && E['!autofilter'].ref === 'A1:L6' && Array.isArray(E['!cols']) && E['!cols'].length === 12, 'filter and column widths (1.80: a Time column L)');
  ok(E['!ref'] === 'A1:L7', 'sheet range: ' + E['!ref']);
  ok(/ส่งออก Excel แล้ว 5 รายการ/.test(T(d.getElementById('toastMessage'))), 'done message: ' + T(d.getElementById('toastMessage')));

  // ---------- yearly: month table ----------
  d.getElementById('exportExcelBtn').click(); await sleep(30);
  await mode('year');
  ok(/พบ 7 รายการ/.test(T(d.getElementById('xpCount'))), 'year 2026: 7 entries');
  c = await exportNow();
  S = c.wb.Sheets['สรุป'];
  const rMon = findRow(S, 'A', /^เดือน$/);
  ok(c.name === 'JamNian_2026.xlsx' && rMon > 0, 'yearly file with a month table');
  ok(/ต\.ค\./.test(val(S, 'A' + (rMon + 1))) && /ธ\.ค\./.test(val(S, 'A' + (rMon + 3))) && /^รวม$/.test(val(S, 'A' + (rMon + 4))), 'months Oct, Nov, Dec and a total row');
  ok(val(S, 'B' + (rMon + 2)) === 30000 && cell(S, 'E' + (rMon + 2)).f === `B${rMon + 2}-C${rMon + 2}-D${rMon + 2}`, 'November income and "left" formula');

  // ---------- pay cycle ----------
  d.getElementById('exportExcelBtn').click(); await sleep(30);
  await mode('cycle');
  const opts = [...d.getElementById('xpCycle').options];
  ok(opts.length >= 2 && opts[0].value === '2026-11-25|2026-12-24' && /รอบนี้/.test(opts[0].textContent), 'this cycle first: ' + (opts[0] && opts[0].value));
  ok(opts[1] && opts[1].value === '2026-10-25|2026-11-24', 'previous cycle next: ' + (opts[1] && opts[1].value));
  ok(/พบ 6 รายการ/.test(T(d.getElementById('xpCount'))), 'this cycle: 6 entries: ' + T(d.getElementById('xpCount')));
  c = await exportNow();
  ok(c && c.name === 'JamNian_2026-11-25_2026-12-24.xlsx' && /รอบเงินเดือน/.test(val(c.wb.Sheets['สรุป'], 'A2')), 'cycle file: ' + (c && c.name));

  // ---------- own dates (reversed on purpose) ----------
  d.getElementById('exportExcelBtn').click(); await sleep(30);
  await mode('custom'); await pick('xpStart', '2026-12-10'); await pick('xpEnd', '2026-12-01');
  ok(/พบ 3 รายการ/.test(T(d.getElementById('xpCount'))), 'own dates swapped into order: ' + T(d.getElementById('xpCount')));
  c = await exportNow();
  ok(c && c.name === 'JamNian_2026-12-01_2026-12-10.xlsx', 'custom file: ' + (c && c.name));
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  // ---------- English ----------
  b = await open(base({ lang: 'en' }), { storage: { jamnian_wizard_v5_done: 'true', jamnian_lang_v1: 'en', jamnian_v5_clean: JSON.stringify(base({ lang: 'en' })) } });
  ({ w, d } = b); await sleep(200);
  d.getElementById('exportExcelBtn').click(); await sleep(30);
  ok(/Monthly/.test(T(d.getElementById('xpModeBtns'))) && /Pay cycle/.test(T(d.getElementById('xpModeBtns'))), 'English choices: ' + T(d.getElementById('xpModeBtns')));
  captured = null; d.getElementById('xpOkBtn').click(); await sleep(150);
  ok(captured && captured.wb.SheetNames.join(',') === 'Summary,Entries' && captured.wb.Sheets.Entries.F1.v === 'Income', 'English workbook');

  console.log((failN ? 'FAILED' : 'OK') + ' v158: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
