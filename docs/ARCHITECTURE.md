# JamNian architecture

JamNian is a Thai expense tracker that runs as a PWA (an installable web page). There is no backend and no account:
everything runs on the phone, and the data stays in the phone's browser storage. GitHub Pages only serves static files.

## What runs where

| Where | What |
|---|---|
| The phone (Safari on iPhone, Chrome on Android, added to the home screen) | The whole app: screens, data, calculation, encryption, Excel export, receipt reading (OCR). It works offline after the first visit. |
| GitHub Pages (`Jingjoja2006/jamnian`, branch `main`, "Deploy from a branch") | Serves `index.html`, `manifest.json`, `sw.js`, `icons/` and `vendor/`. Nothing else is published (`_config.yml` hides `JamNian.html`, `frontend`, `tools`, `docs`). |
| GitHub Actions | Runs all tests after each push and shows a tick or cross. It does not publish and is not a gate. |
| The developer's PC (`d:\JamNian`) | Editing, building, testing, and the local test gate in `pwa_publish.cmd`. |

The only network calls the app makes are the public holiday feed (`https://bot-holidays.kawin.dev`, read-only, optional) and its own files.
The Content-Security-Policy in the published page allows `'self'`, that feed, `data:` and `blob:`, and nothing else.

## Folder map

```
d:\JamNian\
  frontend\        everything that ships to the phone (source)
    app.html         page skeleton + the ordered list of parts (<!-- @include ... -->)
    css\app.css      all styles incl. dark theme
    html\            the screens as HTML fragments
    js\core\         data model and rules, no screens
    js\features\     screens and features
    icons\           app icons
    vendor\          third-party files (see below), published as vendor/
  tools\build\     build and publish scripts
  tools\tests\     every test + helpers
  docs\            these documents, docs\guide\ (user guide pages and pictures)
  JamNian.html     built output (one page), used by the tests and copied into pwa\
  pwa\             git clone of the website repo (generated; do not edit by hand, except .github\)
  backups\         the latest pre-change copy of JamNian.html
```

## The build: parts into one page

`node tools/build/build_app.js` reads `frontend/app.html` and replaces every line `<!-- @include path -->` with the file at `frontend/path`, unchanged.
The result is `JamNian.html`: one page with one big script inside one function scope. Because of that scope, the order of the includes matters
(a part may only use what earlier parts defined at load time), and `js/features/26_manual.js` is last because it closes the scope that `js/core/00_core.js` opens.
The build stops if `JamNian.html` was edited by hand after the last build (it compares with the hash in `frontend/.last_build`).

`js/core` has the parts without screens: `00_core` (version, default data, time helpers), `00b_vault` (PIN encryption), `00c_xp_engine` (level / EXP rules),
`01_storage` (load, save, migrate), `02_currency`, `04_chat_parser` (quick entry text). `js/features` has the screens and features.
`10_budget.js` is mostly rules but also has two small render functions, so it stays in `features`.

`node tools/build/build_css.js` compiles `frontend/vendor/tailwind.css` from the class names found in `app.html`, `html/` and `js/` (Tailwind 3.4.17, config in `tools/build/tailwind.config.js`).
`node tools/build/build_pwa.js` turns `JamNian.html` into the website folder `pwa\`: `index.html` (same page plus the CSP `<meta>` with the SHA-256 of each inline script),
`manifest.json`, `icons/`, a fresh copy of `vendor/`, and `sw.js`. `node tools/build/sync_repo.js` copies the source, tests and docs into `pwa\` so GitHub can run the tests.

## Data model

All state lives in one object, `state`, created by `createFreshDefaultState()` in `js/core/00_core.js` (`SCHEMA_VERSION` is 9).
Main fields:

| Field | Meaning |
|---|---|
| `transactions` | every entry: `id`, `date` (`YYYY-MM-DD`, local date), `note`, `amount`, `type` (`expense`, `income`, ...), `tagId`, `tagName`, `tagColor`, `currency`, account, optional `time` (`HH:MM`, entries logged today) or `period` (`m`/`n`/`e`, back-dated entries) |
| `tags`, `accounts`, `favorites`, `recurring` | categories, wallets (each with a currency), quick-entry favorites, monthly bills |
| `budget` | `amount`, `salaryAmount`, `mode` (`cycleDay`...), `startDay`, `startDate`, `endDate`, holiday rules for the pay cycle |
| `installments`, `debts`, `goals` | instalment plans, money lent / borrowed (category `debt`), savings goals |
| `currencies`, `fxRates`, `chartCurrency` | enabled currencies and the last rate per pair (`'USD>THB': 35.2`) |
| `xp` | level ledger (see `js/core/00c_xp_engine.js`; amounts only in `XP_RULES`) |
| `lang`, `theme`, `uiScale`, `dateEra`, `simpleMode`, `privacyMode`, `notifyPrefs` | display settings |
| `botHolidays*` | cached public holidays and sync status |
| `pinRecovery`, `quarantine`, `savedAt`, `everExported`, `schemaVersion` | security, safety and bookkeeping |

`01_storage.js` sanitises everything it loads (unknown or broken values are dropped or moved to `quarantine`) and migrates older `schemaVersion`s.

## Money rules

- Amounts are plain numbers rounded to 2 decimals (`round2`). One entry must be greater than 0 and at most 999,999,999.99 (`MAX_AMOUNT`, `isOkAmount`).
- Every wallet has a currency. Totals and charts are shown in THB, or in `chartCurrency`; an entry in another currency is converted with the stored rate (`02_currency.js`, `txThbValue` in `10_budget.js`).
  A transfer between wallets of different currencies stores the rate it used in `fxRates`.
- Dates are local dates parsed by `parseLocalDate` (never UTC), so results do not move with the phone's time zone.
- What counts as spending is decided in `10_budget.js` (`isSpendTx`, `isLivingExpense`, `isFixedExpense`, `isCycleIncome`, `isSavingsTx`).
  Debt entries (`isDebtTx`) move wallet balances but are in no total.
- The budget runs in cycles (pay day or custom dates, with weekend and holiday roll-back), not only calendar months.

## Storage, PIN and backup

- Saved in the browser: `localStorage` key `jamnian_v5_clean` (plain JSON when no PIN), plus an IndexedDB copy of the encrypted form. A safety snapshot is kept under `jamnian_safety_snapshot_v1`.
- With a PIN (`js/core/00b_vault.js`): the data is AES-GCM ciphertext under keys `jamnian_vault_v6` (localStorage) and `vault_state` (IndexedDB).
  A random data key locks the data; the PIN, stretched with PBKDF2-SHA256 (600,000 rounds), locks that data key. Changing the PIN only re-wraps the data key.
  There is no other way in: a forgotten PIN means clearing the phone data and restoring a backup file (which needs its own PIN).
- Backup is a file the user saves (`js/features/16_import_export_backup.js`), Excel export is `16b_excel_export.js`, CSV import is `16c_csv_import.js`.
  The app reminds the user to back up (`backupRemindDue`). Nothing is uploaded anywhere.

## PWA and service worker

`sw.js` is generated by `tools/build/build_pwa.js`. Its version is a hash of the page, the manifest and every file in `vendor/`, so each real change is a new version and phones offer "อัปเดต".
The worker precaches the page, icons, libraries and fonts (`CORE`). The receipt reader files (`vendor/tesseract/`, about 10 MB) are kept in a separate cache after first use.
`SECURITY_MIN_VERSION` in `00_core.js` (and `MIN_SAFE` in `sw.js`) makes phones below that version update by themselves after a security fix.
The page refuses to run inside another site's frame.

## Third-party files (`frontend/vendor/`)

Listed with version, source and SHA-256 in `frontend/vendor/VENDOR.md` (`tools/build/vendor_fetch.js` downloads and checks them; the `v159` part of `tools/tests/build.test.js` re-checks the hashes).

| File | Used for |
|---|---|
| `lucide.min.js` | icons |
| `chart.umd.min.js` | charts |
| `xlsx.bundle.js` | Excel export (xlsx-js-style) |
| `tesseract/` | receipt reader (Tesseract.js, wasm cores, Thai and English data), loaded on demand |
| `fonts.css`, `fonts/` | Plus Jakarta Sans, IBM Plex Sans Thai (local copies, no Google Fonts call) |
| `tailwind.css` | compiled styles (built from our own source, not downloaded) |

The page asks for these as `vendor/...` (the website URL). On the PC the files live in `frontend/vendor/`; `build_pwa.js` copies them to `pwa/vendor/`,
and `tools/tests/pw_fast.js` serves them to tests that open `JamNian.html` straight from disk.
