// Quick test gate used by pwa_publish.cmd before uploading (a push goes live at once with "Deploy from a branch").
// Runs every app test suite and the key browser checks, several at a time (about 2-4 minutes).
// Exit code 0 = all passed. Full log: tools/tests/quick_results.txt. Usage: node tools/tests/quick_check.js
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const TOOLS = __dirname;
const APP = path.join(TOOLS, '..', '..', 'JamNian.html');
// Test libraries live in d:\JamNian\node_modules. Reinstall ALL of them in one command (npm install --no-save removes any package it is not told about):
//   npm.cmd install --no-save --no-package-lock jsdom@31.0.1 playwright@1.65.1 tailwindcss@3.4.17 postcss@8
const MODULES = [path.join(TOOLS, '..', '..', 'node_modules')].filter(p => fs.existsSync(p));
// 2.0: the app tests are merged into area suites (*.test.js, run by suite.js). "k/n" runs share k of n of a suite's parts
// (dealt out by weight), so a big suite runs as parts side by side. Before the merge quick_check ran only 51 of the 67 app
// test files; now every suite runs in full (the same checks as ci_run.js).
// Longest first (seconds measured on the 16-core PC), so no slow test starts last and runs alone at the end.
// A new test goes into a suite (or a new *.test.js file, listed here and in ci_run.js); put a slow one near the front.
// fuzz.js: its 3 random rounds (seeds 1, 2, 3) run as 3 tests side by side, the same 750 steps as before
const UNIT = ['fuzz.js 1', 'fuzz.js 2', 'fuzz.js 3', 'money.test.js 1/2', 'ui.test.js 1/2', 'notify_holidays.test.js 1/2', 'notify_holidays.test.js 2/2',
  'language.test.js', 'plan.test.js', 'backup.test.js', 'pin_privacy.test.js 1/2', 'pin_privacy.test.js 2/2', 'entries.test.js 1/2', 'entries.test.js 2/2',
  'wallets.test.js', 'ui.test.js 2/2', 'money.test.js 2/2', 'build.test.js'];
// how many tests run at the same time: app tests use one CPU core each; browsers need more
const CORES = Math.max(1, (require('os').cpus() || []).length);
const UNIT_AT_ONCE = CORES >= 12 ? 8 : Math.min(6, Math.max(2, CORES - 2));
const BROWSER_AT_ONCE = CORES >= 12 ? 5 : (CORES >= 8 ? 3 : (CORES >= 4 ? 2 : 1));
// 1.70: the layout check (the slowest, ~2.8 min alone) runs as 5 parts side by side; together they still check every case.
// The CSP check (~50 s, cannot be split) starts first.
const LAYOUT_PARTS = 5;
const BROWSER = ['e2e_csp.js webkit'].concat(Array.from({ length: LAYOUT_PARTS }, (x, i) => `e2e_layout.js webkit ${i + 1}/${LAYOUT_PARTS}`),
  ['e2e.js webkit', 'e2e_dates.js webkit', 'e2e_pwa.js']);
try {
  const html = fs.readFileSync(APP, 'utf8');
  html.replace(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g, (m, code) => { new vm.Script(code); return m; });
} catch (e) { console.log('[X] JamNian.html has a code error: ' + e.message); process.exit(1); }
function runOne(t) {
  const [f, ...args] = t.split(' ');
  return new Promise(res => {
    const started = Date.now();
    const p = spawn(process.execPath, [path.join(TOOLS, f)].concat(args), { cwd: TOOLS, env: Object.assign({}, process.env, { NODE_PATH: MODULES.join(path.delimiter) }) });
    let out = '';
    p.stdout.on('data', d => { out += d; });
    p.stderr.on('data', d => { out += d; });
    const timer = setTimeout(() => { out += '\nFAIL timed out'; p.kill(); }, 10 * 60000);
    p.on('close', code => { clearTimeout(timer); res({ t, code, out, s: Math.round((Date.now() - started) / 1000) }); });
  });
}
async function pool(list, size) {
  const results = []; let next = 0;
  await Promise.all(Array.from({ length: size }, async () => { while (next < list.length) { const r = await runOne(list[next++]); results.push(r); console.log((r.code === 0 ? 'ok   ' : 'FAIL ') + r.t + '  (' + r.s + ' s)'); } }));
  return results;
}
(async () => {
  const t0 = Date.now();
  console.log(`Testing before upload: ${UNIT.length} app tests (${UNIT_AT_ONCE} at a time) + ${BROWSER.length} browser tests (${BROWSER_AT_ONCE} at a time)...`);
  const [u, b] = await Promise.all([pool(UNIT, UNIT_AT_ONCE), pool(BROWSER, BROWSER_AT_ONCE)]);
  let all = u.concat(b);
  // one more try for a failed test (busy computer)
  // 1.70: what failed on the 1st try is kept in the log, so a test that is only slow under load can be fixed later
  const firstTry = [];
  for (const r of all.filter(x => x.code !== 0)) {
    firstTry.push(`== ${r.t} failed on the 1st try (${r.s} s)\n` + r.out.split('\n').filter(l => /FAIL|CRASH|Error/.test(l)).slice(0, 8).join('\n'));
    const again = await runOne(r.t);
    if (again.code === 0) { r.code = 0; r.out = again.out; console.log('ok   ' + r.t + ' (2nd try)'); }
  }
  const bad = all.filter(r => r.code !== 0);
  fs.writeFileSync(path.join(TOOLS, 'quick_results.txt'), all.map(r => `== ${r.t} (exit ${r.code})\n` + r.out.split('\n').filter(l => /FAIL|passed|problems|Error/.test(l)).join('\n')).join('\n') + '\n' + (firstTry.length ? '\n' + firstTry.join('\n') + '\n' : ''), 'utf8');
  console.log(`\n${all.length} tests, ${bad.length} failed (${Math.round((Date.now() - t0) / 1000)} s)`);
  bad.forEach(r => console.log('  ' + r.t + ': ' + r.out.split('\n').filter(l => /FAIL/.test(l)).slice(0, 3).join(' | ')));
  process.exit(bad.length ? 1 : 0);
})();
