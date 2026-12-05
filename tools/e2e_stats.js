// Real-browser check: every quick range button on Stats can be tapped and is marked. Usage: node e2e_stats.js webkit|edge
let pw;
try { pw = require('playwright'); } catch (e) { pw = require('playwright-core'); }
const URL_ = 'file:///d:/JamNian/JamNian.html';
const which = process.argv[2] || 'webkit';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { failN++; console.log('FAIL ' + m); } };
const today = new Date(); const ds = n => { const x = new Date(today.getTime() - n * 86400000); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const tx = (id, n, amount) => ({ id, date: ds(n), note: 'coffee', amount, type: 'expense', tagId: 'food', tagName: 'อาหารและเครื่องดื่ม', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
const make = (startDay, lang) => ({ schemaVersion: 9, savedAt: Date.now(), lang, dateEra: 'en', theme: 'dark', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 12000, startDay, mode: 'cycleDay', weekendRollback: true },
  transactions: [tx('a', 0, 65), tx('b', 3, 120), tx('c', 10, 300), tx('d', 40, 500)] });

(async () => {
  const browser = await (which === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'msedge' }));
  for (const [startDay, lang] of [[29, 'en'], [1, 'en'], [today.getDate(), 'th']]) {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: which !== 'webkit' ? true : undefined, locale: 'th-TH' });
    await context.addInitScript(s => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('jamnian_wizard_v5_done', 'true'); localStorage.setItem('jamnian_lang_v1', JSON.parse(s).lang); localStorage.setItem('jamnian_v5_clean', s); } } catch (e) {} }, JSON.stringify(make(startDay, lang)));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL_, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    await page.evaluate(() => { const m = document.getElementById('paycheckPromptModal'); if (m) m.style.display = 'none'; window.switchScreen('screen-reports'); });
    await page.waitForTimeout(600);
    for (const k of ['month', 'year', 'prevcycle', 'cycle', 'month']) {
      const btn = page.locator(`[data-stats-range="${k}"]`);
      await btn.scrollIntoViewIfNeeded();
      const box = await btn.boundingBox();
      const hit = await page.evaluate(([x, y, k]) => { const el = document.elementFromPoint(x, y); const b = el && el.closest('[data-stats-range]'); return b ? b.getAttribute('data-stats-range') : (el ? el.tagName + '#' + el.id + '.' + el.className : 'none'); }, [box.x + box.width / 2, box.y + box.height / 2, k]);
      ok(hit === k, `day ${startDay}/${lang}: nothing covers "${k}" (hit: ${hit})`);
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(400);
      const r = await page.evaluate(k => ({
        on: [...document.querySelectorAll('[data-stats-range].active')].map(b => b.getAttribute('data-stats-range')).join(),
        start: document.getElementById('statsStartDate').value, end: document.getElementById('statsEndDate').value,
        badge: document.getElementById('reportsPeriodBadge').textContent
      }), k);
      const wantStart = k === 'month' ? ds(0).slice(0, 8) + '01' : (k === 'year' ? ds(0).slice(0, 4) + '-01-01' : null);
      ok(r.on === k && (!wantStart || r.start === wantStart) && r.end <= ds(0), `day ${startDay}/${lang}: tap "${k}" -> marked, ${r.start}..${r.end} | ${r.badge}`);
    }
    ok(errors.length === 0, 'no browser errors: ' + JSON.stringify(errors));
    await context.close();
  }
  await browser.close();
  console.log(`${which}: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('FAIL crash ' + e.message.split('\n')[0]); process.exit(1); });
