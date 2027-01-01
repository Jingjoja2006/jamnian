// Builds d:\JamNian\JamNian.html from the source files in d:\JamNian\frontend.
//   node tools/build/build_app.js          build (stops if JamNian.html was edited by hand since the last build)
//   node tools/build/build_app.js --check  only report whether JamNian.html matches frontend (exit 1 if not)
//   node tools/build/build_app.js --force  build even if JamNian.html was edited by hand (that edit is lost)
// frontend/app.html is the page skeleton. A line "<!-- @include path -->" is replaced by the file frontend/path, unchanged.
// The parts are pasted together as plain text, so the app still runs as one page and one script, exactly as before.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(ROOT, 'frontend');
const OUT = path.join(ROOT, 'JamNian.html');
const STAMP = path.join(SRC, '.last_build');
const INCLUDE = /^<!-- @include ([\w./-]+) -->$/;

function build() {
  const tpl = fs.readFileSync(path.join(SRC, 'app.html'), 'utf8').split('\n');
  const used = [];
  const out = tpl.map((line, i) => {
    const m = line.match(INCLUDE);
    if (!m) return line;
    const file = path.join(SRC, m[1]);
    if (!fs.existsSync(file)) throw new Error('frontend/app.html line ' + (i + 1) + ': missing file frontend/' + m[1]);
    used.push(m[1]);
    const body = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    return body.endsWith('\n') ? body.slice(0, -1) : body;
  });
  return { html: out.join('\n'), used };
}
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

const args = process.argv.slice(2);
let result;
try { result = build(); } catch (e) { console.log('[X] ' + e.message); process.exit(1); }
const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : null;
const version = (result.html.match(/var APP_VERSION = '([\d.]+)'/) || [])[1] || '?';

if (args.includes('--check')) {
  if (current === result.html) { console.log('[OK] JamNian.html matches frontend (version ' + version + ', ' + result.used.length + ' parts)'); process.exit(0); }
  console.log('[X] JamNian.html does not match frontend. Run: node tools/build/build_app.js');
  process.exit(1);
}
if (current !== null && current !== result.html && !args.includes('--force')) {
  const last = fs.existsSync(STAMP) ? fs.readFileSync(STAMP, 'utf8').trim() : '';
  if (last && sha(current) !== last) {
    console.log('[X] JamNian.html was changed by hand after the last build. Make the change in frontend\\ instead,');
    console.log('    or run "node tools/build/build_app.js --force" to replace it (the hand edit is lost; back it up first).');
    process.exit(1);
  }
}
if (current !== result.html) fs.writeFileSync(OUT, result.html);
fs.writeFileSync(STAMP, sha(result.html) + '\n');
console.log('[OK] JamNian.html ' + (current === result.html ? 'already up to date' : 'built') + ' from ' + result.used.length + ' parts (version ' + version + ', ' + result.html.length + ' characters)');
