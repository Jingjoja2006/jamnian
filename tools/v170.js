// JamNian dev tool (not needed on the phone). Version 1.70 (also holds the 1.68 money fixes, tested in v168.js):
// - the maker's name and the version only in Settings → About (no footer on any page)
// - security: data-action allow-list, a backup's PIN record copied field by field, forgot-PIN screen says what goes,
//   the wrong-PIN count survives the wipe, a live countdown, reserved ids, name limits, escapeHtml quotes,
//   no framing by other sites, GitHub Pages does not publish JamNian.html / src / tools
// - layout and language: no Thai left in English (charts transfers, chat preview, paste preview, wizard button,
//   app-made notes), the roll-back note after the right date, delete-wallet confirm
// - UX: no minus "เงินเหลือ" before the salary, category tap hint, income categories for income entries,
//   paste total without income, Excel period without the dates twice and "1 entry"
// Usage: node v170.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const THAI = /[\u0E01-\u0E3A\u0E40-\u0E5B]/;
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.__shift = 0; w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F + w.__shift); else super(...a); } static now() { return F + w.__shift; } }; }; }
const tx = (id, date, note, amount, type, tagId, tagName, o) => Object.assign({ id, date, note, amount, type, tagId, tagName, tagColor: '#C59B47', accountId: 'main', accountName: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }, o || {});
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [], recurring: [] }, o);
let captured = null;
const capture = w => {
  w.XLSX = { utils: { book_new: () => ({ SheetNames: [], Sheets: {} }), book_append_sheet: (wb, ws, n) => { wb.SheetNames.push(n); wb.Sheets[n] = ws; } },
    write: () => new Uint8Array([1]), writeFile: (wb, name) => { captured = { wb, name }; } };
};
async function open(state, o) {
  o = o || {};
  const storage = Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, state.lang === 'en' ? { jamnian_lang_v1: 'en' } : {}, o.storage || {});
  const b = boot(FILE, { beforeParse: w => { freeze(o.day || '2026-12-15')(w); capture(w); }, storage });
  await sleep(o.wait || 550);
  const pp = b.d.getElementById('paycheckPromptModal'); if (pp) pp.style.display = 'none';
  return b;
}

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 70), 'APP_VERSION >= 1.70: ' + v);
  ok(Number((html.match(/var SECURITY_MIN_VERSION = '1\.(\d+)'/) || [])[1]) >= 70, 'SECURITY_MIN_VERSION >= 1.70 (phones update by themselves; compared as a number, so 1.100+ passes)');

  // ---------- 1. maker and version only in Settings → About ----------
  let b = await open(base({}));
  let { w, d } = b;
  ok(!d.getElementById('appFooter') && !d.getElementById('appVersionText') && !d.getElementById('appMakerName'), 'no footer elements');
  for (const scr of ['screen-chat', 'screen-list', 'screen-reports', 'screen-plan']) {
    ok(!/ณัฐฏ์|Natt Tsub|เวอร์ชัน 1\.\d+/.test(T(d.getElementById(scr))), 'no maker / version on ' + scr);
  }
  ok(!/ณัฐฏ์/.test(T(d.getElementById('main-scroll')).replace(T(d.querySelector('details[data-section="about"]')), '')), 'the name appears nowhere outside About');
  ok(T(d.getElementById('aboutVersionText')) === v && T(d.getElementById('aboutMakerName')) === 'ณัฐฏ์ ทรัพย์อมรพันธ์', 'About: version and maker');

  // ---------- 2. data-action allow-list ----------
  let evil = 0;
  w.__evilFn = () => { evil++; };
  w.alert = () => { evil++; };
  const mk = (act, arg) => { const el = d.createElement('button'); el.setAttribute('data-action', act); if (arg) el.setAttribute('data-arg', arg); d.body.appendChild(el); el.click(); el.remove(); };
  mk('__evilFn'); mk('alert', 'x'); mk('eval', 'window.__evilFn()');
  ok(evil === 0, 'data-action cannot start other functions: ' + evil);
  mk('openSettingsSection', 'about'); await sleep(40);
  ok(d.getElementById('screen-settings').classList.contains('active'), 'allowed data-action still works');
  ok(/var DATA_ACTIONS = new Set\(/.test(html), 'allow-list in the page');
  const used = new Set([...html.matchAll(/data-action="([A-Za-z]+)"/g)].map(m => m[1]).filter(a => a !== 'functionName')); // "functionName" is in a comment
  const allowed = new Set((html.match(/var DATA_ACTIONS = new Set\(\[([^\]]+)\]/) || ['', ''])[1].match(/'([A-Za-z]+)'/g).map(s => s.slice(1, -1)));
  ok([...used].every(a => allowed.has(a)), 'every data-action used in the page is allowed: ' + [...used].filter(a => !allowed.has(a)).join(','));

  // ---------- 3. a backup's PIN record: only known, checked fields ----------
  const good = { v: 2, kdf: 'PBKDF2-SHA256', iter: 600000, salt: 'c2FsdHNhbHRzYWx0c2FsdA==', wrap: { iv: 'aXZpdml2aXZpdml2', ct: 'Y3RjdGN0Y3RjdGN0Y3RjdGN0Y3RjdGN0Y3RjdGN0Y3RjdGN0Y3Rj', extra: 1 }, len: 5, autoLock: 7, evil: '<x>', __proto__x: 1 };
  const clean = r => w.cleanBackupPinRecord(r);
  const cleaned = clean(good);
  ok(cleaned && Object.keys(cleaned).sort().join() === 'autoLock,iter,kdf,len,salt,v,wrap' && Object.keys(cleaned.wrap).sort().join() === 'ct,iv', 'only v, kdf, iter, salt, wrap{iv,ct}, len, autoLock: ' + JSON.stringify(cleaned));
  ok(cleaned && cleaned.len === 6 && cleaned.autoLock === 0, 'odd len / autoLock become 6 / 0');
  ok(clean(Object.assign({}, good, { kdf: 'MD5' })) === null, 'unknown kdf: refused');
  ok(clean(Object.assign({}, good, { salt: '"><img src=x>' })) === null, 'salt that is not base64: refused');
  ok(clean(Object.assign({}, good, { iter: 5e9 })) === null, 'absurd rounds: refused');
  ok(/const cleanRec = adopt \? cleanBackupPinRecord\(adopt\.rec\) : null;/.test(html) && /pinRestored = writePinRecord\(cleanRec\);/.test(html), 'restore writes only the cleaned record');

  // ---------- 4. S6: escaping ----------
  ok(/\.replace\(\/'\/g, '&#39;'\)/.test(html) && /String\(str == null \? '' : str\)/.test(html), 'escapeHtml: single quote escaped, 0 kept');
  ok(/var RESERVED_IDS = new Set\(\['__proto__', 'constructor'/.test(html) && /const expenseByTag = new Map\(\);/.test(html), 'reserved ids renamed; the category chart uses a Map');
  ok(b.errors.length === 0, 'no errors (1-4): ' + JSON.stringify(b.errors));
  const LONG = 'ก'.repeat(300);
  b = await open(base({ accounts: [{ id: '__proto__', name: LONG, currency: 'THB' }], favorites: [{ id: 'f1', title: LONG, amount: 5 }],
    recurring: [{ id: 'r1', title: LONG, amount: 5, dayOfMonth: 31, accountId: 'x', lastProcessedMonth: '2026-12' }],
    budget: { amount: 0, startDay: 1, mode: 'cycleDay', weekendRollback: false, customHolidays: [{ date: '2027-01-05', name: LONG }] } }));
  ({ w, d } = b);
  let s = st(w);
  ok(s.accounts[0].id === 'x___proto__' && s.accounts[0].name.length === 60, 'account: reserved id renamed, name at most 60: ' + s.accounts[0].id + ' ' + s.accounts[0].name.length);
  ok(s.favorites[0].title.length === 60 && s.recurring[0].title.length === 60 && s.budget.customHolidays[0].name.length === 60, 'favorite / bill / holiday names at most 60');
  ok(['newAccountName', 'newFavoriteTitle', 'newRecurringTitle', 'newHolidayName'].every(id => d.getElementById(id).getAttribute('maxlength') === '60') && d.getElementById('newTagName').getAttribute('maxlength') === '100', 'input boxes have the same limits');
  ok(b.errors.length === 0, 'no errors (long names): ' + JSON.stringify(b.errors));

  // ---------- 5. forgot PIN: what goes, tries kept, countdown ----------
  // open data (no PIN): the panel counts what is on the phone
  b = await open(base({ transactions: [tx('a', '2026-12-10', 'ข้าว', 50, 'expense', 'food', 'อาหาร'), tx('b', '2026-12-11', 'ข้าว', 60, 'expense', 'food', 'อาหาร'), tx('c', '2026-12-12', 'ข้าว', 70, 'expense', 'food', 'อาหาร')] }));
  ({ w, d } = b);
  d.getElementById('pinForgetBtn').click(); await sleep(30);
  ok(/จะลบรายการ 3 รายการ/.test(T(d.getElementById('pinForgetFacts'))) && /ยังไม่เคยสำรองข้อมูล/.test(T(d.getElementById('pinForgetFacts'))), 'open data: count and "never backed up": ' + T(d.getElementById('pinForgetFacts')));
  ok(/const meta = \{ count: state\.transactions\.length, lastBackup:/.test(html) && /env\.meta = meta;/.test(html), 'the note (count, last backup day) is saved next to the encrypted data');
  // locked data: the note next to the encrypted copy, the wait counting down, the wipe keeping the count
  const now = new Date('2026-12-15T10:00:00').getTime();
  const sealed = { jamnian_wizard_v5_done: 'true',
    jamnian_pin_v1: JSON.stringify({ v: 2, kdf: 'PBKDF2-SHA256', iter: 600000, salt: 'c2FsdHNhbHRzYWx0c2FsdA==', wrap: { iv: 'aXZpdml2aXZpdml2', ct: 'Y3RjdGN0' }, len: 6, autoLock: 0 }),
    jamnian_vault_v6: JSON.stringify({ enc: 'jn1', iv: 'aXZpdml2aXZpdml2', ct: 'Y3RjdGN0', savedAt: 9, ui: { lang: 'th' }, meta: { count: 42, lastBackup: '2026-12-01' } }),
    jamnian_pin_tries_v1: JSON.stringify({ n: 5, until: now + 5000 }) };
  b = boot(FILE, { beforeParse: freeze('2026-12-15'), storage: sealed });
  await sleep(600);
  ({ w, d } = b);
  ok(d.documentElement.classList.contains('pin-locked'), 'locked at start');
  const e1 = T(d.getElementById('pinLockError'));
  w.__shift = 2000; await sleep(1200);
  const e2 = T(d.getElementById('pinLockError'));
  ok(/รอ 5 วินาที/.test(e1) && /รอ [23] วินาที/.test(e2), 'the wait is shown at once and counts down: ' + e1 + ' -> ' + e2);
  w.__shift = 6000; await sleep(1200);
  ok(/ลองใส่ PIN ใหม่ได้แล้ว/.test(T(d.getElementById('pinLockError'))), 'at zero: you can try again: ' + T(d.getElementById('pinLockError')));
  d.getElementById('pinForgetBtn').click(); await sleep(30);
  ok(/จะลบรายการ 42 รายการ/.test(T(d.getElementById('pinForgetFacts'))) && /สำรองล่าสุด 0?1/.test(T(d.getElementById('pinForgetFacts'))), 'locked data: count and last backup from the note: ' + T(d.getElementById('pinForgetFacts')));
  d.getElementById('pinForgetConfirmInput').value = 'ล้าง';
  d.getElementById('pinForgetWipeBtn').click(); await sleep(80);
  const tries = JSON.parse(w.localStorage.getItem('jamnian_pin_tries_v1') || 'null');
  ok(tries && tries.n === 5, 'forgot-PIN wipe keeps the wrong-PIN count: ' + JSON.stringify(tries));
  ok(!w.localStorage.getItem('jamnian_vault_v6') && !w.localStorage.getItem('jamnian_pin_v1'), 'the wipe still clears the data and the PIN');
  ok(b.errors.length === 0, 'no errors (5): ' + JSON.stringify(b.errors));

  // ---------- 6. frame, Pages ----------
  ok(/if \(window\.top !== window\.self\)/.test(html), 'the page hides itself inside another site\'s frame');
  const sync = fs.readFileSync(path.join(__dirname, 'sync_repo.js'), 'utf8');
  ok(/'_config\.yml'/.test(sync) && /'  - JamNian\.html'/.test(sync) && /'  - tools'/.test(sync) && /'  - src'/.test(sync) && /unlinkSync\(path\.join\(REPO, '\.nojekyll'\)\)/.test(sync), 'GitHub Pages skips JamNian.html, src and tools (_config.yml, no .nojekyll)');
  const cfg = path.join(ROOT, '_config.yml');
  if (fs.existsSync(cfg)) ok(/- JamNian\.html/.test(fs.readFileSync(cfg, 'utf8')), 'repo _config.yml lists JamNian.html');

  // ---------- 7. English: no Thai left ----------
  const EN_TX = [
    tx('i1', '2026-12-01', '💰 เงินเดือนเข้าบัญชีหลัก [รอบ 1 ธ.ค.]', 30000, 'income', 'salary', 'เงินเดือนและรายรับ'),
    tx('r1', '2026-12-05', '[บิลรายเดือน] Netflix', 419, 'expense', 'bills', 'บิลและค่าสาธารณูปโภค'),
    tx('p1', '2026-12-06', '[ผ่อน] TV งวด 2/10', 1000, 'expense', 'installment', 'ผ่อนชำระ'),
    tx('t1', '2026-12-07', 'โอนเงิน', 500, 'transfer', 'transfer', '🔄 โอนเงิน', { toAccountId: 'sav', toAccountName: 'Savings' }),
    tx('s1', '2026-12-08', 'หักเก็บเงิน', 800, 'transfer', 'savings', '🐷 หักเก็บเข้า Savings', { toAccountId: 'sav', toAccountName: 'Savings' })
  ];
  b = await open(base({ lang: 'en', accounts: [{ id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }, { id: 'sav', name: 'Savings', currency: 'THB' }], transactions: EN_TX }), { wait: 700 });
  ({ w, d } = b);
  w.switchScreen('screen-reports'); await sleep(120);
  const flow = T(d.getElementById('transferFlowBreakdownContainer'));
  ok(flow && !THAI.test(flow) && /Money moved between wallets/.test(flow), 'charts transfers in English: ' + (flow.match(/.{0,30}[\u0E01-\u0E5B]+.{0,30}/) || [flow.slice(0, 60)])[0]);
  w.switchScreen('screen-list'); await sleep(40);
  d.querySelector('.period-segment-btn[data-period="monthly"]').click(); await sleep(120);
  const rows = T(d.getElementById('transactionTableBody'));
  ok(/\[Monthly bill\] Netflix/.test(rows) && /\[Installment\] TV payment 2\/10/.test(rows) && /💰 Salary to the main account \[cycle 1 Dec\]/.test(rows) && /🐷 Saved to Savings/.test(rows), 'app-made notes shown in English: ' + rows.slice(0, 300));
  ok(!THAI.test(rows), 'no Thai in the list rows: ' + (rows.match(/.{0,30}[\u0E01-\u0E5B]+.{0,30}/) || [''])[0]);
  ok(st(w).transactions.find(t => t.id === 'r1').note === '[บิลรายเดือน] Netflix', 'saved notes stay as they were');
  // chat preview
  w.switchScreen('screen-chat'); await sleep(30);
  const chat = d.getElementById('chatInput');
  const preview = () => T(d.getElementById('previewText')) + ' ' + T(d.getElementById('previewTagBadge'));
  chat.value = 'coffee 65 yesterday'; fire(w, chat, 'input'); await sleep(60);
  ok(!THAI.test(preview()) && /yesterday/.test(preview()), 'chat preview "yesterday" in English: ' + preview());
  chat.value = 'rice 100\nbonus +5000\ntaxi 80'; fire(w, chat, 'input'); await sleep(60);
  ok(!THAI.test(preview()) && /3 entries/.test(preview()), 'paste preview in English: ' + preview());
  ok(/Spending ฿180\.00/.test(preview()) && /Income \+฿5,000\.00/.test(preview()), 'paste total: spending without the income line: ' + preview());
  chat.value = ''; fire(w, chat, 'input');
  // wizard button
  ok(/tr\('เริ่มใช้งาน JamNian', 'Start using JamNian'\)/.test(html), 'wizard start button has its English text');
  ok(b.errors.length === 0, 'no errors (English): ' + JSON.stringify(b.errors));

  // ---------- 8. Thai: paste total, roll-back note, wallet confirm, salary card, hints, picker ----------
  b = await open(base({ budget: { amount: 0, startDay: 29, mode: 'cycleDay', weekendRollback: true },
    accounts: [{ id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }, { id: 'w2', name: 'กระเป๋าสำรอง', currency: 'THB' }],
    transactions: [tx('e1', '2026-12-04', 'ข้าว', 120, 'expense', 'food', 'อาหารและเครื่องดื่ม')] }), { day: '2026-12-05' });
  ({ w, d } = b);
  const label = T(d.getElementById('budgetPeriodLabel'));
  // 1.73: the card shows the dates only; ⓘ opens the reason for the moved start
  const shiftBtn = d.getElementById('budgetShiftInfoBtn'), shiftBox = d.getElementById('budgetShiftInfo');
  ok(label === '📅 27 พ.ย. 26 – 28 ธ.ค. 26' && !/เลื่อน/.test(label), 'budget card: first and last day only: ' + label);
  ok(shiftBtn.style.display !== 'none' && shiftBox.style.display === 'none', 'moved start: ⓘ shown, the reason hidden until tapped');
  shiftBtn.click(); await sleep(30);
  ok(shiftBox.style.display !== 'none' && T(shiftBox) === 'เลื่อนจากวันอาทิตย์ที่ 29 เป็นวันศุกร์ที่ 27' && shiftBtn.getAttribute('aria-expanded') === 'true', 'ⓘ opens: ' + T(shiftBox));
  shiftBtn.click(); await sleep(30);
  ok(shiftBox.style.display === 'none', 'ⓘ again closes it');
  ok(T(d.getElementById('cashflowNetRemainingText')) === '—' && /ยังไม่ลงเงินเดือนรอบนี้/.test(T(d.getElementById('cashflowSafeReserveSub'))) && d.getElementById('cashflowSafeReserveSub').style.display !== 'none', 'no salary yet: "เงินเหลือ" shows a dash and says why: ' + T(d.getElementById('cashflowNetRemainingText')));
  ok(/ยังไม่ลงเงินเดือนรอบนี้/.test(T(d.getElementById('budgetRemainingText'))), 'home card explains the minus number: ' + T(d.getElementById('budgetRemainingText')));
  ok(/แตะชื่อหมวดเพื่อดูชื่อเต็ม/.test(T(d.getElementById('tagTapHint'))), 'categories: tap hint');
  const inc = w.pickableTags('income').map(t => t.id).join(), exp = w.pickableTags().map(t => t.id).join();
  ok(/salary/.test(inc) && !/food/.test(inc) && /food/.test(exp) && !/salary|savings|other/.test(exp), 'picker: income categories for income, expense ones otherwise: ' + inc + ' | ' + exp);
  // wallet delete asks first
  const rm = d.querySelector('[data-remove-account="w2"]');
  rm.click(); await sleep(30);
  ok(d.getElementById('actionConfirmModal').style.display === 'flex' && st(w).accounts.length === 2 && /กระเป๋าสำรอง/.test(T(d.getElementById('actionConfirmMessage'))), 'delete wallet: asks first, nothing deleted yet');
  d.getElementById('actionConfirmCancelBtn').click(); await sleep(20);
  ok(st(w).accounts.length === 2, 'cancel keeps the wallet');
  d.querySelector('[data-remove-account="w2"]').click(); await sleep(20);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(40);
  ok(st(w).accounts.length === 1 && st(w).accounts[0].id === 'main', 'confirm deletes it');
  // paste total in Thai
  const chatTh = d.getElementById('chatInput');
  chatTh.value = 'ข้าว 100\nโบนัส +5000'; fire(w, chatTh, 'input'); await sleep(60);
  const pv = T(d.getElementById('previewText'));
  ok(/2 รายการ/.test(pv) && /รายจ่ายรวม ฿100\.00/.test(pv) && /รายรับรวม \+฿5,000\.00/.test(pv), 'Thai paste preview: spending and income apart: ' + pv);
  ok(b.errors.length === 0, 'no errors (Thai): ' + JSON.stringify(b.errors));

  // ---------- 9. Excel: the period once, "1 entry" ----------
  b = await open(base({ lang: 'en', budget: { amount: 0, startDay: 25, mode: 'cycleDay', weekendRollback: false }, transactions: [tx('x1', '2026-12-02', 'rice', 120, 'expense', 'food', 'อาหารและเครื่องดื่ม')] }));
  ({ w, d } = b);
  d.getElementById('exportExcelBtn').click(); await sleep(30);
  d.querySelector('#xpModeBtns [data-xp-mode="cycle"]').click(); await sleep(20);
  captured = null; d.getElementById('xpOkBtn').click(); await sleep(150);
  const S2 = captured && captured.wb.Sheets.Summary;
  const a2 = S2 && S2.A2 && S2.A2.v, a3 = S2 && S2.A3 && S2.A3.v;
  ok(a2 && /^Period: Pay cycle /.test(a2) && (a2.match(/–/g) || []).length === 1, 'pay cycle: the dates are written once: ' + a2);
  ok(a3 && /• 1 entry$/.test(a3), 'English: "1 entry": ' + a3);
  ok(b.errors.length === 0, 'no errors (Excel): ' + JSON.stringify(b.errors));

  // ---------- 9b. home "วันนี้" card: mood badge (😊 23%) and "💰 ใช้ได้อีก ฿… / ฿…" ----------
  // budget 9,000 from 1 Dec, today 15 Dec: 17 days left (incl. today), nothing spent before today -> 529.41 can be spent today
  const todayCase = async (amount, extra) => {
    const bb = await open(base(Object.assign({ budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false },
      transactions: [tx('d1', '2026-12-15', 'ข้าว', amount, 'expense', 'food', 'อาหารและเครื่องดื่ม')] }, extra || {})));
    const el = bb.d.getElementById('todayPctBadge');
    return { b: bb, text: T(el), cls: el.className, shown: el.style.display !== 'none', aria: el.getAttribute('aria-label') || '', sub: T(bb.d.getElementById('todaySummarySub')), how: T(bb.d.getElementById('todaySummaryHow')) };
  };
  let tc = await todayCase(120);
  ok(tc.shown && tc.text === '😊 23%' && /gauge-b1/.test(tc.cls), '120 of 529.41: 😊 23%, green: ' + tc.text + ' ' + tc.cls);
  ok(tc.sub === '💰 ใช้ได้อีก ฿409.41 / ฿529.41', 'line under it: ' + tc.sub);
  // 1.73: short formula, whole baht, hidden until "ⓘ ที่มาของตัวเลข" is tapped
  ok(tc.how === '🧮 (เหลือ ฿8,880 + วันนี้ ฿120) ÷ 17 วัน' && !/งบวันนี้/.test(tc.sub + tc.how), 'how line uses the budget card\'s numbers: ' + tc.how);
  {
    const hb = tc.b.d.getElementById('todayHowBtn'), he = tc.b.d.getElementById('todaySummaryHow');
    ok(hb.style.display !== 'none' && he.style.display === 'none' && T(hb) === 'ⓘ ที่มาของตัวเลข', 'formula hidden at first, button shown: ' + T(hb));
    hb.click(); await sleep(40);
    ok(he.style.display !== 'none' && /fit-amt/.test(he.className) && T(hb) === 'ⓘ ซ่อนที่มาของตัวเลข' && hb.getAttribute('aria-expanded') === 'true', 'tap: formula shown on one line (fit-amt): ' + T(hb));
    hb.click(); await sleep(40);
    ok(he.style.display === 'none', 'tap again: hidden');
  }
  ok(T(tc.b.d.getElementById('budgetRemainingText')) === 'ทั้งรอบใช้ได้อีก ฿8,880.00', 'budget card: "ทั้งรอบใช้ได้อีก": ' + T(tc.b.d.getElementById('budgetRemainingText')));
  ok(/^ใช้ไป 23% ของที่ใช้ได้วันนี้ • แตะเพื่อดูความหมาย/.test(tc.aria), 'screen readers get the full sentence: ' + tc.aria);
  // 1.73: tapping the badge opens the 5 levels, the current one outlined; tapping again closes
  {
    const dd = tc.b.d, badge = dd.getElementById('todayPctBadge'), leg = dd.getElementById('todayMoodLegend');
    ok(badge.tagName === 'BUTTON' && leg.style.display === 'none' && badge.getAttribute('aria-expanded') === 'false', 'legend closed at first; the badge is a button');
    badge.click(); await sleep(40);
    const cells = [...leg.querySelectorAll('.mood-cell')];
    ok(leg.style.display !== 'none' && dd.getElementById('todayPctBadge').getAttribute('aria-expanded') === 'true', 'tap: legend opens');
    // 1.74: one row per level with the owner's words
    ok(cells.map(c => T(c)).join(' | ') === '😊คล่องตัว0–49% | 🙂เพียงพอ50–69% | 😐เริ่มตึงมือ70–84% | 😬ตึงมือ85–99% | 😭ขาดดุล100%+', '5 levels with words and ranges: ' + cells.map(c => T(c)).join(' | '));
    ok(cells[0].classList.contains('mood-now') && cells.filter(c => c.classList.contains('mood-now')).length === 1, 'the current level (😊) is outlined');
    ok(T(dd.getElementById('todayMoodTitle')) === 'ใช้ไปกี่ % ของที่ใช้ได้วันนี้' && dd.getElementById('todayMoodNow').style.display === 'none' && /\(ตอนนี้\)$/.test(cells[0].getAttribute('aria-label')), 'title; the outline marks "now" (no extra line): ' + cells[0].getAttribute('aria-label'));
    dd.getElementById('todayPctBadge').click(); await sleep(40);
    ok(leg.style.display === 'none', 'tap again: closed');
  }
  tc = await todayCase(300);
  ok(tc.text === '🙂 57%' && /gauge-b2/.test(tc.cls), '300: 🙂 57%: ' + tc.text);
  tc = await todayCase(400);
  ok(tc.text === '😐 76%' && /gauge-b3/.test(tc.cls), '400: 😐 76%: ' + tc.text);
  tc = await todayCase(500);
  ok(tc.text === '😬 94%' && /gauge-b4/.test(tc.cls), '500: 😬 94%, orange: ' + tc.text);
  tc = await todayCase(800);
  ok(tc.text === '😭 151%' && /gauge-b5/.test(tc.cls), '800: over, real number, 😭 red: ' + tc.text);
  tc.b.d.getElementById('todayPctBadge').click(); await sleep(40);
  ok(tc.b.d.querySelector('.mood-cell[data-mood="5"]').classList.contains('mood-now') && T(tc.b.d.getElementById('todayMoodNow')) === 'ตอนนี้: 😭 ขาดดุล', 'over: 😭 outlined: ' + T(tc.b.d.getElementById('todayMoodNow')));
  ok(tc.sub === '⚠️ เกินมา ฿270.59 • พรุ่งนี้ใช้ได้วันละ ฿512.50', 'over: ' + tc.sub);
  tc = await todayCase(120, { privacyMode: true });
  ok(tc.text === '😊 23%' && !/409/.test(tc.sub), 'amounts hidden: the badge still shows, amounts do not: ' + tc.text + ' | ' + tc.sub);
  tc = await todayCase(120, { lang: 'en' });
  ok(tc.text === '😊 23%' && tc.sub === '💰 Left ฿409.41 / ฿529.41' && !THAI.test(tc.how + tc.aria), 'English: ' + tc.sub + ' | ' + tc.how);
  ok(tc.how === '🧮 (฿8,880 left + ฿120 today) ÷ 17 days' && T(tc.b.d.getElementById('todayHowBtn')) === 'ⓘ How it is worked out' && T(tc.b.d.getElementById('budgetRemainingText')) === 'Left this cycle ฿8,880.00', 'English how line and budget card: ' + tc.how + ' | ' + T(tc.b.d.getElementById('budgetRemainingText')));
  tc = await todayCase(800, { lang: 'en' });
  ok(tc.sub === '⚠️ Over by ฿270.59 • tomorrow ฿512.50 a day', 'English over: ' + tc.sub);
  tc = await todayCase(120, { budget: { amount: 0, limitOn: false, startDay: 1, mode: 'cycleDay', weekendRollback: false } });
  ok(!tc.shown && tc.text === '', 'no budget: no badge');
  ok(tc.b.errors.length === 0, 'no errors (today badge): ' + JSON.stringify(tc.b.errors));
  ok(/\.gauge-b5 \{ background-color: #FEE2E2; color: #DC2626; \}/.test(html) && /html\.theme-dark \.gauge-b1 \{ background-color: #052E16; color: #4ADE80; \}/.test(html), 'badge colours for light and dark mode');
  ok(!/🔥 \d+%/.test(html), 'no fire icon on the badge');

  // ---------- 9c. instead of the streak: average per day vs the budget's pace, and no-spend days ----------
  // budget 9,000 for 1-31 Dec (31 days) = 290.32 a day; today 15 Dec = 15 days so far
  const paceCase = async (txs, extra) => {
    const bb = await open(base(Object.assign({ budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: txs }, extra || {})));
    const p = bb.d.getElementById('todaySummaryStreak'), n = bb.d.getElementById('todaySummaryNoSpend');
    return { b: bb, pace: T(p), paceShown: p.style.display !== 'none', paceCls: p.className, ns: T(n), nsShown: n.style.display !== 'none', home: T(bb.d.getElementById('screen-chat')) };
  };
  const food = (id, date, amt) => tx(id, date, 'ข้าว', amt, 'expense', 'food', 'อาหารและเครื่องดื่ม');
  const PACE_TX = [food('p1', '2026-12-01', 1000), food('p2', '2026-12-03', 500), food('p3', '2026-12-15', 120),
    tx('p4', '2026-12-05', '[บิลรายเดือน] ค่าไฟ', 800, 'expense', 'bills', 'บิลและค่าสาธารณูปโภค')];
  // 1.72: the average-per-day / "over plan" line is gone (it felt like pressure); only the no-spend days stay
  const noAvg = p => !p.paceShown && p.pace === '' && !/ใช้เฉลี่ยวันละ|เกินแผน|ต่ำกว่าแผน|under plan|over plan|Avg ฿/.test(p.home);
  let pc = await paceCase(PACE_TX);
  ok(noAvg(pc), 'no average / plan line on Home: ' + pc.pace);
  ok(pc.nsShown && pc.ns === '🌱 รอบนี้มีวันไม่ใช้เงิน 12 วัน', 'no-spend days: 14 finished days, lifestyle spending on 2 (a bill does not count): ' + pc.ns);
  ok(!/บันทึกต่อเนื่อง|บันทึกวันนี้แล้ว|🔥/.test(pc.home), 'no streak on Home');
  pc = await paceCase(PACE_TX.concat([food('p5', '2026-12-02', 5000)]));
  ok(noAvg(pc) && pc.ns === '🌱 รอบนี้มีวันไม่ใช้เงิน 11 วัน', 'spending fast: still no "over plan" line; 11 no-spend days: ' + pc.ns);
  pc = await paceCase([food('n1', '2026-12-15', 50)]);
  ok(!pc.paceShown && !pc.nsShown, 'first day of using the app: nothing shown (days before it are not "no-spend")');
  pc = await paceCase([food('n1', '2026-12-10', 50), food('n2', '2026-12-15', 50)]);
  ok(pc.ns === '🌱 รอบนี้มีวันไม่ใช้เงิน 4 วัน', 'started on 10 Dec: counted from the first entry: ' + pc.ns);
  pc = await paceCase(PACE_TX, { budget: { amount: 0, limitOn: false, startDay: 1, mode: 'cycleDay', weekendRollback: false } });
  ok(!pc.paceShown && !pc.nsShown, 'no budget: nothing shown');
  pc = await paceCase(PACE_TX, { lang: 'en' });
  ok(noAvg(pc) && pc.ns === '🌱 12 no-spend days this cycle', 'English: ' + pc.ns);
  pc = await paceCase(PACE_TX, { privacyMode: true });
  ok(pc.ns === '🌱 รอบนี้มีวันไม่ใช้เงิน 12 วัน', 'amounts hidden: the day count shows: ' + pc.ns);
  ok(pc.b.errors.length === 0, 'no errors (pace): ' + JSON.stringify(pc.b.errors));

  // ---------- 10. layout rules ----------
  ok(/html\[data-scale="xlarge"\] \.hist-sum-grid \{ grid-template-columns: 1fr; \}/.test(html) && /#transactionTableBody td:nth-child\(2\) div, #transactionTableBody td:nth-child\(2\) span \{ overflow-wrap: anywhere; \}/.test(html), 'largest text: summary tiles stack, long words wrap');
  ok(/#historyTypeBar \.seg-btn, \.period-segment-btn \{ min-width: 0; overflow-wrap: anywhere;/.test(html), 'filter buttons wrap inside their cell');

  console.log((failN ? 'FAILED' : 'OK') + ' v170: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack || e); process.exit(2); });
