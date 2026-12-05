// Copies the app and its tests into the GitHub folder (d:\JamNian\pwa), ready to push. Usage: node tools/sync_repo.js
// GitHub then runs every test and publishes only if all pass (see .github/workflows/test-and-publish.yml).
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const REPO = path.join(ROOT, 'pwa');
const JT = 'C:/Users/Natt/AppData/Local/Temp/jt';
if (!fs.existsSync(path.join(REPO, '.git'))) { console.log('[X] ' + REPO + ' is not the GitHub folder (run pwa_setup.cmd)'); process.exit(1); }
const runList = fs.readFileSync(path.join(__dirname, 'ci_run.js'), 'utf8');
const tests = [...new Set([...runList.matchAll(/'([a-z0-9_]+\.js)/g)].map(m => m[1]))];
const helpers = ['harness.js', 'ci_run.js', 'ci_paths.js', 'build_pwa.js', 'sync_repo.js', 'quick_check.js'];
const extras = ['kawin.json', 'GOOGLE_DRIVE_SETUP.md'];
// newer copies of tests that were made in the scratch folder go to tools first
for (const f of tests.concat(['harness.js', 'kawin.json'])) {
  const a = path.join(JT, f), b = path.join(__dirname, f);
  if (fs.existsSync(a) && (!fs.existsSync(b) || fs.statSync(a).mtimeMs > fs.statSync(b).mtimeMs)) fs.copyFileSync(a, b);
}
fs.mkdirSync(path.join(REPO, 'tools'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'JamNian.html'), path.join(REPO, 'JamNian.html'));
let n = 0;
const missing = [];
for (const f of tests.concat(helpers, extras)) {
  const src = path.join(__dirname, f);
  if (!fs.existsSync(src)) { missing.push(f); continue; }
  fs.copyFileSync(src, path.join(REPO, 'tools', f)); n++;
}
console.log('[OK] app + ' + n + ' tool files copied to ' + REPO + (missing.length ? ' (missing: ' + missing.join(', ') + ')' : ''));
if (missing.length) process.exit(1);
