// Runner for the merged app tests (*.test.js): runSuite(name, parts) runs each part (one old test body) one after another
// in this process. A part ends when its function returns; process.exit() inside a part only records its exit code.
// A part fails when it exits with a code other than 0, throws, leaves an unhandled rejection, or prints no "N passed, M failed" line.
// The other parts still run. The last line is "suite NAME: P parts, N passed, M failed" (quick_check.js and ci_run.js read it).
// Usage of a suite file: node x.test.js              all parts
//                        node x.test.js 2/3          share 2 of 3 (parts are dealt out by weight so the shares take about the same time)
//                        node x.test.js partName     one part only
const util = require('util');
const harness = require('./harness');

function shareOf(parts, k, n) {
  // heaviest first, each to the share with the least weight so far (ties: the lowest share); the original order is kept
  const load = Array.from({ length: n }, () => 0);
  const owner = new Map();
  parts.map((p, i) => ({ p, i })).sort((a, b) => (b.p.weight || 1) - (a.p.weight || 1) || a.i - b.i).forEach(({ p }) => {
    let s = 0;
    for (let j = 1; j < n; j++) if (load[j] < load[s]) s = j;
    load[s] += p.weight || 1;
    owner.set(p, s + 1);
  });
  return parts.filter(p => owner.get(p) === k);
}

async function runPart(part) {
  const real = { exit: process.exit, log: console.log, error: console.error, warn: console.warn };
  let out = '';
  let code = null;
  let crash = null;
  const tee = fn => (...a) => { out += util.format(...a) + '\n'; fn.apply(console, a); };
  console.log = tee(real.log);
  console.error = tee(real.error);
  console.warn = tee(real.warn);
  process.exit = c => { if (code === null) code = c === undefined ? 0 : c; };
  const onRejection = e => { crash = crash || ('unhandled rejection: ' + (e && e.stack || e)); };
  const onException = e => { crash = crash || ('uncaught exception: ' + (e && e.stack || e)); };
  process.on('unhandledRejection', onRejection);
  process.on('uncaughtException', onException);
  const started = Date.now();
  try { await part.run(); } catch (e) { crash = crash || ('threw: ' + (e && e.stack || e)); }
  // an unhandled rejection is reported a moment after the part ends
  await new Promise(r => setTimeout(r, 30));
  process.removeListener('unhandledRejection', onRejection);
  process.removeListener('uncaughtException', onException);
  Object.assign(console, { log: real.log, error: real.error, warn: real.warn });
  process.exit = real.exit;
  harness.closeAll(); // the part's app windows (and their timers) must not pile up
  const m = [...out.matchAll(/(\d+) passed, (\d+) failed/g)].pop();
  const passed = m ? +m[1] : 0;
  const failed = m ? +m[2] : 0;
  let problem = '';
  if (crash) problem = 'CRASH ' + crash;
  else if (code === null) problem = 'the part ended without calling process.exit (no result)';
  else if (code !== 0) problem = 'exit code ' + code;
  else if (!m) problem = 'no "N passed, M failed" line';
  else if (failed) problem = failed + ' failed';
  return { name: part.name, passed, failed, problem, secs: Math.round((Date.now() - started) / 100) / 10 };
}

async function runSuite(name, parts) {
  const arg = process.argv[2];
  let list = parts;
  const sh = /^(\d+)\/(\d+)$/.exec(arg || '');
  if (sh) list = shareOf(parts, +sh[1], +sh[2]);
  else if (arg) { list = parts.filter(p => p.name === arg); if (!list.length) { console.log('FAIL unknown part "' + arg + '" (parts: ' + parts.map(p => p.name).join(', ') + ')'); process.exit(1); } }
  let passed = 0, failed = 0, badParts = 0;
  for (const part of list) {
    console.log('-- part ' + part.name);
    const r = await runPart(part);
    passed += r.passed; failed += r.failed;
    if (r.problem) { badParts++; if (!r.failed) failed++; console.log('FAIL part ' + r.name + ': ' + r.problem.split('\n').slice(0, 6).join(' | ')); }
    console.log('-- part ' + r.name + ': ' + (r.problem ? 'FAILED' : 'ok') + ', ' + r.passed + ' passed, ' + r.failed + ' failed (' + r.secs + ' s)');
  }
  console.log('\nsuite ' + name + (sh ? ' ' + arg : '') + ': ' + list.length + ' parts, ' + passed + ' passed, ' + failed + ' failed' + (badParts ? ' (' + badParts + ' part(s) failed)' : ''));
  process.exit(badParts || failed ? 1 : 0);
}

module.exports = { runSuite };
