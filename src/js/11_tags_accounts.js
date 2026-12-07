      // --- 🏷️ TAGS MANAGEMENT ---
      function renderTags() {
        tagListContainer.innerHTML = state.tags.map(tag => {
          const isDefaultOther = tag.id === 'other';
          const countsInLiving = tagCountsInLiving(tag.id);
          const kwText = tag.keywords && tag.keywords.length > 0
            ? ((kws => kws.length ? ` (${kws.slice(0, 2).join(', ')}${kws.length > 2 ? '...' : ''})` : '')(!isEn() ? tag.keywords : ((en => en.length ? en : tag.keywords.filter(k => !/[ก-๛]/.test(k)))((EN_WORDS_V9[tag.id] || []).filter(k => tag.keywords.includes(k))))))
            : '';
          return `
            <span class="bg-neutral-100 border border-neutral-200 px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700">
              <span class="w-2.5 h-2.5 rounded-full inline-block shrink-0" style="background:${escapeHtml(tag.color)}"></span>
              <span>${escapeHtml(tag.name)}<small class="text-neutral-500 font-normal ml-0.5">${escapeHtml(kwText)}</small></span>
              ${(tag.type !== 'income' && tag.id !== 'savings') ? `<button type="button" class="text-xs font-bold px-1.5 py-0.5 rounded-full border cursor-pointer ${countsInLiving ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-neutral-100 border-neutral-300 text-neutral-500'}" data-toggle-living="${escapeHtml(tag.id)}" title="นับรวมในงบกิน" aria-label="สลับการนับรวมในงบกิน">🍽️${countsInLiving ? '✓' : '✗'}</button>` : ''}
              ${!isDefaultOther ? `<button type="button" class="text-neutral-500 hover:text-rose-600 font-bold ml-1 leading-none cursor-pointer" data-remove-tag="${escapeHtml(tag.id)}" aria-label="ลบหมวดหมู่">×</button>` : ''}
            </span>
          `;
        }).join('');

        tagListContainer.querySelectorAll('[data-remove-tag]').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-remove-tag');
            state.tags = state.tags.filter(t => t.id !== id);
            if (state.tagFilter === id) state.tagFilter = 'all';
            saveState();
            renderTags();
            updateChatPreview(false);
            renderAnalyticsAndTable();
          });
        });

        tagListContainer.querySelectorAll('[data-toggle-living]').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-toggle-living');
            const tag = state.tags.find(t => t.id === id);
            if (!tag) return;
            tag.inLiving = !tagCountsInLiving(id);
            saveState();
            renderTags();
            renderBudgetSection();
            triggerToast(tag.inLiving ? `นับ "${tag.name}" ในงบกินแล้ว` : `ไม่นับ "${tag.name}" ในงบกินแล้ว`, '🍽️');
          });
        });

        const currentOverride = overrideTagSelect.value;
        overrideTagSelect.innerHTML = `<option value="auto">✨ แยกหมวดอัตโนมัติ</option>
          <option value="transfer">🔄 โอนเงินข้ามบัญชี</option>` +
          state.tags.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)} (${t.type === 'income' ? 'รับ' : 'จ่าย'})</option>`).join('');
        if ([...overrideTagSelect.options].some(o => o.value === currentOverride)) {
          overrideTagSelect.value = currentOverride;
        }

        filterTagSelect.innerHTML = `<option value="all">ทุกหมวดหมู่</option>` +
          state.tags.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join('');
        filterTagSelect.value = state.tags.some(t => t.id === state.tagFilter) ? state.tagFilter : 'all';
      }

      addTagForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = newTagName.value.trim();
        if (!name) {
          newTagName.focus();
          return;
        }

        const keywords = newTagKeywords.value
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);

        state.tags.push({
          id: 'tag_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          name,
          type: newTagType.value === 'income' ? 'income' : 'expense',
          color: newTagColor.value || '#C59B47',
          keywords
        });

        newTagName.value = '';
        newTagKeywords.value = '';
        saveState();
        renderTags();
        updateChatPreview(false);
        triggerToast('เพิ่มหมวดหมู่ใหม่สำเร็จ');
      });

      // Keywords Auto-Sync & Retroactive Fix
      function mergeKeywordsIntoTags(newTagsList, silent) {
        if (!Array.isArray(newTagsList)) return 0;
        let mergedCount = 0;
        const otherIdx = state.tags.findIndex(t => t.id === 'other');

        newTagsList.forEach(incoming => {
          if (!incoming || !incoming.name) return;
          let existing = state.tags.find(
            t => (incoming.id && t.id === incoming.id) || t.name.toLowerCase() === String(incoming.name).toLowerCase()
          );
          if (existing) {
            if (!Array.isArray(existing.keywords)) existing.keywords = [];
            if (Array.isArray(incoming.keywords)) {
              const lowerSet = new Set(existing.keywords.map(k => String(k).toLowerCase()));
              incoming.keywords.forEach(kw => {
                const cleanKw = String(kw || '').trim();
                if (cleanKw && !lowerSet.has(cleanKw.toLowerCase())) {
                  existing.keywords.push(cleanKw);
                  lowerSet.add(cleanKw.toLowerCase());
                  mergedCount++;
                }
              });
            }
          } else {
            const newTagObj = {
              id: incoming.id || ('tag_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5)),
              name: String(incoming.name).trim(),
              type: incoming.type === 'income' ? 'income' : 'expense',
              color: incoming.color || '#C59B47',
              keywords: Array.isArray(incoming.keywords)
                ? incoming.keywords.map(k => String(k || '').trim()).filter(Boolean)
                : []
            };
            if (otherIdx >= 0 && newTagObj.id !== 'other') {
              state.tags.splice(state.tags.length - 1, 0, newTagObj);
            } else {
              state.tags.push(newTagObj);
            }
            mergedCount += Math.max(1, newTagObj.keywords.length);
          }
        });

        if (mergedCount > 0 || !silent) {
          saveState();
          renderTags();
          updateChatPreview(false);
        }
        return mergedCount;
      }

      // Runs once per data version (not on every launch), so removing a keyword or a default tag sticks.
      function runStartupMigrations() {
        // 1.46, on every load (also after a restore): an entry in an income category (e.g. เงินเดือนและรายรับ)
        // that was saved as รายจ่าย because the type was not changed becomes รายรับ. Saved with the next change.
        state.transactions.forEach(t => {
          if (t.type !== 'expense' || !t.tagId || t.tagId === 'savings') return;
          const tag = state.tags.find(x => x.id === t.tagId);
          if (tag && tag.type === 'income') t.type = 'income';
        });

        const fromVersion = Number(state.schemaVersion) || 0;
        if (fromVersion >= SCHEMA_VERSION) return;

        if (fromVersion < 6) {
        mergeKeywordsIntoTags(DEFAULT_TAGS, true);

        state.transactions.forEach(t => {
          // Currency typed inside the note (USD / $ / ดอลลาร์) but saved as THB
          if (normalizeCurrencyCode(t.currency) === 'THB' && /(?:^|[^a-zA-Z])(?:USD|\$|ดอลลาร์)(?:$|[^a-zA-Z])/i.test(t.note)) {
            t.currency = 'USD';
            t.note = t.note.replace(/(?:USD|\$|ดอลลาร์)/gi, '').replace(/\s+/g, ' ').trim();
          }

          // Fuel that was classified as food
          if (t.note && /น้ำมัน|เติมน้ำมัน|ค่าน้ำมัน/i.test(t.note) && t.tagId === 'food') {
            const transportTag = state.tags.find(tag => tag.id === 'transport');
            if (transportTag) {
              t.tagId = transportTag.id;
              t.tagName = transportTag.name;
              t.tagColor = transportTag.color;
            }
          }

          // Uncategorised items that the current keywords can now classify
          if (t.tagId === 'other' && t.type !== 'transfer') {
            const parsed = parseChatMessage(`${t.note} ${t.amount}`);
            if (parsed && parsed.tag && parsed.tag.id !== 'other') {
              t.tagId = parsed.tag.id;
              t.tagName = parsed.tag.name;
              t.tagColor = parsed.tag.color;
            }
          }
        });
        }
        // v7 (multi-goals) is handled while loading: see migrateSingleGoalToGoals()

        if (fromVersion < 9) {
          // v9: English words for the built-in categories (a word already used somewhere stays where it is)
          const used = new Set();
          state.tags.forEach(t => (Array.isArray(t.keywords) ? t.keywords : []).forEach(k => used.add(String(k).toLowerCase())));
          Object.keys(EN_WORDS_V9).forEach(id => {
            const tag = state.tags.find(t => t.id === id);
            if (!tag) return;
            if (!Array.isArray(tag.keywords)) tag.keywords = [];
            EN_WORDS_V9[id].forEach(k => { if (!used.has(k)) { tag.keywords.push(k); used.add(k); } });
          });
        }

        if (fromVersion < 8) {
          // v8: everyday food words for people who already use the app (a word the user moved elsewhere stays there)
          const food = state.tags.find(t => t.id === 'food');
          if (food) {
            if (!Array.isArray(food.keywords)) food.keywords = [];
            const used = new Set();
            state.tags.forEach(t => (Array.isArray(t.keywords) ? t.keywords : []).forEach(k => used.add(String(k).toLowerCase())));
            FOOD_WORDS_V8.forEach(k => { if (!used.has(k)) { food.keywords.push(k); used.add(k); } });
          }
        }

        state.schemaVersion = SCHEMA_VERSION;
        saveState();
      }

      // --- 💼 MULTI-ACCOUNT ENGINE ---
      function renderAccounts() {
        renderCurrencyOptions();
        const currentSelectedAcc = transactionAccountSelect.value;
        transactionAccountSelect.innerHTML = state.accounts.map(acc => `
          <option value="${escapeHtml(acc.id)}">${escapeHtml(acc.name)} (${escapeHtml(acc.currency)})</option>
        `).join('');
        if ([...transactionAccountSelect.options].some(o => o.value === currentSelectedAcc)) {
          transactionAccountSelect.value = currentSelectedAcc;
        }

        const currentToAcc = transactionToAccountSelect.value;
        transactionToAccountSelect.innerHTML = state.accounts.map(acc => `
          <option value="${escapeHtml(acc.id)}">${escapeHtml(acc.name)} (${escapeHtml(acc.currency)})</option>
        `).join('');
        if ([...transactionToAccountSelect.options].some(o => o.value === currentToAcc)) {
          transactionToAccountSelect.value = currentToAcc;
        }

        filterAccountSelect.innerHTML = `<option value="all">ทุกกระเป๋าเงิน</option>` + state.accounts.map(acc => `
          <option value="${escapeHtml(acc.id)}">${escapeHtml(acc.name)}</option>
        `).join('');
        filterAccountSelect.value = state.accounts.some(a => a.id === state.accountFilter) ? state.accountFilter : 'all';

        statsAccountSelect.innerHTML = `<option value="all">🌐 ทุกกระเป๋าเงิน (ภาพรวมสุทธิ)</option>` + state.accounts.map(acc => `
          <option value="${escapeHtml(acc.id)}">${escapeHtml(acc.name)} (${escapeHtml(acc.currency)})</option>
        `).join('');

        newRecurringAccount.innerHTML = state.accounts.map(acc => `
          <option value="${escapeHtml(acc.id)}">${escapeHtml(acc.name)}</option>
        `).join('');

        accountListContainer.innerHTML = state.accounts.map(acc => `
          <span class="bg-gold-tint border border-gold-border px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-gold-deep">
            <span class="w-2 h-2 rounded-full bg-gold-deep inline-block"></span>
            <span><strong>${escapeHtml(acc.name)}</strong> (${escapeHtml(acc.currency)})</span>
            ${state.accounts.length > 1 ? `<button type="button" class="text-gold-deep hover:text-rose-600 font-bold ml-1 leading-none cursor-pointer" data-remove-account="${escapeHtml(acc.id)}" aria-label="ลบบัญชี">×</button>` : ''}
          </span>
        `).join('');

        accountListContainer.querySelectorAll('[data-remove-account]').forEach(btn => {
          btn.addEventListener('click', () => {
            if (state.accounts.length <= 1) return;
            const id = btn.getAttribute('data-remove-account');
            const usedBy = state.transactions.filter(t => t.accountId === id || t.toAccountId === id).length;
            if (usedBy > 0) {
              triggerToast(`ลบไม่ได้: กระเป๋านี้มี ${usedBy} รายการ`, '⚠️');
              return;
            }
            state.accounts = state.accounts.filter(acc => acc.id !== id);
            state.recurring.forEach(r => { if (r.accountId === id) r.accountId = state.accounts[0].id; });
            if (state.accountFilter === id) state.accountFilter = 'all';
            saveState();
            renderAccounts();
            transactionCurrencySelect.value = getSelectedAccountDefaultCurrency();
            renderAll();
          });
        });
      }

      addAccountForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = newAccountName.value.trim();
        if (!name) {
          newAccountName.focus();
          return;
        }

        state.accounts.push({
          id: 'acc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          name,
          currency: normalizeCurrencyCode(newAccountCurrency.value)
        });

        newAccountName.value = '';
        saveState();
        renderAccounts();
        renderAll();
        triggerToast('เพิ่มกระเป๋าเงินสำเร็จ');
      });

      // --- 💱 CURRENCY OPTIONS, SETTINGS AND GUARDS ---
      function fillCurrencySelect(sel, extra) {
        if (!sel) return;
        const current = sel.value;
        const list = enabledCurrencies().slice();
        (extra || []).forEach(c => { const code = normalizeCurrencyCode(c); if (!list.includes(code)) list.push(code); });
        sel.innerHTML = list.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(currencyLabel(c))}</option>`).join('');
        if (list.includes(current)) sel.value = current;
      }

      function renderCurrencyOptions() {
        fillCurrencySelect(document.getElementById('transactionCurrencySelect'), state.accounts.map(a => a.currency));
        fillCurrencySelect(document.getElementById('newAccountCurrency'));
        fillCurrencySelect(document.getElementById('wizardCurrencySelect'));
        const filterSel = document.getElementById('filterCurrencySelect');
        if (filterSel) {
          const list = enabledCurrencies();
          const show = list.length > 1;
          filterSel.innerHTML = '<option value="all">ทุกสกุลเงิน</option>' + list.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(currencyLabel(c))}</option>`).join('');
          if (!list.includes(state.currencyFilter)) state.currencyFilter = 'all';
          filterSel.value = state.currencyFilter || 'all';
          filterSel.style.display = show ? '' : 'none';
        }
      }

      function warnDisabledCurrency(code) {
        triggerToast(`สกุลเงิน ${code} ยังไม่ได้เปิดใช้ เพิ่มได้ที่ ตั้งค่า → สกุลเงิน`, '⚠️', {
          label: 'ไปตั้งค่า',
          duration: 7000,
          onClick: () => openSettingsSection('currency')
        });
      }

      function currencyUsage(code) {
        return {
          tx: state.transactions.filter(t => normalizeCurrencyCode(t.currency) === code).length,
          acc: state.accounts.filter(a => normalizeCurrencyCode(a.currency) === code).length
        };
      }

      function currencyTypingHint(code) {
        const info = currencyInfo(code);
        const examples = ['50 ' + code];
        if (info.symbol && info.symbol !== code && !/^[A-Za-z]+$/.test(info.symbol)) examples.push(info.symbol + '50');
        const thaiWord = (info.words || []).find(w => !/^[a-z]+$/.test(w));
        if (thaiWord) examples.push('50 ' + thaiWord);
        return examples.join(' • ');
      }

      function renderCurrencyUI() {
        const listEl = document.getElementById('currencyList');
        if (!listEl) return;
        listEl.innerHTML = enabledCurrencies().map(code => {
          const u = currencyUsage(code);
          const base = code === 'THB';
          return `
            <div class="bg-white border border-neutral-200 rounded-2xl p-3 flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="text-sm font-bold text-obsidian break-words">${escapeHtml(currencyLabel(code))}${base ? ' <span class="text-xs font-semibold text-gold-deep">• สกุลหลัก</span>' : ''}</p>
                <p class="text-xs text-neutral-600 break-words">พิมพ์ได้: ${escapeHtml(currencyTypingHint(code))}</p>
                <p class="text-xs text-neutral-600">ใช้อยู่ ${u.tx} รายการ • ${u.acc} กระเป๋า</p>
              </div>
              ${base ? '' : `<button type="button" data-remove-currency="${escapeHtml(code)}" aria-label="ลบสกุลเงิน ${escapeHtml(code)}" class="bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl text-sm font-bold px-3 cursor-pointer shrink-0">ลบ</button>`}
            </div>`;
        }).join('');

        const sel = document.getElementById('newCurrencySelect');
        if (sel) {
          const current = sel.value;
          const available = Object.keys(getCurrencyCatalog()).filter(c => !isCurrencyEnabled(c));
          sel.innerHTML = available.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(currencyLabel(c))}</option>`).join('') +
            '<option value="OTHER">อื่น ๆ (พิมพ์รหัส 3 ตัวอักษรเอง)</option>';
          if ([...sel.options].some(o => o.value === current)) sel.value = current;
          const group = document.getElementById('newCurrencyCustomGroup');
          if (group) group.style.display = sel.value === 'OTHER' ? 'block' : 'none';
        }
      }

      const currencyListEl = document.getElementById('currencyList');
      if (currencyListEl) {
        currencyListEl.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-remove-currency]');
          if (!btn) return;
          const code = btn.getAttribute('data-remove-currency');
          if (code === 'THB') return;
          const u = currencyUsage(code);
          if (u.tx > 0 || u.acc > 0) {
            triggerToast(`ลบ ${code} ไม่ได้: ยังใช้อยู่ ${u.tx} รายการ และ ${u.acc} กระเป๋า`, '⚠️', { duration: 6000 });
            return;
          }
          state.currencies = enabledCurrencies().filter(c => c !== code);
          if (state.chartCurrency === code) state.chartCurrency = 'THB';
          if (state.currencyFilter === code) state.currencyFilter = 'all';
          markDataModified();
          renderAll();
          triggerToast(`ลบสกุลเงิน ${code} แล้ว`, '🗑️');
        });
      }

      const newCurrencySelectEl = document.getElementById('newCurrencySelect');
      if (newCurrencySelectEl) {
        newCurrencySelectEl.addEventListener('change', () => {
          const group = document.getElementById('newCurrencyCustomGroup');
          if (group) group.style.display = newCurrencySelectEl.value === 'OTHER' ? 'block' : 'none';
        });
      }

      const addCurrencyFormEl = document.getElementById('addCurrencyForm');
      if (addCurrencyFormEl) {
        addCurrencyFormEl.addEventListener('submit', (e) => {
          e.preventDefault();
          const sel = document.getElementById('newCurrencySelect');
          const customInput = document.getElementById('newCurrencyCustomCode');
          const raw = sel && sel.value === 'OTHER' ? (customInput ? customInput.value : '') : (sel ? sel.value : '');
          const code = String(raw || '').trim().toUpperCase();
          if (!/^[A-Z]{3}$/.test(code)) {
            triggerToast('กรอกรหัสสกุลเงิน 3 ตัวอักษร เช่น NZD', '⚠️');
            return;
          }
          if (!isKnownCurrencyCode(code)) {
            triggerToast(`ไม่รู้จักรหัสสกุลเงิน ${code}`, '⚠️');
            return;
          }
          if (isCurrencyEnabled(code)) {
            triggerToast(`${code} เปิดใช้อยู่แล้ว`, 'ℹ️');
            return;
          }
          if (enabledCurrencies().length >= 20) {
            triggerToast('เพิ่มสกุลเงินได้สูงสุด 20 สกุล', '⚠️');
            return;
          }
          state.currencies = enabledCurrencies().concat([code]);
          if (customInput) customInput.value = '';
          markDataModified();
          renderAll();
          triggerToast(`เพิ่ม ${code} แล้ว พิมพ์ได้ เช่น "ราเมง ${currencyTypingHint(code).split(' • ').pop()}"`, '💱', { duration: 6000 });
        });
      }

