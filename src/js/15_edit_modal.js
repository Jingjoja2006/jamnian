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

        editTxAccount.innerHTML = state.accounts.map(acc => `
          <option value="${escapeHtml(acc.id)}">${escapeHtml(acc.name)}</option>
        `).join('');
        editTxAccount.value = tx.accountId;

        editTxToAccount.innerHTML = state.accounts.map(acc => `
          <option value="${escapeHtml(acc.id)}">${escapeHtml(acc.name)}</option>
        `).join('');
        editTxToAccount.value = tx.toAccountId || '';

        editTxTag.innerHTML = state.tags.map(tag => `
          <option value="${escapeHtml(tag.id)}">${escapeHtml(tag.name)} (${tag.type === 'income' ? 'รับ' : 'จ่าย'})</option>
        `).join('');
        editTxTag.value = tx.tagId || '';

        const isTransfer = tx.type === 'transfer';
        editTxToAccountGroup.style.display = isTransfer ? 'block' : 'none';
        editTxTagGroup.style.display = isTransfer ? 'none' : 'block';

        if (editTxGoal) {
          editTxGoal.innerHTML = '<option value="">ไม่ผูกเป้าหมาย (ออมทั่วไป)</option>' +
            (state.goals || []).map(g => `<option value="${escapeHtml(g.id)}">🎯 ${escapeHtml(g.name)}</option>`).join('');
          editTxGoal.value = (state.goals || []).some(g => g.id === tx.goalId) ? tx.goalId : '';
        }
        updateEditGoalVisibility();

        editModal.style.display = 'flex';
      };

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
      const tagTypeOf = id => { const t = state.tags.find(x => x.id === id); return t && t.type === 'income' ? 'income' : 'expense'; };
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
            <tr class="hover:bg-neutral-50 transition border-b border-neutral-100 cursor-pointer" data-action="openEditModal" data-arg="${escapeHtml(tx.id)}" role="button" aria-label="แก้ไขรายการ ${escapeHtml(tx.note)}">
              <td class="px-2 py-3 align-top text-xs text-neutral-600 tabular-nums whitespace-nowrap">${escapeHtml(dateLabel)}</td>
              <td class="px-2 py-3 align-top min-w-0">
                <div class="text-sm text-obsidian font-semibold break-words leading-snug">${escapeHtml(tx.note)}</div>
                <div class="text-xs text-neutral-600 mt-0.5 break-words leading-snug">${escapeHtml(subLabel)}</div>
                <span class="mt-1 bg-neutral-100 border border-neutral-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1 text-xs text-neutral-700 font-semibold max-w-full">
                  <span class="w-2 h-2 rounded-full inline-block shrink-0" style="background:${escapeHtml(tx.tagColor || '#404040')}"></span>
                  <span class="break-words">${escapeHtml(tx.tagName)}</span>
                </span>
              </td>
              <td class="px-2 py-3 align-top text-right text-sm font-bold tabular-nums whitespace-nowrap ${textColorClass}">
                ${sign}${formatValueByCurrency(tx.amount, curr)}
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
          const c = normalizeCurrencyCode(t.currency);
          if (!sumPerCurr[c]) sumPerCurr[c] = { income: 0, expense: 0, savings: 0 };
          // 1.68: savings is not "จ่าย"; it is shown on its own line and still leaves "สุทธิ"
          if (isSavingsTx(t)) sumPerCurr[c].savings += t.amount;
          else if (t.type === 'income') sumPerCurr[c].income += t.amount;
          else if (t.type === 'expense') sumPerCurr[c].expense += t.amount;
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
            incomeSeries.push(dayTxs.filter(t => t.type === 'income').reduce((s, t) => round2(s + t.amount), 0));
            expenseSeries.push(dayTxs.filter(isSpendTx).reduce((s, t) => round2(s + t.amount), 0));
          }
        } else if (diffDays <= 90) {
          let currentDate = new Date(sDate.getTime());
          while (currentDate <= eDate) {
            const weekEnd = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate() + 6);
            const labelStr = `${fmtDateShort(toDateStr(currentDate))} ~ ${fmtDateShort(toDateStr(weekEnd > eDate ? eDate : weekEnd))}`;
            labels.push(labelStr);
            
            const weekTxs = currFiltered.filter(t => t.date >= toDateStr(currentDate) && t.date <= toDateStr(weekEnd > eDate ? eDate : weekEnd));
            incomeSeries.push(weekTxs.filter(t => t.type === 'income').reduce((s, t) => round2(s + t.amount), 0));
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
            incomeSeries.push(monthTxs.filter(t => t.type === 'income').reduce((s, t) => round2(s + t.amount), 0));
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
      }

