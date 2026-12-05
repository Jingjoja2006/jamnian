const { boot, sleep } = require('./harness');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
function freezeTime(iso) {
  return w => {
    const Real = w.Date; const FIXED = new Real(iso + 'T10:00:00').getTime();
    w.Date = class extends Real { constructor(...a) { if (a.length === 0) super(FIXED); else super(...a); } static now() { return FIXED; } };
  };
}
function seed(extra) {
  return { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(Object.assign({ schemaVersion: 6, savedAt: 1, budget: { startDay: 11, mode: 'cycleDay', weekendRollback: true }, botHolidaysLastAttempt: Date.now() + 1e12 }, extra || {})) };
}
(async () => {
  const b = boot('d:/JamNian/JamNian.html', { beforeParse: freezeTime('2026-12-15'), storage: seed() });
  await sleep(400);
  const d = b.d;
  const det = d.querySelector('details[data-section="holidays"]');
  ok(!!det, 'holidays section exists');
  ok(det && !det.querySelector('#addCustomHolidayForm').closest('.adv-only'), 'custom holiday form is shown in simple mode too');
  ok(det && !det.querySelector('#holidaySyncBtn').closest('.adv-only') && !det.classList.contains('adv-only'), 'holidays section and sync button shown in every mode');
  ok(!d.querySelector('details[data-section="budget"] #addCustomHolidayForm'), 'cards no longer inside budget section');
  ok(/ธปท\./.test(d.getElementById('settingsSummary-holidays').textContent), 'summary: ' + d.getElementById('settingsSummary-holidays').textContent);
  ok(/ตรงวันทำการ/.test(d.getElementById('holidayPayPreview').textContent), 'preview before custom: ' + d.getElementById('holidayPayPreview').textContent);
  ok(d.querySelectorAll('#holidayUpcomingList li').length > 0, 'upcoming list filled');

  // add a custom holiday on the day after-next paydays: 2027-01-11 is Monday
  d.getElementById('newHolidayDate').value = '2027-01-11';
  d.getElementById('newHolidayName').value = 'หยุดบริษัท';
  d.getElementById('addCustomHolidayForm').dispatchEvent(new b.w.Event('submit', { cancelable: true, bubbles: true }));
  await sleep(100);
  const pv = d.getElementById('holidayPayPreview').textContent;
  ok(/หยุดบริษัท/.test(pv) && /เลื่อน/.test(pv), 'custom holiday shifts the next cycle: ' + pv);
  ok(/หยุดบริษัท/.test(d.getElementById('holidayUpcomingList').textContent), 'custom holiday listed in upcoming');
  ok(/เพิ่มเอง 1 วัน/.test(d.getElementById('settingsSummary-holidays').textContent), 'summary counts custom: ' + d.getElementById('settingsSummary-holidays').textContent);

  // rollback off -> no shift
  const rb = d.getElementById('budgetWeekendRollbackInput');
  rb.checked = false; rb.dispatchEvent(new b.w.Event('change', { bubbles: true }));
  await sleep(100);
  ok(/ไม่เลื่อน/.test(d.getElementById('holidayPayPreview').textContent), 'rollback off: ' + d.getElementById('holidayPayPreview').textContent);
  rb.checked = true; rb.dispatchEvent(new b.w.Event('change', { bubbles: true }));
  await sleep(100);

  // delete custom holiday
  d.querySelector('[data-remove-holiday]').click();
  await sleep(100);
  ok(/ตรงวันทำการ/.test(d.getElementById('holidayPayPreview').textContent), 'after delete: ' + d.getElementById('holidayPayPreview').textContent);
  ok(b.errors.length === 0, 'no errors ' + JSON.stringify(b.errors));
  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
