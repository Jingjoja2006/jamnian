      // --- ⚡ ONE-TAP FAVORITES CHIPS ENGINE ---
      let isFavoritesExpanded = false;
      let lastFavTap = { title: '', at: 0 };

      function syncFavoritesPanelVisibility() {
        const show = state.showFavorites !== false;
        const panel = document.getElementById('quickFavoritesPanel');
        const hints = document.getElementById('chatHintsContainer');
        const toggle = document.getElementById('settingsShowFavoritesToggle');
        if (panel) panel.style.display = show ? 'block' : 'none';
        // 1.49: one or the other on home: the quick-add buttons, or (when they are switched off) the "ใช้บ่อย" chips
        if (hints) hints.style.display = show ? 'none' : 'flex';
        if (toggle) toggle.checked = show;
      }

      const toggleFavoritesExpandBtn = document.getElementById('toggleFavoritesExpandBtn');
      if (toggleFavoritesExpandBtn) {
        toggleFavoritesExpandBtn.addEventListener('click', () => {
          isFavoritesExpanded = !isFavoritesExpanded;
          if (isFavoritesExpanded) {
            quickFavoritesContainer.style.maxHeight = 'none';
            toggleFavoritesExpandBtn.textContent = '▲ ย่อลง';
          } else {
            quickFavoritesContainer.style.maxHeight = '82px';
            toggleFavoritesExpandBtn.textContent = '▼ ดูเพิ่มเติม';
          }
        });
      }

      const settingsShowFavoritesToggle = document.getElementById('settingsShowFavoritesToggle');
      if (settingsShowFavoritesToggle) {
        settingsShowFavoritesToggle.addEventListener('change', () => {
          state.showFavorites = settingsShowFavoritesToggle.checked;
          saveState();
          syncFavoritesPanelVisibility();
          if (typeof renderChatHints === 'function') renderChatHints();
        });
      }

      function renderFavorites() {
        syncFavoritesPanelVisibility();

        // 2.0: the top-up button (a set transfer, e.g. holding → spending 1,000) comes first when it is set
        let topupChip = '';
        if (typeof topupValid === 'function' && topupValid()) {
          const toAcc = state.accounts.find(a => a.id === state.topup.to);
          // short like the other buttons; the wallet's name is read aloud and shown in the toast after the tap
          const topLabel = tr('เติมเงิน', 'Top up');
          topupChip = `<button type="button" id="topupQuickBtn" class="flex items-center gap-2 bg-gold-tint hover:bg-gold/15 border border-gold-border px-3.5 py-2 rounded-xl text-sm font-bold text-gold-deep transition active:scale-95 cursor-pointer" aria-label="${escapeHtml(topLabel + ' ' + walletNameOut(toAcc.name) + ' ' + state.topup.amount)}" title="${escapeHtml(topLabel + ' → ' + walletNameOut(toAcc.name))}">
              <span>🔁 ${escapeHtml(topLabel)}</span>
              <span class="font-bold border-l border-gold-border/60 pl-2 tabular-nums">${isPrivacyOn() ? '•••' : state.topup.amount}</span>
            </button>`;
        }
        if (state.favorites.length === 0 && !topupChip) {
          quickFavoritesContainer.innerHTML = `<span class="text-sm text-neutral-600">ยังไม่มีปุ่มลัด กด "ตั้งค่า" เพื่อเพิ่มรายการที่ใช้บ่อย</span>`;
        } else {
          quickFavoritesContainer.innerHTML = topupChip + state.favorites.map(fav => `
            <button type="button" class="favorite-action-btn flex items-center gap-2 bg-gold-tint hover:bg-gold/15 border border-gold-border px-3.5 py-2 rounded-xl text-sm font-bold text-gold-deep transition active:scale-95 cursor-pointer" data-title="${escapeHtml(fav.title)}" data-amount="${fav.amount}">
              <span>${escapeHtml(fav.title)}</span>
              <span class="font-bold border-l border-gold-border/60 pl-2 tabular-nums">${isPrivacyOn() ? '•••' : fav.amount}</span>
            </button>
          `).join('');
        }

        const toggleBtn = document.getElementById('toggleFavoritesExpandBtn');
        if (toggleBtn) {
          if (state.favorites.length >= 5 || quickFavoritesContainer.scrollHeight > 86) {
            toggleBtn.style.display = 'inline-block';
            toggleBtn.textContent = isFavoritesExpanded ? '▲ ย่อลง' : '▼ ดูเพิ่มเติม';
          } else {
            toggleBtn.style.display = 'none';
          }
        }

        const topBtn = document.getElementById('topupQuickBtn');
        if (topBtn) topBtn.addEventListener('click', () => { if (typeof doTopup === 'function') doTopup(); });

        quickFavoritesContainer.querySelectorAll('.favorite-action-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            const title = btn.getAttribute('data-title');
            const amount = round2(parseFloat(btn.getAttribute('data-amount')));
            if (!isOkAmount(amount)) return;
            // 2.0: a double tap saves once (the same button again within 0.6 s is ignored)
            const nowMs = Date.now();
            if (lastFavTap.title === title && nowMs - lastFavTap.at < 600) return;
            lastFavTap = { title, at: nowMs };

            const selectedAcc = state.accounts.find(a => a.id === transactionAccountSelect.value) || state.accounts[0];
            const chosenCurrency = normalizeCurrencyCode(selectedAcc.currency);
            const txDate = entryDateInput.value || todayStr;
            const parsed = parseChatMessage(`${title} ${amount}`);
            const chosenTag = parsed ? parsed.tag : getFallbackTag();

            const newTx = {
              id: 'tx_fav_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
              date: txDate,
              note: title,
              amount: amount,
              tagId: chosenTag.id,
              tagName: chosenTag.name,
              tagColor: chosenTag.color,
              type: chosenTag.type === 'income' ? 'income' : 'expense',
              accountId: selectedAcc.id,
              accountName: selectedAcc.name,
              currency: chosenCurrency
            };

            const favGoal = (parsed && !parsed.hasExplicitTag && !parsed.isExplicitIncome && chosenTag.type !== 'income') ? goalForNote(title) : null;
            if (favGoal) {
              newTx.tagId = 'savings';
              newTx.tagName = '🐷 เงินออมและเงินเก็บ';
              newTx.tagColor = '#D4AF37';
              newTx.type = 'expense';
              newTx.goalId = favGoal.id;
            }

            // 1.82: a quick button for today keeps the period picked for the typed back-dated entry
            stampNewTx(newTx, txDate === todayStr ? '' : takeEntryPeriod());
            state.transactions.unshift(newTx);
            markDataModified();
            renderAll();
            if (typeof renderPeriodChips === 'function') renderPeriodChips();
            triggerToast(`บันทึกด่วน "${title}" เรียบร้อยแล้ว${favGoal ? savingsToastTarget(favGoal.id, chosenCurrency) : ''}`, '⚡');
          });
        });

        settingsFavoritesList.innerHTML = state.favorites.map(fav => `
          <div class="flex items-center justify-between bg-neutral-50 p-3 rounded-xl border border-neutral-200 text-sm">
            <div class="flex items-center gap-2.5">
              <span class="font-bold text-obsidian">${escapeHtml(fav.title)}</span>
              <span class="text-neutral-600 font-bold tabular-nums">${isPrivacyOn() ? '•••' : fav.amount}</span>
            </div>
            <button type="button" class="text-neutral-500 hover:text-rose-600 font-bold text-lg px-2 py-0.5 cursor-pointer" data-remove-fav="${escapeHtml(fav.id)}">×</button>
          </div>
        `).join('');

        settingsFavoritesList.querySelectorAll('[data-remove-fav]').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-remove-fav');
            const fav = state.favorites.find(f => f.id === id);
            if (!fav) return;
            // 1.49: asks first, like every other delete
            openActionConfirm({
              tone: 'danger',
              icon: '🗑️',
              title: 'ลบปุ่มลัดนี้ใช่หรือไม่?',
              lines: [fav.title + ' • ' + formatValueByCurrency(fav.amount, 'THB'), 'รายการที่บันทึกด้วยปุ่มนี้แล้วยังอยู่ครบ'],
              confirmLabel: 'ลบปุ่มลัด',
              onConfirm: () => {
                state.favorites = state.favorites.filter(f => f.id !== id);
                saveState();
                renderFavorites();
                updateSettingsSummaries();
                triggerToast('ลบปุ่มลัดแล้ว', '🗑️');
              }
            });
          });
        });
      }

      addFavoriteForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = newFavoriteTitle.value.trim();
        const amount = round2(parseFloat(newFavoriteAmount.value));
        if (!title || !isOkAmount(amount)) return;

        state.favorites.push({
          id: 'fav_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          title: title,
          amount: amount
        });

        newFavoriteTitle.value = '';
        newFavoriteAmount.value = '';
        saveState();
        renderFavorites();
        triggerToast('เพิ่มปุ่มลัดจดด่วนสำเร็จ', '⚡');
      });

