// Compiles frontend\vendor\tailwind.css (the Tailwind styles the app uses) from frontend\ with tailwindcss 3.4.17.
//   node tools/build/build_css.js
// Needs tailwindcss + postcss in d:\JamNian\node_modules (install: npm.cmd install --no-save --no-package-lock tailwindcss@3.4.17 postcss@8,
// together with jsdom and playwright, because "npm install --no-save" removes packages it was not told about).
// Config: tools/build/tailwind.config.js. The output is minified. Exit code 2 = tailwindcss is not installed (nothing changed).
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'frontend', 'vendor', 'tailwind.css');
let postcss, tailwind;
try {
  postcss = require(path.join(ROOT, 'node_modules', 'postcss'));
  tailwind = require(path.join(ROOT, 'node_modules', 'tailwindcss'));
} catch (e) {
  console.log('[!] tailwindcss/postcss are not installed; frontend\\vendor\\tailwind.css was not rebuilt (the committed copy is used).');
  process.exit(2);
}
const input = '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n';
(async () => {
  const cfg = require('./tailwind.config.js');
  const res = await postcss([tailwind(cfg)]).process(input, { from: undefined });
  // minify: strip comments and collapse whitespace (the generated CSS has no strings with significant spaces except in content: "...")
  let css = res.css.replace(/\/\*[\s\S]*?\*\//g, '');
  css = css.replace(/\s*\n\s*/g, ' ').replace(/\s*([{};,>])\s*/g, '$1').replace(/:\s+/g, ':').trim();
  css = css.replace(/;}/g, '}').replace(/(--[\w-]+):([;}])/g, '$1: $2'); // keep the empty custom properties as "--x: ;"
  // 1.62: the play CDN (before 1.59) also added the -webkit- names Safari on iPhone still needs; the compiled file did not.
  // Add them here (no autoprefixer needed): user-select (select-none), text-decoration / text-decoration-line (underline).
  css = css.replace(/([{;])(user-select|text-decoration|text-decoration-line):([^;}]+)/g, '$1-webkit-$2:$3;$2:$3');
  if (/(^|[{;])--tw-gradient-[\w-]+:[;}]/.test(css) || !/--tw-gradient-from-position: ;/.test(css)) {
    console.log('[X] gradient variables lost in minifying (would hide every gradient)'); process.exit(1);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const prev = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : null;
  if (prev !== css) fs.writeFileSync(OUT, css);
  console.log('[OK] frontend/vendor/tailwind.css ' + (prev === css ? 'already up to date' : 'built') + ' (' + css.length + ' bytes)');
})().catch(e => { console.log('[X] ' + (e && e.stack || e)); process.exit(1); });
