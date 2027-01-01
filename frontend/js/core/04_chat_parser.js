      // --- 💬 SMART CHAT PARSER (SUPPORTS MULTI-CURRENCY WITHOUT SPACES LIKE 75USD) ---
      let userManuallyChangedCurrency = false;

      function getSelectedAccountDefaultCurrency() {
        const acc = state.accounts.find(a => a.id === transactionAccountSelect.value) || defaultAccount();
        return acc ? normalizeCurrencyCode(acc.currency) : 'THB';
      }

      function getFallbackTag() {
        return state.tags.find(t => t.id === 'other') || state.tags[0] || {
          id: 'other',
          name: 'อื่นๆ',
          type: 'expense',
          color: '#404040'
        };
      }

      // Length of the keyword if it matches the note, otherwise 0.
      // Very short latin keywords (ot, nt, sf, mk ...) must match as a whole word so they do not hit unrelated words.
      function keywordMatchLength(lowerNote, keyword) {
        const k = String(keyword == null ? '' : keyword).toLowerCase().trim();
        if (!k) return 0;
        if (/^[a-z0-9]{1,3}$/.test(k)) {
          return new RegExp('(^|[^a-z0-9])' + k + '(?![a-z0-9])').test(lowerNote) ? k.length : 0;
        }
        return lowerNote.includes(k) ? k.length : 0;
      }

      function parseChatMessage(rawText) {
        const text = thaiDigitsToAscii(rawText || '').trim();
        if (!text) return null;

        let explicitTag = null;
        const hashMatch = text.match(/#([^\s]+)/);
        if (hashMatch) {
          const hashName = hashMatch[1].toLowerCase();
          explicitTag = state.tags.find(t => t.name.toLowerCase().includes(hashName));
        }

        // Currency typed in the text (code, symbol or Thai word). Words of currencies that are not switched on
        // are still recognised, so the entry is stopped instead of silently being saved as baht.
        const textNoTags = text.replace(/#[^\s]+/g, ' ');
        let detectedCurrency = detectCurrencyInText(textNoTags);

        let cleaned = stripCurrencyTokens(textNoTags)
          .replace(/บาท|บ\.|\bbaht\b/gi, ' ')
          .replace(/\s+/g, ' ')
          .trim();

        // "7-11" is a shop name, not a number or a minus sign
        cleaned = cleaned.replace(/7\s*-\s*11|7\s*-?\s*eleven|seven\s*eleven/gi, 'เซเว่น');

        // Past-date words: "เมื่อวาน" (yesterday) and "เมื่อวานซืน" (two days ago)
        let dateShift = 0;
        const dateWord = cleaned.match(/เมื่อวานซืน|วานซืน|เมื่อวานนี้|เมื่อวาน|วานนี้|the day before yesterday|day before yesterday|yesterday/i);
        if (dateWord) {
          dateShift = /ซืน|before/i.test(dateWord[0]) ? -2 : -1;
          cleaned = cleaned.replace(dateWord[0], ' ').replace(/\s+/g, ' ').trim();
        }

        // Amount shortcuts: 1.5k, 2พัน, 3หมื่น, 1แสน
        cleaned = cleaned.replace(
          /(\d+(?:,\d{3})*(?:\.\d+)?)\s*(k(?![a-z0-9])|พัน(?![ก-๛])|หมื่น(?![ก-๛])|แสน(?![ก-๛])|ล้าน(?![ก-๛]))/gi,
          (m, num, unit) => {
            const base = parseFloat(num.replace(/,/g, ''));
            const mult = /^k/i.test(unit) ? 1000 : (unit.indexOf('พัน') === 0 ? 1000 : (unit.indexOf('หมื่น') === 0 ? 10000 : (unit.indexOf('ล้าน') === 0 ? 1000000 : 100000)));
            return String(Math.round(base * mult * 100) / 100);
          }
        );

        const numberRegex = /([+-]?\d+(?:,\d{3})*(?:\.\d+)?)/g;
        let match;
        let lastMatch = null;
        let numberCount = 0;
        while ((match = numberRegex.exec(cleaned)) !== null) {
          lastMatch = match;
          numberCount++;
        }

        if (!lastMatch) {
          return {
            valid: false,
            note: cleaned || text,
            amount: 0,
            detectedCurrency,
            dateShift,
            multipleNumbers: false,
            tag: explicitTag || getFallbackTag()
          };
        }

        const rawNumberStr = lastMatch[0];
        const parsedVal = parseFloat(rawNumberStr.replace(/,/g, ''));
        const amount = round2(Math.abs(parsedVal));

        const beforeNum = cleaned.slice(0, lastMatch.index);
        const afterNum = cleaned.slice(lastMatch.index + rawNumberStr.length);
        const notePart = (beforeNum + ' ' + afterNum).replace(/\s+/g, ' ').trim() || 'รายการทั่วไป';

        let matchedTag = explicitTag;
        const isExplicitIncome = rawNumberStr.startsWith('+');

        if (!matchedTag && !isExplicitIncome) {
          const lowerNote = notePart.toLowerCase();
          if (/น้ำมัน|เติมน้ำมัน|ค่าน้ำมัน|น้ำมันรถ|แก๊สรถ|lpg|ngv|ค่าทางด่วน|ทางด่วน|ค่าจอดรถ|ที่จอดรถ/i.test(lowerNote)) {
            matchedTag = state.tags.find(t => t.id === 'transport');
          }
        }

        if (!matchedTag) {
          // The longest matching keyword wins (ties go to the earlier category).
          const lowerNote = notePart.toLowerCase();
          let bestTag = null;
          let bestLen = 0;
          for (const tag of state.tags) {
            if (tag.id === 'debt') continue; // 2.0: the debt category is never picked from the words
            if (isExplicitIncome && tag.type !== 'income') continue;
            if (tag.name.toLowerCase() === lowerNote) {
              bestTag = tag;
              bestLen = Infinity;
              break;
            }
            if (Array.isArray(tag.keywords)) {
              for (const kw of tag.keywords) {
                const len = keywordMatchLength(lowerNote, kw);
                if (len > bestLen) {
                  bestLen = len;
                  bestTag = tag;
                }
              }
            }
          }
          matchedTag = bestTag;
        }

        if (!matchedTag) {
          if (isExplicitIncome) {
            matchedTag = state.tags.find(t => t.type === 'income') || getFallbackTag();
          } else {
            matchedTag = getFallbackTag();
          }
        }

        return {
          valid: isOkAmount(amount),
          tooBig: Number.isFinite(amount) && amount > MAX_AMOUNT,
          note: notePart,
          amount,
          detectedCurrency,
          dateShift,
          multipleNumbers: numberCount > 1,
          tag: matchedTag,
          hasExplicitTag: !!explicitTag,
          isExplicitIncome
        };
      }

      function extractChatLines(rawText) {
        if (!rawText) return [];
        return rawText.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      }

      // 1.80: a back-dated entry (the word เมื่อวาน / เมื่อวานซืน, or another date in the date field) can carry a period
      // of the day: เช้า / เที่ยง / เย็น–ค่ำ. It is optional and has no default. An entry logged today gets the time it is saved.
      var entryPeriod = '';
      function takeEntryPeriod() { const p = entryPeriod; entryPeriod = ''; return p; }
      // (looked up by id: this can run while the app is still starting, before the page's element names exist)
      function entryIsBackdated() {
        const dIn = document.getElementById('entryDateInput');
        const cIn = document.getElementById('chatInput');
        if (dIn && isDateStr(dIn.value) && dIn.value !== todayStr) return true;
        return !!cIn && extractChatLines(cIn.value).some(l => { const p = parseChatMessage(l); return !!(p && p.dateShift); });
      }
      function renderPeriodChips() {
        const box = document.getElementById('periodChips');
        if (!box) return;
        if (!entryIsBackdated()) { entryPeriod = ''; box.style.display = 'none'; box.innerHTML = ''; return; }
        box.style.display = 'block';
        box.innerHTML = `<p class="text-xs text-neutral-600 mb-1.5">${escapeHtml(tr('ช่วงไหนของวัน (ไม่บังคับ)', 'Time of day (optional)'))}</p>` +
          '<div class="flex flex-wrap gap-2" role="group">' + TIME_PERIODS.map(p => {
            const on = entryPeriod === p.id;
            return `<button type="button" data-period="${p.id}" aria-pressed="${on}" class="period-chip text-sm font-medium border px-3 py-1.5 min-h-[44px] rounded-full transition cursor-pointer ${on ? 'bg-gold-tint border-gold-border text-gold-deep font-bold' : 'bg-canvas border-neutral-200 text-obsidian'}">${p.icon} ${escapeHtml(tr(p.th, p.en))}</button>`;
          }).join('') + '</div>';
      }
      (function wirePeriodChips() {
        const box = document.getElementById('periodChips');
        if (box) box.addEventListener('click', e => {
          const b = e.target.closest('[data-period]');
          if (!b) return;
          const id = b.getAttribute('data-period');
          entryPeriod = entryPeriod === id ? '' : id;
          renderPeriodChips();
        });
        const dIn = document.getElementById('entryDateInput');
        if (dIn) ['input', 'change'].forEach(ev => dIn.addEventListener(ev, renderPeriodChips));
      })();

      function updateChatPreview(showValidationError) {
        if (typeof refreshEntryWallets === 'function') refreshEntryWallets(false); // 2.0: payable wallets, or all for a transfer
        updateChatPreviewCore(showValidationError);
        renderPeriodChips();
      }

      function updateChatPreviewCore(showValidationError) {
        const val = chatInput.value;
        const overrideId = overrideTagSelect.value;
        const lines = extractChatLines(val);

        if (lines.length > 1) {
          const parsedLines = lines.map(l => parseChatMessage(l)).filter(p => p && p.valid);
          if (parsedLines.length === 0) {
            previewText.innerHTML = `<span class="text-rose-600 font-bold">${escapeHtml(tr('ไม่พบตัวเลขจำนวนเงินในข้อความที่วาง', 'No amounts found in the pasted text'))}</span>`;
            previewTagBadge.innerHTML = '';
            return;
          }

          // 1.70: income lines are not added to the spending total (they are shown on their own)
          const pickedTag = overrideId !== 'auto' && overrideId !== 'transfer' ? state.tags.find(t => t.id === overrideId) : null;
          const isIncomeLine = p => overrideId !== 'transfer' && (pickedTag ? pickedTag.type === 'income' : !!(p.tag && p.tag.type === 'income')) && !savingsIntentOf(p, p.note || '');
          const sumOf = list => round2(list.reduce((s, p) => s + p.amount, 0));
          const incomeSum = sumOf(parsedLines.filter(isIncomeLine));
          const spendSum = sumOf(parsedLines.filter(p => !isIncomeLine(p)));
          const sampleCurr = parsedLines[0].detectedCurrency || (userManuallyChangedCurrency ? transactionCurrencySelect.value : getSelectedAccountDefaultCurrency());
          const n = parsedLines.length;
          const nText = tr(n + ' รายการ', n + (n === 1 ? ' entry' : ' entries'));
          const strong = s => `<strong class="text-obsidian tabular-nums">${s}</strong>`;
          const parts = [escapeHtml(tr('📦 วางข้อความยาว: พบ ', '📦 Pasted text: ')) + strong(escapeHtml(nText))];
          if (spendSum > 0 || incomeSum === 0) parts.push(escapeHtml(tr(overrideId === 'transfer' ? 'ยอดโอน ' : 'รายจ่ายรวม ', overrideId === 'transfer' ? 'Transfers ' : 'Spending ')) + strong(formatMoneyRaw(spendSum, sampleCurr)));
          if (incomeSum > 0) parts.push(escapeHtml(tr('รายรับรวม ', 'Income ')) + strong('+' + formatMoneyRaw(incomeSum, sampleCurr)));
          previewText.innerHTML = parts.join(' • ');
          previewTagBadge.innerHTML = `
            <span class="bg-gold-tint border border-gold-border px-3 py-1 rounded-full inline-flex items-center gap-1 text-xs text-gold-deep font-bold">
              ${escapeHtml(tr('✨ แตกบันทึกแยก ' + n + ' รายการ', '✨ Saved as ' + nText))}
            </span>
          `;
          return;
        }

        const parsed = parseChatMessage(val);

        if (!parsed) {
          if (!userManuallyChangedCurrency) {
            transactionCurrencySelect.value = getSelectedAccountDefaultCurrency();
          }
          if (showValidationError) {
            previewText.innerHTML = `<span class="text-rose-600 font-bold">${escapeHtml(tr('กรุณาพิมพ์ชื่อรายการและตัวเลข เช่น "กาแฟ 65"', 'Type a name and an amount, e.g. "coffee 65"'))}</span>`;
          } else {
            previewText.textContent = 'พิมพ์ชื่อรายการและตัวเลข เช่น กาแฟ 65';
          }
          previewTagBadge.innerHTML = '';
          return;
        }

        if (parsed.detectedCurrency && !isCurrencyEnabled(parsed.detectedCurrency)) {
          previewText.innerHTML = `<span class="text-rose-600 font-bold">${escapeHtml(tr('สกุลเงิน ' + parsed.detectedCurrency + ' ยังไม่ได้เปิดใช้', parsed.detectedCurrency + ' is not switched on'))}</span> • ${escapeHtml(tr('เพิ่มได้ที่ ตั้งค่า → สกุลเงิน', 'Add it in Settings → Currencies'))}`;
          previewTagBadge.innerHTML = '';
          return;
        }

        const effectiveCurrency = parsed.detectedCurrency
          ? parsed.detectedCurrency
          : (userManuallyChangedCurrency ? transactionCurrencySelect.value : getSelectedAccountDefaultCurrency());

        transactionCurrencySelect.value = effectiveCurrency;

        if (overrideId === 'transfer') {
          previewText.innerHTML = `${escapeHtml(tr('โอนเงิน: ', 'Transfer: '))}<strong class="text-obsidian">${escapeHtml(parsed.note)}</strong> • <strong class="text-obsidian tabular-nums">${formatMoneyRaw(parsed.amount, effectiveCurrency)}</strong>`;
          previewTagBadge.innerHTML = `
            <span class="bg-white border px-3 py-1 rounded-full inline-flex items-center gap-1.5 text-xs text-amber-700 font-bold border-amber-300">
              <span class="w-2.5 h-2.5 rounded-full inline-block bg-amber-500"></span>
              ${escapeHtml(tr('โอนเงินข้ามบัญชี', 'Transfer between wallets'))}
            </span>
          `;
          return;
        }

        let finalTag = parsed.tag;
        if (overrideId !== 'auto' && overrideId !== 'transfer') {
          const found = state.tags.find(t => t.id === overrideId);
          if (found) finalTag = found;
        }

        const typeLabel = finalTag.type === 'income' ? tr('รายรับ', 'income') : tr('รายจ่าย', 'expense');
        if (parsed.valid) {
          const dateHint = parsed.dateShift ? ` • 📅 ${escapeHtml(parsed.dateShift === -1 ? tr('เมื่อวาน', 'yesterday') : tr('เมื่อวานซืน', 'the day before yesterday'))}` : '';
          const numberHint = parsed.multipleNumbers ? ` <span class="text-amber-700 font-bold">${escapeHtml(tr('(พบหลายตัวเลข ใช้ตัวสุดท้ายเป็นจำนวนเงิน)', '(several numbers: the last one is the amount)'))}</span>` : '';
          previewText.innerHTML = `<strong class="text-obsidian">${escapeHtml(parsed.note)}</strong> • <strong class="text-obsidian tabular-nums">${formatMoneyRaw(parsed.amount, effectiveCurrency)}</strong>${dateHint}${numberHint}`;
        } else {
          previewText.innerHTML = `<strong>${escapeHtml(parsed.note)}</strong> • <span class="text-rose-600 font-bold">${escapeHtml(parsed.tooBig ? tr('จำนวนเงินมากเกินไป (สูงสุด 999,999,999.99)', 'Amount too large (max 999,999,999.99)') : tr('กรุณาใส่จำนวนเงินมากกว่า 0', 'Enter an amount above 0'))}</span>`;
        }

        // 1.56: the app could not tell the category (it would be "อื่นๆ"): offer a button to choose one.
        // After choosing, the chosen category stays a button so it can be changed again.
        const couldNotTell = parsed.valid && overrideId === 'auto' && finalTag.id === 'other' && !parsed.hasExplicitTag && pickableTags().length > 0;
        const pickedHere = parsed.valid && previewPickedTag && overrideId === previewPickedTag;
        if (couldNotTell) {
          previewTagBadge.innerHTML = `
            <button type="button" id="previewPickTagBtn" class="bg-amber-50 border border-amber-300 px-3 py-1.5 min-h-[36px] rounded-full inline-flex items-center gap-1.5 text-xs text-amber-900 font-bold cursor-pointer active:scale-95 transition">
              ❓ ${escapeHtml(tr('อื่นๆ • เลือกหมวด', 'Other • choose a category'))} ▾
            </button>
          `;
        } else if (pickedHere) {
          previewTagBadge.innerHTML = `
            <button type="button" id="previewPickTagBtn" class="bg-white border px-3 py-1.5 min-h-[36px] rounded-full inline-flex items-center gap-1.5 text-xs text-obsidian font-bold cursor-pointer active:scale-95 transition" style="border-color:${escapeHtml(finalTag.color)};">
              <span class="w-2.5 h-2.5 rounded-full inline-block" style="background:${escapeHtml(finalTag.color)}"></span>
              ${escapeHtml(finalTag.name)} • ${escapeHtml(tr('เปลี่ยน', 'change'))} ▾
            </button>
          `;
        } else {
        previewTagBadge.innerHTML = `
          <span class="bg-white border px-3 py-1 rounded-full inline-flex items-center gap-1.5 text-xs text-obsidian font-bold" style="border-color:${escapeHtml(finalTag.color)};">
            <span class="w-2.5 h-2.5 rounded-full inline-block" style="background:${escapeHtml(finalTag.color)}"></span>
            ${escapeHtml(isEn() ? catNameOut(finalTag.name) + ' (' + typeLabel + ')' : finalTag.name + ' (' + typeLabel + ')')}
          </span>
        `;
        }

        // Savings preview: tell which goal the money goes to before sending
        if (parsed.valid) {
          const goalHit = goalHitForParsed(parsed);
          const savingsIntent = overrideId === 'auto' && savingsIntentOf(parsed, val);
          if (goalHit || savingsIntent) {
            const goals = state.goals || [];
            let label = tr('🐷 เงินออมและเงินเก็บ', '🐷 Savings');
            if (goalHit) label += ' • 🎯 ' + goalHit.name;
            else if (goals.length === 1) label += ' • 🎯 ' + goals[0].name;
            else if (goals.length >= 2) label += tr(' • จะถามว่าเข้าเป้าหมายไหน', ' • you will be asked which goal');
            previewTagBadge.innerHTML = `
              <span class="bg-gold-tint border border-gold-border px-3 py-1 rounded-full inline-flex items-center gap-1.5 text-xs text-gold-deep font-bold break-words">
                ${escapeHtml(label)}
              </span>
            `;
          }
        }
      }

      chatInput.addEventListener('input', () => {
        chatInput.style.height = 'auto';
        chatInput.style.height = Math.min(chatInput.scrollHeight, 160) + 'px';
        updateChatPreview(false);
      });
      chatInput.addEventListener('focus', () => {
        setTimeout(() => {
          const mainScroll = document.getElementById('main-scroll');
          if (mainScroll) {
            if (typeof mainScroll.scrollTo === 'function') mainScroll.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }, 150);
      });
      overrideTagSelect.addEventListener('change', () => {
        const isTransfer = overrideTagSelect.value === 'transfer';
        transferToAccountGroup.style.display = isTransfer ? 'block' : 'none';
        currencySelectorGroup.style.display = isTransfer ? 'none' : 'block';
        updateChatPreview(false);
      });

      transactionCurrencySelect.addEventListener('change', () => {
        userManuallyChangedCurrency = true;
        updateChatPreview(false);
      });

      transactionAccountSelect.addEventListener('change', () => {
        userManuallyChangedCurrency = false;
        transactionCurrencySelect.value = getSelectedAccountDefaultCurrency();
        updateChatPreview(false);
      });

      // one listener for the box: the chips are rebuilt from what you type most often
      const chatHintsBoxEl = document.getElementById('chatHintsContainer');
      if (chatHintsBoxEl) chatHintsBoxEl.addEventListener('click', (ev) => {
        const btn = ev.target.closest('.hint-chip');
        if (!btn) return;
        {
          userManuallyChangedCurrency = false;
          chatInput.value = btn.getAttribute('data-sample');
          chatInput.focus();
          updateChatPreview(false);
        }
      });

