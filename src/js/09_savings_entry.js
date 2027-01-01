      // --- 🐷 SMART SAVINGS AUTO-TRANSFER ENGINE ---
      const SAVINGS_TRIGGER_WORDS = ['หักเก็บ', 'เงินเก็บ', 'ออมเงิน', 'เงินออม', 'เก็บเงิน', 'ฝากประจำ', 'กองทุน', 'สะสม', 'หักออม', 'ออม'];
      const SAVINGS_TRIGGER_WORDS_EN = /(^|[^a-z])(save|saving|savings)([^a-z]|$)/;
      // 2.0: words that contain a trigger word but are not putting money aside (points, the ออมสิน bank, interest, a refund)
      const SAVINGS_NOT_WORDS = /สะสมแต้ม|แต้มสะสม|ออมสิน|ดอกเบี้ย|ถอนเงินออม|ถอนเงินเก็บ|ถอนออม|คืนเงินออม/g;

      // Savings is money going OUT to be kept aside, so "+" income and income words never count as savings
      // ("+500 ดอกเบี้ยเงินออม" is income).
      function checkIsSavingsIntent(text) {
        if (!text) return false;
        const lower = String(text).toLowerCase();
        if (/(^|\s)\+\s*[\d๐-๙]/.test(lower) || /^\s*\+/.test(lower)) return false;
        const rest = lower.replace(SAVINGS_NOT_WORDS, ' ');
        return SAVINGS_TRIGGER_WORDS.some(w => rest.includes(w)) || SAVINGS_TRIGGER_WORDS_EN.test(rest);
      }
      function savingsIntentOf(parsed, text) {
        if (parsed && (parsed.isExplicitIncome || (parsed.hasExplicitTag && parsed.tag && parsed.tag.type === 'income'))) return false;
        return checkIsSavingsIntent(text);
      }

      let pendingSavingsData = null;

      function savingsToastTarget(goalId, currency) {
        const g = goalId ? (state.goals || []).find(x => x.id === goalId) : null;
        if (!g) return '';
        return ` เข้าเป้าหมาย "${g.name}"` + (normalizeCurrencyCode(currency) !== 'THB' ? ' (เป้าหมายนับเฉพาะเงินบาท)' : '');
      }

      // A goal named in the typed text (only when the category is left on auto, no #tag, not "+" income)
      function goalHitForParsed(parsed) {
        if (overrideTagSelect.value !== 'auto' || !parsed || parsed.hasExplicitTag || parsed.isExplicitIncome) return null;
        if (parsed.tag && parsed.tag.type === 'income') return null;
        return goalForNote(parsed.note);
      }

      function executeSavingsTransfer(parsed, sourceAcc, targetAcc, chosenCurrency, txDate, goalId) {
        const newTx = {
          id: 'tx_sav_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          date: txDate,
          note: parsed.note || 'หักเก็บเงิน',
          amount: parsed.amount,
          tagId: 'savings',
          tagName: `🐷 หักเก็บเข้า ${targetAcc.name}`,
          tagColor: '#D4AF37',
          type: 'transfer',
          accountId: sourceAcc.id,
          accountName: sourceAcc.name,
          toAccountId: targetAcc.id,
          toAccountName: targetAcc.name,
          currency: chosenCurrency
        };
        if (goalId) newTx.goalId = goalId;
        stampNewTx(newTx, takeEntryPeriod());

        state.transactions.unshift(newTx);
        markDataModified();
        chatInput.value = '';
        overrideTagSelect.value = 'auto';
        updateChatPreview(false);
        renderAll();
        triggerToast(`🐷 หักเก็บเข้า "${targetAcc.name}" ${formatValueByCurrency(parsed.amount, chosenCurrency)}${savingsToastTarget(goalId, chosenCurrency)} เรียบร้อยแล้ว`, '🐷');
      }

      function executeSavingsSelfRecord(parsed, sourceAcc, chosenCurrency, txDate, goalId) {
        const newTx = {
          id: 'tx_sav_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          date: txDate,
          note: parsed.note || 'เงินเก็บสะสม',
          amount: parsed.amount,
          tagId: 'savings',
          tagName: '🐷 เงินออมและเงินเก็บ',
          tagColor: '#D4AF37',
          type: 'expense',
          accountId: sourceAcc.id,
          accountName: sourceAcc.name,
          currency: chosenCurrency
        };
        if (goalId) newTx.goalId = goalId;
        stampNewTx(newTx, takeEntryPeriod());

        state.transactions.unshift(newTx);
        markDataModified();
        chatInput.value = '';
        overrideTagSelect.value = 'auto';
        updateChatPreview(false);
        renderAll();
        triggerToast(`🐷 บันทึกเงินเก็บ ${formatValueByCurrency(parsed.amount, chosenCurrency)}${savingsToastTarget(goalId, chosenCurrency)} เรียบร้อยแล้ว`, '🐷');
      }

      function openSavingsPickerModal(parsed, sourceAcc, candidateAccounts, chosenCurrency, txDate, goalId) {
        pendingSavingsData = { parsed, sourceAcc, chosenCurrency, txDate, goalId };

        const modal = document.getElementById('savingsPickerModal');
        const subtitle = document.getElementById('savingsPickerSubtitle');
        const listContainer = document.getElementById('savingsAccountsList');

        if (subtitle) {
          subtitle.textContent = `ระบบตรวจพบคำสั่งออมเงิน: "${parsed.note}" (${formatValueByCurrency(parsed.amount, chosenCurrency)}) กรุณาเลือกบัญชีเงินเก็บปลายทางค่ะ`;
        }

        if (listContainer) {
          listContainer.innerHTML = candidateAccounts.map(acc => `
            <button type="button" class="w-full bg-neutral-50 hover:bg-gold-tint border-2 border-neutral-200 hover:border-gold-border rounded-2xl p-3.5 text-left transition active:scale-[0.98] cursor-pointer flex items-center justify-between gap-2" data-savings-acc-id="${escapeHtml(acc.id)}">
              <div class="min-w-0">
                <span class="text-base font-bold text-obsidian block truncate">${escapeHtml(acc.name)}</span>
                <span class="text-xs text-neutral-600">สกุลเงิน ${escapeHtml(acc.currency)}</span>
              </div>
              <span class="text-xs font-bold text-gold-deep bg-white border border-gold-border px-3 py-1.5 rounded-xl shrink-0 shadow-xs">
                ➔ โอนเข้าบัญชีนี้
              </span>
            </button>
          `).join('');

          listContainer.querySelectorAll('[data-savings-acc-id]').forEach(btn => {
            btn.addEventListener('click', () => {
              const chosenAccId = btn.getAttribute('data-savings-acc-id');
              const targetAcc = state.accounts.find(a => a.id === chosenAccId);
              if (targetAcc && pendingSavingsData) {
                executeSavingsTransfer(pendingSavingsData.parsed, pendingSavingsData.sourceAcc, targetAcc, pendingSavingsData.chosenCurrency, pendingSavingsData.txDate, pendingSavingsData.goalId);
              }
              closeSavingsPickerModal();
            });
          });
        }

        if (modal) modal.style.display = 'flex';
      }

      window.closeSavingsPickerModal = function() {
        const modal = document.getElementById('savingsPickerModal');
        if (modal) modal.style.display = 'none';
        pendingSavingsData = null;
      };

      const savingsRecordWithoutTransferBtn = document.getElementById('savingsRecordWithoutTransferBtn');
      if (savingsRecordWithoutTransferBtn) {
        savingsRecordWithoutTransferBtn.addEventListener('click', () => {
          if (pendingSavingsData) {
            executeSavingsSelfRecord(pendingSavingsData.parsed, pendingSavingsData.sourceAcc, pendingSavingsData.chosenCurrency, pendingSavingsData.txDate, pendingSavingsData.goalId);
          }
          closeSavingsPickerModal();
        });
      }

      // Which wallet does the saving go to? (goal is already decided)
      function runSavingsFlow(parsed, selectedAcc, chosenCurrency, txDate, rawChatText, goalId) {
        // only wallets in the same currency can receive the saving as a transfer
        const sameCur = state.accounts.filter(a => a.id !== selectedAcc.id && normalizeCurrencyCode(a.currency) === normalizeCurrencyCode(chosenCurrency));
        // 2.0: when there are savings / investment wallets, the saving goes to one of them (not to a spending wallet)
        const keptOnes = sameCur.filter(a => isSavingsAccount(a.id));
        const otherAccounts = keptOnes.length ? keptOnes : sameCur;

        if (otherAccounts.length === 0) {
          executeSavingsSelfRecord(parsed, selectedAcc, chosenCurrency, txDate, goalId);
          return;
        }

        if (otherAccounts.length === 1) {
          executeSavingsTransfer(parsed, selectedAcc, otherAccounts[0], chosenCurrency, txDate, goalId);
          return;
        }

        const lowerText = rawChatText.toLowerCase();
        const explicitlyNamedAcc = otherAccounts.find(a => {
          const plainName = a.name.toLowerCase().replace(/💵|🐷|🏦|💼|\(เงินสด\)/g, '').trim();
          return plainName.length > 0 && lowerText.includes(plainName);
        });
        if (explicitlyNamedAcc) {
          executeSavingsTransfer(parsed, selectedAcc, explicitlyNamedAcc, chosenCurrency, txDate, goalId);
          return;
        }

        openSavingsPickerModal(parsed, selectedAcc, otherAccounts, chosenCurrency, txDate, goalId);
      }

      // Several goals and the text does not say which one: ask.
      let goalPickerHandler = null;

      function openGoalPicker(parsed, chosenCurrency, handler) {
        const modal = document.getElementById('goalPickerModal');
        if (!modal) { handler(null); return; }
        const subtitle = document.getElementById('goalPickerSubtitle');
        const list = document.getElementById('goalPickerList');
        if (subtitle) subtitle.textContent = `ออม ${formatValueByCurrency(parsed.amount, chosenCurrency)} เข้าเป้าหมายไหน? (ครั้งหน้าพิมพ์ชื่อเป้าหมายตามได้เลย เช่น "ญี่ปุ่น ${parsed.amount}")`;
        list.innerHTML = getGoalsProgress().map(g => `
          <button type="button" data-pick-goal="${escapeHtml(g.id)}" class="w-full bg-neutral-50 hover:bg-gold-tint border-2 border-neutral-200 hover:border-gold-border rounded-2xl p-3.5 text-left transition active:scale-[0.98] cursor-pointer">
            <span class="text-base font-bold text-obsidian block break-words">🎯 ${escapeHtml(g.name)}</span>
            <span class="text-xs text-neutral-600">${formatValueByCurrency(g.saved, 'THB')} / ${formatValueByCurrency(g.target, 'THB')} (${g.pct}%)</span>
          </button>
        `).join('');
        goalPickerHandler = handler;
        modal.style.display = 'flex';
      }

      window.closeGoalPicker = function() {
        const modal = document.getElementById('goalPickerModal');
        if (modal) modal.style.display = 'none';
        goalPickerHandler = null;
      };

      (function wireGoalPicker() {
        const modal = document.getElementById('goalPickerModal');
        if (!modal) return;
        document.getElementById('goalPickerList').addEventListener('click', (e) => {
          const btn = e.target.closest('[data-pick-goal]');
          if (!btn) return;
          const handler = goalPickerHandler;
          const id = btn.getAttribute('data-pick-goal');
          closeGoalPicker();
          if (handler) handler(id);
        });
        document.getElementById('goalPickerGeneralBtn').addEventListener('click', () => {
          const handler = goalPickerHandler;
          closeGoalPicker();
          if (handler) handler(null);
        });
        modal.addEventListener('click', (e) => { if (e.target === modal) closeGoalPicker(); });
      })();

      chatEntryForm.addEventListener('submit', (e) => {
        e.preventDefault();
        // 1.82: just after midnight "today" may still be yesterday (checked once a minute): check it now, so the date and time agree
        if (typeof refreshForNewDay === 'function') refreshForNewDay();
        const rawChatText = chatInput.value;
        const lines = extractChatLines(rawChatText);
        if (lines.length === 0) {
          chatInput.focus();
          updateChatPreview(true);
          return;
        }

        const selectedAcc = state.accounts.find(a => a.id === transactionAccountSelect.value) || state.accounts[0];
        const baseTxDate = entryDateInput.value || todayStr;

        // BATCH MULTI-LINE / MULTI-ITEM MODE
        if (lines.length > 1) {
          if (overrideTagSelect.value === 'transfer') {
            triggerToast('โอนเงินบันทึกได้ทีละรายการ กรุณาส่งทีละบรรทัด', '⚠️');
            return;
          }
          const blockedLine = lines.map(l => parseChatMessage(l)).find(p => p && p.valid && p.detectedCurrency && !isCurrencyEnabled(p.detectedCurrency));
          if (blockedLine) { warnDisabledCurrency(blockedLine.detectedCurrency); return; }
          let batchSuccessCount = 0;
          const newBatchTxs = [];
          const batchPeriod = entryPeriod; // 1.80: one period for the back-dated lines

          lines.forEach((lineStr, lineIdx) => {
            const parsed = parseChatMessage(lineStr);
            if (!parsed || !parsed.valid) return;

            let lineCurrency = parsed.detectedCurrency || normalizeCurrencyCode(transactionCurrencySelect.value);
            let chosenTag = parsed.tag;
            if (overrideTagSelect.value !== 'auto' && overrideTagSelect.value !== 'transfer') {
              const found = state.tags.find(t => t.id === overrideTagSelect.value);
              if (found) chosenTag = found;
            }

            const lineGoal = goalHitForParsed(parsed);
            const isSavings = !!lineGoal || (overrideTagSelect.value === 'auto' && savingsIntentOf(parsed, lineStr));
            const lineGoalId = lineGoal ? lineGoal.id : (isSavings && state.goals.length === 1 ? state.goals[0].id : '');
            let finalType = isSavings ? 'expense' : chosenTag.type;
            let tagId = isSavings ? 'savings' : chosenTag.id;
            let tagName = isSavings ? '🐷 เงินออมและเงินเก็บ' : chosenTag.name;
            let tagColor = isSavings ? '#D4AF37' : chosenTag.color;

            const newTx = {
              id: 'tx_batch_' + Date.now() + '_' + lineIdx + '_' + Math.random().toString(36).slice(2, 6),
              date: parsed.dateShift ? addDaysStr(todayStr, parsed.dateShift) : baseTxDate,
              note: parsed.note,
              amount: parsed.amount,
              tagId: tagId,
              tagName: tagName,
              tagColor: tagColor,
              type: finalType,
              accountId: selectedAcc.id,
              accountName: selectedAcc.name,
              currency: lineCurrency
            };

            if (lineGoalId) newTx.goalId = lineGoalId;
            stampNewTx(newTx, batchPeriod);
            newBatchTxs.push(newTx);
            batchSuccessCount++;
          });

          if (batchSuccessCount === 0) {
            triggerToast('ไม่พบรายการที่มีจำนวนเงินถูกต้อง กรุณาตรวจสอบข้อความ', '⚠️');
            return;
          }

          state.transactions.unshift(...newBatchTxs);
          entryPeriod = '';
          chatInput.value = '';
          chatInput.style.height = 'auto';
          overrideTagSelect.value = 'auto';
          previewPickedTag = '';
          markDataModified();
          updateChatPreview(false);
          renderAll();
          const skippedLines = lines.length - batchSuccessCount;
          triggerToast(`📦 แตกบันทึกสำเร็จทั้งหมด ${batchSuccessCount} รายการเรียบร้อยแล้ว${skippedLines > 0 ? ` (ข้าม ${skippedLines} บรรทัดที่ไม่มีจำนวนเงิน)` : ''}`, '✨');
          return;
        }

        const parsed = parseChatMessage(rawChatText);
        if (!parsed || !parsed.valid) {
          chatInput.focus();
          updateChatPreview(true);
          return;
        }

        const txDate = parsed.dateShift ? addDaysStr(todayStr, parsed.dateShift) : baseTxDate;

        // Prioritize detected currency from parsed chat text (e.g. 75USD -> 'USD')
        const chosenCurrency = parsed.detectedCurrency || normalizeCurrencyCode(transactionCurrencySelect.value);
        if (!isCurrencyEnabled(chosenCurrency)) { warnDisabledCurrency(chosenCurrency); return; }

        if (overrideTagSelect.value === 'transfer') {
          const toAccId = transactionToAccountSelect.value;
          const toAcc = state.accounts.find(a => a.id === toAccId);
          if (!toAcc || toAcc.id === selectedAcc.id) {
            triggerToast('กรุณาเลือกบัญชีปลายทางให้แตกต่างจากบัญชีต้นทาง', '⚠️');
            return;
          }
          const fromCurrency = normalizeCurrencyCode(selectedAcc.currency);
          const toCurrency = normalizeCurrencyCode(toAcc.currency);
          if (toCurrency !== fromCurrency || (parsed.detectedCurrency && parsed.detectedCurrency !== fromCurrency)) {
            triggerToast(`โอนข้ามสกุลเงิน (${fromCurrency} → ${parsed.detectedCurrency && parsed.detectedCurrency !== fromCurrency ? parsed.detectedCurrency : toCurrency}) ยังไม่รองรับ ให้บันทึกเป็นรายจ่ายจากกระเป๋าต้นทาง และรายรับเข้ากระเป๋าปลายทางแยกกัน`, '⚠️', { duration: 8000 });
            return;
          }

          const newTx = {
            id: 'tx_trans_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            date: txDate,
            note: parsed.note || 'โอนเงิน',
            amount: parsed.amount,
            tagId: 'transfer',
            tagName: '🔄 โอนเงิน',
            tagColor: '#fbbf24',
            type: 'transfer',
            accountId: selectedAcc.id,
            accountName: selectedAcc.name,
            toAccountId: toAcc.id,
            toAccountName: toAcc.name,
            currency: fromCurrency
          };

          stampNewTx(newTx, takeEntryPeriod());
          state.transactions.unshift(newTx);
          markDataModified();
          chatInput.value = '';
          overrideTagSelect.value = 'auto';
          transferToAccountGroup.style.display = 'none';
          currencySelectorGroup.style.display = 'block';
          chatInput.style.height = 'auto';
          updateChatPreview(false);
          renderAll();
          triggerToast('บันทึกโอนเงินเรียบร้อยแล้ว', '🔄');
          return;
        }

        const goalHit = goalHitForParsed(parsed);
        if (goalHit || (overrideTagSelect.value === 'auto' && savingsIntentOf(parsed, rawChatText))) {
          const goals = state.goals || [];
          if (goalHit) {
            runSavingsFlow(parsed, selectedAcc, chosenCurrency, txDate, rawChatText, goalHit.id);
          } else if (goals.length === 1) {
            runSavingsFlow(parsed, selectedAcc, chosenCurrency, txDate, rawChatText, goals[0].id);
          } else if (goals.length >= 2) {
            openGoalPicker(parsed, chosenCurrency, goalId => runSavingsFlow(parsed, selectedAcc, chosenCurrency, txDate, rawChatText, goalId || ''));
          } else {
            runSavingsFlow(parsed, selectedAcc, chosenCurrency, txDate, rawChatText, '');
          }
          return;
        }

        let chosenTag = parsed.tag;
        if (overrideTagSelect.value !== 'auto') {
          const found = state.tags.find(t => t.id === overrideTagSelect.value);
          if (found) chosenTag = found;
        }

        const newTx = {
          id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          date: txDate,
          note: parsed.note,
          amount: parsed.amount,
          tagId: chosenTag.id,
          tagName: chosenTag.name,
          tagColor: chosenTag.color,
          type: chosenTag.type,
          accountId: selectedAcc.id,
          accountName: selectedAcc.name,
          currency: chosenCurrency
        };

        // 1.56: a category chosen with the button for a word the app did not know: remember the word
        let learned = '';
        if (previewPickedTag && chosenTag.id === previewPickedTag && parsed.tag && parsed.tag.id === 'other') {
          learned = learnKeywordFromEdit(parsed.note, chosenTag);
        }
        previewPickedTag = '';

        stampNewTx(newTx, takeEntryPeriod());
        state.transactions.unshift(newTx);
        chatInput.value = '';
        overrideTagSelect.value = 'auto';
        markDataModified();
        updateChatPreview(false);
        renderAll();
        savedEntryToast(newTx, parsed.tag, learned, chosenTag, chosenCurrency);
      });

