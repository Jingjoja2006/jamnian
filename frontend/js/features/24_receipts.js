      // ----- 1.47: 🧾 RECEIPTS -----
      // A photo is read on the phone with Tesseract.js (its files come from this site and are kept on the phone
      // after the first use; the photo never leaves the phone and is not kept). Or the user pastes text copied with Live Text / Google Lens.
      // parseReceiptText finds the total, the date and the shop; the user checks them before anything is saved.
      // the reader's files are in vendor/tesseract/ on this site (nothing comes from another site)
      const RECEIPT_OCR_DIR = new URL('vendor/tesseract/', location.href).href;
      const RECEIPT_OCR_URL = RECEIPT_OCR_DIR + 'tesseract.min.js';
      const RECEIPT_MONTHS = [
        ['มกราคม|ม\\.?\\s?ค\\.?', 1], ['กุมภาพันธ์|ก\\.?\\s?พ\\.?', 2], ['มีนาคม|มี\\.?\\s?ค\\.?', 3], ['เมษายน|เม\\.?\\s?ย\\.?', 4],
        ['พฤษภาคม|พ\\.?\\s?ค\\.?', 5], ['มิถุนายน|มิ\\.?\\s?ย\\.?', 6], ['กรกฎาคม|ก\\.?\\s?ค\\.?', 7], ['สิงหาคม|ส\\.?\\s?ค\\.?', 8],
        ['กันยายน|ก\\.?\\s?ย\\.?', 9], ['ตุลาคม|ต\\.?\\s?ค\\.?', 10], ['พฤศจิกายน|พ\\.?\\s?ย\\.?', 11], ['ธันวาคม|ธ\\.?\\s?ค\\.?', 12]
      ];
      const RECEIPT_EN_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
      // amounts on one line: "1,250.00", "250,00" (comma as decimal point), "39"; not dates, times, phone or tax numbers
      function receiptLineAmounts(line) {
        const out = [];
        const re = /\d[\d,]*(?:[.,]\d{1,2})?/g;
        let m;
        while ((m = re.exec(line))) {
          let s = m[0].replace(/,+$/, '');
          const i = m.index, before = line[i - 1] || '', after = line[i + m[0].length] || '', after2 = line[i + m[0].length + 1] || '';
          if (/[\/:]/.test(before) || /[\/:]/.test(after)) continue;
          if (after === '-' && /\d/.test(after2)) continue;
          if (before === '-' && /\d/.test(line[i - 2] || '')) continue;
          const dec = s.match(/[.,](\d{1,2})$/);
          const intPart = (dec ? s.slice(0, s.length - dec[0].length) : s).replace(/,/g, '');
          if (!intPart || intPart.length > 7) continue;
          const value = parseFloat(intPart + (dec ? '.' + dec[1] : ''));
          if (value > 0) out.push({ value: round2(value), hasDec: !!dec });
        }
        return out;
      }
      function receiptLineScore(line) {
        if (/เงินทอน|ทอน|change|เงินสด|cash|รับเงิน|รับมา|tender|ส่วนลด|discount/i.test(line)) return -1;
        let s = 0;
        if (/sub\s*-?\s*total|ราคาก่อน/i.test(line)) s = 2;
        else if (/ยอดสุทธิ|รวมทั้งสิ้น|ยอดชำระ|ที่ต้องชำระ|ชำระทั้งสิ้น|grand\s*total|net\s*total|amount\s*due|total\s*due/i.test(line)) s = 5;
        else if (/ยอดรวม|รวมเงิน|รวมสุทธิ|สุทธิ|^\s*รวม|total|\bnet\b/i.test(line)) s = 4;
        else if (/รวม|ทั้งหมด|amount|balance/i.test(line)) s = 3;
        if (s > 0 && /vat|ภาษี|\btax\b/i.test(line) && s < 5) s -= 2;
        return s;
      }
      function receiptYearToCE(y, d, m, today) {
        const t = new Date(today + 'T12:00:00'), lo = new Date(t), hi = new Date(t);
        lo.setDate(lo.getDate() - 400); hi.setDate(hi.getDate() + 1);
        const opts = y >= 100 ? [y > 2400 ? y - 543 : y] : [2000 + y, 2500 + y - 543];
        let best = null;
        opts.forEach(cy => {
          const dt = new Date(cy, m - 1, d, 12);
          if (dt.getMonth() !== m - 1 || dt < lo || dt > hi) return;
          if (!best || Math.abs(dt - t) < Math.abs(best - t)) best = dt;
        });
        return best ? best.getFullYear() + '-' + String(best.getMonth() + 1).padStart(2, '0') + '-' + String(best.getDate()).padStart(2, '0') : '';
      }
      function receiptFindDate(text, today) {
        let m;
        const num = /(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{2,4})(?!\d)/g;
        while ((m = num.exec(text))) {
          let d = +m[1], mo = +m[2];
          if (mo > 12 && d <= 12) { const x = d; d = mo; mo = x; } // month first (US style)
          const r = mo >= 1 && mo <= 12 ? receiptYearToCE(+m[3], d, mo, today) : '';
          if (r) return r;
        }
        for (const [src, mo] of RECEIPT_MONTHS) {
          const re = new RegExp('(\\d{1,2})\\s*(?:' + src + ')\\s*(\\d{2,4})(?!\\d)', 'g');
          while ((m = re.exec(text))) { const r = receiptYearToCE(+m[2], +m[1], mo, today); if (r) return r; }
        }
        const en = /(\d{1,2})[\s\-]*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s\-,.]*(\d{2,4})(?!\d)/gi;
        while ((m = en.exec(text))) { const r = receiptYearToCE(+m[3], +m[1], RECEIPT_EN_MONTHS.indexOf(m[2].toLowerCase()) + 1, today); if (r) return r; }
        return '';
      }
      function parseReceiptText(raw, today) {
        today = today || todayStr;
        const text = String(raw || '').replace(/[๐-๙]/g, c => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(c)));
        const lines = text.split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
        // the total: the best keyword line ("ยอดสุทธิ", "TOTAL", ...); its last amount, or the next line's
        let best = null;
        const pool = [];
        lines.forEach((line, i) => {
          const score = receiptLineScore(line);
          const amts = receiptLineAmounts(line);
          if (score >= 0) amts.filter(a => a.hasDec).forEach(a => pool.push(a.value));
          if (score <= 0) return;
          let a = amts.length ? amts[amts.length - 1] : null;
          if (!a && lines[i + 1] && receiptLineScore(lines[i + 1]) === 0) { const n = receiptLineAmounts(lines[i + 1]); a = n.length ? n[n.length - 1] : null; }
          if (!a) return;
          if (!best || score > best.score || (score === best.score && i > best.i)) best = { value: a.value, score, i };
        });
        let amount = best ? best.value : 0;
        if (!amount) amount = pool.length ? Math.max(...pool) : 0; // no total line: the largest amount with satang
        const candidates = [...new Set([amount].concat(pool.sort((a, b) => b - a)))].filter(v => v > 0).slice(0, 6);
        // the shop: one of the first lines that has words and is not a heading, address or number line
        let shop = '';
        for (const l of lines.slice(0, 6)) {
          const c = l.replace(/สาขา.*$|branch.*$|\(.*?\)/i, '').replace(/[|*#=_~<>{}\[\]]/g, '').trim();
          if (/ใบเสร็จ|ใบกำกับ|receipt|invoice|เลขประจำตัว|tax\s*id|โทร|tel|วันที่|date|เวลา|time|pos|cashier|พนักงาน|www|http|\d{5,}/i.test(c)) continue;
          if ((c.match(/[A-Za-zก-๛]/g) || []).length < 3) continue;
          shop = c.slice(0, 40);
          break;
        }
        return { amount, candidates, date: receiptFindDate(text, today), shop, lines: lines.length };
      }
      window.parseReceiptText = parseReceiptText;

      let receiptOcrPromise = null;
      function loadReceiptReader(onStatus) {
        if (receiptOcrPromise) return receiptOcrPromise;
        receiptOcrPromise = new Promise((resolve, reject) => {
          if (window.Tesseract) return resolve(window.Tesseract);
          const s = document.createElement('script');
          s.src = RECEIPT_OCR_URL;
          s.onload = () => (window.Tesseract ? resolve(window.Tesseract) : reject(new Error('no reader')));
          s.onerror = () => reject(new Error('download failed'));
          document.head.appendChild(s);
        }).then(T => T.createWorker('tha+eng', 1, {
          // same-site files only (the page policy allows nothing else); the worker starts from its own file, not a blob
          workerPath: RECEIPT_OCR_DIR + 'worker.min.js',
          corePath: RECEIPT_OCR_DIR + 'core',
          langPath: RECEIPT_OCR_DIR + 'lang',
          workerBlobURL: false,
          logger: m => {
            if (!onStatus || !m) return;
            if (m.status === 'recognizing text') onStatus(tr('กำลังอ่านบิล… ', 'Reading the receipt… ') + Math.round((m.progress || 0) * 100) + '%');
            else if (/load/.test(m.status || '')) onStatus(tr('กำลังโหลดตัวอ่าน (ครั้งแรกอาจใช้เวลาสักครู่)…', 'Getting the reader ready (the first time takes a while)…'));
          }
        })).catch(e => { receiptOcrPromise = null; throw e; });
        return receiptOcrPromise;
      }
      // Prepare the photo so the numbers read clearly: about 2000 px on the long side (small photos are enlarged up to 2x,
      // big ones shrunk so reading stays quick), grey, and the contrast stretched (faded thermal paper becomes darker)
      function receiptImageForReading(file) {
        return new Promise((resolve, reject) => {
          const url = URL.createObjectURL(file);
          const img = new Image();
          img.onload = () => {
            const k = Math.min(2, 2000 / Math.max(img.width, img.height));
            const c = document.createElement('canvas');
            c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
            const g = c.getContext('2d');
            g.imageSmoothingQuality = 'high';
            g.drawImage(img, 0, 0, c.width, c.height);
            try {
              const data = g.getImageData(0, 0, c.width, c.height), px = data.data;
              const hist = new Uint32Array(256);
              for (let i = 0; i < px.length; i += 4) { const y = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000 | 0; px[i] = y; hist[y]++; }
              const n = px.length / 4; let lo = 0, hi = 255, acc = 0;
              while (lo < 255 && (acc += hist[lo]) < n * 0.02) lo++;
              acc = 0; while (hi > 0 && (acc += hist[hi]) < n * 0.02) hi--;
              const span = Math.max(1, hi - lo);
              for (let i = 0; i < px.length; i += 4) { const v = Math.max(0, Math.min(255, (px[i] - lo) * 255 / span)); px[i] = px[i + 1] = px[i + 2] = v; }
              g.putImageData(data, 0, 0);
            } catch (e) { /* keep the plain picture */ }
            URL.revokeObjectURL(url);
            resolve(c);
          };
          img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('not an image')); };
          img.src = url;
        });
      }

      const receiptModalEl = document.getElementById('receiptModal');
      const receiptStatusEl = document.getElementById('receiptStatus');
      function receiptStatus(text, isError) {
        if (!receiptStatusEl) return;
        receiptStatusEl.style.display = text ? 'block' : 'none';
        receiptStatusEl.textContent = text || '';
        receiptStatusEl.className = 'text-sm font-semibold leading-relaxed ' + (isError ? 'text-rose-700' : 'text-gold-deep');
      }
      function receiptShowStep(step) {
        document.getElementById('receiptPick').style.display = step === 'pick' ? '' : 'none';
        document.getElementById('receiptForm').style.display = step === 'form' ? '' : 'none';
      }
      function openReceiptModal() {
        if (!receiptModalEl) return;
        receiptShowStep('pick');
        receiptStatus('');
        receiptModalEl.style.display = 'flex';
      }
      function closeReceiptModal() {
        if (receiptModalEl) receiptModalEl.style.display = 'none';
        ['receiptCameraInput', 'receiptFileInput'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
      }
      window.openReceiptModal = openReceiptModal;
      window.closeReceiptModal = closeReceiptModal;
      function receiptShowResult(r) {
        const note = document.getElementById('receiptNote'), amt = document.getElementById('receiptAmount'), date = document.getElementById('receiptDate'), tagSel = document.getElementById('receiptTag');
        // the item name is left for the user (shop names read from photos are often wrong); the numbers are what matter
        note.value = '';
        amt.value = r.amount > 0 ? r.amount : '';
        date.value = r.date || todayStr;
        tagSel.innerHTML = `<option value="auto">${escapeHtml(tr('✨ แยกหมวดอัตโนมัติ', '✨ Auto category'))}</option>` +
          state.tags.filter(t => t.type !== 'income' && t.id !== 'debt').map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join('');
        tagSel.value = 'auto';
        const chips = document.getElementById('receiptAmountChips');
        chips.innerHTML = r.candidates.length > 1
          ? `<span class="text-xs text-neutral-600 self-center">${escapeHtml(tr('ตัวเลขที่อ่านได้:', 'Numbers found:'))}</span>` + r.candidates.map(v => `<button type="button" data-receipt-amount="${v}" class="text-xs font-bold bg-neutral-100 hover:bg-gold-tint border border-neutral-200 rounded-full px-2.5 py-1 min-h-[32px] cursor-pointer tabular-nums">${escapeHtml(formatMoneyRaw(v, 'THB'))}</button>`).join('')
          : '';
        receiptShowStep('form');
        receiptStatus(r.amount > 0
          ? tr('อ่านตัวเลขได้แล้ว ใส่ชื่อรายการ ตรวจยอดเงิน แล้วกดบันทึก', 'Numbers read. Type the item, check the amount, then save')
          : tr('หายอดรวมไม่เจอ ใส่จำนวนเงินเองได้เลย', 'No total found. Type the amount'), r.amount <= 0);
        if (typeof syncDateLabels === 'function') syncDateLabels();
      }
      async function receiptReadImage(file) {
        if (!file) return;
        receiptStatus(tr('กำลังเตรียมรูป…', 'Preparing the photo…'));
        try {
          const img = await receiptImageForReading(file);
          const worker = await loadReceiptReader(t => receiptStatus(t));
          const res = await worker.recognize(img);
          const text = (res && res.data && res.data.text) || '';
          receiptShowResult(parseReceiptText(text));
        } catch (e) {
          receiptStatus(tr('อ่านรูปไม่ได้ (ครั้งแรกต้องใช้เน็ต) ลองถ่ายใหม่ให้ชัดขึ้น', 'Could not read the photo (the first time needs internet). Try a clearer photo'), true);
        }
      }
      (function wireReceipts() {
        const openBtn = document.getElementById('receiptOpenBtn');
        if (!openBtn || !receiptModalEl) return;
        openBtn.addEventListener('click', openReceiptModal);
        document.getElementById('receiptCloseBtn').addEventListener('click', closeReceiptModal);
        ['receiptCameraInput', 'receiptFileInput'].forEach(id => {
          document.getElementById(id).addEventListener('change', e => receiptReadImage(e.target.files && e.target.files[0]));
        });
        // for the tests: what the photo reader would hand over (the text read from a receipt)
        window.receiptShowText = t => receiptShowResult(parseReceiptText(t));
        document.getElementById('receiptBackBtn').addEventListener('click', () => { receiptShowStep('pick'); receiptStatus(''); });
        document.getElementById('receiptAmountChips').addEventListener('click', e => {
          const b = e.target.closest('[data-receipt-amount]');
          if (b) document.getElementById('receiptAmount').value = b.getAttribute('data-receipt-amount');
        });
        document.getElementById('receiptForm').addEventListener('submit', e => {
          e.preventDefault();
          const amount = round2(parseFloat(document.getElementById('receiptAmount').value));
          const note = (document.getElementById('receiptNote').value || '').trim().slice(0, 60);
          if (!note) { receiptStatus(tr('ใส่ชื่อรายการก่อน เช่น ข้าวกล่อง', 'Type the item first, e.g. lunch box'), true); document.getElementById('receiptNote').focus(); return; }
          if (amount > MAX_AMOUNT) { receiptStatus(tr('จำนวนเงินมากเกินไป (สูงสุด 999,999,999.99)', 'Amount too large (max 999,999,999.99)'), true); return; }
          if (!(amount > 0)) { receiptStatus(tr('ใส่จำนวนเงินก่อน', 'Type the amount first'), true); return; }
          let date = document.getElementById('receiptDate').value;
          if (!isDateStr(date) || date > todayStr) date = todayStr;
          const acc = state.accounts.find(a => a.id === (transactionAccountSelect && transactionAccountSelect.value)) || defaultAccount();
          const tagChoice = document.getElementById('receiptTag').value;
          let tag = state.tags.find(t => t.id === tagChoice && t.type !== 'income');
          if (!tag) {
            const p = parseChatMessage(note + ' ' + amount);
            tag = p && p.valid && p.tag && p.tag.type !== 'income' ? p.tag : (state.tags.find(t => t.id === 'other') || getFallbackTag());
          }
          const tx = {
            id: 'tx_rcpt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            date, note, amount, tagId: tag.id, tagName: tag.name, tagColor: tag.color, type: 'expense',
            accountId: acc.id, accountName: acc.name, currency: normalizeCurrencyCode(acc.currency)
          };
          stampNewTx(tx, ''); // 1.80: today's receipt gets the time it is saved; an older one gets none
          state.transactions.unshift(tx);
          state.transactions.sort((a, b) => b.date.localeCompare(a.date));
          markDataModified();
          closeReceiptModal();
          renderAll();
          triggerToast(tr(`🧾 บันทึก "${note}" ${formatValueByCurrency(amount, tx.currency)} แล้ว`, `🧾 Saved "${note}" ${formatValueByCurrency(amount, tx.currency)}`), '🧾');
        });
      })();

      (function wireBudgetLimit() {
        const tg = document.getElementById('budgetLimitToggle');
        if (!tg) return;
        tg.addEventListener('change', () => {
          state.budget.limitOn = tg.checked;
          saveState();
          renderAll();
          if (tg.checked && !(Number(state.budget.amount) > 0)) {
            triggerToast(tr('ใส่งบไลฟ์สไตล์ในช่องด้านล่างได้เลย', 'Type the lifestyle budget in the box below'), '🎨');
            try { budgetAmountInput.focus(); } catch (e) {}
          }
          else triggerToast(tg.checked ? tr('จำกัดงบไลฟ์สไตล์แล้ว', 'Lifestyle budget limit on') : tr('ไม่จำกัดงบไลฟ์สไตล์ ใช้จากเงินเดือนทั้งหมด', 'No limit: spending comes from the whole salary'), tg.checked ? '🎨' : '💰');
        });
      })();

      function syncPeriodButtonsUI() {
        document.querySelectorAll('.period-segment-btn').forEach(btn => {
          btn.classList.toggle('active', btn.getAttribute('data-period') === state.activePeriod);
        });

        const dailyGroup = document.getElementById('periodSelectorDailyGroup');
        const monthlyGroup = document.getElementById('periodSelectorMonthlyGroup');
        const yearlyGroup = document.getElementById('periodSelectorYearlyGroup');
        const customGroup = document.getElementById('periodSelectorCustomGroup');

        if (dailyGroup) dailyGroup.style.display = (state.activePeriod === 'daily' ? 'block' : 'none');
        if (monthlyGroup) monthlyGroup.style.display = (state.activePeriod === 'monthly' ? 'block' : 'none');
        if (yearlyGroup) yearlyGroup.style.display = (state.activePeriod === 'yearly' ? 'block' : 'none');
        if (customGroup) customGroup.style.display = (state.activePeriod === 'custom' ? 'grid' : 'none');
      }

      document.querySelectorAll('.period-segment-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const next = btn.getAttribute('data-period');
          // 1.47: "กำหนดช่วง" starts at this pay cycle (e.g. 25 Nov - 24 Dec), not the calendar month,
          // so it matches the salary card. The user can then pick any other dates.
          if (next === 'custom' && state.activePeriod !== 'custom') {
            const win = getBudgetDateWindow();
            state.historyCustomStart = win.start;
            state.historyCustomEnd = win.end;
            if (historyCustomStart) historyCustomStart.value = win.start;
            if (historyCustomEnd) historyCustomEnd.value = win.end;
          }
          state.activePeriod = next;
          syncPeriodButtonsUI();
          saveState();
          renderAnalyticsAndTable();
        });
      });

      const historyDayInput = document.getElementById('historyDayInput');
      const historyMonthInput = document.getElementById('historyMonthInput');
      const historyYearInput = document.getElementById('historyYearInput');
      const historyCustomStart = document.getElementById('historyCustomStart');
      const historyCustomEnd = document.getElementById('historyCustomEnd');

      if (historyDayInput) {
        historyDayInput.value = state.historySelectedDay || todayStr;
        historyDayInput.addEventListener('change', () => {
          state.historySelectedDay = historyDayInput.value || todayStr;
          renderAnalyticsAndTable();
        });
      }

      if (historyMonthInput) {
        historyMonthInput.value = state.historySelectedMonth || todayStr.slice(0, 7);
        historyMonthInput.addEventListener('change', () => {
          state.historySelectedMonth = historyMonthInput.value || todayStr.slice(0, 7);
          renderAnalyticsAndTable();
        });
      }

      if (historyYearInput) {
        const curY = parseInt(todayStr.slice(0, 4), 10);
        let yearOpts = '';
        for (let y = curY + 2; y >= curY - 4; y--) {
          yearOpts += `<option value="${y}" ${String(y) === state.historySelectedYear ? 'selected' : ''}>${yearLabelFull(y)}</option>`;
        }
        historyYearInput.innerHTML = yearOpts;
        historyYearInput.addEventListener('change', () => {
          state.historySelectedYear = historyYearInput.value;
          renderAnalyticsAndTable();
        });
      }

      if (historyCustomStart) {
        historyCustomStart.value = state.historyCustomStart || (todayStr.slice(0, 8) + '01');
        historyCustomStart.addEventListener('change', () => {
          state.historyCustomStart = historyCustomStart.value;
          renderAnalyticsAndTable();
        });
      }

      if (historyCustomEnd) {
        historyCustomEnd.value = state.historyCustomEnd || todayStr;
        historyCustomEnd.addEventListener('change', () => {
          state.historyCustomEnd = historyCustomEnd.value;
          renderAnalyticsAndTable();
        });
      }

      function escapeHtml(str) {
        // 1.70: the single quote too, and 0 stays "0"
        return String(str == null ? '' : str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function renderAll() {
        applyUiPrefs();
        renderTags();
        renderAccounts();
        renderFavorites();
        renderRecurring();
        renderCustomHolidays();
        renderHolidaySyncUI();
        renderBudgetSection();
        syncPeriodButtonsUI();
        renderAnalyticsAndTable();
        updateSettingsSummaries();
        renderGoalsUI();
        renderCurrencyUI();
        applyPrivacyButton();
        renderPinSettings();
        renderInstallHelp();
        // 1.84: the update box follows a language change (only once its part has started)
        if (typeof aboutUpdateState !== 'undefined' && aboutUpdateState && typeof renderAboutUpdate === 'function') renderAboutUpdate();
        syncDateLabels();
        renderNotifyPrefs();
        // 1.54: not while the data is still locked by the PIN: the app then only holds empty start-up data, so it would
        // ask for this cycle's salary (or post bills) for data it cannot see. They run right after the PIN opens it.
        if (!vaultSealed) {
          processMonthlyPaycheckAutomation();
          const billsPosted = processMonthlyRecurringBills();
          const instPosted = processInstallments();
          const cardsPaid = processCardAutoPay(); // 2.0: after the installments, so a period due on the due day counts
          if (instPosted + billsPosted + cardsPaid > 0) {
            renderBudgetSection();
            renderAnalyticsAndTable();
            updateSettingsSummaries();
          }
        }
        renderInstallmentsHome();
        renderInstallmentsSettings();
        renderDebts();
        renderPlanSummary();
        renderGreeting();
        if (typeof renderXp === 'function') renderXp(); // 2.0: level row in the header
        renderProfileSettings();
        renderRetentionUI();
        renderChatHints();
        renderAppVersion();
        applyLanguage();
        scheduleFitAmounts();
        labelIconButtons();
        if (typeof lucide !== 'undefined') {
          lucide.createIcons();
        }
      }

