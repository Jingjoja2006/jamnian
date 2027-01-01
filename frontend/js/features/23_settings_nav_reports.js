      // --- ⚙️ SETTINGS ACCORDION ---
      function updateSettingsSummaries() {
        const set = (key, text) => {
          const el = document.getElementById('settingsSummary-' + key);
          if (el) el.textContent = text;
        };
        try {
          const b = state.budget;
          const thb = v => formatValueByCurrency(v, 'THB');
          set('budget', b.mode === 'customRange'
            ? `งบไลฟ์สไตล์ ${thb(b.amount)} • ช่วง ${fmtDate(b.startDate)} ถึง ${fmtDate(b.endDate)}`
            : `${!budgetLimited() ? 'ไม่จำกัดงบไลฟ์สไตล์' : (b.amount > 0 ? 'งบไลฟ์สไตล์ ' + thb(b.amount) : 'ยังไม่ได้ตั้งงบไลฟ์สไตล์')} • ตัดรอบวันที่ ${b.startDay}`);
          set('accounts', `${state.accounts.length} บัญชี • สกุลเงิน ${enabledCurrencies().join(', ')}`);
          set('profile', (displayName() || 'ยังไม่ได้ใส่ชื่อ') + ' • ' + (!readPinRecord() ? 'ไม่ได้ตั้ง PIN' : (vaultKey ? 'ล็อกด้วย PIN • เข้ารหัสแล้ว' : 'ล็อกด้วย PIN')));
          const instActive = (state.installments || []).filter(i => !i.finishedDate);
          set('installments', instActive.length > 0 ? `ผ่อนอยู่ ${instActive.length} รายการ` : ((state.installments || []).length > 0 ? 'ผ่อนจบหมดแล้ว 🎉' : 'ยังไม่มีรายการผ่อน'));
          set('debts', debtSummaryText());
          set('recurring', state.recurring.length > 0 ? `${state.recurring.length} รายการ` : 'ยังไม่มีรายการ');
          set('favorites', `${state.favorites.length} ปุ่ม • ${state.showFavorites !== false ? 'แสดงบนหน้าแรก' : 'ซ่อนอยู่'}`);
          set('tags', `${state.tags.length} หมวดหมู่`);
          set('holidays', `ธปท. + เพิ่มเอง ${(b.customHolidays || []).length} วัน • ${state.botHolidaysSyncedAt ? 'ซิงก์ล่าสุด ' + formatThaiDate(toDateStr(new Date(state.botHolidaysSyncedAt))) : 'ยังไม่เคยซิงก์'}`);
          set('display', `ตัวอักษร${({ normal: 'ปกติ', large: 'ใหญ่', xlarge: 'ใหญ่มาก' })[state.uiScale] || 'ปกติ'} • ปี ${dateEra() === 'ce' ? 'ค.ศ.' : 'พ.ศ.'} • ธีม${({ light: 'สว่าง', dark: 'มืด', system: 'ตามเครื่อง' })[themeChoice()]} • โหมดง่าย${state.simpleMode ? 'เปิด' : 'ปิด'}${isEn() ? ' • English' : ''}`);
          const goalsSummary = getGoalsProgress();
          set('goal', goalsSummary.length > 0 ? `${goalsSummary.length} เป้าหมาย • ${goalsSummary[0].name} ${goalsSummary[0].pct}%` : 'ยังไม่ได้ตั้งเป้าหมาย');
          const notifyTypeKeys = ['budget', 'daily', 'pace', 'bills', 'summary', 'goal', 'uncategorized', 'backup', 'paycheck', 'holiday', 'holidaysoon', 'installment', 'catbudget', 'debt', 'carddue'];
          set('notify', `เปิด ${notifyTypeKeys.filter(k => !(state.notifyPrefs && state.notifyPrefs[k] === false)).length} จาก ${notifyTypeKeys.length} เรื่อง`);
          set('about', tr('ผู้จัดทำ • เวอร์ชัน • QR สำหรับแชร์แอป', 'Maker • version • QR to share the app'));
          const unsaved = Number(state.unsavedChangesCount) || 0;
          set('backup', state.everExported && isDateStr(state.lastVaultExportDate)
            ? `สำรองล่าสุด ${fmtDate(state.lastVaultExportDate)}${unsaved > 0 ? ` • รอสำรอง ${unsaved}` : ''}`
            : (state.transactions.length > 0 ? '⚠️ ยังไม่เคยสำรองข้อมูล' : 'ยังไม่มีข้อมูล'));
        } catch (e) {}
      }

      const settingsSectionEls = document.querySelectorAll('.screen details.settings-section');
      const closedByCode = new WeakSet();
      settingsSectionEls.forEach(det => {
        det.addEventListener('toggle', () => {
          if (!det.open) {
            det.classList.remove('force-show');
            det.querySelectorAll('.force-show').forEach(x => x.classList.remove('force-show'));
            // Closed from the pinned header while scrolled deep inside: bring its header back into view
            // instead of leaving the user somewhere in another section.
            if (closedByCode.has(det)) { closedByCode.delete(det); return; }
            const sc = document.getElementById('main-scroll');
            if (sc && det.getBoundingClientRect().top < sc.getBoundingClientRect().top && typeof det.scrollIntoView === 'function') {
              det.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            return;
          }
          const screenOfDet = det.closest('.screen');
          (screenOfDet ? screenOfDet.querySelectorAll('details.settings-section') : settingsSectionEls).forEach(other => {
            if (other !== det && other.open) { closedByCode.add(other); other.open = false; }
          });
          setTimeout(() => {
            const sum = det.querySelector('summary');
            if (sum && typeof sum.scrollIntoView === 'function') sum.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        });
      });

      // Money amounts (.fit-amt) never wrap: when a box is too narrow, the font gets a little smaller (down to 60%)
      function fitAmounts() {
        document.querySelectorAll('.fit-amt').forEach(el => {
          el.style.fontSize = '';
          if (!el.offsetParent) return; // not on screen now; fitted when its screen opens
          let size = parseFloat(getComputedStyle(el).fontSize) || 16;
          const min = Math.max(10, size * 0.6);
          let guard = 0;
          while (el.scrollWidth > el.clientWidth + 1 && size > min && guard++ < 30) {
            size -= 1;
            el.style.fontSize = size + 'px';
          }
        });
      }
      var fitAmountsQueued = false;
      function scheduleFitAmounts() {
        if (fitAmountsQueued) return;
        fitAmountsQueued = true;
        const run = () => { fitAmountsQueued = false; try { fitAmounts(); } catch (e) {} };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run); else setTimeout(run, 0);
      }
      window.addEventListener('resize', scheduleFitAmounts);

      // Navigation
      window.switchScreen = function(screenId) {
        // Entries and Charts are two views of the one "รายงาน" tab
        const isReport = screenId === 'screen-list' || screenId === 'screen-reports';
        if (isReport) lastReportScreen = screenId;
        const navId = isReport ? 'screen-list' : screenId;
        document.querySelectorAll('.nav-item').forEach(btn => {
          btn.classList.toggle('active', btn.getAttribute('data-screen') === navId);
        });
        document.querySelectorAll('.report-tab').forEach(btn => {
          const on = btn.getAttribute('data-report-view') === screenId;
          btn.classList.toggle('active', on);
          btn.setAttribute('aria-pressed', String(on));
        });

        document.querySelectorAll('.screen').forEach(sec => {
          sec.classList.toggle('active', sec.id === screenId);
        });

        const mainScroll = document.getElementById('main-scroll');
        if (mainScroll) mainScroll.scrollTop = 0;
        if (screenId === 'screen-reports' || screenId === 'screen-list') {
          renderAnalyticsAndTable();
        }
        if (screenId === 'screen-plan' && typeof renderPlanSummary === 'function') renderPlanSummary(); // 2.0: the category budgets follow this cycle's entries
        if (typeof xpOnScreen === 'function') xpOnScreen(screenId); // 2.0: opening the lists / reports / plan (once a week / month)
        scheduleFitAmounts();
      };

      document.querySelectorAll('.nav-item').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-screen');
          if (id === 'screen-list') {
            if (historyDrill) { historyDrill = null; state.typeFilter = 'all'; }
            if (historyWalletView) clearWalletCycle(false);
            // 1.64: coming into "รายงาน" from another tab, the list starts on this pay cycle again
            // (a period picked inside Reports stays while the user stays there)
            const inReports = ['screen-list', 'screen-reports'].some(s => { const el = document.getElementById(s); return el && el.classList.contains('active'); });
            if (!inReports) showHistoryCycle();
            switchScreen(lastReportScreen);
            return;
          }
          switchScreen(id);
        });
      });

      // ----- 1.45: one period for both views. Switching view carries the period over. -----
      function lastDayOfMonth(ym) {
        const y = parseInt(ym.slice(0, 4), 10), m = parseInt(ym.slice(5, 7), 10);
        return ym + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0');
      }
      function historyRangeNow() {
        if (state.activePeriod === 'monthly') { const m = state.historySelectedMonth || todayStr.slice(0, 7); return { start: m + '-01', end: lastDayOfMonth(m) }; }
        if (state.activePeriod === 'yearly') { const y = state.historySelectedYear || todayStr.slice(0, 4); return { start: y + '-01-01', end: y + '-12-31' }; }
        if (state.activePeriod === 'custom') {
          let s = state.historyCustomStart || (todayStr.slice(0, 8) + '01'), e = state.historyCustomEnd || todayStr;
          if (s > e) { const t = s; s = e; e = t; }
          return { start: s, end: e };
        }
        const d = state.historySelectedDay || todayStr;
        return { start: d, end: d };
      }
      function setHistoryRange(s, e) {
        if (!isDateStr(s) || !isDateStr(e)) return;
        if (s > e) { const t = s; s = e; e = t; }
        const ym = s.slice(0, 7), y = s.slice(0, 4);
        if (s === e) {
          state.activePeriod = 'daily'; state.historySelectedDay = s;
        } else if (s === ym + '-01' && e.slice(0, 7) === ym && (e === lastDayOfMonth(ym) || e === todayStr)) {
          state.activePeriod = 'monthly'; state.historySelectedMonth = ym;
        } else if (s === y + '-01-01' && e.slice(0, 4) === y && (e === y + '-12-31' || e === todayStr) && historyYearInput && [...historyYearInput.options].some(o => o.value === y)) {
          state.activePeriod = 'yearly'; state.historySelectedYear = y;
        } else {
          state.activePeriod = 'custom'; state.historyCustomStart = s; state.historyCustomEnd = e;
        }
        if (historyDayInput) historyDayInput.value = state.historySelectedDay || todayStr;
        if (historyMonthInput) historyMonthInput.value = state.historySelectedMonth || todayStr.slice(0, 7);
        if (historyYearInput && state.historySelectedYear) historyYearInput.value = state.historySelectedYear;
        if (historyCustomStart) historyCustomStart.value = state.historyCustomStart || '';
        if (historyCustomEnd) historyCustomEnd.value = state.historyCustomEnd || '';
        syncPeriodButtonsUI();
      }
      // The entry list's starting period when Reports is opened from another tab and when the app starts.
      // 1.67: today ("รายวัน"). (1.64 used the pay cycle.) Tapping "กำหนดช่วง" still starts at this pay cycle
      // (1.47, period buttons in js/24_receipts.js). The name is kept because several places call it.
      function showHistoryCycle() {
        state.activePeriod = 'daily';
        state.historySelectedDay = todayStr;
        if (historyDayInput) historyDayInput.value = todayStr;
        syncPeriodButtonsUI();
      }
      function openReportView(target) {
        const from = document.getElementById('screen-reports').classList.contains('active') ? 'screen-reports' : 'screen-list';
        if (from !== target) {
          if (target === 'screen-reports') {
            // 1.49: the charts always open on "รอบนี้" (this pay cycle), with that button highlighted
            applyStatsRange('cycle', false);
            statsRangePicked = false;
            if (statsAccountSelect && [...statsAccountSelect.options].some(o => o.value === state.accountFilter)) statsAccountSelect.value = state.accountFilter;
          } else {
            // 1.64: only a range the user picked on the charts is carried over; otherwise the list keeps its own period
            const r = historyRangeNow();
            if (statsRangePicked && (r.start !== statsStartDate.value || r.end !== statsEndDate.value)) setHistoryRange(statsStartDate.value, statsEndDate.value);
            const acc = statsAccountSelect ? statsAccountSelect.value : 'all';
            if (filterAccountSelect && [...filterAccountSelect.options].some(o => o.value === acc)) { state.accountFilter = acc; filterAccountSelect.value = acc; }
          }
          saveState();
        }
        switchScreen(target);
      }
      window.openReportView = openReportView;
      document.querySelectorAll('.report-tab').forEach(btn => {
        btn.addEventListener('click', () => openReportView(btn.getAttribute('data-report-view')));
      });

      // ----- 1.45: tap a box on the home salary card = that kind of entry in this cycle -----
      var DRILL_KINDS = {
        income: { th: '💰 รายรับ', en: '💰 Income', test: t => isCycleIncome(t) },
        bills: { th: '📅 บิลประจำ', en: '📅 Bills', test: t => isFixedExpense(t) },
        savings: { th: '🐷 เงินออม', en: '🐷 Savings', test: t => isCycleSavingsIn(t) || isSavingsWithdraw(t) },
        living: { th: '🎨 ไลฟ์สไตล์', en: '🎨 Lifestyle', test: t => isLivingExpense(t) }
      };
      // 2.0: Home → a wallet in 💼 ยอดรวมบัญชี: the list filtered to that wallet for this pay cycle. The view before is kept
      // in historyWalletView.prev so the chip's ✕ can put it back (a view opened from another wallet keeps the first prev).
      var historyWalletView = null; // { id, start, end, prev }
      function openWalletCycle(id) {
        const acc = (state.accounts || []).find(a => a.id === id);
        if (!acc) return;
        const win = getBudgetDateWindow();
        const prev = historyWalletView ? historyWalletView.prev : {
          activePeriod: state.activePeriod, historySelectedDay: state.historySelectedDay, historySelectedMonth: state.historySelectedMonth,
          historySelectedYear: state.historySelectedYear, historyCustomStart: state.historyCustomStart, historyCustomEnd: state.historyCustomEnd,
          typeFilter: state.typeFilter, tagFilter: state.tagFilter, currencyFilter: state.currencyFilter, accountFilter: state.accountFilter
        };
        historyDrill = null;
        state.typeFilter = 'all'; state.tagFilter = 'all'; state.currencyFilter = 'all'; state.accountFilter = id;
        if (filterTagSelect) filterTagSelect.value = 'all';
        if (filterAccountSelect) filterAccountSelect.value = id;
        const fc = document.getElementById('filterCurrencySelect'); if (fc) fc.value = 'all';
        if (transactionSearchInput) transactionSearchInput.value = '';
        state.activePeriod = 'custom'; state.historyCustomStart = win.start; state.historyCustomEnd = win.end;
        if (historyCustomStart) historyCustomStart.value = win.start;
        if (historyCustomEnd) historyCustomEnd.value = win.end;
        historyWalletView = { id: id, start: win.start, end: win.end, prev: prev };
        syncPeriodButtonsUI();
        saveState();
        switchScreen('screen-list');
      }
      window.openWalletCycle = openWalletCycle;
      function clearWalletCycle(render) {
        const v = historyWalletView;
        if (!v) return;
        historyWalletView = null;
        Object.assign(state, v.prev);
        if (!(state.accounts || []).some(a => a.id === state.accountFilter)) state.accountFilter = 'all';
        if (filterAccountSelect) filterAccountSelect.value = state.accountFilter;
        if (filterTagSelect) filterTagSelect.value = state.tagFilter || 'all';
        const fc = document.getElementById('filterCurrencySelect'); if (fc) fc.value = state.currencyFilter || 'all';
        if (historyDayInput) historyDayInput.value = state.historySelectedDay || todayStr;
        if (historyMonthInput) historyMonthInput.value = state.historySelectedMonth || todayStr.slice(0, 7);
        if (historyYearInput && state.historySelectedYear) historyYearInput.value = state.historySelectedYear;
        if (historyCustomStart) historyCustomStart.value = state.historyCustomStart || '';
        if (historyCustomEnd) historyCustomEnd.value = state.historyCustomEnd || '';
        syncPeriodButtonsUI();
        saveState();
        if (render) renderAnalyticsAndTable();
      }
      (function wireWalletCycle() {
        const clr = document.getElementById('historyWalletClear');
        if (clr) clr.addEventListener('click', () => clearWalletCycle(true));
      })();
      function openCycleDrill(kind) {
        if (!DRILL_KINDS[kind]) return;
        const win = getBudgetDateWindow();
        if (historyWalletView) clearWalletCycle(false);
        historyDrill = kind;
        // 1.46: the type buttons (ทั้งหมด / รายจ่าย / รายรับ / โอน) show the kind that was tapped.
        // Savings can be saved as a transfer or as an expense: only pick one when this cycle's savings are all one kind.
        let type = kind === 'income' ? 'income' : 'expense';
        if (kind === 'savings') {
          const kinds = new Set(state.transactions.filter(t => t.date >= win.start && t.date <= win.end && (isCycleSavingsIn(t) || isSavingsWithdraw(t))).map(t => t.type));
          type = kinds.size === 1 ? [...kinds][0] : 'all';
        }
        state.typeFilter = type; state.tagFilter = 'all'; state.accountFilter = 'all'; state.currencyFilter = 'all';
        if (filterTagSelect) filterTagSelect.value = 'all';
        if (filterAccountSelect) filterAccountSelect.value = 'all';
        const fc = document.getElementById('filterCurrencySelect'); if (fc) fc.value = 'all';
        if (transactionSearchInput) transactionSearchInput.value = '';
        state.activePeriod = 'custom'; state.historyCustomStart = win.start; state.historyCustomEnd = win.end;
        if (historyCustomStart) historyCustomStart.value = win.start;
        if (historyCustomEnd) historyCustomEnd.value = win.end;
        syncPeriodButtonsUI();
        saveState();
        switchScreen('screen-list');
      }
      window.openCycleDrill = openCycleDrill;
      (function wireCycleDrill() {
        const body = document.getElementById('cashflowCardBody');
        if (body) body.addEventListener('click', e => { const b = e.target.closest('[data-drill]'); if (b) openCycleDrill(b.getAttribute('data-drill')); });
        const clr = document.getElementById('historyDrillClear');
        if (clr) clr.addEventListener('click', () => { historyDrill = null; state.typeFilter = 'all'; saveState(); renderAnalyticsAndTable(); });
      })();
