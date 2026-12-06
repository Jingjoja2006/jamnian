const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');

function boot(file, opts = {}) {
  const html = fs.readFileSync(file, 'utf8');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push('jsdomError: ' + (e.detail && e.detail.message || e.message)));
  vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));
  const dom = new JSDOM(html, {
    url: 'https://example.test/JamNian.html',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      w.tailwind = { config: {} };
      w.HTMLCanvasElement.prototype.getContext = () => ({});
      w.lucide = { createIcons() {} };
      w.Chart = function () { this.destroy = () => {}; this.update = () => {}; };
      w.Chart.defaults = { font: {}, color: '' };
      w.XLSX = { utils: { json_to_sheet: () => ({}), book_new: () => ({}), book_append_sheet() {}, aoa_to_sheet: () => ({}) }, writeFile() {}, write: () => '' };
      w.addEventListener('error', e => errors.push('window error: ' + e.message));
      w.scrollTo = () => {};
      w.Element.prototype.scrollTo = () => {};
      w.HTMLElement.prototype.scrollIntoView = () => {};
      if (opts.storage) for (const [k, v] of Object.entries(opts.storage)) {
        let val = v;
        // older tests were written for dd-MMM-yy dates: seeded data without a date setting uses that style
        if (k === 'jamnian_v5_clean' && !opts.thaiDates) {
          try { const o = JSON.parse(v); if (o && typeof o === 'object' && !o.dateEra) { o.dateEra = 'en'; val = JSON.stringify(o); } } catch (e) {}
        }
        w.localStorage.setItem(k, val);
      }
      // a new install starts in English; older tests were written for Thai, so they pretend the phone chose Thai
      if (!opts.english && !w.localStorage.getItem('jamnian_lang_v1')) w.localStorage.setItem('jamnian_lang_v1', 'th');
      // a new install starts in simple mode; older tests were written for the full screen
      if (!opts.simple && !w.localStorage.getItem('jamnian_simple_v1')) w.localStorage.setItem('jamnian_simple_v1', '0');
      if (opts.beforeParse) opts.beforeParse(w);
    }
  });
  // Speed: every open app keeps its timers running (date labels every 0.7 s, reminders, ...). Tests open the app
  // many times, so the old copies piled up and made each later step slower. Only the last few stay open.
  OPEN.push(dom);
  while (OPEN.length > KEEP_OPEN) { const old = OPEN.shift(); try { old.window.close(); } catch (e) {} }
  return { dom, w: dom.window, d: dom.window.document, errors };
}
const OPEN = [];
const KEEP_OPEN = 3;
const sleep = ms => new Promise(r => setTimeout(r, ms));
module.exports = { boot, sleep };
