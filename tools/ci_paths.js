// GitHub Actions only: the tests were written on Windows with fixed paths (d:/JamNian/...).
// This rewrites those paths in the checked-out copy so the same tests run on GitHub's Linux machine.
// It never runs on the PC and never changes the files in the repository itself.
const fs = require('fs');
const path = require('path');
const TOOLS = __dirname;
const ROOT = path.resolve(TOOLS, '..');
const APP = path.join(ROOT, 'JamNian.html').replace(/\\/g, '/');
const swaps = [
  ["'file:///d:/JamNian/JamNian.html'", JSON.stringify('file://' + APP)],
  ["'d:/JamNian/JamNian.html'", JSON.stringify(APP)],
  ["'d:/JamNian/pwa'", JSON.stringify(path.join(ROOT, 'pwa').replace(/\\/g, '/'))],
  ["'d:/JamNian'", JSON.stringify(ROOT.replace(/\\/g, '/'))],
  ["'C:/Users/Natt/AppData/Local/Temp/jt/kawin.json'", JSON.stringify(path.join(TOOLS, 'kawin.json').replace(/\\/g, '/'))],
  // no Microsoft Edge on GitHub's machines: Chromium (what Edge is built on) is used instead
  ["{ channel: 'msedge' }", '{}']
];
let changed = 0;
for (const f of fs.readdirSync(TOOLS)) {
  if (!f.endsWith('.js') || f === 'ci_paths.js') continue;
  const p = path.join(TOOLS, f);
  let s = fs.readFileSync(p, 'utf8');
  const before = s;
  for (const [a, b] of swaps) s = s.split(a).join(b);
  if (s !== before) { fs.writeFileSync(p, s, 'utf8'); changed++; }
}
console.log('ci_paths: ' + changed + ' test files pointed at ' + APP);
