      // --- 💳 2.0: CREDIT CARD WALLETS ---
      // A wallet of kind 'credit'. Swiping = an ordinary expense from the card (categories, lifestyle / bills and the
      // salary card count it on the day of the swipe). Paying the card = a transfer bank → card: not income, not
      // spending, not savings. The card's balance (opening + entries) is minus what is owed; above 0 it was overpaid.
      // Settings on the wallet: { limit, statementDay, dueDay, payFrom } (checked in sanitizeAccounts).

      // "2026-02-31" → "2026-02-28": the day in that month, or its last day
      function cardDayIn(y, m, day) {
        while (m < 1) { m += 12; y--; }
        while (m > 12) { m -= 12; y++; }
        const last = new Date(y, m, 0).getDate();
        return y + '-' + String(m).padStart(2, '0') + '-' + String(Math.min(day, last)).padStart(2, '0');
      }
      // the numbers of a card: owed / overpaid now, the installments still to come on it, the limit left
      function cardInfo(acc) {
        const balance = accountBalance(acc);
        const owed = round2(Math.max(0, -balance));
        const overpaid = round2(Math.max(0, balance));
        // installments paid with this card: the periods not posted yet still use up the limit
        const instLeft = round2((state.installments || [])
          .filter(i => i && i.cardId === acc.id && !i.finishedDate && Number(i.paidCount) < Number(i.months))
          .reduce((s, i) => s + installmentRemaining(i), 0));
        const limit = Number(acc.limit) > 0 ? round2(acc.limit) : 0;
        const available = limit > 0 ? round2(Math.max(0, limit - owed - instLeft + overpaid)) : 0;
        return { balance, owed, overpaid, instLeft, limit, available, currency: normalizeCurrencyCode(acc.currency) };
      }
      // 2.0: "match the bank" for a card. The user types what the bank app shows: the limit left ('available') or the
      // amount owed ('owed'). Returns { ok, owed, text } where owed < 0 means overpaid and text is the live preview.
      // From available A: used = limit - A; owed = used - instLeft (installments not posted yet still use up the limit).
      function cardReconcileBy(acc) {
        const has = Number(acc.limit) > 0;
        if (acc.reconcileBy === 'owed') return 'owed';
        if (acc.reconcileBy === 'available' && has) return 'available';
        return has ? 'available' : 'owed';
      }
      function cardReconcileCalc(acc, by, raw) {
        const i = cardInfo(acc);
        const s = String(raw == null ? '' : raw).trim();
        const v = s === '' ? NaN : Number(s);
        const fmtN = n => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
        const m = n => formatValueByCurrency(n, acc.currency);
        if (!Number.isFinite(v)) return { ok: false, owed: 0, text: '' };
        if (by === 'available') {
          if (!(i.limit > 0) || v < 0 || v > i.limit * 2) return { ok: false, owed: 0, text: '' };
          const used = round2(i.limit - v);
          const owed = round2(used - i.instLeft);
          const res = owed < 0 ? tr('จ่ายเกิน ', 'overpaid ') + m(-owed) : owed > 0 ? tr('ค้างชำระ ', 'owed ') + m(owed) : tr('ไม่มียอดค้าง', 'nothing owed');
          const text = tr('ใช้วงเงินไปแล้ว ', 'Limit used ') + fmtN(used) + ' (' + fmtN(i.limit) + ' − ' + fmtN(v) + ')' +
            (i.instLeft > 0 ? ' − ' + tr('ผ่อนที่ยังไม่ตัดงวด ', 'installments not posted yet ') + fmtN(i.instLeft) : '') + ' = ' + res;
          return { ok: true, owed, text };
        }
        if (v < 0 || v > 999999999.99) return { ok: false, owed: 0, text: '' };
        const owed = round2(v);
        return { ok: true, owed, text: '= ' + (owed > 0 ? tr('ค้างชำระ ', 'owed ') + m(owed) : tr('ไม่มียอดค้าง', 'nothing owed')) };
      }
      // the panel under the card's "🏦 ปรับยอดให้ตรงกับธนาคาร" row
      function cardReconcilePanelHtml(acc, by, okBtn, noBtn, panelBox) {
        const id = escapeHtml(acc.id);
        const has = Number(acc.limit) > 0;
        const opt = (val, label, disabled, note) => `<label class="flex items-center gap-2 min-h-[44px] cursor-pointer select-none ${disabled ? 'opacity-60' : ''}">
              <input type="radio" name="cardReconcileBy" value="${val}" data-reconcile-by="${val}" class="shrink-0" ${by === val ? 'checked' : ''} ${disabled ? 'disabled' : ''}>
              <span class="min-w-0 flex-1 text-sm text-obsidian leading-relaxed">${escapeHtml(label)}${note ? ` <span class="text-xs text-neutral-600" data-reconcile-note>(${escapeHtml(note)})</span>` : ''}</span></label>`;
        return `<div class="px-3 pb-3"><div class="${panelBox}" data-reconcile-card-panel>
              <p class="text-xs font-bold text-obsidian leading-relaxed">${escapeHtml(tr('ใส่ยอดที่เห็นในแอปธนาคาร', 'Type what you see in your bank app'))}</p>
              ${opt('available', tr('วงเงินคงเหลือ', 'Limit left'), !has, has ? '' : tr('ตั้งวงเงินก่อน', 'Set the limit first'))}
              ${opt('owed', tr('ยอดค้างชำระ', 'Amount owed'), false, '')}
              <label class="block text-xs font-bold text-obsidian" for="reconcileInput">${escapeHtml(by === 'available' ? tr('วงเงินคงเหลือ', 'Limit left') : tr('ยอดค้างชำระ', 'Amount owed'))} (${escapeHtml(acc.currency)})</label>
              <input type="number" id="reconcileInput" class="input min-w-0" min="0" step="0.01" inputmode="decimal" placeholder="${escapeHtml(tr('เช่น 113988', 'e.g. 113988'))}">
              <p class="text-xs text-neutral-700 leading-relaxed min-h-[1.6em]" data-reconcile-preview></p>
              <div class="grid grid-cols-2 gap-2">
                <button type="button" data-wallet-panel-close="${id}" class="${noBtn}">${escapeHtml(tr('ยกเลิก', 'Cancel'))}</button>
                <button type="button" data-reconcile-save="${id}" class="${okBtn}">${escapeHtml(tr('ปรับยอด', 'Match'))}</button>
              </div>
            </div></div>`;
      }
      // the next due date on or after the given day ('' without a due day)
      function cardNextDue(acc, from) {
        const d = from || todayStr;
        if (!acc || !acc.dueDay) return '';
        const y = parseInt(d.slice(0, 4), 10), m = parseInt(d.slice(5, 7), 10);
        const here = cardDayIn(y, m, acc.dueDay);
        return here >= d ? here : cardDayIn(y, m + 1, acc.dueDay);
      }
      // the latest due date on or before the given day (strict: before it); '' without a due day
      function cardPrevDue(acc, from, strict) {
        if (!acc || !acc.dueDay) return '';
        const d = from || todayStr;
        const y = parseInt(d.slice(0, 4), 10), m = parseInt(d.slice(5, 7), 10);
        const here = cardDayIn(y, m, acc.dueDay);
        return (strict ? here < d : here <= d) ? here : cardDayIn(y, m - 1, acc.dueDay);
      }
      // the card's balance with the entries up to and including the given day (minus = owed)
      function cardBalanceAsOf(acc, date) {
        let s = Number(acc.opening) || 0;
        (state.transactions || []).forEach(t => { if (t.date <= date) s += txBalanceEffect(t, acc); });
        return round2(s);
      }
      // ----- 2.0: automatic card payment (acc.autoPay, acc.lastAutoPay 'YYYY-MM-DD' = the last due date handled) -----
      // the spending wallet the card is paid from (same currency); null when the card has none set
      function cardAutoPayFrom(acc) {
        const f = acc && acc.payFrom ? (state.accounts || []).find(a => a.id === acc.payFrom) : null;
        return f && f.id !== acc.id && accountKindOf(f.id) === 'spend' && normalizeCurrencyCode(f.currency) === normalizeCurrencyCode(acc.currency) ? f : null;
      }
      // what is missing before the switch can be on: [] = ready
      function cardAutoPayMissing(acc) {
        const out = [];
        if (!cardAutoPayFrom(acc)) out.push(tr('เลือกบัญชีที่ใช้จ่ายบัตรก่อน', 'Choose the wallet to pay the card from first'));
        if (!(Number(acc.dueDay) >= 1)) out.push(tr('ตั้งวันครบกำหนดชำระก่อน', 'Set the due day first'));
        return out;
      }
      function cardAutoPayOn(acc) {
        return !!acc && acc.autoPay === true && accountKindOf(acc.id) === 'credit' && cardAutoPayMissing(acc).length === 0;
      }
      function setCardAutoPay(id, on) {
        const acc = state.accounts.find(a => a.id === id);
        if (!acc || accountKindOf(acc.id) !== 'credit') return;
        if (on) {
          if (cardAutoPayMissing(acc).length) { renderAccounts(); return; }
          acc.autoPay = true;
          acc.lastAutoPay = cardPrevDue(acc, todayStr, true); // turning it on does not pay past due dates
        } else delete acc.autoPay;
        saveState();
        renderAll();
        triggerToast(on ? tr('เปิดชำระบัตรอัตโนมัติแล้ว ตัดเต็มยอดค้างทุกวันครบกำหนด', 'Automatic card payment is on: the full amount owed is paid on each due date')
          : tr('ปิดชำระบัตรอัตโนมัติแล้ว จ่ายเองได้ตามสะดวก', 'Automatic card payment is off: pay whenever you like'), '💳');
      }
      // on each due date (also those missed while the app was closed) the full amount owed on that date goes from the
      // pay-from wallet to the card, once per due date. Returns how many payments were recorded.
      function processCardAutoPay() {
        let posted = 0, changed = false;
        (state.accounts || []).forEach(acc => {
          if (acc.autoPay !== true || accountKindOf(acc.id) !== 'credit') return;
          const latest = cardPrevDue(acc, todayStr, false);
          if (!latest) return;
          const last = isDateStr(acc.lastAutoPay) ? acc.lastAutoPay : cardPrevDue(acc, todayStr, true);
          if (last !== acc.lastAutoPay) { acc.lastAutoPay = last; changed = true; }
          const dues = [];
          for (let d = latest, n = 0; d > last && n < 36; n++) { dues.unshift(d); d = cardPrevDue(acc, addDaysStr(d, -1), false); }
          if (!dues.length) return;
          const from = cardAutoPayFrom(acc);
          dues.forEach(d => {
            if (!from) return; // nothing to pay from: these due dates are skipped, not paid late
            const owed = round2(Math.max(0, -cardBalanceAsOf(acc, d)));
            if (!(owed > 0)) return;
            state.transactions.push({
              id: 'tx_cardauto_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
              date: d,
              note: 'ชำระบัตรอัตโนมัติ ' + acc.name,
              amount: owed,
              tagId: 'transfer',
              tagName: '🔄 โอนเงินข้ามบัญชี',
              tagColor: '#F59E0B',
              type: 'transfer',
              accountId: from.id,
              accountName: from.name,
              toAccountId: acc.id,
              toAccountName: acc.name,
              currency: normalizeCurrencyCode(from.currency)
            });
            posted++;
          });
          acc.lastAutoPay = latest;
          changed = true;
        });
        if (posted > 0) {
          state.transactions.sort((a, b) => b.date.localeCompare(a.date));
          markDataModified();
          triggerToast(tr(`ตัดชำระบัตรอัตโนมัติ ${posted} รายการ`, `${posted} automatic card payment${posted > 1 ? 's' : ''} recorded`), '💳');
        } else if (changed) saveState();
        return posted;
      }
      // the automatic payments recorded on a day for a card: the amount
      function cardAutoPaidOn(acc, date) {
        return round2((state.transactions || []).filter(t => t.type === 'transfer' && t.toAccountId === acc.id && t.date === date && String(t.note || '').indexOf('ชำระบัตรอัตโนมัติ') === 0)
          .reduce((s, t) => s + (Number(t.amount) || 0), 0));
      }
      // the part of a card's wallet page with the switch
      function cardAutoPayHtml(acc) {
        const id = escapeHtml(acc.id);
        const missing = cardAutoPayMissing(acc);
        const on = acc.autoPay === true && !missing.length;
        const from = cardAutoPayFrom(acc);
        const next = cardNextDue(acc);
        const p = 'text-xs text-neutral-600 leading-relaxed';
        return `<div class="bg-white border border-neutral-200 rounded-xl overflow-hidden" data-card-autopay-box="${id}">
              <label class="flex items-center gap-3 min-h-[48px] px-3 py-2 cursor-pointer select-none ${missing.length ? 'opacity-60' : ''}">
                <span class="min-w-0 flex-1 block text-sm text-neutral-800 leading-relaxed">${escapeHtml(tr('ชำระบัตรอัตโนมัติ', 'Pay the card automatically'))}</span>
                <input type="checkbox" class="sr-only peer" data-card-autopay="${id}" ${on ? 'checked' : ''} ${missing.length ? 'disabled' : ''} aria-label="${escapeHtml(tr('ชำระบัตรอัตโนมัติ', 'Pay the card automatically'))}">
                <span class="jn-switch" aria-hidden="true"></span>
              </label>
              <div class="px-3 pb-3 space-y-1">
                <p class="text-xs font-bold text-obsidian leading-relaxed" data-card-autopay-amount>${escapeHtml(tr('ยอดที่ตัด: เต็มยอดค้าง', 'Amount paid: all that is owed'))}</p>
                <p class="${p}" data-card-autopay-hint>${escapeHtml(tr('ปิดไว้ = จ่ายเองตามสะดวก จะจ่ายเท่าไรก็ได้', 'Off = you pay yourself, any amount you like'))}</p>
                ${missing.map(m => `<p class="text-xs text-amber-700 leading-relaxed" data-card-autopay-missing>${escapeHtml(m)}</p>`).join('')}
                ${on && from && next ? `<p class="${p}" data-card-autopay-next>${escapeHtml(tr(`ตัดครั้งถัดไป ${fmtDate(next)} จาก ${walletNameOut(from.name)}`, `Next payment ${fmtDate(next)} from ${walletNameOut(from.name)}`))}</p>` : ''}
              </div>
            </div>`;
      }
      // the installments bought with this card (its wallet page)
      function cardInstallmentsHtml(acc) {
        const list = (state.installments || []).filter(i => i.cardId === acc.id && !i.finishedDate);
        if (!list.length) return '';
        const f = v => formatValueByCurrency(v, acc.currency);
        return `<section class="adv-only" data-wallet-card-installments>
            <h3 class="px-1 pb-1.5 text-xs font-bold text-gold-deep leading-relaxed">${escapeHtml(tr('ผ่อนในบัตรนี้', 'Installments on this card'))}</h3>
            <div class="bg-white border border-neutral-200 rounded-2xl overflow-hidden">${list.map((i, n) => `<div class="px-3 py-2 ${n ? 'border-t border-neutral-100' : ''}" data-card-inst="${escapeHtml(i.id)}">
              <p class="min-w-0 truncate text-sm font-bold text-obsidian leading-relaxed">${escapeHtml(i.title)}</p>
              <p class="text-xs text-neutral-600 leading-relaxed">${escapeHtml(tr(`งวด ${i.paidCount}/${i.months} • เหลือ ${f(installmentRemaining(i))}`, `Payment ${i.paidCount}/${i.months} • ${f(installmentRemaining(i))} left`))}</p>
            </div>`).join('')}</div>
          </section>`;
      }
      // the statement period that holds the given day: from the day after the last statement day to the next one
      function cardStatementPeriod(acc, at) {
        const d = at || todayStr;
        if (!acc || !acc.statementDay) return null;
        const y = parseInt(d.slice(0, 4), 10), m = parseInt(d.slice(5, 7), 10);
        const endHere = cardDayIn(y, m, acc.statementDay);
        const end = d <= endHere ? endHere : cardDayIn(y, m + 1, acc.statementDay);
        const prevEnd = d <= endHere ? cardDayIn(y, m - 1, acc.statementDay) : endHere;
        return { start: addDaysStr(prevEnd, 1), end };
      }
      // what was swiped with the card in that period (expenses from the card, in its currency)
      function cardSwipedIn(acc, period) {
        if (!acc || !period) return 0;
        const cur = normalizeCurrencyCode(acc.currency);
        return round2((state.transactions || []).filter(t => t.type === 'expense' && t.accountId === acc.id && normalizeCurrencyCode(t.currency) === cur &&
          t.date >= period.start && t.date <= period.end).reduce((s, t) => s + (Number(t.amount) || 0), 0));
      }
      // wallets a card can be paid from: the same currency, not the card itself, not another card
      function cardPayFromWallets(card) {
        const cur = normalizeCurrencyCode(card.currency);
        return (state.accounts || []).filter(a => a.id !== card.id && normalizeCurrencyCode(a.currency) === cur && accountKindOf(a.id) !== 'credit');
      }
      function cardPayDefaultFrom(card) {
        const list = cardPayFromWallets(card);
        return list.find(a => a.id === card.payFrom) || list.find(a => a.id === defaultAccountId()) || list.find(a => accountKindOf(a.id) === 'spend') || list[0] || null;
      }

      // ----- Home → 💼 ยอดรวมบัญชี: one block per card -----
      function cardBalanceRowHtml(a) {
        const i = cardInfo(a);
        const f = v => escapeHtml(formatValueByCurrency(v, a.currency));
        const id = escapeHtml(a.id);
        const line = (label, value, tone) => `<div class="flex flex-wrap items-baseline justify-between gap-x-2 text-xs ${tone || 'text-neutral-600'}"><span class="min-w-0">${escapeHtml(label)}</span> <span class="fit-amt shrink-0 tabular-nums font-semibold">${value}</span></div>`;
        // the amount owed has its own line under the name: a long card name and a big amount never share one line
        // (at 320 px with large text they did not fit side by side)
        let owedHtml;
        if (i.overpaid > 0) owedHtml = `<div class="flex flex-wrap items-baseline justify-between gap-x-2"><span class="min-w-0 text-xs font-semibold text-emerald-700">${escapeHtml(tr('จ่ายเกิน', 'Overpaid'))}</span> <span class="fit-amt shrink-0 font-bold tabular-nums text-emerald-700">${f(i.overpaid)}</span></div>`;
        else if (i.owed > 0) owedHtml = `<div class="flex flex-wrap items-baseline justify-between gap-x-2"><span class="min-w-0 text-xs font-semibold text-neutral-600">${escapeHtml(tr('ค้างชำระ', 'Owed'))}</span> <span class="fit-amt shrink-0 font-bold tabular-nums text-rose-600">${f(i.owed)}</span></div>`;
        else owedHtml = `<p class="text-xs font-semibold text-neutral-600">${escapeHtml(tr('ไม่มียอดค้าง', 'Nothing owed'))}</p>`;
        const due = cardNextDue(a);
        return `<div class="bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-sm space-y-1" data-card-row="${id}">
            <p class="truncate font-bold text-obsidian" title="${escapeHtml(tr('บัตรเครดิต', 'Credit card'))}">${escapeHtml(walletLabel(a))}</p>
            ${owedHtml}
            ${i.overpaid > 0 ? `<p class="text-xs text-emerald-700 leading-relaxed">${escapeHtml(tr('(หักกับยอดรูดครั้งถัดไป)', '(taken off your next swipes)'))}</p>` : ''}
            ${i.limit > 0 ? line(tr('วงเงินคงเหลือ', 'Limit left'), f(i.available) + ' / ' + f(i.limit)) : ''}
            ${i.instLeft > 0 ? line(tr('ผ่อนในบัตร', 'Installments on the card'), f(i.instLeft)) : ''}
            ${due ? line(tr('ครบกำหนด', 'Due'), escapeHtml(fmtDate(due))) : ''}
            <button type="button" data-card-pay="${id}" class="w-full bg-white border border-gold-border text-gold-deep text-sm font-bold min-h-[44px] rounded-xl cursor-pointer active:scale-95 transition">💳 ${escapeHtml(tr('ชำระบัตร', 'Pay the card'))}</button>
          </div>`;
      }

      // ----- Settings → the wallet's row → 💳 ตั้งค่าบัตร -----
      function cardCycleText(acc) {
        const p = cardStatementPeriod(acc);
        if (!p) return tr('ตั้งวันตัดรอบบัตร แล้วแอปจะบอกยอดรูดในรอบบัตรนี้', 'Set the statement day to see what you swiped this statement period');
        return tr(`รอบบัตรนี้: ${fmtDate(p.start)} – ${fmtDate(p.end)} • รูดในรอบนี้ ${formatValueByCurrency(cardSwipedIn(acc, p), acc.currency)}`,
          `This statement: ${fmtDate(p.start)} – ${fmtDate(p.end)} • swiped ${formatValueByCurrency(cardSwipedIn(acc, p), acc.currency)}`);
      }
      function cardSettingsPanelHtml(acc, okBtn, noBtn) {
        const id = escapeHtml(acc.id);
        const froms = cardPayFromWallets(acc);
        const def = cardPayDefaultFrom(acc);
        const num = v => (Number(v) > 0 ? escapeHtml(String(v)) : '');
        const lab = 'block text-xs font-bold text-obsidian mb-1';
        // 2.0: on the wallet page the form is always open: no "Cancel" (noBtn is empty), just Save
        return `
            <div class="adv-only bg-white border border-gold-border rounded-xl p-2.5 space-y-2" data-card-panel="${id}">
              <p id="cardCycleText" class="text-xs text-neutral-700 leading-relaxed">${escapeHtml(cardCycleText(acc))}</p>
              <div>
                <label class="${lab}" for="cardLimitInput">${escapeHtml(tr('วงเงิน', 'Credit limit'))} (${escapeHtml(acc.currency)})</label>
                <input type="number" id="cardLimitInput" class="input min-w-0" min="0" step="0.01" inputmode="decimal" value="${num(acc.limit)}" placeholder="${escapeHtml(tr('เช่น 120000', 'e.g. 120000'))}">
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div class="min-w-0">
                  <label class="${lab}" for="cardStatementDayInput">${escapeHtml(tr('วันตัดรอบบัตร', 'Statement day'))}</label>
                  <input type="number" id="cardStatementDayInput" class="input min-w-0" min="1" max="31" step="1" inputmode="numeric" value="${num(acc.statementDay)}" placeholder="1–31">
                </div>
                <div class="min-w-0">
                  <label class="${lab}" for="cardDueDayInput">${escapeHtml(tr('วันครบกำหนดชำระ', 'Due day'))}</label>
                  <input type="number" id="cardDueDayInput" class="input min-w-0" min="1" max="31" step="1" inputmode="numeric" value="${num(acc.dueDay)}" placeholder="1–31">
                </div>
              </div>
              <div>
                <label class="${lab}" for="cardPayFromSelect">${escapeHtml(tr('บัญชีที่ใช้จ่ายบัตร', 'Pay the card from'))}</label>
                ${froms.length ? `<select id="cardPayFromSelect" class="select min-w-0">${froms.map(a => `<option value="${escapeHtml(a.id)}"${def && a.id === def.id ? ' selected' : ''}>${escapeHtml(walletLabel(a))}</option>`).join('')}</select>`
                  : `<p class="text-xs text-neutral-600 leading-relaxed">${escapeHtml(tr(`ยังไม่มีกระเป๋าสกุล ${acc.currency} อื่นที่ใช้จ่ายบัตรได้`, `No other ${acc.currency} wallet to pay the card from yet`))}</p>`}
              </div>
              <div class="${noBtn ? 'grid grid-cols-2' : 'grid grid-cols-1'} gap-2">
                ${noBtn ? `<button type="button" data-wallet-panel-close="${id}" class="${noBtn}">${escapeHtml(tr('ยกเลิก', 'Cancel'))}</button>` : ''}
                <button type="button" data-card-save="${id}" class="${okBtn}">${escapeHtml(tr('บันทึก', 'Save'))}</button>
              </div>
            </div>`;
      }
      function saveCardSettings(id) {
        const acc = state.accounts.find(a => a.id === id);
        if (!acc) return;
        const val = elId => { const el = document.getElementById(elId); return el ? el.value.trim() : ''; };
        const limRaw = val('cardLimitInput'), stRaw = val('cardStatementDayInput'), dueRaw = val('cardDueDayInput');
        const lim = limRaw === '' ? 0 : parseFloat(limRaw);
        if (limRaw !== '' && !(Number.isFinite(lim) && lim >= 0 && lim <= MAX_AMOUNT)) { triggerToast(tr('ใส่วงเงินเป็นตัวเลขไม่เกิน 999,999,999.99', 'Type the limit as a number up to 999,999,999.99'), '⚠️'); return; }
        const day = raw => raw === '' ? 0 : (/^\d{1,2}$/.test(raw) && +raw >= 1 && +raw <= 31 ? +raw : -1);
        const sd = day(stRaw), dd = day(dueRaw);
        if (sd < 0 || dd < 0) { triggerToast(tr('วันตัดรอบและวันครบกำหนดต้องเป็นวันที่ 1–31', 'The statement day and due day must be 1–31'), '⚠️'); return; }
        if (lim > 0) acc.limit = round2(lim); else delete acc.limit;
        if (sd) acc.statementDay = sd; else delete acc.statementDay;
        if (dd) acc.dueDay = dd; else delete acc.dueDay;
        const sel = document.getElementById('cardPayFromSelect');
        if (sel && cardPayFromWallets(acc).some(a => a.id === sel.value)) acc.payFrom = sel.value;
        if (acc.autoPay && cardAutoPayMissing(acc).length) delete acc.autoPay; // the due day or the spending wallet is gone: back to paying by hand
        walletPanel = null;
        saveState();
        renderAll();
        triggerToast(tr('บันทึกการตั้งค่าบัตรแล้ว', 'Card settings saved'), '💳');
      }

      // ----- 💳 ชำระบัตร: a transfer from a wallet of the same currency into the card -----
      let cardPayId = null;
      function cardRoundOff(bal, n) {
        // what is above the last whole n: 1,234.75 with 100 → 34.75 (so 1,200.00 is left)
        const cents = Math.round(bal * 100), step = n * 100;
        return bal > 0 ? round2((cents % step) / 100) : 0;
      }
      function openCardPay(id) {
        const card = (state.accounts || []).find(a => a.id === id);
        const m = document.getElementById('cardPayModal');
        if (!card || accountKindOf(card.id) !== 'credit' || !m) return;
        if (!cardPayFromWallets(card).length) {
          triggerToast(tr(`ไม่มีกระเป๋าสกุล ${card.currency} อื่นให้จ่ายบัตร สร้างกระเป๋าก่อน`, `No other ${card.currency} wallet to pay the card from. Add one first`), '⚠️', { duration: 6000 });
          return;
        }
        cardPayId = card.id;
        const def = cardPayDefaultFrom(card);
        renderCardPay(def ? def.id : '', '');
        m.style.display = 'flex';
      }
      function closeCardPay() {
        const m = document.getElementById('cardPayModal');
        if (m) m.style.display = 'none';
        cardPayId = null;
      }
      function renderCardPay(fromId, amountStr) {
        const body = document.getElementById('cardPayBody');
        const card = (state.accounts || []).find(a => a.id === cardPayId);
        if (!body || !card) return;
        const froms = cardPayFromWallets(card);
        const from = froms.find(a => a.id === fromId) || cardPayDefaultFrom(card);
        if (!from) return;
        const info = cardInfo(card);
        const cur = card.currency;
        const f = v => formatValueByCurrency(v, cur);
        const fromBal = accountBalance(from);
        const n = [10, 100, 1000].indexOf(Number(state.cardPayRound)) !== -1 ? Number(state.cardPayRound) : 100;
        const rest = cardRoundOff(fromBal, n);
        const quick = 'w-full text-left bg-neutral-50 hover:bg-gold-tint border border-neutral-200 rounded-xl px-3 py-2 min-h-[44px] cursor-pointer active:scale-[0.98] transition';
        const owedText = info.overpaid > 0 ? tr(`จ่ายเกิน ${f(info.overpaid)} (หักกับยอดรูดครั้งถัดไป)`, `Overpaid ${f(info.overpaid)} (taken off your next swipes)`)
          : (info.owed > 0 ? tr(`ค้างชำระ ${f(info.owed)}`, `Owed ${f(info.owed)}`) : tr('ไม่มียอดค้าง', 'Nothing owed'));
        body.innerHTML = `
          <h2 id="cardPayTitle" class="text-lg font-bold text-obsidian leading-snug">💳 ${escapeHtml(tr('ชำระบัตร', 'Pay the card'))} ${escapeHtml(walletNameOut(card.name))}</h2>
          <p id="cardPayOwed" class="text-sm font-semibold ${info.owed > 0 ? 'text-rose-600' : 'text-neutral-700'} leading-relaxed">${escapeHtml(owedText)}</p>
          <div>
            <label class="block text-sm font-bold text-obsidian mb-1" for="cardPayFrom">${escapeHtml(tr('จ่ายจากบัญชี', 'Pay from'))}</label>
            <select id="cardPayFrom" class="select min-w-0">${froms.map(a => `<option value="${escapeHtml(a.id)}"${a.id === from.id ? ' selected' : ''}>${escapeHtml(walletLabel(a))}</option>`).join('')}</select>
          </div>
          <div class="space-y-2">
            ${info.owed > 0 ? `<button type="button" data-card-quick="full" data-amount="${info.owed}" class="${quick}">
              <span class="block text-sm font-bold text-obsidian">${escapeHtml(tr('จ่ายเต็มยอดค้าง', 'Pay all that is owed'))} ${escapeHtml(f(info.owed))}</span></button>` : ''}
            ${fromBal > 0 ? `<div id="cardPayRoundBox" class="bg-neutral-50 border border-neutral-200 rounded-xl p-2.5 space-y-2">
              ${rest > 0 ? `<button type="button" data-card-quick="round" data-amount="${rest}" class="w-full text-left bg-white border border-gold-border rounded-xl px-3 py-2 min-h-[44px] cursor-pointer active:scale-[0.98] transition">
                <span class="block text-sm font-bold text-obsidian">${escapeHtml(tr('ตกเศษบัญชี', 'Round off'))} ${escapeHtml(walletNameOut(from.name))} ${escapeHtml(f(rest))}</span>
                <span class="block text-xs text-neutral-600">${escapeHtml(tr('เหลือในบัญชี', 'Leaves'))} ${escapeHtml(f(round2(fromBal - rest)))}</span></button>`
                : `<p class="text-xs text-neutral-600 leading-relaxed">${escapeHtml(tr(`เงินใน ${walletNameOut(from.name)} ลงตัวทีละ ${n.toLocaleString('en-US')} แล้ว`, `${walletNameOut(from.name)} is already a round ${n.toLocaleString('en-US')}`))}</p>`}
              <p class="text-xs text-neutral-600">${escapeHtml(tr('ให้เงินที่เหลือลงตัวทีละ', 'Leave a round amount, to the nearest'))}</p>
              <div class="grid grid-cols-3 gap-2" role="group" aria-label="${escapeHtml(tr('ลงตัวทีละ', 'Round to'))}">
                ${[10, 100, 1000].map(k => `<button type="button" data-card-round="${k}" aria-pressed="${k === n}" class="min-w-0 text-sm font-bold rounded-xl min-h-[44px] cursor-pointer border ${k === n ? 'bg-obsidian text-gold-satin border-gold/40' : 'bg-white text-obsidian border-neutral-200'}">${k.toLocaleString('en-US')}</button>`).join('')}
              </div>
            </div>` : ''}
          </div>
          <div>
            <label class="block text-sm font-bold text-obsidian mb-1" for="cardPayAmount">${escapeHtml(tr('จำนวนเงินที่จ่าย', 'Amount paid'))} (${escapeHtml(cur)})</label>
            <input type="number" id="cardPayAmount" class="input min-w-0" min="0" step="0.01" inputmode="decimal" placeholder="${escapeHtml(tr('พิมพ์ยอดเอง', 'Type any amount'))}" value="${escapeHtml(amountStr || '')}">
          </div>
          <p id="cardPayAfter" class="text-xs text-neutral-700 leading-relaxed"></p>
          <p id="cardPayOverNote" class="text-xs text-amber-700 leading-relaxed" style="display: none;"></p>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" id="cardPayCancelBtn" class="min-w-0 bg-neutral-100 text-obsidian text-sm font-bold rounded-xl min-h-[44px] cursor-pointer">${escapeHtml(tr('ยกเลิก', 'Cancel'))}</button>
            <button type="button" id="cardPaySaveBtn" class="min-w-0 bg-obsidian text-gold-satin border border-gold/40 text-sm font-bold rounded-xl min-h-[44px] cursor-pointer active:scale-95 transition">${escapeHtml(tr('บันทึกการจ่าย', 'Save payment'))}</button>
          </div>`;
        updateCardPayPreview();
      }
      // "หลังจ่าย: <from> เหลือ A • บัตร ค้าง B" while typing, and a note when more than owed is paid
      function updateCardPayPreview() {
        const card = (state.accounts || []).find(a => a.id === cardPayId);
        const sel = document.getElementById('cardPayFrom'), inp = document.getElementById('cardPayAmount');
        const after = document.getElementById('cardPayAfter'), note = document.getElementById('cardPayOverNote');
        if (!card || !sel || !inp || !after || !note) return;
        const from = state.accounts.find(a => a.id === sel.value);
        const amt = parseFloat(inp.value);
        if (!from || !isOkAmount(amt)) { after.textContent = ''; note.style.display = 'none'; return; }
        const f = v => formatValueByCurrency(v, card.currency);
        const info = cardInfo(card);
        const left = round2(accountBalance(from) - amt);
        const cardAfter = round2(info.balance + amt);
        const cardText = cardAfter < 0 ? tr(`ค้าง ${f(-cardAfter)}`, `owed ${f(-cardAfter)}`) : (cardAfter > 0 ? tr(`จ่ายเกิน ${f(cardAfter)}`, `overpaid ${f(cardAfter)}`) : tr('ไม่มียอดค้าง', 'nothing owed'));
        after.textContent = tr(`หลังจ่าย: ${walletNameOut(from.name)} เหลือ ${f(left)} • บัตร ${cardText}`, `After paying: ${walletNameOut(from.name)} has ${f(left)} • card ${cardText}`);
        const over = round2(amt - info.owed);
        if (over > 0) {
          note.textContent = tr(`จ่ายเกินยอดค้าง ${f(over)} ได้ ส่วนเกินจะหักกับยอดรูดครั้งถัดไป`, `${f(over)} more than owed is fine: it is taken off your next swipes`);
          note.style.display = '';
        } else note.style.display = 'none';
      }
      function saveCardPay() {
        const card = (state.accounts || []).find(a => a.id === cardPayId);
        const sel = document.getElementById('cardPayFrom'), inp = document.getElementById('cardPayAmount');
        if (!card || !sel || !inp) return;
        const from = cardPayFromWallets(card).find(a => a.id === sel.value);
        const amt = round2(parseFloat(inp.value));
        if (!from) { triggerToast(tr('เลือกบัญชีที่ใช้จ่ายบัตร (สกุลเงินเดียวกับบัตร)', 'Choose the wallet to pay from (same currency as the card)'), '⚠️'); return; }
        if (!isOkAmount(amt)) { triggerToast(tr('ใส่จำนวนเงินที่จ่ายก่อน', 'Type the amount paid first'), '⚠️'); inp.focus(); return; }
        const tx = {
          id: 'tx_card_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          date: todayStr,
          note: 'ชำระบัตร ' + card.name,
          amount: amt,
          tagId: 'transfer',
          tagName: '🔄 โอนเงินข้ามบัญชี',
          tagColor: '#F59E0B',
          type: 'transfer',
          accountId: from.id,
          accountName: from.name,
          toAccountId: card.id,
          toAccountName: card.name,
          currency: normalizeCurrencyCode(from.currency)
        };
        stampNewTx(tx, '');
        state.transactions.unshift(tx);
        closeCardPay();
        markDataModified();
        renderAll();
        const info = cardInfo(card);
        triggerToast(tr(`บันทึกการจ่ายบัตร ${walletNameOut(card.name)} ${formatValueByCurrency(amt, tx.currency)} แล้ว • `, `Card ${walletNameOut(card.name)} paid ${formatValueByCurrency(amt, tx.currency)} • `) +
          (info.owed > 0 ? tr('ค้างอีก ', 'still owed ') + formatValueByCurrency(info.owed, tx.currency) : (info.overpaid > 0 ? tr('จ่ายเกิน ', 'overpaid ') + formatValueByCurrency(info.overpaid, tx.currency) : tr('ไม่มียอดค้าง', 'nothing owed'))), '💳', { duration: 6000 });
      }
      (function wireCardPay() {
        const m = document.getElementById('cardPayModal');
        if (!m) return;
        m.addEventListener('click', e => {
          if (e.target.closest('#cardPayCancelBtn')) { closeCardPay(); return; }
          if (e.target.closest('#cardPaySaveBtn')) { saveCardPay(); return; }
          const q = e.target.closest('[data-card-quick]');
          if (q) { const inp = document.getElementById('cardPayAmount'); if (inp) { inp.value = q.getAttribute('data-amount'); updateCardPayPreview(); } return; }
          const r = e.target.closest('[data-card-round]');
          if (r) {
            state.cardPayRound = Number(r.getAttribute('data-card-round'));
            saveState();
            const sel = document.getElementById('cardPayFrom'), inp = document.getElementById('cardPayAmount');
            renderCardPay(sel ? sel.value : '', inp ? inp.value : '');
          }
        });
        m.addEventListener('change', e => {
          if (e.target.id === 'cardPayFrom') { const inp = document.getElementById('cardPayAmount'); renderCardPay(e.target.value, inp ? inp.value : ''); }
        });
        m.addEventListener('input', e => { if (e.target.id === 'cardPayAmount') updateCardPayPreview(); });
        m.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'cardPayAmount') { e.preventDefault(); saveCardPay(); } });
        if (typeof closeOnOutsideTap === 'function') closeOnOutsideTap('cardPayModal', closeCardPay);
      })();

      // ----- จำเนียรบอก: 3 days before, 1 day before and on the due day, while something is owed -----
      function cardDueNotes() {
        const out = [];
        (state.accounts || []).forEach(a => {
          if (accountKindOf(a.id) !== 'credit' || !a.dueDay) return;
          // 2.0: automatic payment on: no "please pay" reminders. On the due day a note that it was paid, the day before a
          // warning when the pay-from wallet may not have enough.
          if (cardAutoPayOn(a)) {
            const from = cardAutoPayFrom(a), nm = walletNameOut(a.name), wn = walletNameOut(from.name);
            const nextDue = cardNextDue(a), dd = daysBetweenStr(todayStr, nextDue);
            if (dd === 0) {
              const paid = cardAutoPaidOn(a, todayStr);
              if (paid > 0) out.push({ id: a.id, days: 0, due: nextDue, key: `carddue_${a.id}_${nextDue}_auto`, level: 'info', noPay: true,
                title: tr(`ตัดชำระ ${nm} อัตโนมัติแล้ว ${formatValueByCurrency(paid, a.currency)} จาก ${wn}`, `${nm} was paid automatically: ${formatValueByCurrency(paid, a.currency)} from ${wn}`),
                desc: tr('ชำระเต็มยอดค้างตามที่ตั้งไว้ ไม่ต้องทำอะไร', 'The full amount owed was paid as you set it. Nothing to do') });
            } else if (dd === 1) {
              const need = round2(Math.max(0, -cardBalanceAsOf(a, nextDue)));
              if (need > 0 && round2(accountBalance(from) - need) < 0) out.push({ id: a.id, days: 1, due: nextDue, key: `carddue_${a.id}_${nextDue}_low`, level: 'warning', noPay: true,
                title: tr(`ยอดใน ${wn} อาจไม่พอตัดบัตรพรุ่งนี้`, `${wn} may not have enough to pay the card tomorrow`),
                desc: tr(`บัตร ${nm} จะตัดชำระ ${formatValueByCurrency(need, a.currency)} วันที่ ${fmtDate(nextDue)} ตอนนี้ ${wn} มี ${formatValueByCurrency(accountBalance(from), a.currency)} เติมเงินก่อนถึงวันนั้น`,
                  `${nm} will be paid ${formatValueByCurrency(need, a.currency)} on ${fmtDate(nextDue)}. ${wn} has ${formatValueByCurrency(accountBalance(from), a.currency)} now. Top it up before then`) });
            }
            return;
          }
          const info = cardInfo(a);
          if (!(info.owed > 0)) return;
          const due = cardNextDue(a);
          const days = daysBetweenStr(todayStr, due);
          if ([3, 1, 0].indexOf(days) === -1) return;
          const name = walletNameOut(a.name), owed = formatValueByCurrency(info.owed, a.currency);
          out.push({ id: a.id, days, due, key: `carddue_${a.id}_${due}_${days}`,
            title: tr(`${name} ครบกำหนดชำระ ${fmtDate(due)} • ยอดค้าง ${owed}`, `${name} payment due ${fmtDate(due)} • owed ${owed}`),
            desc: days === 0 ? tr('ครบกำหนดวันนี้ จ่ายแล้วแตะ "ชำระบัตร" เพื่อบันทึกการโอนเข้าบัตร', 'Due today. Once paid, tap "Pay the card" to record the transfer to the card')
              : tr(`อีก ${days} วันครบกำหนด จ่ายแล้วแตะ "ชำระบัตร" เพื่อบันทึกการโอนเข้าบัตร`, `Due in ${days} day${days > 1 ? 's' : ''}. Once paid, tap "Pay the card" to record the transfer to the card`) });
        });
        return out;
      }

      window.cardInfo = cardInfo; // (also read by the tests)
      window.openCardPay = openCardPay;
      window.closeCardPay = closeCardPay;
      window.cardStatementPeriod = cardStatementPeriod;
      window.cardNextDue = cardNextDue;
      window.processCardAutoPay = processCardAutoPay; // (also read by the tests)
      window.setCardAutoPay = setCardAutoPay;
