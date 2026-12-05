// Real-browser check: the open settings section keeps its header pinned while scrolling. Usage: node e2e_sticky.js edge|webkit
const path = require('path');
let pw;
try { pw = require('playwright'); } catch (e) { pw = require('playwright-core'); }
const URL_ = 'file:///d:/JamNian/JamNian.html';
const which = process.argv[2] || 'edge';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { failN++; console.log('FAIL ' + m); } };

(async () => {
  const browser = await (which === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'msedge' }));
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'th-TH' });
  await context.addInitScript(() => { try { localStorage.setItem('jamnian_wizard_v5_done', 'true'); if (!localStorage.getItem('jamnian_lang_v1')) localStorage.setItem('jamnian_lang_v1', 'th'); if (!localStorage.getItem('jamnian_simple_v1')) localStorage.setItem('jamnian_simple_v1', '0'); } catch (e) {} });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL_, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  const prompt = page.locator('#paycheckPromptModal');
  if (await prompt.isVisible().catch(() => false)) { await prompt.getByText('ไว้กรอกทีหลัง').click(); await page.waitForTimeout(300); }
  await page.click('[data-screen="screen-settings"]');
  await page.waitForTimeout(300);

  const geo = key => page.evaluate(k => {
    const sc = document.getElementById('main-scroll').getBoundingClientRect();
    const det = document.querySelector(`details[data-section="${k}"]`);
    const sum = det.querySelector('summary').getBoundingClientRect();
    const d = det.getBoundingClientRect();
    // what is drawn at the pinned spot (is the header really on top of the content?)
    const hit = document.elementFromPoint(sc.left + 60, sc.top + 20);
    return { scTop: Math.round(sc.top), scBottom: Math.round(sc.bottom), scH: document.getElementById('main-scroll').clientHeight, sumTop: Math.round(sum.top), sumBottom: Math.round(sum.bottom), detTop: Math.round(d.top), detBottom: Math.round(d.bottom), open: det.open,
      onTop: !!(hit && det.querySelector('summary').contains(hit)), scrollTop: document.getElementById('main-scroll').scrollTop };
  }, key);

  const goTo = async k => { const scr = await page.evaluate(x => document.querySelector(`details[data-section="${x}"]`).closest('.screen').id, k); await page.click(`nav [data-screen="${scr}"]`); await page.waitForTimeout(300); };
  for (const key of ['display', 'profile', 'budget', 'holidays', 'accounts', 'tags', 'favorites', 'goal', 'installments', 'recurring']) {
    await goTo(key);
    await page.click(`details[data-section="${key}"] > summary`);
    await page.waitForTimeout(700);
    let g = await geo(key);
    const atEnd = await page.evaluate(() => { const m = document.getElementById('main-scroll'); return m.scrollTop + m.clientHeight >= m.scrollHeight - 2; });
    ok(g.open && (Math.abs(g.sumTop - g.scTop) <= 2 || (atEnd && g.sumTop >= g.scTop - 2 && g.sumBottom <= g.scBottom)), `${key}: opening brings its header to the top (or into view at the end of the page) (sum ${g.sumTop} vs top ${g.scTop}, end ${atEnd})`);
    const sectionH = g.detBottom - g.detTop;
    await page.evaluate(() => document.getElementById('main-scroll').scrollBy(0, 300));
    await page.waitForTimeout(400);
    g = await geo(key);
    if (sectionH > g.scH) {
      ok(Math.abs(g.sumTop - g.scTop) <= 2 && g.onTop, `${key}: header stays pinned and drawn over the content after scrolling 300px (sum ${g.sumTop}, onTop ${g.onTop})`);
      if (key === 'budget') await page.screenshot({ path: path.join(__dirname, `e2e_${which}_sticky_${key}.png`) });
      // tapping the pinned header closes the section and brings that header back into view
      await page.click(`details[data-section="${key}"] > summary`);
      await page.waitForTimeout(800);
      g = await geo(key);
      ok(!g.open && g.detTop >= g.scTop - 2 && g.detTop < 844, `${key}: tapping the pinned header closes it and shows it again (top ${g.detTop})`);
    } else {
      console.log(`info ${key}: section is short (${sectionH}px), pinning not needed`);
      await page.click(`details[data-section="${key}"] > summary`);
      await page.waitForTimeout(500);
    }
  }

  // header leaves together with its section when scrolling past the section
  await goTo('holidays');
  await page.click('details[data-section="holidays"] > summary');
  await page.waitForTimeout(700);
  await page.evaluate(() => document.getElementById('main-scroll').scrollBy(0, 5000));
  await page.waitForTimeout(400);
  let g = await geo('holidays');
  ok(g.sumBottom <= g.detBottom + 1, 'pinned header never goes outside its own section (bottom ' + g.sumBottom + ' <= ' + g.detBottom + ')');
  // opening another section closes the first one and does not jump back to it
  await page.evaluate(() => document.getElementById('main-scroll').scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click('details[data-section="backup"] > summary');
  await page.waitForTimeout(800);
  g = await geo('backup');
  const holidaysOpen = await page.evaluate(() => document.querySelector('details[data-section="holidays"]').open);
  ok(g.open && !holidaysOpen && g.sumTop >= g.scTop - 2 && g.sumBottom <= g.scBottom, 'opening another section closes the previous one and its header is in view (' + JSON.stringify([g.sumTop, g.sumBottom, g.scTop, g.scBottom]) + ')');
  ok(errors.length === 0, 'no browser errors: ' + JSON.stringify(errors));
  await browser.close();
  console.log(`\n${which}: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH ' + (e && e.stack || e)); process.exit(2); });
