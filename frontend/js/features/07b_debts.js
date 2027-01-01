      // --- 🤝 DEBTS (หนี้ยืม) and SPLITTING A BILL (หารบิล) ---
      // state.debts = [{ id, person, dir: 'lent' | 'borrowed', amount, date, note, accountId, currency,
      //                  payments: [{ id, date, amount, txId }], txId, settledDate }]
      // 'lent' = เขายืมฉัน (ค้างรับ), 'borrowed' = ฉันยืมเขา (ค้างจ่าย). Left = amount - sum(payments).
      // The money that moves is written as entries of the built-in category "🤝 ยืม/คืนเงิน" (tag id 'debt'). Those entries
      // change the wallet balance (txBalanceEffect) but are in no total (isDebtTx in js/10_budget.js).
      function debtEl(id) { return document.getElementById(id); }
      function debtPaid(d) { return round2((d.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0)); }
      function debtLeft(d) { return Math.max(0, round2((Number(d.amount) || 0) - debtPaid(d))); }
      function openDebts() { return (state.debts || []).filter(d => !d.settledDate); }
      function debtAccountFor(d) {
        const cur = normalizeCurrencyCode(d.currency);
        return state.accounts.find(a => a.id === d.accountId) || state.accounts.find(a => normalizeCurrencyCode(a.currency) === cur) || state.accounts[0];
      }
      function newDebtId(k) { return 'debt_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + (k || ''); }

      // { THB: { lent, borrowed }, USD: {...} } for the given debts (what is still left)
      function debtTotalsByCurrency(list) {
        const out = {};
        list.forEach(d => {
          const c = normalizeCurrencyCode(d.currency);
          if (!out[c]) out[c] = { lent: 0, borrowed: 0 };
          out[c][d.dir] = round2(out[c][d.dir] + debtLeft(d));
        });
        return out;
      }
      function debtTotalsLine(cur, t) {
        return tr(`ค้างรับ ${formatValueByCurrency(t.lent, cur)} • ค้างจ่าย ${formatValueByCurrency(t.borrowed, cur)}`,
          `Owed to me ${formatValueByCurrency(t.lent, cur)} • I owe ${formatValueByCurrency(t.borrowed, cur)}`);
      }
      function debtSummaryText() {
        const open = openDebts();
        if (open.length === 0) return (state.debts || []).length > 0 ? tr('ปิดครบแล้ว 🎉', 'All settled 🎉') : tr('ยังไม่มีหนี้ยืม', 'No debts yet');
        const by = debtTotalsByCurrency(open);
        const others = Object.keys(by).filter(c => c !== 'THB').length;
        return debtTotalsLine('THB', by.THB || { lent: 0, borrowed: 0 }) + (others > 0 ? tr(` (+สกุลอื่น ${others})`, ` (+${others} other)`) : '');
      }

      // the entry that records money moving (a normal entry of the debt category)
      function postDebtTx(acc, type, date, amount, note) {
        const tag = ensureDebtTag();
        const tx = {
          id: 'tx_debt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
          date,
          note: String(note || '').slice(0, 500),
          amount: round2(amount),
          tagId: 'debt',
          tagName: tag.name,
          tagColor: tag.color,
          type,
          accountId: acc.id,
          accountName: acc.name,
          currency: normalizeCurrencyCode(acc.currency)
        };
        state.transactions.push(tx);
        return tx;
      }
      // note of the entry: kind 'move' = money went out / came in, 'back' = paid back
      function debtTxNote(d, kind) {
        const p = d.person, extra = d.note ? ' • ' + d.note : '';
        if (kind === 'back') return (d.dir === 'lent' ? tr(`🤝 ${p} คืนเงิน`, `🤝 ${p} paid back`) : tr(`🤝 คืนเงิน ${p}`, `🤝 Paid back ${p}`)) + extra;
        return (d.dir === 'lent' ? tr(`🤝 ให้ ${p} ยืม`, `🤝 Lent to ${p}`) : tr(`🤝 ยืมจาก ${p}`, `🤝 Borrowed from ${p}`)) + extra;
      }
      function sortTransactionsByDate() { state.transactions.sort((a, b) => b.date.localeCompare(a.date)); }

      // an entry used by another debt as well (a split bill shares one entry) must not be deleted with just one of them
      function debtTxUsedByOthers(d, txId) {
        return (state.debts || []).some(o => o !== d && (o.txId === txId || (o.payments || []).some(p => p.txId === txId)));
      }
      function debtLinkedTxIds(d) {
        const ids = [];
        if (d.txId) ids.push(d.txId);
        (d.payments || []).forEach(p => { if (p.txId) ids.push(p.txId); });
        return ids.filter(id => state.transactions.some(t => t.id === id));
      }

      // ---------- 2.0: the link between a debt and its entries, seen from the entry ----------
      // [{ d, pay }]: pay = the repayment that this entry records, or null when it is the debt's starting entry (d.txId)
      function debtsLinkedToTx(txId) {
        const out = [];
        if (!txId) return out;
        (state.debts || []).forEach(d => {
          if (d.txId === txId) out.push({ d, pay: null });
          (d.payments || []).forEach(p => { if (p.txId === txId) out.push({ d, pay: p }); });
        });
        return out;
      }
      function debtCopy(d) { return JSON.parse(JSON.stringify(d)); }
      // "settled" always follows from the numbers: nothing left = settled (on the date of the last repayment)
      function debtSettleFromNumbers(d) {
        if (debtLeft(d) <= 0) { if (!d.settledDate) d.settledDate = (d.payments || []).reduce((m, p) => (p.date > m ? p.date : m), d.date); }
        else d.settledDate = '';
      }
      // An entry was deleted in History. A repayment entry: the repayment goes too and the debt opens again when money is
      // left. A starting entry: the debt stays (it is still owed) but has no entry any more, so the wallet is as the user made it.
      // Returns copies of the debts it changed, for Undo (debtRestoreCopies).
      function debtDetachTx(txId) {
        const copies = [];
        debtsLinkedToTx(txId).forEach(({ d, pay }) => {
          if (!copies.some(c => c.id === d.id)) copies.push(debtCopy(d));
          if (pay) { d.payments = d.payments.filter(p => p !== pay); debtSettleFromNumbers(d); }
          else d.txId = '';
        });
        return copies;
      }
      function debtRestoreCopies(copies) {
        (copies || []).forEach(c => {
          const i = (state.debts || []).findIndex(d => d.id === c.id);
          if (i >= 0) state.debts[i] = c;
        });
      }
      // remove one (wrong) repayment of a debt and the entry that recorded it; Undo brings both back
      function debtRemovePayment(d, payId) {
        const p = (d.payments || []).find(x => x.id === payId);
        if (!p) return;
        const before = debtCopy(d);
        const txIdx = p.txId ? state.transactions.findIndex(t => t.id === p.txId) : -1;
        const removedTx = txIdx >= 0 && !debtTxUsedByOthers(d, p.txId) ? state.transactions.splice(txIdx, 1)[0] : null;
        d.payments = d.payments.filter(x => x !== p);
        debtSettleFromNumbers(d);
        markDataModified();
        renderAll();
        triggerToast(tr('ลบการคืนเงินแล้ว', 'Repayment removed'), '🗑️', {
          label: tr('เลิกทำ', 'Undo'),
          duration: 7000,
          onClick: () => {
            if (removedTx) state.transactions.splice(Math.min(txIdx, state.transactions.length), 0, removedTx);
            debtRestoreCopies([before]);
            markDataModified();
            renderAll();
            triggerToast(tr('กู้การคืนเงินแล้ว', 'Repayment restored'), '↩️');
          }
        });
      }
      function askRemovePayment(d, payId) {
        const p = (d.payments || []).find(x => x.id === payId);
        if (!p) return;
        openActionConfirm({
          tone: 'danger', icon: '🗑️',
          title: tr('ลบการคืนเงินนี้ใช่หรือไม่?', 'Remove this repayment?'),
          lines: [d.person, formatValueByCurrency(p.amount, d.currency) + ' • ' + fmtDate(p.date),
            p.txId ? tr('รายการเงินของการคืนนี้จะถูกลบด้วย ยอดกระเป๋าจะกลับ และหนี้จะกลับมาค้างเพิ่ม', 'The entry of this repayment is deleted too. The wallet balance goes back and the debt is open again') : tr('หนี้จะกลับมาค้างเพิ่ม', 'The debt is open again')],
          confirmLabel: tr('ลบการคืนเงิน', 'Remove repayment'),
          onConfirm: () => debtRemovePayment(d, payId)
        });
      }
      // the repayments of the debt being edited, each with 🗑️ (the box sits under the form; made once)
      function renderDebtPaymentsBox() {
        const form = debtEl('addDebtForm');
        if (!form) return;
        let box = debtEl('debtPaymentsBox');
        if (!box) {
          box = document.createElement('div');
          box.id = 'debtPaymentsBox';
          box.className = 'space-y-2 mt-3';
          form.insertAdjacentElement('afterend', box);
          box.addEventListener('click', (e) => {
            const b = e.target.closest('[data-debt-paydel]');
            const d = (state.debts || []).find(x => x.id === debtEditingId);
            if (b && d) askRemovePayment(d, b.getAttribute('data-debt-paydel'));
          });
        }
        const d = debtEditingId ? (state.debts || []).find(x => x.id === debtEditingId) : null;
        const pays = d ? (d.payments || []) : [];
        box.style.display = pays.length > 0 ? '' : 'none';
        box.innerHTML = pays.length === 0 ? '' :
          `<p class="text-sm font-bold text-obsidian">${escapeHtml(d.dir === 'lent' ? tr('รับคืนแล้ว', 'Received so far') : tr('จ่ายคืนแล้ว', 'Repaid so far'))}</p>` +
          pays.map(p => `
            <div class="flex items-center justify-between gap-2 bg-neutral-50 border border-neutral-200 rounded-xl p-2.5 text-sm">
              <span class="min-w-0 break-words">${escapeHtml(fmtDate(p.date))} • ${escapeHtml(formatValueByCurrency(p.amount, d.currency))}</span>
              <button type="button" data-debt-paydel="${escapeHtml(p.id)}" aria-label="${escapeHtml(tr('ลบการคืนเงิน ', 'Remove repayment ') + formatValueByCurrency(p.amount, d.currency))}" class="text-neutral-500 hover:text-rose-600 font-bold text-lg px-2 min-w-[44px] min-h-[44px] cursor-pointer">🗑️</button>
            </div>`).join('');
      }

      // ---------- list ----------
      function debtDaysOpen(d) { return Math.max(0, daysBetweenStr(d.date, todayStr)); }
      function debtCardFor(d) {
        const lent = d.dir === 'lent';
        const acc = debtAccountFor(d);
        const left = debtLeft(d), paid = debtPaid(d);
        const pct = d.amount > 0 ? Math.min(100, Math.round(paid / d.amount * 100)) : 0;
        const days = debtDaysOpen(d);
        const l1 = (lent ? tr('เขายืมฉัน • ค้างรับ ', 'They owe me • ') : tr('ฉันยืมเขา • ค้างจ่าย ', 'I owe them • ')) + formatValueByCurrency(left, d.currency) +
          (paid > 0 ? tr(` (จาก ${formatValueByCurrency(d.amount, d.currency)})`, ` (of ${formatValueByCurrency(d.amount, d.currency)})`) : '');
        const l2 = fmtDate(d.date) + (acc ? ' • ' + walletNameOut(acc.name) : '') + (d.note ? ' • ' + d.note : '') + (days > 30 ? ' • ⏰ ' + tr(`${days} วัน`, `${days} days`) : '') +
          (d.txId ? '' : ' • ' + (lent ? tr('ไม่มีรายการเงินออก', 'no money-out entry') : tr('ไม่มีรายการเงินเข้า', 'no money-in entry')));
        return planItemCard({
          title: '🤝 ' + escapeHtml(d.person),
          lines: [escapeHtml(l1), escapeHtml(l2)],
          bar: paid > 0 ? planBar(pct, tr('คืนแล้ว ', 'Paid back ') + d.person, 'bg-emerald-600') : '',
          buttons: [
            planBtn('gold', 'data-debt-pay', d.id, lent ? tr('💰 รับคืน', '💰 Received') : tr('💰 จ่ายคืน', '💰 Repay'), (lent ? tr('รับเงินคืนจาก ', 'Record money received from ') : tr('จ่ายคืนให้ ', 'Repay ')) + d.person),
            planBtn('edit', 'data-debt-edit', d.id, tr('✏️ แก้ไข', '✏️ Edit'), tr('แก้ไขหนี้ของ ', 'Edit the debt of ') + d.person),
            planBtn('delete', 'data-debt-delete', d.id, tr('🗑️ ลบ', '🗑️ Delete'), tr('ลบหนี้ของ ', 'Delete the debt of ') + d.person)
          ]
        });
      }
      function renderDebts() {
        const listEl = debtEl('debtsList');
        if (!listEl) return;
        cleanDebtLinks();
        if (debtEditingId && !(state.debts || []).some(d => d.id === debtEditingId)) resetDebtForm();
        const open = openDebts();
        const totals = debtEl('debtsTotals');
        if (totals) {
          const by = debtTotalsByCurrency(open);
          const cur = Object.keys(by).sort((a, b) => (a === 'THB' ? -1 : b === 'THB' ? 1 : a.localeCompare(b)));
          if (!by.THB) cur.unshift('THB');
          totals.innerHTML = cur.map(c => `<p>${c === 'THB' ? '' : escapeHtml(c) + ': '}${escapeHtml(debtTotalsLine(c, by[c] || { lent: 0, borrowed: 0 }))}</p>`).join('');
        }
        listEl.innerHTML = open.length === 0
          ? `<p class="text-sm text-neutral-600">${escapeHtml(tr('ยังไม่มีหนี้ค้าง เพิ่มได้ด้านล่าง', 'No open debts. Add one below'))}</p>`
          : open.slice().sort((a, b) => a.date.localeCompare(b.date)).map(debtCardFor).join('');
        const done = (state.debts || []).filter(d => d.settledDate).sort((a, b) => b.settledDate.localeCompare(a.settledDate));
        const doneBox = debtEl('debtsDoneBox');
        if (doneBox) {
          doneBox.style.display = done.length > 0 ? '' : 'none';
          debtEl('debtsDoneCount').textContent = String(done.length);
          debtEl('debtsDoneList').innerHTML = done.map(d => `
            <div class="flex items-center justify-between gap-2 bg-neutral-50 border border-neutral-200 rounded-xl p-2.5 text-sm">
              <div class="min-w-0">
                <span class="font-bold text-obsidian block break-words">✅ ${escapeHtml(d.person)}</span>
                <span class="text-xs text-neutral-600">${escapeHtml(formatValueByCurrency(d.amount, d.currency))} • ${escapeHtml(d.dir === 'lent' ? tr('รับคืนครบ ', 'Paid back ') : tr('จ่ายคืนครบ ', 'Repaid '))}${escapeHtml(fmtDate(d.settledDate))}</span>
              </div>
              <span class="shrink-0 flex items-center">
                ${(d.payments || []).length > 0 ? `<button type="button" data-debt-edit="${escapeHtml(d.id)}" aria-label="${escapeHtml(tr('แก้ไขหนี้ของ ', 'Edit the debt of ') + d.person)}" class="text-neutral-500 hover:text-obsidian text-lg px-2 min-w-[44px] min-h-[44px] cursor-pointer">✏️</button>` : ''}
                <button type="button" data-debt-delete="${escapeHtml(d.id)}" aria-label="${escapeHtml(tr('ลบหนี้ของ ', 'Delete the debt of ') + d.person)}" class="text-neutral-500 hover:text-rose-600 font-bold text-lg px-2 min-w-[44px] min-h-[44px] cursor-pointer">×</button>
              </span>
            </div>`).join('');
        }
        const accSel = debtEl('newDebtAccount');
        if (accSel) {
          const cur = accSel.value;
          accSel.innerHTML = state.accounts.map(a => `<option value="${escapeHtml(a.id)}">${escapeHtml(walletNameOut(a.name))} (${escapeHtml(a.currency)})</option>`).join('');
          keepOrDefaultWallet(accSel, cur); // 2.0: a new debt starts on the default wallet
        }
        const dateEl = debtEl('newDebtDate');
        if (dateEl && !dateEl.value) dateEl.value = todayStr;
        syncDebtForm();
      }

      // ---------- add / edit form ----------
      var debtEditingId = null;
      // what may still change when a debt is edited: its entries were made from the direction, wallet, amount and date
      function debtEditLocks(d) {
        const shared = !!d.txId && debtTxUsedByOthers(d, d.txId);
        return { wallet: !!d.txId || (d.payments || []).length > 0, amount: shared, date: shared };
      }
      function syncDebtForm() {
        const form = debtEl('addDebtForm');
        if (!form) return;
        const d = debtEditingId ? (state.debts || []).find(x => x.id === debtEditingId) : null;
        const locks = d ? debtEditLocks(d) : { wallet: false, amount: false, date: false };
        renderDebtPaymentsBox();
        const lent = debtEl('newDebtDir').value !== 'borrowed';
        const moved = debtEl('newDebtMoved');
        const label = debtEl('newDebtMovedLabel');
        if (label) label.textContent = lent ? tr('เงินออกจากกระเป๋าแล้ว (จดเป็นรายการ)', 'The money already left the wallet (record an entry)') : tr('เงินเข้ากระเป๋าแล้ว (จดเป็นรายการ)', 'The money already came into the wallet (record an entry)');
        debtEl('newDebtDir').disabled = locks.wallet;
        debtEl('newDebtAccount').disabled = locks.wallet;
        debtEl('newDebtAmount').disabled = locks.amount;
        debtEl('newDebtDate').disabled = locks.date;
        moved.disabled = !!d;
        const hint = debtEl('newDebtHint');
        if (hint) {
          hint.textContent = d
            ? (locks.wallet ? tr('แก้ชื่อ หมายเหตุ ยอดและวันที่ได้ ส่วนทิศทางและกระเป๋าเปลี่ยนไม่ได้เพราะมีรายการเงินเชื่อมอยู่ ถ้าผิดให้ลบหนี้แล้วเพิ่มใหม่', 'You can change the name, note, amount and date. The direction and wallet are fixed because entries are linked. If wrong, delete the debt and add it again') : '')
            : (moved.checked
              ? (lent ? tr('จะจดรายจ่ายหมวด 🤝 ยืม/คืนเงิน จากกระเป๋านี้ ยอดกระเป๋าลดลง แต่ไม่นับเป็นรายจ่ายของรอบ', 'An entry in the 🤝 category is made from this wallet. The balance goes down, but it is not spending of the cycle')
                : tr('จะจดรายรับหมวด 🤝 ยืม/คืนเงิน เข้ากระเป๋านี้ ยอดกระเป๋าเพิ่มขึ้น แต่ไม่นับเป็นรายรับของรอบ', 'An entry in the 🤝 category is made into this wallet. The balance goes up, but it is not income of the cycle'))
              : tr('ไม่จดรายการ ยอดกระเป๋าไม่เปลี่ยน จดไว้แค่ว่ามียอดค้างกัน', 'No entry is made. The wallet balance stays as it is; the debt is only noted'));
        }
      }
      function resetDebtForm() {
        debtEditingId = null;
        ['newDebtPerson', 'newDebtAmount', 'newDebtNote'].forEach(id => { const el = debtEl(id); if (el) el.value = ''; });
        const dt = debtEl('newDebtDate'); if (dt) dt.value = todayStr;
        const dir = debtEl('newDebtDir'); if (dir) dir.value = 'lent';
        const mv = debtEl('newDebtMoved'); if (mv) mv.checked = true;
        keepOrDefaultWallet(debtEl('newDebtAccount'), '');
        setPlanFormMode('debt', false, tr('+ เพิ่มหนี้ยืม', '+ Add debt'), tr('แก้ไขหนี้ยืม', 'Edit debt'), tr('+ เพิ่มหนี้ยืม', '+ Add debt'));
        syncDebtForm();
      }
      ['newDebtDir', 'newDebtMoved'].forEach(id => { const el = debtEl(id); if (el) el.addEventListener('change', syncDebtForm); });
      const debtCancelEditBtnEl = debtEl('debtCancelEditBtn');
      if (debtCancelEditBtnEl) debtCancelEditBtnEl.addEventListener('click', resetDebtForm);

      const addDebtFormEl = debtEl('addDebtForm');
      if (addDebtFormEl) {
        addDebtFormEl.addEventListener('submit', (e) => {
          e.preventDefault();
          const person = debtEl('newDebtPerson').value.replace(/\s+/g, ' ').trim().slice(0, 40);
          const amount = round2(parseFloat(debtEl('newDebtAmount').value));
          const date = debtEl('newDebtDate').value;
          const note = debtEl('newDebtNote').value.trim().slice(0, 200);
          const dir = debtEl('newDebtDir').value === 'borrowed' ? 'borrowed' : 'lent';
          const acc = state.accounts.find(a => a.id === debtEl('newDebtAccount').value) || defaultAccount();
          if (!person) { triggerToast(tr('ใส่ชื่อคนก่อน เช่น พี่เอก', 'Enter a name first'), '⚠️'); return; }
          if (!isOkAmount(amount)) { triggerToast(tr('ใส่จำนวนเงินให้ถูกต้อง (ไม่เกิน 999,999,999.99)', 'Enter a valid amount (at most 999,999,999.99)'), '⚠️'); return; }
          if (!isDateStr(date)) { triggerToast(tr('เลือกวันที่ก่อน', 'Pick a date first'), '⚠️'); return; }
          if (debtEditingId) {
            const d = (state.debts || []).find(x => x.id === debtEditingId);
            if (!d) { resetDebtForm(); return; }
            const locks = debtEditLocks(d);
            if (!locks.amount && amount < debtPaid(d)) { triggerToast(tr('ยอดต้องไม่น้อยกว่าที่คืนแล้ว ', 'The amount cannot be less than what is already paid back ') + formatMoneyRaw(debtPaid(d), d.currency), '⚠️'); return; }
            d.person = person;
            d.note = note;
            if (!locks.wallet) { d.dir = dir; d.accountId = acc.id; d.currency = normalizeCurrencyCode(acc.currency); }
            if (!locks.amount) d.amount = amount;
            if (!locks.date) d.date = date;
            const tx = d.txId ? state.transactions.find(t => t.id === d.txId) : null;
            if (tx && !locks.amount) { tx.amount = d.amount; tx.date = d.date; tx.note = debtTxNote(d, 'move'); }
            if (debtLeft(d) <= 0) { if (!d.settledDate) d.settledDate = (d.payments || []).reduce((m, p) => (p.date > m ? p.date : m), d.date); }
            else d.settledDate = '';
            resetDebtForm();
            sortTransactionsByDate();
            markDataModified();
            renderAll();
            triggerToast(tr('แก้ไขหนี้แล้ว', 'Debt edited'), '🤝');
            return;
          }
          if ((state.debts || []).length >= 300) { triggerToast(tr('เพิ่มหนี้ได้สูงสุด 300 รายการ ลบรายการที่ปิดแล้วก่อน', 'At most 300 debts. Delete settled ones first'), '⚠️'); return; }
          const d = {
            id: newDebtId(), person, dir, amount, date, note,
            accountId: acc.id, currency: normalizeCurrencyCode(acc.currency),
            payments: [], txId: '', settledDate: ''
          };
          if (debtEl('newDebtMoved').checked) {
            const tx = postDebtTx(acc, dir === 'lent' ? 'expense' : 'income', date, amount, debtTxNote(d, 'move'));
            d.txId = tx.id;
            sortTransactionsByDate();
          }
          state.debts.push(d);
          resetDebtForm();
          markDataModified();
          renderAll();
          triggerToast(dir === 'lent' ? tr(`จดแล้ว ${person} ยืม ${formatMoneyRaw(amount, d.currency)}`, `Saved: ${person} borrowed ${formatMoneyRaw(amount, d.currency)}`)
            : tr(`จดแล้ว ยืมจาก ${person} ${formatMoneyRaw(amount, d.currency)}`, `Saved: borrowed ${formatMoneyRaw(amount, d.currency)} from ${person}`), '🤝');
        });
      }

      // ---------- the pop-up (repayment, split a bill, delete choice) ----------
      const DEBT_BTN_OK = 'w-full bg-obsidian text-gold-satin border border-gold/40 text-sm font-bold py-3 min-h-[44px] rounded-xl cursor-pointer active:scale-95 transition';
      const DEBT_BTN_DANGER = 'w-full bg-rose-600 text-white text-sm font-bold py-3 min-h-[44px] rounded-xl cursor-pointer active:scale-95 transition';
      const DEBT_BTN_PLAIN = 'w-full bg-neutral-100 text-obsidian text-sm font-bold py-3 min-h-[44px] rounded-xl cursor-pointer';
      const DEBT_LABEL = 'block text-sm font-bold text-obsidian mb-1';
      function openDebtModal(html, focusId) {
        const m = debtEl('debtModal'), body = debtEl('debtModalBody');
        if (!m || !body) return;
        body.innerHTML = html;
        m.style.display = 'flex';
        if (focusId) setTimeout(() => { const f = debtEl(focusId); if (f && typeof f.focus === 'function') f.focus(); }, 50);
      }
      function closeDebtModal() {
        const m = debtEl('debtModal');
        if (m) m.style.display = 'none';
        const body = debtEl('debtModalBody');
        if (body) body.innerHTML = '';
        splitState = null;
      }
      if (typeof closeOnOutsideTap === 'function') closeOnOutsideTap('debtModal', closeDebtModal);
      const debtModalBodyEl = debtEl('debtModalBody');
      if (debtModalBodyEl) debtModalBodyEl.addEventListener('click', (e) => { if (e.target.closest('[data-debt-close]')) closeDebtModal(); });

      // ---------- repayment ----------
      function openDebtPay(d) {
        const lent = d.dir === 'lent';
        const cur = normalizeCurrencyCode(d.currency);
        const wallets = state.accounts.filter(a => normalizeCurrencyCode(a.currency) === cur);
        if (wallets.length === 0) { triggerToast(tr(`ไม่มีกระเป๋าสกุล ${cur} ให้จดรายการ สร้างกระเป๋าสกุลนี้ก่อน`, `There is no ${cur} wallet for the entry. Add one first`), '⚠️', { duration: 6000 }); return; }
        const def = wallets.find(a => a.id === d.accountId) || wallets[0];
        openDebtModal(`
          <h2 id="debtModalTitle" class="text-lg font-bold text-obsidian break-words">💰 ${escapeHtml(lent ? tr('รับเงินคืนจาก ', 'Received from ') : tr('จ่ายคืนให้ ', 'Repay '))}${escapeHtml(d.person)}</h2>
          <p class="text-sm text-neutral-700 leading-relaxed">${escapeHtml(tr('ค้างอยู่ ', 'Still open: '))}<strong>${escapeHtml(formatValueByCurrency(debtLeft(d), cur))}</strong></p>
          <div>
            <label class="${DEBT_LABEL}" for="debtPayAmount">${escapeHtml(tr('จำนวนเงิน', 'Amount'))}</label>
            <input type="number" inputmode="decimal" id="debtPayAmount" class="input" min="0.01" step="any" value="${debtLeft(d)}">
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="${DEBT_LABEL}" for="debtPayDate">${escapeHtml(tr('วันที่', 'Date'))}</label>
              <input type="date" id="debtPayDate" class="input" value="${todayStr}">
            </div>
            <div>
              <label class="${DEBT_LABEL}" for="debtPayAccount">${escapeHtml(tr('กระเป๋า', 'Wallet'))}</label>
              <select id="debtPayAccount" class="select">${wallets.map(a => `<option value="${escapeHtml(a.id)}"${a.id === def.id ? ' selected' : ''}>${escapeHtml(walletNameOut(a.name))}</option>`).join('')}</select>
            </div>
          </div>
          <p class="text-xs text-neutral-600 leading-relaxed">${escapeHtml(lent ? tr('จะจดรายรับหมวด 🤝 เข้ากระเป๋า ไม่นับเป็นรายรับของรอบ', 'An entry in the 🤝 category is made into the wallet, not counted as income of the cycle') : tr('จะจดรายจ่ายหมวด 🤝 จากกระเป๋า ไม่นับเป็นรายจ่ายของรอบ', 'An entry in the 🤝 category is made from the wallet, not counted as spending of the cycle'))}</p>
          <button type="button" id="debtPayOkBtn" class="${DEBT_BTN_OK}">${escapeHtml(tr('บันทึก', 'Save'))}</button>
          <button type="button" data-debt-close class="${DEBT_BTN_PLAIN}">${escapeHtml(tr('ยกเลิก', 'Cancel'))}</button>`, 'debtPayAmount');
        debtEl('debtPayOkBtn').addEventListener('click', () => {
          const amount = round2(parseFloat(debtEl('debtPayAmount').value));
          const date = debtEl('debtPayDate').value;
          const acc = state.accounts.find(a => a.id === debtEl('debtPayAccount').value);
          const left = debtLeft(d);
          if (!isOkAmount(amount)) { triggerToast(tr('ใส่จำนวนเงินให้ถูกต้อง', 'Enter a valid amount'), '⚠️'); return; }
          if (amount > left) { triggerToast(tr('จำนวนเงินเกินยอดที่ค้าง ', 'More than what is open: ') + formatMoneyRaw(left, cur), '⚠️'); return; }
          if (!isDateStr(date)) { triggerToast(tr('เลือกวันที่ก่อน', 'Pick a date first'), '⚠️'); return; }
          if (!acc) return;
          if ((d.payments || []).length >= 200) { triggerToast(tr('บันทึกการคืนได้สูงสุด 200 ครั้งต่อหนี้', 'At most 200 repayments per debt'), '⚠️'); return; }
          const tx = postDebtTx(acc, lent ? 'income' : 'expense', date, amount, debtTxNote(d, 'back'));
          d.payments.push({ id: 'pay_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), date, amount, txId: tx.id });
          const settled = debtLeft(d) <= 0;
          if (settled) d.settledDate = date;
          sortTransactionsByDate();
          closeDebtModal();
          markDataModified();
          renderAll();
          triggerToast(settled ? tr(`🎉 ปิดหนี้ของ ${d.person} แล้ว`, `🎉 The debt of ${d.person} is settled`)
            : tr(`จดแล้ว เหลือค้าง ${formatMoneyRaw(debtLeft(d), cur)}`, `Saved. ${formatMoneyRaw(debtLeft(d), cur)} still open`), settled ? '🎉' : '💰');
        });
      }

      // ---------- delete ----------
      function finishDebtDelete(d, withEntries) {
        let removed = 0;
        // 2.0: a split bill shares one entry (the others' part). This person's part of it must not stay behind with no debt:
        //  - with entries: their repayment entries go, so the shared entry is lowered by the whole debt (as if it never existed)
        //  - only the debt: the repayments stay, the shared entry is lowered by what was still open, and that open part
        //    becomes an ordinary expense (so the wallet does not change and the money still counts as spent)
        const sharedTx = d.txId && debtTxUsedByOthers(d, d.txId) ? state.transactions.find(t => t.id === d.txId) : null;
        if (sharedTx) {
          const ownPaid = round2((d.payments || []).filter(p => p.txId && !debtTxUsedByOthers(d, p.txId) && state.transactions.some(t => t.id === p.txId)).reduce((s, p) => s + p.amount, 0));
          const cut = Math.min(sharedTx.amount, withEntries ? round2(debtLeft(d) + ownPaid) : debtLeft(d));
          sharedTx.amount = round2(sharedTx.amount - cut);
          if (!withEntries && cut > 0) {
            const tag = state.tags.find(t => t.id === 'other' && t.type !== 'income') || getFallbackTag();
            state.transactions.push({
              id: 'tx_split_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
              date: sharedTx.date, note: tr('หารบิล: ส่วนของ ', 'Split bill: part of ') + d.person, amount: cut, tagId: tag.id, tagName: tag.name, tagColor: tag.color, type: sharedTx.type,
              accountId: sharedTx.accountId, accountName: sharedTx.accountName, currency: sharedTx.currency
            });
          }
          if (sharedTx.amount <= 0) state.transactions = state.transactions.filter(t => t !== sharedTx);
          sortTransactionsByDate();
        }
        if (withEntries) {
          const ids = new Set(debtLinkedTxIds(d).filter(id => !debtTxUsedByOthers(d, id)));
          removed = ids.size;
          state.transactions = state.transactions.filter(t => !ids.has(t.id));
        }
        state.debts = state.debts.filter(x => x.id !== d.id);
        if (debtEditingId === d.id) resetDebtForm();
        closeDebtModal();
        markDataModified();
        renderAll();
        triggerToast(removed > 0 ? tr(`ลบหนี้และ ${removed} รายการแล้ว`, `Debt and ${removed} ${removed === 1 ? 'entry' : 'entries'} deleted`) : tr('ลบหนี้แล้ว', 'Debt deleted'), '🗑️');
      }
      function openDebtDelete(d) {
        const ids = debtLinkedTxIds(d);
        const own = ids.filter(id => !debtTxUsedByOthers(d, id));
        const shared = ids.length - own.length;
        const info = formatValueByCurrency(debtLeft(d), d.currency);
        if (ids.length === 0) {
          openActionConfirm({
            tone: 'danger', icon: '🗑️',
            title: tr('ลบหนี้นี้ใช่หรือไม่?', 'Delete this debt?'),
            lines: [d.person, (d.dir === 'lent' ? tr('ค้างรับ ', 'Owed to me ') : tr('ค้างจ่าย ', 'I owe ')) + info, tr('หนี้นี้ไม่มีรายการเงินเชื่อมอยู่', 'No entries are linked to this debt')],
            confirmLabel: tr('ลบหนี้', 'Delete debt'),
            onConfirm: () => finishDebtDelete(d, false)
          });
          return;
        }
        openDebtModal(`
          <h2 id="debtModalTitle" class="text-lg font-bold text-obsidian break-words">🗑️ ${escapeHtml(tr('ลบหนี้ของ ', 'Delete the debt of '))}${escapeHtml(d.person)}?</h2>
          <p class="text-sm text-neutral-700 leading-relaxed">${escapeHtml((d.dir === 'lent' ? tr('ค้างรับ ', 'Owed to me ') : tr('ค้างจ่าย ', 'I owe ')) + info)}</p>
          <p class="text-sm text-neutral-700 leading-relaxed">${escapeHtml(tr(`มีรายการเงินที่เชื่อมอยู่ ${ids.length} รายการ ลบพร้อมรายการ ยอดกระเป๋าจะกลับไปเหมือนไม่เคยมีหนี้นี้ ลบเฉพาะหนี้ รายการยังอยู่ ยอดกระเป๋าไม่เปลี่ยน`, `${ids.length} ${ids.length === 1 ? 'entry is' : 'entries are'} linked. Delete with entries: the wallet balance goes back as if the debt never existed. Delete only the debt: the entries stay and the balance does not change`))}</p>
          ${shared > 0 ? `<p class="text-xs text-neutral-600 leading-relaxed">${escapeHtml(tr('รายการหารบิลที่ใช้ร่วมกับคนอื่นจะไม่ถูกลบ แต่จะลดยอดลงตามส่วนของคนนี้ ลบพร้อมรายการ: ยอดกระเป๋าคืนให้ ลบเฉพาะหนี้: ส่วนที่ยังค้างกลายเป็นรายจ่ายของฉัน', 'The split-bill entry shared with the others is not deleted, but lowered by this person\'s part. With entries: the wallet gets it back. Only the debt: the part still open becomes an expense of mine'))}</p>` : ''}
          <button type="button" id="debtDelWithBtn" class="${DEBT_BTN_DANGER}">${escapeHtml(tr('ลบพร้อมรายการ', 'Delete with entries'))}${own.length ? ` (${own.length})` : ''}</button>
          <button type="button" id="debtDelOnlyBtn" class="${DEBT_BTN_OK}">${escapeHtml(tr('ลบเฉพาะหนี้', 'Delete only the debt'))}</button>
          <button type="button" data-debt-close class="${DEBT_BTN_PLAIN}">${escapeHtml(tr('ยกเลิก', 'Cancel'))}</button>`);
        debtEl('debtDelWithBtn').addEventListener('click', () => finishDebtDelete(d, true));
        debtEl('debtDelOnlyBtn').addEventListener('click', () => finishDebtDelete(d, false));
      }

      // ---------- list buttons ----------
      function onDebtListClick(e) {
        const payBtn = e.target.closest('[data-debt-pay]');
        const editBtn = e.target.closest('[data-debt-edit]');
        const delBtn = e.target.closest('[data-debt-delete]');
        const id = payBtn ? payBtn.getAttribute('data-debt-pay') : (editBtn ? editBtn.getAttribute('data-debt-edit') : (delBtn ? delBtn.getAttribute('data-debt-delete') : ''));
        const d = (state.debts || []).find(x => x.id === id);
        if (!d) return;
        if (payBtn) { openDebtPay(d); return; }
        if (delBtn) { openDebtDelete(d); return; }
        debtEditingId = d.id;
        debtEl('newDebtPerson').value = d.person;
        debtEl('newDebtDir').value = d.dir;
        debtEl('newDebtAmount').value = d.amount;
        debtEl('newDebtDate').value = d.date;
        debtEl('newDebtNote').value = d.note || '';
        const accSel = debtEl('newDebtAccount');
        if ([...accSel.options].some(o => o.value === d.accountId)) accSel.value = d.accountId;
        setPlanFormMode('debt', true, tr('+ เพิ่มหนี้ยืม', '+ Add debt'), tr('แก้ไขหนี้ยืม', 'Edit debt'), tr('+ เพิ่มหนี้ยืม', '+ Add debt'));
        syncDebtForm();
      }
      ['debtsList', 'debtsDoneList'].forEach(id => { const el = debtEl(id); if (el) el.addEventListener('click', onDebtListClick); });

      // ---------- 🧾 split a bill ----------
      // One entry for my share (an ordinary expense, in the chosen category), one entry in the debt category for the
      // others' part (from the same wallet, so the balance is right and only my share counts as spending), and one
      // 'lent' debt per person, all linked to that second entry.
      var splitState = null; // { rows: [{ name, amt }], mode }
      function splitReadRows() {
        const rows = [];
        document.querySelectorAll('#splitRows [data-split-row]').forEach(r => {
          rows.push({ name: r.querySelector('[data-split-name]').value, amt: r.querySelector('[data-split-amt]').value });
        });
        return rows;
      }
      function splitRowsHtml() {
        const custom = debtEl('splitMode') && debtEl('splitMode').value === 'custom';
        return splitState.rows.map((r, i) => `
          <div class="flex items-center gap-2" data-split-row="${i}">
            <input type="text" data-split-name class="input min-w-0 flex-1" maxlength="40" autocomplete="off" value="${escapeHtml(r.name)}" placeholder="${escapeHtml(tr('ชื่อ เช่น พี่เอก', 'Name, e.g. Ek'))}" aria-label="${escapeHtml(tr('ชื่อคนที่ ', 'Person ') + (i + 1))}">
            <input type="number" inputmode="decimal" data-split-amt class="input w-28 shrink-0" min="0.01" step="any" value="${escapeHtml(r.amt)}" placeholder="${escapeHtml(tr('ยอด', 'Amount'))}" aria-label="${escapeHtml(tr('ยอดของคนที่ ', 'Amount of person ') + (i + 1))}" style="${custom ? '' : 'display:none'}">
            <button type="button" data-split-remove="${i}" class="shrink-0 w-11 h-11 rounded-xl text-neutral-500 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer" aria-label="${escapeHtml(tr('เอาคนที่ ', 'Remove person ') + (i + 1) + tr(' ออก', ''))}">✕</button>
          </div>`).join('');
      }
      function splitRedrawRows() {
        splitState.rows = splitReadRows();
        debtEl('splitRows').innerHTML = splitRowsHtml();
        splitPreview();
      }
      // the numbers of the split (cents, so nothing is lost): { error } or { total, my, others: [{ name, amount }], othersTotal }
      function splitCompute() {
        const total = round2(parseFloat(debtEl('splitTotal').value));
        if (!isOkAmount(total)) return { error: tr('ใส่ยอดบิลที่ฉันจ่าย (ไม่เกิน 999,999,999.99)', 'Enter the bill total I paid (at most 999,999,999.99)') };
        const custom = debtEl('splitMode').value === 'custom';
        const rows = splitReadRows().map(r => ({ name: r.name.replace(/\s+/g, ' ').trim().slice(0, 40), amt: r.amt }));
        const named = rows.filter(r => r.name || (custom && String(r.amt).trim() !== ''));
        if (named.some(r => !r.name)) return { error: tr('ใส่ชื่อให้ครบทุกแถวที่มียอด', 'Every row with an amount needs a name') };
        if (named.length === 0) return { error: tr('ใส่ชื่อคนอื่นอย่างน้อย 1 คน', 'Add at least 1 other person') };
        if (named.length > 20) return { error: tr('หารได้ไม่เกิน 20 คน', 'At most 20 people') };
        const cents = Math.round(total * 100);
        let othersCents = 0;
        let others;
        if (!custom) {
          const per = Math.floor(cents / (named.length + 1));
          if (per < 1) return { error: tr('ยอดบิลน้อยเกินไปที่จะหาร', 'The total is too small to split') };
          others = named.map(r => ({ name: r.name, amount: per / 100 }));
          othersCents = per * named.length;
        } else {
          others = [];
          for (const r of named) {
            const a = round2(parseFloat(r.amt));
            if (!isOkAmount(a)) return { error: tr('ใส่ยอดของ ', 'Enter a valid amount for ') + r.name };
            others.push({ name: r.name, amount: a });
            othersCents += Math.round(a * 100);
          }
          if (othersCents > cents) return { error: tr('ยอดของคนอื่นรวมกันเกินยอดบิล', "The others' amounts add up to more than the bill") };
        }
        return { total, my: (cents - othersCents) / 100, others, othersTotal: othersCents / 100 };
      }
      function splitPreview() {
        const el = debtEl('splitPreview');
        if (!el) return;
        const r = splitCompute();
        const acc = state.accounts.find(a => a.id === debtEl('splitAccount').value) || state.accounts[0];
        const cur = acc ? acc.currency : 'THB';
        el.textContent = r.error ? r.error
          : tr(`ส่วนของฉัน ${formatMoneyRaw(r.my, cur)} • คนอื่น ${r.others.length} คน รวม ${formatMoneyRaw(r.othersTotal, cur)}` + (debtEl('splitMode').value === 'equal' ? ` (คนละ ${formatMoneyRaw(r.others[0].amount, cur)})` : ''),
            `My share ${formatMoneyRaw(r.my, cur)} • ${r.others.length} ${r.others.length === 1 ? 'other person' : 'others'} ${formatMoneyRaw(r.othersTotal, cur)}` + (debtEl('splitMode').value === 'equal' ? ` (${formatMoneyRaw(r.others[0].amount, cur)} each)` : ''));
      }
      function openSplitBill() {
        if (state.accounts.length === 0) return;
        splitState = { rows: [{ name: '', amt: '' }, { name: '', amt: '' }] };
        const cats = state.tags.filter(t => t.type !== 'income' && t.id !== 'savings' && t.id !== 'debt');
        const defTag = cats.find(t => t.id === 'food') || cats[0];
        const dw = defaultAccount();
        const defAcc = (dw && accountKindOf(dw.id) === 'spend' ? dw : null) || state.accounts.find(a => accountKindOf(a.id) === 'spend') || state.accounts[0];
        openDebtModal(`
          <h2 id="debtModalTitle" class="text-lg font-bold text-obsidian">🧾 ${escapeHtml(tr('หารบิล', 'Split a bill'))}</h2>
          <p class="text-sm text-neutral-700 leading-relaxed">${escapeHtml(tr('ฉันจ่ายบิลไปก่อน ให้คนอื่นค้างส่วนของเขา เฉพาะส่วนของฉันที่นับเป็นรายจ่าย', 'I paid the whole bill. The others owe their part. Only my share counts as spending'))}</p>
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="${DEBT_LABEL}" for="splitTotal">${escapeHtml(tr('ยอดบิลที่ฉันจ่าย', 'Bill I paid'))}</label>
              <input type="number" inputmode="decimal" id="splitTotal" class="input" min="0.01" step="any" placeholder="${escapeHtml(tr('เช่น 1200', 'e.g. 1200'))}">
            </div>
            <div>
              <label class="${DEBT_LABEL}" for="splitDate">${escapeHtml(tr('วันที่', 'Date'))}</label>
              <input type="date" id="splitDate" class="input" value="${todayStr}">
            </div>
            <div>
              <label class="${DEBT_LABEL}" for="splitTag">${escapeHtml(tr('หมวดของฉัน', 'My category'))}</label>
              <select id="splitTag" class="select">${cats.map(t => `<option value="${escapeHtml(t.id)}"${defTag && t.id === defTag.id ? ' selected' : ''}>${escapeHtml(catNameOut(t.name))}</option>`).join('')}</select>
            </div>
            <div>
              <label class="${DEBT_LABEL}" for="splitAccount">${escapeHtml(tr('จ่ายจากกระเป๋า', 'Paid from'))}</label>
              <select id="splitAccount" class="select">${state.accounts.map(a => `<option value="${escapeHtml(a.id)}"${a.id === defAcc.id ? ' selected' : ''}>${escapeHtml(walletNameOut(a.name))} (${escapeHtml(a.currency)})</option>`).join('')}</select>
            </div>
          </div>
          <div>
            <label class="${DEBT_LABEL}" for="splitNote">${escapeHtml(tr('หมายเหตุ', 'Note'))}</label>
            <input type="text" id="splitNote" class="input" maxlength="100" autocomplete="off" placeholder="${escapeHtml(tr('เช่น ข้าวเย็นร้านชาบู', 'e.g. dinner'))}">
          </div>
          <div>
            <label class="${DEBT_LABEL}" for="splitMode">${escapeHtml(tr('วิธีหาร', 'How to split'))}</label>
            <select id="splitMode" class="select">
              <option value="equal">${escapeHtml(tr('หารเท่ากัน (รวมฉัน)', 'Split equally (me included)'))}</option>
              <option value="custom">${escapeHtml(tr('กำหนดยอดแต่ละคนเอง', 'Set each amount myself'))}</option>
            </select>
          </div>
          <div>
            <p class="${DEBT_LABEL}">${escapeHtml(tr('คนอื่นที่ต้องจ่ายส่วนของเขา', 'The others who owe a part'))}</p>
            <div id="splitRows" class="space-y-2">${splitRowsHtml()}</div>
            <button type="button" id="splitAddRowBtn" class="mt-2 w-full bg-white border border-neutral-300 text-obsidian text-sm font-bold py-2.5 min-h-[44px] rounded-xl cursor-pointer active:scale-95 transition">${escapeHtml(tr('+ เพิ่มคน', '+ Add a person'))}</button>
          </div>
          <p id="splitPreview" class="text-sm font-semibold text-gold-deep leading-relaxed" aria-live="polite"></p>
          <button type="button" id="splitSaveBtn" class="${DEBT_BTN_OK}">${escapeHtml(tr('บันทึกการหารบิล', 'Save the split'))}</button>
          <button type="button" data-debt-close class="${DEBT_BTN_PLAIN}">${escapeHtml(tr('ยกเลิก', 'Cancel'))}</button>`, 'splitTotal');
        splitPreview();
      }
      // wired once (the pop-up body is redrawn for each use); they act only while the split form is open
      if (debtModalBodyEl) {
        debtModalBodyEl.addEventListener('input', (e) => { if (splitState && e.target.closest('#splitRows, #splitTotal')) splitPreview(); });
        debtModalBodyEl.addEventListener('change', (e) => {
          if (!splitState) return;
          if (e.target.id === 'splitMode') splitRedrawRows();
          else if (e.target.id === 'splitAccount' || e.target.id === 'splitTotal') splitPreview();
        });
        debtModalBodyEl.addEventListener('click', (e) => {
          if (!splitState) return;
          if (e.target.closest('#splitAddRowBtn')) {
            if (splitReadRows().length >= 20) { triggerToast(tr('หารได้ไม่เกิน 20 คน', 'At most 20 people'), '⚠️'); return; }
            const rows = splitReadRows(); rows.push({ name: '', amt: '' }); splitState.rows = rows;
            debtEl('splitRows').innerHTML = splitRowsHtml();
            const names = document.querySelectorAll('#splitRows [data-split-name]'); if (names.length) names[names.length - 1].focus();
            splitPreview();
            return;
          }
          const rm = e.target.closest('[data-split-remove]');
          if (rm) {
            const rows = splitReadRows(); rows.splice(parseInt(rm.getAttribute('data-split-remove'), 10), 1);
            splitState.rows = rows.length ? rows : [{ name: '', amt: '' }];
            debtEl('splitRows').innerHTML = splitRowsHtml();
            splitPreview();
            return;
          }
          if (e.target.closest('#splitSaveBtn')) saveSplitBill();
        });
      }
      function saveSplitBill() {
        const r = splitCompute();
        if (r.error) { triggerToast(r.error, '⚠️'); return; }
        const acc = state.accounts.find(a => a.id === debtEl('splitAccount').value);
        const date = debtEl('splitDate').value;
        const tag = state.tags.find(t => t.id === debtEl('splitTag').value && t.type !== 'income' && t.id !== 'debt');
        if (!acc || !tag) return;
        if (!isDateStr(date)) { triggerToast(tr('เลือกวันที่ก่อน', 'Pick a date first'), '⚠️'); return; }
        if ((state.debts || []).length + r.others.length > 300) { triggerToast(tr('เพิ่มหนี้ได้สูงสุด 300 รายการ ลบรายการที่ปิดแล้วก่อน', 'At most 300 debts. Delete settled ones first'), '⚠️'); return; }
        const note = debtEl('splitNote').value.trim().slice(0, 100) || tr('หารบิล', 'Split bill');
        const cur = normalizeCurrencyCode(acc.currency);
        if (r.my > 0) {
          const mine = {
            id: 'tx_split_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
            date, note, amount: r.my, tagId: tag.id, tagName: tag.name, tagColor: tag.color, type: 'expense',
            accountId: acc.id, accountName: acc.name, currency: cur
          };
          if (typeof xpOnEntry === 'function') xpOnEntry(mine);
          state.transactions.push(mine);
        }
        const names = r.others.map(o => o.name).join(', ');
        const debtTx = postDebtTx(acc, 'expense', date, r.othersTotal, tr(`🤝 หารบิล: ${note} (${names})`, `🤝 Split bill: ${note} (${names})`));
        r.others.forEach((o, i) => {
          state.debts.push({
            id: newDebtId('s' + i), person: o.name, dir: 'lent', amount: o.amount, date, note,
            accountId: acc.id, currency: cur, payments: [], txId: debtTx.id, settledDate: ''
          });
        });
        sortTransactionsByDate();
        closeDebtModal();
        markDataModified();
        renderAll();
        triggerToast(tr(`หารบิลแล้ว ส่วนของฉัน ${formatMoneyRaw(r.my, cur)} • ค้างรับ ${r.others.length} คน รวม ${formatMoneyRaw(r.othersTotal, cur)}`,
          `Bill split. My share ${formatMoneyRaw(r.my, cur)} • ${r.others.length} ${r.others.length === 1 ? 'person owes' : 'people owe'} ${formatMoneyRaw(r.othersTotal, cur)}`), '🧾', { duration: 6000 });
      }
      const debtSplitBtnEl = debtEl('debtSplitBtn');
      if (debtSplitBtnEl) debtSplitBtnEl.addEventListener('click', openSplitBill);
