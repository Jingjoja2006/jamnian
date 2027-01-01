      // --- ✏️ TRANSACTION EDIT MODAL ---
      let activeEditTx = null;

      // The goal picker in the edit form applies to savings only (savings expense or savings transfer)
      function editGoalApplicable() {
        if (editTxType.value === 'transfer') {
          return !!(activeEditTx && activeEditTx.type === 'transfer' && (activeEditTx.tagId === 'savings' || String(activeEditTx.tagName).includes('🐷')));
        }
        return editTxType.value === 'expense' && editTxTag.value === 'savings';
      }
      function updateEditGoalVisibility() {
        if (!editTxGoalGroup) return;
        editTxGoalGroup.style.display = ((state.goals || []).length > 0 && editGoalApplicable()) ? 'block' : 'none';
      }

      // 2.0: an entry that a debt is linked to (its starting entry or a repayment) keeps its amount, currency, wallet,
      // type and category: the debt card (Plan → หนี้ยืม) is where those change, so the debt and the wallet stay in step.
      // Note, date and time can still be edited here.
      function applyEditDebtLock(on) {
        [editTxAmount, editTxCurrency, editTxType, editTxAccount, editTxToAccount, editTxTag].forEach(el => { if (el) el.disabled = on; });
        let n = document.getElementById('editTxDebtNote');
        if (!n) {
          n = document.createElement('p');
          n.id = 'editTxDebtNote';
          n.className = 'text-xs text-neutral-600 leading-relaxed mb-1';
          const g = editTxAmount.closest('div');
          if (g && g.parentNode) g.parentNode.insertBefore(n, g);
        }
        n.style.display = on ? 'block' : 'none';
        n.textContent = on ? tr('รายการนี้เชื่อมกับหนี้ยืม แก้ยอด กระเป๋า และประเภทที่การ์ดหนี้ยืม (แผนงาน → หนี้ยืม) ส่วนชื่อรายการ วันที่ และเวลาแก้ที่นี่ได้', 'This entry is linked to a debt. Change its amount, wallet and type on the debt card (Plan → Debts). The note, date and time can be changed here') : '';
      }

      window.openEditModal = function(txId) {
        const tx = state.transactions.find(t => t.id === txId);
        if (!tx) return;
        activeEditTx = tx;

        editTxId.value = tx.id;
        editTxNote.value = tx.note;
        editTxAmount.value = tx.amount;
        fillCurrencySelect(editTxCurrency, [tx.currency]);
        editTxCurrency.value = normalizeCurrencyCode(tx.currency);
        editTxDate.value = tx.date;
        editTxType.value = tx.type;
        editTxTime.value = tx.time || '';
        editPeriodPick = tx.time ? '' : (tx.period || '');
        renderEditPeriodChips();

        editTxAccount.innerHTML = state.accounts.map(acc => `
          <option value="${escapeHtml(acc.id)}">${escapeHtml(acc.name)}</option>
        `).join('');
        editTxAccount.value = tx.accountId;

        editTxToAccount.innerHTML = state.accounts.map(acc => `
          <option value="${escapeHtml(acc.id)}">${escapeHtml(acc.name)}</option>
        `).join('');
        editTxToAccount.value = tx.toAccountId || '';

        // 2.0: the debt category is only for entries the debt feature made (an ordinary entry cannot be moved into it)
        editTxTag.innerHTML = state.tags.filter(tag => tag.id !== 'debt' || tx.tagId === 'debt').map(tag => `
          <option value="${escapeHtml(tag.id)}">${escapeHtml(tag.name)} (${tag.type === 'income' ? 'รับ' : 'จ่าย'})</option>
        `).join('');
        editTxTag.value = tx.tagId || '';

        const isTransfer = tx.type === 'transfer';
        editTxToAccountGroup.style.display = isTransfer ? 'block' : 'none';
        editTxTagGroup.style.display = isTransfer ? 'none' : 'block';
        const toAmtInput = document.getElementById('editTxToAmount');
        if (toAmtInput) {
          toAmtInput.value = isFxTransfer(tx) ? String(tx.toAmount) : '';
          toAmtInput.setAttribute('data-cur', isFxTransfer(tx) ? normalizeCurrencyCode(tx.toCurrency) : '');
        }
        updateEditToAmount();

        if (editTxGoal) {
          editTxGoal.innerHTML = '<option value="">ไม่ผูกเป้าหมาย (ออมทั่วไป)</option>' +
            (state.goals || []).map(g => `<option value="${escapeHtml(g.id)}">🎯 ${escapeHtml(g.name)}</option>`).join('');
          editTxGoal.value = (state.goals || []).some(g => g.id === tx.goalId) ? tx.goalId : '';
        }
        updateEditGoalVisibility();
        renderEditOpeningBtn(tx);
        applyEditDebtLock(debtsLinkedToTx(tx.id).length > 0);

        editModal.style.display = 'flex';
      };

      // 2.0: money that was already in a wallet but was saved as income (e.g. "ยกมา 10,000") can become the wallet's
      // opening amount: it stays in the wallet's money but is no longer this cycle's income.
      function renderEditOpeningBtn(tx) {
        let btn = document.getElementById('editToOpeningBtn');
        if (!btn) {
          const group = editTxAccount.closest('div');
          if (!group || !group.parentNode) return;
          btn = document.createElement('button');
          btn.type = 'button';
          btn.id = 'editToOpeningBtn';
          btn.style.gridColumn = '1 / -1'; // the whole row when the form is a grid
          btn.className = 'adv-only w-full bg-gold-tint border border-gold-border text-gold-deep text-sm font-bold py-2.5 min-h-[44px] rounded-xl cursor-pointer active:scale-95 transition';
          group.parentNode.insertBefore(btn, group.nextSibling);
          btn.addEventListener('click', () => { if (activeEditTx) editIncomeToOpening(activeEditTx); });
        }
        const acc = tx && state.accounts.find(a => a.id === tx.accountId);
        const show = !!(tx && tx.type === 'income' && acc && normalizeCurrencyCode(acc.currency) === normalizeCurrencyCode(tx.currency));
        btn.style.display = show ? '' : 'none';
        btn.textContent = '💼 ' + tr('เปลี่ยนเป็นยอดยกมาของบัญชี (ไม่นับเป็นรายรับ)', "Make it the wallet's opening amount (not income)");
      }
      function editIncomeToOpening(tx) {
        const acc = state.accounts.find(a => a.id === tx.accountId);
        if (!acc) return;
        openActionConfirm({
          icon: '💼',
          title: tr('เปลี่ยนเป็นยอดยกมา?', 'Make it the opening amount?'),
          lines: [tx.note + ' • ' + formatValueByCurrency(tx.amount, tx.currency) + ' → ' + walletNameOut(acc.name),
            tr('รายการนี้จะหายจากรายรับ และกลายเป็นเงินที่อยู่ในบัญชีตั้งแต่แรก ยอดเงินในบัญชีเท่าเดิม', 'The entry leaves the income and becomes money the wallet had from the start. The wallet keeps the same money')],
          confirmLabel: tr('เปลี่ยนเป็นยอดยกมา', 'Make it the opening amount'),
          onConfirm: () => {
            if (!state.transactions.some(t => t.id === tx.id)) return;
            acc.opening = Math.round(((Number(acc.opening) || 0) + Number(tx.amount)) * 100) / 100;
            state.transactions = state.transactions.filter(t => t.id !== tx.id);
            window.closeEditModal();
            markDataModified();
            renderAll();
            triggerToast(tr('เปลี่ยนเป็นยอดยกมาแล้ว', 'Now the opening amount') + ' • ' + walletNameOut(acc.name), '💼');
          }
        });
      }

      window.closeEditModal = function() {
        editModal.style.display = 'none';
        activeEditTx = null;
      };
      // tap anywhere outside the window = cancel (nothing is saved or deleted)
      // (the touch must also start outside, so selecting text inside and lifting the finger outside does not close it)
      let editDownOutside = false;
      editModal.addEventListener('pointerdown', e => { editDownOutside = e.target === editModal; });
      editModal.addEventListener('click', e => { if (e.target === editModal && editDownOutside) window.closeEditModal(); editDownOutside = false; });

      // 1.46: type and category always agree. An income category (e.g. เงินเดือนและรายรับ) is always รายรับ and an
      // expense category is always รายจ่าย, so forgetting to change the type can no longer save a salary as spending.
      // (a debt entry keeps the direction it had: money in for a loan taken / a repayment received, out otherwise)
      const tagTypeOf = id => {
        if (id === 'debt' && activeEditTx && activeEditTx.tagId === 'debt') return activeEditTx.type === 'income' ? 'income' : 'expense';
        const t = state.tags.find(x => x.id === id); return t && t.type === 'income' ? 'income' : 'expense';
      };
      editTxType.addEventListener('change', () => {
        const isTransfer = editTxType.value === 'transfer';
        editTxToAccountGroup.style.display = isTransfer ? 'block' : 'none';
        editTxTagGroup.style.display = isTransfer ? 'none' : 'block';
        if (!isTransfer && tagTypeOf(editTxTag.value) !== editTxType.value) {
          const want = editTxType.value;
          const pick = state.tags.find(t => t.id === (want === 'income' ? 'salary' : 'other') && tagTypeOf(t.id) === want) || state.tags.find(t => tagTypeOf(t.id) === want);
          if (pick) editTxTag.value = pick.id;
        }
        updateEditGoalVisibility();
      });
      editTxTag.addEventListener('change', () => {
        if (editTxType.value !== 'transfer') editTxType.value = tagTypeOf(editTxTag.value);
        updateEditGoalVisibility();
      });

      // 2.0: a transfer to a wallet of another currency asks for the amount that arrived ("ยอดที่ได้รับ (THB)").
      // Empty box: filled from the remembered rate of that pair (if any).
      function editFxCurrencies() {
        if (editTxType.value !== 'transfer') return null;
        const acc = state.accounts.find(a => a.id === editTxAccount.value);
        const to = state.accounts.find(a => a.id === editTxToAccount.value);
        if (!acc || !to || acc.id === to.id) return null;
        const from = normalizeCurrencyCode(acc.currency), toCur = normalizeCurrencyCode(to.currency);
        return from === toCur ? null : { from, to: toCur };
      }
      function updateEditToAmount() {
        const group = document.getElementById('editTxToAmountGroup');
        const input = document.getElementById('editTxToAmount');
        const label = document.getElementById('editTxToAmountLabel');
        if (!group || !input) return;
        const fx = editFxCurrencies();
        group.style.display = fx ? 'block' : 'none';
        if (!fx) return;
        if (label) label.textContent = tr(`ยอดที่ได้รับ (${fx.to})`, `Amount received (${fx.to})`);
        // another destination currency: the old figure no longer fits
        if (input.getAttribute('data-cur') !== fx.to) { input.value = ''; input.setAttribute('data-cur', fx.to); }
        if (!input.value) {
          const rate = fxRateOf(fx.from, fx.to);
          const amt = parseFloat(editTxAmount.value);
          if (rate && amt > 0) input.value = String(round2(amt * rate));
        }
      }
      [editTxType, editTxAccount, editTxToAccount].forEach(el => el.addEventListener('change', updateEditToAmount));

      // 1.80: time of day in the edit window. A typed time wins; a tapped period keeps only the period; "ไม่ระบุ" clears both.
      var editPeriodPick = '';
      function editTimeValue() { return TIME_RE.test(editTxTime.value) ? editTxTime.value : ''; }
      function renderEditPeriodChips() {
        const cur = editTimeValue() ? periodOfTime(editTimeValue()) : editPeriodPick;
        editTxPeriodChips.innerHTML = TIME_PERIODS.map(p => {
          const on = cur === p.id;
          return `<button type="button" data-period="${p.id}" aria-pressed="${on}" class="period-chip text-sm font-medium border px-3 py-1.5 min-h-[44px] rounded-full transition cursor-pointer ${on ? 'bg-gold-tint border-gold-border text-gold-deep font-bold' : 'bg-canvas border-neutral-200 text-obsidian'}">${p.icon} ${escapeHtml(tr(p.th, p.en))}</button>`;
        }).join('');
      }
      editTxPeriodChips.addEventListener('click', e => {
        const b = e.target.closest('[data-period]');
        if (!b) return;
        editTxTime.value = '';
        editPeriodPick = b.getAttribute('data-period');
        renderEditPeriodChips();
      });
      editTxTime.addEventListener('input', () => { editPeriodPick = ''; renderEditPeriodChips(); });
      editTxTime.addEventListener('change', () => { editPeriodPick = ''; renderEditPeriodChips(); });
      editTxTimeClear.addEventListener('click', () => { editTxTime.value = ''; editPeriodPick = ''; renderEditPeriodChips(); });
      // moving an entry to another day drops its exact time (it was the time of the old day) and keeps its period
      editTxDate.addEventListener('change', () => {
        const tx = activeEditTx;
        if (!tx || !tx.time) return;
        if (editTxDate.value && editTxDate.value !== tx.date && editTxTime.value === tx.time) {
          editPeriodPick = periodOfTime(tx.time);
          editTxTime.value = '';
          renderEditPeriodChips();
        }
      });
      // text for the history row and the change list: "🌄 08:15", "🌄" (period only) or ''
      function timeBadge(t) {
        const p = periodInfo(txPeriod(t));
        if (!p) return '';
        return t.time ? p.icon + ' ' + t.time : p.icon;
      }

      // 2.0: a row of the list opens with Enter or Space too (keyboard, switch control)
      transactionTableBody.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const row = e.target.closest && e.target.closest('tr[data-action="openEditModal"]');
        if (!row) return;
        e.preventDefault();
        row.click();
      });
      function renderTable(filtered) {
        if (filtered.length === 0) {
          transactionTableWrapper.style.display = 'none';
          emptyTransactionsState.style.display = 'block';
          return;
        }

        transactionTableWrapper.style.display = 'block';
        emptyTransactionsState.style.display = 'none';

        // Two-line rows: the description wraps (never truncated) and the amount always stays fully visible.
        transactionTableBody.innerHTML = filtered.map(tx => {
          const isIncome = tx.type === 'income';
          const isTransfer = tx.type === 'transfer';

          let subLabel = tx.accountName || 'บัญชีหลัก';
          if (isTransfer) {
            subLabel = `${tx.accountName} ➔ ${tx.toAccountName || ''}`;
          }
          if (tx.goalId) {
            const rowGoal = (state.goals || []).find(g => g.id === tx.goalId);
            if (rowGoal) subLabel += ' • 🎯 ' + rowGoal.name;
          }

          const curr = normalizeCurrencyCode(tx.currency);
          // short dd-MMM inside one day or month; full dd-MMM-yy when the list can span years
          const dateLabel = (state.activePeriod === 'yearly' || state.activePeriod === 'custom') ? fmtDate(tx.date) : fmtDateShort(tx.date);

          let sign = '-';
          let textColorClass = 'text-obsidian';
          if (isIncome) {
            sign = '+';
            textColorClass = 'text-emerald-700';
          } else if (isTransfer) {
            sign = '🔄 ';
            textColorClass = 'text-amber-700';
          }

          return `
            <tr class="hover:bg-neutral-50 transition border-b border-neutral-100 cursor-pointer" data-action="openEditModal" data-arg="${escapeHtml(tx.id)}" role="button" tabindex="0" aria-label="แก้ไขรายการ ${escapeHtml(tx.note)}">
              <td class="px-2 py-3 align-top text-xs text-neutral-600 tabular-nums whitespace-nowrap">${escapeHtml(dateLabel)}${timeBadge(tx) ? `<div class="mt-0.5 leading-tight" data-time-badge>${escapeHtml(timeBadge(tx))}</div>` : ''}</td>
              <td class="px-2 py-3 align-top min-w-0">
                <div class="text-sm text-obsidian font-semibold break-words leading-snug" data-user>${escapeHtml(tx.note)}</div>
                <div class="text-xs text-neutral-600 mt-0.5 break-words leading-snug">${escapeHtml(subLabel)}</div>
                <span class="mt-1 bg-neutral-100 border border-neutral-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1 text-xs text-neutral-700 font-semibold max-w-full">
                  <span class="w-2 h-2 rounded-full inline-block shrink-0" style="background:${escapeHtml(tx.tagColor || '#404040')}"></span>
                  <span class="break-words">${escapeHtml(tx.tagName)}</span>
                </span>
              </td>
              <td class="px-2 py-3 align-top text-right text-sm font-bold tabular-nums whitespace-nowrap ${textColorClass}">
                ${sign}${formatValueByCurrency(tx.amount, curr)}${isFxTransfer(tx) ? `<div class="text-xs font-semibold text-neutral-600 mt-0.5" data-fx-to>➔ ${escapeHtml(formatValueByCurrency(txToSide(tx).amount, txToSide(tx).currency))}</div>` : ''}
              </td>
            </tr>
          `;
        }).join('');

      }

      const TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

      function historySummaryTitle() {
        if (state.activePeriod === 'daily') {
          const day = state.historySelectedDay || todayStr;
          if (day === todayStr) return '📊 สรุปวันนี้';
          if (day === addDaysStr(todayStr, -1)) return '📊 สรุปเมื่อวาน';
          return '📊 สรุปวันที่ ' + formatThaiDate(day);
        }
        if (state.activePeriod === 'monthly') {
          const ym = state.historySelectedMonth || todayStr.slice(0, 7);
          const m = parseInt(ym.slice(5, 7), 10);
          return '📊 สรุปเดือน' + (TH_MONTHS[m - 1] || ym) + ' ' + yearNum(ym.slice(0, 4));
        }
        if (state.activePeriod === 'yearly') {
          const y = state.historySelectedYear || todayStr.slice(0, 4);
          return '📊 สรุปทั้งปี ' + yearLabel(y);
        }
        return '📊 สรุปช่วงที่เลือก';
      }

      function renderHistorySummary(filtered) {
        scheduleFitAmounts();
        const summaryPills = document.getElementById('historySummaryPills');
        if (!summaryPills) return;
        const titleEl = document.getElementById('historySummaryTitle');
        if (titleEl) titleEl.textContent = historySummaryTitle();
        const countEl = document.getElementById('historySummaryCount');
        if (countEl) countEl.textContent = filtered.length + ' รายการ';

        const sumPerCurr = {};
        filtered.forEach(t => {
          // 2.0: a cross-currency transfer counts in one currency (txMoneySide)
          const side = txMoneySide(t, state.accountFilter);
          const c = side.currency;
          if (!sumPerCurr[c]) sumPerCurr[c] = { income: 0, expense: 0, savings: 0 };
          // 1.68: savings is not "จ่าย"; it is shown on its own line and still leaves "สุทธิ"
          // 2.0: the same rules as the salary card (savings / investment wallets kept apart unless one wallet is shown)
          const bk = txMoneyBucket(t, state.accountFilter && state.accountFilter !== 'all');
          if (bk) sumPerCurr[c][bk.k] += bk.s * side.amount;
        });
        let currs = Object.keys(sumPerCurr);
        if (currs.length === 0) { sumPerCurr.THB = { income: 0, expense: 0, savings: 0 }; currs = ['THB']; }
        currs.sort((a, b) => (a === 'THB' ? -1 : b === 'THB' ? 1 : a.localeCompare(b)));

        const box = (label, value, color) => `
          <div class="bg-white rounded-xl border border-neutral-200 px-2 py-2 text-center min-w-0">
            <span class="block text-xs font-bold text-neutral-600">${label}</span>
            <span class="fit-amt text-sm font-bold ${color} leading-tight">${value}</span>
          </div>`;
        summaryPills.innerHTML = currs.map(c => {
          const income = round2(sumPerCurr[c].income);
          const expense = round2(sumPerCurr[c].expense);
          const savings = round2(sumPerCurr[c].savings);
          const net = round2(income - expense - savings);
          return `
            <div class="space-y-1">
              ${currs.length > 1 ? `<span class="block text-xs font-bold text-neutral-600">${escapeHtml(c)}</span>` : ''}
              <div class="hist-sum-grid grid grid-cols-3 gap-2">
                ${box('จ่าย', (expense > 0 ? '-' : '') + formatValueByCurrency(expense, c), expense > 0 ? 'text-rose-600' : 'text-obsidian')}
                ${box('รับ', (income > 0 ? '+' : '') + formatValueByCurrency(income, c), income > 0 ? 'text-emerald-700' : 'text-obsidian')}
                ${box('สุทธิ', (net > 0 ? '+' : '') + formatValueByCurrency(net, c), net < 0 ? 'text-rose-600' : 'text-obsidian')}
              </div>
              ${savings > 0 ? `<p class="text-xs font-bold text-gold-deep text-center">${escapeHtml(tr('🐷 ออม ', '🐷 Saved ')) + formatValueByCurrency(savings, c)} <span class="font-normal text-neutral-600">${escapeHtml(tr('(ไม่นับเป็นรายจ่าย)', '(not counted as spending)'))}</span></p>` : ''}
            </div>`;
        }).join('');
      }

      let trendChart = null;
      let categoryChart = null;
      let timeChart = null;
      let weekdayChart = null;

      // 1.80: two small bar charts: spending by time of day (only entries that have a time or a period) and by day of the week
      function renderTimeCharts(currFiltered, targetCurrency, chartFontFamily) {
        const timeCanvas = document.getElementById('timeChartCanvas');
        const weekCanvas = document.getElementById('weekdayChartCanvas');
        if (!timeCanvas || !weekCanvas) return;
        const spend = currFiltered.filter(isSpendTx);
        const timeSums = { m: 0, n: 0, e: 0 };
        let withTime = 0;
        spend.forEach(t => { const p = txPeriod(t); if (p && timeSums[p] !== undefined) { timeSums[p] = round2(timeSums[p] + t.amount); withTime++; } });
        const weekSums = [0, 0, 0, 0, 0, 0, 0];
        spend.forEach(t => { const d = new Date(t.date + 'T12:00:00').getDay(); weekSums[d] = round2(weekSums[d] + t.amount); });
        const cur = ` (${targetCurrency})`;
        document.getElementById('timeChartTitle').textContent = tr('รายจ่ายตามช่วงเวลาของวัน', 'Spending by time of day') + cur;
        document.getElementById('weekdayChartTitle').textContent = tr('รายจ่ายตามวันในสัปดาห์', 'Spending by day of the week') + cur;
        document.getElementById('timeChartNote').textContent = spend.length === 0
          ? tr('ยังไม่มีรายจ่ายในช่วงนี้', 'No spending in this period yet')
          : (withTime === 0
            ? tr('ยังไม่มีรายการที่ระบุเวลา รายการที่ลงสดจะมีเวลาให้เอง รายการย้อนหลังเลือกช่วงได้', 'No entries with a time yet. Entries logged live get the time; for back-dated ones you can pick a time of day')
            : tr(`คำนวณจาก ${withTime} จาก ${spend.length} รายการ ที่มีเวลาหรือช่วง`, `Based on ${withTime} of ${spend.length} entries that have a time or period`));
        const barColor = isDark() ? '#E5E5E5' : '#D4AF37';
        const mk = (canvas, old, labels, data, size) => {
          if (old) old.destroy();
          return new Chart(canvas.getContext('2d'), {
            type: 'bar',
            data: { labels, datasets: [{ label: tr('รายจ่าย', 'Spending') + cur, data, backgroundColor: barColor, borderRadius: 6 }] },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false }, tooltip: { enabled: !isPrivacyOn() } },
              scales: {
                y: { beginAtZero: true, ticks: { display: !isPrivacyOn(), font: { family: chartFontFamily, size: 10 } } },
                x: { ticks: { font: { family: chartFontFamily, size } } }
              }
            }
          });
        };
        timeChart = mk(timeCanvas, timeChart, TIME_PERIODS.map(p => p.icon + ' ' + tr(p.th, p.en)), [timeSums.m, timeSums.n, timeSums.e], 11);
        const dayNames = isEn() ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
        weekdayChart = mk(weekCanvas, weekdayChart, dayNames, weekSums, 11);
      }

      function renderCharts(filtered, sDateStr, eDateStr, targetCurrency) {
        const currFiltered = filtered.filter(t => normalizeCurrencyCode(t.currency) === targetCurrency);

        trendChartTitle.textContent = `แนวโน้มในช่วงเวลาที่เลือก (${targetCurrency})`;
        categoryChartTitle.textContent = `สัดส่วนรายจ่ายแยกตามหมวดหมู่ (${targetCurrency})`;

        if (typeof Chart === 'undefined') return;

        const chartFontFamily = '"IBM Plex Sans Thai", "Plus Jakarta Sans", sans-serif';
        
        const sDate = parseLocalDate(sDateStr);
        const eDate = parseLocalDate(eDateStr);
        const diffDays = Math.max(0, daysBetweenStr(sDateStr, eDateStr));

        let labels = [];
        let incomeSeries = [];
        let expenseSeries = [];

        if (diffDays <= 12) {
          for (let i = 0; i <= diffDays; i++) {
            const dStr = addDaysStr(sDateStr, i);
            labels.push(fmtDateShort(dStr));
            const dayTxs = currFiltered.filter(t => t.date === dStr);
            incomeSeries.push(dayTxs.filter(t => t.type === 'income' && !isDebtTx(t)).reduce((s, t) => round2(s + t.amount), 0));
            expenseSeries.push(dayTxs.filter(isSpendTx).reduce((s, t) => round2(s + t.amount), 0));
          }
        } else if (diffDays <= 90) {
          let currentDate = new Date(sDate.getTime());
          while (currentDate <= eDate) {
            const weekEnd = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate() + 6);
            const labelStr = `${fmtDateShort(toDateStr(currentDate))} ~ ${fmtDateShort(toDateStr(weekEnd > eDate ? eDate : weekEnd))}`;
            labels.push(labelStr);
            
            const weekTxs = currFiltered.filter(t => t.date >= toDateStr(currentDate) && t.date <= toDateStr(weekEnd > eDate ? eDate : weekEnd));
            incomeSeries.push(weekTxs.filter(t => t.type === 'income' && !isDebtTx(t)).reduce((s, t) => round2(s + t.amount), 0));
            expenseSeries.push(weekTxs.filter(isSpendTx).reduce((s, t) => round2(s + t.amount), 0));
            
            currentDate.setDate(currentDate.getDate() + 7);
          }
        } else {
          const monthNames = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
          let currentDate = new Date(sDate.getFullYear(), sDate.getMonth(), 1);
          const endLimit = new Date(eDate.getFullYear(), eDate.getMonth() + 1, 1);
          while (currentDate < endLimit) {
            const y = currentDate.getFullYear();
            const m = currentDate.getMonth();
            const mStr = `${y}-${String(m + 1).padStart(2, '0')}`;
            labels.push(dateEra() === 'en' && !isEn() ? `${monthNames[m]} ${String(y + 543).slice(2)}` : fmtMonth(mStr));
            
            const monthTxs = currFiltered.filter(t => t.date.startsWith(mStr));
            incomeSeries.push(monthTxs.filter(t => t.type === 'income' && !isDebtTx(t)).reduce((s, t) => round2(s + t.amount), 0));
            expenseSeries.push(monthTxs.filter(isSpendTx).reduce((s, t) => round2(s + t.amount), 0));
            
            currentDate.setMonth(currentDate.getMonth() + 1);
          }
        }

        if (Chart.defaults) {
          Chart.defaults.color = isDark() ? '#D4D4D4' : '#525252';
          Chart.defaults.borderColor = isDark() ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.10)';
        }
        const trendCtx = document.getElementById('trendChartCanvas').getContext('2d');
        if (trendChart) trendChart.destroy();
        trendChart = new Chart(trendCtx, {
          type: 'bar',
          data: {
            labels,
            datasets: [
              {
                label: tr('รายรับ', 'Income') + ` (${targetCurrency})`,
                data: incomeSeries,
                backgroundColor: '#D4AF37',
                borderRadius: 4
              },
              {
                label: tr('รายจ่าย', 'Spending') + ` (${targetCurrency})`,
                data: expenseSeries,
                backgroundColor: isDark() ? '#E5E5E5' : '#121212',
                borderRadius: 4
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'bottom', labels: { boxWidth: 12, font: { family: chartFontFamily, size: 11 } } },
              tooltip: { enabled: !isPrivacyOn() }
            },
            scales: {
              y: { beginAtZero: true, ticks: { display: !isPrivacyOn(), font: { family: chartFontFamily, size: 10 } } },
              x: { ticks: { font: { family: chartFontFamily, size: 10 } } }
            }
          }
        });

        // 1.70: a Map, so a category named "constructor" or "__proto__" is counted like any other
        const expenseByTag = new Map();
        currFiltered.filter(isSpendTx).forEach(t => {
          if (!expenseByTag.has(t.tagName)) {
            expenseByTag.set(t.tagName, { amount: 0, color: t.tagColor || '#404040' });
          }
          const e = expenseByTag.get(t.tagName);
          e.amount = round2(e.amount + t.amount);
        });

        const catEntries = Array.from(expenseByTag.entries()).sort((a, b) => b[1].amount - a[1].amount);
        const catLabels = catEntries.length > 0 ? catEntries.map(e => (isEn() ? (trPiece(e[0]) || e[0]) : e[0])) : [tr('ยังไม่มีรายจ่าย', 'No spending yet')];
        const catData = catEntries.length > 0 ? catEntries.map(e => e[1].amount) : [0];
        const catColors = catEntries.length > 0 ? catEntries.map(e => (isDark() && /^#(121212|1a1a1a|262626|000000)$/i.test(e[1].color) ? '#E5E5E5' : e[1].color)) : [isDark() ? '#3A3A3E' : '#E5E5E5'];

        const catCtx = document.getElementById('categoryChartCanvas').getContext('2d');
        if (categoryChart) categoryChart.destroy();
        categoryChart = new Chart(catCtx, {
          type: 'bar',
          data: {
            labels: catLabels,
            datasets: [
              {
                label: tr('รายจ่าย', 'Spending') + ` (${targetCurrency})`,
                data: catData,
                backgroundColor: catColors,
                borderRadius: 6
              }
            ]
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: { enabled: !isPrivacyOn() }
            },
            scales: {
              x: { beginAtZero: true, ticks: { display: !isPrivacyOn(), font: { family: chartFontFamily, size: 10 } } },
              y: { ticks: { font: { family: chartFontFamily, size: 11 } } }
            }
          }
        });

        renderTimeCharts(currFiltered, targetCurrency, chartFontFamily);
      }

