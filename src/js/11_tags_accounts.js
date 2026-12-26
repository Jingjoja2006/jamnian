      // --- 🏷️ TAGS MANAGEMENT ---
      var expandedTagId = ''; // 1.65: the category row that is open (full name and words)
      function renderTags() {
        tagListContainer.innerHTML = state.tags.map(tag => {
          const isDefaultOther = tag.id === 'other';
          const countsInLiving = tagCountsInLiving(tag.id);
          const kws = tag.keywords && tag.keywords.length > 0
            ? (!isEn() ? tag.keywords : ((en => en.length ? en : tag.keywords.filter(k => !/[ก-๛]/.test(k)))((EN_WORDS_V9[tag.id] || []).filter(k => tag.keywords.includes(k)))))
            : [];
          const kwText = kws.length ? kws.slice(0, 3).join(', ') + (kws.length > 3 ? '…' : '') : '';
          // 1.65: every category is ONE line (never wraps): dot, name + words (cut with …), "ไลฟ์สไตล์" switch, delete.
          // Tapping the name opens that row in place; 1.66: it shows the full name only (the words stay short).
          const hasSwitch = tag.type !== 'income' && tag.id !== 'savings';
          const id = escapeHtml(tag.id);
          const open = expandedTagId === tag.id;
          return `
            <div class="tag-row flex flex-nowrap items-center gap-x-2 border rounded-2xl pl-3 pr-1.5 py-2 ${open ? 'tag-row-open' : 'bg-white border-neutral-200'}" data-tag-row="${id}">
              <span class="w-3 h-3 rounded-full inline-block shrink-0" style="background:${escapeHtml(tag.color)}" aria-hidden="true"></span>
              <button type="button" class="tag-name-btn min-w-0 flex-1 text-left cursor-pointer" data-tag-toggle="${id}" aria-expanded="${open ? 'true' : 'false'}">
                <span class="tag-name block text-sm font-bold text-obsidian truncate">${escapeHtml(tag.name)}</span>
                ${kwText ? `<span class="tag-kw block text-xs text-neutral-500 truncate">${escapeHtml(kwText)}</span>` : ''}
                ${tag.type === 'income' ? `<span class="block text-xs text-emerald-700 font-semibold">${tr('รายรับ', 'Income')}</span>` : ''}
              </button>
              ${hasSwitch ? `<label class="flex flex-nowrap items-center gap-1.5 shrink-0 cursor-pointer select-none">
                <span class="tag-live-word text-xs font-bold text-neutral-700 whitespace-nowrap">${tr('ไลฟ์สไตล์', 'Lifestyle')}</span>
                <input type="checkbox" class="sr-only peer" data-toggle-living="${id}" ${countsInLiving ? 'checked' : ''} aria-label="${escapeHtml(tr('นับ "' + tag.name + '" เป็นไลฟ์สไตล์', 'Count "' + catNameOut(tag.name) + '" as lifestyle'))}">
                <span class="jn-switch" aria-hidden="true"></span>
              </label>` : ''}
              ${!isDefaultOther ? `<button type="button" class="shrink-0 w-10 h-10 rounded-xl text-neutral-500 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer" data-remove-tag="${id}" aria-label="${escapeHtml(tr('ลบหมวดหมู่ ' + tag.name, 'Delete category ' + catNameOut(tag.name)))}">🗑️</button>` : '<span class="w-10 shrink-0" aria-hidden="true"></span>'}
            </div>
          `;
        }).join('');

        tagListContainer.querySelectorAll('[data-tag-toggle]').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-tag-toggle');
            expandedTagId = expandedTagId === id ? '' : id;
            tagListContainer.querySelectorAll('[data-tag-row]').forEach(row => {
              const open = row.getAttribute('data-tag-row') === expandedTagId;
              row.classList.toggle('tag-row-open', open);
              row.classList.toggle('bg-white', !open);
              row.classList.toggle('border-neutral-200', !open);
              const t = row.querySelector('[data-tag-toggle]');
              if (t) t.setAttribute('aria-expanded', open ? 'true' : 'false');
            });
          });
        });

        // 1.55: deleting asks first, like every other list in the app
        tagListContainer.querySelectorAll('[data-remove-tag]').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-remove-tag');
            const tag = state.tags.find(t => t.id === id);
            if (!tag) return;
            const used = state.transactions.filter(t => t.tagId === id).length;
            openActionConfirm({
              title: tr('ลบหมวดหมู่นี้ใช่หรือไม่?', 'Delete this category?'),
              lines: [tag.name].concat(used ? [tr('มี ' + used + ' รายการที่ใช้หมวดนี้อยู่', used + (used === 1 ? ' entry uses' : ' entries use') + ' this category')] : []),
              tone: 'danger', confirmLabel: tr('ลบ', 'Delete'),
              onConfirm: () => {
                state.tags = state.tags.filter(t => t.id !== id);
                if (state.tagFilter === id) state.tagFilter = 'all';
                saveState();
                renderTags();
                updateChatPreview(false);
                renderAnalyticsAndTable();
                triggerToast(tr('ลบหมวดหมู่ "' + tag.name + '" แล้ว', 'Category "' + tag.name + '" deleted'), '🗑️');
              }
            });
          });
        });

        tagListContainer.querySelectorAll('[data-toggle-living]').forEach(input => {
          input.addEventListener('change', () => {
            const id = input.getAttribute('data-toggle-living');
            const tag = state.tags.find(t => t.id === id);
            if (!tag) return;
            tag.inLiving = !!input.checked;
            saveState();
            renderTags();
            renderBudgetSection();
            triggerToast(tag.inLiving ? tr(`นับ "${tag.name}" เป็นไลฟ์สไตล์แล้ว`, `"${tag.name}" now counts as lifestyle`) : tr(`ไม่นับ "${tag.name}" เป็นไลฟ์สไตล์แล้ว`, `"${tag.name}" no longer counts as lifestyle`), '🎨');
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

        const isIncome = newTagType.value === 'income';
        const livingEl = document.getElementById('newTagLiving');
        const newTag = {
          id: 'tag_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          name,
          type: isIncome ? 'income' : 'expense',
          color: safeColor(newTagColor.value, '#C59B47'),
          keywords
        };
        if (!isIncome && livingEl) newTag.inLiving = !!livingEl.checked; // 1.55: chosen in the form
        state.tags.push(newTag);

        newTagName.value = '';
        newTagKeywords.value = '';
        if (livingEl) livingEl.checked = true;
        saveState();
        renderTags();
        updateChatPreview(false);
        triggerToast('เพิ่มหมวดหมู่ใหม่สำเร็จ');
      });
      // 1.55: the "ไลฟ์สไตล์" switch in the form is only for expense categories
      function syncNewTagLiving() {
        const g = document.getElementById('newTagLivingGroup');
        if (g) g.style.display = newTagType.value === 'income' ? 'none' : '';
      }
      newTagType.addEventListener('change', syncNewTagLiving);
      syncNewTagLiving();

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
              color: safeColor(incoming.color, '#C59B47'), // 1.57: same colour check as everywhere else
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

        // 1.61, on every load (idempotent): the built-in category "บันเทิงและไลฟ์สไตล์" is now "บันเทิงและงานอดิเรก"
        // (the word ไลฟ์สไตล์ is the name of the budget box). A name the user chose is left alone. Saved with the next change.
        const OLD_ENT_NAME = 'บันเทิงและไลฟ์สไตล์', NEW_ENT_NAME = 'บันเทิงและงานอดิเรก';
        state.tags.forEach(tag => { if (tag && tag.id === 'entertainment' && tag.name === OLD_ENT_NAME) tag.name = NEW_ENT_NAME; });
        state.transactions.forEach(t => { if (t && t.tagId === 'entertainment' && t.tagName === OLD_ENT_NAME) t.tagName = NEW_ENT_NAME; });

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

        // 2.0: each wallet shows its type (💵 spending / 🐷 savings); tapping the type changes it
        accountListContainer.innerHTML = state.accounts.map(acc => {
          const sav = acc.kind === 'savings';
          return `
          <span class="bg-gold-tint border border-gold-border px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-gold-deep">
            <button type="button" class="acc-kind-btn inline-flex items-center gap-1 min-h-[32px] cursor-pointer" data-account-kind="${escapeHtml(acc.id)}" aria-label="${escapeHtml(tr('เปลี่ยนประเภทบัญชี', 'Change account type'))}">
              <span aria-hidden="true">${sav ? '🐷' : '💵'}</span>
              <span><strong>${escapeHtml(acc.name)}</strong> (${escapeHtml(acc.currency)}) • ${escapeHtml(sav ? tr('เงินออม', 'Savings') : tr('ใช้จ่าย', 'Spending'))}</span>
            </button>
            ${state.accounts.length > 1 ? `<button type="button" class="text-gold-deep hover:text-rose-600 font-bold ml-1 leading-none cursor-pointer" data-remove-account="${escapeHtml(acc.id)}" aria-label="ลบบัญชี">×</button>` : ''}
          </span>`;
        }).join('');

        accountListContainer.querySelectorAll('[data-account-kind]').forEach(btn => {
          btn.addEventListener('click', () => {
            const acc = state.accounts.find(a => a.id === btn.getAttribute('data-account-kind'));
            if (!acc) return;
            const toSav = acc.kind !== 'savings';
            if (toSav && state.accounts.filter(a => a.kind !== 'savings').length <= 1) {
              triggerToast(tr('ต้องมีบัญชีใช้จ่ายอย่างน้อย 1 บัญชี', 'Keep at least one spending account'), '⚠️');
              return;
            }
            openActionConfirm({
              icon: toSav ? '🐷' : '💵',
              title: toSav ? tr('เปลี่ยนเป็นบัญชีเงินออม?', 'Make this a savings account?') : tr('เปลี่ยนเป็นบัญชีใช้จ่าย?', 'Make this a spending account?'),
              lines: [walletNameOut(acc.name) + ' (' + acc.currency + ')', toSav
                ? tr('เงินในบัญชีนี้จะไม่นับเป็น "เงินเหลือ" ของรอบเงินเดือน • โอนเข้า = ออมเงิน • โอนออกมาใช้ = ถอนเงินออม', 'Money here is not counted as "money left" of the pay cycle • moving money in = saving • taking it out = using savings')
                : tr('รายการในบัญชีนี้จะนับในการ์ดเงินเดือนและงบไลฟ์สไตล์เหมือนบัญชีทั่วไป', 'Entries here count on the salary card and the lifestyle budget again')],
              confirmLabel: toSav ? tr('เป็นบัญชีเงินออม', 'Savings account') : tr('เป็นบัญชีใช้จ่าย', 'Spending account'),
              onConfirm: () => {
                acc.kind = toSav ? 'savings' : 'spend';
                saveState();
                renderAccounts();
                renderAll();
                triggerToast(toSav ? tr('เป็นบัญชีเงินออมแล้ว', 'Now a savings account') : tr('เป็นบัญชีใช้จ่ายแล้ว', 'Now a spending account'), toSav ? '🐷' : '💵');
              }
            });
          });
        });

        accountListContainer.querySelectorAll('[data-remove-account]').forEach(btn => {
          btn.addEventListener('click', () => {
            if (state.accounts.length <= 1) return;
            const id = btn.getAttribute('data-remove-account');
            const usedBy = state.transactions.filter(t => t.accountId === id || t.toAccountId === id).length;
            if (usedBy > 0) {
              triggerToast(`ลบไม่ได้: กระเป๋านี้มี ${usedBy} รายการ`, '⚠️');
              return;
            }
            // 1.70: ask first, as for categories and bills
            const acc = state.accounts.find(a => a.id === id);
            if (!acc) return;
            const other = state.accounts.find(a => a.id !== id);
            const billsHere = state.recurring.filter(r => r.accountId === id).length;
            openActionConfirm({
              tone: 'danger',
              icon: '🗑️',
              title: tr('ลบกระเป๋าเงินนี้ใช่หรือไม่?', 'Delete this wallet?'),
              lines: [walletNameOut(acc.name) + ' (' + acc.currency + ')', tr('ยังไม่มีรายการในกระเป๋านี้ ลบแล้วสร้างใหม่ได้ทุกเมื่อ', 'It has no entries. You can add it again any time')]
                .concat(billsHere > 0 && other ? [tr('บิลรายเดือนที่ตัดจากกระเป๋านี้จะย้ายไปตัดจาก', 'Monthly bills from this wallet will be paid from') + ' ' + walletNameOut(other.name)] : []),
              confirmLabel: tr('ลบกระเป๋า', 'Delete wallet'),
              onConfirm: () => {
                if (!state.accounts.some(a => a.id === id) || state.accounts.length <= 1) return;
                state.accounts = state.accounts.filter(a => a.id !== id);
                state.recurring.forEach(r => { if (r.accountId === id) r.accountId = state.accounts[0].id; });
                if (state.accountFilter === id) state.accountFilter = 'all';
                saveState();
                renderAccounts();
                transactionCurrencySelect.value = getSelectedAccountDefaultCurrency();
                renderAll();
              }
            });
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

        const kindSel = document.getElementById('newAccountKind');
        state.accounts.push({
          id: 'acc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          name,
          currency: normalizeCurrencyCode(newAccountCurrency.value),
          kind: kindSel && kindSel.value === 'savings' ? 'savings' : 'spend'
        });

        newAccountName.value = '';
        if (kindSel) kindSel.value = 'spend';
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

