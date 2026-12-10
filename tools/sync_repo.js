// Copies the app and its tests into the GitHub folder (d:\JamNian\pwa), ready to push. Usage: node tools/sync_repo.js
// GitHub Pages publishes the branch as it is pushed; .github/workflows/test-and-publish.yml only runs the tests as a report.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const REPO = path.join(ROOT, 'pwa');
if (!fs.existsSync(path.join(REPO, '.git'))) { console.log('[X] ' + REPO + ' is not the GitHub folder (run pwa_setup.cmd)'); process.exit(1); }
const runList = fs.readFileSync(path.join(__dirname, 'ci_run.js'), 'utf8');
const tests = [...new Set([...runList.matchAll(/'([a-z0-9_]+\.js)/g)].map(m => m[1]))];
const helpers = ['harness.js', 'pw_fast.js', 'ci_run.js', 'ci_paths.js', 'build_pwa.js', 'build_app.js', 'sync_repo.js', 'quick_check.js',
  'build_css.js', 'vendor_fetch.js', 'tailwind.config.js'];
const extras = ['kawin.json'];
// files that are no longer used: removed from the repo copy too
for (const old of ['GOOGLE_DRIVE_SETUP.md']) { try { fs.unlinkSync(path.join(REPO, 'tools', old)); } catch (e) {} }
// d:\JamNian\tools is the only source of the tests.
fs.mkdirSync(path.join(REPO, 'tools'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'JamNian.html'), path.join(REPO, 'JamNian.html'));
// 1.70: JamNian.html (the test copy, without the security policy), the sources and the tests stay in the repo for the
// GitHub tests, but GitHub Pages does not publish them: Pages builds the branch with Jekyll, which skips these.
// Never add a .nojekyll file: it would switch this list off.
fs.writeFileSync(path.join(REPO, '_config.yml'), [
  '# Written by tools/sync_repo.js. GitHub Pages (Jekyll) does not publish these files and folders.',
  'exclude:',
  '  - JamNian.html',
  '  - src',
  '  - tools',
  '  - package.json',
  '  - package-lock.json',
  '  - README.md',
  '  - node_modules',
  ''].join('\n'));
try { fs.unlinkSync(path.join(REPO, '.nojekyll')); } catch (e) {}
// 1.70: every text file keeps LF line ends (as the build writes them), so Git on Windows no longer warns
// "LF will be replaced by CRLF" for each file. The libraries and pictures are never changed by Git.
fs.writeFileSync(path.join(REPO, '.gitattributes'), [
  '# Written by tools/sync_repo.js. Line ends stay LF (as built); Git does not touch the libraries or pictures.',
  '* text=auto eol=lf',
  'vendor/** -text',
  '*.png binary',
  '*.xlsx binary',
  ''].join('\n'));
// 1.50: the source files (src\) go along too, as a fresh copy so a removed part does not linger in the repo.
const srcDir = path.join(ROOT, 'src');
if (fs.existsSync(srcDir)) {
  fs.rmSync(path.join(REPO, 'src'), { recursive: true, force: true });
  fs.cpSync(srcDir, path.join(REPO, 'src'), { recursive: true, filter: p => path.basename(p) !== '.last_build' });
}
// 1.59: the libraries and compiled Tailwind (the page loads them from vendor\). A fresh copy, so a removed file does not linger.
const vendorDir = path.join(ROOT, 'vendor');
if (fs.existsSync(vendorDir)) {
  fs.rmSync(path.join(REPO, 'vendor'), { recursive: true, force: true });
  fs.cpSync(vendorDir, path.join(REPO, 'vendor'), { recursive: true });
}
let n = 0;
const missing = [];
for (const f of tests.concat(helpers, extras)) {
  const src = path.join(__dirname, f);
  if (!fs.existsSync(src)) { missing.push(f); continue; }
  fs.copyFileSync(src, path.join(REPO, 'tools', f)); n++;
}
console.log('[OK] app + ' + n + ' tool files copied to ' + REPO + (missing.length ? ' (missing: ' + missing.join(', ') + ')' : ''));
if (missing.length) process.exit(1);
