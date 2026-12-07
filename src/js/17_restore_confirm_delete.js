      // --- ↩️ SAFETY SNAPSHOT RESTORE ---
      let snapshotArmed = false;
      let snapshotArmTimer = null;

      function refreshSnapshotUI() {
        const btn = document.getElementById('restoreSnapshotBtn');
        if (!btn) return;
        readSafetySnapshot(snap => {
          if (snap && snap.state) {
            const takenAt = new Date(snap.takenAt);
            const when = fmtDate(toDateStr(takenAt)) + ' ' + String(takenAt.getHours()).padStart(2, '0') + ':' + String(takenAt.getMinutes()).padStart(2, '0');
            const why = /Drive/.test(snap.reason || '') && !/iCloud/.test(snap.reason || '') ? 'การกู้คืนข้อมูล' : (snap.reason || 'การเปลี่ยนแปลง'); // old label from the removed cloud backup
            btn.setAttribute('data-label', `↩️ ย้อนกลับข้อมูลก่อน${why} (${when})`);
            if (!snapshotArmed) btn.textContent = btn.getAttribute('data-label');
            btn.style.display = 'block';
          } else {
            btn.style.display = 'none';
          }
        });
      }

      const restoreSnapshotBtn = document.getElementById('restoreSnapshotBtn');
      if (restoreSnapshotBtn) {
        restoreSnapshotBtn.addEventListener('click', () => {
          if (!snapshotArmed) {
            snapshotArmed = true;
            restoreSnapshotBtn.textContent = '⚠️ แตะอีกครั้งเพื่อยืนยัน (ข้อมูลปัจจุบันจะถูกแทนที่)';
            clearTimeout(snapshotArmTimer);
            snapshotArmTimer = setTimeout(() => {
              snapshotArmed = false;
              restoreSnapshotBtn.textContent = restoreSnapshotBtn.getAttribute('data-label') || '';
            }, 5000);
            return;
          }
          snapshotArmed = false;
          clearTimeout(snapshotArmTimer);
          readSafetySnapshot(snap => {
            if (!snap || !snap.state) return;
            const snapState = snap.state;
            takeSafetySnapshot('การย้อนกลับ');
            state = createFreshDefaultState();
            hydrateParsedState(snapState);
            runStartupMigrations();
            syncFormControlsFromState();
            saveState();
            renderAll();
            updateChatPreview(false);
            showPortabilityNotice(`ย้อนกลับข้อมูลสำเร็จ (${state.transactions.length} รายการ)`, false);
            triggerToast(`ย้อนกลับข้อมูลสำเร็จ ${state.transactions.length} รายการ`, '↩️');
          });
        });
      }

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
      function performDeleteTransaction(txId) {
        const idx = state.transactions.findIndex(t => t.id === txId);
        if (idx < 0) return;
        const removed = state.transactions[idx];
        state.transactions.splice(idx, 1);
        markDataModified();
        closeEditModal();
        renderAll();
        triggerToast('ลบรายการแล้ว', '🗑️', {
          label: 'เลิกทำ',
          duration: 7000,
          onClick: () => {
            state.transactions.splice(Math.min(idx, state.transactions.length), 0, removed);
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
        }
        if (v.goalId) tx.goalId = v.goalId; else delete tx.goalId;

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
        const amount = parseFloat(editTxAmount.value);
        const date = editTxDate.value;
        // the category decides รายรับ / รายจ่าย (a transfer stays a transfer)
        const type = editTxType.value === 'transfer' ? 'transfer' : tagTypeOf(editTxTag.value);
        const currency = normalizeCurrencyCode(editTxCurrency.value);

        if (!note || isNaN(amount) || amount <= 0 || !date) {
          triggerToast('กรุณากรอกข้อมูลให้ครบถ้วนถูกต้อง', '⚠️');
          return;
        }

        const tx = activeEditTx;
        const acc = state.accounts.find(a => a.id === editTxAccount.value) || state.accounts[0];
        const toAcc = state.accounts.find(a => a.id === editTxToAccount.value) || null;
        const tag = state.tags.find(t => t.id === editTxTag.value) || getFallbackTag();
        if (type === 'transfer' && toAcc && normalizeCurrencyCode(acc.currency) !== normalizeCurrencyCode(toAcc.currency)) {
          triggerToast('โอนข้ามสกุลเงินยังไม่รองรับ เลือกกระเป๋าปลายทางที่ใช้สกุลเงินเดียวกัน', '⚠️');
          return;
        }
        const typeName = { income: 'รายรับ', expense: 'รายจ่าย', transfer: 'โอนเงิน' };
        const goalId = (editTxGoal && editGoalApplicable()) ? editTxGoal.value : '';
        const values = { note, amount, date, type, currency, acc, toAcc, tag, goalId };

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
        } else if (tag.id !== tx.tagId) {
          changes.push(`หมวดหมู่: ${tx.tagName} → ${tag.name}`);
        }
        if (goalId !== (tx.goalId || '')) changes.push(`เป้าหมาย: ${goalNameById(tx.goalId)} → ${goalNameById(goalId)}`);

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

