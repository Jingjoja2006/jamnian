      // --- 💳 INSTALLMENTS (ผ่อนชำระ) ---
      // One entry per month on the due day, "[ผ่อน] name งวด k/N". The category does not count toward the lifestyle budget.
      // Cents are spread so the total is exact: 10,000 / 3 = 3,333.33 + 3,333.33 + 3,333.34.
      function ensureInstallmentTag() {
        let tag = state.tags.find(t => t.id === 'installment');
        if (!tag) {
          tag = { id: 'installment', name: 'ผ่อนชำระ', type: 'expense', color: '#7C3AED', keywords: ['ผ่อน', 'ค่าผ่อน', 'งวดผ่อน', 'ผ่อนสินค้า', 'ผ่อนมือถือ'], inLiving: false };
          const otherIdx = state.tags.findIndex(t => t.id === 'other');
          if (otherIdx >= 0) state.tags.splice(otherIdx, 0, tag); else state.tags.push(tag);
        }
        return tag;
      }

      // 2.0: "💰 จ่ายเงิน" (pay the next period, pay off, or pay any amount) can change the plan. Design: an installment
      // keeps total / months / paidCount as before, and after a part payment it also carries
      //   schedule  = the amounts of periods schedFrom+1 .. months (length = months - schedFrom)
      //   schedFrom = paidCount when the plan was written (periods up to it are past)
      //   schedPer  = the regular amount going forward, basePer = the regular amount it started with
      // installmentAmount reads the schedule when there is one, so installmentRemaining, installmentEndDate, the Plan card,
      // the salary-plan bills, notifications and the card's instLeft all follow without change. Because paidCount and
      // schedFrom are absolute, the automatic posting just advances paidCount and needs no shifting. Old data has none of
      // these fields and uses total / months exactly as before. Editing an installment (changed total, months or paid)
      // drops the plan; the sanitizer in 01_storage.js drops a plan that does not fit.
      function installmentAmount(inst, n) {
        if (Array.isArray(inst.schedule)) {
          const i = n - inst.schedFrom - 1;
          if (i >= 0 && i < inst.schedule.length) return inst.schedule[i];
          if (n <= inst.schedFrom && inst.basePer > 0) return inst.basePer;
        }
        const months = inst.months;
        const per = Math.floor(Math.round(inst.total * 100) / months) / 100;
        return n >= months ? round2(inst.total - per * (months - 1)) : per;
      }

      function installmentRemaining(inst) {
        let left = 0;
        for (let n = inst.paidCount + 1; n <= inst.months; n++) left = round2(left + installmentAmount(inst, n));
        return left;
      }

      function monthKeyAdd(ym, k) {
        const d = new Date(parseInt(ym.slice(0, 4), 10), parseInt(ym.slice(5, 7), 10) - 1 + k, 1);
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      }

      function installmentDueIn(inst, ym) {
        const y = parseInt(ym.slice(0, 4), 10), m = parseInt(ym.slice(5, 7), 10);
        const last = new Date(y, m, 0).getDate();
        return ym + '-' + String(Math.min(Math.max(inst.dayOfMonth, 1), last)).padStart(2, '0');
      }

      // Due date of the next unpaid installment (null when finished)
      function installmentNextDue(inst) {
        if (inst.finishedDate || inst.paidCount >= inst.months) return null;
        let ym = inst.lastProcessedMonth ? monthKeyAdd(inst.lastProcessedMonth, 1) : inst.startDate.slice(0, 7);
        for (let i = 0; i < 3; i++) {
          const due = installmentDueIn(inst, ym);
          if (due >= inst.startDate) return due;
          ym = monthKeyAdd(ym, 1);
        }
        return installmentDueIn(inst, ym);
      }

      function installmentEndDate(inst) {
        const next = installmentNextDue(inst);
        if (!next) return inst.finishedDate || '';
        return installmentDueIn(inst, monthKeyAdd(next.slice(0, 7), inst.months - inst.paidCount - 1));
      }

      // 2.0: an installment bought with a credit card has cardId: every period is posted ON the card (its owed amount
      // rises), and accountId is the spending wallet that pays the card later. Without cardId the period is posted
      // on accountId (a spending wallet) directly.
      function installmentCard(inst) {
        if (!inst || !inst.cardId) return null;
        const c = (state.accounts || []).find(a => a.id === inst.cardId);
        return c && accountKindOf(c.id) === 'credit' ? c : null;
      }
      // the wallet the periods are posted on: the card, else accountId
      function installmentWallet(inst) {
        return installmentCard(inst) || (state.accounts || []).find(a => a.id === inst.accountId) || (state.accounts || [])[0];
      }
      // the spending wallet kept on a card installment: the card's pay-from wallet, else the default wallet, else the first spending wallet
      function installmentSpendFor(card) {
        const accs = state.accounts || [];
        const spends = accs.filter(a => accountKindOf(a.id) === 'spend');
        const pick = spends.find(a => a.id === card.payFrom) || spends.find(a => a.id === defaultAccountId()) || spends[0] || accs[0];
        return pick ? pick.id : '';
      }
      // runs on load, after a restore and when a wallet changes type or goes away: a cardId must be an existing card;
      // an old installment whose accountId is a card becomes a card installment (idempotent)
      function cleanInstallmentCards() {
        (state.installments || []).forEach(inst => {
          if (inst.cardId && !installmentCard(inst)) delete inst.cardId;
          if (!inst.cardId) {
            const a = (state.accounts || []).find(x => x.id === inst.accountId);
            if (a && accountKindOf(a.id) === 'credit') { inst.cardId = a.id; inst.accountId = installmentSpendFor(a); }
          }
        });
      }

      function postInstallmentTx(inst, date, amount, note, walletOverride) {
        const acc = walletOverride || installmentWallet(inst);
        const tag = ensureInstallmentTag();
        const tx = {
          id: 'tx_inst_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          date,
          note,
          amount,
          tagId: tag.id,
          tagName: tag.name,
          tagColor: tag.color,
          type: 'expense',
          accountId: acc.id,
          accountName: acc.name,
          currency: normalizeCurrencyCode(acc.currency),
          installmentId: inst.id
        };
        state.transactions.push(tx);
        return tx;
      }

      // ----- 💰 จ่ายเงิน: pay the next period, pay off, or pay any amount (the app assumes no interest) -----
      const INST_PLAN_KEYS = ['schedule', 'schedFrom', 'schedPer', 'basePer'];
      // the regular amount of a period going forward
      function installmentRegular(inst) {
        if (Array.isArray(inst.schedule) && inst.schedPer > 0) return inst.schedPer;
        return Math.floor(Math.round(inst.total * 100) / inst.months) / 100;
      }
      // the parts of an installment a payment can change (a plain copy)
      function instSnapshot(inst) {
        const s = { paidCount: inst.paidCount, months: inst.months, lastProcessedMonth: inst.lastProcessedMonth || '', finishedDate: inst.finishedDate || '', paidOff: inst.paidOff === true };
        if (Array.isArray(inst.schedule)) { s.schedule = inst.schedule.slice(); s.schedFrom = inst.schedFrom; s.schedPer = inst.schedPer; s.basePer = inst.basePer; }
        return s;
      }
      function applyInstSnapshot(inst, s) {
        inst.paidCount = s.paidCount; inst.months = s.months; inst.lastProcessedMonth = s.lastProcessedMonth || '';
        inst.finishedDate = s.finishedDate || ''; inst.paidOff = s.paidOff === true;
        INST_PLAN_KEYS.forEach(k => { if (s[k] !== undefined) inst[k] = Array.isArray(s[k]) ? s[k].slice() : s[k]; else delete inst[k]; });
      }
      // what an entry remembers to be able to tell "the installment is still as this payment left it"
      function instStamp(inst) {
        return [inst.paidCount, inst.months, inst.lastProcessedMonth || '', inst.finishedDate || '', installmentRemaining(inst)].join('|');
      }
      // n amounts that add up to total: round2 each, the rounding rest on the last one
      function instEvenSplit(total, n) {
        const cents = Math.round(total * 100);
        n = Math.max(1, Math.min(n, cents));
        const per = round2(total / n), last = round2(total - round2(per * (n - 1)));
        if (last > 0) return Array(n - 1).fill(per).concat([last]);
        const low = Math.floor(cents / n) / 100;
        return Array(n - 1).fill(low).concat([round2(total - round2(low * (n - 1)))]);
      }
      // total in periods of y each, the last one smaller; when that needs more than maxN periods: an even split
      function instChunk(total, y, maxN) {
        const count = Math.ceil(total / y - 1e-9);
        if (count > maxN || count < 1) return instEvenSplit(total, maxN);
        return Array(count - 1).fill(y).concat([round2(total - round2(y * (count - 1)))]);
      }
      // What paying `choice` ('period' | 'payoff' | 'custom' with amount and method 'A' keep the payment, fewer periods |
      // 'B' keep the periods, lower payment) does. Pure: returns { pay, kind, finished, snap (the installment afterwards),
      // after (a copy of the installment with it applied) } or { err }.
      //  - a payment that covers the next period counts that period as paid and moves the due date on (so it is not posted
      //    again on its due date); whole periods beyond it are also counted as paid
      //  - a payment smaller than the next period only lowers that period (no period counted)
      window.instCalc = { amount: installmentAmount, remaining: installmentRemaining, nextDue: installmentNextDue, endDate: installmentEndDate }; // for the tests
      function instPayPlan(inst, choice, rawAmt, method) {
        const L = inst.months - inst.paidCount, R = installmentRemaining(inst);
        const a1 = installmentAmount(inst, inst.paidCount + 1), Y = installmentRegular(inst);
        let pay = choice === 'period' ? a1 : (choice === 'payoff' ? R : round2(Number(rawAmt)));
        if (!(pay > 0) || pay > R || !Number.isFinite(pay)) return { err: 'amount' };
        let kind = choice === 'custom' && pay >= R ? 'payoff' : choice;
        const snap = instSnapshot(inst);
        const base = inst.basePer > 0 ? inst.basePer : Y;
        const due = installmentNextDue(inst);
        const mark = k => { snap.paidCount += k; if (due) snap.lastProcessedMonth = due.slice(0, 7); };
        const plan = (amounts, per) => {
          snap.schedFrom = snap.paidCount; snap.schedule = amounts; snap.schedPer = per; snap.basePer = base;
          snap.months = snap.paidCount + amounts.length;
        };
        let finished = false;
        if (kind === 'payoff' || (choice === 'period' && L === 1)) {
          finished = true;
          snap.paidCount = snap.months; snap.finishedDate = todayStr; snap.lastProcessedMonth = todayStr.slice(0, 7);
          if (kind === 'payoff') snap.paidOff = true;
        } else if (choice === 'period') {
          mark(1);
        } else {
          const rem = [];
          for (let n = inst.paidCount + 1; n <= inst.months; n++) rem.push(installmentAmount(inst, n));
          const left = round2(R - pay);
          if (Math.round(pay * 100) < Math.round(a1 * 100)) {
            if (method === 'B') { const a = instEvenSplit(left, L); plan(a, a[0]); }
            else { const a = rem.slice(); a[0] = round2(a[0] - pay); plan(a, Y); }
          } else if (method === 'B') {
            mark(1);
            const a = instEvenSplit(left, L - 1); plan(a, a[0]);
          } else {
            let rest = Math.round(pay * 100), k = 0;
            while (k < L - 1) { const a = Math.round(rem[k] * 100); if (rest >= a) { rest -= a; k++; } else break; }
            mark(Math.max(k, 1));
            plan(instChunk(left, Y, L - Math.max(k, 1)), Y);
          }
        }
        const after = Object.assign({}, inst);
        INST_PLAN_KEYS.forEach(k => { delete after[k]; });
        applyInstSnapshot(after, snap);
        return { pay, kind, finished, snap, after, L, R, a1, Y };
      }

      let instPayId = null;
      const instPayEl = id => document.getElementById(id);
      function instPayCur(inst) { const w = installmentWallet(inst); return w ? w.currency : 'THB'; }
      // the spending wallets (same currency as the installment) a payment can leave; none for a card installment
      function instPayFromWallets(inst) {
        if (installmentCard(inst)) return [];
        const cur = normalizeCurrencyCode(instPayCur(inst));
        return (state.accounts || []).filter(a => accountKindOf(a.id) === 'spend' && normalizeCurrencyCode(a.currency) === cur);
      }
      function openInstPay(id) {
        const inst = (state.installments || []).find(i => i.id === id);
        const m = instPayEl('instPayModal');
        if (!inst || inst.finishedDate || !m) return;
        instPayId = inst.id;
        const card = installmentCard(inst);
        const f = v => formatValueByCurrency(v, instPayCur(inst));
        const L = inst.months - inst.paidCount, R = installmentRemaining(inst);
        const a1 = installmentAmount(inst, inst.paidCount + 1);
        const froms = instPayFromWallets(inst);
        const defFrom = froms.find(a => a.id === inst.accountId) || froms[0];
        const radio = 'w-5 h-5 shrink-0 mt-0.5 cursor-pointer';
        const row = 'flex items-start gap-2 min-h-[44px] py-1.5 cursor-pointer';
        instPayEl('instPayBody').innerHTML = `
          <h2 id="instPayTitle" class="text-lg font-bold text-obsidian leading-snug break-words">💰 ${escapeHtml(tr('จ่ายค่าผ่อน', 'Pay the installment'))} ${escapeHtml(inst.title)}</h2>
          <p id="instPayHead" class="text-sm font-semibold text-neutral-700 leading-relaxed">${escapeHtml(tr(`ยอดคงเหลือ ${f(R)} • เหลือ ${L} งวด (งวดละ ${f(installmentRegular(inst))})`, `Left to pay ${f(R)} • ${L} payment${L === 1 ? '' : 's'} left (${f(installmentRegular(inst))} each)`))}</p>
          <div class="space-y-1" role="radiogroup" aria-label="${escapeHtml(tr('วิธีจ่าย', 'How to pay'))}">
            <label class="${row}"><input type="radio" class="${radio}" name="instPayChoice" value="period" checked>
              <span class="text-sm font-bold text-obsidian leading-relaxed min-w-0">${escapeHtml(tr('จ่ายงวดนี้', 'Pay this payment'))} ${escapeHtml(f(a1))}</span></label>
            <label class="${row}"><input type="radio" class="${radio}" name="instPayChoice" value="payoff">
              <span class="text-sm font-bold text-obsidian leading-relaxed min-w-0">${escapeHtml(tr('โปะปิดยอด', 'Pay it all off'))} ${escapeHtml(f(R))}</span></label>
            <label class="${row}"><input type="radio" class="${radio}" name="instPayChoice" value="custom">
              <span class="text-sm font-bold text-obsidian leading-relaxed min-w-0">${escapeHtml(tr('กำหนดเอง', 'Another amount'))}</span></label>
            <input type="number" id="instPayAmount" class="input min-w-0" min="0" step="0.01" inputmode="decimal" aria-label="${escapeHtml(tr('จำนวนเงินที่จ่าย', 'Amount to pay'))}" placeholder="${escapeHtml(tr('พิมพ์ยอดที่จ่าย', 'Type the amount'))}">
          </div>
          <div id="instPayMethodBox" class="bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-1.5" style="display: none;" role="radiogroup" aria-labelledby="instPayMethodQ">
            <p id="instPayMethodQ" class="text-sm font-bold text-obsidian leading-relaxed break-words py-1">${escapeHtml(tr('หลังจ่าย อยากให้เป็นแบบไหน?', 'After paying, which do you prefer?'))}</p>
            <label class="${row}"><input type="radio" class="${radio}" name="instPayMethod" value="A" checked>
              <span class="min-w-0"><span class="block text-sm font-bold text-obsidian leading-relaxed">${escapeHtml(tr('🏁 จบเร็วขึ้น', '🏁 Finish sooner'))}</span>
                <span id="instPayLineA" class="block text-sm text-neutral-700 leading-relaxed break-words"></span></span></label>
            <label class="${row}"><input type="radio" class="${radio}" name="instPayMethod" value="B">
              <span class="min-w-0"><span class="block text-sm font-bold text-obsidian leading-relaxed">${escapeHtml(tr('🪶 ผ่อนเบาลง', '🪶 Smaller payments'))}</span>
                <span id="instPayLineB" class="block text-sm text-neutral-700 leading-relaxed break-words"></span></span></label>
          </div>
          ${card
            ? `<p id="instPayCardNote" class="text-sm text-neutral-700 leading-relaxed break-words">💳 ${escapeHtml(tr('เข้ายอดค้างบัตร ', 'Goes onto the owed amount of '))}${escapeHtml(walletNameOut(card.name))}</p>`
            : `<div id="instPayFromBox"><label class="block text-sm font-bold text-obsidian mb-1" for="instPayFrom">${escapeHtml(tr('จ่ายจาก:', 'Pay from:'))}</label>
                <select id="instPayFrom" class="select min-w-0">${froms.map(a => `<option value="${escapeHtml(a.id)}"${defFrom && a.id === defFrom.id ? ' selected' : ''}>${escapeHtml(walletLabel(a))}</option>`).join('')}</select></div>`}
          <p id="instPayAfter" class="text-sm text-neutral-700 leading-relaxed break-words"></p>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" id="instPayCancelBtn" class="min-w-0 bg-neutral-100 text-obsidian text-sm font-bold rounded-xl min-h-[44px] cursor-pointer">${escapeHtml(tr('ยกเลิก', 'Cancel'))}</button>
            <button type="button" id="instPaySaveBtn" class="min-w-0 bg-obsidian text-gold-satin border border-gold/40 text-sm font-bold rounded-xl min-h-[44px] cursor-pointer active:scale-95 transition">${escapeHtml(tr('จ่ายเงิน', 'Pay'))}</button>
          </div>`;
        m.style.display = 'flex';
        updateInstPay();
      }
      function closeInstPay() {
        const m = instPayEl('instPayModal');
        if (m) m.style.display = 'none';
        instPayId = null;
      }
      const instPayVal = name => { const el = document.querySelector('#instPayModal input[name="' + name + '"]:checked'); return el ? el.value : ''; };
      // "5 × ฿756.00 + ฿268.00": the amounts still to pay, equal ones grouped
      function instAmountsText(inst, f) {
        const groups = [];
        for (let n = inst.paidCount + 1; n <= inst.months; n++) {
          const v = installmentAmount(inst, n), g = groups[groups.length - 1];
          if (g && g.v === v) g.c++; else groups.push({ v, c: 1 });
        }
        return groups.slice(0, 4).map(g => (g.c > 1 ? g.c + ' × ' : '') + f(g.v)).join(' + ') + (groups.length > 4 ? ' …' : '');
      }
      // the re-plan choice counts only while it is on screen (custom amount, valid, and the two ways differ); else method A
      function instPayMethodNow() {
        const box = instPayEl('instPayMethodBox');
        return box && box.style.display !== 'none' ? (instPayVal('instPayMethod') || 'A') : 'A';
      }
      function instPlanKey(r) { return r.snap.months + '|' + r.snap.paidCount + '|' + (r.snap.schedule || []).join(','); }
      // "ผ่อนต่อ เดือนละ 756 อีก 6 งวด • จบ มิ.ย. 70 (งวดสุดท้าย 268)" for one way of re-planning
      // (method A names a smaller last period; method B spreads it evenly, a few cents of rounding are not worth a mention)
      function instPayLine(r, f, method) {
        if (r.finished) return tr('ปิดยอดแล้ว 🎉', 'Paid off 🎉');
        const a = r.after, K = a.months - a.paidCount, reg = a.schedPer > 0 ? a.schedPer : installmentAmount(a, a.paidCount + 1);
        const first = installmentAmount(a, a.paidCount + 1), last = installmentAmount(a, a.months), end = fmtMonth(installmentEndDate(a));
        const showLast = method === 'A' && K > 1 && last !== reg;
        const lastTh = showLast ? ` (งวดสุดท้าย ${f(last)})` : '', lastEn = showLast ? ` (last one ${f(last)})` : '';
        const nextTh = K > 1 && first !== reg ? `งวดถัดไป ${f(first)} แล้ว` : '', nextEn = K > 1 && first !== reg ? `next ${f(first)}, then ` : '';
        return tr(`ผ่อนต่อ ${nextTh}เดือนละ ${f(reg)} อีก ${K} งวด • จบ ${end}${lastTh}`,
          `${nextEn}${f(reg)} a month for ${K} more period${K === 1 ? '' : 's'} • ends ${end}${lastEn}`);
      }
      function updateInstPay() {
        const inst = (state.installments || []).find(i => i.id === instPayId);
        const out = instPayEl('instPayAfter');
        if (!inst || !out) return;
        const choice = instPayVal('instPayChoice'), custom = choice === 'custom';
        const amtEl = instPayEl('instPayAmount');
        amtEl.style.opacity = custom ? '' : '0.6';
        const f = v => formatValueByCurrency(v, instPayCur(inst));
        // 2.0: for "กำหนดเอง" the two ways to re-plan are shown with their own result; only when they really differ
        const resA = custom ? instPayPlan(inst, choice, amtEl.value, 'A') : null, resB = custom ? instPayPlan(inst, choice, amtEl.value, 'B') : null;
        const twoWays = !!(resA && resB && !resA.err && !resB.err && !resA.finished && instPlanKey(resA) !== instPlanKey(resB));
        instPayEl('instPayMethodBox').style.display = twoWays ? '' : 'none';
        if (twoWays) {
          instPayEl('instPayLineA').textContent = instPayLine(resA, f, 'A');
          instPayEl('instPayLineB').textContent = instPayLine(resB, f, 'B');
        }
        const res = instPayPlan(inst, choice, amtEl.value, instPayMethodNow());
        if (twoWays) { out.textContent = ''; return; }
        if (res.err) { out.textContent = custom && amtEl.value !== '' ? tr('ใส่ยอดตั้งแต่ 0.01 ถึงยอดคงเหลือ', 'Type an amount from 0.01 up to what is left') : ''; return; }
        if (res.finished) { out.textContent = tr('หลังจ่าย: ปิดยอดแล้ว 🎉', 'After paying: all paid 🎉'); return; }
        const a = res.after, K = a.months - a.paidCount;
        out.textContent = tr(`หลังจ่าย: เหลือ ${f(installmentRemaining(a))} • ผ่อนต่ออีก ${K} งวด (${instAmountsText(a, f)}) • จบ ${fmtMonth(installmentEndDate(a))}`,
          `After paying: ${f(installmentRemaining(a))} left • ${K} more payment${K === 1 ? '' : 's'} (${instAmountsText(a, f)}) • ends ${fmtMonth(installmentEndDate(a))}`);
      }
      function saveInstPay() {
        const inst = (state.installments || []).find(i => i.id === instPayId);
        if (!inst || inst.finishedDate) { closeInstPay(); return; }
        const choice = instPayVal('instPayChoice') || 'period', amtEl = instPayEl('instPayAmount');
        const res = instPayPlan(inst, choice, amtEl.value, choice === 'custom' ? instPayMethodNow() : 'A');
        if (res.err) { triggerToast(tr('ใส่ยอดตั้งแต่ 0.01 ถึงยอดคงเหลือ', 'Type an amount from 0.01 up to what is left'), '⚠️'); amtEl.focus(); return; }
        const card = installmentCard(inst);
        const sel = instPayEl('instPayFrom');
        const wallet = card || instPayFromWallets(inst).find(a => sel && a.id === sel.value) || installmentWallet(inst);
        const n = inst.paidCount + 1, cur = normalizeCurrencyCode(wallet.currency);
        const note = res.kind === 'payoff' ? `[ผ่อน] ${inst.title} โปะปิดยอด (งวด ${n}–${inst.months})`
          : (res.kind === 'period' ? `[ผ่อน] ${inst.title} งวด ${n}/${inst.months}` : `[ผ่อน] ${inst.title} จ่ายเอง ${formatMoneyRaw(res.pay, cur)}`);
        const paidBefore = Number(inst.paidCount) || 0;
        const before = instSnapshot(inst);
        const tx = postInstallmentTx(inst, todayStr, res.pay, note, wallet);
        applyInstSnapshot(inst, res.snap);
        tx.instUndo = { before, after: instStamp(inst) };
        if (res.finished && typeof xpOnInstDone === 'function') xpOnInstDone(inst, paidBefore); // 2.0: only after at least one real payment
        state.transactions.sort((a, b) => b.date.localeCompare(a.date));
        closeInstPay();
        markDataModified();
        renderAll();
        const f = v => formatValueByCurrency(v, cur);
        triggerToast(res.finished ? tr(`🎉 ปิดยอด "${inst.title}" แล้ว ผ่อนจบ!`, `🎉 "${inst.title}" is paid off!`)
          : tr(`จ่ายค่าผ่อน "${inst.title}" ${f(res.pay)} แล้ว เหลือ ${f(installmentRemaining(inst))}`, `Paid "${inst.title}" ${f(res.pay)} • ${f(installmentRemaining(inst))} left`), res.finished ? '🎉' : '💰');
      }
      (function wireInstPay() {
        const m = instPayEl('instPayModal');
        if (!m) return;
        m.addEventListener('click', e => {
          if (e.target.closest('#instPayCancelBtn')) { closeInstPay(); return; }
          if (e.target.closest('#instPaySaveBtn')) saveInstPay();
        });
        m.addEventListener('change', e => { if (e.target.name === 'instPayChoice' || e.target.name === 'instPayMethod') updateInstPay(); });
        m.addEventListener('input', e => {
          if (e.target.id !== 'instPayAmount') return;
          const c = document.querySelector('#instPayModal input[name="instPayChoice"][value="custom"]');
          if (c) c.checked = true;
          updateInstPay();
        });
        m.addEventListener('focusin', e => {
          if (e.target.id !== 'instPayAmount') return;
          const c = document.querySelector('#instPayModal input[name="instPayChoice"][value="custom"]');
          if (c && !c.checked) { c.checked = true; updateInstPay(); }
        });
        m.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'instPayAmount') { e.preventDefault(); saveInstPay(); } });
        if (typeof closeOnOutsideTap === 'function') closeOnOutsideTap('instPayModal', closeInstPay);
      })();

      // Deleting a "จ่ายเงิน" entry in History: the installment goes back to what it was before that payment, when it is
      // still exactly as the payment left it. Returns { undo } to put the payment back, or { moved: true } when the
      // installment has moved on since (then the entry is deleted alone and the installment is left as it is).
      function instRevertPayment(tx) {
        if (!tx || !tx.instUndo) return null;
        const inst = (state.installments || []).find(i => i.id === tx.installmentId);
        if (!inst) return null;
        if (instStamp(inst) !== tx.instUndo.after) return { moved: true };
        const now = instSnapshot(inst);
        applyInstSnapshot(inst, tx.instUndo.before);
        return { undo: () => { const i2 = (state.installments || []).find(i => i.id === tx.installmentId); if (i2) applyInstSnapshot(i2, now); } };
      }

      // Records every installment that is due up to today (also months missed while the app was closed)
      function processInstallments() {
        if (!Array.isArray(state.installments) || state.installments.length === 0) return 0;
        let posted = 0;
        const finished = [];
        state.installments.forEach(inst => {
          let guard = 0;
          while (!inst.finishedDate && inst.paidCount < inst.months && guard++ < 240) {
            const due = installmentNextDue(inst);
            if (!due || due > todayStr) break;
            const n = inst.paidCount + 1;
            postInstallmentTx(inst, due, installmentAmount(inst, n), `[ผ่อน] ${inst.title} งวด ${n}/${inst.months}`);
            inst.paidCount = n;
            inst.lastProcessedMonth = due.slice(0, 7);
            posted++;
            if (inst.paidCount >= inst.months) {
              inst.finishedDate = due;
              if (typeof xpOnInstDone === 'function') xpOnInstDone(inst); // 2.0
              finished.push(inst.title);
            }
          }
        });
        if (posted > 0) {
          state.transactions.sort((a, b) => b.date.localeCompare(a.date));
          markDataModified();
          triggerToast(finished.length > 0
            ? `🎉 ผ่อน "${finished.join('", "')}" ครบแล้ว! (จดงวดผ่อน ${posted} รายการ)`
            : `💳 จดค่าผ่อนอัตโนมัติ ${posted} รายการ`, finished.length > 0 ? '🎉' : '💳');
        }
        return posted;
      }

      function activeInstallments() {
        return (state.installments || []).filter(i => !i.finishedDate);
      }

      function installmentLine(inst) {
        const acc = installmentWallet(inst);
        const cur = acc ? acc.currency : 'THB';
        const next = installmentNextDue(inst);
        return {
          cur,
          per: installmentAmount(inst, Math.min(inst.paidCount + 1, inst.months)),
          left: installmentRemaining(inst),
          next,
          end: installmentEndDate(inst),
          pct: Math.round((inst.paidCount / inst.months) * 100)
        };
      }

      // 2.0: Home → a line of the installments card: open the Plan screen's installments section, scroll that card into view
      // (centred, smooth unless the phone asks for less motion) and outline it in gold for about 2 seconds
      let instFlashTimer = null;
      function goToInstallment(id) {
        openSettingsSection('installments');
        document.querySelectorAll('.inst-flash').forEach(el => el.classList.remove('inst-flash'));
        const card = Array.from(document.querySelectorAll('[data-inst-card]')).find(el => el.getAttribute('data-inst-card') === id);
        if (!card) return;
        const calm = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (typeof card.scrollIntoView === 'function') card.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
        card.classList.add('inst-flash');
        clearTimeout(instFlashTimer);
        instFlashTimer = setTimeout(() => card.classList.remove('inst-flash'), 2000);
      }
      window.goToInstallment = goToInstallment;
      function renderInstallmentsHome() {
        const card = document.getElementById('installmentsCard');
        if (!card) return;
        const list = activeInstallments();
        card.style.display = list.length > 0 ? '' : 'none';
        if (list.length === 0) return;
        const thbTotal = round2(list.reduce((s, inst) => {
          const info = installmentLine(inst);
          return normalizeCurrencyCode(info.cur) === 'THB' ? s + info.per : s;
        }, 0));
        const foreign = list.filter(inst => normalizeCurrencyCode(installmentLine(inst).cur) !== 'THB').length;
        document.getElementById('installmentsMonthlyTotal').textContent =
          `ผ่อนรวมเดือนละ ${formatValueByCurrency(thbTotal, 'THB')} • ${list.length} รายการ` + (foreign > 0 ? ` (สกุลอื่น ${foreign} รายการ)` : '');
        const box = document.getElementById('installmentsHomeList');
        box.textContent = '';
        list.slice().sort((a, b) => String(installmentNextDue(a)).localeCompare(String(installmentNextDue(b)))).slice(0, 3).forEach(inst => {
          const info = installmentLine(inst);
          // 2.0: tapping a line jumps to that installment on the Plan screen (see goToInstallment)
          const wrap = document.createElement('div');
          wrap.className = 'space-y-1 cursor-pointer min-h-[44px] rounded-xl';
          wrap.setAttribute('role', 'button');
          wrap.setAttribute('tabindex', '0');
          wrap.setAttribute('data-inst-go', inst.id);
          wrap.setAttribute('aria-label', tr('ดูรายการผ่อนในหน้าแผน: ', 'Show in Plan: ') + inst.title);
          const top = document.createElement('div');
          top.className = 'flex items-start justify-between gap-2';
          const name = document.createElement('span');
          name.className = 'text-sm font-bold text-obsidian break-words min-w-0';
          name.textContent = `${inst.title} • งวด ${inst.paidCount}/${inst.months}`;
          const per = document.createElement('span');
          per.className = 'text-sm font-bold text-obsidian tabular-nums shrink-0';
          per.textContent = formatValueByCurrency(info.per, info.cur) + '/เดือน';
          const chev = document.createElement('span');
          chev.className = 'text-gold-deep font-bold shrink-0';
          chev.setAttribute('aria-hidden', 'true');
          chev.textContent = '›';
          top.appendChild(name);
          top.appendChild(per);
          top.appendChild(chev);
          const sub = document.createElement('p');
          sub.className = 'text-xs text-neutral-600';
          sub.textContent = `เหลือ ${formatValueByCurrency(info.left, info.cur)} • งวดถัดไป ${fmtDate(info.next)} • จบ ${fmtMonth(info.end)}` +
            (inst.paidCount + 1 === inst.months ? ' • งวดสุดท้าย!' : '');
          const track = document.createElement('div');
          track.className = 'h-2.5 bg-neutral-200 rounded-full overflow-hidden';
          track.setAttribute('role', 'progressbar');
          track.setAttribute('aria-label', 'ความคืบหน้าการผ่อน ' + inst.title);
          track.setAttribute('aria-valuemin', '0');
          track.setAttribute('aria-valuemax', '100');
          track.setAttribute('aria-valuenow', String(info.pct));
          const fill = document.createElement('div');
          fill.className = 'h-full bg-violet-600 rounded-full';
          fill.style.width = info.pct + '%';
          track.appendChild(fill);
          wrap.appendChild(top);
          wrap.appendChild(sub);
          wrap.appendChild(track);
          box.appendChild(wrap);
        });
        if (list.length > 3) {
          const more = document.createElement('p');
          more.className = 'text-xs text-neutral-600';
          more.textContent = `และอีก ${list.length - 3} รายการ (ดูทั้งหมดในตั้งค่า)`;
          box.appendChild(more);
        }
      }

      function renderInstallmentsSettings() {
        const listEl = document.getElementById('installmentsList');
        if (!listEl) return;
        const active = activeInstallments();
        listEl.innerHTML = active.length === 0
          ? '<p class="text-sm text-neutral-600">ยังไม่มีรายการผ่อน เพิ่มได้ด้านล่าง</p>'
          : active.map(inst => {
            const info = installmentLine(inst);
            const card = installmentCard(inst);
            return planItemCard({
              title: '💳 ' + escapeHtml(inst.title),
              attrs: 'data-inst-card="' + escapeHtml(inst.id) + '"',
              lines: [
                `งวด ${inst.paidCount}/${inst.months} • งวดละ ${escapeHtml(formatValueByCurrency(info.per, info.cur))} • ทุกวันที่ ${inst.dayOfMonth}`,
                `เหลือ ${escapeHtml(formatValueByCurrency(info.left, info.cur))} • งวดถัดไป ${escapeHtml(fmtDate(info.next))} • จบ ${escapeHtml(fmtMonth(info.end))}`
              ].concat(card ? ['💳 ' + escapeHtml(tr('ผ่อนผ่าน ', 'On card ') + walletNameOut(card.name))] : []),
              bar: planBar(info.pct, 'ความคืบหน้าการผ่อน ' + inst.title, 'bg-violet-600'),
              buttons: [
                planBtn('gold', 'data-inst-pay', inst.id, '💰 จ่ายเงิน', 'จ่ายค่าผ่อน ' + inst.title),
                planBtn('edit', 'data-inst-edit', inst.id, '✏️ แก้ไข', 'แก้ไขรายการผ่อน ' + inst.title),
                planBtn('delete', 'data-inst-delete', inst.id, '🗑️ ลบ', 'ลบรายการผ่อน ' + inst.title)
              ]
            });
          }).join('');

        const done = (state.installments || []).filter(i => i.finishedDate).sort((a, b) => b.finishedDate.localeCompare(a.finishedDate));
        const doneBox = document.getElementById('installmentsDoneBox');
        if (doneBox) {
          doneBox.style.display = done.length > 0 ? '' : 'none';
          document.getElementById('installmentsDoneCount').textContent = String(done.length);
          document.getElementById('installmentsDoneList').innerHTML = done.map(inst => {
            const acc = installmentWallet(inst);
            return `
              <div class="flex items-center justify-between gap-2 bg-neutral-50 border border-neutral-200 rounded-xl p-2.5 text-sm">
                <div class="min-w-0">
                  <span class="font-bold text-obsidian block break-words">✅ ${escapeHtml(inst.title)}</span>
                  <span class="text-xs text-neutral-600">${escapeHtml(formatValueByCurrency(inst.total, acc ? acc.currency : 'THB'))} • ${inst.months} งวด • จบ ${escapeHtml(fmtDate(inst.finishedDate))}${inst.paidOff ? ' (โปะปิดยอด)' : ''}</span>
                </div>
                <button type="button" data-inst-forget="${escapeHtml(inst.id)}" aria-label="ลบ ${escapeHtml(inst.title)} ออกจากรายการที่จบแล้ว" class="text-neutral-500 hover:text-rose-600 font-bold text-lg px-2 cursor-pointer">×</button>
              </div>`;
          }).join('');
        }

        // 2.0: the money always comes from a spending wallet; a card is chosen in the field below
        const accSel = document.getElementById('newInstallmentAccount');
        if (accSel) {
          const cur = accSel.value;
          accSel.innerHTML = state.accounts.filter(a => accountKindOf(a.id) === 'spend').map(a => `<option value="${escapeHtml(a.id)}">${escapeHtml(walletLabel(a))} (${escapeHtml(a.currency)})</option>`).join('');
          keepOrDefaultWallet(accSel, cur); // 2.0: a new installment starts on the default wallet
        }
        const cardSel = document.getElementById('newInstallmentCard');
        if (cardSel) {
          const curCard = cardSel.value;
          cardSel.innerHTML = `<option value="">${escapeHtml(tr('ไม่ใช่ (ตัดจากบัญชีโดยตรง)', 'No (paid from the wallet directly)'))}</option>` +
            state.accounts.filter(a => accountKindOf(a.id) === 'credit').map(a => `<option value="${escapeHtml(a.id)}">${escapeHtml(walletLabel(a))} (${escapeHtml(a.currency)})</option>`).join('');
          cardSel.value = [...cardSel.options].some(o => o.value === curCard) ? curCard : '';
        }
        updateInstallmentPreview();
      }

      // the card chosen in the form (null = paid from the spending wallet directly)
      function installmentFormCard() {
        const sel = document.getElementById('newInstallmentCard');
        const c = sel && sel.value ? state.accounts.find(a => a.id === sel.value) : null;
        return c && accountKindOf(c.id) === 'credit' ? c : null;
      }
      // the card field is hidden without a card; with a card chosen, the wallet field gives way to a note
      function syncInstallmentCardUi() {
        const wrap = document.getElementById('newInstallmentCardWrap'), accWrap = document.getElementById('newInstallmentAccountWrap'), note = document.getElementById('newInstallmentCardNote');
        if (!wrap) return;
        wrap.style.display = state.accounts.some(a => accountKindOf(a.id) === 'credit') ? '' : 'none';
        const card = installmentFormCard();
        if (accWrap) accWrap.style.display = card ? 'none' : '';
        if (!note) return;
        note.style.display = card ? '' : 'none';
        if (!card) { note.textContent = ''; return; }
        const from = cardPayDefaultFrom(card);
        note.textContent = tr('ค่างวดเข้ายอดค้างบัตร ', 'Each payment goes into the owed amount of ') + walletNameOut(card.name) +
          (from ? tr(' • จ่ายตอนชำระบัตรจาก ', ' • paid when you pay the card, from ') + walletNameOut(from.name) : '');
      }

      function readInstallmentForm() {
        const v = id => (document.getElementById(id) || {}).value;
        return {
          title: String(v('newInstallmentTitle') || '').trim().slice(0, 40),
          total: parseFloat(v('newInstallmentTotal')),
          months: parseInt(v('newInstallmentMonths'), 10),
          day: parseInt(v('newInstallmentDay'), 10),
          paid: parseInt(v('newInstallmentPaid'), 10) || 0,
          accountId: v('newInstallmentAccount'),
          cardId: v('newInstallmentCard') || ''
        };
      }

      function updateInstallmentPreview() {
        const el = document.getElementById('newInstallmentPreview');
        if (!el) return;
        syncInstallmentCardUi();
        const f = readInstallmentForm();
        if (!(f.total > 0) || !(f.months >= 1)) { el.textContent = 'กรอกยอดรวมและจำนวนเดือน แล้วแอปจะคำนวณยอดต่องวดให้'; return; }
        const acc = installmentFormCard() || state.accounts.find(a => a.id === f.accountId) || state.accounts[0];
        const fake = { total: f.total, months: f.months };
        const per = installmentAmount(fake, 1), last = installmentAmount(fake, f.months);
        el.textContent = `งวดละ ${formatMoneyRaw(per, acc.currency)}` + (last !== per ? ` (งวดสุดท้าย ${formatMoneyRaw(last, acc.currency)})` : '') +
          (f.paid > 0 && f.paid < f.months ? ` • จ่ายไปแล้ว ${f.paid} งวด เหลือ ${f.months - f.paid} งวด` : '');
      }

      ['newInstallmentTotal', 'newInstallmentMonths', 'newInstallmentPaid', 'newInstallmentAccount', 'newInstallmentCard'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.addEventListener('input', updateInstallmentPreview); el.addEventListener('change', updateInstallmentPreview); }
      });

      let installmentEditingId = null;
      let installmentEditOrig = null; // total / months / paid as loaded into the form: unchanged = a "จ่ายเงิน" plan stays
      function resetInstallmentForm() {
        installmentEditingId = null;
        ['newInstallmentTitle', 'newInstallmentTotal', 'newInstallmentMonths', 'newInstallmentDay', 'newInstallmentPaid'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
        keepOrDefaultWallet(document.getElementById('newInstallmentAccount'), '');
        const cardSelReset = document.getElementById('newInstallmentCard');
        if (cardSelReset) cardSelReset.value = '';
        setPlanFormMode('installment', false, '+ เพิ่มรายการผ่อน', 'แก้ไขรายการผ่อน', '+ เพิ่มรายการผ่อน');
        updateInstallmentPreview();
      }
      const installmentCancelEditBtnEl = document.getElementById('installmentCancelEditBtn');
      if (installmentCancelEditBtnEl) installmentCancelEditBtnEl.addEventListener('click', resetInstallmentForm);

      const addInstallmentFormEl = document.getElementById('addInstallmentForm');
      if (addInstallmentFormEl) {
        addInstallmentFormEl.addEventListener('submit', (e) => {
          e.preventDefault();
          const f = readInstallmentForm();
          if (!f.title) { triggerToast('ใส่ชื่อรายการผ่อนก่อน เช่น มือถือ', '⚠️'); return; }
          if (!(f.total > 0)) { triggerToast('ใส่ยอดรวมที่ต้องผ่อน', '⚠️'); return; }
          if (!(f.months >= 1 && f.months <= 120)) { triggerToast('จำนวนเดือนต้องอยู่ระหว่าง 1–120', '⚠️'); return; }
          if (!(f.day >= 1 && f.day <= 31)) { triggerToast('วันตัดต้องเป็นวันที่ 1–31', '⚠️'); return; }
          if (f.paid < 0 || f.paid >= f.months) { triggerToast('งวดที่จ่ายไปแล้วต้องน้อยกว่าจำนวนเดือน', '⚠️'); return; }
          if (installmentEditingId) {
            // editing: installments already recorded stay in the history; the next ones use the new figures
            const inst = (state.installments || []).find(i => i.id === installmentEditingId);
            if (inst) {
              const o = installmentEditOrig;
              if (!o || o.total !== round2(f.total) || o.months !== f.months || o.paid !== f.paid) INST_PLAN_KEYS.forEach(k => { delete inst[k]; });
              inst.title = f.title;
              inst.total = round2(f.total);
              inst.months = f.months;
              inst.dayOfMonth = f.day;
              inst.paidCount = f.paid;
              const editCard = installmentFormCard();
              if (editCard) { inst.cardId = editCard.id; inst.accountId = installmentSpendFor(editCard); }
              else {
                delete inst.cardId;
                if (state.accounts.some(a => a.id === f.accountId && accountKindOf(a.id) === 'spend')) inst.accountId = f.accountId;
              }
            }
            resetInstallmentForm();
            markDataModified();
            processInstallments();
            renderAll();
            triggerToast('แก้ไขรายการผ่อนแล้ว', '💳');
            return;
          }
          if (activeInstallments().length >= 30) { triggerToast('เพิ่มรายการผ่อนได้สูงสุด 30 รายการ', '⚠️'); return; }
          ensureInstallmentTag();
          // An installment added after its day this month starts next month (same rule as monthly bills)
          const newCard = installmentFormCard();
          const spendOk = state.accounts.some(a => a.id === f.accountId && accountKindOf(a.id) === 'spend');
          const inst = {
            id: 'inst_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
            title: f.title,
            total: round2(f.total),
            months: f.months,
            dayOfMonth: f.day,
            accountId: newCard ? installmentSpendFor(newCard) : (spendOk ? f.accountId : installmentSpendFor({})),
            paidCount: f.paid,
            startDate: todayStr,
            lastProcessedMonth: '',
            finishedDate: '',
            paidOff: false
          };
          if (newCard) inst.cardId = newCard.id;
          if (installmentDueIn(inst, todayStr.slice(0, 7)) < todayStr) inst.startDate = monthKeyAdd(todayStr.slice(0, 7), 1) + '-01';
          state.installments.push(inst);
          if (typeof xpOnInstAdded === 'function') xpOnInstAdded(inst); // 2.0
          resetInstallmentForm();
          markDataModified();
          processInstallments();
          renderAll();
          const info = installmentLine(inst);
          triggerToast(`เพิ่มรายการผ่อน "${inst.title}" แล้ว งวดถัดไป ${fmtDate(info.next)}`, '💳');
        });
      }

      const installmentsListEl = document.getElementById('installmentsList');
      if (installmentsListEl) {
        installmentsListEl.addEventListener('click', (e) => {
          const payBtn = e.target.closest('[data-inst-pay]');
          const delBtn = e.target.closest('[data-inst-delete]');
          const editBtn = e.target.closest('[data-inst-edit]');
          const id = payBtn ? payBtn.getAttribute('data-inst-pay') : (delBtn ? delBtn.getAttribute('data-inst-delete') : (editBtn ? editBtn.getAttribute('data-inst-edit') : ''));
          const inst = (state.installments || []).find(i => i.id === id);
          if (!inst) return;
          if (editBtn) {
            installmentEditingId = inst.id;
            installmentEditOrig = { total: inst.total, months: inst.months, paid: inst.paidCount };
            const set = (elId, v) => { const el = document.getElementById(elId); if (el) el.value = v; };
            set('newInstallmentTitle', inst.title);
            set('newInstallmentTotal', inst.total);
            set('newInstallmentMonths', inst.months);
            set('newInstallmentDay', inst.dayOfMonth);
            set('newInstallmentPaid', inst.paidCount);
            const accSel = document.getElementById('newInstallmentAccount');
            if (accSel && [...accSel.options].some(o => o.value === inst.accountId)) accSel.value = inst.accountId;
            const cardSelEdit = document.getElementById('newInstallmentCard');
            if (cardSelEdit) cardSelEdit.value = installmentCard(inst) ? inst.cardId : '';
            setPlanFormMode('installment', true, '+ เพิ่มรายการผ่อน', 'แก้ไขรายการผ่อน', '+ เพิ่มรายการผ่อน');
            updateInstallmentPreview();
            return;
          }
          if (payBtn) {
            openInstPay(inst.id);
          } else {
            openActionConfirm({
              tone: 'danger',
              icon: '🗑️',
              title: 'ลบรายการผ่อนนี้ใช่หรือไม่?',
              lines: [inst.title, 'แอปจะหยุดจดค่าผ่อนงวดต่อไป', 'งวดที่จดไปแล้วยังอยู่ในหน้ารายงาน'],
              confirmLabel: 'ลบรายการ',
              onConfirm: () => {
                state.installments = state.installments.filter(i => i.id !== inst.id);
                if (installmentEditingId === inst.id) resetInstallmentForm();
                markDataModified();
                renderAll();
                triggerToast('ลบรายการผ่อนแล้ว', '🗑️');
              }
            });
          }
        });
      }

      const installmentsHomeListEl = document.getElementById('installmentsHomeList');
      if (installmentsHomeListEl) {
        installmentsHomeListEl.addEventListener('click', e => { const r = e.target.closest('[data-inst-go]'); if (r) goToInstallment(r.getAttribute('data-inst-go')); });
        installmentsHomeListEl.addEventListener('keydown', e => {
          const r = e.target.closest('[data-inst-go]');
          if (r && e.target === r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); goToInstallment(r.getAttribute('data-inst-go')); }
        });
      }
      const installmentsManageBtnEl = document.getElementById('installmentsManageBtn');
      if (installmentsManageBtnEl) installmentsManageBtnEl.addEventListener('click', () => openSettingsSection('installments'));

      const installmentsDoneListEl = document.getElementById('installmentsDoneList');
      if (installmentsDoneListEl) {
        installmentsDoneListEl.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-inst-forget]');
          if (!btn) return;
          const inst = (state.installments || []).find(i => i.id === btn.getAttribute('data-inst-forget'));
          if (!inst) return;
          // 1.47: asks first, like every other delete
          openActionConfirm({
            tone: 'danger',
            icon: '🗑️',
            title: 'ลบออกจากรายการที่ผ่อนจบแล้วใช่หรือไม่?',
            lines: [inst.title, 'งวดที่จดไปแล้วยังอยู่ในหน้ารายงาน'],
            confirmLabel: 'ลบรายการ',
            onConfirm: () => {
              state.installments = state.installments.filter(i => i.id !== inst.id);
              markDataModified();
              renderAll();
              triggerToast('ลบรายการผ่อนแล้ว', '🗑️');
            }
          });
        });
      }

