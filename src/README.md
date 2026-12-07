# JamNian source

Edit the files here, not `JamNian.html`. Then build:

```
node tools/build_app.js
```

The build pastes the parts into `src/app.html` where it says `<!-- @include path -->` and writes `JamNian.html`.
The result is still one page with one script, so the parts share one scope and must stay in the order listed in `app.html`.
If `JamNian.html` was edited by hand after the last build, the build stops instead of overwriting it.
`pwa_publish.cmd` builds first, so a publish always uses these files.

| Folder | What is in it |
|---|---|
| `app.html` | page head (libraries, Tailwind settings) and the order of all parts |
| `css/app.css` | all styles, including the dark theme |
| `html/` | the screens: PIN lock, header and setup wizard, Home, History, Plan, Reports, Settings, tab bar, pop-ups |
| `js/00_core.js` | `APP_VERSION`, start of the app scope, default data |
| `js/01_storage.js` ... `js/25_startup_pwa.js` | one file per area (storage, currencies, chat parser, budget, language, charts, backup, notifications, PIN, receipts, startup) |
