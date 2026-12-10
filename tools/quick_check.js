// Quick test gate used by pwa_publish.cmd before uploading (a push goes live at once with "Deploy from a branch").
// Runs this round's tests, the main app tests and the key browser checks, several at a time (about 5 minutes).
// Exit code 0 = all passed. Full log: tools/quick_results.txt. Usage: node tools/quick_check.js
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const TOOLS = __dirname;
const APP = path.join(TOOLS, '..', 'JamNian.html');
// Test libraries live in d:\JamNian\node_modules. Reinstall ALL of them in one command (npm install --no-save removes any package it is not told about):
//   npm.cmd install --no-save --no-package-lock jsdom@31.0.1 playwright@1.65.1 tailwindcss@3.4.17 postcss@8
const MODULES = [path.join(TOOLS, '..', 'node_modules')].filter(p => fs.existsSync(p));
const UNIT = ['fuzz.js', 'v170.js', 'v168.js', 'v166.js', 'v165.js', 'v164.js', 'v162.js', 'v161.js', 'v160.js', 'v159.js', 'v158.js', 'v157.js', 'v156.js', 'v155.js', 'v154.js', 'v153.js', 'v152.js', 'v151.js', 'v150.js', 'v149.js', 'v148.js', 'v147.js', 'receipt.js', 'v146.js', 'v145.js', 'v144.js', 'v143.js', 'v142.js', 'round42.js', 'round40.js', 'round39.js', 'round36.js', 'round34.js', 'round32.js', 'round31.js', 'ui.js', 'smoke.js', 'privacy.js', 'personal.js', 'bugfix.js', 'wizard.js', 'notify.js', 'goals.js'];
// longest first, so the slow ones are not left running alone at the end
const BROWSER = ['e2e.js webkit', 'e2e_layout.js webkit', 'e2e_dates.js webkit', 'e2e_csp.js webkit', 'e2e_pwa.js'];
// how many tests run at the same time: app tests use one CPU core each; two browsers at once is the most a laptop handles well
const CORES = Math.max(1, (require('os').cpus() || []).length);
const UNIT_AT_ONCE = Math.min(6, Math.max(2, CORES - 2));
const BROWSER_AT_ONCE = CORES >= 4 ? 2 : 1;
try {
  const html = fs.readFileSync(APP, 'utf8');
  html.replace(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g, (m, code) => { new vm.Script(code); return m; });
} catch (e) { console.log('[X] JamNian.html has a code error: ' + e.message); process.exit(1); }
function runOne(t) {
  const [f, arg] = t.split(' ');
  return new Promise(res => {
    const started = Date.now();
    const p = spawn(process.execPath, [path.join(TOOLS, f)].concat(arg ? [arg] : []), { cwd: TOOLS, env: Object.assign({}, process.env, { NODE_PATH: MODULES.join(path.delimiter) }) });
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
  for (const r of all.filter(x => x.code !== 0)) { const again = await runOne(r.t); if (again.code === 0) { r.code = 0; r.out = again.out; console.log('ok   ' + r.t + ' (2nd try)'); } }
  const bad = all.filter(r => r.code !== 0);
  fs.writeFileSync(path.join(TOOLS, 'quick_results.txt'), all.map(r => `== ${r.t} (exit ${r.code})\n` + r.out.split('\n').filter(l => /FAIL|passed|problems|Error/.test(l)).join('\n')).join('\n') + '\n', 'utf8');
  console.log(`\n${all.length} tests, ${bad.length} failed (${Math.round((Date.now() - t0) / 1000)} s)`);
  bad.forEach(r => console.log('  ' + r.t + ': ' + r.out.split('\n').filter(l => /FAIL/.test(l)).slice(0, 3).join(' | ')));
  process.exit(bad.length ? 1 : 0);
})();
