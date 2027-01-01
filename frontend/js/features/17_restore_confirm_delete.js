      // --- ✅ CONFIRM DIALOG (delete / save changes) ---
      let actionConfirmHandler = null;

      function openActionConfirm(opts) {
        const modal = document.getElementById('actionConfirmModal');
        if (!modal) { if (opts.onConfirm) opts.onConfirm(); return; }
        const okBtn = document.getElementById('actionConfirmOkBtn');
        const iconEl = document.getElementById('actionConfirmIcon');
        document.getElementById('actionConfirmTitle').textContent = opts.title || 'ยืนยันหรือไม่?';
        const box = document.getElementById('actionConfirmMessage');
        box.innerHTML = '';
        (opts.lines || []).forEach((line, i) => {
          const p = document.createElement('p');
          p.textContent = line;
          if (i === 0) p.className = 'font-bold text-obsidian';
          box.appendChild(p);
        });
        box.style.display = (opts.lines && opts.lines.length) ? 'block' : 'none';
        const danger = opts.tone === 'danger';
        iconEl.textContent = opts.icon || (danger ? '🗑️' : '💾');
        iconEl.className = 'w-14 h-14 rounded-full flex items-center justify-center mx-auto text-2xl border ' + (danger ? 'bg-rose-50 border-rose-200' : 'bg-amber-50 border-amber-200');
        okBtn.textContent = opts.confirmLabel || 'ยืนยัน';
        okBtn.className = 'w-1/2 font-bold py-3 rounded-xl text-base transition cursor-pointer ' + (danger ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'bg-obsidian text-gold-satin');
        actionConfirmHandler = opts.onConfirm || null;
        modal.style.display = 'flex';
        setTimeout(() => { (danger ? document.getElementById('actionConfirmCancelBtn') : okBtn).focus(); }, 50);
      }

      function closeActionConfirm() {
        const modal = document.getElementById('actionConfirmModal');
        if (modal) modal.style.display = 'none';
        actionConfirmHandler = null;
      }

      (function wireActionConfirm() {
        const modal = document.getElementById('actionConfirmModal');
        if (!modal) return;
        document.getElementById('actionConfirmCancelBtn').addEventListener('click', closeActionConfirm);
        document.getElementById('actionConfirmOkBtn').addEventListener('click', () => {
          const handler = actionConfirmHandler;
          closeActionConfirm();
          if (handler) handler();
        });
        modal.addEventListener('click', (e) => { if (e.target === modal) closeActionConfirm(); });
        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && modal.style.display !== 'none') closeActionConfirm();
        });
      })();

      // --- 🗑️ DELETE (confirm first, undo afterwards) ---
      window.performDeleteTransaction = performDeleteTransaction; // for the tests
      function performDeleteTransaction(txId) {
        const idx = state.transactions.findIndex(t => t.id === txId);
        if (idx < 0) return;
        const removed = state.transactions[idx];
        state.transactions.splice(idx, 1);
        // 2.0: a debt linked to this entry follows it: a repayment entry takes its repayment along (the debt opens again),
        // a starting entry leaves the debt without an entry. Undo puts the entry and the debt back as they were.
        const debtCopies = debtDetachTx(txId);
        cleanDebtLinks();
        // 2.0: a "💰 จ่ายเงิน" entry puts its installment back as it was before the payment (when nothing has changed it since)
        const instBack = typeof instRevertPayment === 'function' ? instRevertPayment(removed) : null;
        markDataModified();
        closeEditModal();
        renderAll();
        const delMsg = instBack && instBack.undo ? tr('ลบรายการแล้ว และคืนรายการผ่อนเป็นก่อนจ่าย', 'Entry deleted, and the installment is back as before the payment')
          : (instBack && instBack.moved ? tr('ลบรายการแล้ว แต่รายการผ่อนเดินต่อไปแล้ว จึงไม่ถูกย้อน แก้ไขที่หน้าแผนถ้าต้องการ', 'Entry deleted. The installment has moved on since, so it was left as it is. Edit it in Plan if needed')
            : (debtCopies.length > 0 ? tr('ลบรายการแล้ว และปรับหนี้ที่เชื่อมอยู่', 'Entry deleted, and the linked debt updated') : 'ลบรายการแล้ว'));
        triggerToast(delMsg, '🗑️', {
          label: 'เลิกทำ',
          duration: 7000,
          onClick: () => {
            state.transactions.splice(Math.min(idx, state.transactions.length), 0, removed);
            if (instBack && instBack.undo) instBack.undo();
            debtRestoreCopies(debtCopies);
            markDataModified();
            renderAll();
            triggerToast('กู้รายการคืนแล้ว', '↩️');
          }
        });
      }

      window.deleteActiveTransaction = function() {
        if (!activeEditTx) return;
        const tx = activeEditTx;
        openActionConfirm({
          tone: 'danger',
          icon: '🗑️',
          title: 'ยืนยันที่จะลบรายการนี้ใช่หรือไม่?',
          lines: [
            tx.note,
            formatValueByCurrency(tx.amount, tx.currency) + ' • ' + tx.date,
            tx.tagName || ''
          ].filter(Boolean),
          confirmLabel: 'ลบรายการ',
          onConfirm: () => performDeleteTransaction(tx.id)
        });
      };

      // When the user moves an item to another category, remember its wording for next time.
      // Returns the remembered word, or '' when nothing new was learned.
      // Counts and units are dropped first: "นมเปรี้ยว 2 ขวด" is remembered as "นมเปรี้ยว".
      function learnKeywordFromEdit(note, tag) {
        const raw = String(note || '').toLowerCase();
        if (/\d[a-z]|[a-zก-๛]\d/.test(raw)) return ''; // 3bb, ปลั๊ก3ตา ...: digits inside a name, not a count
        const kw = raw
          .replace(/\d+(?:[.,]\d+)?\s*(?:ขวด|ชิ้น|อัน|ลูก|กล่อง|แพ็ค|แพ็ก|แพค|ถุง|ห่อ|แก้ว|จาน|ชาม|กิโลกรัม|กิโล|กก\.?|กรัม|ผล|หวี|ชุด|ตัว|คู่|ใบ|ซอง|กระป๋อง|ที่|คน|โหล|แผง|ฟอง|x(?![a-z]))?/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (!kw || kw.length < 2 || kw.length > 30 || /[\d\[\]💰🐷]/.test(kw) || !tag || tag.id === 'other') return '';
        if (!Array.isArray(tag.keywords)) tag.keywords = [];
        if (tag.keywords.some(k => String(k).toLowerCase() === kw)) return '';
        state.tags.forEach(t => {
          if (t !== tag && Array.isArray(t.keywords)) {
            t.keywords = t.keywords.filter(k => String(k).toLowerCase() !== kw);
          }
        });
        tag.keywords.push(kw);
        return kw;
      }

      function applyTransactionEdit(tx, v) {
        const before = JSON.parse(JSON.stringify(tx));
        let learnedKeyword = '';
        let learnedTag = null;

        tx.note = v.note;
        tx.amount = v.amount;
        tx.date = v.date;
        tx.type = v.type;
        tx.accountId = v.acc.id;
        tx.accountName = v.acc.name;
        tx.currency = v.currency;

        if (v.type === 'transfer') {
          tx.toAccountId = v.toAcc ? v.toAcc.id : '';
          tx.toAccountName = v.toAcc ? v.toAcc.name : '';
          if (v.fx) {
            tx.toAmount = v.fx.toAmount; tx.toCurrency = v.fx.toCurrency;
            if (typeof rememberFxRate === 'function') rememberFxRate(v.currency, v.fx.toCurrency, v.amount, v.fx.toAmount);
          } else { delete tx.toAmount; delete tx.toCurrency; }
          const wasSavingsTransfer = before.type === 'transfer' && (before.tagId === 'savings' || String(before.tagName).includes('🐷'));
          if (wasSavingsTransfer) {
            tx.tagId = 'savings';
            tx.tagName = `🐷 หักเก็บเข้า ${v.toAcc ? v.toAcc.name : ''}`.trim();
            tx.tagColor = '#D4AF37';
          } else {
            tx.tagId = 'transfer';
            tx.tagName = '🔄 โอนเงิน';
            tx.tagColor = '#fbbf24';
          }
        } else {
          tx.tagId = v.tag.id;
          tx.tagName = v.tag.name;
          tx.tagColor = v.tag.color;
          const learned = v.tag.id !== before.tagId ? learnKeywordFromEdit(v.note, v.tag) : '';
          if (learned) {
            learnedKeyword = learned;
            learnedTag = v.tag;
          }
          delete tx.toAccountId;
          delete tx.toAccountName;
          delete tx.toAmount;
          delete tx.toCurrency;
        }
        if (v.goalId) tx.goalId = v.goalId; else delete tx.goalId;
        // 1.80: time of day (an exact time wins; otherwise only the chosen period; otherwise none)
        delete tx.time; delete tx.period;
        if (v.time) tx.time = v.time; else if (v.period) tx.period = v.period;

        markDataModified();
        closeEditModal();
        renderAll();
        triggerToast(learnedKeyword ? `บันทึกแล้ว และจำไว้ว่า "${learnedKeyword}" อยู่ในหมวดนี้` : 'บันทึกการแก้ไขแล้ว', '💾', {
          label: 'เลิกทำ',
          duration: 7000,
          onClick: () => {
            Object.keys(tx).forEach(k => { delete tx[k]; });
            Object.assign(tx, before);
            if (learnedTag && Array.isArray(learnedTag.keywords)) {
              learnedTag.keywords = learnedTag.keywords.filter(k => String(k).toLowerCase() !== learnedKeyword);
            }
            markDataModified();
            renderAll();
            triggerToast('ยกเลิกการแก้ไขแล้ว', '↩️');
          }
        });
      }

      editTxForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!activeEditTx) return;

        const note = editTxNote.value.trim();
        const amount = round2(parseFloat(editTxAmount.value));
        const date = editTxDate.value;
        // the category decides รายรับ / รายจ่าย (a transfer stays a transfer)
        const type = editTxType.value === 'transfer' ? 'transfer' : tagTypeOf(editTxTag.value);
        const currency = normalizeCurrencyCode(editTxCurrency.value);

        if (!note || !isOkAmount(amount) || !isDateStr(date)) {
          triggerToast(Number(amount) > MAX_AMOUNT ? 'จำนวนเงินมากเกินไป (สูงสุด 999,999,999.99)' : 'กรุณากรอกข้อมูลให้ครบถ้วนถูกต้อง', '⚠️');
          return;
        }

        const tx = activeEditTx;
        const acc = state.accounts.find(a => a.id === editTxAccount.value) || state.accounts[0];
        const toAcc = state.accounts.find(a => a.id === editTxToAccount.value) || null;
        const tag = state.tags.find(t => t.id === editTxTag.value) || getFallbackTag();
        if (type === 'transfer' && (!toAcc || toAcc.id === acc.id)) {
          triggerToast('กรุณาเลือกบัญชีปลายทางให้แตกต่างจากบัญชีต้นทาง', '⚠️');
          return;
        }
        // 2.0: to a wallet of another currency: the amount is in the source wallet's currency and the amount that
        // arrived is asked in the destination currency (toAmount / toCurrency); the same currency again drops them
        let fx = null;
        if (type === 'transfer' && normalizeCurrencyCode(acc.currency) !== normalizeCurrencyCode(toAcc.currency)) {
          const toCur = normalizeCurrencyCode(toAcc.currency);
          if (currency !== normalizeCurrencyCode(acc.currency)) {
            triggerToast(tr(`โอนข้ามสกุลเงิน: จำนวนเงินต้องเป็น ${normalizeCurrencyCode(acc.currency)} ของกระเป๋าต้นทาง`, `Transfer between currencies: the amount must be in ${normalizeCurrencyCode(acc.currency)}, the source wallet's currency`), '⚠️');
            return;
          }
          const toInput = document.getElementById('editTxToAmount');
          const toAmount = round2(parseFloat(toInput ? toInput.value : ''));
          if (!isOkAmount(toAmount)) {
            triggerToast(toAmount > MAX_AMOUNT ? 'จำนวนเงินมากเกินไป (สูงสุด 999,999,999.99)' : tr(`โอนข้ามสกุลเงิน: ใส่ยอดที่ได้รับเป็น ${toCur}`, `Transfer between currencies: type the amount received in ${toCur}`), '⚠️');
            if (toInput) toInput.focus();
            return;
          }
          fx = { toAmount, toCurrency: toCur };
        }
        const typeName = { income: 'รายรับ', expense: 'รายจ่าย', transfer: 'โอนเงิน' };
        const goalId = (editTxGoal && editGoalApplicable()) ? editTxGoal.value : '';
        const timeVal = editTimeValue();
        const periodVal = timeVal ? '' : editPeriodPick;
        const values = { note, amount, date, type, currency, acc, toAcc, tag, goalId, time: timeVal, period: periodVal, fx };

        // Describe only what actually changes
        const changes = [];
        if (note !== tx.note) changes.push(`รายการ: ${tx.note} → ${note}`);
        if (amount !== tx.amount || currency !== normalizeCurrencyCode(tx.currency)) {
          changes.push(`จำนวนเงิน: ${formatMoneyRaw(tx.amount, tx.currency)} → ${formatMoneyRaw(amount, currency)}`);
        }
        if (date !== tx.date) changes.push(`วันที่: ${fmtDate(tx.date)} → ${fmtDate(date)}`);
        if (type !== tx.type) changes.push(`ประเภท: ${typeName[tx.type] || tx.type} → ${typeName[type]}`);
        if (acc.id !== tx.accountId) changes.push(`กระเป๋าเงิน: ${tx.accountName} → ${acc.name}`);
        if (type === 'transfer') {
          if ((toAcc ? toAcc.id : '') !== (tx.toAccountId || '')) changes.push(`โอนไปยัง: ${tx.toAccountName || '-'} → ${toAcc ? toAcc.name : '-'}`);
          const oldFx = isFxTransfer(tx) ? formatMoneyRaw(tx.toAmount, tx.toCurrency) : '-';
          const newFx = fx ? formatMoneyRaw(fx.toAmount, fx.toCurrency) : '-';
          if (oldFx !== newFx) changes.push(`ยอดที่ได้รับ: ${oldFx} → ${newFx}`);
        } else if (tag.id !== tx.tagId) {
          changes.push(`หมวดหมู่: ${tx.tagName} → ${tag.name}`);
        }
        if (goalId !== (tx.goalId || '')) changes.push(`เป้าหมาย: ${goalNameById(tx.goalId)} → ${goalNameById(goalId)}`);
        // 1.80: time of day: an exact time or only a period
        const whenKey = (time, period) => time ? 't' + time : (period ? 'p' + period : '');
        if (whenKey(timeVal, periodVal) !== whenKey(tx.time || '', tx.time ? '' : (tx.period || ''))) {
          const whenText = (time, period) => time ? (periodInfo(periodOfTime(time)).icon + ' ' + time) : (period ? periodInfo(period).icon + ' ' + periodInfo(period).th : '-');
          changes.push(`เวลา: ${whenText(tx.time || '', tx.time ? '' : (tx.period || ''))} → ${whenText(timeVal, periodVal)}`);
        }

        if (changes.length === 0) {
          closeEditModal();
          triggerToast('ไม่มีการเปลี่ยนแปลง', 'ℹ️');
          return;
        }

        openActionConfirm({
          tone: 'primary',
          icon: '💾',
          title: 'ยืนยันที่จะบันทึกการแก้ไขใช่หรือไม่?',
          lines: changes,
          confirmLabel: 'บันทึกการแก้ไข',
          onConfirm: () => applyTransactionEdit(tx, values)
        });
      });

