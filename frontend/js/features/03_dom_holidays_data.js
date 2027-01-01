      // DOM Elements
      const chatEntryForm = document.getElementById('chatEntryForm');
      const chatInput = document.getElementById('chatInput');
      const previewText = document.getElementById('previewText');
      const previewTagBadge = document.getElementById('previewTagBadge');
      const entryDateInput = document.getElementById('entryDateInput');
      const overrideTagSelect = document.getElementById('overrideTagSelect');
      const transactionAccountSelect = document.getElementById('transactionAccountSelect');
      const transactionToAccountSelect = document.getElementById('transactionToAccountSelect');
      const transactionCurrencySelect = document.getElementById('transactionCurrencySelect');
      const transferToAccountGroup = document.getElementById('transferToAccountGroup');
      const currencySelectorGroup = document.getElementById('currencySelectorGroup');

      const budgetAmountInput = document.getElementById('budgetAmountInput');
      const budgetCycleMode = document.getElementById('budgetCycleMode');
      const budgetStartDay = document.getElementById('budgetStartDay');
      const budgetStartDate = document.getElementById('budgetStartDate');
      const budgetEndDate = document.getElementById('budgetEndDate');
      const budgetWeekendRollbackInput = document.getElementById('budgetWeekendRollbackInput');
      const cycleDayGroup = document.getElementById('cycleDayGroup');
      const customRangeGroup = document.getElementById('customRangeGroup');
      const budgetPeriodLabel = document.getElementById('budgetPeriodLabel');
      const budgetStatusText = document.getElementById('budgetStatusText');
      const budgetBarFill = document.getElementById('budgetBarFill');
      const budgetRemainingText = document.getElementById('budgetRemainingText');
      const budgetPercentText = document.getElementById('budgetPercentText');

      const tagListContainer = document.getElementById('tagListContainer');
      const addTagForm = document.getElementById('addTagForm');
      const newTagName = document.getElementById('newTagName');
      const newTagType = document.getElementById('newTagType');
      const newTagKeywords = document.getElementById('newTagKeywords');
      const newTagColor = document.getElementById('newTagColor');

      const accountListContainer = document.getElementById('accountListContainer');
      const addAccountForm = document.getElementById('addAccountForm');
      const newAccountName = document.getElementById('newAccountName');
      const newAccountCurrency = document.getElementById('newAccountCurrency');

      const statsStartDate = document.getElementById('statsStartDate');
      const statsEndDate = document.getElementById('statsEndDate');
      const statsAccountSelect = document.getElementById('statsAccountSelect');
      const chartCurrencySelect = document.getElementById('chartCurrencySelect');
      const activePeriodDescription = document.getElementById('activePeriodDescription');
      const reportsPeriodBadge = document.getElementById('reportsPeriodBadge');
      const trendChartTitle = document.getElementById('trendChartTitle');
      const categoryChartTitle = document.getElementById('categoryChartTitle');

      const filterTagSelect = document.getElementById('filterTagSelect');
      const filterAccountSelect = document.getElementById('filterAccountSelect');
      const transactionTableWrapper = document.getElementById('transactionTableWrapper');
      const transactionTableBody = document.getElementById('transactionTableBody');
      const emptyTransactionsState = document.getElementById('emptyTransactionsState');

      const exportExcelBtn = document.getElementById('exportExcelBtn');
      const jsonFileInput = document.getElementById('jsonFileInput');
      const portabilityStatus = document.getElementById('portabilityStatus');

      const settingsFavoritesList = document.getElementById('settingsFavoritesList');
      const addFavoriteForm = document.getElementById('addFavoriteForm');
      const newFavoriteTitle = document.getElementById('newFavoriteTitle');
      const newFavoriteAmount = document.getElementById('newFavoriteAmount');
      const quickFavoritesContainer = document.getElementById('quickFavoritesContainer');

      const settingsRecurringList = document.getElementById('settingsRecurringList');
      const addRecurringForm = document.getElementById('addRecurringForm');
      const newRecurringType = document.getElementById('newRecurringType');
      const newRecurringTitle = document.getElementById('newRecurringTitle');
      const newRecurringAmount = document.getElementById('newRecurringAmount');
      const newRecurringAccount = document.getElementById('newRecurringAccount');
      const newRecurringDay = document.getElementById('newRecurringDay');

      const editModal = document.getElementById('editModal');
      const editTxForm = document.getElementById('editTxForm');
      const editTxId = document.getElementById('editTxId');
      const editTxNote = document.getElementById('editTxNote');
      const editTxAmount = document.getElementById('editTxAmount');
      const editTxCurrency = document.getElementById('editTxCurrency');
      const editTxDate = document.getElementById('editTxDate');
      const editTxType = document.getElementById('editTxType');
      const editTxAccount = document.getElementById('editTxAccount');
      const editTxToAccount = document.getElementById('editTxToAccount');
      const editTxTag = document.getElementById('editTxTag');
      const editTxToAccountGroup = document.getElementById('editTxToAccountGroup');
      const editTxTagGroup = document.getElementById('editTxTagGroup');
      const editTxGoalGroup = document.getElementById('editTxGoalGroup');
      const editTxGoal = document.getElementById('editTxGoal');
      const editTxTime = document.getElementById('editTxTime');
      const editTxTimeClear = document.getElementById('editTxTimeClear');
      const editTxPeriodChips = document.getElementById('editTxPeriodChips');

      function syncFormControlsFromState() {
        if (entryDateInput) entryDateInput.value = todayStr;
        if (budgetAmountInput) budgetAmountInput.value = state.budget.amount > 0 ? state.budget.amount : '';
        if (budgetCycleMode) budgetCycleMode.value = state.budget.mode || 'cycleDay';
        if (budgetStartDay) budgetStartDay.value = state.budget.startDay || 1;
        if (budgetStartDate) budgetStartDate.value = state.budget.startDate || todayStr;
        if (budgetEndDate) budgetEndDate.value = state.budget.endDate || todayStr;
        if (budgetWeekendRollbackInput) {
          budgetWeekendRollbackInput.checked = state.budget.weekendRollback !== false;
        }
        // 2.0: the entry box starts on the default wallet (start, restore); the next wallet list draw picks it
        if (transactionAccountSelect && typeof defaultAccountId === 'function') transactionAccountSelect.value = defaultAccountId();
      }
      syncFormControlsFromState();

      // The line on the Excel card in Reports: only Excel / CSV results (1.78: backup and restore use the toast only).
      // 1.78: it goes away by itself after 10 seconds instead of staying on the card.
      let portabilityHideTimer = null;
      function showPortabilityNotice(message, isError) {
        if (!portabilityStatus) return;
        portabilityStatus.textContent = message;
        portabilityStatus.className = isError
          ? 'text-xs font-medium px-3 py-2 rounded-xl border bg-rose-50 border-rose-200 text-rose-700 block'
          : 'text-xs font-medium px-3 py-2 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-700 block';
        clearTimeout(portabilityHideTimer);
        portabilityHideTimer = setTimeout(() => { portabilityStatus.className = 'hidden'; portabilityStatus.textContent = ''; }, 10000);
      }

      // Bank of Thailand Holidays
      // Official Bank of Thailand financial-institution holidays (weekdays only), embedded as an offline fallback.
      // Years covered: 2025, 2026, 2027. Newer data is synced automatically from the internet (see syncBotHolidays).
      const BOT_HOLIDAYS_MAP = {
        '2025-01-01': "วันขึ้นปีใหม่",
        '2025-02-12': "วันมาฆบูชา",
        '2025-04-07': "ชดเชยวันจักรี",
        '2025-04-14': "วันสงกรานต์",
        '2025-04-15': "วันสงกรานต์",
        '2025-05-01': "วันแรงงานแห่งชาติ",
        '2025-05-05': "ชดเชยวันฉัตรมงคล",
        '2025-05-12': "ชดเชยวันวิสาขบูชา",
        '2025-06-02': "วันหยุดพิเศษ",
        '2025-06-03': "วันเฉลิมพระชนมพรรษาสมเด็จพระนางเจ้าสุทิด…",
        '2025-07-10': "วันอาสาฬหบูชา",
        '2025-07-28': "วันเฉลิมพระชนมพรรษาพระบาทสมเด็จพระเจ้าอย…",
        '2025-08-11': "วันหยุดพิเศษ",
        '2025-08-12': "วันเฉลิมพระชนมพรรษาสมเด็จพระนางเจ้าสิริก…",
        '2025-10-13': "วันนวมินทรมหาราช",
        '2025-10-23': "วันปิยมหาราช",
        '2025-12-05': "วันคล้ายวันพระบรมราชสมภพ พระบาทสมเด็จพระ…",
        '2025-12-10': "วันรัฐธรรมนูญ",
        '2025-12-31': "วันสิ้นปี",
        '2026-01-01': "วันขึ้นปีใหม่",
        '2026-01-02': "วันหยุดทำการเพิ่มเป็นกรณีพิเศษ",
        '2026-03-03': "วันมาฆบูชา",
        '2026-04-06': "วันจักรี",
        '2026-04-13': "วันสงกรานต์",
        '2026-04-14': "วันสงกรานต์",
        '2026-04-15': "วันสงกรานต์",
        '2026-05-01': "วันแรงงานแห่งชาติ",
        '2026-05-04': "วันฉัตรมงคล",
        '2026-06-01': "ชดเชยวันวิสาขบูชา",
        '2026-06-03': "วันเฉลิมพระชนมพรรษาสมเด็จพระนางเจ้าสุทิด…",
        '2026-07-28': "วันเฉลิมพระชนมพรรษาพระบาทสมเด็จพระเจ้าอย…",
        '2026-07-29': "วันอาสาฬหบูชา",
        '2026-08-12': "วันเฉลิมพระชนมพรรษาสมเด็จพระนางเจ้าสิริก…",
        '2026-10-13': "วันนวมินทรมหาราช",
        '2026-10-16': "วันหยุดทำการเพิ่มเป็นกรณีพิเศษในพื้นที่ก…",
        '2026-10-23': "วันปิยมหาราช",
        '2026-12-07': "ชดเชยวันคล้ายวันพระบรมราชสมภพ พระบาทสมเด…",
        '2026-12-10': "วันรัฐธรรมนูญ",
        '2026-12-16': "วันหยุดทำการเพิ่มเป็นกรณีพิเศษ",
        '2026-12-31': "วันสิ้นปี",
        '2027-01-01': "วันขึ้นปีใหม่",
        '2027-02-22': "ชดเชยวันมาฆบูชา",
        '2027-04-06': "วันจักรี",
        '2027-04-13': "วันสงกรานต์",
        '2027-04-14': "วันสงกรานต์",
        '2027-04-15': "วันสงกรานต์",
        '2027-05-03': "ชดเชยวันแรงงานแห่งชาติ",
        '2027-05-04': "วันฉัตรมงคล",
        '2027-05-20': "วันวิสาขบูชา",
        '2027-06-03': "วันเฉลิมพระชนมพรรษา สมเด็จพระนางเจ้าสุทิ…",
        '2027-07-19': "ชดเชยวันอาสาฬหบูชา",
        '2027-07-28': "วันเฉลิมพระชนมพรรษาพระบาทสมเด็จพระเจ้าอย…",
        '2027-08-12': "วันคล้ายวันพระราชสมภพ สมเด็จพระนางเจ้าสิ…",
        '2027-10-13': "วันนวมินทรมหาราช",
        '2027-10-25': "ชดเชยวันปิยมหาราช",
        '2027-12-06': "ชดเชยวันคล้ายวันพระบรมราชสมภพพระบาทสมเด็…",
        '2027-12-10': "วันรัฐธรรมนูญ",
        '2027-12-31': "วันสิ้นปี"
      };

      const BOT_FIXED_ANNUAL_HOLIDAYS = {
        '01-01': 'วันขึ้นปีใหม่',
        '04-06': 'วันจักรี',
        '04-13': 'วันสงกรานต์',
        '04-14': 'วันสงกรานต์',
        '04-15': 'วันสงกรานต์',
        '05-01': 'วันแรงงานแห่งชาติ',
        '05-04': 'วันฉัตรมงคล',
        '06-03': 'วันเฉลิมพระชนมพรรษาสมเด็จพระนางเจ้าฯ พระบรมราชินี',
        '07-28': 'วันเฉลิมพระชนมพรรษาพระบาทสมเด็จพระเจ้าอยู่หัว',
        '08-12': 'วันแม่แห่งชาติ',
        '10-13': 'วันนวมินทรมหาราช',
        '10-23': 'วันปิยมหาราช',
        '12-05': 'วันพ่อแห่งชาติ',
        '12-10': 'วันรัฐธรรมนูญ',
        '12-31': 'วันสิ้นปี'
      };

      // Holiday data = embedded table, overridden per year by whatever was synced from the internet.
      var holidayLookupCache = null; // var (hoisted): hydrateParsedState may call invalidateHolidayCache() before this line runs

      function invalidateHolidayCache() {
        holidayLookupCache = null;
      }

      function getHolidayLookup() {
        if (holidayLookupCache) return holidayLookupCache;
        const synced = (state.botHolidays && typeof state.botHolidays === 'object') ? state.botHolidays : {};
        const syncedYears = new Set(Object.keys(synced).map(d => d.slice(0, 4)));
        const map = {};
        Object.keys(BOT_HOLIDAYS_MAP).forEach(d => {
          if (!syncedYears.has(d.slice(0, 4))) map[d] = BOT_HOLIDAYS_MAP[d];
        });
        Object.keys(synced).forEach(d => { map[d] = synced[d]; });
        const years = new Set(Object.keys(map).map(d => d.slice(0, 4)));
        holidayLookupCache = { map, years };
        return holidayLookupCache;
      }

      function checkIsBankHoliday(dateObj) {
        const fullStr = toDateStr(dateObj);

        if (Array.isArray(state.budget.excludedHolidays) && state.budget.excludedHolidays.includes(fullStr)) {
          return { isHoliday: false, reason: '' };
        }

        if (Array.isArray(state.budget.customHolidays)) {
          const customFound = state.budget.customHolidays.find(h => h.date === fullStr);
          if (customFound) {
            return { isHoliday: true, reason: customFound.name || 'วันหยุดพิเศษที่กำหนดเอง' };
          }
        }

        const dayOfWeek = dateObj.getDay();
        if (dayOfWeek === 0) return { isHoliday: true, reason: 'วันอาทิตย์' };
        if (dayOfWeek === 6) return { isHoliday: true, reason: 'วันเสาร์' };

        const lookup = getHolidayLookup();
        if (lookup.map[fullStr]) {
          return { isHoliday: true, reason: lookup.map[fullStr] };
        }

        // Only for years that have no published list at all: approximate with the fixed-date holidays.
        if (!lookup.years.has(fullStr.slice(0, 4))) {
          const md = fullStr.slice(5);
          if (BOT_FIXED_ANNUAL_HOLIDAYS[md]) {
            return { isHoliday: true, reason: BOT_FIXED_ANNUAL_HOLIDAYS[md] };
          }
        }

        return { isHoliday: false, reason: '' };
      }

      function computeActualCycleStart(y, m, targetDay, rollback) {
        const maxD = daysInMonth(y, m);
        const actualD = Math.min(targetDay, maxD);
        const d = new Date(y, m, actualD);
        let shiftReason = '';

        if (rollback) {
          let check = checkIsBankHoliday(d);
          if (check.isHoliday) {
            shiftReason = check.reason;
            while (check.isHoliday) {
              d.setDate(d.getDate() - 1);
              check = checkIsBankHoliday(d);
            }
          }
        }
        return { date: d, originalDay: actualD, shiftReason };
      }

      function getBudgetDateWindow(refDateStr) {
        if (state.budget.mode === 'customRange') {
          let start = state.budget.startDate || todayStr;
          let end = state.budget.endDate || todayStr;
          if (start > end) {
            const tmp = start;
            start = end;
            end = tmp;
          }
          return {
            start,
            end,
            nextStart: addDaysStr(end, 1), // 2.0: the day after the range (was the last day itself)
            targetDay: null,
            label: `ช่วงงบ: ${fmtDate(start)} ถึง ${fmtDate(end)}`,
            previewText: `ช่วงงบกำหนดเอง: เริ่มต้น ${fmtDate(start)} ถึง ${fmtDate(end)}`
          };
        }

        const targetDay = Math.min(Math.max(parseInt(state.budget.startDay, 10) || 1, 1), 31);
        const rollback = state.budget.weekendRollback !== false;
        const refParts = (refDateStr || todayStr).split('-').map(Number);
        const refObj = new Date(refParts[0], (refParts[1] || 1) - 1, refParts[2] || 1);

        const refYear = refObj.getFullYear();
        const refMonth = refObj.getMonth();

        // Find the cycle that contains the reference day: start <= ref < nextStart.
        // A rolled-back start can fall into the previous month (e.g. 1 Aug is Saturday -> 31 Jul), so step until it fits.
        const monthStart = offset => {
          const d = new Date(refYear, refMonth + offset, 1);
          return computeActualCycleStart(d.getFullYear(), d.getMonth(), targetDay, rollback);
        };
        let offset = 0;
        let cycleStartResult = monthStart(0);
        while (refObj.getTime() < cycleStartResult.date.getTime() && offset > -3) {
          offset--;
          cycleStartResult = monthStart(offset);
        }
        let nextCycleStartResult = monthStart(offset + 1);
        while (refObj.getTime() >= nextCycleStartResult.date.getTime() && offset < 3) {
          offset++;
          cycleStartResult = nextCycleStartResult;
          nextCycleStartResult = monthStart(offset + 1);
        }

        const cycleStart = cycleStartResult.date;
        const nextCycleStart = nextCycleStartResult.date;

        // 2.0: one calendar day before (not 24 hours: a day can be 23 or 25 hours where clocks change)
        const cycleEnd = new Date(nextCycleStart.getFullYear(), nextCycleStart.getMonth(), nextCycleStart.getDate() - 1);
        const startStr = toDateStr(cycleStart);
        const endStr = toDateStr(cycleEnd);
        const nextStartStr = toDateStr(nextCycleStart);

        let shiftNote = '';
        if (isEn()) {
          // English is built here: the Thai note has spaces, so a translation pattern cannot split it safely
          const dayEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][cycleStart.getDay()];
          let why = holidayNameEn(cycleStartResult.shiftReason);
          if (why === cycleStartResult.shiftReason && /[ก-๛]/.test(why)) why = 'a holiday'; // a holiday name the user typed
          if (/^(Saturday|Sunday)$/.test(why)) why = 'a ' + why;
          const note = rollback && cycleStartResult.shiftReason ? ` (day ${targetDay} is ${why}, moved to ${dayEn} ${cycleStart.getDate()})` : '';
          return {
            start: startStr, end: endStr, nextStart: nextStartStr,
            startShiftReason: rollback ? (cycleStartResult.shiftReason || '') : '', // 1.73: why this cycle's start moved
            nextShifted: rollback && !!nextCycleStartResult.shiftReason,
            nextShiftReason: nextCycleStartResult.shiftReason || '',
            targetDay: targetDay,
            // 1.70: the note is about the start of this cycle, so it follows that date
            label: `Cycle day ${targetDay}: ${fmtDate(startStr)}${note} ➔ ${fmtDate(nextStartStr)}`,
            previewText: `Day ${targetDay}: this cycle ${fmtDate(startStr)}${note} ➔ next ${fmtDate(nextStartStr)}`
          };
        }
        if (rollback && cycleStartResult.shiftReason) {
          const dayNameTh = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'][cycleStart.getDay()];
          const reasonText = cycleStartResult.shiftReason ? `ติด${cycleStartResult.shiftReason}` : `ติดวันหยุด`;
          shiftNote = ` (เลื่อนเป็นวัน${dayNameTh}ที่ ${cycleStart.getDate()} เพราะ${reasonText})`;
        }

        // 1.70: the note is about the start of this cycle, so it follows that date
        const label = `รอบวันที่ ${targetDay}: ${fmtDate(startStr)}${shiftNote} ➔ ${fmtDate(nextStartStr)}`;
        const preview = `ยึดวันที่ ${targetDay} เป็นหลัก: รอบปัจจุบันเริ่ม ${fmtDate(startStr)}${shiftNote} ➔ ตัดรอบใหม่ ${fmtDate(nextStartStr)}`;

        return {
          start: startStr,
          end: endStr,
          nextStart: nextStartStr,
          startShiftReason: rollback ? (cycleStartResult.shiftReason || '') : '', // 1.73: why this cycle's start moved
          nextShifted: rollback && !!nextCycleStartResult.shiftReason,
          nextShiftReason: nextCycleStartResult.shiftReason || '',
          targetDay: targetDay,
          label: label,
          previewText: preview
        };
      }

