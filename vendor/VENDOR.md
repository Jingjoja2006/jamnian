# Third-party files in this folder

Written by `node tools/build/vendor_fetch.js` (each npm download is checked against the SHA-256 published by the jsDelivr data API and refused on a mismatch).
The test part `v159` of `tools/tests/build.test.js` checks that the files here still match the hashes below.

| File | Package | Version | Source | sha256 (hex) | Bytes |
|---|---|---|---|---|---|
| lucide.min.js | lucide | 1.83.0 | https://cdn.jsdelivr.net/npm/lucide@1.83.0/dist/umd/lucide.min.js | 7143585478b6b1f3a43082677332311aff93983cbb8547b5266ffbc78989495d | 508471 |
| chart.umd.min.js | chart.js | 4.6.2 | https://cdn.jsdelivr.net/npm/chart.js@4.6.2/dist/chart.umd.min.js | 3f288f4f26882c26b58931fb586a9b4f30370b5de38d69dc005b0bd05b08e113 | 212619 |
| xlsx.bundle.js | xlsx-js-style | 1.2.0 | https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js | 1c7abf2993ff2cd61e508f9268e9acda0098c9796f3925d2ba0d2579072653e2 | 425020 |
| tesseract/tesseract.min.js | tesseract.js | 5.1.1 | https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js | a8e29918d098b2b06e1012bdaeffb4aec0445c5d5654709023e0bd1f442a80e8 | 66695 |
| tesseract/worker.min.js | tesseract.js | 5.1.1 | https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js | aca1229639fc9907d86f96e825955a2b7c5716d17f3bc3acd71f9c7ab66181fc | 123724 |
| tesseract/core/tesseract-core-simd-lstm.wasm.js | tesseract.js-core | 5.1.1 | https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-simd-lstm.wasm.js | ce20eda9533cbed1e6c2b4276fbae1e0adc61b6754b5513084be601787b457cf | 3938657 |
| tesseract/core/tesseract-core-lstm.wasm.js | tesseract.js-core | 5.1.1 | https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-lstm.wasm.js | 8f04aa0cc81e7bde33f80e92fa01a7a665f0b4884d098acf5de9c7104a11dfaa | 3938277 |
| tesseract/lang/tha.traineddata.gz | @tesseract.js-data/tha | 1.0.0 | https://cdn.jsdelivr.net/npm/@tesseract.js-data/tha@1.0.0/4.0.0_best_int/tha.traineddata.gz | 4550a5505184d1b79cf10416d5b19e643001d95411d5e717954dd26feef3ae74 | 896631 |
| tesseract/lang/eng.traineddata.gz | @tesseract.js-data/eng | 1.0.0 | https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz | 45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91 | 2952873 |

The files in `tesseract/` are the receipt reader (Tesseract.js 5.1.1). `frontend/js/features/24_receipts.js` loads them from this site only when the user taps the receipt button, and the service worker keeps them after the first use (they are not precached).

`tailwind.css` is not downloaded: `node tools/build/build_css.js` compiles it from `frontend\` with tailwindcss 3.4.17 (config: `tools/build/tailwind.config.js`). It is not hash-pinned here.

## Fonts

`fonts.css` is the Google Fonts css2 answer for IBM Plex Sans Thai (300-700) and Plus Jakarta Sans (400-700), asked with a Chrome user agent (woff2), with each `url()` pointing to the file in `fonts/`. Google publishes no hash for these files, so the hashes below are the ones of the files as downloaded.

| File | Source | sha256 (hex) | Bytes |
|---|---|---|---|
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEovQ1Z-JHa74.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEovQ1Z-JHa74.woff2 | ccdca1e325c9d3c1492cee9738221c9d7048580c3460aebc6a9362b92ab280a4 | 1416 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEovQ1fuJHa74.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEovQ1fuJHa74.woff2 | 1d7693ed83b4983c08a9643b1a66cc376cf9489aaa0fa29ebcbd410ee05236c6 | 12024 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEovQ1ZOJHa74.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEovQ1ZOJHa74.woff2 | bf7effe88954da7af74e43fcafe53ac646e669f403917b1bbc8c2d3008e8ea21 | 6608 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEovQ1auJH.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEovQ1auJH.woff2 | d03f48db9ee3be6a2ee36fd5f489272a35e458d34cd53dc315c6e4d46c48a47d | 19024 |
| fonts/m8JPje1VVIzcq1HzJq2AEdo2Tj_qvLqMBNYgVcM.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JPje1VVIzcq1HzJq2AEdo2Tj_qvLqMBNYgVcM.woff2 | 5263ddce7b6879a70b56958b66512940e58ff364b619fe4f2815a31555a6b2c7 | 1412 |
| fonts/m8JPje1VVIzcq1HzJq2AEdo2Tj_qvLqMHdYgVcM.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JPje1VVIzcq1HzJq2AEdo2Tj_qvLqMHdYgVcM.woff2 | 2d66381c26d32bf2a95bfe559d1a5ed5475fcdac3fa128e45a33301010d42056 | 11804 |
| fonts/m8JPje1VVIzcq1HzJq2AEdo2Tj_qvLqMB9YgVcM.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JPje1VVIzcq1HzJq2AEdo2Tj_qvLqMB9YgVcM.woff2 | 20e71a8635466748fba07aa4dfd8ba2e2f00fb9480cf490357735a6101e2604f | 6356 |
| fonts/m8JPje1VVIzcq1HzJq2AEdo2Tj_qvLqMCdYg.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JPje1VVIzcq1HzJq2AEdo2Tj_qvLqMCdYg.woff2 | 82ddd36544e4776857cce6ab26d0e509d10c1eeddf872c1b16f421489b0096a7 | 17736 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE-vU1Z-JHa74.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE-vU1Z-JHa74.woff2 | 5a279f39a8564edf37ef2be39450e4c6e2c81845c85eaff909c808f133fe769c | 1408 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE-vU1fuJHa74.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE-vU1fuJHa74.woff2 | 7e01c133031aba4ca902d81930096f0224d83f808014c1232016b49e0a7ecff6 | 11716 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE-vU1ZOJHa74.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE-vU1ZOJHa74.woff2 | 5dd17f81b73f5d230276b51e671b6c1947f7b9e0310b4dc900e410baa35740e7 | 6248 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE-vU1auJH.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE-vU1auJH.woff2 | 50cf74f017a2d3a07154e829a48d259c52cb4c068e80bed3b75a3dbe024d7168 | 18520 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE1vI1Z-JHa74.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE1vI1Z-JHa74.woff2 | 136351364139213e44077b6fe0ae53ac417ae8d36dd499a1175a2471ff3c1362 | 1400 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE1vI1fuJHa74.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE1vI1fuJHa74.woff2 | ea935955dc3bccb684f8fb772dbd429250dd0d3dfee9483995a3ee3456471df8 | 11804 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE1vI1ZOJHa74.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE1vI1ZOJHa74.woff2 | 1c5d96f1c642f4c6de3f79ea757212e728bf8d5c46599983f8f7115563d77491 | 6276 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE1vI1auJH.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqE1vI1auJH.woff2 | 2a1bc932c82cf188c06d8f29797dd31bc0604229571e08f340d816aa9e4014b4 | 18992 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEsvM1Z-JHa74.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEsvM1Z-JHa74.woff2 | ebcceee607f666119f359fb2f6999672f263974e7ba295befd361391b29570a0 | 1428 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEsvM1fuJHa74.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEsvM1fuJHa74.woff2 | 0862e44c00761da16f929a078d2c6d5ed302b9eef84b143bc1c5a1c8a3a31878 | 11944 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEsvM1ZOJHa74.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEsvM1ZOJHa74.woff2 | 4f4de58fbe515539dbbf904f5790eacc406d6ba2f41ee91960be83379aee9a64 | 6280 |
| fonts/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEsvM1auJH.woff2 | https://fonts.gstatic.com/s/ibmplexsansthai/v11/m8JMje1VVIzcq1HzJq2AEdo2Tj_qvLqEsvM1auJH.woff2 | ed45a51e88e4dac8cd8e0279327b96d3c899bb4c8a4acccd07f296c470284bba | 18016 |
| fonts/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko70yyygA.woff2 | https://fonts.gstatic.com/s/plusjakartasans/v12/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko70yyygA.woff2 | c46a510ab43925a55ecfe6c2d5fad0ce1902cd48ab276621d41f7afa42e4daee | 1716 |
| fonts/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko50yyygA.woff2 | https://fonts.gstatic.com/s/plusjakartasans/v12/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko50yyygA.woff2 | b275d1258601dda240fc6a1d4a6cad56e691d898f5cdf1b0e4fd6ca0022d8e40 | 8352 |
| fonts/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko40yyygA.woff2 | https://fonts.gstatic.com/s/plusjakartasans/v12/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko40yyygA.woff2 | 38e3b8fd8045048eb311d90170a4429ed2c8f405852dc3d91b5af8452758703f | 21728 |
| fonts/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko20yw.woff2 | https://fonts.gstatic.com/s/plusjakartasans/v12/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko20yw.woff2 | 153fc85b70298beeb1d61a5f723331649e7f23bb77302a66e61cb3e2fbdb5e79 | 27348 |
