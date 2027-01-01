# JamNian frontend

Everything that ships to the phone. Edit the files here, not `JamNian.html`. Then build (from `d:\JamNian`):

```
node tools/build/build_app.js
```

The build pastes the parts into `frontend/app.html` where it says `<!-- @include path -->` and writes `JamNian.html` (in the project root).
The result is still one page with one script, so the parts share one scope and must stay in the order listed in `app.html`.
If `JamNian.html` was edited by hand after the last build, the build stops instead of overwriting it.
More in `docs/DEVELOPING.md` (how to change the app) and `docs/ARCHITECTURE.md` (how it works).

Since 1.59 buttons have no inline `onclick` (the published page has a Content-Security-Policy that blocks inline event attributes).
Write `data-action="functionName"` (and optionally `data-arg="text"`) instead: one listener in `js/features/25_startup_pwa.js` calls `window.functionName(arg)`.
Tailwind classes are found by scanning `app.html`, `html\` and `js\` for whole class names, so never build a class from pieces (`'bg-' + colour`); `node tools/build/build_css.js` rebuilds `vendor/tailwind.css`.
`pwa_publish.cmd` builds first, so a publish always uses these files.

| Folder | What is in it |
|---|---|
| `app.html` | page head (libraries from `vendor/`, compiled Tailwind link) and the order of all parts |
| `css/app.css` | all styles, including the dark theme |
| `html/` | the screens: PIN lock, header and setup wizard, Home, History, Plan, Reports, Settings, tab bar, pop-ups |
| `icons/` | app icons (made once by `tools/build/make_icons.js`) |
| `vendor/` | (1.59) the libraries (lucide, chart.js, xlsx-js-style: `node tools/build/vendor_fetch.js`, hashes in `VENDOR.md`), the fonts, the receipt reader (Tesseract) and `tailwind.css` (`node tools/build/build_css.js`, theme in `tools/build/tailwind.config.js`). The page loads no script from another site. On the website this folder is published as `vendor/` |
| `js/core/` | the data model and the rules, no screens (see below) |
| `js/features/` | the screens and features, one file per area |

The number at the start of a file name is its place in the build order across both folders (`00..26`); the `b`/`c` files sit right after their number.

## js/core (no screens)

| File | What is in it |
|---|---|
| `00_core.js` | `APP_VERSION`, start of the app scope (one function that `js/features/26_manual.js` closes), default data, time-of-day helpers |
| `00b_vault.js` | the PIN vault (encryption of the saved data) |
| `00c_xp_engine.js` | (2.0) level / EXP engine: formula, ledger, rules, level path. EXP amounts live only in `XP_RULES`. Sits before `01_storage.js` because loading data uses it |
| `01_storage.js` | saving and loading the data (localStorage) |
| `02_currency.js` | currencies and exchange rates |
| `04_chat_parser.js` | the quick-entry text parser ("coffee 65") |

## js/features (screens and features)

`03_dom_holidays_data.js` (element lookups and holiday data), `05_favorites` .. `26_manual`: one file per area (favorites, Plan lists, installments, holidays, savings entry, tag picker, budget, tags and accounts, salary plan, language, charts and tables, edit pop-up, import / export / backup, Excel export, CSV import, restore and delete, notifications, reset wizard, display and theme, goals, privacy and PIN, level screens, settings and reports, receipts, startup and PWA, manual).

- `10_budget.js` sits here although it is mostly rules (account balances, what counts as spending, `isDebtTx`): it also has two small render functions (`renderAccountBalances`, `renderNextCyclePreview`), so it is not pure core.
- `22b_xp_ui.js`: (2.0) the level screens (header row, level sheet, level-up pop-up, share card).
- `07b_debts.js`: (2.0) Plan → หนี้ยืม (money lent / borrowed, repayments) and หารบิล (split a bill). Its entries use the built-in category `debt` (`isDebtTx` in `10_budget.js`): they move wallet balances but are in no total.
- `11b_credit_card.js`: (2.0) credit-card wallets (kind `credit`): `cardInfo` (owed / overpaid, installments left, limit left), the Home card rows, the card settings panel, the "💳 ชำระบัตร" pop-up (a transfer into the card) and the due-day reminders (`carddue`). The money-style questions ("เลือกแบบการใช้เงินของฉัน") are in `11_tags_accounts.js`.
- `26_manual.js`: (1.81) the user manual shown in the app (Settings → คู่มือการใช้งาน), Thai and English; it is the last part and closes the app scope.
