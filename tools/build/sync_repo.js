// Copies the app and its tests into the GitHub folder (d:\JamNian\pwa), ready to push. Usage: node tools/build/sync_repo.js
// GitHub Pages publishes the branch as it is pushed; .github/workflows/test-and-publish.yml only runs the tests as a report.
// Layout inside pwa\ (same folder names as d:\JamNian): JamNian.html, frontend\ (the source, without vendor), vendor\ (the
// third-party files, published as the site's vendor/ URL), tools\build, tools\tests, docs\ (the .md files).
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const REPO = path.join(ROOT, 'pwa');
if (!fs.existsSync(path.join(REPO, '.git'))) { console.log('[X] ' + REPO + ' is not the GitHub folder (run pwa_setup.cmd)'); process.exit(1); }
const TESTS = path.join(ROOT, 'tools', 'tests');
const BUILD = path.join(ROOT, 'tools', 'build');
const runList = fs.readFileSync(path.join(TESTS, 'ci_run.js'), 'utf8');
const tests = [...new Set([...runList.matchAll(/'([a-z0-9_.]+\.js)/g)].map(m => m[1]))];
const testHelpers = ['harness.js', 'suite.js', 'pw_fast.js', 'ci_run.js', 'quick_check.js'];
const testExtras = ['kawin.json'];
const buildFiles = ['ci_paths.js', 'build_pwa.js', 'build_app.js', 'sync_repo.js', 'build_css.js', 'vendor_fetch.js', 'tailwind.config.js'];
// d:\JamNian\tools is the only source of the tools; these folders of the repo copy are replaced as a whole, so a file that
// moved or was removed does not linger. Only folders inside pwa\ are touched (never .git).
// 'src' is the folder name used before the 2.0 reorganisation (now frontend); 'tools' is rewritten below.
for (const old of ['src', 'tools', 'frontend', 'docs']) fs.rmSync(path.join(REPO, old), { recursive: true, force: true });
fs.mkdirSync(path.join(REPO, 'tools', 'build'), { recursive: true });
fs.mkdirSync(path.join(REPO, 'tools', 'tests'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'JamNian.html'), path.join(REPO, 'JamNian.html'));
// 1.70: JamNian.html (the test copy, without the security policy), the sources and the tests stay in the repo for the
// GitHub tests, but GitHub Pages does not publish them: Pages builds the branch with Jekyll, which skips these.
// Never add a .nojekyll file: it would switch this list off.
fs.writeFileSync(path.join(REPO, '_config.yml'), [
  '# Written by tools/build/sync_repo.js. GitHub Pages (Jekyll) does not publish these files and folders.',
  'exclude:',
  '  - JamNian.html',
  '  - frontend',
  '  - tools',
  '  - docs',
  '  - package.json',
  '  - package-lock.json',
  '  - README.md',
  '  - node_modules',
  ''].join('\n'));
try { fs.unlinkSync(path.join(REPO, '.nojekyll')); } catch (e) {}
// 1.70: every text file keeps LF line ends (as the build writes them), so Git on Windows no longer warns
// "LF will be replaced by CRLF" for each file. The libraries and pictures are never changed by Git.
fs.writeFileSync(path.join(REPO, '.gitattributes'), [
  '# Written by tools/build/sync_repo.js. Line ends stay LF (as built); Git does not touch the libraries or pictures.',
  '* text=auto eol=lf',
  'vendor/** -text',
  '*.png binary',
  '*.xlsx binary',
  ''].join('\n'));
// 1.50: the source files (frontend\) go along too, as a fresh copy so a removed part does not linger in the repo.
// frontend\vendor is not copied here: it goes to pwa\vendor below (the page loads it from the site's vendor/ URL).
const frontendDir = path.join(ROOT, 'frontend');
const frontendVendor = path.join(frontendDir, 'vendor');
if (fs.existsSync(frontendDir)) {
  fs.cpSync(frontendDir, path.join(REPO, 'frontend'), { recursive: true, filter: p => path.basename(p) !== '.last_build' && p !== frontendVendor });
}
// 1.59: the libraries and compiled Tailwind (the page loads them from vendor/). A fresh copy, so a removed file does not linger.
if (fs.existsSync(frontendVendor)) {
  fs.rmSync(path.join(REPO, 'vendor'), { recursive: true, force: true });
  fs.cpSync(frontendVendor, path.join(REPO, 'vendor'), { recursive: true });
}
// 2.0: the documentation (markdown only; the user guide pictures stay on the PC)
const docsDir = path.join(ROOT, 'docs');
if (fs.existsSync(docsDir)) {
  fs.mkdirSync(path.join(REPO, 'docs'), { recursive: true });
  for (const f of fs.readdirSync(docsDir)) if (/\.md$/.test(f)) fs.copyFileSync(path.join(docsDir, f), path.join(REPO, 'docs', f));
}
let n = 0;
const missing = [];
const copyList = (from, to, list) => {
  for (const f of list) {
    const src = path.join(from, f);
    if (!fs.existsSync(src)) { missing.push(f); continue; }
    fs.copyFileSync(src, path.join(to, f)); n++;
  }
};
copyList(TESTS, path.join(REPO, 'tools', 'tests'), tests.concat(testHelpers, testExtras));
copyList(BUILD, path.join(REPO, 'tools', 'build'), buildFiles);
console.log('[OK] app + ' + n + ' tool files copied to ' + REPO + (missing.length ? ' (missing: ' + missing.join(', ') + ')' : ''));
if (missing.length) process.exit(1);
