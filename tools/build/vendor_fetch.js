// Downloads the third-party files into d:\JamNian\frontend\vendor\ and checks each npm file against the SHA-256 that
// jsDelivr publishes (https://data.jsdelivr.com/v1/packages/npm/<pkg>@<ver>?structure=flat). A mismatch stops the run
// and the file is not written. It also fetches the fonts (vendor\fonts.css + vendor\fonts\*.woff2) and writes
// vendor\VENDOR.md (name, version, source, sha256).
//   node tools/build/vendor_fetch.js
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'frontend', 'vendor');

// file = path inside the npm package, as: the file the old script URL served
const T = '5.1.1';
const LIBS = [
  { pkg: 'lucide', ver: '1.83.0', file: '/dist/umd/lucide.min.js', out: 'lucide.min.js', note: 'icons (was https://unpkg.com/lucide@1.83.0, which serves this file)' },
  { pkg: 'chart.js', ver: '4.6.2', file: '/dist/chart.umd.min.js', out: 'chart.umd.min.js', note: 'charts (was https://cdn.jsdelivr.net/npm/chart.js@4.6.2, which serves this file)' },
  { pkg: 'xlsx-js-style', ver: '1.2.0', file: '/dist/xlsx.bundle.js', out: 'xlsx.bundle.js', note: 'Excel export (SheetJS 0.18.5 with cell styles)' },
  // receipt reader (Tesseract.js): loaded by frontend/js/features/24_receipts.js only when the user taps the receipt button;
  // the service worker does not precache these files (about 10 MB), it keeps them after the first use
  { pkg: 'tesseract.js', ver: T, file: '/dist/tesseract.min.js', out: 'tesseract/tesseract.min.js', note: 'receipt reader' },
  { pkg: 'tesseract.js', ver: T, file: '/dist/worker.min.js', out: 'tesseract/worker.min.js', note: 'receipt reader worker' },
  { pkg: 'tesseract.js-core', ver: T, file: '/tesseract-core-simd-lstm.wasm.js', out: 'tesseract/core/tesseract-core-simd-lstm.wasm.js', note: 'receipt reader engine (WebAssembly inside)' },
  { pkg: 'tesseract.js-core', ver: T, file: '/tesseract-core-lstm.wasm.js', out: 'tesseract/core/tesseract-core-lstm.wasm.js', note: 'receipt reader engine, phones without SIMD' },
  { pkg: '@tesseract.js-data/tha', ver: '1.0.0', file: '/4.0.0_best_int/tha.traineddata.gz', out: 'tesseract/lang/tha.traineddata.gz', note: 'Thai language data' },
  { pkg: '@tesseract.js-data/eng', ver: '1.0.0', file: '/4.0.0_best_int/eng.traineddata.gz', out: 'tesseract/lang/eng.traineddata.gz', note: 'English language data' },
];

// the same fonts the page used from Google Fonts (css2 request, asked with a modern Chrome so the answer uses woff2)
const FONTS_CSS_URL = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@300;400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap';
const CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function get(u, depth = 0, headers) {
  return new Promise((resolve, reject) => {
    https.get(u, { headers: headers || { 'user-agent': 'jamnian-vendor-fetch' } }, r => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && depth < 5) { r.resume(); return resolve(get(new URL(r.headers.location, u).href, depth + 1, headers)); }
      if (r.statusCode !== 200) { r.resume(); return reject(new Error('HTTP ' + r.statusCode + ' for ' + u)); }
      const c = []; r.on('data', d => c.push(d)); r.on('end', () => resolve(Buffer.concat(c)));
    }).on('error', reject);
  });
}
const sha = b => crypto.createHash('sha256').update(b).digest('hex');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const rows = [];
  const metaCache = {};
  for (const lib of LIBS) {
    const spec = lib.pkg + '@' + lib.ver;
    const meta = metaCache[spec] || (metaCache[spec] = JSON.parse((await get('https://data.jsdelivr.com/v1/packages/npm/' + spec + '?structure=flat')).toString('utf8')));
    const entry = (meta.files || []).find(f => f.name === lib.file);
    if (!entry) throw new Error(spec + ': ' + lib.file + ' is not in the jsDelivr file list');
    const body = await get('https://cdn.jsdelivr.net/npm/' + spec + lib.file);
    const b64 = crypto.createHash('sha256').update(body).digest('base64');
    if (b64 !== entry.hash) throw new Error('REFUSED ' + spec + lib.file + ': sha256 ' + b64 + ' does not match the jsDelivr hash ' + entry.hash);
    fs.mkdirSync(path.dirname(path.join(OUT, lib.out)), { recursive: true });
    fs.writeFileSync(path.join(OUT, lib.out), body);
    rows.push({ ...lib, size: body.length, hex: sha(body), b64 });
    console.log('[OK] ' + lib.out + ' ' + body.length + ' bytes sha256 ' + rows[rows.length - 1].hex);
  }

  // fonts: fonts.css keeps font-family, weight, font-display and unicode-range; only the url() changes to the local file
  const cssText = (await get(FONTS_CSS_URL, 0, { 'user-agent': CHROME_UA })).toString('utf8');
  const urls = [...new Set([...cssText.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2)\)/g)].map(m => m[1]))];
  if (!urls.length || /url\(https?:/.test(cssText.replace(/url\(https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2\)/g, ''))) throw new Error('fonts css: no woff2 urls found, or other urls in it');
  fs.rmSync(path.join(OUT, 'fonts'), { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'fonts'), { recursive: true });
  const fontRows = [], names = {};
  let fontsCss = cssText;
  for (const u of urls) {
    const name = u.split('/').pop();
    if (names[name]) throw new Error('two font files are called ' + name);
    names[name] = u;
    const body = await get(u);
    if (body.slice(0, 4).toString('latin1') !== 'wOF2') throw new Error(u + ' is not a woff2 file');
    fs.writeFileSync(path.join(OUT, 'fonts', name), body);
    fontRows.push({ name, url: u, size: body.length, hex: sha(body) });
    fontsCss = fontsCss.split('url(' + u + ')').join('url(fonts/' + name + ')');
  }
  fs.writeFileSync(path.join(OUT, 'fonts.css'), fontsCss.replace(/\r\n/g, '\n'));
  console.log('[OK] fonts.css + ' + fontRows.length + ' woff2 files, ' + fontRows.reduce((a, r) => a + r.size, 0) + ' bytes');

  let md = '# Third-party files in this folder\n\n'
    + 'Written by `node tools/build/vendor_fetch.js` (each npm download is checked against the SHA-256 published by the jsDelivr data API and refused on a mismatch).\n'
    + 'The test part `v159` of `tools/tests/build.test.js` checks that the files here still match the hashes below.\n\n'
    + '| File | Package | Version | Source | sha256 (hex) | Bytes |\n|---|---|---|---|---|---|\n';
  for (const r of rows) md += '| ' + r.out + ' | ' + r.pkg + ' | ' + r.ver + ' | https://cdn.jsdelivr.net/npm/' + r.pkg + '@' + r.ver + r.file + ' | ' + r.hex + ' | ' + r.size + ' |\n';
  md += '\nThe files in `tesseract/` are the receipt reader (Tesseract.js ' + T + '). `frontend/js/features/24_receipts.js` loads them from this site only when the user taps the receipt button,'
    + ' and the service worker keeps them after the first use (they are not precached).\n';
  md += '\n`tailwind.css` is not downloaded: `node tools/build/build_css.js` compiles it from `frontend\\` with tailwindcss 3.4.17 (config: `tools/build/tailwind.config.js`). It is not hash-pinned here.\n';
  md += '\n## Fonts\n\n`fonts.css` is the Google Fonts css2 answer for IBM Plex Sans Thai (300-700) and Plus Jakarta Sans (400-700), asked with a Chrome user agent (woff2), with each `url()` pointing to the file in `fonts/`.'
    + ' Google publishes no hash for these files, so the hashes below are the ones of the files as downloaded.\n\n'
    + '| File | Source | sha256 (hex) | Bytes |\n|---|---|---|---|\n';
  for (const f of fontRows) md += '| fonts/' + f.name + ' | ' + f.url + ' | ' + f.hex + ' | ' + f.size + ' |\n';
  fs.writeFileSync(path.join(OUT, 'VENDOR.md'), md);
  console.log('[OK] vendor/VENDOR.md written');
})().catch(e => { console.log('[X] ' + e.message); process.exit(1); });
