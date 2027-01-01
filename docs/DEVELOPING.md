# Developing JamNian

Work from `d:\JamNian`. Read `docs/ARCHITECTURE.md` first for the layout.

## The loop

1. Back up: copy the built `JamNian.html` to `backups\JamNian.roundNN.bak` and delete the older `.bak` (only the newest is kept; every published version is also in the git history of `pwa\`).
2. Raise `APP_VERSION` in `frontend/js/core/00_core.js` by 1 for any change that users get (1.NN, currently 2.0).
3. Edit files in `frontend\`. Never edit `JamNian.html`: the build refuses to overwrite a hand-edited file.
4. Build: `node tools/build/build_app.js` (and `node tools/build/build_css.js` if you used a new Tailwind class).
5. Add or adjust tests in `tools/tests/` (see `docs/TESTING.md`) and run them against the built `JamNian.html`.
6. Publish: run `pwa_publish.cmd` (double-click, or `pwa_publish.cmd auto` from a script). It builds, copies into `pwa\`, runs `quick_check.js`, and only if everything passes it commits and pushes.
   GitHub Pages serves the new version in 1-3 minutes; on the phone the user taps "อัปเดต".
   Never force push and never rewrite history; to undo a version use `git revert` inside `pwa\`.
7. `pwa_login.cmd` fixes a missing GitHub login; `pwa_setup.cmd` links a fresh `pwa\` folder to the repository (one time).

Long commands (publish, full test runs) should run in their own window with output written to a log file, not inside an editor terminal that may hang.
Temporary scripts and logs go to `%TEMP%`, not into the project.

## Where things go

- A screen: HTML in `frontend/html/NN_name.html`, code in `frontend/js/features/`. A rule with no screen (data, money, storage): `frontend/js/core/`.
- A new part needs a line `<!-- @include js/features/NN_name.js -->` in `frontend/app.html` at the right place. Order matters (one shared script scope; the last part closes it).
  The `v150` part of `tools/tests/build.test.js` checks that every file is listed once and exists.
- Buttons have no inline `onclick` (the Content-Security-Policy blocks it). Use `data-action="functionName"` and optional `data-arg="text"`;
  one listener in `js/features/25_startup_pwa.js` calls `window.functionName(arg)`.
- Tailwind classes must be whole words in the source (no `'bg-' + colour`), or the build cannot find them. The `v162` part of `tools/tests/build.test.js` fails if a class used in the source has no CSS rule.
- Third-party files: change `tools/build/vendor_fetch.js`, run it, run `build_css.js` if needed. Never hand-edit files in `frontend/vendor/`.

## Conventions

- **Texts**: the app is Thai and English. Every user-visible text needs both (`13_language.js` holds the English translation table and helpers);
  a Thai sentence without an English pair fails the English-mode tests (the `v170` part of `ui.test.js`, the `language.test.js` suite, `e2e_lang.js`).
- **Manual**: the in-app manual (`js/features/26_manual.js`) has a Thai and an English version. Change both when behaviour changes.
- **UI rules**: text on one line where the layout shows one line (no wrapping of buttons, tabs, amounts); Thai line-height at least 1.6 so tone marks are not cut;
  touch targets at least 44 x 44 px; every screen must work in dark mode and at all three text scales (`uiScale`).
  `e2e_layout.js` and `e2e_dark.js` check these on real browsers.
- **Version rule**: each published change raises `APP_VERSION`; the backup file carries the same number. Raise `SECURITY_MIN_VERSION` only for security fixes (it forces phones to update by themselves).
- **Money and dates**: use `round2`, `isOkAmount`, `parseLocalDate` (see ARCHITECTURE). Never parse a `YYYY-MM-DD` with `new Date(str)` (that is UTC).
- **No new network calls.** The CSP allows only the site itself and the holiday feed.
- **Tidy project**: no copies of old versions (git has them), no loose scripts in the project folders.

## Commands

| Command | What it does |
|---|---|
| `node tools/build/build_app.js` | `frontend/` into `JamNian.html` (`--check` only compares, `--force` overwrites a hand edit) |
| `node tools/build/build_css.js` | compile `frontend/vendor/tailwind.css` |
| `node tools/build/build_pwa.js` | `JamNian.html` into `pwa\` (page with CSP, manifest, icons, vendor, `sw.js`) |
| `node tools/build/sync_repo.js` | copy source, tests and docs into `pwa\` |
| `node tools/build/vendor_fetch.js` | download third-party files, check hashes, write `VENDOR.md` |
| `node tools/build/make_icons.js` | make the app icons in `frontend/icons/` |
| `node tools/build/verify_live.js` | after a push: check the live site and the GitHub test result |
| `guide_png.cmd` | make `docs/guide/JamNian_guide*.png` from the guide pages |

Test libraries (jsdom, playwright, tailwindcss, postcss) are in `d:\JamNian\node_modules`. Reinstall all of them in one command, because `npm install --no-save` removes packages it is not told about:
`npm.cmd install --no-save --no-package-lock jsdom@31.0.1 playwright@1.65.1 tailwindcss@3.4.17 postcss@8`

## Never roll back the data format

The data format only grows. Every release since 2.0 reads old data, but an old build does not know the newer fields: its sanitizers in `01_storage.js` drop `debts`, `fxRates`, `toAmount`/`toCurrency` on transfers, `recurring.type` and `tag.budget` on the first load and save. After that the money is wrong without any error (the destination wallet of a cross-currency transfer loses the whole sent amount, a recurring income turns into a monthly bill, every debt disappears).

So a bad release is never undone by putting old code back:

- Undo a publish with `git revert` as a NEW commit that keeps the newer `01_storage.js` sanitizers (and every other code that reads the newer fields), then fix forward.
- The same goes for a phone that restores a backup made by a newer app: a backup carries `appVersion` and `build` (the id of the build that wrote it), so compare those two fields when you investigate a report.
- A new field always gets its sanitizer in the same release as the code that writes it, and the old fields keep their meaning.
