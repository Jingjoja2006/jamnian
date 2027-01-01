      // --- 💳 INSTALLMENTS (ผ่อนชำระ) ---
      // One entry per month on the due day, "[ผ่อน] name งวด k/N". The category does not count toward the lifestyle budget.
      // Cents are spread so the total is exact: 10,000 / 3 = 3,333.33 + 3,333.33 + 3,333.34.
      function ensureInstallmentTag() {
        let tag = state.tags.find(t => t.id === 'installment');
        if (!tag) {
          tag = { id: 'installment', name: 'ผ่อนชำระ', type: 'expense', color: '#7C3AED', keywords: ['ผ่อน', 'ค่าผ่อน', 'งวดผ่อน', 'ผ่อนสินค้า', 'ผ่อนมือถือ'], inLiving: false };
          const otherIdx = state.tags.findIndex(t => t.id === 'other');
          if (otherIdx >= 0) state.tags.splice(otherIdx, 0, tag); else state.tags.push(tag);
        }
        return tag;
      }

      function installmentAmount(inst, n) {
        const months = inst.months;
        const per = Math.floor(Math.round(inst.total * 100) / months) / 100;
        return n >= months ? round2(inst.total - per * (months - 1)) : per;
      }

      function installmentRemaining(inst) {
        let left = 0;
        for (let n = inst.paidCount + 1; n <= inst.months; n++) left = round2(left + installmentAmount(inst, n));
        return left;
      }

      function monthKeyAdd(ym, k) {
        const d = new Date(parseInt(ym.slice(0, 4), 10), parseInt(ym.slice(5, 7), 10) - 1 + k, 1);
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      }

      function installmentDueIn(inst, ym) {
        const y = parseInt(ym.slice(0, 4), 10), m = parseInt(ym.slice(5, 7), 10);
        const last = new Date(y, m, 0).getDate();
        return ym + '-' + String(Math.min(Math.max(inst.dayOfMonth, 1), last)).padStart(2, '0');
      }

      // Due date of the next unpaid installment (null when finished)
      function installmentNextDue(inst) {
        if (inst.finishedDate || inst.paidCount >= inst.months) return null;
        let ym = inst.lastProcessedMonth ? monthKeyAdd(inst.lastProcessedMonth, 1) : inst.startDate.slice(0, 7);
        for (let i = 0; i < 3; i++) {
          const due = installmentDueIn(inst, ym);
          if (due >= inst.startDate) return due;
          ym = monthKeyAdd(ym, 1);
        }
        return installmentDueIn(inst, ym);
      }

      function installmentEndDate(inst) {
        const next = installmentNextDue(inst);
        if (!next) return inst.finishedDate || '';
        return installmentDueIn(inst, monthKeyAdd(next.slice(0, 7), inst.months - inst.paidCount - 1));
      }

      // 2.0: an installment bought with a credit card has cardId: every period is posted ON the card (its owed amount
      // rises), and accountId is the spending wallet that pays the card later. Without cardId the period is posted
      // on accountId (a spending wallet) directly.
      function installmentCard(inst) {
        if (!inst || !inst.cardId) return null;
        const c = (state.accounts || []).find(a => a.id === inst.cardId);
        return c && accountKindOf(c.id) === 'credit' ? c : null;
      }
      // the wallet the periods are posted on: the card, else accountId
      function installmentWallet(inst) {
        return installmentCard(inst) || (state.accounts || []).find(a => a.id === inst.accountId) || (state.accounts || [])[0];
      }
      // the spending wallet kept on a card installment: the card's pay-from wallet, else the default wallet, else the first spending wallet
      function installmentSpendFor(card) {
        const accs = state.accounts || [];
        const spends = accs.filter(a => accountKindOf(a.id) === 'spend');
        const pick = spends.find(a => a.id === card.payFrom) || spends.find(a => a.id === defaultAccountId()) || spends[0] || accs[0];
        return pick ? pick.id : '';
      }
      // runs on load, after a restore and when a wallet changes type or goes away: a cardId must be an existing card;
      // an old installment whose accountId is a card becomes a card installment (idempotent)
      function cleanInstallmentCards() {
        (state.installments || []).forEach(inst => {
          if (inst.cardId && !installmentCard(inst)) delete inst.cardId;
          if (!inst.cardId) {
            const a = (state.accounts || []).find(x => x.id === inst.accountId);
            if (a && accountKindOf(a.id) === 'credit') { inst.cardId = a.id; inst.accountId = installmentSpendFor(a); }
          }
        });
      }

      function postInstallmentTx(inst, date, amount, note) {
        const acc = installmentWallet(inst);
        const tag = ensureInstallmentTag();
        state.transactions.push({
          id: 'tx_inst_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          date,
          note,
          amount,
          tagId: tag.id,
          tagName: tag.name,
          tagColor: tag.color,
          type: 'expense',
          accountId: acc.id,
          accountName: acc.name,
          currency: normalizeCurrencyCode(acc.currency),
          installmentId: inst.id
        });
      }

      // Records every installment that is due up to today (also months missed while the app was closed)
      function processInstallments() {
        if (!Array.isArray(state.installments) || state.installments.length === 0) return 0;
        let posted = 0;
        const finished = [];
        state.installments.forEach(inst => {
          let guard = 0;
          while (!inst.finishedDate && inst.paidCount < inst.months && guard++ < 240) {
            const due = installmentNextDue(inst);
            if (!due || due > todayStr) break;
            const n = inst.paidCount + 1;
            postInstallmentTx(inst, due, installmentAmount(inst, n), `[ผ่อน] ${inst.title} งวด ${n}/${inst.months}`);
            inst.paidCount = n;
            inst.lastProcessedMonth = due.slice(0, 7);
            posted++;
            if (inst.paidCount >= inst.months) {
              inst.finishedDate = due;
              if (typeof xpOnInstDone === 'function') xpOnInstDone(inst); // 2.0
              finished.push(inst.title);
            }
          }
        });
        if (posted > 0) {
          state.transactions.sort((a, b) => b.date.localeCompare(a.date));
          markDataModified();
          triggerToast(finished.length > 0
            ? `🎉 ผ่อน "${finished.join('", "')}" ครบแล้ว! (จดงวดผ่อน ${posted} รายการ)`
            : `💳 จดค่าผ่อนอัตโนมัติ ${posted} รายการ`, finished.length > 0 ? '🎉' : '💳');
        }
        return posted;
      }

      function activeInstallments() {
        return (state.installments || []).filter(i => !i.finishedDate);
      }

      function installmentLine(inst) {
        const acc = installmentWallet(inst);
        const cur = acc ? acc.currency : 'THB';
        const next = installmentNextDue(inst);
        return {
          cur,
          per: installmentAmount(inst, Math.min(inst.paidCount + 1, inst.months)),
          left: installmentRemaining(inst),
          next,
          end: installmentEndDate(inst),
          pct: Math.round((inst.paidCount / inst.months) * 100)
        };
      }

      function renderInstallmentsHome() {
        const card = document.getElementById('installmentsCard');
        if (!card) return;
        const list = activeInstallments();
        card.style.display = list.length > 0 ? '' : 'none';
        if (list.length === 0) return;
        const thbTotal = round2(list.reduce((s, inst) => {
          const info = installmentLine(inst);
          return normalizeCurrencyCode(info.cur) === 'THB' ? s + info.per : s;
        }, 0));
        const foreign = list.filter(inst => normalizeCurrencyCode(installmentLine(inst).cur) !== 'THB').length;
        document.getElementById('installmentsMonthlyTotal').textContent =
          `ผ่อนรวมเดือนละ ${formatValueByCurrency(thbTotal, 'THB')} • ${list.length} รายการ` + (foreign > 0 ? ` (สกุลอื่น ${foreign} รายการ)` : '');
        const box = document.getElementById('installmentsHomeList');
        box.textContent = '';
        list.slice().sort((a, b) => String(installmentNextDue(a)).localeCompare(String(installmentNextDue(b)))).slice(0, 3).forEach(inst => {
          const info = installmentLine(inst);
          const wrap = document.createElement('div');
          wrap.className = 'space-y-1';
          const top = document.createElement('div');
          top.className = 'flex items-start justify-between gap-2';
          const name = document.createElement('span');
          name.className = 'text-sm font-bold text-obsidian break-words min-w-0';
          name.textContent = `${inst.title} • งวด ${inst.paidCount}/${inst.months}`;
          const per = document.createElement('span');
          per.className = 'text-sm font-bold text-obsidian tabular-nums shrink-0';
          per.textContent = formatValueByCurrency(info.per, info.cur) + '/เดือน';
          top.appendChild(name);
          top.appendChild(per);
          const sub = document.createElement('p');
          sub.className = 'text-xs text-neutral-600';
          sub.textContent = `เหลือ ${formatValueByCurrency(info.left, info.cur)} • งวดถัดไป ${fmtDate(info.next)} • จบ ${fmtMonth(info.end)}` +
            (inst.paidCount + 1 === inst.months ? ' • งวดสุดท้าย!' : '');
          const track = document.createElement('div');
          track.className = 'h-2.5 bg-neutral-200 rounded-full overflow-hidden';
          track.setAttribute('role', 'progressbar');
          track.setAttribute('aria-label', 'ความคืบหน้าการผ่อน ' + inst.title);
          track.setAttribute('aria-valuemin', '0');
          track.setAttribute('aria-valuemax', '100');
          track.setAttribute('aria-valuenow', String(info.pct));
          const fill = document.createElement('div');
          fill.className = 'h-full bg-violet-600 rounded-full';
          fill.style.width = info.pct + '%';
          track.appendChild(fill);
          wrap.appendChild(top);
          wrap.appendChild(sub);
          wrap.appendChild(track);
          box.appendChild(wrap);
        });
        if (list.length > 3) {
          const more = document.createElement('p');
          more.className = 'text-xs text-neutral-600';
          more.textContent = `และอีก ${list.length - 3} รายการ (ดูทั้งหมดในตั้งค่า)`;
          box.appendChild(more);
        }
      }

      function renderInstallmentsSettings() {
        const listEl = document.getElementById('installmentsList');
        if (!listEl) return;
        const active = activeInstallments();
        listEl.innerHTML = active.length === 0
          ? '<p class="text-sm text-neutral-600">ยังไม่มีรายการผ่อน เพิ่มได้ด้านล่าง</p>'
          : active.map(inst => {
            const info = installmentLine(inst);
            const card = installmentCard(inst);
            return planItemCard({
              title: '💳 ' + escapeHtml(inst.title),
              lines: [
                `งวด ${inst.paidCount}/${inst.months} • งวดละ ${escapeHtml(formatValueByCurrency(info.per, info.cur))} • ทุกวันที่ ${inst.dayOfMonth}`,
                `เหลือ ${escapeHtml(formatValueByCurrency(info.left, info.cur))} • งวดถัดไป ${escapeHtml(fmtDate(info.next))} • จบ ${escapeHtml(fmtMonth(info.end))}`
              ].concat(card ? ['💳 ' + escapeHtml(tr('ผ่อนผ่าน ', 'On card ') + walletNameOut(card.name))] : []),
              bar: planBar(info.pct, 'ความคืบหน้าการผ่อน ' + inst.title, 'bg-violet-600'),
              buttons: [
                planBtn('gold', 'data-inst-payoff', inst.id, '💰 โปะปิดยอด'),
                planBtn('edit', 'data-inst-edit', inst.id, '✏️ แก้ไข', 'แก้ไขรายการผ่อน ' + inst.title),
                planBtn('delete', 'data-inst-delete', inst.id, '🗑️ ลบ', 'ลบรายการผ่อน ' + inst.title)
              ]
            });
          }).join('');

        const done = (state.installments || []).filter(i => i.finishedDate).sort((a, b) => b.finishedDate.localeCompare(a.finishedDate));
        const doneBox = document.getElementById('installmentsDoneBox');
        if (doneBox) {
          doneBox.style.display = done.length > 0 ? '' : 'none';
          document.getElementById('installmentsDoneCount').textContent = String(done.length);
          document.getElementById('installmentsDoneList').innerHTML = done.map(inst => {
            const acc = installmentWallet(inst);
            return `
              <div class="flex items-center justify-between gap-2 bg-neutral-50 border border-neutral-200 rounded-xl p-2.5 text-sm">
                <div class="min-w-0">
                  <span class="font-bold text-obsidian block break-words">✅ ${escapeHtml(inst.title)}</span>
                  <span class="text-xs text-neutral-600">${escapeHtml(formatValueByCurrency(inst.total, acc ? acc.currency : 'THB'))} • ${inst.months} งวด • จบ ${escapeHtml(fmtDate(inst.finishedDate))}${inst.paidOff ? ' (โปะปิดยอด)' : ''}</span>
                </div>
                <button type="button" data-inst-forget="${escapeHtml(inst.id)}" aria-label="ลบ ${escapeHtml(inst.title)} ออกจากรายการที่จบแล้ว" class="text-neutral-500 hover:text-rose-600 font-bold text-lg px-2 cursor-pointer">×</button>
              </div>`;
          }).join('');
        }

        // 2.0: the money always comes from a spending wallet; a card is chosen in the field below
        const accSel = document.getElementById('newInstallmentAccount');
        if (accSel) {
          const cur = accSel.value;
          accSel.innerHTML = state.accounts.filter(a => accountKindOf(a.id) === 'spend').map(a => `<option value="${escapeHtml(a.id)}">${escapeHtml(walletLabel(a))} (${escapeHtml(a.currency)})</option>`).join('');
          keepOrDefaultWallet(accSel, cur); // 2.0: a new installment starts on the default wallet
        }
        const cardSel = document.getElementById('newInstallmentCard');
        if (cardSel) {
          const curCard = cardSel.value;
          cardSel.innerHTML = `<option value="">${escapeHtml(tr('ไม่ใช่ (ตัดจากบัญชีโดยตรง)', 'No (paid from the wallet directly)'))}</option>` +
            state.accounts.filter(a => accountKindOf(a.id) === 'credit').map(a => `<option value="${escapeHtml(a.id)}">${escapeHtml(walletLabel(a))} (${escapeHtml(a.currency)})</option>`).join('');
          cardSel.value = [...cardSel.options].some(o => o.value === curCard) ? curCard : '';
        }
        updateInstallmentPreview();
      }

      // the card chosen in the form (null = paid from the spending wallet directly)
      function installmentFormCard() {
        const sel = document.getElementById('newInstallmentCard');
        const c = sel && sel.value ? state.accounts.find(a => a.id === sel.value) : null;
        return c && accountKindOf(c.id) === 'credit' ? c : null;
      }
      // the card field is hidden without a card; with a card chosen, the wallet field gives way to a note
      function syncInstallmentCardUi() {
        const wrap = document.getElementById('newInstallmentCardWrap'), accWrap = document.getElementById('newInstallmentAccountWrap'), note = document.getElementById('newInstallmentCardNote');
        if (!wrap) return;
        wrap.style.display = state.accounts.some(a => accountKindOf(a.id) === 'credit') ? '' : 'none';
        const card = installmentFormCard();
        if (accWrap) accWrap.style.display = card ? 'none' : '';
        if (!note) return;
        note.style.display = card ? '' : 'none';
        if (!card) { note.textContent = ''; return; }
        const from = cardPayDefaultFrom(card);
        note.textContent = tr('ค่างวดเข้ายอดค้างบัตร ', 'Each payment goes into the owed amount of ') + walletNameOut(card.name) +
          (from ? tr(' • จ่ายตอนชำระบัตรจาก ', ' • paid when you pay the card, from ') + walletNameOut(from.name) : '');
      }

      function readInstallmentForm() {
        const v = id => (document.getElementById(id) || {}).value;
        return {
          title: String(v('newInstallmentTitle') || '').trim().slice(0, 40),
          total: parseFloat(v('newInstallmentTotal')),
          months: parseInt(v('newInstallmentMonths'), 10),
          day: parseInt(v('newInstallmentDay'), 10),
          paid: parseInt(v('newInstallmentPaid'), 10) || 0,
          accountId: v('newInstallmentAccount'),
          cardId: v('newInstallmentCard') || ''
        };
      }

      function updateInstallmentPreview() {
        const el = document.getElementById('newInstallmentPreview');
        if (!el) return;
        syncInstallmentCardUi();
        const f = readInstallmentForm();
        if (!(f.total > 0) || !(f.months >= 1)) { el.textContent = 'กรอกยอดรวมและจำนวนเดือน แล้วแอปจะคำนวณยอดต่องวดให้'; return; }
        const acc = installmentFormCard() || state.accounts.find(a => a.id === f.accountId) || state.accounts[0];
        const fake = { total: f.total, months: f.months };
        const per = installmentAmount(fake, 1), last = installmentAmount(fake, f.months);
        el.textContent = `งวดละ ${formatMoneyRaw(per, acc.currency)}` + (last !== per ? ` (งวดสุดท้าย ${formatMoneyRaw(last, acc.currency)})` : '') +
          (f.paid > 0 && f.paid < f.months ? ` • จ่ายไปแล้ว ${f.paid} งวด เหลือ ${f.months - f.paid} งวด` : '');
      }

      ['newInstallmentTotal', 'newInstallmentMonths', 'newInstallmentPaid', 'newInstallmentAccount', 'newInstallmentCard'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.addEventListener('input', updateInstallmentPreview); el.addEventListener('change', updateInstallmentPreview); }
      });

      let installmentEditingId = null;
      function resetInstallmentForm() {
        installmentEditingId = null;
        ['newInstallmentTitle', 'newInstallmentTotal', 'newInstallmentMonths', 'newInstallmentDay', 'newInstallmentPaid'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
        keepOrDefaultWallet(document.getElementById('newInstallmentAccount'), '');
        const cardSelReset = document.getElementById('newInstallmentCard');
        if (cardSelReset) cardSelReset.value = '';
        setPlanFormMode('installment', false, '+ เพิ่มรายการผ่อน', 'แก้ไขรายการผ่อน', '+ เพิ่มรายการผ่อน');
        updateInstallmentPreview();
      }
      const installmentCancelEditBtnEl = document.getElementById('installmentCancelEditBtn');
      if (installmentCancelEditBtnEl) installmentCancelEditBtnEl.addEventListener('click', resetInstallmentForm);

      const addInstallmentFormEl = document.getElementById('addInstallmentForm');
      if (addInstallmentFormEl) {
        addInstallmentFormEl.addEventListener('submit', (e) => {
          e.preventDefault();
          const f = readInstallmentForm();
          if (!f.title) { triggerToast('ใส่ชื่อรายการผ่อนก่อน เช่น มือถือ', '⚠️'); return; }
          if (!(f.total > 0)) { triggerToast('ใส่ยอดรวมที่ต้องผ่อน', '⚠️'); return; }
          if (!(f.months >= 1 && f.months <= 120)) { triggerToast('จำนวนเดือนต้องอยู่ระหว่าง 1–120', '⚠️'); return; }
          if (!(f.day >= 1 && f.day <= 31)) { triggerToast('วันตัดต้องเป็นวันที่ 1–31', '⚠️'); return; }
          if (f.paid < 0 || f.paid >= f.months) { triggerToast('งวดที่จ่ายไปแล้วต้องน้อยกว่าจำนวนเดือน', '⚠️'); return; }
          if (installmentEditingId) {
            // editing: installments already recorded stay in the history; the next ones use the new figures
            const inst = (state.installments || []).find(i => i.id === installmentEditingId);
            if (inst) {
              inst.title = f.title;
              inst.total = round2(f.total);
              inst.months = f.months;
              inst.dayOfMonth = f.day;
              inst.paidCount = f.paid;
              const editCard = installmentFormCard();
              if (editCard) { inst.cardId = editCard.id; inst.accountId = installmentSpendFor(editCard); }
              else {
                delete inst.cardId;
                if (state.accounts.some(a => a.id === f.accountId && accountKindOf(a.id) === 'spend')) inst.accountId = f.accountId;
              }
            }
            resetInstallmentForm();
            markDataModified();
            processInstallments();
            renderAll();
            triggerToast('แก้ไขรายการผ่อนแล้ว', '💳');
            return;
          }
          if (activeInstallments().length >= 30) { triggerToast('เพิ่มรายการผ่อนได้สูงสุด 30 รายการ', '⚠️'); return; }
          ensureInstallmentTag();
          // An installment added after its day this month starts next month (same rule as monthly bills)
          const newCard = installmentFormCard();
          const spendOk = state.accounts.some(a => a.id === f.accountId && accountKindOf(a.id) === 'spend');
          const inst = {
            id: 'inst_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
            title: f.title,
            total: round2(f.total),
            months: f.months,
            dayOfMonth: f.day,
            accountId: newCard ? installmentSpendFor(newCard) : (spendOk ? f.accountId : installmentSpendFor({})),
            paidCount: f.paid,
            startDate: todayStr,
            lastProcessedMonth: '',
            finishedDate: '',
            paidOff: false
          };
          if (newCard) inst.cardId = newCard.id;
          if (installmentDueIn(inst, todayStr.slice(0, 7)) < todayStr) inst.startDate = monthKeyAdd(todayStr.slice(0, 7), 1) + '-01';
          state.installments.push(inst);
          if (typeof xpOnInstAdded === 'function') xpOnInstAdded(inst); // 2.0
          resetInstallmentForm();
          markDataModified();
          processInstallments();
          renderAll();
          const info = installmentLine(inst);
          triggerToast(`เพิ่มรายการผ่อน "${inst.title}" แล้ว งวดถัดไป ${fmtDate(info.next)}`, '💳');
        });
      }

      const installmentsListEl = document.getElementById('installmentsList');
      if (installmentsListEl) {
        installmentsListEl.addEventListener('click', (e) => {
          const payBtn = e.target.closest('[data-inst-payoff]');
          const delBtn = e.target.closest('[data-inst-delete]');
          const editBtn = e.target.closest('[data-inst-edit]');
          const id = payBtn ? payBtn.getAttribute('data-inst-payoff') : (delBtn ? delBtn.getAttribute('data-inst-delete') : (editBtn ? editBtn.getAttribute('data-inst-edit') : ''));
          const inst = (state.installments || []).find(i => i.id === id);
          if (!inst) return;
          const info = installmentLine(inst);
          if (editBtn) {
            installmentEditingId = inst.id;
            const set = (elId, v) => { const el = document.getElementById(elId); if (el) el.value = v; };
            set('newInstallmentTitle', inst.title);
            set('newInstallmentTotal', inst.total);
            set('newInstallmentMonths', inst.months);
            set('newInstallmentDay', inst.dayOfMonth);
            set('newInstallmentPaid', inst.paidCount);
            const accSel = document.getElementById('newInstallmentAccount');
            if (accSel && [...accSel.options].some(o => o.value === inst.accountId)) accSel.value = inst.accountId;
            const cardSelEdit = document.getElementById('newInstallmentCard');
            if (cardSelEdit) cardSelEdit.value = installmentCard(inst) ? inst.cardId : '';
            setPlanFormMode('installment', true, '+ เพิ่มรายการผ่อน', 'แก้ไขรายการผ่อน', '+ เพิ่มรายการผ่อน');
            updateInstallmentPreview();
            return;
          }
          if (payBtn) {
            openActionConfirm({
              tone: 'primary',
              icon: '💰',
              title: 'โปะปิดยอดรายการนี้ใช่หรือไม่?',
              lines: [inst.title, `จ่ายส่วนที่เหลือ ${formatMoneyRaw(info.left, info.cur)} วันนี้ (งวด ${inst.paidCount + 1}–${inst.months})`, 'แอปจะบันทึกเป็นรายจ่าย 1 รายการ แล้วรายการผ่อนนี้จะจบทันที']
                .concat(installmentCard(inst) ? [tr('รายจ่ายนี้เข้ายอดค้างของบัตร ', 'This expense goes onto the owed amount of ') + walletNameOut(installmentCard(inst).name)] : []),
              confirmLabel: 'โปะปิดยอด',
              onConfirm: () => {
                const paidBefore = Number(inst.paidCount) || 0;
                postInstallmentTx(inst, todayStr, info.left, `[ผ่อน] ${inst.title} โปะปิดยอด (งวด ${inst.paidCount + 1}–${inst.months})`);
                inst.paidCount = inst.months;
                inst.finishedDate = todayStr;
                if (typeof xpOnInstDone === 'function') xpOnInstDone(inst, paidBefore); // 2.0: only after at least one real payment
                inst.paidOff = true;
                inst.lastProcessedMonth = todayStr.slice(0, 7);
                state.transactions.sort((a, b) => b.date.localeCompare(a.date));
                markDataModified();
                renderAll();
                triggerToast(`🎉 ปิดยอด "${inst.title}" แล้ว ผ่อนจบ!`, '🎉');
              }
            });
          } else {
            openActionConfirm({
              tone: 'danger',
              icon: '🗑️',
              title: 'ลบรายการผ่อนนี้ใช่หรือไม่?',
              lines: [inst.title, 'แอปจะหยุดจดค่าผ่อนงวดต่อไป', 'งวดที่จดไปแล้วยังอยู่ในหน้ารายงาน'],
              confirmLabel: 'ลบรายการ',
              onConfirm: () => {
                state.installments = state.installments.filter(i => i.id !== inst.id);
                if (installmentEditingId === inst.id) resetInstallmentForm();
                markDataModified();
                renderAll();
                triggerToast('ลบรายการผ่อนแล้ว', '🗑️');
              }
            });
          }
        });
      }

      const installmentsManageBtnEl = document.getElementById('installmentsManageBtn');
      if (installmentsManageBtnEl) installmentsManageBtnEl.addEventListener('click', () => openSettingsSection('installments'));

      const installmentsDoneListEl = document.getElementById('installmentsDoneList');
      if (installmentsDoneListEl) {
        installmentsDoneListEl.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-inst-forget]');
          if (!btn) return;
          const inst = (state.installments || []).find(i => i.id === btn.getAttribute('data-inst-forget'));
          if (!inst) return;
          // 1.47: asks first, like every other delete
          openActionConfirm({
            tone: 'danger',
            icon: '🗑️',
            title: 'ลบออกจากรายการที่ผ่อนจบแล้วใช่หรือไม่?',
            lines: [inst.title, 'งวดที่จดไปแล้วยังอยู่ในหน้ารายงาน'],
            confirmLabel: 'ลบรายการ',
            onConfirm: () => {
              state.installments = state.installments.filter(i => i.id !== inst.id);
              markDataModified();
              renderAll();
              triggerToast('ลบรายการผ่อนแล้ว', '🗑️');
            }
          });
        });
      }

