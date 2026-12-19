      // Notification Center & Paycheck Automation
      const notificationCenterModal = document.getElementById('notificationCenterModal');
      const notificationBadgeCount = document.getElementById('notificationBadgeCount');
      const notificationListContainer = document.getElementById('notificationListContainer');

      window.openNotificationCenterModal = function() {
        updateNotificationCenterBadge();
        if (notificationCenterModal) notificationCenterModal.style.display = 'flex';
      };

      window.closeNotificationCenterModal = function() {
        if (notificationCenterModal) notificationCenterModal.style.display = 'none';
      };

      // 1.77: the backup reminder is decided once a day, at the first open of the day: is anything not backed up
      // (or never backed up, or a month since the last backup)? Entries added later that day do not change it.
      function backupReminderToday() {
        if (typeof vaultSealed !== 'undefined' && vaultSealed) return false; // data still locked behind the PIN
        if (state.backupRemindDay !== todayStr) {
          const info = getBackupDueInfo();
          state.backupRemindDay = todayStr;
          state.backupRemindDue = info.isQuarterlyDue || info.unsaved >= 1 || (!state.everExported && state.transactions.length > 0);
          saveState();
        }
        return state.backupRemindDue === true;
      }

      // ---------- NOTIFICATION CENTER ("จำเนียรบอก") ----------
      // Every message has a type (user can switch the type off), a severity (urgent / warning / info)
      // and a key that includes the cycle, date or bucket so a message appears once and can come back later.
      const NOTIFY_TYPES = {
        budget:        { label: 'งบไลฟ์สไตล์ใกล้หมดหรือเกินงบ' },
        daily:         { label: 'ใกล้ถึงหรือเกินงบรายวัน' },
        pace:          { label: 'ใช้จ่ายเร็วกว่าเวลาในรอบ' },
        bills:         { label: 'บิลรายเดือนใกล้ถึงกำหนด' },
        summary:       { label: 'สรุปเมื่อจบรอบงบ' },
        goal:          { label: 'ความคืบหน้าเป้าหมายออมเงิน' },
        uncategorized: { label: 'รายการที่ยังไม่มีหมวดหมู่' },
        backup:        { label: 'เตือนสำรองข้อมูล' },
        paycheck:      { label: 'ถึงรอบเงินเดือนออก' },
        holiday:       { label: 'วันหยุดธนาคารและการเลื่อนรอบงบ' },
        installment:   { label: 'รายการผ่อน (ก่อนวันตัด งวดสุดท้าย ผ่อนจบ)' }
      };
      const NOTIFY_SEVERITY_RANK = { urgent: 0, warning: 1, info: 2 };
      const MAX_VISIBLE_NOTIFICATIONS = 3;
      let displayedNotifications = [];

      function notifyEnabled(type) {
        return !(state.notifyPrefs && state.notifyPrefs[type] === false);
      }

      function getNextBillDate(rec) {
        const year = parseInt(todayStr.slice(0, 4), 10);
        const month = parseInt(todayStr.slice(5, 7), 10);
        const dateFor = (yy, mm) => {
          const realYear = mm > 12 ? yy + 1 : yy;
          const realMonth = mm > 12 ? mm - 12 : mm;
          const last = new Date(realYear, realMonth, 0).getDate();
          const day = Math.min(Math.max(parseInt(rec.dayOfMonth, 10) || 1, 1), last);
          return `${realYear}-${String(realMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        };
        const alreadyPostedThisMonth = rec.lastProcessedMonth === todayStr.slice(0, 7);
        const candidate = dateFor(year, alreadyPostedThisMonth ? month + 1 : month);
        return candidate >= todayStr ? candidate : null;
      }

      function buildNotifications() {
        const list = [];
        const readKeys = new Set(Array.isArray(state.readNotificationKeys) ? state.readNotificationKeys : []);
        const thb = v => formatValueByCurrency(v, 'THB');
        const add = (type, severity, key, icon, title, desc, action) => {
          if (!notifyEnabled(type)) return;
          const item = { type, severity, key, icon, title, desc, action: action || null, isRead: readKeys.has(key) };
          list.push(item);
          return item;
        };

        const win = getBudgetDateWindow();
        const budgetAmt = effectiveBudgetTHB(win);
        const spent = getLivingSpentTHB(win);
        const totalDays = Math.max(1, daysBetweenStr(win.start, win.end) + 1);
        const elapsedDays = Math.min(totalDays, Math.max(1, daysBetweenStr(win.start, todayStr) + 1));
        const timePct = (elapsedDays / totalDays) * 100;
        const cycleDayMode = state.budget.mode !== 'customRange';

        // 1. Budget alerts
        // 2.0: every day while the spending stays at 80%+ (the key holds today's date: "รับทราบ" hides it until tomorrow).
        // The button opens the budget setting, so the user can raise the budget, or just tap "รับทราบ".
        const budgetAct = { label: 'ปรับงบ', kind: 'settings', arg: 'budget' };
        if (budgetAmt > 0) {
          const pct = Math.round((spent / budgetAmt) * 100);
          if (pct >= 100) {
            add('budget', 'urgent', `danger_overbudget_${win.start}_${todayStr}`, '🚨', 'งบไลฟ์สไตล์ใช้เกินวงเงินแล้ว!',
              `ยอดใช้จ่ายไลฟ์สไตล์ในรอบนี้ (${thb(spent)}) เกินงบที่ตั้งไว้ ${thb(spent - budgetAmt)} แล้ว ระวังการใช้เงินจนจบรอบ`,
              budgetAct);
          } else if (pct >= 80) {
            add('budget', 'warning', `warning_nearbudget_${win.start}_${todayStr}`, '⚠️', 'งบไลฟ์สไตล์ใกล้แตะวงเงิน (80%+)',
              `ใช้จ่ายไลฟ์สไตล์ไปแล้ว ${pct}% (${thb(spent)} / ${thb(budgetAmt)}) เหลือใช้ได้อีก ${thb(budgetAmt - spent)} ระวังการใช้เงิน`,
              budgetAct);
          } else if (totalDays >= 7 && pct >= 40 && timePct <= 85 && (pct - timePct) >= 25) {
            // 2. Spending faster than the calendar
            const projected = (spent / elapsedDays) * totalDays;
            add('pace', 'warning', `pace_${win.start}`, '🏃', 'ใช้จ่ายเร็วกว่าเวลาในรอบ',
              `ผ่านไป ${Math.round(timePct)}% ของรอบ แต่ใช้งบไปแล้ว ${pct}% (${thb(spent)} / ${thb(budgetAmt)})` +
              (projected > budgetAmt ? ` ถ้าใช้ในอัตรานี้ต่อไป คาดว่าจะใช้ถึง ${thb(projected)} ก่อนสิ้นรอบ` : ''),
              { label: 'ดูรายการ', kind: 'screen', arg: 'screen-list' });
          }
        }

        // 2b. Today's own allowance (informational: nothing is blocked)
        const daily = getDailyBudgetInfo(win, budgetAmt, spent);
        if (daily && daily.level === 100) {
          add('daily', 'warning', `daily100_${todayStr}`, '💸', 'ใช้เกินงบวันนี้แล้ว',
            `ใช้ไป ${thb(daily.todaySpent)} จากงบวันนี้ ${thb(daily.limit)}` +
            (daily.remainingAfter > 0 ? ` • พรุ่งนี้จะเหลือวันละ ${thb(daily.tomorrow)} (ลดจากวันนี้ ${thb(daily.limit)})` : ' • งบรอบนี้หมดแล้ว'),
            { label: 'ดูสรุปวันนี้', kind: 'screen', arg: 'screen-chat' });
        } else if (daily && daily.level === 80) {
          add('daily', 'info', `daily80_${todayStr}`, '🧮', 'ใกล้ถึงงบวันนี้',
            `ใช้ไป ${Math.round(daily.pct)}% ของงบวันนี้ (${thb(daily.todaySpent)} / ${thb(daily.limit)}) เหลืออีก ${thb(daily.limit - daily.todaySpent)}`,
            { label: 'ดูสรุปวันนี้', kind: 'screen', arg: 'screen-chat' });
        }

        // 3. Bills due within 3 days
        state.recurring.forEach(rec => {
          const due = getNextBillDate(rec);
          if (!due) return;
          const days = daysBetweenStr(todayStr, due);
          if (days < 0 || days > 3) return;
          const acc = state.accounts.find(a => a.id === rec.accountId) || state.accounts[0];
          add('bills', days <= 1 ? 'warning' : 'info', `bill_${rec.id}_${due}`, '📅',
            days === 0 ? `บิล "${rec.title}" ถึงกำหนดวันนี้` : `บิล "${rec.title}" อีก ${days} วันถึงกำหนด`,
            `ยอด ${formatValueByCurrency(rec.amount, acc ? acc.currency : 'THB')} ตัดวันที่ ${formatThaiDate(due)} แอปจะจดบิลนี้ให้เองในวันนั้น ตรวจดูว่าเงินพอ`,
            { label: 'ดูบิลรายเดือน', kind: 'settings', arg: 'recurring' });
        });

        // 3b. Installments: 3 days before the due day, the last one, and a "paid off" note for 30 days
        (state.installments || []).forEach(inst => {
          const acc = state.accounts.find(a => a.id === inst.accountId) || state.accounts[0];
          const cur = acc ? acc.currency : 'THB';
          if (inst.finishedDate) {
            const since = daysBetweenStr(inst.finishedDate, todayStr);
            if (since >= 0 && since <= 30) {
              add('installment', 'info', `inst_done_${inst.id}`, '🎉', `ยินดีด้วย${displayName() ? ' ' + displayName() : ''}! ผ่อน "${inst.title}" ครบแล้ว!`,
                `เคยผ่อนเดือนละ ${formatValueByCurrency(installmentAmount(inst, 1), cur)} ลองเอาเงินก้อนนี้ไปออมเข้าเป้าหมายแทน เช่น พิมพ์ "ออม ${Math.round(installmentAmount(inst, 1))}"`,
                { label: 'ดูเป้าหมายออม', kind: 'settings', arg: 'goal' });
            }
            return;
          }
          const due = installmentNextDue(inst);
          if (!due) return;
          const days = daysBetweenStr(todayStr, due);
          if (days < 0 || days > 3) return;
          const n = inst.paidCount + 1;
          const isLast = n === inst.months;
          add('installment', days <= 1 ? 'warning' : 'info', `inst_due_${inst.id}_${due}`, isLast ? '🏁' : '💳',
            (isLast ? `งวดสุดท้ายแล้ว! ` : '') + (days === 0 ? `ค่าผ่อน "${inst.title}" ตัดวันนี้` : `ค่าผ่อน "${inst.title}" อีก ${days} วันถึงกำหนด`),
            `งวด ${n}/${inst.months} ยอด ${formatValueByCurrency(installmentAmount(inst, n), cur)} ตัดวันที่ ${fmtDate(due)} แอปจะจดให้เองในวันนั้น`,
            { label: 'ดูรายการผ่อน', kind: 'settings', arg: 'installments' });
        });

        // 4. Summary of the cycle that just ended (first 7 days of a new cycle)
        if (cycleDayMode && daysBetweenStr(win.start, todayStr) <= 6) {
          const prev = getBudgetDateWindow(addDaysStr(win.start, -1));
          const prevTxs = state.transactions.filter(t => t.date >= prev.start && t.date <= prev.end);
          if (prevTxs.length > 0) {
            const prevSpent = getLivingSpentTHB(prev);
            const prevSaved = sumAmounts(prevTxs.filter(t => normalizeCurrencyCode(t.currency) === 'THB' && isSavingsTx(t)));
            const pctPrev = budgetAmt > 0 ? Math.round((prevSpent / budgetAmt) * 100) : null;
            add('summary', 'info', `cyclesummary_${win.start}`, pctPrev !== null && pctPrev <= 100 ? '🎉' : '📊',
              pctPrev === null ? 'สรุปรอบงบที่ผ่านมา' : (pctPrev <= 100 ? 'รอบที่แล้ว ใช้ไม่เกินงบ' : 'รอบที่แล้ว ใช้เกินงบ'),
              `รอบ ${formatThaiDate(prev.start)} – ${formatThaiDate(prev.end)} ใช้งบไลฟ์สไตล์ ${thb(prevSpent)}` +
              (pctPrev !== null ? ` จาก ${thb(budgetAmt)} (${pctPrev}%)` : '') +
              (prevSaved > 0 ? ` • ออมได้ ${thb(prevSaved)}` : ''),
              { label: 'ดูรายงานรอบนั้น', kind: 'stats', arg: { start: prev.start, end: prev.end } });
          }
        }

        // 5. Savings goals
        const goalsInfo = getGoalsProgress();
        goalsInfo.forEach(goal => {
          const threshold = [100, 75, 50, 25].find(t => goal.pct >= t);
          if (threshold) {
            add('goal', 'info', `goal_${goal.id}_${goal.target}_${threshold}`, threshold === 100 ? '🏆' : '🎯',
              threshold === 100 ? `ถึงเป้าหมาย "${goal.name}" แล้ว!` : `ออมถึง ${threshold}% ของเป้าหมาย "${goal.name}"`,
              `ออมได้ ${thb(goal.saved)} จาก ${thb(goal.target)}`,
              { label: 'ดูเป้าหมาย', kind: 'settings', arg: 'goal' });
          }
        });
        const openGoals = goalsInfo.filter(g => g.pct < 100);
        if (openGoals.length > 0 && timePct >= 50) {
          const cycleSaved = sumAmounts(state.transactions.filter(t =>
            t.date >= win.start && t.date <= win.end && normalizeCurrencyCode(t.currency) === 'THB' && isSavingsTx(t)));
          if (cycleSaved === 0) {
            const names = openGoals.slice(0, 2).map(g => `"${g.name}"`).join(', ') + (openGoals.length > 2 ? ` และอีก ${openGoals.length - 2} เป้าหมาย` : '');
            const example = openGoals[0].keywords[1] || openGoals[0].keywords[0] || 'ออม';
            add('goal', 'info', `goalnosave_${win.start}`, '🐷', 'รอบนี้ยังไม่ได้ออมเลย',
              `ผ่านไปครึ่งรอบแล้ว ยังไม่มีรายการออมเงินสำหรับ ${names} พิมพ์ "${example} 500" ที่หน้าบันทึกเพื่อเริ่มได้เลย`,
              { label: 'ไปหน้าบันทึก', kind: 'screen', arg: 'screen-chat' });
          }
        }

        // 6. Items without a category
        const uncategorized = state.transactions.filter(t => t.tagId === 'other' && t.type !== 'transfer').length;
        if (uncategorized >= 5) {
          add('uncategorized', 'info', `uncat_${Math.floor(uncategorized / 5)}`, '🏷️', `มี ${uncategorized} รายการที่ยังไม่มีหมวดหมู่`,
            'แตะเพื่อดูรายการ แล้วแก้หมวดทีละรายการ แอปจะจำคำนั้นไว้ให้ครั้งต่อไป',
            { label: 'ดูรายการ', kind: 'untagged' });
        }

        // 7. Backup. 1.77: decided once a day, at the first open of the day. Entries added later that day
        // do not bring it up; backing up clears it until tomorrow. One key per day: read today, back tomorrow.
        const unsaved = Number(state.unsavedChangesCount) || 0;
        const dueInfo = getBackupDueInfo();
        const { isQuarterlyDue, hasAccumulatedChanges } = dueInfo;
        const backupKey = `backup_${todayStr}`;
        if (!backupReminderToday()) {
          // nothing about backup today
        } else if (isQuarterlyDue || hasAccumulatedChanges) {
          add('backup', 'warning', backupKey, '💾',
            isQuarterlyDue ? 'ไม่ได้สำรองข้อมูลมา 1 เดือนแล้ว' : `มีรายการใหม่ ${unsaved} รายการ ยังไม่ได้สำรอง`,
            'กดสำรอง แล้วเก็บไฟล์ไว้ใน iCloud หรือในเครื่อง',
            { label: 'ไปหน้าสำรองข้อมูล', kind: 'settings', arg: 'backup' });
        } else if (!state.everExported && state.transactions.length > 0) {
          add('backup', 'warning', backupKey, '💾', 'ยังไม่เคยสำรองข้อมูลเลย',
            `มี ${state.transactions.length} รายการอยู่ในเครื่องนี้ที่เดียว ถ้าเปลี่ยนเครื่องหรือแอปถูกลบ ข้อมูลจะหาย`,
            { label: 'ไปหน้าสำรองข้อมูล', kind: 'settings', arg: 'backup' });
        } else if (state.everExported && unsaved >= 1) {
          add('backup', 'warning', backupKey, '💾', `มีรายการใหม่ ${unsaved} รายการ ยังไม่ได้สำรอง`,
            'สำรองไว้บ่อย ๆ ปลอดภัยกว่า',
            { label: 'ไปหน้าสำรองข้อมูล', kind: 'settings', arg: 'backup' });
        }

        // 8. New paycheck cycle: every payday (moved to the working day before a holiday) until the salary is entered
        const salaryNote = salaryStatus();
        if (salaryNote.open) {
          const isPayday = todayStr === win.start;
          const pinned = add('paycheck', 'warning', `paycheck_due_${win.start}`, '🎉', (displayName() ? displayName() + ' ' : '') + 'ถึงรอบเงินเดือนออกใหม่แล้ว!',
            (isPayday ? 'วันนี้เงินเดือนออก ' : '') + `รอบวันที่ ${fmtDate(win.start)} อย่าลืมบันทึกเงินเดือนรอบนี้ เพื่อให้สรุปยอดถูกต้อง`,
            { label: 'ลงเงินเดือน', kind: 'paycheck' });
          if (pinned) pinned.pin = true;
        }

        // 9. Bank holidays
        const nextYear = String(parseInt(todayStr.slice(0, 4), 10) + 1);
        if (Object.keys(state.botHolidays || {}).some(d => d.startsWith(nextYear))) {
          add('holiday', 'info', `holiday_new_${nextYear}`, '🏛️', `ปฏิทินวันหยุดธนาคารปี ${yearLabel(nextYear)} พร้อมแล้ว`,
            'ซิงก์จาก ธปท. สำเร็จ แอปจะใช้คำนวณวันตัดรอบงบให้อัตโนมัติ',
            { label: 'ดูวันหยุด', kind: 'settings', arg: 'holidays' });
        }
        if (Number(state.botHolidaysFailSince) > 0) {
          const failedWeeks = Math.floor((Date.now() - state.botHolidaysFailSince) / (7 * 86400000));
          if (failedWeeks >= 1) {
            add('holiday', 'warning', `holiday_fail_${failedWeeks}`, '⚠️', 'ซิงก์วันหยุดธนาคารไม่สำเร็จมากกว่า 7 วัน',
              'แอปยังใช้ข้อมูลที่เก็บไว้ได้ ตรวจสอบอินเทอร์เน็ต หรือกดซิงก์ด้วยตัวเอง',
              { label: 'ไปหน้าซิงก์', kind: 'settings', arg: 'holidays' });
          }
        }
        if (cycleDayMode && win.nextShifted && win.nextShiftReason) {
          const daysToNext = daysBetweenStr(todayStr, win.nextStart);
          if (daysToNext >= 0 && daysToNext <= 7) {
            add('holiday', 'info', `nextshift_${win.nextStart}`, '📅', `รอบงบถัดไปเริ่ม ${formatThaiDate(win.nextStart)}`,
              `เลื่อนจากวันที่ ${win.targetDay} เพราะติด${win.nextShiftReason}`,
              { label: 'ดูการตั้งค่า', kind: 'settings', arg: 'holidays' });
          }
        }

        return list;
      }

      function runNotificationAction(action) {
        if (!action) return;
        closeNotificationCenterModal();
        if (action.kind === 'screen') {
          switchScreen(action.arg);
        } else if (action.kind === 'settings') {
          openSettingsSection(action.arg);
        } else if (action.kind === 'export') {
          triggerExportVaultJson();
        } else if (action.kind === 'paycheck') {
          openPaycheckPromptModal();
        } else if (action.kind === 'stats') {
          statsRangeKind = ''; statsRangePicked = true;
          if (statsStartDate) statsStartDate.value = action.arg.start;
          if (statsEndDate) statsEndDate.value = action.arg.end;
          if (statsAccountSelect) statsAccountSelect.value = 'all';
          switchScreen('screen-reports');
        } else if (action.kind === 'untagged') {
          const dates = state.transactions.filter(t => t.tagId === 'other' && t.type !== 'transfer').map(t => t.date).sort();
          state.tagFilter = 'other';
          state.accountFilter = 'all';
          state.activePeriod = 'custom';
          state.historyCustomStart = dates.length ? dates[0] : todayStr;
          state.historyCustomEnd = todayStr;
          if (historyCustomStart) historyCustomStart.value = state.historyCustomStart;
          if (historyCustomEnd) historyCustomEnd.value = state.historyCustomEnd;
          renderAll();
          switchScreen('screen-list');
        }
      }

      // Sections live on two screens now (วางแผน and ตั้งค่า); old names still work.
      const SECTION_ALIAS = { currency: 'accounts', privacy: 'profile' };
      function openSettingsSection(key) {
        if (key === 'notify') { openNotifyPrefs(); return; }
        closeNotificationCenterModal();
        const k = SECTION_ALIAS[key] || key;
        const det = document.querySelector(`details.settings-section[data-section="${k}"]`);
        const screen = det ? det.closest('.screen') : null;
        switchScreen(screen ? screen.id : 'screen-settings');
        if (!det) return;
        det.classList.add('force-show');
        if (key === 'currency') { const sub = document.getElementById('currencySubsection'); if (sub) sub.classList.add('force-show'); }
        det.open = true;
      }
      window.openSettingsSection = openSettingsSection;

      function openNotifyPrefs() {
        openNotificationCenterModal();
        const box = document.getElementById('notifyPrefsBox');
        if (box) {
          box.open = true;
          if (typeof box.scrollIntoView === 'function') box.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }

      function updateNotificationCenterBadge() {
        if (!notificationBadgeCount) return;
        const unread = buildNotifications()
          .filter(n => !n.isRead)
          .sort((a, b) => (NOTIFY_SEVERITY_RANK[a.severity] - (a.pin ? 0.5 : 0)) - (NOTIFY_SEVERITY_RANK[b.severity] - (b.pin ? 0.5 : 0)));
        const visible = unread.slice(0, MAX_VISIBLE_NOTIFICATIONS);
        const hiddenCount = unread.length - visible.length;
        displayedNotifications = visible;

        if (unread.length > 0) {
          const needsAttention = unread.some(n => n.severity !== 'info');
          notificationBadgeCount.textContent = unread.length > 9 ? '9+' : String(unread.length);
          notificationBadgeCount.style.display = 'flex';
          notificationBadgeCount.classList.toggle('bg-rose-600', needsAttention);
          notificationBadgeCount.classList.toggle('bg-neutral-600', !needsAttention);
        } else {
          notificationBadgeCount.style.display = 'none';
        }

        if (notificationListContainer) {
          if (visible.length === 0) {
            notificationListContainer.innerHTML = `
              <div class="text-center py-8 text-neutral-600 space-y-2">
                <span class="text-4xl">✨</span>
                <p class="text-sm font-bold text-obsidian">ไม่มีข้อความแจ้งเตือนใหม่ค้างอยู่</p>
                <p class="text-xs text-neutral-600">คุณอ่านข้อความทั้งหมดเรียบร้อยแล้ว</p>
              </div>
            `;
          } else {
            notificationListContainer.innerHTML = visible.map((item, idx) => {
              const tone = item.severity === 'urgent' ? 'bg-rose-50 border-rose-200'
                : (item.severity === 'warning' ? 'bg-amber-50 border-amber-200' : 'bg-gold-tint border-gold-border');
              return `
              <div class="p-3.5 rounded-2xl border ${tone} space-y-2">
                <div class="flex items-center gap-2">
                  <span class="text-base">${item.icon}</span>
                  <strong class="text-sm font-bold text-obsidian">${escapeHtml(item.title)}</strong>
                </div>
                <p class="text-sm text-neutral-700 leading-relaxed pl-7">${escapeHtml(item.desc)}</p>
                <div class="flex flex-wrap items-center gap-2 pl-7">
                  ${item.action ? `<button type="button" data-n-act="${idx}" class="bg-obsidian text-gold-satin border border-gold/40 text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer active:scale-95 transition">${escapeHtml(item.action.label)}</button>` : ''}
                  <button type="button" data-n-mute="${escapeHtml(item.type)}" class="text-xs font-semibold text-neutral-600 underline px-2 py-2 cursor-pointer">ไม่ต้องเตือนเรื่องนี้อีก</button>
                </div>
              </div>`;
            }).join('') + (hiddenCount > 0
              ? `<p class="text-xs text-neutral-600 text-center">และอีก ${hiddenCount} ข้อความ (จะแสดงหลังกดรับทราบ)</p>` : '');
          }
        }
      }

      if (notificationListContainer) {
        notificationListContainer.addEventListener('click', (e) => {
          const actBtn = e.target.closest('[data-n-act]');
          if (actBtn) {
            const item = displayedNotifications[parseInt(actBtn.getAttribute('data-n-act'), 10)];
            if (item) runNotificationAction(item.action);
            return;
          }
          const muteBtn = e.target.closest('[data-n-mute]');
          if (muteBtn) {
            const type = muteBtn.getAttribute('data-n-mute');
            if (!state.notifyPrefs || typeof state.notifyPrefs !== 'object') state.notifyPrefs = {};
            state.notifyPrefs[type] = false;
            saveState();
            updateNotificationCenterBadge();
            renderNotifyPrefs();
            updateSettingsSummaries();
            triggerToast('ปิดการเตือนเรื่องนี้แล้ว เปิดใหม่ได้ที่ตั้งค่า > การแจ้งเตือน', '🔕');
          }
        });
      }

      // Marks the messages that were shown as read; if more are waiting they appear next.
      window.acknowledgeAllNotifications = function() {
        if (!Array.isArray(state.readNotificationKeys)) {
          state.readNotificationKeys = [];
        }
        displayedNotifications.forEach(item => {
          if (!state.readNotificationKeys.includes(item.key)) state.readNotificationKeys.push(item.key);
        });
        state.readNotificationKeys = state.readNotificationKeys.slice(-300);
        saveState();
        updateNotificationCenterBadge();
        if (displayedNotifications.length === 0) {
          closeNotificationCenterModal();
          triggerToast('อ่านข้อความแจ้งเตือนทั้งหมดแล้ว', '✅');
        }
      };

      // ---------- Settings > Notifications ----------
      function renderNotifyPrefs() {
        const box = document.getElementById('notifyPrefsList');
        if (!box) return;
        if (!box.hasChildNodes()) {
          box.innerHTML = Object.keys(NOTIFY_TYPES).map(type => `
            <label class="flex items-center justify-between gap-3 bg-neutral-50 p-3 rounded-xl border border-neutral-200 cursor-pointer select-none">
              <span class="text-sm font-semibold text-obsidian">${escapeHtml(NOTIFY_TYPES[type].label)}</span>
              <input type="checkbox" data-notify-type="${type}" class="w-5 h-5 rounded text-gold cursor-pointer">
            </label>`).join('');
          box.querySelectorAll('[data-notify-type]').forEach(cb => {
            cb.addEventListener('change', () => {
              if (!state.notifyPrefs || typeof state.notifyPrefs !== 'object') state.notifyPrefs = {};
              state.notifyPrefs[cb.getAttribute('data-notify-type')] = cb.checked;
              saveState();
              updateNotificationCenterBadge();
              updateSettingsSummaries();
            });
          });
        }
        box.querySelectorAll('[data-notify-type]').forEach(cb => {
          cb.checked = notifyEnabled(cb.getAttribute('data-notify-type'));
        });
      }

      const paycheckPromptModal = document.getElementById('paycheckPromptModal');
      const paycheckPromptCycleText = document.getElementById('paycheckPromptCycleText');
      const promptPaycheckAmount = document.getElementById('promptPaycheckAmount');
      const submitPaycheckPromptBtn = document.getElementById('submitPaycheckPromptBtn');

      window.openPaycheckPromptModal = function() {
        if (!paycheckPromptModal) return;
        const salaryNow = salaryStatus();
        if (!salaryNow.open) {
          triggerToast(`ลงเงินเดือนรอบนี้แล้ว รอบถัดไปลงได้วันที่ ${fmtDate(salaryNow.win.nextStart)} (ถ้ายอดผิด แก้ได้ที่หน้าประวัติ • รายรับอื่นพิมพ์ในช่องแชท เช่น "โบนัส +5000")`, 'ℹ️', { duration: 7000 });
          return;
        }
        const windowInfo = getBudgetDateWindow();
        if (paycheckPromptCycleText) {
          paycheckPromptCycleText.textContent = `รอบวันที่ ${fmtDate(windowInfo.start)} ➔ ${fmtDate(windowInfo.end)}`;
        }

        const shiftNotice = document.getElementById('paycheckPromptShiftNotice');
        if (shiftNotice) {
          const targetDay = windowInfo.targetDay;
          const actualDay = parseInt(windowInfo.start.slice(8), 10);
          if (targetDay && actualDay !== targetDay) {
            shiftNotice.style.display = 'block';
            shiftNotice.innerHTML = isEn()
              ? `💡 <strong>Pay date:</strong> day ${targetDay} is a holiday, so this cycle starts on <strong>${fmtDate(windowInfo.start)}</strong>, the working day before`
              : `💡 <strong>หมายเหตุวันเงินเข้าจริง:</strong> เนื่องจากวันที่ ${targetDay} ตรงกับวันหยุด ระบบจึงคำนวณวันเงินเดือนเข้าจริงตั้งแต่วันที่ <strong>${fmtDate(windowInfo.start)}</strong> เพื่อให้ตรงกับบัญชีธนาคารค่ะ`;
          } else {
            shiftNotice.style.display = 'none';
          }
        }

        if (promptPaycheckAmount) {
          promptPaycheckAmount.value = state.budget.salaryAmount > 0 ? state.budget.salaryAmount : '';
          setTimeout(() => promptPaycheckAmount.focus(), 120);
        }
        paycheckPromptModal.style.display = 'flex';
      };

      window.closePaycheckPromptModal = function() {
        if (paycheckPromptModal) paycheckPromptModal.style.display = 'none';
      };

      if (submitPaycheckPromptBtn) {
        submitPaycheckPromptBtn.addEventListener('click', () => {
          const val = parseFloat(promptPaycheckAmount.value) || 0;
          if (val <= 0) {
            triggerToast('กรุณาระบุยอดเงินเดือนที่มากกว่า 0 บาท', '⚠️');
            return;
          }

          const windowInfo = getBudgetDateWindow();
          // salary goes to the first baht wallet (the salary card counts THB)
          const primaryAcc = state.accounts.find(a => normalizeCurrencyCode(a.currency) === 'THB') || state.accounts[0] || { id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' };
          const salaryTag = state.tags.find(t => t.id === 'salary') || {
            id: 'salary',
            name: 'เงินเดือนและรายรับ',
            color: '#059669',
            type: 'income'
          };

          let existingSalaryTx = state.transactions.find(t =>
            t.type === 'income' &&
            t.date >= windowInfo.start &&
            t.date <= windowInfo.end &&
            t.note.includes('เงินเดือน')
          );

          if (existingSalaryTx) {
            existingSalaryTx.amount = val;
            existingSalaryTx.date = windowInfo.start;
            existingSalaryTx.note = `💰 เงินเดือนเข้าบัญชีหลัก [รอบ ${fmtDateShort(windowInfo.start)}]`;
          } else {
            const newSalaryTx = {
              id: 'tx_sal_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
              date: windowInfo.start,
              note: `💰 เงินเดือนเข้าบัญชีหลัก [รอบ ${fmtDateShort(windowInfo.start)}]`,
              amount: val,
              tagId: salaryTag.id,
              tagName: salaryTag.name,
              tagColor: salaryTag.color,
              type: 'income',
              accountId: primaryAcc.id,
              accountName: primaryAcc.name,
              currency: primaryAcc.currency || 'THB'
            };
            state.transactions.unshift(newSalaryTx);
            state.transactions.sort((a, b) => b.date.localeCompare(a.date));
          }

          state.budget.salaryAmount = val;
          state.lastSalaryProcessedCycle = windowInfo.start;

          const wizardSalaryInp = document.getElementById('wizardSalaryInput');
          if (wizardSalaryInp) wizardSalaryInp.value = val;

          markDataModified();
          closePaycheckPromptModal();
          renderBudgetSection();
          renderAnalyticsAndTable();
          triggerToast(`💰 บันทึกเงินเดือนรอบนี้ ${formatValueByCurrency(val, primaryAcc.currency || 'THB')} เรียบร้อยแล้ว`, '💰');
        });
      }

      function processMonthlyPaycheckAutomation() {
        let isWizardDone = false;
        try {
          isWizardDone = localStorage.getItem(WIZARD_KEY) === 'true';
        } catch (e) {}

        const wizardEl = document.getElementById('setupWizard');
        const isWizardVisible = wizardEl && wizardEl.style.display !== 'none';

        if (!isWizardDone || isWizardVisible) {
          return;
        }

        const windowInfo = getBudgetDateWindow();
        if (!windowInfo || !windowInfo.start) return;

        const cycleKey = windowInfo.start;

        const alreadyHasSalary = state.transactions.some(t =>
          t.type === 'income' &&
          t.date >= windowInfo.start &&
          t.date <= windowInfo.end &&
          t.note.includes('เงินเดือน')
        );

        if (!alreadyHasSalary && state.lastSalaryProcessedCycle !== cycleKey && todayStr >= windowInfo.start) {
          state.lastSalaryProcessedCycle = cycleKey;
          saveState();
          setTimeout(() => {
            const wCheck = document.getElementById('setupWizard');
            if (wCheck && wCheck.style.display !== 'none') return;
            openPaycheckPromptModal();
          }, 800);
        }
      }

      function processMonthlyRecurringBills() {
        const currentMonthKey = todayStr.slice(0, 7);
        const year = parseInt(todayStr.slice(0, 4), 10);
        const monthNum = parseInt(todayStr.slice(5, 7), 10);
        const lastDayOfMonth = new Date(year, monthNum, 0).getDate();
        const billDateFor = rec => {
          const day = Math.min(Math.max(parseInt(rec.dayOfMonth, 10) || 1, 1), lastDayOfMonth);
          return `${currentMonthKey}-${String(day).padStart(2, '0')}`;
        };

        let changed = false;

        // Older versions marked the whole month as done after the first bill. Convert that to a per-bill marker.
        if (state.lastRecurringProcessedMonth === currentMonthKey) {
          state.recurring.forEach(rec => {
            if (rec.lastProcessedMonth !== currentMonthKey && billDateFor(rec) <= todayStr) {
              rec.lastProcessedMonth = currentMonthKey;
            }
          });
          state.lastRecurringProcessedMonth = '';
          changed = true;
        }

        // 1.68: also posts the months missed while the app was closed (up to 12 months back),
        // from the month after the last posted one, or from the month the bill was added.
        const billDateIn = (rec, ym) => {
          const last = new Date(parseInt(ym.slice(0, 4), 10), parseInt(ym.slice(5, 7), 10), 0).getDate();
          const day = Math.min(Math.max(parseInt(rec.dayOfMonth, 10) || 1, 1), last);
          return `${ym}-${String(day).padStart(2, '0')}`;
        };
        const oldestMonth = monthKeyAdd(currentMonthKey, -11);
        let processedCount = 0;
        state.recurring.forEach(rec => {
          let ym;
          if (/^\d{4}-\d{2}$/.test(rec.lastProcessedMonth || '')) ym = monthKeyAdd(rec.lastProcessedMonth, 1);
          else if (isDateStr(rec.startDate)) ym = rec.startDate.slice(0, 7);
          else ym = currentMonthKey;
          if (ym < oldestMonth) ym = oldestMonth;

          const acc = state.accounts.find(a => a.id === rec.accountId) || state.accounts[0];
          const tag = state.tags.find(t => t.id === 'bills') || getFallbackTag();
          let guard = 0;
          while (ym <= currentMonthKey && guard++ < 13) {
            const billDate = billDateIn(rec, ym);
            if (billDate > todayStr) break;
            if (!isDateStr(rec.startDate) || billDate >= rec.startDate) {
              state.transactions.push({
                id: 'tx_rec_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                date: billDate,
                note: `[บิลรายเดือน] ${rec.title}`,
                amount: rec.amount,
                tagId: tag.id,
                tagName: tag.name,
                tagColor: tag.color,
                type: 'expense',
                accountId: acc.id,
                accountName: acc.name,
                currency: acc.currency || 'THB'
              });
              processedCount++;
            }
            rec.lastProcessedMonth = ym;
            changed = true;
            ym = monthKeyAdd(ym, 1);
          }
        });

        if (processedCount > 0) {
          state.transactions.sort((a, b) => b.date.localeCompare(a.date));
          markDataModified();
          triggerToast(`จดบิลรายเดือนอัตโนมัติสำเร็จ ${processedCount} รายการ`, '📅');
        } else if (changed) {
          saveState();
        }
        return processedCount;
      }

