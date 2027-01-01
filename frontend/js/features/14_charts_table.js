      // --- 📊 ANALYTICS, CHARTS & TABLE ---
      const transactionSearchInput = document.getElementById('transactionSearchInput');
      // 2.0: wait until typing pauses (0.25 s), so the list and charts are not rebuilt on every letter
      let searchRenderTimer = null;
      transactionSearchInput.addEventListener('input', () => {
        clearTimeout(searchRenderTimer);
        searchRenderTimer = setTimeout(renderAnalyticsAndTable, 250);
      });

      // Statistics range: this pay cycle up to today by default; the user can pick another.
      var statsRangeKind = 'cycle';
      var lastReportScreen = 'screen-list'; // which view of "รายงาน" was open last
      var statsRangePicked = false; // 1.64: the user picked a range on the charts since they were opened
      var historyDrill = null; // 'income' | 'bills' | 'savings' | 'living' after tapping the home salary card
      const STATS_RANGE_LABELS = { cycle: 'รอบนี้', prevcycle: 'รอบที่แล้ว', month: 'เดือนนี้', year: 'ทั้งปี' };
      function statsRangeFor(kind) {
        const win = getBudgetDateWindow();
        if (kind === 'prevcycle') {
          const prev = getBudgetDateWindow(addDaysStr(win.start, -1));
          return { start: prev.start, end: prev.end };
        }
        if (kind === 'month') return { start: todayStr.slice(0, 8) + '01', end: todayStr };
        if (kind === 'year') return { start: todayStr.slice(0, 4) + '-01-01', end: todayStr };
        return { start: win.start, end: todayStr < win.end ? todayStr : win.end };
      }
      function applyStatsRange(kind, render) {
        const r = statsRangeFor(kind);
        if (statsStartDate) statsStartDate.value = r.start;
        if (statsEndDate) statsEndDate.value = r.end;
        statsRangeKind = kind;
        if (render !== false) renderAnalyticsAndTable();
      }
      function currentStatsRangeKind() {
        if (!statsStartDate || !statsEndDate) return '';
        // the button the user tapped wins when two ranges are the same days (e.g. a cycle that starts on the 1st = this month)
        const same = k => { const r = statsRangeFor(k); return r.start === statsStartDate.value && r.end === statsEndDate.value; };
        if (statsRangeKind && STATS_RANGE_LABELS[statsRangeKind] && same(statsRangeKind)) return statsRangeKind;
        return Object.keys(STATS_RANGE_LABELS).find(k => {
          const r = statsRangeFor(k);
          return r.start === statsStartDate.value && r.end === statsEndDate.value;
        }) || '';
      }
      function syncStatsRangeButtons() {
        const k = currentStatsRangeKind();
        document.querySelectorAll('[data-stats-range]').forEach(btn => {
          const on = btn.getAttribute('data-stats-range') === k;
          btn.classList.toggle('active', on);
          btn.setAttribute('aria-pressed', String(on));
        });
        return k;
      }
      document.querySelectorAll('[data-stats-range]').forEach(btn => {
        btn.addEventListener('click', () => {
          statsRangePicked = true;
          const kind = btn.getAttribute('data-stats-range');
          applyStatsRange(kind);
          // 2.0: EXP only when the user taps "รอบที่แล้ว" (not when the app redraws the range, e.g. at midnight)
          if (kind === 'prevcycle' && typeof xpOnPrevCycleReport === 'function') xpOnPrevCycleReport();
        });
      });
      if (statsStartDate) statsStartDate.addEventListener('change', () => { statsRangePicked = true; statsRangeKind = ''; renderAnalyticsAndTable(); });
      if (statsEndDate) statsEndDate.addEventListener('change', () => { statsRangePicked = true; statsRangeKind = ''; renderAnalyticsAndTable(); });
      if (statsAccountSelect) statsAccountSelect.addEventListener('change', () => renderAnalyticsAndTable());
      if (filterTagSelect) {
        filterTagSelect.addEventListener('change', () => {
          state.tagFilter = filterTagSelect.value;
          renderAnalyticsAndTable();
        });
      }
      if (filterAccountSelect) {
        filterAccountSelect.addEventListener('change', () => {
          state.accountFilter = filterAccountSelect.value;
          renderAnalyticsAndTable();
        });
      }
      document.querySelectorAll('[data-type-filter]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.typeFilter = btn.getAttribute('data-type-filter');
          renderAnalyticsAndTable();
        });
      });
      const filterCurrencySelectEl = document.getElementById('filterCurrencySelect');
      if (filterCurrencySelectEl) {
        filterCurrencySelectEl.addEventListener('change', () => {
          state.currencyFilter = filterCurrencySelectEl.value;
          renderAnalyticsAndTable();
        });
      }
      if (chartCurrencySelect) {
        chartCurrencySelect.addEventListener('change', () => {
          state.chartCurrency = chartCurrencySelect.value;
          renderAnalyticsAndTable();
        });
      }

      function filterTransactionsByPeriod() {
        const query = transactionSearchInput.value.toLowerCase().trim();
        const drill = historyDrill && DRILL_KINDS[historyDrill];

        return state.transactions.filter(t => {
          // a box on the home salary card counts THB entries only, so the list matches its number
          if (drill && (!drill.test(t) || normalizeCurrencyCode(t.currency) !== 'THB')) return false;
          if (state.tagFilter !== 'all' && t.tagId !== state.tagFilter) return false;
          if (state.accountFilter !== 'all' && t.accountId !== state.accountFilter) return false;
          if (state.typeFilter && state.typeFilter !== 'all' && t.type !== state.typeFilter) return false;
          if (state.currencyFilter && state.currencyFilter !== 'all' && normalizeCurrencyCode(t.currency) !== state.currencyFilter) return false;
          
          if (query && !t.note.toLowerCase().includes(query) && !t.tagName.toLowerCase().includes(query)) {
            return false;
          }

          if (state.activePeriod === 'daily') {
            const dayTarget = state.historySelectedDay || todayStr;
            return t.date === dayTarget;
          }
          if (state.activePeriod === 'monthly') {
            const monthTarget = state.historySelectedMonth || todayStr.slice(0, 7);
            return t.date.startsWith(monthTarget);
          }
          if (state.activePeriod === 'yearly') {
            const yearTarget = state.historySelectedYear || todayStr.slice(0, 4);
            return t.date.startsWith(yearTarget + '-');
          }
          if (state.activePeriod === 'custom') {
            let s = state.historyCustomStart || (todayStr.slice(0, 8) + '01');
            let e = state.historyCustomEnd || todayStr;
            if (s > e) {
              const tmp = s; s = e; e = tmp;
            }
            return t.date >= s && t.date <= e;
          }
          return true;
        });
      }

      function renderAnalyticsAndTable() {
        // 1. History Tab (Screen 2)
        let periodLabelText = '';
        if (state.activePeriod === 'daily') {
          const dayTarget = state.historySelectedDay || todayStr;
          periodLabelText = `วันที่ ${fmtDate(dayTarget)}`;
        } else if (state.activePeriod === 'monthly') {
          const monthTarget = state.historySelectedMonth || todayStr.slice(0, 7);
          periodLabelText = `เดือน ${fmtMonth(monthTarget)}`;
        } else if (state.activePeriod === 'yearly') {
          const yearTarget = state.historySelectedYear || todayStr.slice(0, 4);
          periodLabelText = `ปี ${yearLabelFull(yearTarget)}`;
        } else if (state.activePeriod === 'custom') {
          let s = state.historyCustomStart || (todayStr.slice(0, 8) + '01');
          let e = state.historyCustomEnd || todayStr;
          if (s > e) {
            const tmp = s; s = e; e = tmp;
          }
          periodLabelText = `ช่วง: ${fmtDate(s)} ถึง ${fmtDate(e)}`;
        }
        activePeriodDescription.textContent = periodLabelText;

        document.querySelectorAll('[data-type-filter]').forEach(btn => {
          const on = btn.getAttribute('data-type-filter') === (state.typeFilter || 'all');
          btn.classList.toggle('active', on);
          btn.setAttribute('aria-pressed', String(on));
        });
        const drillChip = document.getElementById('historyDrillChip');
        if (drillChip) {
          const k = historyDrill && DRILL_KINDS[historyDrill];
          drillChip.style.display = k ? 'flex' : 'none';
          const dt = document.getElementById('historyDrillText');
          if (dt) dt.textContent = k ? tr('กำลังดูเฉพาะ: ' + k.th, 'Showing only: ' + k.en) : '';
        }
        // 2.0: the wallet chip stays only while its wallet and its cycle range are still what the list shows
        if (historyWalletView) {
          const hv = historyWalletView, r = historyRangeNow();
          if (state.accountFilter !== hv.id || state.activePeriod !== 'custom' || r.start !== hv.start || r.end !== hv.end || !(state.accounts || []).some(a => a.id === hv.id)) historyWalletView = null;
        }
        const walletChip = document.getElementById('historyWalletChip');
        if (walletChip) {
          walletChip.style.display = historyWalletView ? 'flex' : 'none';
          if (historyWalletView) {
            const wa = state.accounts.find(a => a.id === historyWalletView.id);
            const rng = fmtDate(historyWalletView.start) + ' – ' + fmtDate(historyWalletView.end);
            document.getElementById('historyWalletText').textContent = tr(`กำลังดู: ${walletLabel(wa)} • รอบนี้ ${rng}`, `Showing: ${walletLabel(wa)} • this cycle ${rng}`);
            document.getElementById('historyWalletClear').textContent = tr('✕ ย้อนกลับ', '✕ Back');
          }
        }
        const filteredHistory = filterTransactionsByPeriod();
        renderTable(filteredHistory);
        renderHistorySummary(filteredHistory);

        // 2. Reports Tab (Screen 3)
        if (!statsStartDate.value || !statsEndDate.value) applyStatsRange(statsRangeKind || 'cycle', false);
        let sDate = statsStartDate.value || todayStr;
        let eDate = statsEndDate.value || todayStr;
        if (sDate > eDate) {
          const tmp = sDate; sDate = eDate; eDate = tmp;
        }
        const rangeKindNow = syncStatsRangeButtons();
        reportsPeriodBadge.textContent = (rangeKindNow ? STATS_RANGE_LABELS[rangeKindNow] + ' • ' : '') + `ช่วง: ${fmtDate(sDate)} ถึง ${fmtDate(eDate)}`;

        const selectedViewAccId = statsAccountSelect ? statsAccountSelect.value : 'all';

        const filteredStats = state.transactions.filter(t => {
          if (t.date < sDate || t.date > eDate) return false;
          if (selectedViewAccId !== 'all') {
            return t.accountId === selectedViewAccId || t.toAccountId === selectedViewAccId;
          }
          return true;
        });

        const statsPerCurrency = {};
        state.accounts.forEach(acc => {
          const c = normalizeCurrencyCode(acc.currency);
          if (!statsPerCurrency[c]) statsPerCurrency[c] = { income: 0, expense: 0, balance: 0, savings: 0 };
        });

        // Also ensure any currency in transactions is tracked
        filteredStats.forEach(t => {
          // 2.0: a cross-currency transfer counts in one currency (txMoneySide)
          const side = txMoneySide(t, selectedViewAccId);
          const curr = side.currency;
          if (!statsPerCurrency[curr]) statsPerCurrency[curr] = { income: 0, expense: 0, balance: 0, savings: 0 };
          
          // 1.68: savings is its own total, never part of "รายจ่าย" (same as the salary card and Excel)
          // 2.0: the same rules as the salary card (savings / investment wallets kept apart)
          const bk = txMoneyBucket(t, selectedViewAccId !== 'all');
          if (bk) statsPerCurrency[curr][bk.k] += bk.s * side.amount;
        });

        // The user picks which currency the statistics show (all switched-on currencies are listed, with or without data)
        const statCurrencies = enabledCurrencies().slice();
        Object.keys(statsPerCurrency).forEach(c => { if (!statCurrencies.includes(c)) statCurrencies.push(c); });
        if (!statCurrencies.includes(state.chartCurrency)) state.chartCurrency = 'THB';
        if (!statsPerCurrency[state.chartCurrency]) statsPerCurrency[state.chartCurrency] = { income: 0, expense: 0, balance: 0, savings: 0 };
        Object.keys(statsPerCurrency).forEach(curr => {
          const s = statsPerCurrency[curr];
          s.income = round2(s.income);
          s.expense = round2(s.expense);
          s.savings = round2(s.savings);
          s.balance = round2(s.income - s.expense - s.savings);
        });
        chartCurrencySelect.innerHTML = statCurrencies.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(currencyLabel(c))}</option>`).join('');
        chartCurrencySelect.value = state.chartCurrency;

        const kpiContainer = document.getElementById('multiCurrencyKPIContainer');
        scheduleFitAmounts();
        kpiContainer.innerHTML = [[state.chartCurrency, statsPerCurrency[state.chartCurrency]]].map(([curr, stat]) => `
          <div class="bg-white border border-neutral-200 rounded-2xl p-4 shadow-card space-y-3">
            <div class="flex justify-between items-center pb-2 border-b border-neutral-100">
              <span class="font-bold text-gold-deep text-sm">🪙 สรุปยอดสกุลเงิน ${escapeHtml(curr)}</span>
              <span class="text-xs text-neutral-500">ช่วงเวลาที่เลือก</span>
            </div>
            <div class="grid grid-cols-2 gap-3 text-center tabular-nums">
              <div class="bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100">
                <div class="text-xs text-neutral-600">รายรับรวม</div>
                <div class="text-base font-bold text-emerald-700 tracking-tight mt-0.5 fit-amt">${formatValueByCurrency(stat.income, curr)}</div>
              </div>
              <div class="bg-rose-50/50 p-2.5 rounded-xl border border-rose-100">
                <div class="text-xs text-neutral-600">รายจ่ายรวม</div>
                <div class="text-base font-bold text-rose-600 tracking-tight mt-0.5 fit-amt">${formatValueByCurrency(stat.expense, curr)}</div>
              </div>
              <div class="bg-neutral-50 p-2.5 rounded-xl border border-neutral-200">
                <div class="text-xs text-neutral-600">คงเหลือสุทธิ</div>
                <div class="text-base font-bold text-obsidian tracking-tight mt-0.5 fit-amt ${stat.balance >= 0 ? 'text-obsidian' : 'text-rose-600'}">${formatValueByCurrency(stat.balance, curr)}</div>
              </div>
              <div class="bg-gold-tint/50 p-2.5 rounded-xl border border-gold-border">
                <div class="text-xs text-neutral-600">ออมได้ในช่วงนี้</div>
                <div class="text-base font-bold text-gold-deep tracking-tight mt-0.5 fit-amt">${formatValueByCurrency(stat.savings, curr)}</div>
              </div>
            </div>
            ${(() => {
              // 1.47: spending as a share of income in the chosen period
              const ep = pctOfIncome(stat.expense, stat.income), sp = pctOfIncome(stat.savings, stat.income);
              const tone = ep === null ? 'text-neutral-600' : (ep > 100 ? 'text-rose-600' : (ep >= 80 ? 'text-amber-700' : 'text-emerald-700'));
              return `<p id="statsIncomeShare" class="text-sm font-bold text-center ${tone}">${escapeHtml(ep === null
                ? tr('ยังไม่มีรายรับในช่วงนี้', 'No income in this period')
                : tr(`รายจ่าย = ${pctText(ep)} ของรายรับ • ออม ${pctText(sp)}`, `Spending = ${pctText(ep)} of income • saved ${pctText(sp)}`))}</p>`;
            })()}
          </div>
        `).join('');

        // Transfer Flow Breakdown Container
        const transferFlowContainer = document.getElementById('transferFlowBreakdownContainer');
        // 2.0: a cross-currency transfer is listed under both of its currencies; the total adds the side in this currency
        const sideIn = (t, c) => normalizeCurrencyCode(t.currency) === c ? (Number(t.amount) || 0) : (isFxTransfer(t) && txToSide(t).currency === c ? txToSide(t).amount : 0);
        const transfersInPeriod = filteredStats.filter(t => t.type === 'transfer' && (normalizeCurrencyCode(t.currency) === state.chartCurrency || (isFxTransfer(t) && txToSide(t).currency === state.chartCurrency)));
        if (transferFlowContainer) {
          if (transfersInPeriod.length > 0) {
            const transferTotal = transfersInPeriod.reduce((s, t) => round2(s + sideIn(t, state.chartCurrency)), 0);
            const sampleCurr = state.chartCurrency;
            transferFlowContainer.innerHTML = `
              <div class="bg-gold-tint/60 border border-gold-border rounded-2xl p-3.5 space-y-2 text-xs">
                <div class="flex items-center justify-between font-bold text-gold-deep border-b border-gold-border/70 pb-1.5">
                  <span class="flex items-center gap-1.5">
                    <i data-lucide="arrow-left-right" class="w-4 h-4"></i>
                    ${escapeHtml(tr('🔄 กระแสการโอนย้ายเงิน', '🔄 Money moved between wallets'))}
                  </span>
                  <span class="text-sm tabular-nums">${formatValueByCurrency(transferTotal, sampleCurr)}</span>
                </div>
                <div class="space-y-1">
                  ${transfersInPeriod.map(t => `
                    <div class="flex items-center justify-between text-neutral-700">
                      <span>${escapeHtml(walletNameOut(t.accountName))} ➔ ${escapeHtml(t.toAccountName ? walletNameOut(t.toAccountName) : tr('บัญชีปลายทาง', 'Destination wallet'))}</span>
                      <strong class="text-obsidian tabular-nums">${escapeHtml(txAmountText(t))}</strong>
                    </div>
                  `).join('')}
                </div>
                <p class="text-xs text-neutral-600 pt-1 border-t border-gold-border/50">
                  ${escapeHtml(tr('*การโอนเงินระหว่างกระเป๋าของตนเองไม่นับเป็นรายจ่าย ยอดคงเหลือสุทธิจึงไม่ถูกนับซ้ำ', '*Moving money between your own wallets is not spending, so the net amount is not counted twice'))}
                </p>
              </div>
            `;
          } else {
            transferFlowContainer.innerHTML = '';
          }
        }

        renderCharts(filteredStats, sDate, eDate, state.chartCurrency);
      }

