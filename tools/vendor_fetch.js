// Downloads the third-party libraries into d:\JamNian\vendor\ and checks each file against the SHA-256 that
// jsDelivr publishes (https://data.jsdelivr.com/v1/packages/npm/<pkg>@<ver>?structure=flat). A mismatch stops the run
// and the file is not written. It also writes vendor\VENDOR.md (name, version, source, sha256).
//   node tools/vendor_fetch.js
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'vendor');

// file = path inside the npm package, as: the file the old script URL served
const LIBS = [
  { pkg: 'lucide', ver: '1.83.0', file: '/dist/umd/lucide.min.js', out: 'lucide.min.js', note: 'icons (was https://unpkg.com/lucide@1.83.0, which serves this file)' },
  { pkg: 'chart.js', ver: '4.6.2', file: '/dist/chart.umd.min.js', out: 'chart.umd.min.js', note: 'charts (was https://cdn.jsdelivr.net/npm/chart.js@4.6.2, which serves this file)' },
  { pkg: 'xlsx-js-style', ver: '1.2.0', file: '/dist/xlsx.bundle.js', out: 'xlsx.bundle.js', note: 'Excel export (SheetJS 0.18.5 with cell styles)' },
];

function get(u, depth = 0) {
  return new Promise((resolve, reject) => {
    https.get(u, { headers: { 'user-agent': 'jamnian-vendor-fetch' } }, r => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && depth < 5) { r.resume(); return resolve(get(new URL(r.headers.location, u).href, depth + 1)); }
      if (r.statusCode !== 200) { r.resume(); return reject(new Error('HTTP ' + r.statusCode + ' for ' + u)); }
      const c = []; r.on('data', d => c.push(d)); r.on('end', () => resolve(Buffer.concat(c)));
    }).on('error', reject);
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const rows = [];
  for (const lib of LIBS) {
    const spec = lib.pkg + '@' + lib.ver;
    const meta = JSON.parse((await get('https://data.jsdelivr.com/v1/packages/npm/' + spec + '?structure=flat')).toString('utf8'));
    const entry = (meta.files || []).find(f => f.name === lib.file);
    if (!entry) throw new Error(spec + ': ' + lib.file + ' is not in the jsDelivr file list');
    const body = await get('https://cdn.jsdelivr.net/npm/' + spec + lib.file);
    const b64 = crypto.createHash('sha256').update(body).digest('base64');
    if (b64 !== entry.hash) throw new Error('REFUSED ' + spec + lib.file + ': sha256 ' + b64 + ' does not match the jsDelivr hash ' + entry.hash);
    fs.writeFileSync(path.join(OUT, lib.out), body);
    rows.push({ ...lib, size: body.length, hex: crypto.createHash('sha256').update(body).digest('hex'), b64 });
    console.log('[OK] ' + lib.out + ' ' + body.length + ' bytes sha256 ' + rows[rows.length - 1].hex);
  }
  const css = path.join(OUT, 'tailwind.css');
  let md = '# Third-party files in this folder\n\n'
    + 'Written by `node tools/vendor_fetch.js` (each download is checked against the SHA-256 published by the jsDelivr data API and refused on a mismatch).\n'
    + 'The test `tools/v159.js` checks that the files here still match the hashes below.\n\n'
    + '| File | Package | Version | Source | sha256 (hex) | Bytes |\n|---|---|---|---|---|---|\n';
  for (const r of rows) md += '| ' + r.out + ' | ' + r.pkg + ' | ' + r.ver + ' | https://cdn.jsdelivr.net/npm/' + r.pkg + '@' + r.ver + r.file + ' | ' + r.hex + ' | ' + r.size + ' |\n';
  md += '\n`tailwind.css` is not downloaded: `node tools/build_css.js` compiles it from `src\\` with tailwindcss 3.4.17 (config: `tools/tailwind.config.js`). It is not hash-pinned here.\n';
  md += '\nNot vendored on purpose: Tesseract.js 5.1.1 (receipt reader). It loads from jsDelivr only when the user taps the receipt button, with a Subresource Integrity hash (see `src/js/24_receipts.js`).\n';
  fs.writeFileSync(path.join(OUT, 'VENDOR.md'), md);
  console.log('[OK] vendor/VENDOR.md written');
})().catch(e => { console.log('[X] ' + e.message); process.exit(1); });
