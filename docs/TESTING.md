# Testing JamNian

All tests are plain Node scripts in `tools/tests/`. Each prints `ok` / `FAIL` lines and ends with `N passed, M failed`; exit code 0 means all passed.
They run against the built `JamNian.html` in the project root, so build first (`node tools/build/build_app.js`). Tests that check the website folder also need `node tools/build/build_pwa.js`.
The libraries (jsdom, playwright) come from `d:\JamNian\node_modules`; Node finds them from `tools/tests/` on its own.

## Kinds of tests

| Kind | Files | How |
|---|---|---|
| App tests in jsdom (fast, no browser), grouped by area | `money.test.js`, `wallets.test.js`, `entries.test.js`, `plan.test.js`, `backup.test.js`, `pin_privacy.test.js`, `notify_holidays.test.js`, `language.test.js`, `ui.test.js`, `build.test.js` (the header of each file lists what it covers) | `harness.js` loads `JamNian.html` into jsdom with a fake clock, storage and download hooks, then the test drives the page functions. `suite.js` runs a suite's parts one after another (see below) |
| Random steps | `fuzz.js` (`node fuzz.js 1` = seed 1 only) | random entries, edits, restores; checks the totals after each step |
| Source and build checks | `build.test.js` (parts `v150`: frontend parts match the built page, `v159`: no third-party scripts, CSP, vendor hashes, `v162`: every class used has a CSS rule), plus parts `v157` (in `backup`) and `v170` (in `ui`) | read the files in `frontend/`, `vendor/`, `pwa/` |
| Browser tests (Playwright, real WebKit and Edge) | `e2e.js`, `e2e_dates`, `e2e_layout`, `e2e_dark`, `e2e_lang`, `e2e_pinpersist`, `e2e_privacy`, `e2e_r36`, `e2e_retention`, `e2e_stats`, `e2e_sticky`, `e2e_pwa`, `e2e_csp` | run as `node tools/tests/e2e_layout.js webkit` (or `edge`). They load `pw_fast.js`. On the PC it opens `JamNian.html` from a small local server (`http://127.0.0.2:port`) that also serves `vendor/` from `frontend/vendor/`, because the page asks for `vendor/...` next to itself |
| Fixtures | `kawin.json` (saved copy of the holiday feed) | read by the `holidays` and `v165` parts of `notify_holidays.test.js` |

`e2e_pwa.js` and `e2e_csp.js` serve the built `pwa\` folder and check the service worker, offline use, updates and that no policy violation or outside request happens.
Browser tests write screenshots (`*.png`), downloaded files and `z_layout_*.txt` into `tools/tests/`; they are not part of the source.

## Suites and parts (`suite.js`)

Before 2.0 every app test was its own file, named after the version or round that added it (`v142.js` ... `v200r.js`, `round23.js` ... `round42.js`, `smoke.js`, ...).
They are now parts of the area suites: each part is one old test body, unchanged, inside `async function part_NAME() { ... }`, so it keeps its own variables and counters.
The part name is the old file name (the `v180` part was `v180.js`).

- `node tools/tests/money.test.js` runs all parts; `node tools/tests/money.test.js v200f` runs one part; `node tools/tests/money.test.js 1/2` runs share 1 of 2.
  Shares are dealt out by each part's `weight` (its seconds when run alone), so the shares take about the same time. `quick_check.js` uses shares for the big suites.
- A part ends when its function returns. Its `process.exit(code)` only records the code. A part fails when the code is not 0, when it throws or leaves an
  unhandled rejection, or when it prints no `N passed, M failed` line. The next part still runs.
- Between parts `suite.js` closes every app window the part opened (`harness.closeAll()`), so no timers pile up.
- Each part prints its own lines and `-- part NAME: ok, N passed, M failed (s)`. The last line is `suite NAME: P parts, N passed, M failed`; exit code 1 if any part failed.

## quick_check.js and ci_run.js

| | `quick_check.js` | `ci_run.js` |
|---|---|---|
| Used by | `pwa_publish.cmd` (the gate before upload) | GitHub Actions (report after push), also works on the PC |
| Scope | every app suite (the big ones as 2 shares side by side), fuzz (3 seeds side by side), plus WebKit: csp, layout (5 parts), e2e, dates, pwa | every test, both WebKit and Edge (Chromium on GitHub) |
| Runs | many at once (by CPU count), slow ones first, about 2-3 minutes on 16 cores | fewer at once, about 7 minutes |
| On failure | runs the failed test once more; a pass on the 2nd try is noted in `quick_results.txt` | same; the second result counts, results in `ci_results.txt` |
| Build step | none (the publish script builds first) | runs `tools/build/build_pwa.js` first |

Run from `d:\JamNian`: `node tools/tests/quick_check.js` or `node tools/tests/ci_run.js`. Each takes minutes: start them in their own window with output to a log file, for example
`Start-Process cmd.exe -ArgumentList '/c','(node tools\tests\quick_check.js) > "%TEMP%\q.log" 2>&1' -WorkingDirectory 'd:\JamNian' -WindowStyle Minimized`, and read the log.
`ci_run.js` starts Edge (`channel: 'msedge'`); on a PC without Edge the Edge runs fail before they test anything.

## Adding a test

1. App test: add a part to the suite of its area. Write `async function part_NAME() { ... }` above the `runSuite(...)` call at the end of the file and add
   `{ name: 'NAME', run: part_NAME, weight: SECONDS }` to its list. Copy the inside of a recent part (`v200` in `ui.test.js`): requires, `pass`/`failN`/`ok`,
   `await (async () => { ... })();`. Find the app with `path.join(__dirname, '..', '..', 'JamNian.html')` and the source with `path.join(ROOT, 'frontend', ...)`.
   A new area can get a new `NAME.test.js` file; list it in `tools/tests/quick_check.js` and `tools/tests/ci_run.js` (`UNIT`).
   Browser test: a new `e2e_name.js` (copy `e2e_dark.js`), listed in both files (`BROWSER`).
2. End each part with `console.log(... passed, ... failed)` and `process.exit(failN ? 1 : 0)`.
3. Slow tests go near the front of the `quick_check.js` lists. `tools/build/sync_repo.js` reads the `ci_run.js` list to decide which tests are copied to the
   GitHub repository, so a test file missing there does not run on GitHub.
4. Wait for results instead of fixed pauses (see the `smoke` part of `entries.test.js`, or `until` in `harness.js`), or the test fails on a busy machine.
5. Keep absolute paths out of new code where you can; the few `'d:/JamNian/...'` strings that exist are rewritten on GitHub by `tools/build/ci_paths.js`.
