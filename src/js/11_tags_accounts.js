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
      var reconcileOpenId = null; // 2.0: the wallet whose "match the bank balance" box is open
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

        // 2.0: one row per wallet: name, type (💵 / 🅿️ / 🐷 / 📈) and the money it had before the first entry.
        // In simple mode only the name shows (type and opening amount are .adv-only).
        const kindOpts = sel => Object.keys(ACCOUNT_KINDS).map(k => `<option value="${k}"${k === sel ? ' selected' : ''}>${ACCOUNT_KINDS[k].icon} ${escapeHtml(tr(ACCOUNT_KINDS[k].th, ACCOUNT_KINDS[k].en))}</option>`).join('');
        accountListContainer.innerHTML = state.accounts.map(acc => `
          <div class="acc-row bg-gold-tint/60 border border-gold-border rounded-2xl p-3 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="min-w-0 flex-1 truncate text-sm font-bold text-obsidian">${accountKindOf(acc.id) !== 'spend' ? ACCOUNT_KINDS[accountKindOf(acc.id)].icon + ' ' : ''}${escapeHtml(acc.name)}</span>
              <span class="shrink-0 text-xs font-semibold text-neutral-600">${escapeHtml(acc.currency)}</span>
              ${state.accounts.length > 1 ? `<button type="button" class="text-gold-deep hover:text-rose-600 font-bold text-lg leading-none px-2 min-h-[36px] cursor-pointer shrink-0" data-remove-account="${escapeHtml(acc.id)}" aria-label="ลบบัญชี">×</button>` : ''}
            </div>
            ${reconcileOpenId === acc.id ? `
            <div class="adv-only bg-white border border-gold-border rounded-xl p-2.5 space-y-2">
              <label class="block text-xs font-bold text-obsidian" for="reconcileInput">${escapeHtml(tr('ยอดจริงในธนาคารตอนนี้', 'Real balance at the bank now'))} (${escapeHtml(tr('ในแอป', 'in the app'))} ${escapeHtml(formatValueByCurrency(accountBalance(acc), acc.currency))})</label>
              <div class="grid grid-cols-2 gap-2">
                <input type="number" id="reconcileInput" class="input min-w-0" step="0.01" inputmode="decimal" placeholder="${escapeHtml(tr('เช่น 1952', 'e.g. 1952'))}">
                <button type="button" data-reconcile-save="${escapeHtml(acc.id)}" class="min-w-0 bg-obsidian text-gold-satin border border-gold/40 text-sm font-bold rounded-xl min-h-[44px] cursor-pointer active:scale-95 transition">${escapeHtml(tr('ปรับยอด', 'Match'))}</button>
              </div>
            </div>` : ''}
            <button type="button" data-reconcile="${escapeHtml(acc.id)}" class="adv-only w-full text-xs font-bold text-gold-deep min-h-[36px] cursor-pointer" aria-expanded="${reconcileOpenId === acc.id}">🏦 ${escapeHtml(reconcileOpenId === acc.id ? tr('ยกเลิก', 'Cancel') : tr('ปรับยอดให้ตรงธนาคาร', 'Match the bank balance'))}</button>
            <div class="adv-only grid grid-cols-2 gap-2">
              <select class="select min-w-0" data-account-kind="${escapeHtml(acc.id)}" aria-label="${escapeHtml(tr('ประเภทบัญชี', 'Account type') + ' ' + acc.name)}">${kindOpts(accountKindOf(acc.id))}</select>
              <input type="number" class="input min-w-0" step="0.01" inputmode="decimal" data-account-opening="${escapeHtml(acc.id)}" value="${Number(acc.opening) ? escapeHtml(String(acc.opening)) : ''}" placeholder="${escapeHtml(tr('ยอดยกมา', 'Opening amount'))}" aria-label="${escapeHtml(tr('ยอดยกมา', 'Opening amount') + ' ' + acc.name)}">
            </div>
          </div>`).join('');

        accountListContainer.querySelectorAll('[data-account-kind]').forEach(sel => {
          sel.addEventListener('change', () => {
            const acc = state.accounts.find(a => a.id === sel.getAttribute('data-account-kind'));
            if (!acc || !ACCOUNT_KINDS[sel.value]) return;
            const before = accountKindOf(acc.id);
            if (before === 'spend' && sel.value !== 'spend' && state.accounts.filter(a => accountKindOf(a.id) === 'spend').length <= 1) {
              sel.value = before;
              triggerToast(tr('ต้องมีบัญชีใช้จ่ายอย่างน้อย 1 บัญชี', 'Keep at least one spending account'), '⚠️');
              return;
            }
            acc.kind = sel.value;
            saveState();
            renderAccounts();
            renderAll();
            triggerToast(ACCOUNT_KINDS[acc.kind].icon + ' ' + walletNameOut(acc.name) + tr(' เป็น', ' is now a ') + tr(ACCOUNT_KINDS[acc.kind].thLong, ACCOUNT_KINDS[acc.kind].enLong.toLowerCase()) + tr('แล้ว • ', ' • ') + accountKindHint(acc.kind), ACCOUNT_KINDS[acc.kind].icon, { duration: 6000 });
          });
        });
        accountListContainer.querySelectorAll('[data-account-opening]').forEach(inp => {
          inp.addEventListener('change', () => {
            const acc = state.accounts.find(a => a.id === inp.getAttribute('data-account-opening'));
            if (!acc) return;
            const v = parseFloat(inp.value);
            if (Number.isFinite(v) && v !== 0) acc.opening = Math.round(Math.max(-1e12, Math.min(1e12, v)) * 100) / 100; else delete acc.opening;
            saveState();
            renderAll();
            triggerToast(tr('บันทึกยอดยกมาแล้ว (ไม่นับเป็นรายรับ)', 'Opening amount saved (not counted as income)'), '💼');
          });
        });
        renderTopupSettings();
        renderNewAccountKindHint();

        // 2.0: "match the bank balance": the user types the real balance, the difference goes into the opening amount
        // (the entries stay as they are; this cycle's income and money left do not change)
        accountListContainer.querySelectorAll('[data-reconcile]').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-reconcile');
            reconcileOpenId = reconcileOpenId === id ? null : id;
            renderAccounts();
            const inp = document.getElementById('reconcileInput'); if (inp) inp.focus();
          });
        });
        accountListContainer.querySelectorAll('[data-reconcile-save]').forEach(btn => {
          btn.addEventListener('click', () => {
            const acc = state.accounts.find(a => a.id === btn.getAttribute('data-reconcile-save'));
            const inp = document.getElementById('reconcileInput');
            const real = inp ? parseFloat(inp.value) : NaN;
            if (!acc || !Number.isFinite(real) || Math.abs(real) > 1e12) { triggerToast(tr('ใส่ยอดจริงในธนาคารก่อน', 'Type the real bank balance first'), '⚠️'); return; }
            const diff = Math.round((real - accountBalance(acc)) * 100) / 100;
            const op = Math.round(((Number(acc.opening) || 0) + diff) * 100) / 100;
            if (op) acc.opening = op; else delete acc.opening;
            reconcileOpenId = null;
            saveState();
            renderAccounts();
            renderAll();
            triggerToast(diff === 0 ? tr('ยอดตรงกับธนาคารอยู่แล้ว', 'Already matches the bank')
              : tr('ปรับยอดแล้ว ', 'Balance matched ') + walletNameOut(acc.name) + ' = ' + formatValueByCurrency(real, acc.currency) + tr(' • ส่วนต่าง ', ' • difference ') + (diff > 0 ? '+' : '−') + formatValueByCurrency(Math.abs(diff), acc.currency) + tr(' ใส่เป็นยอดยกมา (ไม่นับเป็นรายรับ)', ' added to the opening amount (not income)'), '🏦', { duration: 7000 });
          });
        });
        renderTopupSettings();
        renderNewAccountKindHint();

        accountListContainer.querySelectorAll('[data-remove-account]').forEach(btn => {
          btn.addEventListener('click', () => removeWalletFlow(btn.getAttribute('data-remove-account')));
        });
      }

      // ----- 2.0: delete a wallet. With entries in it, the user chooses the wallet they move to; nothing is lost -----
      let walletMoveId = null;
      function walletNeedsSpendLeft(id) {
        // a spending wallet is always kept: deleting the last one is not allowed
        return accountKindOf(id) === 'spend' && state.accounts.filter(a => a.id !== id && accountKindOf(a.id) === 'spend').length === 0;
      }
      function removeWalletFlow(id) {
        if (state.accounts.length <= 1) return;
        const acc = state.accounts.find(a => a.id === id);
        if (!acc) return;
        if (walletNeedsSpendLeft(id)) {
          triggerToast(tr('ต้องเหลือบัญชีใช้จ่ายอย่างน้อย 1 บัญชี เปลี่ยนประเภทของบัญชีอื่นเป็น "ใช้จ่าย" ก่อน แล้วลบอีกครั้ง', 'Keep at least one spending wallet: change another wallet to "Spending" first, then delete this one'), '⚠️', { duration: 7000 });
          return;
        }
        const usedBy = state.transactions.filter(t => t.accountId === id || t.toAccountId === id).length;
        if (usedBy > 0) { openWalletMove(id, usedBy); return; }
        // no entries: ask first (1.70), bills and installments paid from it move to another wallet:
        // 2.0: a spending wallet of the same currency first, then any of the same currency, then any
        const others = state.accounts.filter(a => a.id !== id);
        const sameCur = others.filter(a => normalizeCurrencyCode(a.currency) === normalizeCurrencyCode(acc.currency));
        const other = sameCur.find(a => accountKindOf(a.id) === 'spend') || sameCur[0] || others.find(a => accountKindOf(a.id) === 'spend') || others[0];
        const billsHere = (state.recurring || []).filter(r => r.accountId === id).length + (state.installments || []).filter(i => i.accountId === id).length;
        const op = Number(acc.opening) || 0;
        openActionConfirm({
          tone: 'danger',
          icon: '🗑️',
          title: tr('ลบกระเป๋าเงินนี้ใช่หรือไม่?', 'Delete this wallet?'),
          lines: [walletNameOut(acc.name) + ' (' + acc.currency + ')', tr('ยังไม่มีรายการในกระเป๋านี้ ลบแล้วสร้างใหม่ได้ทุกเมื่อ', 'It has no entries. You can add it again any time')]
            .concat(op ? [tr('ยอดยกมา ', 'Its opening amount ') + formatValueByCurrency(op, acc.currency) + tr(' จะหายไปด้วย', ' goes with it')] : [])
            .concat(billsHere > 0 && other ? [tr('บิลและค่าผ่อนที่ตัดจากกระเป๋านี้จะย้ายไปตัดจาก', 'Bills and installments paid from this wallet will be paid from') + ' ' + walletNameOut(other.name)] : []),
          confirmLabel: tr('ลบกระเป๋า', 'Delete wallet'),
          onConfirm: () => { finishWalletRemoval(id, other ? other.id : null); }
        });
      }
      // takes the wallet out; whatever pointed at it (bills, installments, the top-up button, the filter) goes to toId
      function finishWalletRemoval(id, toId) {
        if (!state.accounts.some(a => a.id === id) || state.accounts.length <= 1) return;
        state.accounts = state.accounts.filter(a => a.id !== id);
        const to = state.accounts.find(a => a.id === toId) || state.accounts[0];
        (state.recurring || []).forEach(r => { if (r.accountId === id) r.accountId = to.id; });
        (state.installments || []).forEach(i => { if (i.accountId === id) i.accountId = to.id; });
        if (state.topup) {
          if (state.topup.from === id) state.topup.from = to.id;
          if (state.topup.to === id) state.topup.to = to.id;
          if (state.topup.from === state.topup.to) state.topup = null;
        }
        if (state.accountFilter === id) state.accountFilter = 'all';
        markDataModified();
        renderAccounts();
        transactionCurrencySelect.value = getSelectedAccountDefaultCurrency();
        renderAll();
      }
      function openWalletMove(id, usedBy) {
        const acc = state.accounts.find(a => a.id === id);
        const m = document.getElementById('walletMoveModal'), body = document.getElementById('walletMoveBody');
        if (!acc || !m || !body) return;
        const cur = normalizeCurrencyCode(acc.currency);
        const targets = state.accounts.filter(a => a.id !== id && normalizeCurrencyCode(a.currency) === cur);
        if (!targets.length) {
          triggerToast(tr(`ไม่มีกระเป๋าสกุล ${cur} อื่นให้ย้ายรายการไป สร้างกระเป๋าสกุล ${cur} อีกใบก่อน แล้วลบอีกครั้ง`, `No other ${cur} wallet to move the entries to. Add another ${cur} wallet first, then delete this one`), '⚠️', { duration: 7000 });
          return;
        }
        walletMoveId = id;
        // the same type first: the entries then count as before
        const first = targets.find(a => accountKindOf(a.id) === accountKindOf(id)) || targets[0];
        body.innerHTML = `
          <h2 id="walletMoveTitle" class="text-lg font-bold text-obsidian">🗑️ ${escapeHtml(tr('ลบกระเป๋า', 'Delete wallet'))} "${escapeHtml(walletNameOut(acc.name))}"</h2>
          <p class="text-sm text-neutral-700 leading-relaxed">${escapeHtml(tr(`กระเป๋านี้มี ${usedBy} รายการ จะให้ย้ายไปที่กระเป๋าไหน? รายการทั้งหมดอยู่ครบ ไม่หาย`, `This wallet has ${usedBy} entries. Which wallet should they move to? Nothing is lost`))}</p>
          <label class="block text-sm font-bold text-obsidian" for="walletMoveTarget">${escapeHtml(tr('ย้ายรายการไปที่', 'Move the entries to'))}</label>
          <select id="walletMoveTarget" class="select">${targets.map(a => `<option value="${escapeHtml(a.id)}"${a.id === first.id ? ' selected' : ''}>${ACCOUNT_KINDS[accountKindOf(a.id)].icon} ${escapeHtml(a.name)} (${escapeHtml(a.currency)})</option>`).join('')}</select>
          <div id="walletMoveNotes" class="space-y-1.5 text-xs text-neutral-700 leading-relaxed"></div>
          <button type="button" id="walletMoveOkBtn" class="w-full bg-rose-600 text-white text-sm font-bold py-3 min-h-[44px] rounded-xl cursor-pointer active:scale-95 transition">${escapeHtml(tr('ย้ายรายการแล้วลบกระเป๋า', 'Move the entries and delete the wallet'))}</button>
          <button type="button" id="walletMoveCancelBtn" class="w-full bg-neutral-100 text-obsidian text-sm font-bold py-3 min-h-[44px] rounded-xl cursor-pointer">${escapeHtml(tr('ยกเลิก', 'Cancel'))}</button>`;
        const notes = () => {
          const toId = document.getElementById('walletMoveTarget').value;
          const to = state.accounts.find(a => a.id === toId);
          const out = [];
          const between = state.transactions.filter(t => (t.accountId === id && t.toAccountId === toId) || (t.accountId === toId && t.toAccountId === id)).length;
          const bills = (state.recurring || []).filter(r => r.accountId === id).length + (state.installments || []).filter(i => i.accountId === id).length;
          const op = Number(acc.opening) || 0;
          if (accountKindOf(id) !== accountKindOf(toId)) out.push('⚠️ ' + tr(`กระเป๋านี้เป็น "${ACCOUNT_KINDS[accountKindOf(id)].th}" แต่ปลายทางเป็น "${ACCOUNT_KINDS[accountKindOf(toId)].th}" รายการที่ย้ายไปจะนับตามประเภทของปลายทาง ตัวเลขรอบนี้อาจเปลี่ยน`, `This wallet is "${ACCOUNT_KINDS[accountKindOf(id)].en}" but the target is "${ACCOUNT_KINDS[accountKindOf(toId)].en}". The entries count by the target's type, so this cycle's figures may change`));
          if (op) out.push('💼 ' + tr('ยอดยกมา ', 'Opening amount ') + formatValueByCurrency(op, acc.currency) + tr(' จะรวมเข้ากับยอดยกมาของปลายทาง ยอดเงินรวมไม่เปลี่ยน', ' is added to the target\'s opening amount, so the total money stays the same'));
          if (bills) out.push('📅 ' + tr(`บิลและค่าผ่อน ${bills} รายการที่ตัดจากกระเป๋านี้ จะตัดจากปลายทางแทน`, `${bills} bills / installments paid from this wallet will be paid from the target`));
          if (between) out.push('🔄 ' + tr(`รายการโอนระหว่างสองกระเป๋านี้ ${between} รายการ จะกลายเป็นโอนในกระเป๋าเดียวกัน (ยอดรวมไม่เปลี่ยน) ลบทิ้งได้ที่หน้ารายการ`, `${between} transfers between these two wallets become transfers inside one wallet (totals do not change). You can delete them in the entries list`));
          document.getElementById('walletMoveNotes').innerHTML = out.map(s => `<p>${escapeHtml(s)}</p>`).join('');
        };
        notes();
        document.getElementById('walletMoveTarget').addEventListener('change', notes);
        document.getElementById('walletMoveCancelBtn').addEventListener('click', closeWalletMove);
        document.getElementById('walletMoveOkBtn').addEventListener('click', () => {
          const toId = document.getElementById('walletMoveTarget').value;
          applyWalletMove(id, toId);
        });
        m.style.display = 'flex';
      }
      function closeWalletMove() {
        const m = document.getElementById('walletMoveModal');
        if (m) m.style.display = 'none';
        walletMoveId = null;
      }
      function applyWalletMove(id, toId) {
        const from = state.accounts.find(a => a.id === id), to = state.accounts.find(a => a.id === toId);
        if (!from || !to || from.id === to.id || normalizeCurrencyCode(from.currency) !== normalizeCurrencyCode(to.currency)) return;
        const n = state.transactions.filter(t => t.accountId === id || t.toAccountId === id).length;
        state.transactions.forEach(t => {
          if (t.accountId === id) { t.accountId = to.id; t.accountName = to.name; }
          if (t.toAccountId === id) { t.toAccountId = to.id; t.toAccountName = to.name; }
        });
        const op = Number(from.opening) || 0;
        if (op) { const sum = Math.round(((Number(to.opening) || 0) + op) * 100) / 100; if (sum) to.opening = sum; else delete to.opening; }
        closeWalletMove();
        finishWalletRemoval(id, to.id);
        triggerToast(tr(`ลบกระเป๋าแล้ว ย้าย ${n} รายการไป ${walletNameOut(to.name)}`, `Wallet deleted. ${n} entries moved to ${walletNameOut(to.name)}`), '🗑️', { duration: 6000 });
      }
      (function wireWalletMove() {
        if (typeof closeOnOutsideTap === 'function') closeOnOutsideTap('walletMoveModal', closeWalletMove);
      })();

      addAccountForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = newAccountName.value.trim();
        if (!name) {
          newAccountName.focus();
          return;
        }

        const kindSel = document.getElementById('newAccountKind');
        const openIn = document.getElementById('newAccountOpening');
        const acc = {
          id: 'acc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          name,
          currency: normalizeCurrencyCode(newAccountCurrency.value),
          kind: kindSel && ACCOUNT_KINDS[kindSel.value] ? kindSel.value : 'spend'
        };
        const op = openIn ? parseFloat(openIn.value) : NaN;
        if (Number.isFinite(op) && op !== 0) acc.opening = Math.round(Math.max(-1e12, Math.min(1e12, op)) * 100) / 100;
        state.accounts.push(acc);

        newAccountName.value = '';
        if (kindSel) kindSel.value = 'spend';
        if (openIn) openIn.value = '';
        renderNewAccountKindHint();
        saveState();
        renderAccounts();
        renderAll();
        triggerToast('เพิ่มกระเป๋าเงินสำเร็จ');
        // 2.0: the second wallet: ask once how the user moves their money (sets the types; can be skipped)
        if (state.accounts.length === 2 && !state.moneyStyleAsked && !state.simpleMode) setTimeout(openMoneyStyle, 400);
      });

      // ----- 2.0: account types: short meaning, the money style helper, the top up button -----
      function accountKindHint(kind) {
        return ({
          spend: tr('รายรับ รายจ่าย และบิลในบัญชีนี้นับในการ์ดเงินเดือนตามปกติ', 'Income, spending and bills here count on the salary card as usual'),
          hold: tr('เงินเดือนที่ย้ายไปพักก่อนใช้ เช่น โอนเก็บไว้แล้วค่อยโอนมาใช้ทีละก้อน • โอนไปมากับบัญชีใช้จ่ายไม่นับอะไร • ยังเป็น "เงินเหลือ" ของรอบนี้', 'Salary parked before you use it, e.g. moved there and then moved back bit by bit • moving money to and from spending accounts changes nothing • it is still "money left" of this cycle'),
          savings: tr('เงินที่กันไว้ไม่ใช้ ไม่นับเป็น "เงินเหลือ" • โอนเข้า = ออมเงิน • โอนออกมาใช้ = ถอนเงินออม', 'Money kept aside, not counted as "money left" • moving money in = saving • taking it out = using savings'),
          invest: tr('เหมือนเงินออม (ไม่นับเป็นเงินเหลือ) แต่แยกยอดให้เห็นเป็น 📈', 'Like savings (not money left), shown on its own as 📈')
        })[kind] || '';
      }
      function renderNewAccountKindHint() {
        const sel = document.getElementById('newAccountKind'), hint = document.getElementById('newAccountKindHint');
        if (sel && hint) hint.textContent = ACCOUNT_KINDS[sel.value] ? ACCOUNT_KINDS[sel.value].icon + ' ' + accountKindHint(sel.value) : '';
      }
      (function wireNewAccountKind() {
        const sel = document.getElementById('newAccountKind');
        if (sel) sel.addEventListener('change', renderNewAccountKindHint);
      })();

      // "which way do you use your money?" 3 ways; each sets the wallets' types
      const MONEY_STYLES = [
        { id: 'one', icon: '💵', th: 'บัญชีเดียว ใช้ทุกอย่าง', en: 'One wallet for everything', thSub: 'ทุกบัญชีเป็นบัญชีใช้จ่าย', enSub: 'Every wallet is a spending one' },
        { id: 'save', icon: '🐷', th: 'บัญชีใช้จ่าย + บัญชีออม', en: 'Spending + savings', thSub: 'บัญชีแรกใช้จ่าย บัญชีใหม่เป็นเงินออม', enSub: 'The first wallet spends, the new one saves' },
        { id: 'hold', icon: '🅿️', th: 'เงินเดือนเข้า → พักไว้ → โอนมาใช้ทีละก้อน', en: 'Salary in → park it → move some to spend', thSub: 'บัญชีแรกใช้จ่าย บัญชีใหม่เป็นบัญชีพักเงิน พร้อมปุ่มเติมเงิน', enSub: 'The first wallet spends, the new one parks money, with a button to top up the first one' }
      ];
      function openMoneyStyle() {
        const m = document.getElementById('moneyStyleModal'), box = document.getElementById('moneyStyleChoices');
        if (!m || !box) return;
        box.innerHTML = MONEY_STYLES.map(s => `<button type="button" data-money-style="${s.id}" class="w-full text-left bg-neutral-50 hover:bg-gold-tint border border-neutral-200 rounded-2xl p-3 cursor-pointer active:scale-[0.98] transition">
            <span class="block text-sm font-bold text-obsidian">${s.icon} ${escapeHtml(tr(s.th, s.en))}</span>
            <span class="block text-xs text-neutral-600 mt-0.5">${escapeHtml(tr(s.thSub, s.enSub))}</span></button>`).join('');
        m.style.display = 'flex';
      }
      function closeMoneyStyle() {
        const m = document.getElementById('moneyStyleModal');
        if (m) m.style.display = 'none';
        if (!state.moneyStyleAsked) { state.moneyStyleAsked = true; saveState(); }
      }
      function applyMoneyStyle(id) {
        const accs = state.accounts;
        if (!accs.length) return;
        const first = accs[0], last = accs.length > 1 ? accs[accs.length - 1] : null;
        if (id === 'one') accs.forEach(a => { a.kind = 'spend'; });
        else if (id === 'save') { first.kind = 'spend'; if (last) last.kind = 'savings'; }
        else if (id === 'hold') {
          first.kind = 'spend';
          if (last) {
            last.kind = 'hold';
            if (!state.topup) state.topup = { from: last.id, to: first.id, amount: 1000 };
          }
        }
        state.moneyStyleAsked = true;
        saveState();
        closeMoneyStyle();
        renderAccounts();
        renderAll();
        triggerToast(tr('ตั้งประเภทบัญชีแล้ว เปลี่ยนเองได้ที่ ตั้งค่า → กระเป๋าเงินและสกุลเงิน', 'Wallet types set. Change them in Settings → Wallets & currencies'), '🧭', { duration: 6000 });
      }
      (function wireMoneyStyle() {
        const box = document.getElementById('moneyStyleChoices');
        if (box) box.addEventListener('click', e => { const b = e.target.closest('[data-money-style]'); if (b) applyMoneyStyle(b.getAttribute('data-money-style')); });
        const skip = document.getElementById('moneyStyleSkipBtn');
        if (skip) skip.addEventListener('click', closeMoneyStyle);
        const open = document.getElementById('moneyStyleOpenBtn');
        if (open) open.addEventListener('click', openMoneyStyle);
        if (typeof closeOnOutsideTap === 'function') closeOnOutsideTap('moneyStyleModal', closeMoneyStyle);
      })();
      window.openMoneyStyle = openMoneyStyle;

      // the top up button: settings (from / to / amount) and the one-tap transfer on Home
      function topupValid() {
        const t = state.topup;
        if (!(t && t.amount > 0 && t.from !== t.to)) return false;
        const f = state.accounts.find(a => a.id === t.from), to = state.accounts.find(a => a.id === t.to);
        // 2.0: a transfer only works between wallets of the same currency
        return !!(f && to && normalizeCurrencyCode(f.currency) === normalizeCurrencyCode(to.currency));
      }
      function renderTopupSettings() {
        const box = document.getElementById('topupSettingsBox');
        const f = document.getElementById('topupFromSelect'), to = document.getElementById('topupToSelect'), amt = document.getElementById('topupAmountInput');
        if (!box || !f || !to || !amt) return;
        box.style.display = state.accounts.length >= 2 ? '' : 'none';
        const opts = state.accounts.map(a => `<option value="${escapeHtml(a.id)}">${ACCOUNT_KINDS[accountKindOf(a.id)].icon} ${escapeHtml(a.name)}</option>`).join('');
        f.innerHTML = opts; to.innerHTML = opts;
        const t = state.topup;
        const hold = state.accounts.find(a => accountKindOf(a.id) === 'hold');
        const spend = state.accounts.find(a => accountKindOf(a.id) === 'spend');
        f.value = t && state.accounts.some(a => a.id === t.from) ? t.from : ((hold || state.accounts[1] || state.accounts[0]).id);
        to.value = t && state.accounts.some(a => a.id === t.to) ? t.to : ((spend || state.accounts[0]).id);
        amt.value = t && t.amount > 0 ? String(t.amount) : '';
      }
      function saveTopupSettings() {
        const f = document.getElementById('topupFromSelect'), to = document.getElementById('topupToSelect'), amt = document.getElementById('topupAmountInput');
        const a = parseFloat(amt.value);
        if (!(a > 0)) { state.topup = null; saveState(); renderAll(); triggerToast(tr('ปิดปุ่มเติมเงินแล้ว', 'Top-up button off'), '🔁'); return; }
        if (f.value === to.value) { triggerToast(tr('เลือกบัญชีต้นทางและปลายทางให้ต่างกัน', 'Choose two different wallets'), '⚠️'); return; }
        const fa = state.accounts.find(a => a.id === f.value), ta = state.accounts.find(a => a.id === to.value);
        if (fa && ta && normalizeCurrencyCode(fa.currency) !== normalizeCurrencyCode(ta.currency)) { triggerToast(tr('เติมเงินได้เฉพาะกระเป๋าสกุลเงินเดียวกัน', 'Top up works only between wallets of the same currency'), '⚠️'); return; }
        state.topup = { from: f.value, to: to.value, amount: Math.round(Math.min(a, 1e9) * 100) / 100 };
        saveState();
        renderAll();
        triggerToast(tr('ตั้งปุ่มเติมเงินแล้ว ดูได้ที่ปุ่มลัดในหน้าแรก', 'Top-up button set: see the shortcuts on Home'), '🔁');
      }
      (function wireTopup() {
        ['topupFromSelect', 'topupToSelect', 'topupAmountInput'].forEach(id => { const el = document.getElementById(id); if (el) el.addEventListener('change', saveTopupSettings); });
      })();
      // one tap on Home: a transfer of the set amount, dated today
      function doTopup() {
        if (!topupValid()) return;
        const t = state.topup;
        const from = state.accounts.find(a => a.id === t.from), to = state.accounts.find(a => a.id === t.to);
        const tx = {
          id: 'tx_top_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          date: todayStr,
          note: tr('เติมเงิน ', 'Top up ') + to.name,
          amount: t.amount,
          tagId: 'transfer',
          tagName: '🔄 โอนเงินข้ามบัญชี',
          tagColor: '#F59E0B',
          type: 'transfer',
          accountId: from.id,
          accountName: from.name,
          toAccountId: to.id,
          toAccountName: to.name,
          currency: normalizeCurrencyCode(from.currency)
        };
        stampNewTx(tx, '');
        state.transactions.unshift(tx);
        markDataModified();
        renderAll();
        triggerToast(tr('เติมเงิน ', 'Topped up ') + walletNameOut(to.name) + ' ' + formatValueByCurrency(t.amount, tx.currency), '🔁');
      }
      window.doTopup = doTopup;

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

