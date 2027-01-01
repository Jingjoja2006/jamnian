      // --- 💰 SALARY: one entry per cycle, from payday (already moved to the working day before a holiday) ---
      function salaryStatus() {
        const win = getBudgetDateWindow();
        const recorded = state.transactions.some(t =>
          t.type === 'income' && !isDebtTx(t) && t.date >= win.start && t.date <= win.end && String(t.note).includes('เงินเดือน'));
        return { win, recorded, open: !recorded && todayStr >= win.start };
      }

      // --- 🎯 PLAN SCREEN SUMMARY ---
      function renderPlanSummary() {
        const totalEl = document.getElementById('planCommitTotal');
        if (!totalEl) return;
        const thb = v => formatValueByCurrency(v, 'THB');
        const isThbAcc = id => { const a = state.accounts.find(x => x.id === id) || state.accounts[0]; return !a || normalizeCurrencyCode(a.currency) === 'THB'; };
        const bills = state.recurring.filter(r => r.type !== 'income' && isThbAcc(r.accountId));
        const billsTotal = round2(bills.reduce((s, r) => s + r.amount, 0));
        const inst = (state.installments || []).filter(i => !i.finishedDate && isThbAcc((installmentWallet(i) || {}).id));
        const instTotal = round2(inst.reduce((s, i) => s + installmentAmount(i, Math.min(i.paidCount + 1, i.months)), 0));
        const commit = round2(billsTotal + instTotal);
        totalEl.textContent = thb(commit);
        document.getElementById('planCommitBreakdown').textContent =
          `📅 บิลรายเดือน ${bills.length} รายการ ${thb(billsTotal)} • 💳 ผ่อน ${inst.length} รายการ ${thb(instTotal)}`;
        const salaryEl = document.getElementById('planSalaryLine');
        const salary = Number(state.budget.salaryAmount) || 0;
        if (salaryEl) {
          salaryEl.style.display = salary > 0 ? 'block' : 'none';
          salaryEl.textContent = salary > 0 ? `เงินเดือน ${thb(salary)} หักภาระประจำแล้วเหลือ ${thb(round2(salary - commit))}` : '';
        }
        // 1.47: fixed costs as a share of the salary (this cycle's income when no salary is set) + this cycle's savings
        const ratioBox = document.getElementById('planRatioBox');
        if (ratioBox) {
          const m = cycleMoneyTHB(getBudgetDateWindow());
          const base = salary > 0 ? salary : m.income;
          // the rating is for all fixed costs (bills + installments), as before; the debt part is shown on its own line
          const p = pctOfIncome(commit, base);
          const pd = pctOfIncome(instTotal, base);
          ratioBox.style.display = 'block';
          const fill = document.getElementById('planRatioFill'), text = document.getElementById('planRatioText'), lv = document.getElementById('planRatioLevel');
          const level = burdenLevel(p);
          fill.parentElement.style.display = p === null ? 'none' : '';
          fill.style.width = (p === null || isPrivacyOn() ? 0 : Math.min(100, p)) + '%';
          fill.className = 'h-full rounded-full transition-all duration-500 ' + (level ? level.bar : 'bg-gold');
          const of = salary > 0 ? tr('ของเงินเดือน', 'of salary') : tr('ของรายรับรอบนี้', "of this cycle's income");
          text.textContent = p === null
            ? tr('ลงเงินเดือนรอบนี้ เพื่อดูว่าภาระประจำกี่ % ของเงินเดือน', "Enter this cycle's salary to see fixed costs as a % of it")
            : tr(`ภาระประจำ = ${pctText(p)} `, `Fixed costs = ${pctText(p)} `) + of;
          lv.textContent = level && !isPrivacyOn() ? tr(level.th, level.en) : '';
          lv.className = 'font-bold whitespace-nowrap ' + (level ? level.cls : '');
          const debtEl = document.getElementById('planBillsRatio');
          if (debtEl) debtEl.textContent = pd === null || instTotal <= 0 ? '' : tr(`💳 ในนี้เป็นค่าผ่อน (หนี้) ${pctText(pd)} `, `💳 Of this, installments (debt) are ${pctText(pd)} `) + of;
          const sp = pctOfIncome(m.savings, m.income);
          document.getElementById('planSavingsRatio').textContent = sp === null ? ''
            : tr(`🐷 ออมรอบนี้ ${thb(m.savings)} = ${pctText(sp)} ของรายรับ`, `🐷 Saved this cycle ${thb(m.savings)} = ${pctText(sp)} of income`);
        }
        renderCategoryBudgets();
        const goals = getGoalsProgress();
        const saved = round2(goals.reduce((s, g) => s + g.saved, 0));
        const target = round2(goals.reduce((s, g) => s + g.target, 0));
        document.getElementById('planGoalsLine').textContent = goals.length > 0
          ? `🎯 เป้าหมายออม ${goals.length} เป้าหมาย • ออมแล้ว ${thb(saved)} จาก ${thb(target)}`
          : '🎯 ยังไม่ได้ตั้งเป้าหมายออม เพิ่มได้ด้านล่าง';
      }

      // --- 🎯 2.0: BUDGET PER CATEGORY (tag.budget, THB per pay cycle) ---
      // Spent = THB expense entries of the tag in this cycle, without savings and without savings-account wallets (like the salary card).
      function categoryBudgetRows(win) {
        win = win || getBudgetDateWindow();
        const txs = state.transactions.filter(t => t.type === 'expense' && t.date >= win.start && t.date <= win.end &&
          normalizeCurrencyCode(t.currency) === 'THB' && t.tagId !== 'savings' && !isSavingsAccount(t.accountId));
        return state.tags.filter(t => t.type !== 'income' && t.id !== 'savings' && Number(t.budget) > 0).map(tag => {
          const spent = round2(sumAmounts(txs.filter(t => t.tagId === tag.id)));
          const budget = Number(tag.budget);
          return { tag, spent, budget, pct: Math.round(spent / budget * 100), left: round2(budget - spent) };
        });
      }
      function catBudgetBarColor(pct) {
        return pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-gold';
      }
      function renderCategoryBudgets() {
        const card = document.getElementById('planBudgetCard'), list = document.getElementById('planBudgetList');
        if (!card || !list) return;
        const win = getBudgetDateWindow();
        const rows = categoryBudgetRows(win);
        card.style.display = rows.length ? '' : 'none';
        if (!rows.length) { list.innerHTML = ''; return; }
        const thb = v => formatValueByCurrency(v, 'THB');
        const priv = isPrivacyOn();
        document.getElementById('planBudgetRange').textContent = fmtDate(win.start) + ' – ' + fmtDate(win.end);
        list.innerHTML = rows.map(r => {
          const name = catNameOut(r.tag.name);
          const over = r.pct >= 100 && !priv;
          const note = r.left >= 0 ? tr('เหลือ ', 'Left ') + thb(r.left) : tr('เกิน ', 'Over by ') + thb(-r.left);
          return `<div class="space-y-1" data-cat-budget="${escapeHtml(r.tag.id)}">
            <div class="flex items-center justify-between gap-2 text-sm leading-relaxed">
              <span class="min-w-0 truncate font-bold text-obsidian"><span class="inline-block w-2.5 h-2.5 rounded-full align-middle mr-1.5" style="background:${escapeHtml(r.tag.color)}" aria-hidden="true"></span>${escapeHtml(name)}</span>
              <span class="shrink-0 tabular-nums text-xs text-neutral-700">${escapeHtml(thb(r.spent))} / ${escapeHtml(thb(r.budget))}</span>
            </div>
            ${planBar(priv ? 0 : Math.min(100, r.pct), tr('งบ ' + r.tag.name, 'Budget ' + name), catBudgetBarColor(r.pct))}
            <p class="text-xs leading-relaxed font-semibold ${over ? 'text-rose-600' : 'text-neutral-600'}">${escapeHtml(note)}</p>
          </div>`;
        }).join('');
      }

      function maybeShowPlanTabHint() {
        if (state.planTabHintShown === true) return;
        const wiz = document.getElementById('setupWizard');
        if ((wiz && wiz.style.display === 'flex') || document.documentElement.classList.contains('pin-locked')) return;
        state.planTabHintShown = true;
        saveState();
        triggerToast('🎯 เป้าหมายออม รายการผ่อน และบิลรายเดือน ย้ายไปแท็บ "วางแผน" แล้ว', '🎯', {
          label: 'ไปดู',
          duration: 9000,
          onClick: () => switchScreen('screen-plan')
        });
      }

      // --- 🧹 OLD-DATA MAINTENANCE (manual only) ---
      // Keep the last 3 or 5 years, counted in whole months: on 15-Dec-26, "3 years" keeps entries from 01-Dec-23.
      function retentionCutoff(years) {
        const y = parseInt(todayStr.slice(0, 4), 10) - years;
        return y + '-' + todayStr.slice(5, 7) + '-01';
      }

      function retentionPlan(years) {
        const cutoff = retentionCutoff(years);
        const openGoals = new Set(getGoalsProgress().filter(g => g.pct < 100).map(g => g.id));
        const old = state.transactions.filter(t => t.date < cutoff);
        // 2.0: entries linked to a debt that is still open (the money moved, or a repayment) are kept
        const debtKeep = new Set();
        (state.debts || []).filter(d => !d.settledDate).forEach(d => {
          if (d.txId) debtKeep.add(d.txId);
          (d.payments || []).forEach(p => { if (p.txId) debtKeep.add(p.txId); });
        });
        const kept = old.filter(t => t.goalId && openGoals.has(t.goalId));
        const keptDebt = old.filter(t => !(t.goalId && openGoals.has(t.goalId)) && debtKeep.has(t.id));
        const remove = old.filter(t => !(t.goalId && openGoals.has(t.goalId)) && !debtKeep.has(t.id));
        const dates = remove.map(t => t.date).sort();
        return { cutoff, remove, kept, keptDebt, first: dates[0] || '', last: dates[dates.length - 1] || '' };
      }

      function debtKeptNote(plan) {
        const n = plan.keptDebt ? plan.keptDebt.length : 0;
        return n ? tr(` • เก็บรายการของหนี้ที่ยังไม่ปิดไว้ ${n} รายการ`, ` • ${n} ${n === 1 ? 'entry' : 'entries'} of open debts will be kept`) : '';
      }

      function dataSizeText() {
        let chars = 0;
        try { chars = (localStorage.getItem(STORAGE_KEY) || '').length; } catch (e) {}
        if (!chars) chars = JSON.stringify(state).length;
        const kb = chars * 2 / 1024; // the browser counts 2 bytes per character
        return kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : Math.max(1, Math.round(kb)) + ' KB';
      }

      function renderRetentionUI() {
        const usage = document.getElementById('dataUsageText');
        if (!usage) return;
        const dates = state.transactions.map(t => t.date).sort();
        usage.textContent = `ข้อมูลในเครื่องประมาณ ${dataSizeText()} • ${state.transactions.length.toLocaleString('en-US')} รายการ` +
          (dates.length ? ` • ตั้งแต่ ${fmtDate(dates[0])}` : '');
        const sel = document.getElementById('retentionSelect');
        const years = parseInt(sel.value, 10) === 3 ? 3 : 5;
        const plan = retentionPlan(years);
        const preview = document.getElementById('retentionPreview');
        const btn = document.getElementById('retentionDeleteBtn');
        if (plan.remove.length === 0) {
          preview.textContent = `ยังไม่มีรายการที่เก่ากว่า ${years} ปี (ก่อน ${fmtDate(plan.cutoff)}) ไม่ต้องลบอะไร` +
            (plan.kept.length ? ` • มีรายการออมของเป้าหมายที่ยังไม่ครบ ${plan.kept.length} รายการ ซึ่งจะเก็บไว้` : '') + debtKeptNote(plan);
          btn.disabled = true;
          btn.textContent = 'ไม่มีข้อมูลเก่าให้ลบ';
        } else {
          preview.textContent = `เก่ากว่า ${years} ปี (ก่อน ${fmtDate(plan.cutoff)}): ${plan.remove.length.toLocaleString('en-US')} รายการ ช่วง ${fmtDate(plan.first)} ถึง ${fmtDate(plan.last)}` +
            (plan.kept.length ? ` • เก็บรายการออมของเป้าหมายที่ยังไม่ครบไว้ ${plan.kept.length} รายการ` : '') + debtKeptNote(plan);
          btn.disabled = false;
          btn.textContent = `🗑️ ลบข้อมูลที่เก่ากว่า ${years} ปี (${plan.remove.length.toLocaleString('en-US')} รายการ)`;
        }
      }

      const retentionSelectEl = document.getElementById('retentionSelect');
      if (retentionSelectEl) retentionSelectEl.addEventListener('change', renderRetentionUI);

      const retentionDeleteBtnEl = document.getElementById('retentionDeleteBtn');
      if (retentionDeleteBtnEl) {
        retentionDeleteBtnEl.addEventListener('click', () => {
          const years = parseInt(document.getElementById('retentionSelect').value, 10) === 3 ? 3 : 5;
          const plan = retentionPlan(years);
          if (plan.remove.length === 0) return;
          const backedUpRecently = state.everExported && isDateStr(state.lastVaultExportDate) && daysBetweenStr(state.lastVaultExportDate, todayStr) <= 30 && (Number(state.unsavedChangesCount) || 0) === 0;
          openActionConfirm({
            tone: 'danger',
            icon: '🧹',
            title: `ลบข้อมูลที่เก่ากว่า ${years} ปีใช่หรือไม่?`,
            lines: [
              `${plan.remove.length.toLocaleString('en-US')} รายการ ช่วง ${fmtDate(plan.first)} ถึง ${fmtDate(plan.last)}`,
              backedUpRecently
                ? `✅ สำรองล่าสุด ${fmtDate(state.lastVaultExportDate)} รายการเหล่านี้อยู่ในไฟล์นั้นแล้ว`
                : '⚠️ ยังไม่ได้สำรองข้อมูลล่าสุด แนะนำให้กด "สำรองข้อมูลตอนนี้" ก่อน',
              '💼 ยอดเงินในแต่ละกระเป๋าคงเดิม (ย้ายไปรวมใน "ยอดยกมา")',
              'เมื่อลบแล้วจะกู้คืนไม่ได้ ถ้าไม่มีไฟล์สำรองไว้'
            ],
            confirmLabel: 'ลบข้อมูลเก่า',
            onConfirm: () => {
              const ids = new Set(plan.remove.map(t => t.id));
              foldIntoOpening(plan.remove);
              state.transactions = state.transactions.filter(t => !ids.has(t.id));
              cleanDebtLinks(); // a settled debt whose old entries went loses those links
              markDataModified();
              renderAll();
              triggerToast(`ลบข้อมูลเก่ากว่า ${years} ปีแล้ว ${ids.size.toLocaleString('en-US')} รายการ`, '🧹', { duration: 6000 });
            }
          });
        });
      }

