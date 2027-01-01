// Real-browser check of the date boxes on phone sizes: one line, inside the box, no phone text showing through.
// Usage: node tools/tests/e2e_dates.js webkit|edge
const fs = require('fs');
const path = require('path');
let pw;
pw = require('./pw_fast'); // playwright + disk cache for the CDN libraries
const FILE = fs.existsSync(path.join(__dirname, '..', '..', 'JamNian.html')) ? path.join(__dirname, '..', '..', 'JamNian.html') : 'd:/JamNian/JamNian.html';
const URL_ = 'file:///' + path.resolve(FILE).replace(/\\/g, '/');
const which = process.argv[2] || 'webkit';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { failN++; console.log('FAIL ' + m); } };
const STATE = (lang, theme, scale) => ({ schemaVersion: 9, savedAt: Date.now(), lang, theme, uiScale: scale, dateEra: lang === 'en' ? 'en' : 'be', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
  lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false }, budget: { amount: 9000, startDay: 27, mode: 'cycleDay', weekendRollback: false }, transactions: [] });

(async () => {
  const browser = await (which === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'msedge' }));
  for (const [w, lang, theme, scale] of [[375, 'th', 'light', 'normal'], [320, 'th', 'dark', 'xlarge'], [375, 'en', 'dark', 'normal'], [320, 'en', 'light', 'xlarge']]) {
    const tag = `${w} ${lang} ${theme} ${scale}`;
    const context = await browser.newContext({ viewport: { width: w, height: 760 } });
    await context.addInitScript(([s, l]) => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('jamnian_wizard_v5_done', 'true'); localStorage.setItem('jamnian_lang_v1', l); localStorage.setItem('jamnian_simple_v1', '0'); localStorage.setItem('jamnian_v5_clean', s); } } catch (e) {} }, [JSON.stringify(STATE(lang, theme, scale)), lang]);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL_, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    await page.evaluate(() => { window.switchScreen('screen-reports'); });
    await page.waitForTimeout(600);
    // pick a two-digit day on both boxes (the case that used to wrap)
    await page.evaluate(() => { const a = document.getElementById('statsStartDate'), b = document.getElementById('statsEndDate'); a.value = '2026-11-27'; b.value = '2026-12-28'; a.dispatchEvent(new Event('change', { bubbles: true })); b.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => ['statsStartDate', 'statsEndDate'].map(id => {
      const i = document.getElementById(id), lab = i.parentElement.querySelector('.date-label'), t = lab.querySelector('.dl-text');
      const ib = i.getBoundingClientRect(), lb = t.getBoundingClientRect(), wb = i.parentElement.getBoundingClientRect();
      const lh = parseFloat(getComputedStyle(t).lineHeight) || parseFloat(getComputedStyle(t).fontSize) * 1.4;
      return { id, text: t.textContent, why: `lh ${Math.round(lh)} h ${Math.round(lb.height)} sw ${t.scrollWidth} cw ${t.clientWidth} fs ${getComputedStyle(t).fontSize} box ${Math.round(ib.width)}`,
        oneLine: lb.height <= lh * 1.3, inside: lb.left >= ib.left - 1 && lb.right <= ib.right + 1, notCut: t.scrollWidth <= t.clientWidth + 1,
        boxInCard: wb.right <= document.documentElement.clientWidth, hidden: getComputedStyle(i).webkitTextFillColor || getComputedStyle(i).color, fs: parseFloat(getComputedStyle(i).fontSize), h: Math.round(ib.height) };
    }));
    for (const x of r) {
      ok(x.oneLine && x.inside && x.notCut && x.boxInCard, `${tag}: ${x.id} "${x.text}" on one line, inside, not cut (box ${x.h}px) [${x.oneLine ? '' : 'two lines '}${x.inside ? '' : 'outside '}${x.notCut ? '' : 'cut '}${x.boxInCard ? '' : 'off-screen '}${x.why}]`);
      ok(/rgba\(0, 0, 0, 0\)|transparent/.test(x.hidden), `${tag}: ${x.id} phone's own text hidden (${x.hidden})`);
      ok(x.fs >= 16, `${tag}: ${x.id} box text ${x.fs}px (no iPhone zoom)`);
    }
    ok(r[0].text === (lang === 'en' ? '27-Nov-26' : '27 พ.ย. 69'), `${tag}: shows ${r[0].text}`);
    await page.screenshot({ path: path.join(__dirname, `e2e_${which}_dates_${w}_${lang}_${theme}.png`) });
    ok(errors.length === 0, `${tag}: no browser errors ` + JSON.stringify(errors));
    await context.close();
  }
  await browser.close();
  console.log(`${which}: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('FAIL crash ' + e.message.split('\n')[0]); process.exit(1); });
