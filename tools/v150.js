// JamNian dev tool (not needed on the phone). Version 1.50: the app is edited in src\ and built into JamNian.html.
// Checks that JamNian.html is exactly what src\ builds to, that every part in src\ is used once, and the version.
// Usage: node v150.js
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };

ok(fs.existsSync(path.join(SRC, 'app.html')), 'src/app.html exists');
const tpl = fs.readFileSync(path.join(SRC, 'app.html'), 'utf8');
const inc = [...tpl.matchAll(/^<!-- @include ([\w./-]+) -->$/gm)].map(m => m[1]);
ok(inc.length >= 30, 'at least 30 parts listed: ' + inc.length);
ok(new Set(inc).size === inc.length, 'no part listed twice');
const onDisk = [];
for (const dir of ['css', 'html', 'js']) {
  for (const f of fs.readdirSync(path.join(SRC, dir))) onDisk.push(dir + '/' + f);
}
const unused = onDisk.filter(f => !inc.includes(f));
ok(unused.length === 0, 'every file in src is used: unused ' + unused.join(', '));
const missing = inc.filter(f => !onDisk.includes(f));
ok(missing.length === 0, 'every listed part exists: missing ' + missing.join(', '));

const r = cp.spawnSync(process.execPath, [path.join(__dirname, 'build_app.js'), '--check'], { cwd: ROOT, encoding: 'utf8' });
ok(r.status === 0, 'JamNian.html matches src: ' + (r.stdout || '').trim());

const html = fs.readFileSync(path.join(ROOT, 'JamNian.html'), 'utf8');
const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 50), 'APP_VERSION >= 1.50: ' + v);
ok((html.match(/@include/g) || []).length === 0, 'no include marker left in the built page');
ok((html.match(/<script>\n/g) || []).length >= 1 && /\(function \(\) \{/.test(html), 'main script still one block');

console.log((failN ? 'FAILED' : 'OK') + ' v150: ' + pass + ' passed, ' + failN + ' failed');
process.exit(failN ? 1 : 0);
