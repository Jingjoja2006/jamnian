// JamNian dev tool (not needed on the phone). Version 1.61: the "food" budget is now "ไลฟ์สไตล์" / "Lifestyle" everywhere
// (home tile, budget card, Settings, categories, wizard), and the built-in category "บันเทิงและไลฟ์สไตล์" is renamed
// "บันเทิงและงานอดิเรก" (old data is migrated, a name the user chose stays). Usage: node v161.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
function freeze(iso) { return w => { const Real = w.Date; const F = new Real(iso + 'T10:00:00').getTime(); w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(F); else super(...a); } static now() { return F; } }; }; }
const tx = (id, date, note, amount, type, tagId, tagName) => ({ id, date, note, amount, type, tagId, tagName, tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const OLD = 'บันเทิงและไลฟ์สไตล์', NEW = 'บันเทิงและงานอดิเรก';
const tag = (id, name, o) => Object.assign({ id, name, type: 'expense', color: '#9333ea', keywords: [] }, o);
const base = o => Object.assign({ schemaVersion: 9, savedAt: 1, lang: 'th', dateEra: 'ce', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15,
  planTabHintShown: true, firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
  budget: { amount: 8000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false },
  transactions: [tx('t1', '2026-12-01', 'เงินเดือน', 30000, 'income', 'salary', 'เงินเดือนและรายรับ'), tx('t2', '2026-12-05', 'ข้าว', 100, 'expense', 'food', 'อาหารและเครื่องดื่ม')] }, o);
async function open(state, en) {
  const storage = { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state) };
  if (en) storage.jamnian_lang_v1 = 'en';
  const b = boot(FILE, Object.assign({ beforeParse: freeze('2026-12-15'), storage }, en ? { english: true } : {}));
  await sleep(700);
  return b;
}
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 61), 'APP_VERSION >= 1.61: ' + v);

  // ---------- 1. the built page: old words are gone ----------
  const noScript = html.replace(/<script[\s\S]*?<\/script>/gi, '');
  ok(!/งบกิน/.test(html), 'no "งบกิน" anywhere in the built page');
  ok(!/ใช้ชีวิต/.test(html), 'no "ใช้ชีวิต" anywhere in the built page');
  ok(!/ค่ากิน/.test(noScript), 'no "ค่ากิน" in the visible page');
  const kg = html.split('\n').filter(l => /ค่ากิน/.test(l));
  ok(kg.length >= 1 && kg.every(l => /'กินข้าว'/.test(l)), '"ค่ากิน" only in the food keyword list: ' + kg.length + ' line(s)');
  ok(!/food budget|Food budget|Food & living/.test(html), 'no English "food budget" left');
  ok(!/บันเทิงและไลฟ์สไตล์/.test(html.replace(/['"]บันเทิงและไลฟ์สไตล์['"]/g, '')), 'old category name only as a quoted migration/translation key');

  // ---------- 2. Thai screens ----------
  let b = await open(base({}));
  let d = b.d;
  ok(T(d.querySelector('[data-drill="living"] .cf-label')) === '🎨 ไลฟ์สไตล์', 'home tile: ' + T(d.querySelector('[data-drill="living"] .cf-label')));
  ok(T(d.getElementById('budgetCardTitleBadge')) === '🎨 กระเป๋าคุมงบไลฟ์สไตล์ (ไม่รวมบิล)', 'budget card title: ' + T(d.getElementById('budgetCardTitleBadge')));
  const lim = d.getElementById('budgetLimitToggle');
  ok(lim.getAttribute('aria-label') === 'จำกัดงบไลฟ์สไตล์' && /จำกัดงบไลฟ์สไตล์/.test(T(lim.closest('label'))), 'Settings switch label: ' + T(lim.closest('label')));
  ok(/ไลฟ์สไตล์/.test(T(d.querySelector('[data-tag-row="food"]'))) && !/ค่ากิน/.test(T(d.querySelector('[data-tag-row="food"]'))), 'category row switch: ' + T(d.querySelector('[data-tag-row="food"]')));
  ok(/สวิตช์ "ไลฟ์สไตล์" เปิด/.test(T(d.body)) && /นับเป็นไลฟ์สไตล์/.test(T(d.getElementById('newTagLivingGroup'))), 'explanation and add-form switch');
  ok(/ไลฟ์สไตล์/.test(T(d.getElementById('settingsSummary-budget'))), 'settings summary: ' + T(d.getElementById('settingsSummary-budget')));
  ok(b.errors.length === 0, 'no errors (th): ' + JSON.stringify(b.errors));

  // ---------- 3. English screens ----------
  b = await open(base({ lang: 'en' }), true);
  d = b.d;
  ok(T(d.querySelector('[data-drill="living"] .cf-label')) === '🎨 Lifestyle', 'English home tile: ' + T(d.querySelector('[data-drill="living"] .cf-label')));
  ok(/Lifestyle budget/.test(T(d.getElementById('budgetCardTitleBadge'))), 'English budget card title: ' + T(d.getElementById('budgetCardTitleBadge')));
  ok(/Limit lifestyle budget/.test(T(d.getElementById('budgetLimitToggle').closest('label'))), 'English Settings switch: ' + T(d.getElementById('budgetLimitToggle').closest('label')));
  ok(/Lifestyle/.test(T(d.querySelector('[data-tag-row="food"]'))) && /Counts as lifestyle/.test(T(d.getElementById('newTagLivingGroup'))), 'English category row / add form');
  ok(!/food budget|Food budget/i.test(T(d.body)), 'no English "food budget" on screen');
  ok(/Entertainment & hobbies/.test(T(d.querySelector('[data-tag-row="entertainment"]'))), 'English name of the category in Settings: ' + T(d.querySelector('[data-tag-row="entertainment"]')));
  ok(/'บันเทิงและงานอดิเรก': 'Entertainment & hobbies', 'บันเทิงและไลฟ์สไตล์': 'Entertainment & hobbies'/.test(html), 'translation table has the new and the old key');
  ok(b.errors.length === 0, 'no errors (en): ' + JSON.stringify(b.errors));

  // ---------- 4. migration of the category name ----------
  // The page keeps its state private, so a harmless switch tap forces a save and the saved copy is read back.
  const saved = async bb => { bb.d.querySelector('input[data-toggle-living="food"]').click(); await sleep(120); return st(bb.w); };
  const food = tag('food', 'อาหารและเครื่องดื่ม', { color: '#C59B47', keywords: ['ข้าว'] });
  const sal = tag('salary', 'เงินเดือนและรายรับ', { type: 'income' });
  const other = tag('other', 'อื่นๆ');
  b = await open(base({ tags: [food, sal, other, tag('entertainment', OLD, { keywords: ['หนัง'] })],
    transactions: [tx('t1', '2026-12-05', 'หนัง', 250, 'expense', 'entertainment', OLD), tx('t2', '2026-12-06', 'ข้าว', 50, 'expense', 'food', 'อาหารและเครื่องดื่ม'),
      tx('t3', '2026-12-07', 'เกม', 90, 'expense', 'entertainment', 'ดูหนัง')] }));
  ok(/บันเทิงและงานอดิเรก/.test(T(b.d.querySelector('[data-tag-row="entertainment"]'))), 'Settings row shows the new name: ' + T(b.d.querySelector('[data-tag-row="entertainment"]')));
  let s = await saved(b);
  ok(s.tags.find(t => t.id === 'entertainment').name === NEW, 'old category name migrated: ' + s.tags.find(t => t.id === 'entertainment').name);
  ok(s.tags.find(t => t.id === 'entertainment').keywords.join(',') === 'หนัง', 'keywords unchanged');
  ok(s.transactions.find(t => t.id === 't1').tagName === NEW, 'entry tagName migrated: ' + s.transactions.find(t => t.id === 't1').tagName);
  ok(s.transactions.find(t => t.id === 't3').tagName === 'ดูหนัง', 'an entry with another tagName is left alone');
  ok(b.errors.length === 0, 'no errors (migration): ' + JSON.stringify(b.errors));
  // loading the already migrated copy again changes nothing
  b = await open(s);
  s = await saved(b);
  ok(s.tags.find(t => t.id === 'entertainment').name === NEW && s.transactions.find(t => t.id === 't1').tagName === NEW && s.transactions.find(t => t.id === 't3').tagName === 'ดูหนัง', 'idempotent');
  ok(b.errors.length === 0, 'no errors (second load): ' + JSON.stringify(b.errors));

  // a name the user chose stays
  b = await open(base({ tags: [food, sal, other, tag('entertainment', 'ดูหนัง', { keywords: ['หนัง'] })],
    transactions: [tx('t1', '2026-12-05', 'หนัง', 250, 'expense', 'entertainment', 'ดูหนัง')] }));
  s = await saved(b);
  ok(s.tags.find(t => t.id === 'entertainment').name === 'ดูหนัง' && s.transactions[0].tagName === 'ดูหนัง', 'a renamed category is left alone');
  ok(b.errors.length === 0, 'no errors (renamed): ' + JSON.stringify(b.errors));

  // a fresh state with the built-in tags has the new name
  b = await open(base({ tags: undefined }));
  s = await saved(b);
  ok(s.tags.find(t => t.id === 'entertainment').name === NEW, 'default tags: new name');
  ok(b.errors.length === 0, 'no errors (default tags): ' + JSON.stringify(b.errors));

  console.log((failN ? 'FAILED' : 'OK') + ' v161: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
