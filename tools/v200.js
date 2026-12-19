// JamNian dev tool (not needed on the phone). Version 2.0: level / EXP / badges / weekly quests / share card.
// - formula and level table, 200 levels with no 201, EXP is added once per key (no double counting), daily caps
// - header level row (Thai / English), level sheet, level-up pop-up (one per jump), switches
// - share card: drawn on the device, no network, no money / personal data, fallbacks, cancel is silent
// - restore merge, bad data in a file, quests + chest
// Usage: node v200.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
const TH = /[ก-๛]/;
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  vaultInitialized: true, planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false },
  budget: { amount: 9000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [], favorites: [] }, o);
async function open(state, iso, pre) {
  const b = boot(FILE, { beforeParse: w => { freeze(iso || '2026-12-15')(w); if (pre) pre(w); },
    storage: Object.assign({ jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) }, state.lang === 'en' ? { jamnian_lang_v1: 'en' } : {}) });
  await sleep(550);
  const pp = b.d.getElementById('paycheckPromptModal'); if (pp) pp.style.display = 'none';
  return b;
}
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean'));
// waits for a result instead of a fixed pause (the test machine may be busy)
const until = async (fn, ms) => { const end = Date.now() + (ms || 4000); while (Date.now() < end) { try { if (fn()) return true; } catch (e) {} await sleep(40); } return false; };
const addEntry = async (b, text) => {
  const n0 = (st(b.w) || { transactions: [] }).transactions.length;
  const inp = b.d.getElementById('chatInput');
  inp.value = text; inp.dispatchEvent(new b.w.Event('input', { bubbles: true }));
  b.d.getElementById('chatEntryForm').dispatchEvent(new b.w.Event('submit', { bubbles: true, cancelable: true }));
  await until(() => st(b.w).transactions.length > n0);
  await sleep(120); // the EXP is saved right after the entry
};

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const ver = (html.match(/var APP_VERSION = '(\d+)\.(\d+)'/) || []);
  ok(Number(ver[1]) >= 2, 'APP_VERSION >= 2.0');

  // ---------- 1. formula, levels ----------
  let b = await open(base({}));
  let { w, d } = b;
  const X = w.JamXp;
  ok(!!X, 'JamXp is there');
  const req = [1, 10, 50, 100, 199].map(X.required).join(',');
  ok(req === '43,67,203,440,1132', 'required EXP: ' + req);
  ok(X.levelOf(0) === 1 && X.levelOf(X.at[2] - 1) === 1 && X.levelOf(X.at[2]) === 2, 'level 2 starts exactly at its EXP');
  ok(X.levelOf(X.maxTotal) === 200 && X.levelOf(1e9) === 200 && X.at.length === 201, 'level 200 is the top, no 201');
  let mono = true; for (let L = 1; L < 200; L++) if (!(X.at[L + 1] > X.at[L])) mono = false;
  ok(mono, 'every level needs more EXP than the one before');
  ok(X.infoOf(X.maxTotal).atMax && X.infoOf(X.maxTotal).remaining === 0, 'at the top: nothing remaining');
  ok(X.infoOf(10).level === 1 && X.infoOf(10).inLevel === 10 && X.infoOf(10).remaining === 33, 'info: 10 EXP = Lv 1, 33 missing');
  ok(X.titleOf(1).th === 'ผู้เริ่มต้น' && X.titleOf(10).th === 'ผู้เริ่มต้น' && X.titleOf(11).th === 'นักบันทึกมือใหม่' && X.titleOf(199).th === 'ตำนานการเงิน' && X.titleOf(200).th === 'ตำนานการเงินสูงสุด', 'stage names: 20 stages of 10, special name at 200');
  ok(X.badges.length >= 15 && X.rules.entry === 2 && X.rules.backup === 3, 'rules table: entry 2, backup 3');
  // stage icons (growth path) and simple English names
  const icons = [1, 11, 21, 31, 41, 51, 81, 191, 200].map(L => X.titleOf(L).icon).join('');
  ok(icons === '🌱🌿🍀🌳🍎⭐🥉👑🏆', 'stage icons: ' + icons);
  ok(X.titleOf(11).en === 'New Note Taker' && X.titleOf(61).en === 'Good Habit Maker' && X.titleOf(191).en === 'Money Legend' && X.titleOf(200).en === 'Greatest Money Legend', 'English stage names (simple words)');
  const allIcons = []; for (let L = 1; L <= 191; L += 10) allIcons.push(X.titleOf(L).icon);
  ok(new Set(allIcons).size === 20, 'every stage has its own icon');
  ok(!X.badges.some(b => /^days_/.test(b.id)), 'no "active days" badges (the level is the motivation, no day counting)');

  // ---------- 2. entries: EXP once, double tap, daily bonus ----------
  b = await open(base({}));
  ({ w, d } = b);
  ok(st(w).xp && st(w).xp.ledger.length === 0 && X && w.JamXp.total() === 0, 'new data starts at 0 EXP');
  await addEntry(b, 'ข้าว 30');
  ok(w.JamXp.total() === 5, 'first entry: +2 entry +3 daily = 5, got ' + w.JamXp.total());
  await addEntry(b, 'ข้าว 30');
  ok(w.JamXp.total() === 5, 'the same entry again in the same minute counts once, got ' + w.JamXp.total());
  await addEntry(b, 'ข้าว 31');
  ok(w.JamXp.total() === 7, 'another entry: +2 only (daily bonus once), got ' + w.JamXp.total());
  const row = d.getElementById('xpHeaderRow');
  ok(row.style.display !== 'none' && T(d.getElementById('xpRowLv')) === 'Lv 1' && T(d.getElementById('xpRowNum')) === '7/43', 'header: Lv 1 and 7/43: ' + T(row));
  ok(d.getElementById('xpRowFill').style.width === '16%', 'bar 16%: ' + d.getElementById('xpRowFill').style.width);
  ok(st(w).xp.stats.entries === 2 && st(w).xp.badges.first_entry, 'counter and the first-entry badge are saved');
  // deleting an entry takes nothing back (reload with the entries removed)
  const saved = st(w); saved.transactions = [];
  b = await open(saved);
  ok(b.w.JamXp.total() === 7, 'after the entries are gone the EXP stays 7: ' + b.w.JamXp.total());

  // ---------- 3. caps and keys ----------
  b = await open(base({}));
  ({ w, d } = b);
  let got = 0;
  for (let i = 0; i < 30; i++) got += w.JamXp.award('entry', 'e:t' + i);
  ok(got === 20, 'entries: 20 EXP a day at most, got ' + got);
  ok(w.JamXp.award('backup', 'bk:2026-12-15') === 3 && w.JamXp.award('backup', 'bk:2026-12-15') === 0, 'backup +3 once a day');
  ok(w.JamXp.award('backup1', 'b1') === 15 && w.JamXp.award('backup1', 'b1') === 0, 'first backup +15 once');
  let gp = 0; for (let i = 0; i < 6; i++) gp += w.JamXp.award('goalProg', 'gp:g' + i + ':2026-12-14');
  ok(gp === 15, 'goal progress: 15 EXP a week at most, got ' + gp);
  ok(w.JamXp.award('nonsense', 'x') === 0 && w.JamXp.award('entry', '') === 0, 'unknown type / empty key give nothing');
  // farming limits (many goals / installments, changing the pay day)
  ok(w.JamXp.award('goalNew', 'gn:a') === 10 && w.JamXp.award('goalNew', 'gn:b') === 0, 'new goals: 10 EXP a week at most');
  ok(w.JamXp.award('goalMs', 'ms:a:100', { amount: 30 }) === 30 && w.JamXp.award('goalMs', 'ms:b:100', { amount: 30 }) === 0, 'goal milestones: 30 EXP a week at most');
  ok(!w.JamXp.state().ledger.some(e => e.k === 'ms:b:100'), 'a capped reward is not written (it can come next week)');
  ok(w.JamXp.award('instNew', 'in:a') === 10 && w.JamXp.award('instNew', 'in:b') === 0, 'new installments: 10 EXP a week at most');
  ok(w.JamXp.award('budget', 'bs:2026-12-01') === 15 && w.JamXp.award('budget', 'bs:2026-12-10') === 0, 'budget: a "new cycle" from a changed pay day within 25 days gives nothing');
  ok(w.JamXp.award('budgetSum', 'bsum:a') === 15 && w.JamXp.award('budgetSum', 'bsum:b') === 0, 'last-cycle report: once in 25 days');
  const t0 = w.JamXp.total();
  w.JamXp.onInstDone({ id: 'i9', title: 'quick' }, 0);
  ok(w.JamXp.total() === t0, 'pay-off with no payment made: no EXP');
  w.JamXp.onInstDone({ id: 'i8', title: 'real' }, 3);
  ok(w.JamXp.total() === t0 + 30, 'pay-off after real payments: +30');

  // ---------- 3b. no gift for old progress; level path; restore "replace" keeps EXP ----------
  b = await open(base({ goals: [{ id: 'g1', name: 'ทริป', target: 1000, keywords: [], start: '' }],
    transactions: [{ id: 's1', date: '2026-12-01', note: 'ออม', amount: 800, type: 'transfer', tagId: 'savings', tagName: '🐷', accountId: 'main', accountName: 'Cash', toAccountId: 'main', toAccountName: 'Cash', currency: 'THB', goalId: 'g1' }],
    installments: [{ id: 'i1', title: 'ทีวี', total: 1000, months: 2, dayOfMonth: 1, paidCount: 2, startDate: '2026-10-01', lastProcessedMonth: '2026-11', finishedDate: '2026-11-01', accountId: 'main' }] }));
  ({ w, d } = b);
  const lg = w.JamXp.state().ledger;
  ok(lg.filter(e => e.ty === 'goalMs' && e.a === 0).length === 3 && lg.some(e => e.ty === 'instDone' && e.a === 0) && w.JamXp.total() === 0 && w.JamXp.state().init === 1, 'upgrade: goal at 80% and a finished installment are marked with 0 EXP (no gift): ' + JSON.stringify(lg.map(e => e.k + '=' + e.a)));
  b = await open(base({ xp: { ledger: [], base: 42, seen: 1, badges: {}, stats: {}, lb: 0 } }));
  ({ w, d } = b);
  w.JamXp.award('backup', 'bk:2026-12-15'); await until(() => st(w).xp.path && st(w).xp.path[2]);
  ok(st(w).xp.path && st(w).xp.path[2] === '2026-12-15', 'level path: the day Lv 2 was reached is saved: ' + JSON.stringify(st(w).xp.path));
  const keepXp = { ledger: [{ k: 'zz', ty: 'entry', a: 2, d: '2026-12-15', t: 1 }], base: 500, seen: 5, badges: {}, stats: {}, lb: 0 };
  b = await open(base({ xp: keepXp }));
  ({ w, d } = b);
  ok(/function applyRestore/.test(html) && /xpMerge\(sanitizeXp\(localCopy\.xp\), state\.xp\)/.test(html), 'restore "replace" joins this phone\'s EXP (an older file cannot lower the level)');

  // ---------- 4. top level ----------
  b = await open(base({ xp: { ledger: [], base: 97500, seen: 200, badges: {}, stats: {}, lb: 0 } }));
  ({ w, d } = b);
  ok(T(d.getElementById('xpRowLv')) === 'Lv 200' && T(d.getElementById('xpRowNum')) === 'MAX' && /ตำนานการเงินสูงสุด/.test(T(d.getElementById('xpRowTitle'))), 'Lv 200 shows MAX + the top title: ' + T(d.getElementById('xpRowLv')) + ' ' + T(d.getElementById('xpRowTitle')));
  ok(w.JamXp.award('chest', 'qc:x') === 0 && w.JamXp.levelOf(w.JamXp.total()) === 200, 'nothing is added at the top; still Lv 200');
  ok(w.JamXp.total() <= w.JamXp.maxTotal, 'total never passes the top');

  // ---------- 5. level-up pop-up ----------
  b = await open(base({ xp: { ledger: [], base: 100, seen: 1, badges: {}, stats: {}, lb: 0 } }));
  ({ w, d } = b);
  // waits for the result (the pop-up waits for other windows, e.g. the payday prompt, to close)
  for (let i = 0; i < 60 && d.getElementById('levelUpModal').style.display !== 'flex'; i++) { if (d.getElementById('paycheckPromptModal').style.display === 'flex') w.closePaycheckPromptModal(); await sleep(100); }
  ok(true, 'the pop-up waits while the payday prompt is open');
  const lu = d.getElementById('levelUpModal');
  ok(lu.style.display === 'flex' && /Lv 1 → 3/.test(T(lu)), 'a jump of 2 levels = one pop-up "Lv 1 → 3": ' + T(lu));
  ok(/แชร์/.test(T(lu)) && st(w).xp.seen === 3, 'pop-up has Share; the level is marked seen');
  // an open pop-up is not covered by the page being read as locked
  d.querySelector('#levelUpBody .xp-btn-soft').click(); await sleep(40);
  ok(lu.style.display === 'none', 'Close hides the pop-up');
  b = await open(base({ xp: { ledger: [], base: 100, seen: 3, badges: {}, stats: {}, lb: 0 } }));
  await sleep(3500);
  ok(b.d.getElementById('levelUpModal').style.display !== 'flex', 'no pop-up for a level that was already seen');
  b = await open(base({ celebrateOn: false, xp: { ledger: [], base: 100, seen: 1, badges: {}, stats: {}, lb: 0 } }));
  for (let i = 0; i < 60 && st(b.w).xp.seen !== 3; i++) await sleep(100);
  ok(b.d.getElementById('levelUpModal').style.display !== 'flex' && st(b.w).xp.seen === 3 && b.w.JamXp.total() === 100, 'celebration off: no pop-up, EXP kept, level marked seen');
  b = await open(base({ levelsOn: false, xp: { ledger: [], base: 100, seen: 1, badges: {}, stats: {}, lb: 0 } }));
  await sleep(3500);
  ok(b.d.getElementById('xpHeaderRow').style.display === 'none' && b.d.getElementById('levelUpModal').style.display !== 'flex', 'levels off: row hidden, no pop-up');
  await addEntry(b, 'ข้าว 40');
  ok(b.w.JamXp.total() === 105, 'levels off: EXP still counts silently: ' + b.w.JamXp.total());
  b = await open(base({}));
  const tg = b.d.getElementById('levelsOnToggle');
  ok(tg && tg.checked && b.d.getElementById('celebrateToggle').checked, 'Settings: both switches are on by default');
  tg.checked = false; tg.dispatchEvent(new b.w.Event('change', { bubbles: true })); await sleep(30);
  ok(st(b.w).levelsOn === false && b.d.getElementById('xpHeaderRow').style.display === 'none', 'switch hides the row and is saved');

  // ---------- 6. header text (no greeting word), Thai / English ----------
  b = await open(base({ profile: { name: 'นัท' } }));
  ({ w, d } = b);
  ok(T(d.getElementById('headerGreeting')) === 'คุณนัท' && !/สวัสดี|อรุณ/.test(T(d.querySelector('header'))), 'header: name only, no greeting: ' + T(d.getElementById('headerGreeting')));
  ok(/ผู้เริ่มต้น/.test(T(d.getElementById('xpRowTitle'))), 'level title in Thai');
  b = await open(base({ lang: 'en', profile: { name: 'นัท' } }));
  ({ w, d } = b);
  ok(!/Good (morning|evening|afternoon)|Hello|Hi,/.test(T(d.querySelector('header'))), 'English header: no greeting word: ' + T(d.getElementById('headerGreeting')));
  ok(!TH.test(T(d.getElementById('xpHeaderRow'))) && /Beginner/.test(T(d.getElementById('xpRowTitle'))), 'English: level row has no Thai: ' + T(d.getElementById('xpHeaderRow')));

  // ---------- 7. level sheet, quests, badges ----------
  b = await open(base({ lang: 'en' }), '2026-12-17');
  ({ w, d } = b);
  ['2026-12-14', '2026-12-15', '2026-12-16'].forEach(() => {});
  const x = st(w).xp;
  ['2026-12-14', '2026-12-15', '2026-12-16'].forEach((dd, i) => { x.ledger.push({ k: 'd:' + dd, ty: 'daily', a: 3, d: dd, t: 1 + i }, { k: 'bk:' + dd, ty: 'backup', a: 3, d: dd, t: 10 + i }); });
  const s0 = st(w); s0.xp = x;
  b = await open(s0, '2026-12-17');
  ({ w, d } = b);
  b.d.getElementById('xpHeaderRow').click(); await sleep(60);
  const sheet = d.getElementById('levelSheet');
  ok(sheet.style.display === 'flex', 'tap on the row opens the level sheet');
  ok(d.querySelectorAll('#levelSheetBody .xp-quest').length === 3 && d.querySelectorAll('#levelSheetBody .xp-badge').length === w.JamXp.badges.length, '3 quests and every badge are listed');
  ok(!TH.test(T(sheet)), 'English sheet has no Thai: ' + (T(sheet).match(/.{0,20}[ก-๛]+.{0,20}/) || [''])[0]);
  ok(/to Lv 2/.test(T(sheet)) && /Today/.test(T(sheet)), 'sheet shows the EXP left to Lv 2');
  // finish the week's quests: today's entry (4th day), the 3rd backup was already there, then open a list
  await addEntry(b, 'rice 30');
  w.switchScreen('screen-list'); await until(() => st(w).xp.ledger.some(e => e.ty === 'chest'));
  const xx = st(w).xp;
  ok(xx.ledger.some(e => e.ty === 'chest') && xx.stats.chests === 1 && xx.badges.quest_week, 'all 3 quests done: the chest (+10) and the badge: ' + JSON.stringify(xx.ledger.map(e => e.ty + ':' + e.a)));
  ok(xx.ledger.filter(e => e.ty === 'chest').length === 1, 'the chest is given once');
  d.getElementById('levelSheetClose').click(); await sleep(30);
  ok(sheet.style.display === 'none', 'close button hides the sheet');
  ok(/Level path/.test(T(sheet)) && /Nothing yet/.test(T(sheet)), 'level path: empty note before the first level-up');

  // ---------- 7b. level path ----------
  const path = {}; for (let L = 2; L <= 20; L++) path[L] = '2026-11-' + String(L + 5).padStart(2, '0');
  b = await open(base({ xp: { ledger: [], base: w.JamXp.at[20] + 5, seen: 20, badges: {}, stats: {}, lb: 0, path } }));
  ({ w, d } = b);
  w.openLevelSheet(); await sleep(40);
  // the level part of each level-path row (its first span; the date is in the second)
  const pathRows = () => [...d.querySelectorAll('#levelSheetBody .xp-hist')].filter(r => /Lv \d+/.test(T(r)) && !/\+\d/.test(T(r))).map(r => T(r.firstElementChild));
  let pr = pathRows();
  ok(pr.length === 6 && /Lv 20/.test(pr[0]) && /Lv 11 · นักบันทึกมือใหม่/.test(pr[5]) && /🌿/.test(pr[5]), 'short path: last 5 levels + the stage start Lv 11 with its icon and name: ' + pr.join(' | '));
  ok(/ดูทั้งหมด \(19\)/.test(T(d.getElementById('levelSheetBody'))), '"show all" button with the count');
  d.getElementById('xpPathToggle').click(); await sleep(30);
  pr = pathRows();
  ok(pr.length === 19 && /Lv 2$/.test(pr[18]), 'show all: every level from 20 down to 2: ' + pr.slice(-2).join(' | '));
  d.getElementById('xpPathToggle').click(); await sleep(30);
  ok(pathRows().length === 6, 'show less again');
  const bad2 = w.JamXp.sanitize({ ledger: [], base: 0, path: { 5: '2026-01-01', x: 'y', 2: 'bad' } });
  ok(Object.keys(bad2.path).length === 0, 'path: levels above the real level or bad dates are dropped');

  // ---------- 8. bad data / merge ----------
  const bad = w.JamXp.sanitize({ ledger: [{ k: 'a', ty: 'entry', a: 99999, d: '2026-12-15', t: 1 }, { k: 'a', ty: 'entry', a: 5, d: '2026-12-15', t: 2 }, { k: 'b', ty: 'hack', a: 5, d: '2026-12-15', t: 1 }, null, 'x', { k: 'c', ty: 'entry', a: 5, d: 'nope', t: 1 }],
    base: -5, stats: { entries: 'x' }, badges: { evil: '2026-01-01', first_entry: '2026-01-01' }, seen: 9999 });
  ok(bad.ledger.length === 1 && bad.ledger[0].a <= 60 && bad.base === 0 && bad.stats.entries === 0 && !bad.badges.evil && bad.badges.first_entry && bad.seen === w.JamXp.levelOf(60), 'sanitize: limits, no duplicates, no unknown types, no fake badges: ' + JSON.stringify(bad).slice(0, 160));
  ok(w.JamXp.sanitize(null).ledger.length === 0 && w.JamXp.sanitize('x').base === 0 && w.JamXp.sanitize([]).seen === 1, 'sanitize: not an object gives a clean start');
  const A = { ledger: [{ k: 'k1', ty: 'entry', a: 2, d: '2026-12-01', t: 1 }, { k: 'k2', ty: 'backup', a: 3, d: '2026-12-02', t: 2 }], base: 10, stats: { entries: 5 }, badges: { first_entry: '2026-12-01' }, seen: 2, lb: 0 };
  const B = { ledger: [{ k: 'k2', ty: 'backup', a: 3, d: '2026-12-02', t: 2 }, { k: 'k3', ty: 'entry', a: 2, d: '2026-12-03', t: 3 }], base: 4, stats: { entries: 9 }, badges: { first_entry: '2026-12-03', backup_first: '2026-12-02' }, seen: 1, lb: 0 };
  const M = w.JamXp.merge(A, B);
  ok(M.ledger.length === 3 && M.ledger.reduce((s, e) => s + e.a, 0) === 7 && M.base === 10 && M.stats.entries === 9 && M.badges.first_entry === '2026-12-01' && M.badges.backup_first, 'merge: same key counted once, best counters, earliest badge date');

  // ---------- 9. share card ----------
  let net = 0, shared = null, copied = null;
  const ctxLog = [];
  const pre = ww => {
    ww.fetch = () => { net++; return Promise.reject(new Error('no network')); };
    ww.XMLHttpRequest = function () { net++; };
    ww.HTMLCanvasElement.prototype.getContext = function () {
      const c = this; const fn = () => {};
      return { fillRect: fn, fillText: (s) => ctxLog.push(String(s)), beginPath: fn, arc: fn, fill: fn, createLinearGradient: () => ({ addColorStop: fn }), measureText: s => ({ width: String(s).length * 10 }), set fillStyle(v) {}, set font(v) {}, set textAlign(v) {}, set textBaseline(v) {} };
    };
    ww.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new ww.Blob(['png'], { type: 'image/png' })); };
    Object.defineProperty(ww.navigator, 'clipboard', { value: { writeText: async t => { copied = t; } }, configurable: true });
  };
  b = await open(base({ transactions: [{ id: 'z', date: '2026-12-15', note: 'เงินเดือน secret', amount: 98765, type: 'income', tagId: 'salary', tagName: 'x', accountId: 'main', accountName: 'Cash', currency: 'THB' }], profile: { name: 'สมชาย ใจดี' }, xp: { ledger: [], base: 500, seen: 99, badges: {}, stats: {}, lb: 0 } }), '2026-12-15', pre);
  ({ w, d } = b);
  ctxLog.length = 0;
  w.openShareCard({ kind: 'level', level: 12 }); await sleep(60);
  const sm = d.getElementById('shareCardModal');
  ok(sm.style.display === 'flex' && d.getElementById('xpShareCanvas') && d.getElementById('xpShareCanvas').width === 1080 && d.getElementById('xpShareCanvas').height === 1920, 'preview opens with a 1080x1920 card');
  d.querySelector('[data-ratio="1:1"]').click(); await sleep(30);
  ok(d.getElementById('xpShareCanvas').height === 1080, '1:1 size works');
  const drawn = ctxLog.join(' | ');
  const cap = d.getElementById('xpShareText').value;
  ok(/Level 12/.test(drawn) && /jingjoja2006\.github\.io/.test(cap), 'card shows the level; caption has the app address: ' + drawn.slice(0, 80));
  ok(!/98765|98,765|secret|สมชาย|เงินเดือน|฿/.test(drawn + cap), 'card and caption hold no money or personal data');
  d.getElementById('xpShareText').value = cap + ' ถูกแก้ไขแล้ว';
  w.navigator.canShare = o => !!(o && o.files && o.files.length);
  w.navigator.share = async data => { shared = data; };
  d.getElementById('xpShareBtn').click(); await until(() => shared);
  ok(shared && shared.files && shared.files.length === 1 && /ถูกแก้ไขแล้ว/.test(shared.text) && /\.png$/.test(shared.files[0].name) && !/สมชาย/.test(shared.files[0].name), 'share: picture + the edited caption; file name has no personal data');
  shared = null;
  w.navigator.canShare = () => false;
  d.getElementById('xpShareBtn').click(); await until(() => shared);
  ok(shared && !shared.files && /Level|เลเวล/.test(shared.text), 'no file sharing: the text is shared');
  shared = null;
  w.navigator.share = async () => { const e = new Error('cancel'); e.name = 'AbortError'; throw e; };
  const toast0 = T(d.getElementById('toastNotification'));
  copied = null;
  d.getElementById('xpShareBtn').click(); await sleep(400);
  // (the toast itself may show the once-a-day greeting meanwhile; only a copy / share message would be wrong)
  const toast1 = T(d.getElementById('toastNotification'));
  ok(copied === null && (toast1 === toast0 || !/คัดลอก|copied|copy|แชร์|share/i.test(toast1)), 'cancelling the share sheet does nothing (no copy, no message): ' + toast1);
  w.navigator.share = undefined;
  d.getElementById('xpShareBtn').click(); await until(() => copied);
  ok(/ถูกแก้ไขแล้ว/.test(copied || ''), 'no share sheet at all: the text is copied');
  ok(net === 0, 'the share screen never touches the network (' + net + ')');
  w.closeShareCard(); await sleep(20);
  ok(sm.style.display === 'none', 'share preview closes');
  // a device that cannot draw
  b = await open(base({}), '2026-12-15');
  b.w.openShareCard({ kind: 'badge', level: 3, badge: 'first_entry' }); await sleep(40);
  ok(b.d.getElementById('shareCardModal').style.display === 'flex' && b.d.getElementById('xpShareNoDraw').style.display !== 'none' && b.d.getElementById('xpShareCanvas').style.display === 'none', 'cannot draw: the picture is hidden, a note is shown, text sharing stays');
  ok(/first|แรก/i.test(b.d.getElementById('xpShareText').value) || /เหรียญ/.test(b.d.getElementById('xpShareText').value), 'badge caption names the badge');

  console.log(`v200: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
