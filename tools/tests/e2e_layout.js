// Real-browser layout check: nothing sticks out of its box, no money amount breaks over two lines, no clipped text.
// Screens, open settings/plan sections and dialogs; phone widths 320 and 375; light + dark; normal + extra-large text; Thai + English.
// Usage: node e2e_layout.js webkit|edge [report]   ("report" lists every finding instead of pass/fail per case)
const path = require('path');
const fs = require('fs');
let pw;
pw = require('./pw_fast'); // playwright + disk cache for the CDN libraries
const URL_ = 'file:///d:/JamNian/JamNian.html';
const which = process.argv[2] || 'webkit';
const reportMode = process.argv.slice(3).includes('report');
// 1.70: "2/3" = run only every 3rd case starting at the 2nd, so quick_check can run the parts side by side (all cases still run)
const shardArg = process.argv.slice(3).find(a => /^\d+\/\d+$/.test(a)) || '1/1';
const [shardK, shardN] = shardArg.split('/').map(Number);
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { failN++; console.log('FAIL ' + m); } };
const today = new Date();
const ds = n => { const x = new Date(today.getTime() - n * 86400000); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const tx = (id, n, note, amount, o = {}) => Object.assign({ id, date: ds(n), note, amount, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }, o);
const txs = [];
// 1.80: some entries have a time ("🌃 23:59"), some only a period ("☀️"), the rest none (like old entries)
for (let i = 0; i < 40; i++) txs.push(tx('t' + i, i % 25, ['ข้าวมันไก่', 'กาแฟ', 'ค่าอาหารกลางวันร้านอร่อยมากกับเพื่อนร่วมงานทั้งแผนก', 'BTS', 'ชานมไข่มุก'][i % 5], [45, 65, 1234567.89, 3162.62, 89][i % 5],
  i % 4 === 0 || i === 2 ? { time: ['08:15', '12:34', '23:59'][i % 3] } : (i % 4 === 1 ? { period: ['m', 'n', 'e'][i % 3] } : {})));
txs.push(tx('inc', 3, 'เงินเดือน', 1250000, { type: 'income', tagId: 'salary', tagName: 'เงินเดือนและรายรับ' }));
txs.push(tx('usd', 2, 'Hotel Tokyo', 98765.43, { currency: 'USD' }));
txs.push(tx('sav', 4, 'ออม', 25000, { tagId: 'savings', tagName: '🐷 เงินออมและเงินเก็บ', goalId: 'g1' }));
txs.push(tx('oth', 5, 'อะไรสักอย่างที่ยาวมากมากมากมากมากมาก', 120, { tagId: 'other', tagName: 'อื่นๆ' }));
const STATE = { schemaVersion: 9, savedAt: Date.now(), lang: 'th', dateEra: 'be', theme: 'light', uiScale: 'normal',
  accounts: [{ id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }, { id: 'sav2', name: 'บัญชีเงินออมระยะยาวสำหรับอนาคต', currency: 'THB' }, { id: 'usd', name: 'USD wallet', currency: 'USD' },
    // 2.0: a credit card with a long name, a big limit, money owed, an installment on it and a due day (Home group, pay modal)
    { id: 'kc', name: 'บัตรเครดิตแพลทินัมรีวอร์ดพลัสยาวมาก', currency: 'THB', kind: 'credit', limit: 999999999.99, statementDay: 25, dueDay: 5, payFrom: 'main', autoPay: true, opening: -1234567.89 }],
  currencies: ['THB', 'USD', 'JPY'], botHolidaysLastAttempt: 9e15, planTabHintShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: {},
  // 2.0: the level-up pop-up is always on; seen: 99 keeps it from popping up over the checks (it has its own case below)
  xp: { ledger: [], base: 5650, seen: 99, lb: 0,
    path: { 11: ds(-60), 21: ds(-40), 31: ds(-25), 41: ds(-9), 42: ds(-7), 43: ds(-5), 44: ds(-3), 45: ds(-1) } },
  budget: { amount: 9000, startDay: 25, mode: 'cycleDay', weekendRollback: true, customHolidays: [{ date: ds(-10), name: 'วันหยุดบริษัทประจำปีแบบยาวมาก' }] },
  goals: [{ id: 'g1', name: 'เที่ยวญี่ปุ่นกับครอบครัวช่วงปีใหม่', target: 1500000, keywords: ['japan'], start: '' }, { id: 'g2', name: 'มือถือ', target: 30000, keywords: [], start: '' }],
  installments: [{ id: 'i1', title: 'โทรทัศน์จอใหญ่ 85 นิ้วสำหรับห้องนั่งเล่น', total: 123456.78, months: 24, dayOfMonth: 20, paidCount: 3, startDate: ds(100), lastProcessedMonth: '', accountId: 'main' },
    { id: 'i2', title: 'มือถือผ่อนบัตร', total: 45678.9, months: 10, dayOfMonth: 20, paidCount: 0, startDate: ds(-30), lastProcessedMonth: '', accountId: 'main', cardId: 'kc' }],
  recurring: [{ id: 'r1', title: 'ค่าอินเทอร์เน็ตบ้านความเร็วสูง', amount: 1599, dayOfMonth: 5, accountId: 'sav2', lastProcessedMonth: '' }],
  favorites: [{ id: 'f1', title: 'กาแฟ', amount: 65 }, { id: 'f2', title: 'ข้าวมันไก่พิเศษไข่ต้ม', amount: 1234567 }],
  profile: { name: 'นัทธพงศ์ทรัพย์อมรพันธ์' }, transactions: txs, unsavedChangesCount: 60, everExported: false };

const AUDIT = () => {
  const out = [];
  const vw = document.documentElement.clientWidth;
  const visible = el => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const name = el => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '')) + ' "' + (el.textContent || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 30) + '"';
  const scrollsX = el => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if ((o === 'auto' || o === 'scroll') && p.scrollWidth > p.clientWidth + 1) return true; } return false; };
  document.querySelectorAll('body *').forEach(el => {
    if (/^(SCRIPT|STYLE|OPTION|BR|svg|path|CANVAS)$/i.test(el.tagName) || !visible(el)) return;
    if (el.closest('[aria-hidden="true"], .sr-only, .jn-badge, #toastNotification')) return;
    const cs = getComputedStyle(el);
    if (cs.position === 'absolute' || cs.position === 'fixed') return;
    const r = el.getBoundingClientRect();
    // 1. sticks out of the phone screen
    if ((r.right > vw + 1 || r.left < -1) && !scrollsX(el)) out.push('off-screen ' + name(el) + ' [' + Math.round(r.left) + ',' + Math.round(r.right) + '] vw ' + vw);
    // 2. sticks out of its parent box
    const p = el.parentElement;
    if (p && p !== document.body && visible(p) && getComputedStyle(p).display !== 'inline' && !scrollsX(el)) {
      const pr = p.getBoundingClientRect();
      const pcs = getComputedStyle(p);
      const inner = pr.right - parseFloat(pcs.borderRightWidth) + 0.5;
      const innerL = pr.left + parseFloat(pcs.borderLeftWidth) - 0.5;
      if ((r.right > inner + 1 || r.left < innerL - 1) && !/^(peer|sr-only)/.test(el.className) && el.tagName !== 'SUMMARY')
        out.push('outside-parent ' + name(el) + ' right ' + Math.round(r.right) + ' > ' + Math.round(inner) + ' of ' + name(p));
    }
    // 3. form controls wider than their box
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && p) {
      const pr = p.getBoundingClientRect();
      if (r.width > pr.width + 1) out.push('wide-control ' + name(el) + ' ' + Math.round(r.width) + ' > ' + Math.round(pr.width));
    }
    // 3b. date boxes must be allowed to shrink (iPhone gives them a fixed native width otherwise)
    if (el.tagName === 'INPUT' && el.type === 'date' && (cs.minWidth !== '0px' || !/none/.test(cs.webkitAppearance || cs.appearance || 'none')))
      out.push('date-box-not-shrinkable ' + name(el) + ' min-width ' + cs.minWidth);
    // 4. a money amount split over two lines
    const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue).join('').trim();
    if (/^[+\-]?[฿$¥€£]\s?[\d,]+(\.\d+)?$|^[+\-]?[\d,]+\.\d\d$/.test(own) && el.getClientRects().length) {
      // count the line boxes of the amount text itself (a table cell is as tall as its row, so its height says nothing)
      const tn = [...el.childNodes].find(n => n.nodeType === 3 && n.nodeValue.trim());
      const rg = document.createRange();
      rg.selectNodeContents(tn);
      const tops = new Set([...rg.getClientRects()].filter(q => q.width > 1).map(q => Math.round(q.top)));
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
      if (tops.size > 1) out.push('amount-wraps ' + name(el) + ' h ' + Math.round(r.height) + ' lh ' + Math.round(lh));
    }
    // 4b. 1.80: the time badge under a date stays on one line
    if (el.hasAttribute('data-time-badge')) {
      const blh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
      if (r.height > blh * 1.6) out.push('time-badge-wraps ' + name(el) + ' h ' + Math.round(r.height) + ' lh ' + Math.round(blh));
    }
    // 5. clipped text (cut off without "…")
    if ((cs.overflowX === 'hidden' || cs.overflow === 'hidden') && cs.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2 && el.children.length === 0 && own.length > 0)
      out.push('clipped ' + name(el) + ' ' + el.scrollWidth + ' > ' + el.clientWidth);
  });
  return [...new Set(out)];
};

// 1.65 checks, run inside the page (Settings with every section open)
const SETTINGS_165 = () => {
  const out = { rows: 0, dels: 0, badRows: [], maker: null, holiday: null };
  const rows = [...document.querySelectorAll('#tagListContainer [data-tag-row]')];
  out.rows = rows.length;
  rows.forEach(row => {
    const rr = row.getBoundingClientRect();
    // the default "อื่นๆ" row has no 🗑️ (only a spacer); the delete checks are for rows that have one
    const del = row.querySelector('[data-remove-tag]');
    const nm = row.querySelector('[data-tag-toggle]');
    const sw = row.querySelector('.jn-switch');
    const nr = nm.getBoundingClientRect();
    const dr = del ? del.getBoundingClientRect() : null;
    const c = r => r.top + r.height / 2;
    const bad = [];
    if (del) {
      out.dels++;
      // the name block may hold 2-3 short lines (name, words, "รายรับ"); the row centres the button on that block
      if (Math.abs(c(dr) - c(nr)) > 6) bad.push('delete not on the name line');
      if (dr.width < 20 || dr.height < 20) bad.push('delete button too small ' + Math.round(dr.width) + 'x' + Math.round(dr.height));
      if (dr.right > rr.right + 1 || dr.left < rr.left - 1 || dr.top < rr.top - 1 || dr.bottom > rr.bottom + 1) bad.push('delete outside the row');
      if (dr.left < nr.right - 1) bad.push('delete overlaps the name');
    }
    if (sw && Math.abs(c(sw.getBoundingClientRect()) - c(nr)) > 6) bad.push('switch not on the name line');
    // the row is as tall as its tallest part (name block or button) plus padding: nothing went to a second line
    const dh = dr ? dr.height : 0;
    if (rr.height > Math.max(nr.height, dh) + 22) bad.push('row ' + Math.round(rr.height) + 'px tall (name ' + Math.round(nr.height) + ', delete ' + Math.round(dh) + ')');
    if (nr.width < 40) bad.push('name only ' + Math.round(nr.width) + 'px wide');
    if (bad.length) out.badRows.push(row.getAttribute('data-tag-row') + ': ' + bad.join(', '));
  });
  const mk = document.getElementById('aboutMakerName');
  if (mk) {
    const cs = getComputedStyle(mk), r = mk.getBoundingClientRect();
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
    out.maker = { text: mk.textContent, h: Math.round(r.height), lh: Math.round(lh), fs: cs.fontSize, sw: mk.scrollWidth, cw: mk.clientWidth, oneLine: r.height > 0 && r.height <= lh * 1.3 && mk.scrollWidth <= mk.clientWidth + 1 };
  }
  const list = document.getElementById('holidayPlanList');
  if (list) {
    const lr = list.getBoundingClientRect();
    const lis = [...list.querySelectorAll('li')];
    const outside = lis.filter(li => { const r = li.getBoundingClientRect(); return r.right > lr.right + 1 || r.left < lr.left - 1; }).length;
    const inner = [...list.querySelectorAll('li *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > lr.right + 1); }).length;
    out.holiday = { rows: lis.length, sw: list.scrollWidth, cw: list.clientWidth, outside, inner, fits: list.scrollWidth <= list.clientWidth + 1 && outside === 0 && inner === 0 };
  }
  return out;
};

(async () => {
  const browser = await (which === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'msedge' }));
  const all = [];
  const combos = [];
  for (const width of [320, 375]) for (const theme of ['light', 'dark']) for (const scale of ['normal', 'xlarge']) for (const lang of ['th', 'en']) {
    if (width === 320 && theme === 'dark' && lang === 'en') continue; // keep the run short; each part is covered by another combination
    combos.push({ width, theme, scale, lang });
  }
  const mine = combos.filter((c, i) => i % shardN === shardK - 1);
  for (const cb of mine) {
    const tag = `${cb.width} ${cb.theme} ${cb.scale} ${cb.lang}`;
    const context = await browser.newContext({ viewport: { width: cb.width, height: 740 }, locale: 'th-TH' });
    const st = Object.assign({}, STATE, { theme: cb.theme, uiScale: cb.scale, lang: cb.lang });
    await context.addInitScript(([s, t]) => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('jamnian_wizard_v5_done', 'true'); localStorage.setItem('jamnian_v5_clean', s); localStorage.setItem('jamnian_theme_v1', t); } } catch (e) {} }, [JSON.stringify(st), cb.theme]);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL_, { waitUntil: 'load' });
    // 1.70: wait until the app has drawn the home screen and the fonts are in, then a short settle (was a fixed 1.8 s)
    await page.waitForFunction(() => /\d/.test((document.getElementById('todaySummaryMain') || {}).textContent || '') && (!document.fonts || document.fonts.status === 'loaded'), null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(600);
    await page.evaluate(() => { const p = document.getElementById('paycheckPromptModal'); if (p && p.style.display === 'flex' && window.closePaycheckPromptModal) window.closePaycheckPromptModal(); });
    // 2.0: the level-up pop-up can no longer be switched off: the EXP earned while opening screens must not pop it up
    // over the checks here (the pop-up has its own case, opened with showLevelUp)
    await page.evaluate(() => { window.xpMaybeCelebrate = function () {}; });
    const found = [];
    const look = async where => { const f = await page.evaluate(AUDIT); f.forEach(x => found.push(where + ': ' + x)); };
    for (const scr of ['screen-chat', 'screen-list', 'screen-plan', 'screen-reports', 'screen-settings']) {
      await page.evaluate(s => window.switchScreen(s), scr);
      await page.waitForTimeout(250);
      await page.evaluate(() => { document.querySelectorAll('.screen.active details').forEach(d => { d.open = true; }); const a = document.getElementById('chatAdvancedDetails'); if (a) a.open = true; });
      if (scr === 'screen-list') {
        for (const p of ['daily', 'monthly', 'yearly', 'custom']) {
          await page.evaluate(x => { const b = document.querySelector(`.period-segment-btn[data-period="${x}"]`); if (b) b.click(); }, p);
          await page.waitForTimeout(200);
          await look(scr + '/' + p);
        }
        continue;
      }
      await page.waitForTimeout(250);
      await look(scr);
    }
    // 1.80: the period buttons under the entry box (shown for a back-dated entry)
    await page.evaluate(() => window.switchScreen('screen-chat'));
    await page.waitForTimeout(250);
    await page.evaluate(() => { const i = document.getElementById('chatInput'); i.value = 'เมื่อวาน กาแฟ 65'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.waitForTimeout(250);
    await look('home period buttons');
    await page.evaluate(() => { const i = document.getElementById('chatInput'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
    // 1.65: categories on one line, the maker name on one line, the holiday list inside its box (320 px, extra-large text)
    if (cb.width === 320 && cb.scale === 'xlarge') {
      await page.evaluate(s => window.switchScreen(s), 'screen-settings');
      await page.waitForTimeout(250);
      await page.evaluate(() => { document.querySelectorAll('.screen.active details').forEach(d => { d.open = true; }); });
      await page.waitForTimeout(350);
      const r = await page.evaluate(SETTINGS_165);
      if (!reportMode) {
        ok(r.rows > 5 && r.dels >= r.rows - 2 /* 2.0: "อื่นๆ" and "🤝 ยืม/คืนเงิน" have no delete button */ && r.badRows.length === 0, tag + ' categories: ' + r.rows + ' rows (' + r.dels + ' with 🗑️), each one line, delete button on the name\'s line and inside the row' + (r.badRows.length ? ' BAD ' + r.badRows.slice(0, 4).join(' || ') : ''));
        ok(r.maker && r.maker.oneLine, tag + ' About maker name on one line: ' + JSON.stringify(r.maker));
        ok(r.holiday && r.holiday.rows > 5 && r.holiday.fits, tag + ' holiday list inside its box: ' + JSON.stringify(r.holiday));
      } else found.push('165: ' + JSON.stringify(r));
    }
    // dialogs
    const dialogs = [
      ['alerts', () => window.openNotificationCenterModal(), () => window.closeNotificationCenterModal()],
      ['edit', () => window.openEditModal('t2'), () => window.closeEditModal()],
      ['manual', () => window.openManual(), () => window.closeManual()],
      ['level sheet', () => window.openLevelSheet(), () => window.closeLevelSheet()],
      ['level up', () => window.showLevelUp(41, 47), () => window.closeLevelUp ? window.closeLevelUp() : (document.getElementById('levelUpModal').style.display = 'none')],
      ['share card', () => window.openShareCard({ kind: 'level', level: 47 }), () => window.closeShareCard()],
      ['paycheck', () => window.openPaycheckPromptModal(), () => window.closePaycheckPromptModal()],
      // 2.0: the credit card pay modal (with an amount typed: the "after paying" line and the overpay note) and the card's settings panel
      ['card pay', () => { window.openCardPay('kc'); const i = document.getElementById('cardPayAmount'); if (i) { i.value = '9999999.99'; i.dispatchEvent(new Event('input', { bubbles: true })); } }, () => window.closeCardPay()],
      // 2.0: 💰 จ่ายเงิน on an installment (long name): a typed amount with the re-plan choice open, and a card installment
      ['installment pay', () => { document.querySelector('[data-inst-pay="i1"]').click(); const i = document.getElementById('instPayAmount'); i.value = '99999999.99'; i.dispatchEvent(new Event('input', { bubbles: true })); const b = document.querySelector('#instPayModal input[name="instPayMethod"][value="B"]'); if (b) { b.checked = true; b.dispatchEvent(new Event('change', { bubbles: true })); } i.value = '20000.5'; i.dispatchEvent(new Event('input', { bubbles: true })); }, () => document.getElementById('instPayCancelBtn').click()],
      ['installment pay card', () => document.querySelector('[data-inst-pay="i2"]').click(), () => document.getElementById('instPayCancelBtn').click()],
      // 2.0: Settings → wallets: the list (one row per wallet, the "+ เพิ่มกระเป๋า" form open) and the wallet page (spend wallet,
      // another currency, credit card with its form, the type chooser, and the rename / bank / opening panels open)
      ['wallet list', () => { window.switchScreen('screen-settings'); document.querySelectorAll('.screen.active details').forEach(d => { d.open = true; }); if (document.getElementById('addAccountForm').style.display === 'none') window.toggleAddAccountForm(); },
        () => { if (document.getElementById('addAccountForm').style.display !== 'none') window.toggleAddAccountForm(); window.switchScreen('screen-chat'); }],
      ['wallet page spend', () => window.openWalletScreen('main'), () => window.closeWalletScreen()],
      ['wallet page USD', () => window.openWalletScreen('usd'), () => window.closeWalletScreen()],
      ['wallet page card', () => window.openWalletScreen('kc'), () => window.closeWalletScreen()],
      ['wallet page types', () => { window.openWalletScreen('sav2'); const b = document.querySelector('[data-kind-open="sav2"]'); if (b) b.click(); }, () => window.closeWalletScreen()],
      ['wallet page panels', () => { window.openWalletScreen('main'); const b = document.querySelector('[data-wallet-rename="main"]'); if (b) b.click(); },
        () => window.closeWalletScreen()],
      ['wallet page bank', () => { window.openWalletScreen('kc'); const b = document.querySelector('[data-reconcile="kc"]'); if (b) b.click(); }, () => window.closeWalletScreen()],
      ['wallet page balance now', () => { window.openWalletScreen('main'); const b = document.querySelector('[data-reconcile="main"]'); if (b) b.click(); }, () => window.closeWalletScreen()],
      // 2.0: the money-style questions: each step with its answer fields open, and the summary
      ...[1, 2, 3, 4, 5].map(n => ['money style ' + n, () => {
        window.openMoneyStyle();
        const q = (s, v) => { const b = document.querySelector(`[data-ms-q="${s}"][data-ms-v="${v}"]`); if (b) b.click(); };
        const next = () => { const b = document.getElementById('msNextBtn'); if (b) b.click(); };
        const steps = [() => q('q1', 'no'), () => q('q2', 'yes'), () => q('q3', 'yes'), () => { q('q4', 'yes'); const s = document.getElementById('msCardSel'); if (s) { s.value = '__new'; s.dispatchEvent(new Event('change', { bubbles: true })); } }];
        for (let i = 0; i < n && i < 4; i++) { steps[i](); if (i < n - 1) next(); }
      }, () => { const b = document.getElementById('moneyStyleSkipBtn'); if (b) b.click(); }]),
      ['wizard', () => window.openSetupWizard(), () => window.closeSetupWizard()],
      ...['month', 'year', 'cycle', 'custom'].map(k => ['excel ' + k, `(() => { window.openExcelExport(); const b = document.querySelector('#xpModeBtns [data-xp-mode="${k}"]'); if (b) b.click(); })()`, () => { const m = document.getElementById('excelExportModal'); if (m) m.style.display = 'none'; }]),
      ['reset', () => window.triggerFactoryResetModal(), () => { const m = document.getElementById('resetConfirmModal'); if (m) m.style.display = 'none'; }]
    ];
    for (const [nm, openFn, closeFn] of dialogs) {
      await page.evaluate(openFn).catch(() => {});
      await page.waitForTimeout(300);
      await look('dialog ' + nm);
      await page.evaluate(closeFn).catch(() => {});
      await page.waitForTimeout(150);
    }
    // PIN screen + forgot panel
    await page.evaluate(() => { document.getElementById('pinNewInput').value = '258013'; document.getElementById('pinConfirmInput').value = '258013'; document.getElementById('pinForm').requestSubmit(); });
    await page.waitForFunction(() => !!localStorage.getItem('jamnian_pin_v1') && !document.getElementById('pinSaveBtn').disabled, null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(300);
    await page.evaluate(() => document.getElementById('pinLockNowBtn').click());
    await page.waitForTimeout(300);
    await look('pin');
    await page.evaluate(() => document.getElementById('pinForgetBtn').click());
    await page.waitForTimeout(200);
    await look('pin forgot');
    if (cb.width === 375 && cb.scale === 'xlarge') await page.screenshot({ path: path.join(__dirname, `e2e_${which}_layout_${cb.theme}_${cb.lang}_pinforgot.png`), fullPage: false });
    const uniq = [...new Set(found)];
    all.push('### ' + tag + ' (' + uniq.length + ')', ...uniq, ...(errors.length ? ['errors ' + JSON.stringify(errors)] : []));
    if (!reportMode) ok(uniq.length === 0 && errors.length === 0, tag + ': ' + (uniq.length ? uniq.slice(0, 6).join(' || ') : 'tidy') + (errors.length ? ' errors ' + JSON.stringify(errors) : ''));
    await context.close();
  }
  // the findings file is written for a whole run (or a report); the parts run by quick_check print their results instead
  if (shardN === 1 || reportMode) fs.writeFileSync(path.join(__dirname, `z_layout_${which}${shardN > 1 ? '_' + shardK + 'of' + shardN : ''}.txt`), all.join('\n') + '\n', 'utf8');
  await browser.close();
  // a part must have run its cases (a wrong part number would otherwise pass with nothing checked)
  if (!mine.length) { console.log('FAIL no cases in part ' + shardArg); process.exit(1); }
  console.log(`${which}${shardN > 1 ? ' part ' + shardArg : ''}: ${pass} passed, ${failN} failed (${mine.length} of ${combos.length} cases)`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('FAIL crash', String(e.message).split('\n').slice(0, 6).join(' | ')); process.exit(1); });
