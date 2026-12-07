# JamNian source

Edit the files here, not `JamNian.html`. Then build:

```
node tools/build_app.js
```

The build pastes the parts into `src/app.html` where it says `<!-- @include path -->` and writes `JamNian.html`.
The result is still one page with one script, so the parts share one scope and must stay in the order listed in `app.html`.
If `JamNian.html` was edited by hand after the last build, the build stops instead of overwriting it.

Since 1.59 buttons have no inline `onclick` (the published page has a Content-Security-Policy that blocks inline event attributes).
Write `data-action="functionName"` (and optionally `data-arg="text"`) instead: one listener in `js/25_startup_pwa.js` calls `window.functionName(arg)`.
Tailwind classes are found by scanning `src\` for whole class names, so never build a class from pieces (`'bg-' + colour`); `node tools/build_css.js` rebuilds `vendor/tailwind.css`.
`pwa_publish.cmd` builds first, so a publish always uses these files.

| Folder | What is in it |
|---|---|
| `app.html` | page head (libraries from `vendor\`, compiled Tailwind link) and the order of all parts |
| `css/app.css` | all styles, including the dark theme |
| `html/` | the screens: PIN lock, header and setup wizard, Home, History, Plan, Reports, Settings, tab bar, pop-ups |
| `../vendor/` | (1.59) the libraries (lucide, chart.js, xlsx-js-style: `node tools/vendor_fetch.js`, hashes in `VENDOR.md`) and `tailwind.css` (`node tools/build_css.js`, theme in `tools/tailwind.config.js`). The page loads no script from another site except the receipt reader (Tesseract, on demand, hash-checked) |
| `js/00_core.js` | `APP_VERSION`, start of the app scope, default data |
| `js/01_storage.js` ... `js/25_startup_pwa.js` | one file per area (storage, currencies, chat parser, budget, language, charts, backup, notifications, PIN, receipts, startup) |
