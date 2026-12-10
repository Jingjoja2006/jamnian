const fs = require('fs');
const { boot, sleep } = require('./harness');
const feed = JSON.parse(fs.readFileSync(require('path').join(__dirname, 'kawin.json'), 'utf8')); // saved copy of the holiday feed
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const pad = n => String(n).padStart(2, '0');
const ds = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hol = new Set(feed.holidays.map(h => h.date));
// on-screen date format dd-MMM-yy
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = iso => iso.slice(8, 10) + '-' + MON[+iso.slice(5, 7) - 1] + '-' + iso.slice(2, 4);

function freezeTime(iso) {
  return w => {
    const Real = w.Date; const FIXED = new Real(iso + 'T10:00:00').getTime();
    w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(FIXED); else super(...a); } static now() { return FIXED; } };
  };
}
// independent reference implementation of the cycle start
function refStart(y, m0, day, today) {
  const last = new Date(y, m0 + 1, 0).getDate();
  const d = new Date(y, m0, Math.min(day, last));
  while (d.getDay() === 0 || d.getDay() === 6 || hol.has(ds(d))) d.setDate(d.getDate() - 1);
  return d;
}
// the cycle containing today: latest rolled-back start that is <= today (starts may roll into the previous month)
function refWindow(todayStr, day) {
  const [y, m] = todayStr.split('-').map(Number);
  const t = new Date(y, m - 1, +todayStr.slice(8));
  let best = null;
  for (let k = -2; k <= 1; k++) {
    const mm = new Date(y, m - 1 + k, 1);
    const st = refStart(mm.getFullYear(), mm.getMonth(), day);
    if (st <= t && (!best || st > best)) best = st;
  }
  return ds(best);
}
const okFetch = (log) => async (url) => { log.push(url); return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(feed)) }; };

(async () => {
  // 1. offline-safe: works with embedded data, no fetch available
  let b = boot('d:/JamNian/JamNian.html', { storage: { jamnian_wizard_v5_done: 'true' } });
  await sleep(500);
  ok(b.errors.length === 0, 'boot without fetch: ' + JSON.stringify(b.errors));
  ok(/ยังไม่เคยซิงก์/.test(b.d.getElementById('holidaySyncStatus').textContent), 'never synced shown: ' + b.d.getElementById('holidaySyncStatus').textContent);

  // 2. cycle window uses BOT data across 2026-2027 (compare to independent reference)
  const checks = [['2026-12-15', 31], ['2026-12-15', 1], ['2027-01-10', 1], ['2027-01-02', 1], ['2027-04-20', 13], ['2027-04-20', 6], ['2026-05-05', 4], ['2027-12-30', 31], ['2026-06-15', 3], ['2027-02-25', 21]];
  for (const [today, day] of checks) {
    const bb = boot('d:/JamNian/JamNian.html', {
      beforeParse: freezeTime(today),
      storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify({ schemaVersion: 6, savedAt: 1, budget: { startDay: day, mode: 'cycleDay', weekendRollback: true }, botHolidaysLastAttempt: Date.now() + 1e12 }) }
    });
    await sleep(350);
    const label = bb.d.getElementById('budgetPeriodLabel').textContent;
    const expected = fmt(refWindow(today, day));
    // 1.73: the card shows "📅 start – end"
    ok(label.includes('📅 ' + expected + ' – '), `today ${today} startDay ${day}: expected start ${expected}, label "${label}"`);
    ok(bb.errors.length === 0, 'no errors for ' + today);
  }

  // 3. sync: success path
  const calls = [];
  b = boot('d:/JamNian/JamNian.html', { storage: { jamnian_wizard_v5_done: 'true' }, beforeParse: w => { w.fetch = okFetch(calls); } });
  await sleep(2600);   // auto sync fires 1.5s after boot
  ok(calls.length === 1 && calls[0].startsWith('https://bot-holidays.kawin.dev/api/holidays'), 'auto-sync called once on boot: ' + calls.join(','));
  let s = st(b.w);
  ok(Object.keys(s.botHolidays).length === 58, 'synced holidays stored: ' + Object.keys(s.botHolidays).length);
  ok(s.botHolidaysSyncedAt > 0 && /ซิงก์สำเร็จ 58 วัน/.test(s.botHolidaysStatus), 'status: ' + s.botHolidaysStatus);
  ok(/ซิงก์ล่าสุด: /.test(b.d.getElementById('holidaySyncStatus').textContent), 'UI shows last sync');
  // throttled: no second call right away
  b.w.document.dispatchEvent(new b.w.Event('visibilitychange'));
  await sleep(300);
  ok(calls.length === 1, 'no second sync on the same day');
  // survives reload
  const saved = b.w.localStorage.getItem('jamnian_v5_clean');
  const calls2 = [];
  const b2 = boot('d:/JamNian/JamNian.html', { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: saved }, beforeParse: w => { w.fetch = okFetch(calls2); } });
  await sleep(2600);
  ok(b2.errors.length === 0, 'reload with synced data clean: ' + JSON.stringify(b2.errors));
  ok(Object.keys(st(b2.w).botHolidays).length === 58, 'synced data persisted');
  ok(calls2.length === 0, 'no re-sync when data is fresh');

  // 4. failure path keeps working
  const b3 = boot('d:/JamNian/JamNian.html', { storage: { jamnian_wizard_v5_done: 'true' }, beforeParse: w => { w.fetch = async () => { throw new Error('offline'); }; } });
  await sleep(2600);
  const s3 = st(b3.w);
  ok(/ซิงก์ไม่สำเร็จ/.test(s3.botHolidaysStatus), 'failure status: ' + s3.botHolidaysStatus);
  ok(b3.errors.length === 0, 'failure is silent/safe');
  ok(s3.botHolidaysSyncedAt === 0, 'no false success timestamp');

  // 5. bad payload is rejected (does not wipe good data)
  const b4 = boot('d:/JamNian/JamNian.html', { storage: { jamnian_wizard_v5_done: 'true' }, beforeParse: w => { w.fetch = async () => ({ ok: true, status: 200, json: async () => ({ holidays: [{ date: '2030-01-01', nameTh: 'x' }] }) }); } });
  await sleep(2600);
  ok(Object.keys(st(b4.w).botHolidays).length === 0, 'tiny/invalid payload rejected');

  // 6. manual button; old botHolidaysAuto=false is ignored since 1.65 (always automatic, once a day); an old custom url is ignored since 1.59
  const calls5 = [];
  const b5 = boot('d:/JamNian/JamNian.html', { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify({ schemaVersion: 6, savedAt: 1, botHolidaysAuto: false, botHolidaysUrl: 'https://example.test/h.json' }) }, beforeParse: w => { w.fetch = async (u) => { calls5.push(u); if (u.includes('example.test')) throw new Error('down'); return { ok: true, status: 200, json: async () => feed }; }; } });
  await sleep(2600);
  ok(calls5.length === 1 && calls5[0].includes('bot-holidays.kawin.dev'), 'old auto=false is ignored: first open of the day syncs: ' + calls5.join(' , '));
  calls5.length = 0;
  b5.d.getElementById('holidaySyncBtn').click();
  await sleep(500);
  // 1.59: an old saved custom address is ignored (the page's security policy only allows the default feed)
  ok(calls5.length === 1 && calls5[0].includes('bot-holidays.kawin.dev'), 'only the default feed is used, old custom url ignored: ' + calls5.join(' , '));
  ok(Object.keys(st(b5.w).botHolidays).length === 58, 'default source worked');

  // 7. the custom address input is gone
  ok(!b5.d.getElementById('holidayUrlInput'), 'no custom feed address input in Settings');

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
