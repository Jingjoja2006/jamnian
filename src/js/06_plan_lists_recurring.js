      // --- 1.47: one standard for every list on the Plan screen (goals, installments, monthly bills) ---
      // Each item shows its name and details, then one row of buttons: [✏️ แก้ไข] [🗑️ ลบ] (installments also [💰 โปะปิดยอด]).
      // Every delete asks first. The form below the list adds; "แก้ไข" fills the same form and shows "ยกเลิกแก้ไข".
      const PLAN_BTN_BASE = 'text-sm font-bold leading-tight px-1 py-2.5 min-h-[44px] rounded-xl border cursor-pointer active:scale-95 transition';
      const PLAN_BTN_TONE = {
        edit: 'bg-neutral-100 hover:bg-neutral-200 border-neutral-200 text-obsidian',
        delete: 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700',
        gold: 'bg-gold-tint border-gold-border text-gold-deep'
      };
      function planBtn(tone, attr, id, label, aria) {
        return `<button type="button" ${attr}="${escapeHtml(id)}"${aria ? ` aria-label="${escapeHtml(aria)}"` : ''} class="${PLAN_BTN_BASE} ${PLAN_BTN_TONE[tone]}">${label}</button>`;
      }
      function planItemCard(o) {
        const lines = (o.lines || []).filter(Boolean).map((l, i) => `<p class="text-xs ${i === 0 ? 'text-neutral-700' : 'text-neutral-600'} break-words">${l}</p>`).join('');
        return `
          <div class="plan-item bg-white border border-neutral-200 rounded-2xl p-3 space-y-2">
            <div class="min-w-0"><p class="text-sm font-bold text-obsidian break-words">${o.title}</p>${lines}</div>
            ${o.bar || ''}
            <div class="grid ${o.buttons.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'} gap-2">${o.buttons.join('')}</div>
          </div>`;
      }
      function planBar(pct, label, color) {
        return `<div class="h-2.5 bg-neutral-200 rounded-full overflow-hidden" role="progressbar" aria-label="${escapeHtml(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
              <div class="h-full ${color} rounded-full" style="width: ${pct}%"></div>
            </div>`;
      }
      // the add / edit form of a Plan list: prefix = 'goal' | 'installment' | 'recurring'
      function setPlanFormMode(prefix, editing, addTitle, editTitle, addLabel) {
        const t = document.getElementById(prefix + 'FormTitle'), s = document.getElementById(prefix + 'SaveBtn'), c = document.getElementById(prefix + 'CancelEditBtn');
        if (t) t.textContent = editing ? editTitle : addTitle;
        if (s) s.textContent = editing ? 'บันทึกการแก้ไข' : addLabel;
        if (c) c.style.display = editing ? 'block' : 'none';
        if (editing && t && typeof t.scrollIntoView === 'function') t.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }

      // --- 📅 RECURRING BILLS MANAGER ENGINE ---
      let recurringEditingId = null;
      function resetRecurringForm() {
        recurringEditingId = null;
        newRecurringTitle.value = '';
        newRecurringAmount.value = '';
        newRecurringDay.value = '';
        setPlanFormMode('recurring', false, '+ เพิ่มบิลรายเดือน', 'แก้ไขบิลรายเดือน', '+ เพิ่มบิลรายเดือน');
      }
      function renderRecurring() {
        if (recurringEditingId && !state.recurring.some(r => r.id === recurringEditingId)) resetRecurringForm();
        settingsRecurringList.innerHTML = state.recurring.length === 0
          ? '<p class="text-sm text-neutral-600">ยังไม่มีบิลรายเดือน เพิ่มได้ด้านล่าง เช่น ค่าเน็ต</p>'
          : state.recurring.map(rec => {
            const acc = state.accounts.find(a => a.id === rec.accountId) || state.accounts[0];
            return planItemCard({
              title: '📅 ' + escapeHtml(rec.title),
              lines: [`${escapeHtml(formatValueByCurrency(rec.amount, acc.currency))} • ทุกวันที่ ${rec.dayOfMonth} (${escapeHtml(acc.name)})`],
              buttons: [
                planBtn('edit', 'data-rec-edit', rec.id, '✏️ แก้ไข', 'แก้ไขบิล ' + rec.title),
                planBtn('delete', 'data-remove-rec', rec.id, '🗑️ ลบ', 'ลบบิล ' + rec.title)
              ]
            });
          }).join('');
      }

      settingsRecurringList.addEventListener('click', (e) => {
        const editBtn = e.target.closest('[data-rec-edit]');
        const delBtn = e.target.closest('[data-remove-rec]');
        const rec = state.recurring.find(r => r.id === (editBtn || delBtn || { getAttribute: () => '' }).getAttribute(editBtn ? 'data-rec-edit' : 'data-remove-rec'));
        if (!rec) return;
        if (editBtn) {
          recurringEditingId = rec.id;
          newRecurringTitle.value = rec.title;
          newRecurringAmount.value = rec.amount;
          newRecurringDay.value = rec.dayOfMonth;
          if ([...newRecurringAccount.options].some(o => o.value === rec.accountId)) newRecurringAccount.value = rec.accountId;
          setPlanFormMode('recurring', true, '+ เพิ่มบิลรายเดือน', 'แก้ไขบิลรายเดือน', '+ เพิ่มบิลรายเดือน');
          return;
        }
        const acc = state.accounts.find(a => a.id === rec.accountId) || state.accounts[0];
        openActionConfirm({
          tone: 'danger',
          icon: '🗑️',
          title: 'ลบบิลรายเดือนนี้ใช่หรือไม่?',
          lines: [rec.title, `${formatValueByCurrency(rec.amount, acc.currency)} • ทุกวันที่ ${rec.dayOfMonth}`, 'แอปจะหยุดจดบิลนี้ตั้งแต่เดือนหน้า', 'บิลที่จดไปแล้วยังอยู่ในหน้ารายงาน'],
          confirmLabel: 'ลบบิล',
          onConfirm: () => {
            state.recurring = state.recurring.filter(r => r.id !== rec.id);
            if (recurringEditingId === rec.id) resetRecurringForm();
            markDataModified();
            renderRecurring();
            updateSettingsSummaries();
            renderPlanSummary();
            triggerToast('ลบบิลอัตโนมัติแล้ว', '🗑️');
          }
        });
      });
      const recurringCancelEditBtnEl = document.getElementById('recurringCancelEditBtn');
      if (recurringCancelEditBtnEl) recurringCancelEditBtnEl.addEventListener('click', resetRecurringForm);

      addRecurringForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = newRecurringTitle.value.trim();
        const amount = parseFloat(newRecurringAmount.value);
        const day = parseInt(newRecurringDay.value, 10);
        if (!title) { triggerToast('ใส่ชื่อบิลก่อน เช่น ค่าเน็ต', '⚠️'); return; }
        if (isNaN(amount) || amount <= 0) { triggerToast('ใส่จำนวนเงินของบิล', '⚠️'); return; }
        if (isNaN(day) || day < 1 || day > 31) { triggerToast('วันตัดต้องเป็นวันที่ 1–31', '⚠️'); return; }

        if (recurringEditingId) {
          // editing: the months already recorded stay as they are
          const rec = state.recurring.find(r => r.id === recurringEditingId);
          if (rec) {
            rec.title = title;
            rec.amount = amount;
            rec.dayOfMonth = day;
            if (state.accounts.some(a => a.id === newRecurringAccount.value)) rec.accountId = newRecurringAccount.value;
          }
          resetRecurringForm();
          markDataModified();
          renderRecurring();
          updateSettingsSummaries();
          renderPlanSummary();
          triggerToast('แก้ไขบิลแล้ว', '📅');
          return;
        }

        // A bill added after its day this month starts next month. A bill due today is posted now,
        // and one still ahead this month is posted on its day.
        const monthKey = todayStr.slice(0, 7);
        const dueDay = Math.min(day, new Date(parseInt(todayStr.slice(0, 4), 10), parseInt(todayStr.slice(5, 7), 10), 0).getDate());
        const dueThisMonth = `${monthKey}-${String(dueDay).padStart(2, '0')}`;
        state.recurring.push({
          id: 'rec_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          title: title,
          amount: amount,
          accountId: newRecurringAccount.value,
          dayOfMonth: day,
          lastProcessedMonth: dueThisMonth < todayStr ? monthKey : '',
          startDate: todayStr
        });

        resetRecurringForm();
        saveState();
        if (dueThisMonth === todayStr && processMonthlyRecurringBills() > 0) {
          renderBudgetSection();
          renderAnalyticsAndTable();
        }
        renderRecurring();
        updateSettingsSummaries();
        renderPlanSummary();
        triggerToast('เพิ่มบิลอัตโนมัติสำเร็จ', '📅');
      });

