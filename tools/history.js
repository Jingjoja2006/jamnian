// JamNian dev tool (not needed on the phone). History summary card and export card. Usage: node history.js
const { boot, sleep } = require('./harness');
const LOCAL = require('path').join(__dirname, '..', 'JamNian.html');
const FILE = require('fs').existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
const TODAY = '2026-11-29';
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = o => Object.assign({ id: 'x' + Math.random().toString(36).slice(2, 8), date: TODAY, note: 'ข้าว', amount: 50, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' }, o);

(async () => {
  const state = { schemaVersion: 7, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }, { id: 'b', name: 'B', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
    transactions: [
      tx({ amount: 120 }), tx({ amount: 60 }), tx({ amount: 1000, type: 'income', tagId: 'salary', tagName: 'เงินเดือน' }),
      tx({ amount: 500, type: 'transfer', tagId: 'transfer', toAccountId: 'b', toAccountName: 'B' }),
      tx({ date: '2026-11-03', amount: 300 }), tx({ date: '2026-02-10', amount: 40 }), tx({ amount: 5, currency: 'USD' })
    ] };
  const b = boot(FILE, { beforeParse: freeze(TODAY), storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) } });
  await sleep(450);
  const { w, d } = b;
  w.switchScreen('screen-list'); await sleep(60);
  // 1.64: the list starts on this pay cycle (กำหนดช่วง); the daily view is one tap away
  ok(d.querySelector('.period-segment-btn.active').getAttribute('data-period') === 'custom', 'list starts on the pay cycle (custom)');
  d.querySelector('.period-segment-btn[data-period="daily"]').click(); await sleep(60);
  const card = d.getElementById('historySummaryCard');
  const wrap = d.getElementById('transactionTableWrapper');
  ok(card && !wrap.contains(card), 'summary card is outside the scrolling list');
  ok(card.compareDocumentPosition(wrap) & w.Node.DOCUMENT_POSITION_FOLLOWING, 'summary card sits above the list');
  const txt = () => d.getElementById('historySummaryPills').textContent.replace(/\s+/g, ' ');
  const title = () => d.getElementById('historySummaryTitle').textContent;
  ok(title() === '📊 สรุปวันนี้', 'daily title: ' + title());
  ok(/จ่าย -฿180\.00/.test(txt()) && /รับ \+฿1,000\.00/.test(txt()) && /สุทธิ \+฿820\.00/.test(txt()), 'daily totals (transfer excluded): ' + txt());
  ok(/USD/.test(txt()) && /THB/.test(txt()), 'other currency shown separately');
  ok(d.getElementById('historySummaryCount').textContent === '5 รายการ', 'count: ' + d.getElementById('historySummaryCount').textContent);

  const seg = p => { d.querySelector('.period-segment-btn[data-period="' + p + '"]').click(); };
  seg('monthly'); await sleep(60);
  ok(/สรุปเดือนพฤศจิกายน 2569/.test(title()), 'monthly title: ' + title());
  ok(/จ่าย -฿480\.00/.test(txt()), 'monthly totals: ' + txt());
  seg('yearly'); await sleep(60);
  ok(/สรุปทั้งปี พ\.ศ\. 2569/.test(title()), 'yearly title: ' + title());
  ok(/จ่าย -฿520\.00/.test(txt()), 'yearly totals: ' + txt());
  seg('custom'); await sleep(60);
  ok(/สรุปช่วงที่เลือก/.test(title()), 'custom title: ' + title());

  // empty period must reset (old footer kept stale numbers)
  seg('daily'); await sleep(30);
  const di = d.getElementById('historyDayInput'); di.value = '2026-11-28'; fire(w, di, 'change'); fire(w, di, 'input'); await sleep(60);
  ok(title() === '📊 สรุปเมื่อวาน', 'yesterday title: ' + title());
  ok(/จ่าย ฿0\.00/.test(txt()) && /สุทธิ ฿0\.00/.test(txt()) && d.getElementById('historySummaryCount').textContent === '0 รายการ', 'empty day resets to zero: ' + txt());
  ok(card.style.display !== 'none', 'card visible on empty period');

  // export card: only Excel
  const sec = d.getElementById('screen-list');
  ok(!!d.getElementById('exportExcelBtn') && sec.contains(d.getElementById('exportExcelBtn')), 'excel button stays');
  ok(!/นำเข้าไฟล์ \(\.json\)|💾 สำรองไฟล์ \(\.json\)/.test(sec.textContent), 'json buttons removed from history');
  // the "back up in Settings → ..." hint was removed from History in round 42 (on request)
  ok(!/สำรองหรือกู้คืนข้อมูลได้ที่/.test(sec.textContent), 'no backup hint in History');
  ok(/กู้คืนข้อมูล/.test(d.getElementById('screen-settings').textContent), 'restore still in settings');
  ok(b.errors.length === 0, 'no errors ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
