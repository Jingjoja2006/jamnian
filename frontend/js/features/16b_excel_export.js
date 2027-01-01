      // --- 📊 1.58: Excel export ---
      // The user picks a period (month, year, pay cycle or own dates). The workbook has two sheets:
      // "สรุป" (totals, categories, months) and "รายการ" (every entry with separate income / expense / transfer columns
      // and a total row). Cells are written one by one: text is always a text cell (so "=..." never becomes a formula),
      // dates are real Excel dates, amounts are numbers with #,##0.00. Styles need the xlsx-js-style build of SheetJS.
      let xpMode = 'month';
      const XP_GOLD = 'C59B47', XP_DARK = '121212', XP_LINE = 'D4D4D4';

      function xpMonthsWithData() {
        const months = new Set([todayStr.slice(0, 7)]);
        state.transactions.forEach(t => { if (isDateStr(t.date)) months.add(t.date.slice(0, 7)); });
        return Array.from(months).sort().reverse().slice(0, 120);
      }
      function xpYearsWithData() {
        const years = new Set([todayStr.slice(0, 4)]);
        state.transactions.forEach(t => { if (isDateStr(t.date)) years.add(t.date.slice(0, 4)); });
        return Array.from(years).sort().reverse();
      }
      // this pay cycle and the 11 before it (one cycle only when the budget uses fixed dates)
      function xpCycles() {
        const out = [];
        const seen = new Set();
        let ref = todayStr;
        for (let i = 0; i < 12; i++) {
          const win = getBudgetDateWindow(ref);
          if (!win || !isDateStr(win.start) || !isDateStr(win.end) || seen.has(win.start)) break;
          seen.add(win.start);
          out.push({ start: win.start, end: win.end });
          if (state.budget.mode === 'customRange') break;
          ref = addDaysStr(win.start, -1);
        }
        return out;
      }
      function xpLastDay(ym) {
        const y = parseInt(ym.slice(0, 4), 10), m = parseInt(ym.slice(5, 7), 10);
        return ym + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0');
      }
      // the chosen period: { start, end, label, fileTag }
      function xpRange() {
        const val = id => (document.getElementById(id) || {}).value || '';
        if (xpMode === 'year') {
          const y = /^\d{4}$/.test(val('xpYear')) ? val('xpYear') : todayStr.slice(0, 4);
          return { start: y + '-01-01', end: y + '-12-31', label: yearLabel(y), fileTag: y };
        }
        if (xpMode === 'cycle') {
          const [s, e] = val('xpCycle').split('|');
          const c = isDateStr(s) && isDateStr(e) ? { start: s, end: e } : (xpCycles()[0] || { start: todayStr, end: todayStr });
          return { start: c.start, end: c.end, label: tr('รอบเงินเดือน ', 'Pay cycle ') + fmtDate(c.start) + ' – ' + fmtDate(c.end), fileTag: c.start + '_' + c.end };
        }
        if (xpMode === 'custom') {
          let s = val('xpStart'), e = val('xpEnd');
          if (!isDateStr(s)) s = todayStr;
          if (!isDateStr(e)) e = todayStr;
          if (s > e) { const t = s; s = e; e = t; }
          return { start: s, end: e, label: fmtDate(s) + ' – ' + fmtDate(e), fileTag: s + '_' + e };
        }
        const ym = /^\d{4}-\d{2}$/.test(val('xpMonth')) ? val('xpMonth') : todayStr.slice(0, 7);
        return { start: ym + '-01', end: xpLastDay(ym), label: fmtMonth(ym), fileTag: ym };
      }
      function xpEntries(r) {
        return state.transactions.filter(t => isDateStr(t.date) && t.date >= r.start && t.date <= r.end)
          .slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
      }

      function renderExcelExport() {
        document.querySelectorAll('#xpModeBtns [data-xp-mode]').forEach(b => {
          const on = b.getAttribute('data-xp-mode') === xpMode;
          b.className = 'xp-mode text-sm font-bold py-2.5 min-h-[44px] rounded-xl border cursor-pointer transition ' +
            (on ? 'bg-obsidian text-gold-satin border-gold/40' : 'bg-white text-obsidian border-neutral-300');
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        const show = (id, on) => { const el = document.getElementById(id); if (el) el.style.display = on ? '' : 'none'; };
        show('xpMonthGroup', xpMode === 'month');
        show('xpYearGroup', xpMode === 'year');
        show('xpCycleGroup', xpMode === 'cycle');
        show('xpCustomGroup', xpMode === 'custom');
        const r = xpRange();
        const n = xpEntries(r).length;
        const count = document.getElementById('xpCount');
        if (count) count.textContent = n ? tr(`${r.label} • พบ ${n} รายการ`, `${r.label} • ${n} ${n === 1 ? 'entry' : 'entries'}`) : tr(`${r.label} • ไม่มีรายการในช่วงนี้`, `${r.label} • no entries in this period`);
        const okBtn = document.getElementById('xpOkBtn');
        if (okBtn) okBtn.disabled = n === 0;
        if (typeof syncDateLabels === 'function') syncDateLabels();
      }

      window.openExcelExport = function () {
        const m = document.getElementById('excelExportModal');
        if (!m) return;
        const fill = (id, items) => { const el = document.getElementById(id); if (el) el.innerHTML = items.map(([v, t]) => `<option value="${escapeHtml(v)}">${escapeHtml(t)}</option>`).join(''); };
        fill('xpMonth', xpMonthsWithData().map(ym => [ym, fmtMonth(ym)]));
        fill('xpYear', xpYearsWithData().map(y => [y, yearLabel(y)]));
        const cycles = xpCycles();
        fill('xpCycle', cycles.map((c, i) => [c.start + '|' + c.end, (i === 0 ? tr('รอบนี้: ', 'This cycle: ') : '') + fmtDate(c.start) + ' – ' + fmtDate(c.end)]));
        const s = document.getElementById('xpStart'), e = document.getElementById('xpEnd');
        if (s && !isDateStr(s.value)) s.value = cycles[0] ? cycles[0].start : todayStr.slice(0, 8) + '01';
        if (e && !isDateStr(e.value)) e.value = todayStr;
        xpMode = 'month';
        renderExcelExport();
        m.style.display = 'flex';
      };
      function closeExcelExport() {
        const m = document.getElementById('excelExportModal');
        if (m) m.style.display = 'none';
      }
      (function wireExcelExport() {
        const box = document.getElementById('xpModeBtns');
        if (box) box.addEventListener('click', e => {
          const b = e.target.closest('[data-xp-mode]');
          if (!b) return;
          xpMode = b.getAttribute('data-xp-mode');
          renderExcelExport();
        });
        ['xpMonth', 'xpYear', 'xpCycle', 'xpStart', 'xpEnd'].forEach(id => {
          const el = document.getElementById(id);
          if (el) { el.addEventListener('change', renderExcelExport); el.addEventListener('input', renderExcelExport); }
        });
        const cancel = document.getElementById('xpCancelBtn');
        if (cancel) cancel.addEventListener('click', closeExcelExport);
        const ok = document.getElementById('xpOkBtn');
        if (ok) ok.addEventListener('click', async () => {
          const r = xpRange();
          const list = xpEntries(r);
          if (!list.length) return;
          closeExcelExport();
          await exportExcelFile(r, list);
        });
        closeOnOutsideTap('excelExportModal', closeExcelExport);
      })();

      // ----- the workbook -----
      function xpColName(i) {
        let s = '';
        for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s;
        return s;
      }
      function xpNewSheet() { return { __maxR: 0, __maxC: 0 }; }
      // r, c start at 0. Text stays text (t:'s'), numbers are numbers, { date } becomes an Excel date, { f } a formula.
      function xpSet(ws, r, c, v, s, z) {
        const cell = {};
        if (v && typeof v === 'object' && v.date) {
          const p = v.date.split('-').map(Number);
          cell.t = 'n'; cell.v = (Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(1899, 11, 30)) / 86400000; cell.z = 'dd/mm/yyyy';
        } else if (v && typeof v === 'object' && v.f) {
          cell.t = 'n'; cell.v = Number(v.v) || 0; cell.f = v.f;
        } else if (typeof v === 'number' && Number.isFinite(v)) {
          cell.t = 'n'; cell.v = v;
        } else {
          cell.t = 's'; cell.v = String(v == null ? '' : v);
        }
        if (z) cell.z = z;
        if (s) cell.s = s;
        ws[xpColName(c) + (r + 1)] = cell;
        ws.__maxR = Math.max(ws.__maxR, r);
        ws.__maxC = Math.max(ws.__maxC, c);
        return cell;
      }
      function xpFinish(ws, cols) {
        ws['!ref'] = 'A1:' + xpColName(ws.__maxC) + (ws.__maxR + 1);
        ws['!cols'] = cols.map(w => ({ wch: w }));
        delete ws.__maxR; delete ws.__maxC;
        return ws;
      }
      const XP_MONEY = '#,##0.00';
      const xpStyle = {
        title: { font: { bold: true, sz: 16, color: { rgb: XP_DARK } } },
        sub: { font: { sz: 11, color: { rgb: '525252' } } },
        section: { font: { bold: true, sz: 12, color: { rgb: '85651F' } } },
        head: { font: { bold: true, color: { rgb: XP_DARK } }, fill: { patternType: 'solid', fgColor: { rgb: 'EADBC0' } },
          alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border: { bottom: { style: 'thin', color: { rgb: XP_GOLD } } } },
        row: { border: { bottom: { style: 'hair', color: { rgb: XP_LINE } } } },
        total: { font: { bold: true }, fill: { patternType: 'solid', fgColor: { rgb: 'FBF7EE' } }, border: { top: { style: 'thin', color: { rgb: XP_GOLD } } } },
        income: { font: { bold: true, color: { rgb: '047857' } } },
        expense: { font: { bold: true, color: { rgb: 'BE123C' } } },
        bold: { font: { bold: true } }
      };
      function xpTypeName(t) { return isDebtTx(t) ? tr('ยืม/คืนเงิน', 'Lent / borrowed') : t.type === 'income' ? tr('รายรับ', 'Income') : (t.type === 'transfer' ? tr('โอนเงิน', 'Transfer') : (isSavingsTx(t) ? tr('เงินออม', 'Savings') : tr('รายจ่าย', 'Expense'))); }

      // The numbers for the summary (baht only; other currencies are counted and listed in "รายการ")
      function xpSummary(list) {
        const thb = list.filter(t => normalizeCurrencyCode(t.currency) === 'THB');
        const sum = f => Math.round(thb.filter(f).reduce((a, t) => a + (Number(t.amount) || 0), 0) * 100) / 100;
        const income = sum(t => t.type === 'income' && !isDebtTx(t)); // 2.0: money lent / borrowed is listed in the entries but is in no total
        const savings = sum(t => isSavingsTx(t));
        const expense = sum(t => t.type === 'expense' && !isSavingsTx(t) && !isDebtTx(t));
        const cats = new Map();
        thb.filter(t => t.type === 'expense' && !isSavingsTx(t) && !isDebtTx(t)).forEach(t => {
          const tag = state.tags.find(x => x.id === t.tagId);
          const key = t.tagId || 'other';
          const c = cats.get(key) || { name: catNameOut(tag ? tag.name : (t.tagName || 'อื่นๆ')), count: 0, amount: 0 }; // 1.60: English names in English mode
          c.count++; c.amount += Number(t.amount) || 0;
          cats.set(key, c);
        });
        const months = new Map();
        thb.forEach(t => {
          const ym = t.date.slice(0, 7);
          const m = months.get(ym) || { income: 0, expense: 0, savings: 0 };
          const a = Number(t.amount) || 0;
          if (isDebtTx(t)) return;
          if (t.type === 'income') m.income += a;
          else if (isSavingsTx(t)) m.savings += a;
          else if (t.type === 'expense') m.expense += a;
          months.set(ym, m);
        });
        return {
          income, expense, savings, net: Math.round((income - expense - savings) * 100) / 100,
          cats: Array.from(cats.values()).sort((a, b) => b.amount - a.amount),
          months: Array.from(months.entries()).sort((a, b) => a[0].localeCompare(b[0])),
          otherCurrency: list.length - thb.length
        };
      }

      function buildExcelSheets(r, list) {
        const S = xpSummary(list);
        // ---------- sheet 1: สรุป ----------
        const ws = xpNewSheet();
        let row = 0;
        xpSet(ws, row++, 0, tr('JamNian • สรุปรายรับรายจ่าย', 'JamNian • Income & expense summary'), xpStyle.title);
        // 1.70: the dates are added only when the name of the period does not already hold them (pay cycle, own dates)
        const rangeText = fmtDate(r.start) + ' – ' + fmtDate(r.end);
        xpSet(ws, row++, 0, tr('ช่วง: ', 'Period: ') + r.label + (String(r.label).indexOf(rangeText) >= 0 ? '' : ' (' + rangeText + ')'), xpStyle.sub);
        const entriesEn = n => n + (n === 1 ? ' entry' : ' entries');
        xpSet(ws, row++, 0, tr('ส่งออกเมื่อ ', 'Exported ') + fmtDate(todayStr) + tr(' • ทั้งหมด ' + list.length + ' รายการ', ' • ' + entriesEn(list.length)), xpStyle.sub);
        if (S.otherCurrency) xpSet(ws, row++, 0, tr(`มี ${S.otherCurrency} รายการเป็นสกุลเงินอื่น ไม่นับในสรุปนี้ (ดูในแผ่น "รายการ")`, `${entriesEn(S.otherCurrency)} in other currencies ${S.otherCurrency === 1 ? 'is' : 'are'} not in this summary (see "Entries")`), xpStyle.sub);
        row++;
        xpSet(ws, row++, 0, tr('ภาพรวม (บาท)', 'Overview (THB)'), xpStyle.section);
        [[tr('รายรับ', 'Income'), S.income, xpStyle.income], [tr('รายจ่าย', 'Expenses'), S.expense, xpStyle.expense],
          [tr('เงินออม', 'Savings'), S.savings, null], [tr('คงเหลือ', 'Left'), S.net, xpStyle.bold]].forEach(([k, v, st]) => {
          xpSet(ws, row, 0, k, xpStyle.row);
          xpSet(ws, row, 1, v, Object.assign({}, xpStyle.row, st || {}), XP_MONEY);
          row++;
        });
        row++;
        xpSet(ws, row++, 0, tr('รายจ่ายตามหมวดหมู่ (บาท)', 'Expenses by category (THB)'), xpStyle.section);
        [tr('หมวดหมู่', 'Category'), tr('รายการ', 'Entries'), tr('ยอดเงิน', 'Amount'), tr('% ของรายจ่าย', '% of expenses')].forEach((h, c) => xpSet(ws, row, c, h, xpStyle.head));
        row++;
        const catFirst = row;
        S.cats.forEach(c => {
          xpSet(ws, row, 0, c.name, xpStyle.row);
          xpSet(ws, row, 1, c.count, xpStyle.row, '#,##0');
          xpSet(ws, row, 2, Math.round(c.amount * 100) / 100, xpStyle.row, XP_MONEY);
          xpSet(ws, row, 3, S.expense > 0 ? c.amount / S.expense : 0, xpStyle.row, '0%');
          row++;
        });
        if (S.cats.length) {
          xpSet(ws, row, 0, tr('รวม', 'Total'), xpStyle.total);
          xpSet(ws, row, 1, { f: `SUM(B${catFirst + 1}:B${row})`, v: S.cats.reduce((a, c) => a + c.count, 0) }, xpStyle.total, '#,##0');
          xpSet(ws, row, 2, { f: `SUM(C${catFirst + 1}:C${row})`, v: S.expense }, xpStyle.total, XP_MONEY);
          xpSet(ws, row, 3, S.expense > 0 ? 1 : 0, xpStyle.total, '0%');
          row++;
        } else {
          xpSet(ws, row++, 0, tr('ไม่มีรายจ่ายในช่วงนี้', 'No expenses in this period'), xpStyle.sub);
        }
        if (S.months.length > 1) {
          row++;
          xpSet(ws, row++, 0, tr('แยกรายเดือน (บาท)', 'By month (THB)'), xpStyle.section);
          [tr('เดือน', 'Month'), tr('รายรับ', 'Income'), tr('รายจ่าย', 'Expenses'), tr('เงินออม', 'Savings'), tr('คงเหลือ', 'Left')].forEach((h, c) => xpSet(ws, row, c, h, xpStyle.head));
          row++;
          const mFirst = row;
          S.months.forEach(([ym, m]) => {
            xpSet(ws, row, 0, fmtMonth(ym), xpStyle.row);
            xpSet(ws, row, 1, Math.round(m.income * 100) / 100, xpStyle.row, XP_MONEY);
            xpSet(ws, row, 2, Math.round(m.expense * 100) / 100, xpStyle.row, XP_MONEY);
            xpSet(ws, row, 3, Math.round(m.savings * 100) / 100, xpStyle.row, XP_MONEY);
            xpSet(ws, row, 4, { f: `B${row + 1}-C${row + 1}-D${row + 1}`, v: m.income - m.expense - m.savings }, xpStyle.row, XP_MONEY);
            row++;
          });
          xpSet(ws, row, 0, tr('รวม', 'Total'), xpStyle.total);
          ['B', 'C', 'D', 'E'].forEach((col, i) => xpSet(ws, row, i + 1, { f: `SUM(${col}${mFirst + 1}:${col}${row})`, v: [S.income, S.expense, S.savings, S.net][i] }, xpStyle.total, XP_MONEY));
          row++;
        }
        const summary = xpFinish(ws, [30, 14, 16, 14, 16]);
        summary['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 4 } }];

        // ---------- sheet 2: รายการ ----------
        const we = xpNewSheet();
        const heads = [tr('วันที่', 'Date'), tr('ประเภท', 'Type'), tr('หมวดหมู่', 'Category'), tr('รายการ', 'Description'), tr('กระเป๋าเงิน', 'Wallet'),
          tr('รายรับ', 'Income'), tr('รายจ่าย', 'Expense'), tr('เงินออม', 'Savings'), tr('โอนเงิน', 'Transfer'), tr('สกุลเงิน', 'Currency'), tr('เป้าหมายออม', 'Savings goal'), tr('เวลา', 'Time'), tr('ยืม/คืนเงิน', 'Lent / borrowed')];
        heads.forEach((h, c) => xpSet(we, 0, c, h, xpStyle.head));
        // 1.68: savings has its own column (as in the summary), so the expense total never includes savings
        const xpCol = t => isDebtTx(t) ? 'debt' : t.type === 'income' ? 'income' : (isSavingsTx(t) ? 'savings' : (t.type === 'transfer' ? 'transfer' : 'expense'));
        list.forEach((t, i) => {
          const r2 = i + 1;
          const a = Math.round((Number(t.amount) || 0) * 100) / 100;
          const k = xpCol(t);
          xpSet(we, r2, 0, { date: t.date }, xpStyle.row);
          xpSet(we, r2, 1, xpTypeName(t), xpStyle.row);
          xpSet(we, r2, 2, t.type === 'transfer' ? tr('โอนเงิน', 'Transfer') : catNameOut(t.tagName || ''), xpStyle.row);
          xpSet(we, r2, 3, t.note || '', xpStyle.row);
          xpSet(we, r2, 4, walletNameOut(t.accountName || '') + (t.type === 'transfer' && t.toAccountName ? ' → ' + walletNameOut(t.toAccountName) : '') +
            // 2.0: a transfer between currencies: what arrived (the amount columns hold what left, in "สกุลเงิน")
            (isFxTransfer(t) ? tr(' • ได้รับ ', ' • received ') + Number(t.toAmount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + normalizeCurrencyCode(t.toCurrency) : ''), xpStyle.row);
          xpSet(we, r2, 5, k === 'income' ? a : '', xpStyle.row, XP_MONEY);
          xpSet(we, r2, 6, k === 'expense' ? a : '', xpStyle.row, XP_MONEY);
          xpSet(we, r2, 7, k === 'savings' ? a : '', xpStyle.row, XP_MONEY);
          xpSet(we, r2, 8, k === 'transfer' ? a : '', xpStyle.row, XP_MONEY);
          xpSet(we, r2, 9, normalizeCurrencyCode(t.currency), xpStyle.row);
          xpSet(we, r2, 10, t.goalId ? goalNameById(t.goalId) : '', xpStyle.row);
          // 1.80: the exact time, or the period the user picked (an old entry: empty)
          const per = periodInfo(txPeriod(t));
          xpSet(we, r2, 11, t.time ? t.time : (per ? tr(per.th, per.en) : ''), xpStyle.row);
          xpSet(we, r2, 12, k === 'debt' ? (t.type === 'income' ? a : -a) : '', xpStyle.row, XP_MONEY); // + money in, - money out
        });
        const last = list.length + 1; // last data row (1-based)
        const totalRow = list.length + 1; // 0-based index of the total row
        const thb = list.filter(t => normalizeCurrencyCode(t.currency) === 'THB');
        const thbSum = kind => Math.round(thb.filter(t => xpCol(t) === kind).reduce((x, t) => x + (Number(t.amount) || 0), 0) * 100) / 100;
        xpSet(we, totalRow, 0, tr('รวม (บาท)', 'Total (THB)'), xpStyle.total);
        for (let c = 1; c <= 12; c++) if (c < 5 || c > 8) xpSet(we, totalRow, c, '', xpStyle.total);
        [['F', 5, 'income'], ['G', 6, 'expense'], ['H', 7, 'savings'], ['I', 8, 'transfer']].forEach(([col, c, kind]) => {
          xpSet(we, totalRow, c, { f: `SUMIF($J$2:$J$${last},"THB",${col}2:${col}${last})`, v: thbSum(kind) }, xpStyle.total, XP_MONEY);
        });
        const entries = xpFinish(we, [12, 10, 22, 32, 18, 13, 13, 13, 13, 9, 18, 14, 14]);
        entries['!autofilter'] = { ref: 'A1:M' + last };
        return { summary, entries, totals: S };
      }

      function xpFileName(r) { return 'JamNian_' + String(r.fileTag).replace(/[^\w-]/g, '_') + '.xlsx'; }

      async function exportExcelFile(r, list) {
        if (typeof XLSX === 'undefined' || !XLSX.utils || typeof XLSX.utils.book_new !== 'function') {
          exportCsvFile(todayStr, list);
          return;
        }
        try {
          const sheets = buildExcelSheets(r, list);
          const workbook = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(workbook, sheets.summary, tr('สรุป', 'Summary'));
          XLSX.utils.book_append_sheet(workbook, sheets.entries, tr('รายการ', 'Entries'));
          const fileName = xpFileName(r);
          // On iPhone a plain download is often blocked inside viewer apps, so offer the share sheet first.
          let delivered = false;
          try {
            if (navigator.canShare && typeof File !== 'undefined') {
              const data = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
              const file = new File([data], fileName, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
              if (navigator.canShare({ files: [file] })) {
                await navigator.share({ files: [file] });
                delivered = true;
              }
            }
          } catch (shareErr) {
            if (shareErr && shareErr.name === 'AbortError') {
              showPortabilityNotice('ยกเลิกการส่งออก Excel', true);
              return;
            }
          }
          if (!delivered) XLSX.writeFile(workbook, fileName);
          showPortabilityNotice(tr(`ส่งออก Excel แล้ว: ${r.label} • ${list.length} รายการ`, `Excel exported: ${r.label} • ${list.length} entries`), false);
          triggerToast(tr(`ส่งออก Excel แล้ว ${list.length} รายการ`, `Excel exported: ${list.length} entries`), '📊');
        } catch (err) {
          exportCsvFile(todayStr, list);
        }
      }
