      // --- 🏷️ TAGS MANAGEMENT ---
      var expandedTagId = ''; // 1.65: the category row that is open (full name and words)
      function renderTags() {
        tagListContainer.innerHTML = state.tags.map(tag => {
          const isDefaultOther = tag.id === 'other' || tag.id === 'debt'; // 2.0: "debt" is built in and cannot be deleted
          const countsInLiving = tagCountsInLiving(tag.id);
          const kws = tag.keywords && tag.keywords.length > 0
            ? (!isEn() ? tag.keywords : ((en => en.length ? en : tag.keywords.filter(k => !/[ก-๛]/.test(k)))((EN_WORDS_V9[tag.id] || []).filter(k => tag.keywords.includes(k)))))
            : [];
          const kwText = kws.length ? kws.slice(0, 3).join(', ') + (kws.length > 3 ? '…' : '') : '';
          // 1.65: every category is ONE line (never wraps): dot, name + words (cut with …), "ไลฟ์สไตล์" switch, delete.
          // Tapping the name opens that row in place; 1.66: it shows the full name only (the words stay short).
          const hasSwitch = tag.type !== 'income' && tag.id !== 'savings' && tag.id !== 'debt';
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
            ${hasSwitch ? `<div class="flex items-center gap-2 px-3 pb-1" data-tag-budget-row="${id}" style="${open ? '' : 'display:none'}">
              <label class="text-xs font-bold text-neutral-700 whitespace-nowrap leading-relaxed" for="tagBudget_${id}">${tr('🎯 งบต่อรอบ (บาท)', '🎯 Budget per cycle (THB)')}</label>
              <input type="number" inputmode="decimal" id="tagBudget_${id}" data-tag-budget="${id}" class="input min-h-[44px] flex-1 min-w-0" min="0" max="999999999.99" step="any" value="${Number(tag.budget) > 0 ? Number(tag.budget) : ''}" placeholder="${escapeHtml(tr('ไม่ตั้งงบ', 'No budget'))}">
            </div>` : ''}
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
            tagListContainer.querySelectorAll('[data-tag-budget-row]').forEach(r => { r.style.display = r.getAttribute('data-tag-budget-row') === expandedTagId ? '' : 'none'; });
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

        // 2.0: budget per pay cycle: empty (or 0) = no budget; kept when it is a number above 0 and at most 999,999,999.99
        tagListContainer.querySelectorAll('[data-tag-budget]').forEach(input => {
          input.addEventListener('change', () => {
            const tag = state.tags.find(t => t.id === input.getAttribute('data-tag-budget'));
            if (!tag) return;
            const v = parseFloat(input.value);
            if (input.value.trim() !== '' && (!(v > 0) || v > 999999999.99)) {
              triggerToast(tr('งบต้องมากกว่า 0 และไม่เกิน 999,999,999.99 บาท', 'The budget must be above 0 and at most 999,999,999.99'), '⚠️');
              input.value = Number(tag.budget) > 0 ? tag.budget : '';
              return;
            }
            if (v > 0) tag.budget = Math.round(v * 100) / 100; else delete tag.budget;
            input.value = tag.budget || '';
            saveState();
            renderPlanSummary();
            triggerToast(tag.budget ? tr(`ตั้งงบ "${tag.name}" ${tag.budget} บาทต่อรอบแล้ว`, `Budget for "${catNameOut(tag.name)}" set to ${tag.budget} THB per cycle`) : tr(`ยกเลิกงบของ "${tag.name}" แล้ว`, `Budget of "${catNameOut(tag.name)}" removed`), '🎯');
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
          state.tags.filter(t => t.id !== 'debt').map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)} (${t.type === 'income' ? 'รับ' : 'จ่าย'})</option>`).join('');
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
      // 2.0, on every load (idempotent): the built-in category "🤝 ยืม/คืนเงิน" exists exactly once, just before "อื่นๆ".
      // Data from before it has none; it is also put back if a backup file lacked it. Saved with the next change.
      function ensureDebtTag() {
        const found = state.tags.filter(t => t && t.id === 'debt');
        if (found.length > 1) { const keep = found[0]; state.tags = state.tags.filter(t => t.id !== 'debt' || t === keep); }
        let tag = state.tags.find(t => t.id === 'debt');
        if (!tag) {
          const def = DEFAULT_TAGS.find(t => t.id === 'debt');
          tag = { id: 'debt', name: def.name, type: 'expense', color: def.color, keywords: [] };
          const otherIdx = state.tags.findIndex(t => t.id === 'other');
          if (otherIdx >= 0) state.tags.splice(otherIdx, 0, tag); else state.tags.push(tag);
        }
        tag.type = 'expense'; tag.keywords = [];
        delete tag.budget; delete tag.inLiving;
        return tag;
      }
      function runStartupMigrations() {
        ensureDebtTag();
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
      // 2.0: one small panel per wallet row can be open at a time: { id, kind: 'rename' | 'reconcile' | 'kind' }
      var walletPanel = null;
      var walletReconPick = null; // { id, by }: the card's "type the limit left / the amount owed" choice while its panel is open
      function walletPanelOpen(id, kind) { return !!walletPanel && walletPanel.id === id && walletPanel.kind === kind; }
      function setWalletPanel(id, kind) {
        walletPanel = walletPanelOpen(id, kind) ? null : { id, kind };
        walletReconPick = null;
        renderAccounts();
        const focusId = walletPanel ? ({ rename: 'walletRenameInput', reconcile: 'reconcileInput', card: 'cardLimitInput' })[walletPanel.kind] : '';
        const inp = focusId ? document.getElementById(focusId) : null;
        if (inp) { inp.focus(); if (walletPanel.kind === 'rename' && typeof inp.select === 'function') inp.select(); }
      }
      // 2.0: the wallet picker on the entry card. An ordinary entry is paid from a spending wallet or a credit card
      // (hold / savings / invest wallets are not offered); a transfer may start from any wallet. The select keeps its id.
      // Called by renderAccounts (force) and by updateChatPreview (rebuilds only when the mode, wallets or language changed).
      var entryWalletsKey = '';
      function entryWalletList() {
        const accs = state.accounts || [];
        if (typeof overrideTagSelect !== 'undefined' && overrideTagSelect && overrideTagSelect.value === 'transfer') return accs;
        const pay = accs.filter(a => { const k = accountKindOf(a.id); return k === 'spend' || k === 'credit'; });
        return pay.length ? pay : accs;
      }
      function refreshEntryWallets(force) {
        const sel = document.getElementById('transactionAccountSelect');
        if (!sel || !state || !Array.isArray(state.accounts)) return;
        const isTransfer = typeof overrideTagSelect !== 'undefined' && overrideTagSelect && overrideTagSelect.value === 'transfer';
        const list = entryWalletList();
        const labelTxt = isTransfer ? tr('โอนจาก:', 'Transfer from:') : tr('จ่ายจาก:', 'Pay from:');
        const opts = list.map(acc => {
          const cur = normalizeCurrencyCode(acc.currency);
          return { id: acc.id, text: walletLabel(acc) + (cur && cur !== 'THB' ? ' (' + cur + ')' : '') };
        });
        const key = labelTxt + '|' + opts.map(o => o.id + '=' + o.text).join('|');
        const before = sel.value;
        if (force || key !== entryWalletsKey || !sel.options.length) {
          entryWalletsKey = key;
          sel.innerHTML = opts.map(o => `<option value="${escapeHtml(o.id)}">${escapeHtml(o.text)}</option>`).join('');
          const lab = document.getElementById('accountSelectLabel');
          if (lab) lab.textContent = labelTxt;
          // keep the choice when it is still offered, else the default wallet, else the first offered wallet
          if (before && opts.some(o => o.id === before)) sel.value = before;
          else if (opts.some(o => o.id === defaultAccountId())) sel.value = defaultAccountId();
          else if (opts.length) sel.value = opts[0].id;
          if (sel.value !== before && typeof transactionCurrencySelect !== 'undefined' && transactionCurrencySelect && !userManuallyChangedCurrency) {
            transactionCurrencySelect.value = getSelectedAccountDefaultCurrency();
          }
        }
        const row = document.getElementById('entryWalletRow');
        if (row) row.style.display = opts.length >= 2 ? 'flex' : 'none';
      }
      function renderAccounts() {
        renderCurrencyOptions();
        if (walletPanel && !state.accounts.some(a => a.id === walletPanel.id)) walletPanel = null;
        const defId = defaultAccountId();
        const walletOpts = withCur => state.accounts.map(acc => `
          <option value="${escapeHtml(acc.id)}"${acc.id === defId ? ' selected' : ''}>${escapeHtml(walletNameOut(acc.name))}${withCur ? ' (' + escapeHtml(acc.currency) + ')' : ''}</option>
        `).join('');
        // 2.0: the entry card's "จ่ายจาก" picker (payable wallets; all wallets for a transfer)
        refreshEntryWallets(true);

        const currentToAcc = transactionToAccountSelect.value;
        transactionToAccountSelect.innerHTML = state.accounts.map(acc => `
          <option value="${escapeHtml(acc.id)}">${escapeHtml(walletNameOut(acc.name))} (${escapeHtml(acc.currency)})</option>
        `).join('');
        if ([...transactionToAccountSelect.options].some(o => o.value === currentToAcc)) {
          transactionToAccountSelect.value = currentToAcc;
        }

        filterAccountSelect.innerHTML = `<option value="all">ทุกกระเป๋าเงิน</option>` + state.accounts.map(acc => `
          <option value="${escapeHtml(acc.id)}">${escapeHtml(walletNameOut(acc.name))}</option>
        `).join('');
        filterAccountSelect.value = state.accounts.some(a => a.id === state.accountFilter) ? state.accountFilter : 'all';

        statsAccountSelect.innerHTML = `<option value="all">🌐 ทุกกระเป๋าเงิน (ภาพรวมสุทธิ)</option>` + state.accounts.map(acc => `
          <option value="${escapeHtml(acc.id)}">${escapeHtml(walletNameOut(acc.name))} (${escapeHtml(acc.currency)})</option>
        `).join('');

        const currentRecAcc = newRecurringAccount.value;
        newRecurringAccount.innerHTML = walletOpts(false);
        keepOrDefaultWallet(newRecurringAccount, currentRecAcc);

        // 2.0: the list in Settings is ONE clean row per wallet (the whole row is a button): line 1 = name (⭐ Default badge),
        // line 2 = type • balance now. Tapping a row opens the wallet page (renderWalletScreen) with every setting of that wallet.
        const many = state.accounts.length > 1;
        accountListContainer.innerHTML = state.accounts.map(acc => {
          const id = escapeHtml(acc.id);
          const isDef = acc.id === defId;
          const kind = ACCOUNT_KINDS[accountKindOf(acc.id)] || ACCOUNT_KINDS.spend;
          const sub = (state.simpleMode ? '' : tr(kind.th, kind.en) + ' • ') + walletBalanceText(acc);
          return `
          <button type="button" class="acc-row w-full flex items-center gap-2 text-left bg-gold-tint/60 border border-gold-border rounded-2xl px-3 py-2 min-h-[56px] cursor-pointer active:scale-[0.99] transition" data-wallet-row="${id}" data-wallet-open="${id}">
            <span class="min-w-0 flex-1">
              <span class="flex items-center gap-2 min-w-0">
                <span class="min-w-0 truncate text-sm font-bold text-obsidian leading-relaxed" data-wallet-name="${id}">${escapeHtml(walletLabel(acc))}</span>
                ${many && isDef ? `<span class="wallet-default-badge shrink-0 whitespace-nowrap text-xs font-bold text-gold-deep bg-white border border-gold-border rounded-full px-2 py-0.5 leading-relaxed" data-wallet-default="${id}">⭐ ${escapeHtml(tr('หลัก', 'Default'))}</span>` : ''}
              </span>
              <span class="block truncate text-xs text-neutral-600 leading-relaxed" data-wallet-sub="${id}">${escapeHtml(sub)}</span>
            </span>
            <span class="shrink-0 text-gold-deep text-xl font-bold" aria-hidden="true">›</span>
          </button>`;
        }).join('');

        renderTopupSettings();
        renderNewAccountKindHint();
        renderWalletScreen();
      }

      // ----- 2.0: money shown on a wallet row / page (privacy mode hides it) -----
      function walletMoney(acc, v) { return isPrivacyOn() ? '•••' : formatValueByCurrency(v, acc.currency); }
      // one short text: the balance; a credit card says what is owed or overpaid
      function walletBalanceText(acc) {
        if (accountKindOf(acc.id) === 'credit') {
          const i = cardInfo(acc);
          if (i.overpaid > 0) return tr('จ่ายเกิน ', 'Overpaid ') + walletMoney(acc, i.overpaid);
          if (i.owed > 0) return tr('ค้างชำระ ', 'Owed ') + walletMoney(acc, i.owed);
          return tr('ไม่มียอดค้าง', 'Nothing owed');
        }
        return walletMoney(acc, accountBalance(acc));
      }
      // a one-line hint for each account type (the page's type chooser)
      function accountKindShort(kind) {
        return ({
          spend: tr('รายรับ รายจ่าย และบิลนับตามปกติ', 'Income, spending and bills count as usual'),
          hold: tr('เงินเดือนที่พักไว้ก่อน โอนไปมากับบัญชีใช้จ่ายไม่นับอะไร', 'Salary parked before use; moving it to and from spending counts as nothing'),
          savings: tr('เงินที่กันไว้ ไม่นับเป็นเงินเหลือ', 'Money kept aside, not counted as money left'),
          invest: tr('เหมือนเงินออม แต่แยกยอดเป็น 📈', 'Like savings, shown on its own as 📈'),
          credit: tr('รูดบัตรเป็นรายจ่าย จ่ายบัตรคือโอนเข้าบัตร', 'Swiping is an expense; paying the card is a transfer in')
        })[kind] || '';
      }

      // ----- 2.0: the wallet page: a full screen over Settings (fixed, scrolls by itself, Back / Escape close it) -----
      var walletDetailId = '';
      var walletScreenOpener = null;
      window.openWalletScreen = function (id) {
        const scr = document.getElementById('walletScreen');
        if (!scr || !state.accounts.some(a => a.id === id)) return;
        walletScreenOpener = document.activeElement;
        walletDetailId = id;
        walletPanel = null;
        renderWalletScreen();
        scr.style.display = 'block';
        scr.scrollTop = 0;
        const back = document.getElementById('walletScreenBackBtn');
        if (back && typeof back.focus === 'function') back.focus();
      };
      window.closeWalletScreen = function () { closeWalletScreen(); };
      function closeWalletScreen() {
        const scr = document.getElementById('walletScreen');
        walletDetailId = '';
        walletPanel = null;
        if (!scr || scr.style.display === 'none') return;
        scr.style.display = 'none';
        if (walletScreenOpener && document.contains(walletScreenOpener) && typeof walletScreenOpener.focus === 'function') walletScreenOpener.focus();
        walletScreenOpener = null;
      }
      window.toggleAddAccountForm = function () {
        const b = document.getElementById('addAccountToggleBtn');
        const open = addAccountForm.style.display === 'none';
        addAccountForm.style.display = open ? '' : 'none';
        if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) newAccountName.focus();
      };
      function renderWalletScreen() {
        const scr = document.getElementById('walletScreen'), body = document.getElementById('walletScreenBody');
        if (!scr || !body || !walletDetailId) return;
        const acc = state.accounts.find(a => a.id === walletDetailId);
        if (!acc) { closeWalletScreen(); return; }
        const id = escapeHtml(acc.id);
        const kindNow = accountKindOf(acc.id);
        const isCard = kindNow === 'credit';
        const isDef = acc.id === defaultAccountId();
        const many = state.accounts.length > 1;
        const okBtn = 'min-w-0 bg-obsidian text-gold-satin border border-gold/40 text-sm font-bold rounded-xl min-h-[44px] cursor-pointer active:scale-95 transition';
        const noBtn = 'min-w-0 bg-neutral-100 text-obsidian text-sm font-bold rounded-xl min-h-[44px] cursor-pointer';
        const panelBox = 'bg-neutral-50 border border-gold-border rounded-xl p-2.5 space-y-2';
        const set = (elId, text) => { const el = document.getElementById(elId); if (el) el.textContent = text; };
        set('walletScreenTitle', walletLabel(acc));
        set('walletScreenBackBtn', tr('‹ กลับ', '‹ Back'));
        // one tappable row: label on the left (wraps), value on the right (one line, cut with …), ›
        const row = (attrs, label, value, open) => `<button type="button" ${attrs} aria-expanded="${open ? 'true' : 'false'}" class="w-full flex items-center gap-2 text-left min-h-[48px] px-3 py-2 cursor-pointer active:bg-gold-tint transition">
            <span class="min-w-0 ${value ? 'shrink-0 max-w-[55%]' : 'flex-1'} text-sm text-neutral-800 leading-relaxed break-words">${label}</span>
            ${value ? `<span class="min-w-0 flex-1 truncate text-right text-sm font-bold text-obsidian leading-relaxed">${value}</span>` : ''}
            <span class="shrink-0 text-gold-deep text-lg font-bold" aria-hidden="true">›</span></button>`;
        const section = (title, items, extra) => `<section class="${extra || ''}">
            <h3 class="px-1 pb-1.5 text-xs font-bold text-gold-deep leading-relaxed">${escapeHtml(title)}</h3>
            <div class="bg-white border border-neutral-200 rounded-2xl overflow-hidden">${items.map((h, n) => `<div class="${n ? 'border-t border-neutral-100' : ''}">${h}</div>`).join('')}</div>
          </section>`;

        // --- the big balance
        let heroLabel = tr('ยอดตอนนี้', 'Balance now'), heroVal = walletMoney(acc, accountBalance(acc)), heroExtra = '';
        if (isCard) {
          const i = cardInfo(acc);
          if (i.overpaid > 0) { heroLabel = tr('จ่ายเกิน', 'Overpaid'); heroVal = walletMoney(acc, i.overpaid); }
          else if (i.owed > 0) { heroLabel = tr('ค้างชำระ', 'Owed'); heroVal = walletMoney(acc, i.owed); }
          else { heroLabel = tr('ยอดตอนนี้', 'Balance now'); heroVal = tr('ไม่มียอดค้าง', 'Nothing owed'); }
          if (i.limit > 0) heroExtra = `<p class="text-xs leading-relaxed" data-wallet-limit-left>${escapeHtml(tr('วงเงินคงเหลือ', 'Limit left'))} ${escapeHtml(walletMoney(acc, i.available))} / ${escapeHtml(walletMoney(acc, i.limit))}</p>`;
        }
        const hero = `<div class="bg-obsidian text-gold-satin rounded-2xl p-4 text-center space-y-0.5" data-wallet-hero>
            <p class="text-xs font-semibold leading-relaxed" data-wallet-hero-label>${escapeHtml(heroLabel)}</p>
            <p class="fit-amt text-2xl font-bold tabular-nums leading-relaxed" data-wallet-big>${escapeHtml(heroVal)}</p>
            ${heroExtra}
          </div>`;

        // --- ข้อมูล
        const renameItem = row(`data-wallet-rename="${id}"`, escapeHtml(tr('ชื่อ', 'Name')), escapeHtml(walletNameOut(acc.name)), walletPanelOpen(acc.id, 'rename')) + (walletPanelOpen(acc.id, 'rename') ? `
            <div class="px-3 pb-3"><div class="${panelBox}">
              <label class="block text-xs font-bold text-obsidian" for="walletRenameInput">${escapeHtml(tr('ชื่อใหม่ของกระเป๋า', 'New wallet name'))}</label>
              <input type="text" id="walletRenameInput" class="input min-w-0" maxlength="60" autocomplete="off" value="${escapeHtml(acc.name)}">
              <div class="grid grid-cols-2 gap-2">
                <button type="button" data-wallet-panel-close="${id}" class="${noBtn}">${escapeHtml(tr('ยกเลิก', 'Cancel'))}</button>
                <button type="button" data-wallet-rename-save="${id}" class="${okBtn}">${escapeHtml(tr('บันทึก', 'Save'))}</button>
              </div>
            </div></div>` : '');
        const kindK = ACCOUNT_KINDS[kindNow] || ACCOUNT_KINDS.spend;
        const kindItem = `<div class="adv-only">` + row(`data-kind-open="${id}"`, escapeHtml(tr('ประเภท', 'Type')), escapeHtml(kindK.icon + ' ' + tr(kindK.th, kindK.en)), walletPanelOpen(acc.id, 'kind')) + (walletPanelOpen(acc.id, 'kind') ? `
            <div class="px-3 pb-3 space-y-2" data-kind-panel="${id}">
              ${Object.keys(ACCOUNT_KINDS).map(k => { const K = ACCOUNT_KINDS[k], cur = k === kindNow; return `<button type="button" data-kind-set="${k}" aria-pressed="${cur}" class="w-full text-left rounded-xl border px-3 py-2 min-h-[48px] cursor-pointer active:scale-[0.99] transition ${cur ? 'bg-obsidian text-gold-satin border-gold/40' : 'bg-white text-obsidian border-neutral-200'}">
                <span class="block text-sm font-bold leading-relaxed">${K.icon} ${escapeHtml(tr(K.th, K.en))}${cur ? ' ✓' : ''}</span>
                <span class="block text-xs leading-relaxed ${cur ? 'text-gold-satin' : 'text-neutral-600'}">${escapeHtml(accountKindShort(k))}</span></button>`; }).join('')}
            </div>` : '') + `</div>`;
        const defItem = `<label class="flex items-center gap-3 min-h-[48px] px-3 py-2 cursor-pointer select-none">
            <span class="min-w-0 flex-1">
              <span class="block text-sm text-neutral-800 leading-relaxed">⭐ ${escapeHtml(tr('กระเป๋าหลัก', 'Default wallet'))}</span>
              ${isDef ? `<span class="block text-xs text-neutral-600 leading-relaxed" data-wallet-default-note>${escapeHtml(tr('เลือกกระเป๋าอื่นเป็นหลักแทน', 'Choose another wallet as the default instead'))}</span>` : ''}
            </span>
            <input type="checkbox" class="sr-only peer" data-wallet-make-default="${id}" ${isDef ? 'checked' : ''} aria-label="${escapeHtml(tr('ตั้งเป็นกระเป๋าหลัก', 'Make default') + ' ' + walletNameOut(acc.name))}">
            <span class="jn-switch" aria-hidden="true"></span>
          </label>`;
        const curItem = `<div class="flex items-center gap-2 min-h-[48px] px-3 py-2">
            <span class="shrink-0 text-sm text-neutral-800 leading-relaxed">${escapeHtml(tr('สกุลเงิน', 'Currency'))}</span>
            <span class="min-w-0 flex-1 truncate text-right text-sm font-bold text-obsidian leading-relaxed" data-wallet-currency>${escapeHtml(acc.currency)}</span>
          </div>`;

        // --- ยอดเงิน
        // 2.0: ONE row for the money now: typing what the bank app shows sets the opening amount (never income)
        let reconLabel = tr('ยอดเงินตอนนี้', 'Balance now'), reconValue = walletMoney(acc, accountBalance(acc)), reconPanel = '';
        if (isCard) {
          const i = cardInfo(acc);
          reconLabel = tr('ปรับยอดให้ตรงกับธนาคาร', 'Match the bank');
          reconValue = i.overpaid > 0 ? tr('จ่ายเกิน ', 'Overpaid ') + walletMoney(acc, i.overpaid) : i.owed > 0 ? tr('ค้างชำระ ', 'Owed ') + walletMoney(acc, i.owed) : tr('ไม่มียอดค้าง', 'Nothing owed');
        }
        if (walletPanelOpen(acc.id, 'reconcile')) {
          reconPanel = isCard ? cardReconcilePanelHtml(acc, (walletReconPick && walletReconPick.id === acc.id) ? walletReconPick.by : cardReconcileBy(acc), okBtn, noBtn, panelBox) : `
            <div class="px-3 pb-3"><div class="${panelBox}">
              <label class="block text-xs font-bold text-obsidian" for="reconcileInput">${escapeHtml(tr('ใส่ยอดที่เห็นในแอปธนาคาร', 'Type the balance you see in your bank app'))}</label>
              <input type="number" id="reconcileInput" class="input min-w-0" step="0.01" inputmode="decimal" placeholder="${escapeHtml(tr('เช่น 1952', 'e.g. 1952'))}">
              <div class="grid grid-cols-2 gap-2">
                <button type="button" data-wallet-panel-close="${id}" class="${noBtn}">${escapeHtml(tr('ยกเลิก', 'Cancel'))}</button>
                <button type="button" data-reconcile-save="${id}" class="${okBtn}">${escapeHtml(tr('ปรับยอด', 'Match'))}</button>
              </div>
            </div></div>`;
        }
        const reconItem = row(`data-reconcile="${id}"`, '🏦 ' + escapeHtml(reconLabel), escapeHtml(reconValue), walletPanelOpen(acc.id, 'reconcile')) + reconPanel;

        let html = hero;
        html += section(tr('ข้อมูล', 'Details'), [renameItem, kindItem, defItem, curItem]);
        html += section(tr('ยอดเงิน', 'Balance'), [reconItem], 'adv-only');
        if (isCard) {
          // the card's own settings: the form is always open (inputs, statement-cycle line, save) and "💳 ชำระบัตร" (the pay pop-up)
          html += `<section class="adv-only" data-wallet-card-section>
            <h3 class="px-1 pb-1.5 text-xs font-bold text-gold-deep leading-relaxed">${escapeHtml(tr('บัตรเครดิต', 'Credit card'))}</h3>
            <div class="space-y-3">
              ${cardSettingsPanelHtml(acc, okBtn, '')}
              ${cardAutoPayHtml(acc)}
              <button type="button" data-wallet-card-pay="${id}" class="w-full bg-white border border-gold-border text-gold-deep text-sm font-bold min-h-[48px] rounded-xl cursor-pointer active:scale-95 transition">💳 ${escapeHtml(tr('ชำระบัตร', 'Pay the card'))}</button>
            </div>
          </section>` + cardInstallmentsHtml(acc);
        }
        if (many) html += `<button type="button" data-remove-account="${id}" class="w-full bg-white border border-rose-300 text-rose-600 text-sm font-bold min-h-[48px] rounded-xl cursor-pointer active:scale-95 transition">🗑️ ${escapeHtml(tr('ลบกระเป๋านี้', 'Delete this wallet'))}</button>`;

        const top = scr.scrollTop;
        body.innerHTML = html;
        scr.scrollTop = top;
        if (typeof scheduleFitAmounts === 'function') scheduleFitAmounts();
      }
      (function wireWalletScreen() {
        // the list: a tap on a row opens the wallet page
        accountListContainer.addEventListener('click', e => {
          const b = e.target.closest('[data-wallet-open]');
          if (b) window.openWalletScreen(b.getAttribute('data-wallet-open'));
        });
        const scr = document.getElementById('walletScreen');
        if (!scr) return;
        const act = (e, attr, fn) => { const b = e.target.closest('[' + attr + ']'); if (!b) return false; fn(b.getAttribute(attr)); return true; };
        scr.addEventListener('click', e => {
          if (act(e, 'data-wallet-rename', id => setWalletPanel(id, 'rename'))) return;
          if (act(e, 'data-kind-open', id => setWalletPanel(id, 'kind'))) return;
          if (act(e, 'data-reconcile', id => setWalletPanel(id, 'reconcile'))) return;
          if (act(e, 'data-wallet-panel-close', () => { walletPanel = null; renderAccounts(); })) return;
          if (act(e, 'data-wallet-rename-save', saveWalletRename)) return;
          if (act(e, 'data-reconcile-save', saveWalletReconcile)) return;
          if (act(e, 'data-card-save', saveCardSettings)) return;
          if (act(e, 'data-wallet-card-pay', openCardPay)) return;
          if (act(e, 'data-remove-account', removeWalletFlow)) return;
          const k = e.target.closest('[data-kind-set]');
          if (k) changeWalletKind(walletDetailId, k.getAttribute('data-kind-set'));
        });
        // the default switch: on = this wallet becomes the default; the default itself cannot be switched off
        scr.addEventListener('change', e => {
          const rb = e.target.closest ? e.target.closest('[data-reconcile-by]') : null;
          if (rb && walletPanel && walletPanel.kind === 'reconcile') {
            // a card: switch between typing the limit left and the amount owed; what was typed stays
            const old = document.getElementById('reconcileInput'), typed = old ? old.value : '';
            walletReconPick = { id: walletPanel.id, by: rb.getAttribute('data-reconcile-by') === 'owed' ? 'owed' : 'available' };
            renderAccounts();
            const inp = document.getElementById('reconcileInput');
            if (inp) { inp.value = typed; updateReconcilePreview(); inp.focus(); }
            return;
          }
          const ap = e.target.closest ? e.target.closest('[data-card-autopay]') : null;
          if (ap) { setCardAutoPay(ap.getAttribute('data-card-autopay'), ap.checked); return; }
          const sw = e.target.closest ? e.target.closest('[data-wallet-make-default]') : null;
          if (!sw) return;
          const id = sw.getAttribute('data-wallet-make-default');
          if (sw.checked) makeDefaultWallet(id);
          else {
            renderAccounts();
            triggerToast(tr('เลือกกระเป๋าอื่นเป็นหลักแทน', 'Choose another wallet as the default instead'), '⭐');
          }
        });
        scr.addEventListener('input', e => { if (e.target && e.target.id === 'reconcileInput') updateReconcilePreview(); });
        // Enter saves, Escape closes the open panel (and not the page)
        scr.addEventListener('keydown', e => {
          const saveSel = ({ walletRenameInput: '[data-wallet-rename-save]', reconcileInput: '[data-reconcile-save]' })[e.target && e.target.id];
          if (!saveSel) return;
          if (e.key === 'Enter') { e.preventDefault(); const b = scr.querySelector(saveSel); if (b) b.click(); }
          else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); walletPanel = null; renderAccounts(); }
        });
      })();

      // 2.0: change a wallet's type (from the wallet page). At least one spending wallet stays; moving between "money you use"
      // and "kept apart" with older entries asks first, because the older cycles' numbers are worked out again
      function changeWalletKind(id, to) {
        const acc = state.accounts.find(a => a.id === id);
        if (!acc || !ACCOUNT_KINDS[to]) return;
        const before = accountKindOf(acc.id);
        if (to === before) { walletPanel = null; renderAccounts(); return; }
        if (before === 'spend' && state.accounts.filter(a => accountKindOf(a.id) === 'spend').length <= 1) {
          triggerToast(tr('ต้องมีบัญชีใช้จ่ายอย่างน้อย 1 บัญชี', 'Keep at least one spending account'), '⚠️');
          return;
        }
        const apply = () => {
          walletPanel = null;
          acc.kind = to;
          cleanInstallmentCards(); // 2.0: installments of a wallet that became a card move onto it; a card that stopped being one loses its installments' link
          saveState();
          renderAccounts();
          renderAll();
          triggerToast(walletLabel(acc) + tr(' เป็น', ' is now a ') + tr(ACCOUNT_KINDS[acc.kind].thLong, ACCOUNT_KINDS[acc.kind].enLong.toLowerCase()) + tr('แล้ว • ', ' • ') + accountKindHint(acc.kind), ACCOUNT_KINDS[acc.kind].icon, { duration: 6000 });
        };
        const kept = k => k === 'savings' || k === 'invest';
        const cycleStart = getBudgetDateWindow().start;
        const older = state.transactions.filter(t => (t.accountId === acc.id || t.toAccountId === acc.id) && t.date < cycleStart).length;
        if (kept(before) === kept(to) || older === 0) { apply(); return; }
        openActionConfirm({
          tone: 'primary',
          icon: ACCOUNT_KINDS[to].icon,
          title: tr('เปลี่ยนประเภทบัญชีใช่หรือไม่?', 'Change the account type?'),
          lines: [walletNameOut(acc.name) + ': ' + tr(ACCOUNT_KINDS[before].thLong, ACCOUNT_KINDS[before].enLong) + ' → ' + tr(ACCOUNT_KINDS[to].thLong, ACCOUNT_KINDS[to].enLong),
            tr(`บัญชีนี้มี ${older} รายการในรอบก่อน ๆ ตัวเลขของรอบเหล่านั้น (รายรับ เงินออม เงินเหลือ) จะคิดใหม่ตามประเภทใหม่`, `It has ${older} entries in earlier cycles. Their numbers (income, savings, money left) will be worked out again by the new type`),
            tr('เปลี่ยนกลับได้ทุกเมื่อ รายการไม่หาย', 'You can change it back any time; no entry is lost')],
          confirmLabel: tr('เปลี่ยนประเภท', 'Change type'),
          onConfirm: apply
        });
      }

      // 2.0: "match the bank balance": the user types the real balance, the difference goes into the opening amount
      // (the entries stay as they are; this cycle's income and money left do not change)
      function updateReconcilePreview() {
        const acc = walletPanel && walletPanel.kind === 'reconcile' ? state.accounts.find(a => a.id === walletPanel.id) : null;
        const inp = document.getElementById('reconcileInput'), pv = document.querySelector('[data-reconcile-preview]');
        if (!acc || !inp || !pv) return;
        const rb = document.querySelector('[data-reconcile-by]:checked');
        pv.textContent = cardReconcileCalc(acc, rb ? rb.getAttribute('data-reconcile-by') : cardReconcileBy(acc), inp.value).text;
      }
      // a credit card: the typed limit left or amount owed gives what is owed; the balance becomes minus that
      function saveCardReconcile(acc) {
        const inp = document.getElementById('reconcileInput');
        const rb = document.querySelector('[data-reconcile-by]:checked');
        const by = rb && rb.getAttribute('data-reconcile-by') === 'owed' ? 'owed' : 'available';
        const r = cardReconcileCalc(acc, by, inp ? inp.value : '');
        if (!r.ok) {
          triggerToast(by === 'available' ? tr('ใส่วงเงินคงเหลือเป็นตัวเลข (0 ถึง 2 เท่าของวงเงิน)', 'Type the limit left as a number (0 to twice the limit)')
            : tr('ใส่ยอดค้างชำระเป็นตัวเลข (ไม่ติดลบ)', 'Type the amount owed as a number (not negative)'), '⚠️');
          if (inp) inp.focus();
          return;
        }
        const diff = Math.round((-r.owed - accountBalance(acc)) * 100) / 100;
        const op = Math.round(((Number(acc.opening) || 0) + diff) * 100) / 100;
        if (op) acc.opening = op; else delete acc.opening;
        acc.reconcileBy = by;
        walletPanel = null; walletReconPick = null;
        saveState();
        renderAccounts();
        renderAll();
        triggerToast(tr('ปรับยอดแล้ว ', 'Balance matched ') + walletNameOut(acc.name) + ' • ' + (r.owed < 0 ? tr('จ่ายเกิน ', 'Overpaid ') + formatValueByCurrency(-r.owed, acc.currency)
          : r.owed > 0 ? tr('ค้างชำระ ', 'Owed ') + formatValueByCurrency(r.owed, acc.currency) : tr('ไม่มียอดค้าง', 'Nothing owed')) + tr(' (ไม่นับเป็นรายรับ)', ' (not income)'), '🏦', { duration: 7000 });
      }
      function saveWalletReconcile(id) {
        const acc = state.accounts.find(a => a.id === id);
        if (acc && accountKindOf(acc.id) === 'credit') { saveCardReconcile(acc); return; }
        const inp = document.getElementById('reconcileInput');
        const real = inp && inp.value.trim() !== '' ? Number(inp.value) : NaN;
        if (!acc || !Number.isFinite(real) || Math.abs(real) > 1e12) { triggerToast(tr('ใส่ยอดจริงในธนาคารก่อน', 'Type the real bank balance first'), '⚠️'); return; }
        const diff = Math.round((real - accountBalance(acc)) * 100) / 100;
        const op = Math.round(((Number(acc.opening) || 0) + diff) * 100) / 100;
        if (op) acc.opening = op; else delete acc.opening;
        walletPanel = null;
        saveState();
        renderAccounts();
        renderAll();
        triggerToast(diff === 0 ? tr('ยอดตรงกับธนาคารอยู่แล้ว', 'Already matches the bank')
          : tr('ปรับยอดแล้ว ', 'Balance matched ') + walletNameOut(acc.name) + ' = ' + formatValueByCurrency(real, acc.currency) + tr(' • ส่วนต่าง ', ' • difference ') + (diff > 0 ? '+' : '−') + formatValueByCurrency(Math.abs(diff), acc.currency) + tr(' (ไม่นับเป็นรายรับ)', ' (not income)'), '🏦', { duration: 7000 });
      }

      // 2.0: rename a wallet (1-60 characters). Entries keep the wallet's name with them, so they follow the new name;
      // bills, installments, debts and the top-up button point at the wallet's id and need nothing.
      function saveWalletRename(id) {
        const acc = state.accounts.find(a => a.id === id);
        const inp = document.getElementById('walletRenameInput');
        if (!acc || !inp) return;
        const name = inp.value.replace(/\s+/g, ' ').trim();
        if (!name) { triggerToast(tr('ใส่ชื่อกระเป๋าก่อน', 'Type a wallet name first'), '⚠️'); inp.focus(); return; }
        if (name.length > 60) { triggerToast(tr('ชื่อกระเป๋ายาวได้ไม่เกิน 60 ตัวอักษร', 'A wallet name can have at most 60 characters'), '⚠️'); inp.focus(); return; }
        walletPanel = null;
        if (name === acc.name) { renderAccounts(); return; }
        const old = acc.name;
        acc.name = name;
        state.transactions.forEach(t => {
          if (t.accountId === id) t.accountName = name;
          if (t.toAccountId === id) t.toAccountName = name;
        });
        markDataModified();
        renderAccounts();
        renderAll();
        triggerToast(tr(`เปลี่ยนชื่อกระเป๋าแล้ว: ${walletNameOut(old)} → ${name}`, `Wallet renamed: ${walletNameOut(old)} → ${name}`), '✏️');
      }
      // 2.0: the default wallet: picked first in the entry box, quick-add, receipts and the new bill / installment / debt forms
      function makeDefaultWallet(id) {
        const acc = state.accounts.find(a => a.id === id);
        if (!acc) return;
        state.defaultAccountId = acc.id;
        saveState();
        renderAccounts();
        if (transactionAccountSelect) {
          transactionAccountSelect.value = acc.id;
          transactionCurrencySelect.value = getSelectedAccountDefaultCurrency();
        }
        renderAll();
        triggerToast(tr(`ตั้ง ${walletNameOut(acc.name)} เป็นกระเป๋าหลักแล้ว`, `${walletNameOut(acc.name)} is now the default wallet`), '⭐');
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
        // a card installment follows the entries to another card; otherwise it goes back to its spending wallet
        (state.installments || []).forEach(i => { if (i.cardId === id) { if (accountKindOf(to.id) === 'credit') i.cardId = to.id; else delete i.cardId; } });
        (state.debts || []).forEach(d => { if (d.accountId === id) d.accountId = to.id; });
        if (state.topup) {
          if (state.topup.from === id) state.topup.from = to.id;
          if (state.topup.to === id) state.topup.to = to.id;
          if (state.topup.from === state.topup.to) state.topup = null;
        }
        if (state.accountFilter === id) state.accountFilter = 'all';
        // 2.0: the default wallet is gone: the first spending wallet takes over; a salary wallet choice is forgotten
        if (state.defaultAccountId === id) { const sp = state.accounts.find(a => accountKindOf(a.id) === 'spend'); state.defaultAccountId = sp ? sp.id : ''; }
        if (state.salaryAccountId === id) state.salaryAccountId = '';
        state.accounts.forEach(a => { if (a.payFrom === id) delete a.payFrom; }); // 2.0: a card paid from the deleted wallet: back to the default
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
          <select id="walletMoveTarget" class="select">${targets.map(a => `<option value="${escapeHtml(a.id)}"${a.id === first.id ? ' selected' : ''}>${escapeHtml(walletLabel(a))} (${escapeHtml(a.currency)})</option>`).join('')}</select>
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
        // 2.0: the form folds back behind "+ เพิ่มกระเป๋า"
        addAccountForm.style.display = 'none';
        const addBtn = document.getElementById('addAccountToggleBtn');
        if (addBtn) addBtn.setAttribute('aria-expanded', 'false');
        // 2.0: the second wallet: ask once how the user moves their money (sets the types; can be skipped)
        if (state.accounts.length === 2 && !state.moneyStyleAsked && !state.simpleMode) setTimeout(openMoneyStyle, 400);
      });

      // ----- 2.0: account types: short meaning, the money style helper, the top up button -----
      function accountKindHint(kind) {
        return ({
          spend: tr('รายรับ รายจ่าย และบิลในบัญชีนี้นับในการ์ดเงินเดือนตามปกติ', 'Income, spending and bills here count on the salary card as usual'),
          hold: tr('เงินเดือนที่ย้ายไปพักก่อนใช้ เช่น โอนเก็บไว้แล้วค่อยโอนมาใช้ทีละก้อน • โอนไปมากับบัญชีใช้จ่ายไม่นับอะไร • ยังเป็น "เงินเหลือ" ของรอบนี้', 'Salary parked before you use it, e.g. moved there and then moved back bit by bit • moving money to and from spending accounts changes nothing • it is still "money left" of this cycle'),
          savings: tr('เงินที่กันไว้ไม่ใช้ ไม่นับเป็น "เงินเหลือ" • โอนเข้า = ออมเงิน • โอนออกมาใช้ = ถอนเงินออม', 'Money kept aside, not counted as "money left" • moving money in = saving • taking it out = using savings'),
          invest: tr('เหมือนเงินออม (ไม่นับเป็นเงินเหลือ) แต่แยกยอดให้เห็นเป็น 📈', 'Like savings (not money left), shown on its own as 📈'),
          credit: tr('รูดบัตร = รายจ่ายตามปกติ • จ่ายบัตร = โอนจากบัญชีธนาคารเข้าบัตร ไม่นับเป็นรายจ่ายซ้ำ • ตั้งวงเงินและวันครบกำหนดในหน้ากระเป๋านี้ (ส่วนบัตรเครดิต)', 'Swiping = an ordinary expense • paying the card = a transfer from the bank to the card, not spent twice • set the limit and due day on this wallet\'s page (Credit card section)')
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
      // 2.0: "เลือกแบบการใช้เงินของฉัน": 4 short questions, one at a time (each can be skipped), then a summary of what
      // will be set. "บันทึก" sets everything at once; "ยกเลิก" changes nothing. Answers pick existing wallets or make new ones.
      const MS_NEW = '__new';
      const MS_QUESTIONS = 4; // step 0-3 = the questions, step 4 = the summary
      let msDraft = null;
      function msFreshDraft() {
        const def = defaultAccount();
        return { step: 0,
          q1: '', mainId: def ? def.id : MS_NEW, mainName: '', salaryId: '', salaryName: '',
          q2: '', saveKinds: {}, saveNewName: '', saveNewKind: 'savings',
          q3: '', holdId: '', holdName: '', topupAmount: '1000',
          q4: '', cardId: '', cardName: '', cardLimit: '', cardDue: '' };
      }
      // the currency of wallets made here: the default wallet's
      function msNewCurrency() { const d = defaultAccount(); return normalizeCurrencyCode(d ? d.currency : 'THB'); }
      // what the answers would set: new wallets, each wallet's type, the default / salary wallet, the top-up, the card
      function msPlan(d) {
        const news = [];
        const kinds = {};
        const ref = (val, name, key) => {
          if (!val) return '';
          if (val === MS_NEW) {
            const n = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
            if (!n) return '';
            if (!news.some(x => x.key === key)) news.push({ key, name: n });
            return key;
          }
          if (val.indexOf('new:') === 0) return news.some(x => x.key === val) ? val : '';
          return state.accounts.some(a => a.id === val) ? val : '';
        };
        let mainRef = '', salaryRef = '', holdRef = '', cardRef = '', card = null, topup = null;
        if (d.q1) {
          mainRef = ref(d.mainId, d.mainName, 'new:main');
          if (mainRef) kinds[mainRef] = 'spend';
          if (d.q1 === 'no') {
            salaryRef = ref(d.salaryId, d.salaryName, 'new:salary');
            if (salaryRef === mainRef) salaryRef = '';
            if (salaryRef) kinds[salaryRef] = 'spend';
          } else salaryRef = mainRef;
        }
        if (d.q2 === 'yes') {
          state.accounts.forEach(a => { const k = d.saveKinds[a.id]; if (k === 'savings' || k === 'invest') kinds[a.id] = k; });
          const r = ref(String(d.saveNewName || '').trim() ? MS_NEW : '', d.saveNewName, 'new:save');
          if (r) kinds[r] = d.saveNewKind === 'invest' ? 'invest' : 'savings';
        }
        if (d.q3 === 'yes') {
          holdRef = ref(d.holdId, d.holdName, 'new:hold');
          if (holdRef) kinds[holdRef] = 'hold';
        }
        if (d.q4 === 'yes') {
          cardRef = ref(d.cardId, d.cardName, 'new:card');
          if (cardRef) {
            kinds[cardRef] = 'credit';
            const lim = parseFloat(d.cardLimit), due = parseInt(d.cardDue, 10);
            card = { limit: lim > 0 && lim <= MAX_AMOUNT ? round2(lim) : 0, dueDay: /^\d{1,2}$/.test(String(d.cardDue).trim()) && due >= 1 && due <= 31 ? due : 0 };
          }
        }
        const kindOf = r => kinds[r] || (r.indexOf('new:') === 0 ? 'spend' : accountKindOf(r));
        const curOf = r => r.indexOf('new:') === 0 ? msNewCurrency() : normalizeCurrencyCode((state.accounts.find(a => a.id === r) || {}).currency);
        const all = state.accounts.map(a => a.id).concat(news.map(n => n.key));
        const spendLeft = all.some(r => kindOf(r) === 'spend');
        let topupNote = '';
        if (holdRef) {
          // the top-up goes from the holding wallet to the main spending wallet
          const def = defaultAccountId();
          const to = mainRef && kindOf(mainRef) === 'spend' ? mainRef : (def && kindOf(def) === 'spend' ? def : all.find(r => kindOf(r) === 'spend'));
          const amt = parseFloat(d.topupAmount);
          if (!(amt > 0 && amt <= 1e9)) topupNote = '';
          else if (!to || to === holdRef || curOf(to) !== curOf(holdRef)) topupNote = tr('ปุ่มเติมเงินต้องใช้กระเป๋าใช้จ่ายสกุลเงินเดียวกัน จึงยังไม่ได้ตั้ง', 'The Top up button needs a spending wallet of the same currency, so it is not set');
          else topup = { from: holdRef, to, amount: round2(amt) };
        }
        if (salaryRef && kindOf(salaryRef) === 'credit') salaryRef = '';
        return { news, kinds, mainRef, salaryRef, holdRef, cardRef, card, topup, topupNote, spendLeft, kindOf };
      }
      // "💵 บัญชีหลัก = ใช้จ่าย (หลัก)" ... one line per wallet that the answers touch
      function msSummaryLines(p) {
        const name = r => { const n = p.news.find(x => x.key === r); return n ? n.name : walletNameOut((state.accounts.find(a => a.id === r) || {}).name); };
        const order = [];
        [p.mainRef, p.salaryRef].concat(Object.keys(p.kinds)).forEach(r => { if (r && order.indexOf(r) === -1) order.push(r); });
        return order.map(r => {
          const k = ACCOUNT_KINDS[p.kindOf(r)] || ACCOUNT_KINDS.spend;
          const nm = name(r);
          let s = (WALLET_EMOJI_START.test(nm) ? '' : k.icon + ' ') + nm + ' = ' + tr(k.th, k.en);
          if (r === p.mainRef) s += tr(' (หลัก)', ' (default)');
          if (r === p.salaryRef) s += tr(', เงินเดือนเข้า', ', salary comes in');
          if (p.topup && r === p.topup.from) s += tr(', ปุ่มเติมเงิน ', ', Top up button ') + formatValueByCurrency(p.topup.amount, msNewCurrency());
          if (r === p.cardRef && p.card) {
            if (p.card.limit) s += tr(' วงเงิน ', ' limit ') + formatValueByCurrency(p.card.limit, msNewCurrency());
            if (p.card.dueDay) s += tr(` ครบกำหนดทุกวันที่ ${p.card.dueDay}`, `, due on day ${p.card.dueDay}`);
          }
          if (r.indexOf('new:') === 0) s += tr(' (สร้างใหม่)', ' (new)');
          return s;
        });
      }
      function openMoneyStyle() {
        const m = document.getElementById('moneyStyleModal');
        if (!m || !document.getElementById('moneyStyleChoices')) return;
        msDraft = msFreshDraft();
        renderMoneyStyle();
        m.style.display = 'flex';
      }
      function closeMoneyStyle() {
        const m = document.getElementById('moneyStyleModal');
        if (m) m.style.display = 'none';
        msDraft = null;
        if (!state.moneyStyleAsked) { state.moneyStyleAsked = true; saveState(); }
      }
      // a wallet picker: the wallets, the new ones made in earlier answers, and "➕ สร้างกระเป๋าใหม่" (+ a name box)
      function msWalletPicker(selId, value, nameId, nameValue, label, upTo) {
        const d = msDraft;
        const earlier = [];
        const p = msPlan(Object.assign({}, d, upTo < 2 ? { q2: '' } : {}, upTo < 3 ? { q3: '' } : {}, upTo < 4 ? { q4: '' } : {}));
        const ownKey = { msMainSel: 'new:main', msSalarySel: 'new:salary', msHoldSel: 'new:hold', msCardSel: 'new:card' }[selId];
        p.news.forEach(n => { if (n.key !== ownKey) earlier.push(n); });
        const opts = state.accounts.map(a => `<option value="${escapeHtml(a.id)}"${a.id === value ? ' selected' : ''}>${escapeHtml(walletLabel(a))}</option>`).join('') +
          earlier.map(n => `<option value="${escapeHtml(n.key)}"${n.key === value ? ' selected' : ''}>🆕 ${escapeHtml(n.name)}</option>`).join('') +
          `<option value="${MS_NEW}"${value === MS_NEW ? ' selected' : ''}>➕ ${escapeHtml(tr('สร้างกระเป๋าใหม่', 'Make a new wallet'))}</option>`;
        return `<div class="space-y-1.5">
            <label class="block text-sm font-bold text-obsidian" for="${selId}">${escapeHtml(label)}</label>
            <select id="${selId}" class="select min-w-0" data-ms-field="${selId}">${opts}</select>
            ${value === MS_NEW ? `<input type="text" id="${nameId}" data-ms-text="${nameId}" class="input min-w-0" maxlength="60" autocomplete="off" placeholder="${escapeHtml(tr('ชื่อกระเป๋าใหม่', 'New wallet name'))}" aria-label="${escapeHtml(tr('ชื่อกระเป๋าใหม่', 'New wallet name'))}" value="${escapeHtml(nameValue || '')}">` : ''}
          </div>`;
      }
      function msYesNo(q, value, yes, no) {
        const btn = (v, label) => `<button type="button" data-ms-q="${q}" data-ms-v="${v}" aria-pressed="${value === v}" class="min-w-0 text-sm font-bold rounded-xl min-h-[44px] px-2 cursor-pointer border transition active:scale-95 ${value === v ? 'bg-obsidian text-gold-satin border-gold/40' : 'bg-neutral-50 text-obsidian border-neutral-200'}">${escapeHtml(label)}</button>`;
        return `<div class="grid grid-cols-2 gap-2">${btn('yes', yes || tr('ใช่', 'Yes'))}${btn('no', no || tr('ไม่ใช่', 'No'))}</div>`;
      }
      function renderMoneyStyle() {
        const box = document.getElementById('moneyStyleChoices');
        const d = msDraft;
        if (!box || !d) return;
        const step = d.step;
        const ask = t => `<p class="text-base font-bold text-obsidian leading-relaxed" id="msQuestion">${escapeHtml(t)}</p>`;
        const hint = t => `<p class="text-xs text-neutral-600 leading-relaxed">${escapeHtml(t)}</p>`;
        let h = `<p class="text-xs font-bold text-gold-deep" id="msProgress">${escapeHtml(step < MS_QUESTIONS ? tr(`ข้อ ${step + 1}/${MS_QUESTIONS}`, `Question ${step + 1}/${MS_QUESTIONS}`) : tr('สรุป', 'Summary'))}</p>`;
        if (step === 0) {
          h += ask(tr('เงินเดือนเข้าบัญชีเดียวกับที่ใช้จ่ายไหม?', 'Does your salary go into the wallet you spend from?'));
          h += msYesNo('q1', d.q1);
          if (d.q1) h += msWalletPicker('msMainSel', d.mainId, 'msMainName', d.mainName, tr('กระเป๋าไหนใช้จ่ายเป็นหลัก?', 'Which wallet do you spend from most?'), 1);
          if (d.q1 === 'no') h += msWalletPicker('msSalarySel', d.salaryId, 'msSalaryName', d.salaryName, tr('เงินเดือนเข้ากระเป๋าไหน?', 'Which wallet gets your salary?'), 1);
        } else if (step === 1) {
          h += ask(tr('มีบัญชีเงินออมหรือลงทุนไหม?', 'Do you have a savings or investment account?'));
          h += msYesNo('q2', d.q2, tr('มี', 'Yes'), tr('ไม่มี', 'No'));
          if (d.q2 === 'yes') {
            h += hint(tr('เลือกประเภทให้กระเป๋าที่เป็นเงินออมหรือลงทุน (กระเป๋าอื่นเว้นไว้)', 'Pick a type for each savings or investment wallet (leave the others)'));
            const kindSel = (attr, id, v, withNone) => `<select class="select min-w-0 w-auto shrink-0" ${attr}="${escapeHtml(id)}" aria-label="${escapeHtml(tr('ประเภท', 'Type'))}">` +
              (withNone ? `<option value=""${!v ? ' selected' : ''}>—</option>` : '') +
              `<option value="savings"${v === 'savings' ? ' selected' : ''}>🐷 ${escapeHtml(tr('เงินออม', 'Savings'))}</option><option value="invest"${v === 'invest' ? ' selected' : ''}>📈 ${escapeHtml(tr('ลงทุน', 'Investment'))}</option></select>`;
            h += state.accounts.map(a => `<div class="flex items-center justify-between gap-2"><span class="min-w-0 flex-1 truncate text-sm font-semibold text-obsidian">${escapeHtml(walletLabel(a))}</span>${kindSel('data-ms-save', a.id, d.saveKinds[a.id], true)}</div>`).join('');
            h += `<div class="space-y-1.5"><label class="block text-sm font-bold text-obsidian" for="msSaveNewName">➕ ${escapeHtml(tr('สร้างกระเป๋าใหม่', 'Make a new wallet'))}</label>
              <div class="flex items-center gap-2"><input type="text" id="msSaveNewName" data-ms-text="msSaveNewName" class="input min-w-0 flex-1" maxlength="60" autocomplete="off" placeholder="${escapeHtml(tr('เช่น ออมฉุกเฉิน', 'e.g. Emergency fund'))}" value="${escapeHtml(d.saveNewName)}">${kindSel('data-ms-savenew', 'kind', d.saveNewKind, false)}</div></div>`;
          }
        } else if (step === 2) {
          h += ask(tr('พักเงินไว้ แล้วค่อยโอนมาใช้ทีละก้อนไหม?', 'Do you park your money and move some to spend bit by bit?'));
          h += msYesNo('q3', d.q3);
          if (d.q3 === 'yes') {
            h += msWalletPicker('msHoldSel', d.holdId, 'msHoldName', d.holdName, tr('กระเป๋าไหนพักเงินไว้?', 'Which wallet parks the money?'), 2);
            h += `<div class="space-y-1.5"><label class="block text-sm font-bold text-obsidian" for="msTopupAmount">${escapeHtml(tr('โอนมาใช้ครั้งละ (ปุ่มเติมเงินหน้าแรก)', 'Move each time (Top up button on Home)'))}</label>
              <input type="number" id="msTopupAmount" data-ms-text="msTopupAmount" class="input min-w-0" min="0" step="1" inputmode="decimal" value="${escapeHtml(d.topupAmount)}"></div>`;
          }
        } else if (step === 3) {
          h += ask(tr('ใช้บัตรเครดิตไหม?', 'Do you use a credit card?'));
          h += msYesNo('q4', d.q4);
          if (d.q4 === 'yes') {
            h += msWalletPicker('msCardSel', d.cardId, 'msCardName', d.cardName, tr('กระเป๋าไหนคือบัตรเครดิต?', 'Which wallet is the card?'), 3);
            h += `<div class="grid grid-cols-2 gap-2">
              <div class="min-w-0"><label class="block text-xs font-bold text-obsidian mb-1" for="msCardLimit">${escapeHtml(tr('วงเงิน (ถ้ามี)', 'Limit (if any)'))}</label><input type="number" id="msCardLimit" data-ms-text="msCardLimit" class="input min-w-0" min="0" step="0.01" inputmode="decimal" value="${escapeHtml(d.cardLimit)}"></div>
              <div class="min-w-0"><label class="block text-xs font-bold text-obsidian mb-1" for="msCardDue">${escapeHtml(tr('วันครบกำหนด (ถ้ามี)', 'Due day (if any)'))}</label><input type="number" id="msCardDue" data-ms-text="msCardDue" class="input min-w-0" min="1" max="31" step="1" inputmode="numeric" placeholder="1–31" value="${escapeHtml(d.cardDue)}"></div></div>`;
          }
        } else {
          const p = msPlan(d);
          const lines = msSummaryLines(p);
          h += ask(tr('แอปจะตั้งค่าแบบนี้', 'The app will set'));
          h += lines.length ? `<ul id="msSummary" class="space-y-1.5">${lines.map(s => `<li class="bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-sm text-obsidian leading-relaxed">${escapeHtml(s)}</li>`).join('')}</ul>`
            : `<p id="msSummary" class="text-sm text-neutral-700 leading-relaxed">${escapeHtml(tr('ไม่มีอะไรเปลี่ยน (ข้ามทุกข้อ)', 'Nothing changes (every question skipped)'))}</p>`;
          if (p.topupNote) h += `<p class="text-xs text-amber-700 leading-relaxed">⚠️ ${escapeHtml(p.topupNote)}</p>`;
          if (!p.spendLeft) h += `<p id="msSpendWarn" class="text-sm font-bold text-rose-600 leading-relaxed">⚠️ ${escapeHtml(tr('ต้องเหลือกระเป๋าใช้จ่ายอย่างน้อย 1 ใบ ย้อนกลับไปเลือกกระเป๋าใช้จ่ายหลักก่อน', 'At least one spending wallet must stay: go back and pick your main spending wallet'))}</p>`;
          h += hint(tr('เปลี่ยนเองได้ทุกเมื่อที่ ตั้งค่า → กระเป๋าเงินและสกุลเงิน', 'You can change this any time in Settings → Wallets & currencies'));
        }
        const navBtn = 'min-w-0 text-sm font-bold rounded-xl min-h-[44px] px-2 cursor-pointer active:scale-95 transition';
        const back = step > 0 ? `<button type="button" id="msBackBtn" class="${navBtn} bg-neutral-100 text-obsidian">‹ ${escapeHtml(tr('ย้อน', 'Back'))}</button>` : '<span></span>';
        if (step < MS_QUESTIONS) {
          h += `<div class="grid grid-cols-3 gap-2">${back}<button type="button" id="msSkipQBtn" class="${navBtn} bg-white border border-neutral-200 text-neutral-700">${escapeHtml(tr('ข้าม', 'Skip'))}</button><button type="button" id="msNextBtn" class="${navBtn} bg-obsidian text-gold-satin border border-gold/40">${escapeHtml(tr('ถัดไป', 'Next'))} ›</button></div>`;
        } else {
          const okNow = msPlan(d).spendLeft;
          h += `<div class="grid grid-cols-2 gap-2">${back}<button type="button" id="msApplyBtn" class="${navBtn} bg-obsidian text-gold-satin border border-gold/40${okNow ? '' : ' opacity-50'}"${okNow ? '' : ' aria-disabled="true"'}>${escapeHtml(tr('บันทึก', 'Save'))}</button></div>`;
        }
        box.innerHTML = h;
        const skip = document.getElementById('moneyStyleSkipBtn');
        if (skip) skip.textContent = tr('ยกเลิก', 'Cancel');
      }
      // the answer fields → the draft (selects redraw the step; typing only updates the draft)
      const MS_FIELDS = { msMainSel: 'mainId', msSalarySel: 'salaryId', msHoldSel: 'holdId', msCardSel: 'cardId',
        msMainName: 'mainName', msSalaryName: 'salaryName', msHoldName: 'holdName', msCardName: 'cardName',
        msSaveNewName: 'saveNewName', msTopupAmount: 'topupAmount', msCardLimit: 'cardLimit', msCardDue: 'cardDue' };
      function msGo(step) {
        msDraft.step = Math.max(0, Math.min(MS_QUESTIONS, step));
        renderMoneyStyle();
      }
      function msAnswer(q, v) {
        const d = msDraft;
        d[q] = v;
        // sensible first picks: the salary wallet parks the money, a wallet that is not the main one is the card
        const others = state.accounts.filter(a => a.id !== d.mainId);
        if (q === 'q1' && v === 'no' && !d.salaryId) d.salaryId = (others[0] || {}).id || MS_NEW;
        if (q === 'q3' && v === 'yes' && !d.holdId) d.holdId = (d.q1 === 'no' && d.salaryId) ? d.salaryId : ((others.find(a => accountKindOf(a.id) === 'hold') || others[0] || {}).id || MS_NEW);
        if (q === 'q4' && v === 'yes' && !d.cardId) d.cardId = (state.accounts.find(a => accountKindOf(a.id) === 'credit') || {}).id || MS_NEW;
        if (q === 'q2' && v === 'yes') state.accounts.forEach(a => { const k = accountKindOf(a.id); if ((k === 'savings' || k === 'invest') && !d.saveKinds[a.id]) d.saveKinds[a.id] = k; });
        renderMoneyStyle();
        const sel = { q1: 'msMainSel', q3: 'msHoldSel', q4: 'msCardSel' }[q];
        const nameBox = sel && document.getElementById(sel.replace('Sel', 'Name'));
        if (nameBox) nameBox.focus();
      }
      function applyMoneyStyle() {
        const d = msDraft;
        if (!d) return;
        const p = msPlan(d);
        if (!p.spendLeft) { triggerToast(tr('ต้องเหลือกระเป๋าใช้จ่ายอย่างน้อย 1 ใบ', 'Keep at least one spending wallet'), '⚠️'); return; }
        const realId = {};
        const cur = msNewCurrency();
        p.news.forEach(n => {
          const acc = { id: 'acc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), name: n.name, currency: cur, kind: 'spend' };
          state.accounts.push(acc);
          realId[n.key] = acc.id;
        });
        const real = r => realId[r] || r;
        const accOf = r => state.accounts.find(a => a.id === real(r));
        Object.keys(p.kinds).forEach(r => { const a = accOf(r); if (a) a.kind = p.kinds[r]; });
        if (p.mainRef && accOf(p.mainRef)) state.defaultAccountId = real(p.mainRef);
        if (p.salaryRef && accOf(p.salaryRef)) state.salaryAccountId = real(p.salaryRef);
        if (p.topup) state.topup = { from: real(p.topup.from), to: real(p.topup.to), amount: p.topup.amount };
        if (p.cardRef && p.card) {
          const a = accOf(p.cardRef);
          if (a && p.card.limit) a.limit = p.card.limit;
          if (a && p.card.dueDay) a.dueDay = p.card.dueDay;
        }
        state.moneyStyleAsked = true;
        saveState();
        closeMoneyStyle();
        renderAll();
        triggerToast(tr('ตั้งค่ากระเป๋าแล้ว เปลี่ยนเองได้ที่ ตั้งค่า → กระเป๋าเงินและสกุลเงิน', 'Wallets set. Change them in Settings → Wallets & currencies'), '🧭', { duration: 6000 });
      }
      (function wireMoneyStyle() {
        const box = document.getElementById('moneyStyleChoices');
        if (box) {
          box.addEventListener('click', e => {
            if (!msDraft) return;
            const a = e.target.closest('[data-ms-q]');
            if (a) { msAnswer(a.getAttribute('data-ms-q'), a.getAttribute('data-ms-v')); return; }
            if (e.target.closest('#msBackBtn')) { msGo(msDraft.step - 1); return; }
            if (e.target.closest('#msNextBtn')) { msGo(msDraft.step + 1); return; }
            if (e.target.closest('#msSkipQBtn')) { msDraft['q' + (msDraft.step + 1)] = ''; msGo(msDraft.step + 1); return; }
            if (e.target.closest('#msApplyBtn')) applyMoneyStyle();
          });
          box.addEventListener('change', e => {
            if (!msDraft) return;
            const t = e.target;
            if (t.hasAttribute('data-ms-save')) { msDraft.saveKinds[t.getAttribute('data-ms-save')] = t.value; return; }
            if (t.hasAttribute('data-ms-savenew')) { msDraft.saveNewKind = t.value; return; }
            const f = MS_FIELDS[t.id];
            if (!f) return;
            msDraft[f] = t.value;
            if (t.tagName === 'SELECT') {
              renderMoneyStyle();
              const nb = document.getElementById(t.id.replace('Sel', 'Name'));
              if (nb && t.value === MS_NEW) nb.focus();
            }
          });
          box.addEventListener('input', e => {
            if (!msDraft) return;
            const f = MS_FIELDS[e.target.id];
            if (f && e.target.tagName === 'INPUT') msDraft[f] = e.target.value;
          });
        }
        const skip = document.getElementById('moneyStyleSkipBtn');
        if (skip) skip.addEventListener('click', closeMoneyStyle);
        const open = document.getElementById('moneyStyleOpenBtn');
        if (open) open.addEventListener('click', openMoneyStyle);
        if (typeof closeOnOutsideTap === 'function') closeOnOutsideTap('moneyStyleModal', closeMoneyStyle);
      })();
      window.openMoneyStyle = openMoneyStyle;
      window.msPlan = d => msPlan(Object.assign(msFreshDraft(), d)); // (for the tests)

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
        const opts = state.accounts.map(a => `<option value="${escapeHtml(a.id)}">${escapeHtml(walletLabel(a))}</option>`).join('');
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

