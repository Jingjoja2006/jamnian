// Runs every JamNian test (several at a time) and fails if any test fails.
// Used by GitHub Actions (.github/workflows/test-and-publish.yml); also works on the PC: node tools/ci_run.js
// A test that fails is run once more on its own (busy machines can make timing checks flaky); it must pass then.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const TOOLS = __dirname;
const CI = !!process.env.GITHUB_ACTIONS;
const EDGE = CI ? 'edge' : 'edge'; // on GitHub, ci_paths.js turns "edge" into Chromium

// first the build (the PWA check needs its output), then everything else
const BUILD = ['build_pwa.js'];
const UNIT = ['v200.js', 'v200r.js', 'v180.js', 'v174.js', 'v173.js', 'v170.js', 'v168.js', 'v166.js', 'v165.js', 'v164.js', 'v162.js', 'v161.js', 'v160.js', 'v159.js', 'v158.js', 'v157.js', 'v156.js', 'v155.js', 'v154.js', 'v153.js', 'v152.js', 'v151.js', 'v150.js', 'v149.js', 'v148.js', 'v147.js', 'receipt.js', 'v146.js', 'v145.js', 'v144.js', 'v143.js', 'v142.js', 'round42.js', 'round40.js', 'round39.js', 'round36.js', 'round35.js', 'round34.js', 'round33.js', 'round32.js', 'round31.js', 'round29.js', 'round27.js', 'round26.js', 'round25.js', 'round24.js', 'round23.js',
  'pinlearn.js', 'retention.js', 'reveal.js', 'personal.js', 'reorg.js', 'installments.js', 'privacy.js', 'currency.js', 'wizard.js', 'bugfix.js', 'ui.js', 'smoke.js', 'notify.js',
  'goals.js', 'history.js', 'datefmt.js', 'holidays.js', 'holidays_menu.js', 'fuzz.js'];
const BROWSER = ['e2e_pwa.js', 'e2e_dates.js webkit', 'e2e_dates.js ' + EDGE, 'e2e_layout.js webkit', 'e2e_layout.js ' + EDGE, 'e2e.js webkit', 'e2e.js ' + EDGE,
  'e2e_r36.js webkit', 'e2e_r36.js ' + EDGE, 'e2e_stats.js webkit', 'e2e_stats.js ' + EDGE, 'e2e_sticky.js webkit', 'e2e_privacy.js webkit', 'e2e_privacy.js ' + EDGE,
  'e2e_pinpersist.js webkit', 'e2e_retention.js webkit', 'e2e_lang.js webkit', 'e2e_lang.js ' + EDGE, 'e2e_dark.js webkit', 'e2e_dark.js ' + EDGE,
  'e2e_csp.js webkit', 'e2e_csp.js ' + EDGE];

function runOne(t) {
  const [f, arg] = t.split(' ');
  return new Promise(res => {
    const started = Date.now();
    const p = spawn(process.execPath, [path.join(TOOLS, f)].concat(arg ? [arg] : []), { cwd: TOOLS, env: process.env });
    let out = '';
    p.stdout.on('data', d => { out += d; });
    p.stderr.on('data', d => { out += d; });
    const timer = setTimeout(() => { out += '\nFAIL timed out after 15 minutes'; p.kill('SIGKILL'); }, 15 * 60000);
    p.on('close', code => { clearTimeout(timer); res({ t, code, out, secs: Math.round((Date.now() - started) / 1000) }); });
  });
}
async function pool(list, size) {
  const results = [];
  let next = 0;
  const workers = Array.from({ length: Math.min(size, list.length) }, async () => {
    while (next < list.length) { const t = list[next++]; const r = await runOne(t); results.push(r); report(r); }
  });
  await Promise.all(workers);
  return results;
}
const lastLine = out => (out.trim().split('\n').reverse().find(l => /passed|problems|built/.test(l)) || out.trim().split('\n').pop() || '').trim();
function report(r) { console.log(`${r.code === 0 ? 'ok  ' : 'FAIL'} ${r.t}  (${r.secs}s)  ${lastLine(r.out)}`); }

(async () => {
  const t0 = Date.now();
  const all = [];
  for (const t of BUILD) { const r = await runOne(t); report(r); all.push(r); }
  // the app tests and the browser tests at the same time
  const [u, b] = await Promise.all([pool(UNIT, CI ? 3 : 4), pool(BROWSER, 2)]);
  all.push(...u, ...b);
  // second chance, one at a time
  const failed = all.filter(r => r.code !== 0);
  const retried = [];
  for (const r of failed) {
    const again = await runOne(r.t);
    console.log(`retry ${again.code === 0 ? 'ok  ' : 'FAIL'} ${r.t}  ${lastLine(again.out)}`);
    retried.push({ first: r, again });
  }
  const stillBad = retried.filter(x => x.again.code !== 0);
  const flaky = retried.filter(x => x.again.code === 0).map(x => x.first.t);
  const mins = Math.round((Date.now() - t0) / 6000) / 10;
  const summary = `${all.length} tests, ${stillBad.length} failed${flaky.length ? ', passed on 2nd try: ' + flaky.join(', ') : ''} (${mins} min)`;
  console.log('\n' + summary);
  if (CI) {
    for (const x of stillBad) {
      const lines = x.again.out.split('\n').filter(l => /FAIL|Error/.test(l)).slice(0, 8);
      console.log(`::error title=${x.first.t}::${(lines.join(' | ') || lastLine(x.again.out)).replace(/[\r\n]+/g, ' ').slice(0, 900)}`);
    }
    console.log(`::notice title=JamNian tests::${summary}`);
    if (process.env.GITHUB_STEP_SUMMARY) {
      const rows = all.map(r => { const bad = stillBad.some(x => x.first.t === r.t); const fl = flaky.includes(r.t); return `| ${bad ? 'โ' : (fl ? 'โ ๏ธ' : 'โ…')} | ${r.t} | ${lastLine(r.out).replace(/\|/g, '/')} |`; });
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## JamNian tests\n\n${summary}\n\n| | test | result |\n|---|---|---|\n${rows.join('\n')}\n`);
    }
  }
  fs.writeFileSync(path.join(TOOLS, 'ci_results.txt'), all.map(r => `== ${r.t} (exit ${r.code})\n${r.out}`).join('\n') + '\n' + summary + '\n', 'utf8');
  process.exit(stillBad.length ? 1 : 0);
})();
