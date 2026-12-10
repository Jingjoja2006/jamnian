// JamNian dev tool (not needed on the phone). Version 1.62: the home budget bar fill was empty on an iPhone (1.59-1.61).
// 1. Every class used in src\ (HTML and JS strings) has a CSS rule in vendor\tailwind.css or src\css\app.css
//    (a class with no rule draws nothing; since 1.59 Tailwind is compiled, so a name Tailwind does not know is silently dropped).
// 2. The compiled CSS keeps the empty gradient variables ("--x: ;") and the -webkit- names Safari needs.
// 3. The budget bar uses plain colours from app.css (gauge-g1 ... gauge-g5, green to red since 1.65), width = share of the budget.
// Usage: node v162.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const ROOT = fs.existsSync(path.join(__dirname, '..', 'JamNian.html')) ? path.join(__dirname, '..') : 'd:/JamNian';
const FILE = path.join(ROOT, 'JamNian.html');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };

// classes that are only hooks for JS / CSS selectors elsewhere, or Tailwind markers without their own rule
const HOOKS = new Set(['peer', 'group', 'chat-hints', 'chat-preview', 'favorite-action-btn', 'hint-chip', 'indicator-dot', 'jn-eye', 'plan-item',
  'report-tab', 'report-tabs', 'settings-group-title', 'settings-summary', 'tag-kw', 'wizard-overlay', 'wizard-step', 'xp-mode']);

// CSS identifier unescape: "\:" -> ":", "\2c " -> ","
const unesc = s => s.replace(/\\([0-9a-fA-F]{1,6})\s?|\\(.)/g, (m, hex, ch) => hex ? String.fromCodePoint(parseInt(hex, 16)) : ch);
function definedClasses(css) {
  const set = new Set();
  const noStrings = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, '');
  for (const m of noStrings.matchAll(/\.((?:\\[0-9a-fA-F]{1,6}\s?|\\.|[\w-])+)/g)) set.add(unesc(m[1]));
  return set;
}
function srcFiles(dir) {
  const out = [];
  (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(html|js)$/.test(f)) out.push(p); } })(dir);
  return out;
}
// Tailwind-looking words inside any quoted string or class attribute
const TW = /^(?:[\w-]+:)*!?-?(?:bg|text|from|via|to|border|ring|shadow|fill|stroke|outline|divide|accent|decoration|h|w|size|min-w|min-h|max-w|max-h|p[xytrbl]?|m[xytrbl]?|gap(?:-[xy])?|space-[xy]|rounded(?:-[tlbrse]{1,2})?|top|left|right|bottom|inset(?:-[xy])?|z|opacity|font|leading|tracking|grid-cols|grid-rows|col-span|row-span|translate-[xy]|scale|rotate|duration|ease|delay|blur|backdrop-blur|line-clamp|order|basis|grow|shrink|items|justify|self|content|place|overflow|whitespace|break|object|cursor|select|pointer-events|transition|animate|aspect|columns|list|underline-offset|indent|align)-[\w./\[\]#%(),:-]+$|^(?:[\w-]+:)*(?:flex|grid|block|inline|inline-block|inline-flex|hidden|contents|table|truncate|uppercase|lowercase|capitalize|italic|underline|line-through|relative|absolute|fixed|sticky|static|grow|border|rounded|shadow|transition|transform|sr-only|tabular-nums|antialiased|visible|invisible|isolate|container|ring|outline-none|resize-none|appearance-none)$/;
function usedClasses(files) {
  const used = new Map();
  const add = (c, f) => { if (!used.has(c)) used.set(c, new Set()); used.get(c).add(path.basename(f)); };
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    // a) class="..." / className = '...' / classList.add('a', 'b'): every word is a class
    for (const m of src.matchAll(/class(?:Name)?\s*[=:]\s*(["'`])((?:(?!\1)[\s\S])*?)\1|classList\.(?:add|remove|toggle|contains)\(([^)]*)\)/g)) {
      const words = m[2] != null ? m[2].replace(/\$\{[^}]*\}/g, ' ').split(/\s+/) : [...m[3].matchAll(/["'`]([^"'`]+)["'`]/g)].flatMap(x => x[1].split(/\s+/));
      for (const c of words) if (c && !/[${}<>()'"=;,+]/.test(c) && !/^data-/.test(c)) add(c, f);
    }
    // b) any other string: only the words that look like Tailwind utilities (catches 'bg-x ' + (a ? 'y' : 'z') pieces)
    for (const m of src.matchAll(/(["'`])((?:(?!\1)[^\\\n]|\\.)*?)\1/g)) {
      for (const c of m[2].replace(/\$\{[^}]*\}/g, ' ').split(/\s+/)) if (c && c.length <= 60 && TW.test(c) && !/[<>{}=;"']|:$/.test(c)) add(c, f);
    }
  }
  return used;
}

(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  ok(/var APP_VERSION = '1\.(\d+)'/.test(html) && Number(html.match(/var APP_VERSION = '1\.(\d+)'/)[1]) >= 62, 'APP_VERSION >= 1.62');
  ok(Number((html.match(/var SECURITY_MIN_VERSION = '1\.(\d+)'/) || [])[1]) >= 62, 'SECURITY_MIN_VERSION >= 1.62 (phones on 1.61 update by themselves; compared as a number, so 1.100+ passes)');

  // ---------- 1. every class used in src has a rule ----------
  const tw = fs.readFileSync(path.join(ROOT, 'vendor', 'tailwind.css'), 'utf8');
  const appCss = fs.readFileSync(path.join(ROOT, 'src', 'css', 'app.css'), 'utf8');
  const defined = definedClasses(tw + '\n' + appCss);
  const used = usedClasses(srcFiles(path.join(ROOT, 'src')));
  const missing = [...used.keys()].filter(c => !defined.has(c) && !HOOKS.has(c)).sort();
  ok(used.size > 300, 'classes found in src: ' + used.size);
  ok(missing.length === 0, 'every class used in src has a CSS rule; missing: ' + missing.map(c => c + ' (' + [...used.get(c)].join(', ') + ')').join('; '));
  // the checker itself: a made-up class is reported, an escaped arbitrary value is understood
  ok(!definedClasses('.a{}').has('shadow-xs') && definedClasses('.pb-\\[max\\(1rem\\2c 2px\\)\\]{}').has('pb-[max(1rem,2px)]'), 'checker reads escaped class names');
  ok(defined.has('shadow-xs'), 'shadow-xs (used on buttons) now has a rule');

  // ---------- 2. compiled CSS ----------
  ok(/--tw-gradient-from-position: ;/.test(tw) && !/[{;]--tw-[\w-]+:[;}]/.test(tw), 'empty Tailwind variables kept as "--x: ;" (not "--x:;")');
  ok(/-webkit-user-select:none;user-select:none/.test(tw), '-webkit-user-select for Safari (select-none)');
  ok(!/-webkit-webkit/.test(tw), 'no doubled prefix');

  // ---------- 3. budget bar ----------
  const gaugeCols = ['#22C55E', '#84CC16', '#F59E0B', '#F97316', '#EF4444'];
  gaugeCols.forEach((c, i) => { const rule = (appCss.match(new RegExp('\\.gauge-g' + (i + 1) + ' \\{([^}]*)\\}')) || [])[1] || ''; ok(new RegExp('background-color:\\s*' + c, 'i').test(rule) && !/var\(|gradient/.test(rule), 'gauge-g' + (i + 1) + ' is plain ' + c + ': ' + rule.trim()); });
  ok(/#budgetBarFill, #budgetBarFill\.bar-anim, #todayBarFill \{ transition: none; \}/.test(appCss), 'both bars: transition none');
  ok(!/id="budgetBarFill"[^>]*transition-all|transition-all[^>]*id="budgetBarFill"/.test(html), 'no transition-all on the bar at start');

  const today = new Date(); const ds = n => new Date(today.getTime() - n * 86400000).toISOString().slice(0, 10);
  const tx = (id, amount) => ({ id, date: ds(0), note: 'x', amount, type: 'expense', tagId: 'food', tagName: 'food', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });
  const state = amount => ({ schemaVersion: 9, savedAt: 1, lang: 'th', accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], botHolidaysLastAttempt: 9e15, planTabHintShown: true,
    firstBackupTipShown: true, lastSalaryProcessedCycle: '2099-01-01', notifyPrefs: { paycheck: false, backup: false },
    budget: { amount: 14000, limitOn: true, startDay: 1, mode: 'cycleDay', weekendRollback: false }, transactions: [tx('a', amount)] });
  for (const [amount, tone, pct] of [[6786.59, 'gauge-g1', 48], [12000, 'gauge-g4', 86], [15000, 'gauge-g5', 100]]) {
    const b = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify(state(amount)) } });
    await sleep(300);
    const f = b.d.getElementById('budgetBarFill');
    const w = parseFloat(f.style.width);
    ok(Math.round(w) === pct && f.classList.contains(tone) && f.classList.contains('h-full') && f.classList.contains('rounded-full'), `spent ${amount} of 14000: width ${f.style.width}, class "${f.className}"`);
    ok(!f.classList.contains('bar-anim'), 'no slide on the first render');
    await sleep(1200);
    ok(!f.classList.contains('bar-anim'), 'the bar never slides (1.63: transition none)');
    ok(b.d.getElementById('budgetPercentText').textContent === Math.round(amount / 14000 * 100) + '%', 'percent text ' + b.d.getElementById('budgetPercentText').textContent);
    ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));
  }

  console.log((failN ? 'FAILED' : 'OK') + ' v162: ' + pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
