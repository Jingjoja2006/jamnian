# Third-party files in this folder

Written by `node tools/vendor_fetch.js` (each download is checked against the SHA-256 published by the jsDelivr data API and refused on a mismatch).
The test `tools/v159.js` checks that the files here still match the hashes below.

| File | Package | Version | Source | sha256 (hex) | Bytes |
|---|---|---|---|---|---|
| lucide.min.js | lucide | 1.83.0 | https://cdn.jsdelivr.net/npm/lucide@1.83.0/dist/umd/lucide.min.js | 7143585478b6b1f3a43082677332311aff93983cbb8547b5266ffbc78989495d | 508471 |
| chart.umd.min.js | chart.js | 4.6.2 | https://cdn.jsdelivr.net/npm/chart.js@4.6.2/dist/chart.umd.min.js | 3f288f4f26882c26b58931fb586a9b4f30370b5de38d69dc005b0bd05b08e113 | 212619 |
| xlsx.bundle.js | xlsx-js-style | 1.2.0 | https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js | 1c7abf2993ff2cd61e508f9268e9acda0098c9796f3925d2ba0d2579072653e2 | 425020 |

`tailwind.css` is not downloaded: `node tools/build_css.js` compiles it from `src\` with tailwindcss 3.4.17 (config: `tools/tailwind.config.js`). It is not hash-pinned here.

Not vendored on purpose: Tesseract.js 5.1.1 (receipt reader). It loads from jsDelivr only when the user taps the receipt button, with a Subresource Integrity hash (see `src/js/24_receipts.js`).
