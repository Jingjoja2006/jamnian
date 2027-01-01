      // --- 🎯 BUDGET ENGINE & VAULT SNAPSHOT ALERTS ---
      const NON_LIVING_DEFAULT_TAGS = ['bills', 'savings', 'family', 'installment'];

      // A category counts toward the living ("งบไลฟ์สไตล์") budget unless the user switched it off
      // (default: bills, savings and family do not count).
      function tagCountsInLiving(tagId) {
        const tag = state.tags.find(t => t.id === tagId);
        if (tag && typeof tag.inLiving === 'boolean') return tag.inLiving;
        return !NON_LIVING_DEFAULT_TAGS.includes(tagId);
      }

      // A lifestyle expense moves to "bills" only when its note says it is a bill: the app's own "[บิลรายเดือน] …",
      // or a note that starts with บิล / ค่าบิล / จ่ายบิล ("บิลค่าไฟ"). "ข้าว (เก็บบิล)" or "บิลเลียด" stay lifestyle.
      function hasBillNote(t) {
        const n = String(t.note || '').trim().toLowerCase();
        return /^\[บิลรายเดือน\]/.test(n) || /^(ค่า|จ่าย)?บิล(?!เลียด)/.test(n);
      }

      // 2.0: account kinds. 'spend' (default: cash, salary account) or 'savings' (a place to keep money aside).
      // Money in a savings account is not "money left" of the pay cycle: income put straight into it and spending
      // from it are not counted on the salary card, the lifestyle budget or "ใช้ได้วันนี้"; moving money into it
      // counts as savings, taking money out of it lowers this cycle's savings.
      // Kinds: 'spend' 💵 (default) • 'hold' 🅿️ this cycle's money parked before use (counted like spend: moving money
      // between spend and hold changes nothing) • 'savings' 🐷 and 'invest' 📈 (money kept aside: not "money left").
      const ACCOUNT_KINDS = {
        spend: { icon: '💵', th: 'ใช้จ่าย', en: 'Spending', thLong: 'บัญชีใช้จ่าย', enLong: 'Spending account' },
        hold: { icon: '🅿️', th: 'พักเงิน', en: 'Holding', thLong: 'บัญชีพักเงิน', enLong: 'Holding account' },
        savings: { icon: '🐷', th: 'เงินออม', en: 'Savings', thLong: 'บัญชีเงินออม', enLong: 'Savings account' },
        invest: { icon: '📈', th: 'ลงทุน', en: 'Investment', thLong: 'บัญชีลงทุน', enLong: 'Investment account' },
        // 2.0: a credit card: swiping = an ordinary expense from the card (counts like a spending wallet);
        // paying the card = a transfer bank → card (not income, not spending, not savings). Its balance is minus what is owed.
        credit: { icon: '💳', th: 'บัตรเครดิต', en: 'Credit card', thLong: 'บัตรเครดิต', enLong: 'Credit card' }
      };
      // (no use of ACCOUNT_KINDS here: this can run while the data loads, before that table exists)
      function accountKindOf(id) {
        const a = (state.accounts || []).find(x => x.id === id);
        return a && (a.kind === 'hold' || a.kind === 'savings' || a.kind === 'invest' || a.kind === 'credit') ? a.kind : 'spend';
      }
      function isSavingsAccount(id) {
        const k = accountKindOf(id);
        return k === 'savings' || k === 'invest';
      }
      // 2.0: a wallet as shown in lists and pickers: the type icon + the name (English name for the default wallet).
      // A name that already starts with an emoji (e.g. "💵 บัญชีหลัก (เงินสด)") is shown as it is, so no icon twice.
      const WALLET_EMOJI_START = /^\s*(?:\p{Extended_Pictographic}|\p{Regional_Indicator})/u;
      function walletLabel(acc) {
        if (!acc) return '';
        const n = walletNameOut(acc.name);
        if (WALLET_EMOJI_START.test(n)) return n;
        const k = ACCOUNT_KINDS[accountKindOf(acc.id)] || ACCOUNT_KINDS.spend;
        return k.icon + ' ' + n;
      }
      // 2.0: the default wallet (Settings → ⭐ ตั้งเป็นกระเป๋าหลัก); old data without one uses the first wallet
      function defaultAccount() {
        const accs = state.accounts || [];
        return accs.find(a => a.id === state.defaultAccountId) || accs[0] || null;
      }
      function defaultAccountId() {
        const a = defaultAccount();
        return a ? a.id : '';
      }
      // a wallet <select> after its options were rebuilt: keeps the choice that is still there, else the default wallet
      function keepOrDefaultWallet(sel, current) {
        if (!sel) return;
        if (current && [...sel.options].some(o => o.value === current)) sel.value = current;
        else if ([...sel.options].some(o => o.value === defaultAccountId())) sel.value = defaultAccountId();
      }
      // an account's money now: the starting amount ("ยอดยกมา") + its entries up to today, in its own currency
      // how much one entry changes an account's money (0 for another currency or another account)
      // 2.0: a transfer between wallets of different currencies keeps both sides: amount / currency is what left the
      // source wallet, toAmount / toCurrency what reached the destination (only when the currencies differ)
      function isFxTransfer(t) {
        return !!t && t.type === 'transfer' && Number(t.toAmount) > 0 && !!t.toCurrency &&
          normalizeCurrencyCode(t.toCurrency) !== normalizeCurrencyCode(t.currency);
      }
      // the destination side of a transfer: { amount, currency }
      function txToSide(t) {
        return isFxTransfer(t) ? { amount: Number(t.toAmount), currency: normalizeCurrencyCode(t.toCurrency) }
          : { amount: Number(t.amount) || 0, currency: normalizeCurrencyCode(t.currency) };
      }
      // "100.00 USD ➔ 3,520.00 THB" for a cross-currency transfer, else the amount as usual
      function txAmountText(t) {
        const src = formatValueByCurrency(t.amount, t.currency);
        if (!isFxTransfer(t)) return src;
        const to = txToSide(t);
        return src + ' ➔ ' + formatValueByCurrency(to.amount, to.currency);
      }
      // Savings in baht (salary card, goals, cycle summary) use the side of the entry that is in baht:
      // the amount when the entry is in THB, the received amount for a transfer from another currency into baht,
      // 0 when neither side is baht.
      function txThbValue(t) {
        if (normalizeCurrencyCode(t.currency) === 'THB') return Number(t.amount) || 0;
        if (isFxTransfer(t) && normalizeCurrencyCode(t.toCurrency) === 'THB') return Number(t.toAmount) || 0;
        return 0;
      }
      function txTouchesTHB(t) {
        return normalizeCurrencyCode(t.currency) === 'THB' || (isFxTransfer(t) && normalizeCurrencyCode(t.toCurrency) === 'THB');
      }
      function sumThb(list) {
        return round2(list.reduce((s, t) => s + txThbValue(t), 0));
      }
      // History / Reports totals group entries by currency. A cross-currency transfer counts in the currency of the
      // wallet being looked at (walletId), otherwise in baht when one side is baht (like the salary card), else the source side.
      function txMoneySide(t, walletId) {
        if (!isFxTransfer(t)) return { amount: Number(t.amount) || 0, currency: normalizeCurrencyCode(t.currency) };
        const src = { amount: Number(t.amount) || 0, currency: normalizeCurrencyCode(t.currency) };
        if (walletId && walletId !== 'all') return t.toAccountId === walletId && t.accountId !== walletId ? txToSide(t) : src;
        return src.currency !== 'THB' && normalizeCurrencyCode(t.toCurrency) === 'THB' ? txToSide(t) : src;
      }
      function txBalanceEffect(t, acc) {
        if (!t || !acc) return 0;
        const cur = normalizeCurrencyCode(acc.currency);
        const srcSame = normalizeCurrencyCode(t.currency) === cur;
        const a = Number(t.amount) || 0;
        let s = 0;
        if (t.type === 'income' && t.accountId === acc.id) { if (srcSame) s += a; }
        else if (t.type === 'expense' && t.accountId === acc.id) { if (srcSame) s -= a; }
        else if (t.type === 'transfer') {
          if (t.toAccountId === acc.id) { const to = txToSide(t); if (to.currency === cur) s += to.amount; }
          if (t.accountId === acc.id && srcSame) s -= a;
        }
        return s;
      }
      function accountBalance(acc) {
        if (!acc) return 0;
        let s = Number(acc.opening) || 0;
        (state.transactions || []).forEach(t => { if (t.date <= todayStr) s += txBalanceEffect(t, acc); });
        return round2(s);
      }
      // 2.0: entries that leave the app (delete old data) move their effect into the opening amount, so balances stay
      function foldIntoOpening(removed) {
        (state.accounts || []).forEach(acc => {
          const d = (removed || []).reduce((s, t) => s + (t.date <= todayStr ? txBalanceEffect(t, acc) : 0), 0);
          if (d) acc.opening = round2((Number(acc.opening) || 0) + d);
        });
      }
      // THB money in the accounts of the given kinds
      function kindBalanceTHB(kinds) {
        return round2((state.accounts || []).filter(a => kinds.indexOf(accountKindOf(a.id)) !== -1 && normalizeCurrencyCode(a.currency) === 'THB')
          .reduce((s, a) => s + accountBalance(a), 0));
      }

      // 2.0: an entry of the built-in category "debt" (money lent / borrowed and paid back): moves a wallet, is in no total
      function isDebtTx(t) {
        return !!t && t.tagId === 'debt';
      }

      function isSavingsTx(t) {
        return (t.type === 'transfer' && (t.tagId === 'savings' || String(t.tagName).includes('🐷') ||
                 (isSavingsAccount(t.toAccountId) && !isSavingsAccount(t.accountId)))) ||
               (t.type === 'expense' && t.tagId === 'savings');
      }
      // money taken out of a savings account into a spending one
      function isSavingsWithdraw(t) {
        return t.type === 'transfer' && isSavingsAccount(t.accountId) && !!t.toAccountId && !isSavingsAccount(t.toAccountId);
      }
      // 2.0: Settings → budget: the NEXT cycle (first and last day, length, and whether its payday moved), to plan a month ahead
      function renderNextCyclePreview(win) {
        const el = document.getElementById('budgetNextCycleText');
        const box = document.getElementById('budgetNextCycleBox');
        if (!el || !box) return;
        if (state.budget.mode === 'customRange' || !win || !win.nextStart) { box.style.display = 'none'; return; }
        const nx = getBudgetDateWindow(win.nextStart);
        const days = daysBetweenStr(nx.start, nx.end) + 1;
        let t = tr(`รอบถัดไป: ${fmtDateWd(nx.start)} ➔ ${fmtDateWd(nx.end)} (${days} วัน)`, `Next cycle: ${fmtDateWd(nx.start)} ➔ ${fmtDateWd(nx.end)} (${days} days)`);
        if (state.budget.weekendRollback !== false && nx.startShiftReason) {
          let why = isEn() ? holidayNameEn(nx.startShiftReason) : nx.startShiftReason;
          if (isEn() && /[ก-๛]/.test(why)) why = 'a holiday';
          t += tr(` • เงินเดือนออกเร็วขึ้น: เลื่อนจากวันที่ ${nx.targetDay} เพราะติด${why}`, ` • payday moves earlier: day ${nx.targetDay} is ${why}`);
        } else {
          t += tr(' • ตรงวันทำการ ไม่เลื่อน', ' • a working day, not moved');
        }
        el.textContent = t;
        box.style.display = '';
      }
      // 2.0: "💼 ยอดรวมบัญชี" under the salary card: every wallet's money now (opening amount + entries), in two groups:
      // the money you can use (spending + holding) with its total, and savings / investment, kept apart and never added in.
      // Wallets in other currencies are listed but not added to the baht totals.
      var accountBalancesOpen = true;
      function renderAccountBalances() {
        const box = document.getElementById('accountBalancesBox');
        const list = document.getElementById('accountBalancesList');
        if (!box || !list) return;
        const accs = state.accounts || [];
        box.style.display = accs.length >= 2 ? '' : 'none';
        const tg = document.getElementById('accountBalancesToggle');
        if (tg) tg.setAttribute('aria-expanded', String(accountBalancesOpen));
        const ch = document.getElementById('accountBalancesChevron');
        if (ch) ch.textContent = accountBalancesOpen ? '▴' : '▾';
        list.style.display = accountBalancesOpen ? '' : 'none';
        if (!accountBalancesOpen) return;
        const row = a => {
          const k = ACCOUNT_KINDS[accountKindOf(a.id)];
          const bal = accountBalance(a);
          // 2.0: the whole row is a button: tap = this wallet's income / spending for this cycle (openWalletCycle)
          return `<button type="button" data-wallet-row="${escapeHtml(a.id)}" aria-label="${escapeHtml(tr('ดูรับ–จ่ายของ ', 'Show income and spending of ') + walletLabel(a))}" class="w-full text-left flex items-center justify-between gap-2 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 min-h-[44px] text-sm cursor-pointer active:scale-[0.99] transition">
            <span class="min-w-0 flex-1 truncate font-bold text-obsidian" title="${escapeHtml(tr(k.th, k.en))}">${escapeHtml(walletLabel(a))}</span>
            <span class="fit-amt shrink-0 font-bold tabular-nums ${bal < 0 ? 'text-rose-600' : 'text-obsidian'}">${escapeHtml(formatValueByCurrency(bal, a.currency))}</span>
            <span class="text-gold-deep font-bold shrink-0" aria-hidden="true">›</span></button>`;
        };
        const total = (label, kinds, tone) => {
          const t = kindBalanceTHB(kinds);
          return `<div class="flex items-center justify-between gap-2 ${tone} rounded-xl px-3 py-2 text-sm font-bold">
            <span class="min-w-0">${escapeHtml(label)}</span><span class="fit-amt shrink-0 tabular-nums">${escapeHtml(formatValueByCurrency(t, 'THB'))}</span></div>`;
        };
        const usable = accs.filter(a => { const k = accountKindOf(a.id); return k === 'spend' || k === 'hold'; });
        const kept = accs.filter(a => { const k = accountKindOf(a.id); return k === 'savings' || k === 'invest'; });
        const hasTHBusable = usable.some(a => normalizeCurrencyCode(a.currency) === 'THB');
        const hasTHBkept = kept.some(a => normalizeCurrencyCode(a.currency) === 'THB');
        let h = '';
        if (usable.length) {
          h += usable.map(row).join('');
          if (hasTHBusable && usable.length > 1) h += total(tr('💵 รวมเงินที่ใช้ได้ (บาท)', '💵 Total you can use (THB)'), ['spend', 'hold'], 'bg-gold-tint border border-gold-border text-obsidian');
        }
        if (kept.length) {
          h += `<p class="text-xs font-bold text-neutral-600 pt-1">${escapeHtml(tr('แยกต่างหาก ไม่รวมในยอดใช้ได้', 'Kept apart, not in the total you can use'))}</p>`;
          h += kept.map(row).join('');
          if (hasTHBkept && kept.length > 1) h += total(tr('🐷 รวมเงินออมและลงทุน (บาท)', '🐷 Total savings and investments (THB)'), ['savings', 'invest'], 'bg-neutral-100 border border-neutral-200 text-obsidian');
        }
        // 2.0: credit cards in their own group (what is owed, the limit left), in no total
        const cards = accs.filter(a => accountKindOf(a.id) === 'credit');
        if (cards.length) {
          h += `<p class="text-xs font-bold text-neutral-600 pt-1">${escapeHtml(tr('💳 บัตรเครดิต (ไม่รวมในยอดใช้ได้)', '💳 Credit cards (not in the total you can use)'))}</p>`;
          h += cards.map(cardBalanceRowHtml).join('');
        }
        h += `<button type="button" data-action="openSettingsSection" data-arg="accounts" class="w-full text-left text-xs text-gold-deep font-bold min-h-[44px] cursor-pointer">${escapeHtml(tr('ยอดไม่ตรงกับธนาคาร? 🏦 ปรับยอดให้ตรงที่ ตั้งค่า ›', 'Not the same as the bank? 🏦 Match it in Settings ›'))}</button>`;
        list.innerHTML = h;
      }
      (function wireAccountBalances() {
        const tg = document.getElementById('accountBalancesToggle');
        if (tg) tg.addEventListener('click', () => { accountBalancesOpen = !accountBalancesOpen; renderAccountBalances(); });
        const list = document.getElementById('accountBalancesList');
        if (list) {
          list.addEventListener('click', e => {
            const b = e.target.closest('[data-card-pay]');
            if (b) { openCardPay(b.getAttribute('data-card-pay')); return; } // the pay button keeps its own action: no navigation
            const r = e.target.closest('[data-wallet-row]');
            if (r) openWalletCycle(r.getAttribute('data-wallet-row'));
          });
          list.addEventListener('keydown', e => {
            const r = e.target.closest('[data-wallet-row]');
            // a real <button> answers Enter / Space itself; only the card's div[role=button] needs this
            if (r && r.tagName !== 'BUTTON' && e.target === r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openWalletCycle(r.getAttribute('data-wallet-row')); }
          });
        }
      })();
      // the parts of the pay cycle (salary card): income and savings without the savings accounts' own money
      function isCycleIncome(t) {
        return t.type === 'income' && !isDebtTx(t) && !isSavingsAccount(t.accountId);
      }
      function isCycleSavingsIn(t) {
        return isSavingsTx(t) && !isSavingsAccount(t.accountId);
      }
      // in baht: each entry counts with its baht side (txThbValue), so pass entries filtered with txTouchesTHB
      function cycleSavingsTotal(txs) {
        return round2(sumThb(txs.filter(isCycleSavingsIn)) - sumThb(txs.filter(isSavingsWithdraw)));
      }

      // 2.0: which total an entry goes to in History and Reports, the same way as the salary card:
      // money in / out of savings and investment wallets stays out, taking money out of savings lowers savings.
      // Looking at one wallet only (walletView) every entry of that wallet counts as it is.
      function txMoneyBucket(t, walletView) {
        if (isDebtTx(t)) return null; // 2.0: money lent / borrowed is in no total (it still moves the wallet balance)
        if (walletView) {
          if (isSavingsTx(t)) return { k: 'savings', s: 1 };
          if (t.type === 'income') return { k: 'income', s: 1 };
          if (t.type === 'expense') return { k: 'expense', s: 1 };
          return null;
        }
        if (isCycleSavingsIn(t)) return { k: 'savings', s: 1 };
        if (isSavingsWithdraw(t)) return { k: 'savings', s: -1 };
        if (isCycleIncome(t)) return { k: 'income', s: 1 };
        if (t.type === 'expense' && !isSavingsTx(t) && !isSavingsAccount(t.accountId)) return { k: 'expense', s: 1 };
        return null;
      }

      // 1.68: one meaning of "รายจ่าย" everywhere: expenses without savings (savings is shown on its own)
      function isSpendTx(t) {
        return t.type === 'expense' && !isDebtTx(t) && !isSavingsTx(t);
      }

      function isLivingExpense(t) {
        return t.type === 'expense' && !isDebtTx(t) && t.tagId !== 'savings' && !isSavingsAccount(t.accountId) && tagCountsInLiving(t.tagId) && !hasBillNote(t);
      }

      function isFixedExpense(t) {
        return t.type === 'expense' && !isDebtTx(t) && t.tagId !== 'savings' && !isSavingsAccount(t.accountId) && !isLivingExpense(t);
      }

      function getBackupDueInfo() {
        const unsaved = Number(state.unsavedChangesCount) || 0;
        const daysSinceExport = isDateStr(state.lastVaultExportDate)
          ? Math.max(0, daysBetweenStr(state.lastVaultExportDate, todayStr))
          : 0;
        return {
          unsaved,
          daysSinceExport,
          isQuarterlyDue: daysSinceExport >= 30 && state.transactions.length > 0,
          hasAccumulatedChanges: unsaved >= 50
        };
      }

      function getLivingSpentTHB(windowInfo) {
        return sumAmounts(state.transactions.filter(t =>
          t.date >= windowInfo.start && t.date <= windowInfo.end &&
          normalizeCurrencyCode(t.currency) === 'THB' && isLivingExpense(t)
        ));
      }

      // 1.47: a part as a whole-number share of income. null = no income to compare with (then nothing is shown).
      // With "hide amounts" on the share is hidden too: a share plus one amount would give the other amounts away.
      function pctOfIncome(part, income) {
        if (!(Number(income) > 0)) return null;
        return Math.round((Number(part) || 0) / income * 100);
      }
      function pctText(p) {
        if (p === null || p === undefined) return '';
        return (typeof isPrivacyOn === 'function' && isPrivacyOn()) ? '••%' : p + '%';
      }
      // fixed costs (bills + installments) as a share of the salary. Levels from a Thai bank's guide on monthly
      // debt payments: up to 42% fine • 43-49% getting beyond your means • 50% or more danger
      function burdenLevel(p) {
        if (p === null) return null;
        // short words so the level stays on the same line as "ภาระประจำ = 46% ของเงินเดือน" (the advice is in the manual)
        if (p <= 42) return { cls: 'text-emerald-300', bar: 'bg-emerald-400', th: '🟢 ดี', en: '🟢 Healthy' };
        if (p <= 49) return { cls: 'text-yellow-300', bar: 'bg-yellow-400', th: '🟡 เริ่มเกินตัว', en: '🟡 Too high' };
        return { cls: 'text-rose-300', bar: 'bg-rose-500', th: '🔴 อันตราย', en: '🔴 Danger' };
      }

      // 1.45: the lifestyle budget limit can be switched off on the home card. Off = the whole salary can be spent:
      // the money for lifestyle is then this cycle's income minus bills and savings.
      // Older data has no switch: a budget that was set means "on".
      function budgetLimited() {
        const b = state.budget || {};
        return typeof b.limitOn === 'boolean' ? b.limitOn : (Number(b.amount) || 0) > 0;
      }
      function cycleMoneyTHB(win) {
        // txTouchesTHB = THB entries + transfers from another currency into baht (only savings reads those)
        const txs = state.transactions.filter(t => t.date >= win.start && t.date <= win.end && txTouchesTHB(t));
        return {
          income: sumAmounts(txs.filter(isCycleIncome)),
          bills: sumAmounts(txs.filter(isFixedExpense)),
          savings: cycleSavingsTotal(txs),
          living: sumAmounts(txs.filter(isLivingExpense))
        };
      }
      function effectiveBudgetTHB(win) {
        if (budgetLimited()) return Math.max(0, Number(state.budget.amount) || 0);
        const m = cycleMoneyTHB(win || getBudgetDateWindow());
        return Math.max(0, round2(m.income - m.bills - m.savings));
      }

      // 1.73: "เลื่อนจากวันอาทิตย์ที่ 29 เป็นวันศุกร์ที่ 27" behind the ⓘ next to the cycle dates (only when the start moved)
      let budgetShiftInfoOpen = false;
      function budgetShiftText(win) {
        const why = win && win.startShiftReason;
        if (!why || !win.targetDay) return '';
        const d = parseLocalDate(win.start);
        const dayTh = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'][d.getDay()];
        const dayEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
        if (isEn()) {
          let whyEn = holidayNameEn(why);
          if (/^(Saturday|Sunday)$/.test(whyEn)) return `Moved from ${whyEn.slice(0, 3)} ${win.targetDay} to ${dayEn} ${d.getDate()}`;
          if (whyEn === why && /[ก-๛]/.test(whyEn)) whyEn = 'a holiday';
          return `Moved from day ${win.targetDay} (${whyEn}) to ${dayEn} ${d.getDate()}`;
        }
        return /^วัน(เสาร์|อาทิตย์)$/.test(why)
          ? `เลื่อนจาก${why}ที่ ${win.targetDay} เป็นวัน${dayTh}ที่ ${d.getDate()}`
          : `เลื่อนจากวันที่ ${win.targetDay} (${why}) เป็นวัน${dayTh}ที่ ${d.getDate()}`;
      }
      function renderBudgetShiftInfo(win) {
        const btn = document.getElementById('budgetShiftInfoBtn');
        const box = document.getElementById('budgetShiftInfo');
        if (!btn || !box) return;
        const text = budgetShiftText(win);
        box.textContent = text;
        btn.style.display = text ? '' : 'none';
        if (!text) budgetShiftInfoOpen = false;
        box.style.display = text && budgetShiftInfoOpen ? '' : 'none';
        btn.setAttribute('aria-expanded', String(!!(text && budgetShiftInfoOpen)));
        scheduleFitAmounts(); // one line: shrinks a little on a small screen instead of wrapping
        btn.setAttribute('aria-label', tr('ทำไมวันเริ่มรอบถูกเลื่อน', 'Why the cycle start moved'));
      }
      (function wireBudgetShiftInfo() {
        const btn = document.getElementById('budgetShiftInfoBtn');
        if (btn) btn.addEventListener('click', () => { budgetShiftInfoOpen = !budgetShiftInfoOpen; renderBudgetShiftInfo(getBudgetDateWindow()); });
      })();

      // 1.65: gauge colour by how much of the limit is used (css/app.css .gauge-g1 ... .gauge-g5, plain colours):
      // 0-49% green, 50-69% lime, 70-84% amber, 85-99% orange, 100% or more red. Used by the home budget bar and the "today" bar.
      function gaugeClass(usedPct) {
        const p = Number(usedPct) || 0;
        return p >= 100 ? 'gauge-g5' : (p >= 85 ? 'gauge-g4' : (p >= 70 ? 'gauge-g3' : (p >= 50 ? 'gauge-g2' : 'gauge-g1')));
      }
      // 2.0: the lifestyle budget card: 3 steps for both the % text and the bar (clearer than a slow colour slide):
      // under 80% green • 80-89% orange • 90% or more red. Light tones: the card is dark in both themes.
      function budgetTone(usedPct) {
        const p = Number(usedPct) || 0;
        if (p >= 90) return { bar: 'gauge-g5', text: 'text-rose-300' };
        if (p >= 80) return { bar: 'gauge-g4', text: 'text-orange-300' };
        return { bar: 'gauge-g1', text: 'text-emerald-300' };
      }
      function setBudgetPctTone(usedPct) {
        if (!budgetPercentText) return;
        budgetPercentText.classList.remove('text-gold-satin', 'text-emerald-300', 'text-orange-300', 'text-rose-300');
        budgetPercentText.classList.add(budgetTone(usedPct).text);
      }
      // 1.62: the home budget bar: plain colours (never Tailwind gradient variables). 1.63: the width never slides
      // (a slide that starts while the PIN lock hides the page is not painted on iPhone).
      function setBudgetBar(pct, tone) {
        const w = Math.max(0, Math.min(100, Number(pct) || 0));
        budgetBarFill.className = 'h-full rounded-full ' + tone;
        budgetBarFill.style.width = w + '%';
        budgetBarFill.dataset.pct = String(Math.round(w));
      }

      function renderBudgetSection() {
        try { renderHolidaySyncUI(); } catch (e) { /* holiday UI not ready yet during first load */ }
        cycleDayGroup.style.display = state.budget.mode === 'cycleDay' ? 'block' : 'none';
        customRangeGroup.style.display = state.budget.mode === 'customRange' ? 'grid' : 'none';

        const emptyVaultBanner = document.getElementById('emptyVaultRestoreBanner');
        if (emptyVaultBanner) {
          const shouldShow = (state.transactions.length === 0) && (state.vaultInitialized !== true);
          emptyVaultBanner.style.display = shouldShow ? 'block' : 'none';
        }

        const unsaved = Number(state.unsavedChangesCount) || 0;
                const shortExportDate = isDateStr(state.lastVaultExportDate)
          ? fmtDateShort(state.lastVaultExportDate)
          : '';
        // 1.79: a coloured status box in Settings → ข้อมูลและการสำรอง: red = not backed up, green = backed up and safe
        const backupInfoEl = document.getElementById('lastBackupInfoText');
        const backupBox = document.getElementById('backupStatusBox');
        const backupTitle = document.getElementById('backupStatusTitle');
        const backupLock = document.getElementById('backupStatusLock');
        if (backupInfoEl && backupBox && backupTitle) {
          const n = state.transactions.length;
          const backedUp = !!(state.everExported && shortExportDate);
          let when = backedUp ? fmtDate(state.lastVaultExportDate) : '';
          const at = Number(state.lastBackupAt) || 0;
          if (backedUp && at && toDateStr(new Date(at)) === state.lastVaultExportDate) {
            const t = new Date(at);
            when += tr(' เวลา ', ' at ') + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
          }
          let tone, title, detail, lock = '';
          if (backedUp && unsaved === 0) {
            tone = 'ok';
            title = tr('✅ สำรองแล้ว ข้อมูลปลอดภัย', '✅ Backed up, your data is safe');
            detail = tr('ล่าสุด ', 'Last backup ') + when;
            // 1.82: about the last backup file itself (made with or without a PIN), not about the PIN now
            const fileLocked = typeof state.lastBackupLocked === 'boolean' ? state.lastBackupLocked : !!vaultKey;
            lock = fileLocked ? tr('🔒 ไฟล์ล็อกด้วย PIN', '🔒 The file is locked with your PIN')
              : tr('🔓 ไฟล์ไม่ได้ล็อก ตั้ง PIN ได้ที่ ข้อมูลส่วนตัวและความปลอดภัย', '🔓 The file is not locked. Set a PIN in Profile & security');
          } else if (backedUp) {
            tone = 'bad';
            title = tr('❌ ยังไม่ได้สำรอง', '❌ Not backed up');
            detail = tr(`มีรายการใหม่ ${unsaved} รายการที่ยังไม่ได้สำรอง • ล่าสุด ${when}`,
              `${unsaved} new ${unsaved === 1 ? 'entry' : 'entries'} not backed up • last backup ${when}`);
          } else if (n > 0) {
            tone = 'bad';
            title = tr('❌ ยังไม่เคยสำรอง', '❌ Never backed up');
            detail = tr(`${n} รายการอยู่ในเครื่องนี้ที่เดียว`, `${n} ${n === 1 ? 'entry' : 'entries'} only on this phone`);
          } else {
            tone = 'none';
            title = tr('ยังไม่มีรายการให้สำรอง', 'Nothing to back up yet');
            detail = '';
          }
          backupBox.className = 'rounded-xl border px-3 py-2.5 space-y-0.5 ' + (tone === 'ok'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
            : tone === 'bad' ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-neutral-50 border-neutral-200 text-obsidian');
          backupBox.dataset.tone = tone;
          backupTitle.textContent = title;
          backupInfoEl.textContent = detail;
          backupInfoEl.style.display = detail ? '' : 'none';
          if (backupLock) { backupLock.textContent = lock; backupLock.style.display = lock ? '' : 'none'; }
        }

        const windowInfo = getBudgetDateWindow();
        // 1.73: the card shows only this cycle's first and last day; a moved start is explained behind ⓘ
        budgetPeriodLabel.textContent = '📅 ' + fmtDate(windowInfo.start) + ' – ' + fmtDate(windowInfo.end);
        renderBudgetShiftInfo(windowInfo);

        const cyclePreviewEl = document.getElementById('budgetCyclePreviewText');
        if (cyclePreviewEl && windowInfo.previewText) {
          cyclePreviewEl.textContent = windowInfo.previewText;
        }
        renderNextCyclePreview(windowInfo);

                const spentTHB = getLivingSpentTHB(windowInfo);
        const foreignCount = state.transactions.filter(t =>
          t.date >= windowInfo.start && t.date <= windowInfo.end &&
          normalizeCurrencyCode(t.currency) !== 'THB' && isLivingExpense(t)
        ).length;

        const limited = budgetLimited();
        const budgetAmt = effectiveBudgetTHB(windowInfo);
        budgetStatusText.textContent = `${formatValueByCurrency(spentTHB, 'THB')} / ${formatValueByCurrency(budgetAmt, 'THB')}`;
        const titleBadge = document.getElementById('budgetCardTitleBadge');
        if (titleBadge) titleBadge.textContent = limited ? '🎨 กระเป๋าคุมงบไลฟ์สไตล์ (ไม่รวมบิล)' : '💰 เงินเหลือใช้รอบนี้';
        const limitToggle = document.getElementById('budgetLimitToggle');
        if (limitToggle) limitToggle.checked = limited;
        const limitHint = document.getElementById('budgetLimitHint');
        if (limitHint) limitHint.textContent = limited ? 'จำกัดงบไลฟ์สไตล์ตามที่ตั้งไว้' : 'ไม่จำกัด: ใช้เงินเดือนที่เหลือหลังหักบิลและเงินออม';
        // 1.46: no limit = no budget to type (the amount is kept, and comes back when the limit is switched on)
        if (budgetAmountInput) budgetAmountInput.disabled = !limited;
        const amountOffNote = document.getElementById('budgetAmountOffNote');
        if (amountOffNote) amountOffNote.style.display = limited ? 'none' : 'block';

        const warningBanner = document.getElementById('smartWarningBanner');
        const warningText = document.getElementById('smartWarningText');

        // 2.0: the "budget at 80% / over" warning lives only in จำเนียรบอก (every day while it lasts, with a "ปรับงบ" button),
        // so this Home banner stays hidden (1.77: the backup reminders moved there already)
        if (warningBanner) warningBanner.style.display = 'none';
        if (warningText) warningText.textContent = '';

        if (budgetAmt <= 0) {
          setBudgetBar(0, 'gauge-g1');
          budgetRemainingText.textContent = limited
            ? 'ระบุวงเงินงบประมาณ (บาท) ในหน้าตั้งค่าเพื่อเริ่มติดตาม'
            : (cycleMoneyTHB(windowInfo).income > 0
              ? 'เงินเดือนรอบนี้หมดแล้ว (หักบิลและเงินออมแล้ว)'
              : 'ลงเงินเดือนรอบนี้ หรือตั้งงบไลฟ์สไตล์ในหน้าตั้งค่าเพื่อเริ่มติดตาม');
          budgetPercentText.textContent = '0%';
          setBudgetPctTone(0);
          const allowanceEl = document.getElementById('budgetDailyAllowanceText');
          const allowanceLabelEl = document.getElementById('budgetDailyAllowanceLabel');
          const daysLeftNoBudget = Math.max(1, daysBetweenStr(todayStr, windowInfo.end) + 1);
          if (allowanceLabelEl) allowanceLabelEl.textContent = '🗓️ เหลือเวลาในรอบนี้:';
          if (allowanceEl) allowanceEl.textContent = `${daysLeftNoBudget} วัน (ถึง ${fmtDate(windowInfo.end)})`;
        } else {
          const pct = Math.min((spentTHB / budgetAmt) * 100, 100);
          const rawPct = Math.round((spentTHB / budgetAmt) * 100);
          budgetPercentText.textContent = rawPct + '%';
          const usedPct = (spentTHB / budgetAmt) * 100;
          setBudgetPctTone(usedPct);

          const foreignSuffix = foreignCount > 0 ? ` (ไม่รวมสกุลเงินอื่น ${foreignCount} รายการ)` : '';
          const diff = budgetAmt - spentTHB;
          setBudgetBar(pct, diff < 0 ? 'gauge-g5' : budgetTone(usedPct).bar);
          if (diff >= 0) {
            // 1.70: "ทั้งรอบ" so it is not mixed up with "ใช้ได้อีก" (today only) on the today card
            budgetRemainingText.textContent = `ทั้งรอบใช้ได้อีก ${formatValueByCurrency(diff, 'THB')}${foreignSuffix}`;
          } else {
            budgetRemainingText.textContent = `เกินงบประมาณ ${formatValueByCurrency(Math.abs(diff), 'THB')}${foreignSuffix}`;
          }

          // This card is about the whole cycle. The per-day figure lives only in the "วันนี้" card, so the two never disagree.
          const allowanceEl = document.getElementById('budgetDailyAllowanceText');
          const allowanceBox = document.getElementById('budgetDailyAllowanceBox');
          const allowanceLabelEl = document.getElementById('budgetDailyAllowanceLabel');
          if (allowanceEl) {
            const remainingDays = Math.max(1, daysBetweenStr(todayStr, windowInfo.end) + 1);
            const tone = diff < 0 ? 'text-rose-400' : (rawPct >= 90 ? 'text-rose-300' : (rawPct >= 80 ? 'text-orange-300' : 'text-gold-satin'));
            if (allowanceBox) allowanceBox.className = 'mt-1 pt-2 border-t border-white/10 flex items-center justify-between text-xs font-semibold ' + tone;
            allowanceEl.className = 'text-sm font-bold tabular-nums ' + (diff < 0 ? 'text-rose-400' : 'text-white');
            if (allowanceLabelEl) allowanceLabelEl.textContent = diff < 0 ? '🚨 ใช้เกินงบรอบนี้แล้ว • เหลือเวลา:' : '🗓️ เหลือเวลาในรอบนี้:';
            allowanceEl.textContent = `${remainingDays} วัน (ถึง ${fmtDate(windowInfo.end)})`;
          }
        }

        // 1.46: no limit = the big number is the money left, the same number as "เงินเหลือ" on the salary card
        // (in 1.45 it showed "spent / salary after bills and savings", which looked like a different total)
        if (!limited) {
          const m = cycleMoneyTHB(windowInfo);
          const net = round2(m.income - m.bills - m.savings - m.living);
          budgetStatusText.textContent = formatValueByCurrency(net, 'THB');
          if (m.income > 0) {
            budgetRemainingText.textContent = `ใช้ไลฟ์สไตล์ไป ${formatValueByCurrency(m.living, 'THB')} จาก ${formatValueByCurrency(budgetAmt, 'THB')} (หลังหักบิลและเงินออม)`;
          } else if (net < 0) {
            // 1.70: spending before the salary is entered: say why the number is below zero
            budgetRemainingText.textContent = tr('ยังไม่ลงเงินเดือนรอบนี้ ยอดนี้ยังไม่รวมเงินเดือน', 'No salary entered this cycle yet, so it is not counted here');
          }
        }

        // Card 2 Cashflow Breakdown Calculations
        const cashflowIncomeEl = document.getElementById('cashflowIncomeText');
        const cashflowBillsEl = document.getElementById('cashflowBillsText');
        const cashflowSavingsEl = document.getElementById('cashflowSavingsText');
        const cashflowLivingEl = document.getElementById('cashflowLivingText');
        const cashflowNetRemainingEl = document.getElementById('cashflowNetRemainingText');
        const cashflowLivingBudgetSub = document.getElementById('cashflowLivingBudgetSub');
        const cashflowSafeReserveSub = document.getElementById('cashflowSafeReserveSub');
        const cashflowCycleTag = document.getElementById('cashflowCycleTag');

        if (cashflowIncomeEl) {
          const currentCycleTxs = state.transactions.filter(
            t => t.date >= windowInfo.start && t.date <= windowInfo.end && txTouchesTHB(t)
          );

                    // Every expense falls into exactly one of: fixed (bills / family / switched-off categories), savings, living.
          // 2.0: savings accounts' own income is not this cycle's income; money moved into them is savings
          const totalIncome = sumAmounts(currentCycleTxs.filter(isCycleIncome));
          const totalBills = sumAmounts(currentCycleTxs.filter(isFixedExpense));
          const totalSavings = cycleSavingsTotal(currentCycleTxs);
          const totalLiving = sumAmounts(currentCycleTxs.filter(isLivingExpense));

          cashflowIncomeEl.textContent = formatValueByCurrency(totalIncome, 'THB');
          cashflowBillsEl.textContent = `-${formatValueByCurrency(totalBills, 'THB')}`;
          cashflowSavingsEl.textContent = totalSavings < 0 ? `+${formatValueByCurrency(-totalSavings, 'THB')}` : `-${formatValueByCurrency(totalSavings, 'THB')}`;
          // 2.0: what the savings / investment / holding accounts hold now (each line only when there is such an account)
          const hasKind = k => (state.accounts || []).some(a => accountKindOf(a.id) === k);
          const savBalEl = document.getElementById('cashflowSavingsBalance');
          if (savBalEl) {
            const parts = [];
            if (hasKind('savings')) parts.push(tr('ในบัญชีออม ', 'In savings ') + formatValueByCurrency(kindBalanceTHB(['savings']), 'THB'));
            if (hasKind('invest')) parts.push('📈 ' + formatValueByCurrency(kindBalanceTHB(['invest']), 'THB'));
            savBalEl.style.display = parts.length ? '' : 'none';
            savBalEl.textContent = parts.join(' • ');
          }
          renderAccountBalances();
          cashflowLivingEl.textContent = `-${formatValueByCurrency(totalLiving, 'THB')}`;
          if (cashflowLivingBudgetSub) {
            cashflowLivingBudgetSub.textContent = `จากงบที่ตั้งไว้ ${formatValueByCurrency(budgetAmt, 'THB')}`;
            cashflowLivingBudgetSub.style.display = limited ? '' : 'none';
          }

          const actualNet = round2(totalIncome - totalBills - totalSavings - totalLiving);
          // 1.70: no income yet this cycle: "money left" is not known, so no minus number (a dash and a short note)
          const noIncomeYet = totalIncome === 0;
          cashflowNetRemainingEl.textContent = noIncomeYet ? '—' : formatValueByCurrency(actualNet, 'THB');
          cashflowNetRemainingEl.className = actualNet >= 0 || noIncomeYet
            ? 'fit-amt max-w-[55%] text-right text-lg font-bold text-white tabular-nums'
            : 'fit-amt max-w-[55%] text-right text-lg font-bold text-rose-400 tabular-nums';

          const safeReserve = round2(totalIncome - totalBills - totalSavings - budgetAmt);
          if (cashflowSafeReserveSub) {
            cashflowSafeReserveSub.textContent = noIncomeYet
              ? tr('ยังไม่ลงเงินเดือนรอบนี้', 'No salary entered this cycle yet')
              : `หากกันงบไลฟ์สไตล์ไว้เต็มจำนวน (${formatValueByCurrency(budgetAmt, 'THB')}) จะเหลือเงินนิ่งๆ ${formatValueByCurrency(safeReserve, 'THB')}`;
            // no limit: the whole salary is the food money, so "if the full lifestyle budget is kept aside" says nothing
            cashflowSafeReserveSub.style.display = limited || noIncomeYet ? '' : 'none';
          }

          // 1.47: each box as a share of this cycle's income, and how much of the income is already taken
          const setPct = (id, part) => { const el = document.getElementById(id); if (el) el.textContent = pctText(pctOfIncome(part, totalIncome)); };
          setPct('cashflowBillsPct', totalBills);
          setPct('cashflowSavingsPct', totalSavings);
          setPct('cashflowLivingPct', totalLiving);
          const usedPct = pctOfIncome(round2(totalBills + totalSavings + totalLiving), totalIncome);
          const usedText = document.getElementById('cashflowUsedText');
          const usedTrack = document.getElementById('cashflowUsedTrack');
          const usedFill = document.getElementById('cashflowUsedFill');
          if (usedText) {
            usedText.textContent = usedPct === null
              ? tr('ลงเงินเดือนรอบนี้เพื่อดูว่าใช้ไปกี่ % ของรายรับ', "Enter this cycle's salary to see the % of income used")
              : (usedPct > 100
                ? tr(`หักไปแล้ว ${pctText(usedPct)} ของรายรับ • ใช้เกินรายรับ ${pctText(usedPct - 100)}`, `${pctText(usedPct)} of income used • ${pctText(usedPct - 100)} over income`)
                : tr(`หักไปแล้ว ${pctText(usedPct)} ของรายรับ • เหลือ ${pctText(100 - usedPct)}`, `${pctText(usedPct)} of income used • ${pctText(100 - usedPct)} left`));
          }
          if (usedTrack && usedFill) {
            usedTrack.style.display = usedPct === null ? 'none' : '';
            const wpct = usedPct === null || isPrivacyOn() ? 0 : Math.min(100, Math.max(0, usedPct));
            usedFill.style.width = wpct + '%';
            usedTrack.setAttribute('aria-valuenow', String(wpct));
            usedFill.className = 'h-full rounded-full transition-all duration-500 ' + (usedPct > 100 ? 'bg-rose-500' : (usedPct >= 70 ? 'bg-amber-400' : 'bg-gold'));
          }
          if (cashflowCycleTag) {
            // the boxes carry a › so they read as tappable; the subtitle is just the cycle
            cashflowCycleTag.textContent = tr('รอบ ', 'Cycle ') + `${fmtDateShort(windowInfo.start)} ~ ${fmtDateShort(windowInfo.end)}`;
          }
        }

        // Salary button: usable once per cycle, from payday until this cycle's salary is entered
        const payBtn = document.getElementById('cashflowPaycheckBtn');
        const payHint = document.getElementById('cashflowPaycheckHint');
        if (payBtn) {
          const ss = salaryStatus();
          payBtn.disabled = !ss.open;
          payBtn.textContent = ss.open ? '💰 ลงเงินเดือนรอบนี้' : '✅ ลงเงินเดือนแล้ว';
          if (payHint) {
            payHint.style.display = ss.open ? 'none' : 'block';
            payHint.textContent = ss.open ? '' : `ลงเงินเดือนรอบถัดไปได้วันที่ ${fmtDate(ss.win.nextStart)} • รายรับอื่นพิมพ์ในช่องแชท เช่น "โบนัส +5000"`;
          }
        }

        renderTodaySummary(windowInfo, spentTHB, budgetAmt);
        updateNotificationCenterBadge();
      }

      budgetAmountInput.addEventListener('input', () => {
        const before = Number(state.budget.amount) || 0;
        state.budget.amount = Math.max(0, parseFloat(budgetAmountInput.value) || 0);
        // typing a budget where there was none means "limit it" (the home switch can still turn it off)
        if (before <= 0 && state.budget.amount > 0) state.budget.limitOn = true;
        saveState();
        renderBudgetSection();
      });

      // (the salary is asked at each payday by the paycheck prompt; there is no salary field in Settings)

      budgetCycleMode.addEventListener('change', () => {
        state.budget.mode = budgetCycleMode.value;
        saveState();
        renderBudgetSection();
      });

      budgetStartDay.addEventListener('input', () => {
        state.budget.startDay = Math.min(Math.max(parseInt(budgetStartDay.value, 10) || 1, 1), 31);
        saveState();
        renderBudgetSection();
      });

      if (budgetWeekendRollbackInput) {
        budgetWeekendRollbackInput.addEventListener('change', () => {
          state.budget.weekendRollback = budgetWeekendRollbackInput.checked;
          saveState();
          renderBudgetSection();
        });
      }

      budgetStartDate.addEventListener('change', () => {
        state.budget.startDate = budgetStartDate.value || todayStr;
        saveState();
        renderBudgetSection();
      });

      budgetEndDate.addEventListener('change', () => {
        state.budget.endDate = budgetEndDate.value || todayStr;
        saveState();
        renderBudgetSection();
      });

