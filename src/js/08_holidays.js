      // --- 📅 CUSTOM & COMPANY HOLIDAYS MANAGER ---
      const customHolidaysListContainer = document.getElementById('customHolidaysListContainer');
      const customHolidaysCountBadge = document.getElementById('customHolidaysCountBadge');
      const addCustomHolidayForm = document.getElementById('addCustomHolidayForm');
      const newHolidayDate = document.getElementById('newHolidayDate');
      const newHolidayName = document.getElementById('newHolidayName');

      function renderCustomHolidays() {
        if (!customHolidaysListContainer) return;
        const list = Array.isArray(state.budget.customHolidays) ? state.budget.customHolidays : [];
        if (customHolidaysCountBadge) {
          customHolidaysCountBadge.textContent = `${list.length} วัน`;
        }

        if (list.length === 0) {
          customHolidaysListContainer.innerHTML = `
            <span class="text-xs text-neutral-500 italic">ยังไม่มีการเพิ่มวันหยุดพิเศษ กำหนดเองด้านล่างได้ทันที</span>
          `;
          return;
        }

        customHolidaysListContainer.innerHTML = list.map((h, idx) => `
          <span class="${isPaydayDate(h.date) ? 'holiday-payday' : ''} bg-gold-tint border border-gold-border px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-gold-deep">
            <span>📅 <strong>${escapeHtml(fmtDate(h.date))}</strong>: ${escapeHtml(h.name)}</span>
            <button type="button" class="text-gold-deep hover:text-rose-600 font-bold ml-1 cursor-pointer" data-remove-holiday="${idx}" title="ลบวันหยุดนี้">×</button>
          </span>
        `).join('');

        customHolidaysListContainer.querySelectorAll('[data-remove-holiday]').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = parseInt(btn.getAttribute('data-remove-holiday'), 10);
            state.budget.customHolidays.splice(idx, 1);
            saveState();
            renderCustomHolidays();
            renderBudgetSection();
            renderHolidaySyncUI();
            triggerToast('ลบวันหยุดพิเศษแล้ว', '🗑️');
          });
        });
      }

      if (addCustomHolidayForm) {
        addCustomHolidayForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const d = newHolidayDate.value;
          const name = newHolidayName.value.trim();
          if (!d || !name) return;

          if (!Array.isArray(state.budget.customHolidays)) {
            state.budget.customHolidays = [];
          }

          const existing = state.budget.customHolidays.find(h => h.date === d);
          if (existing) {
            existing.name = name;
          } else {
            state.budget.customHolidays.push({ date: d, name });
            state.budget.customHolidays.sort((a, b) => a.date.localeCompare(b.date));
          }
          // an explicit "not a holiday" mark on the same date must not hide the new holiday
          if (Array.isArray(state.budget.excludedHolidays)) {
            state.budget.excludedHolidays = state.budget.excludedHolidays.filter(x => x !== d);
          }

          newHolidayName.value = '';
          saveState();
          renderCustomHolidays();
          renderBudgetSection();
          renderHolidaySyncUI();
          triggerToast(`เพิ่มวันหยุด "${name}" สำเร็จ`, '📅');
        });
      }

      // --- 🏛️ BANK HOLIDAY AUTO-SYNC ---
      // Primary source: a public, CORS-enabled mirror of the Bank of Thailand financial-institution holiday calendar.
      // (The Bank of Thailand site itself does not allow browser requests from a saved HTML file.)
      const DEFAULT_BOT_HOLIDAY_URL = 'https://bot-holidays.kawin.dev/api/holidays?lang=th';
      let holidaySyncInFlight = false;

      // Dates shown on screen in Thai: 15 ธ.ค. 69 (พ.ศ.) or 15 ธ.ค. 26 (ค.ศ.), chosen in Settings -> การแสดงผล.
      // 'en' (15-Dec-26) is kept for an English mode. Stored data, Excel/CSV and file names keep YYYY-MM-DD.
      function thMonthShort(m) {
        return ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][m - 1] || '';
      }
      function dateEra() {
        if (isEn()) return 'en';
        const e = (typeof state === 'object' && state) ? state.dateEra : '';
        return e === 'ce' || e === 'en' ? e : 'be';
      }
      function displayMonthName(m) {
        if (dateEra() !== 'en') return thMonthShort(m);
        return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] || '';
      }
      // year number in the chosen era (พ.ศ. unless ค.ศ. is chosen)
      function yearNum(y) {
        const n = parseInt(y, 10);
        if (isEn()) return n;
        return dateEra() === 'ce' ? n : n + 543;
      }
      function yearLabel(y) {
        if (isEn()) return String(parseInt(y, 10));
        return dateEra() === 'ce' ? 'ค.ศ. ' + parseInt(y, 10) : 'พ.ศ. ' + (parseInt(y, 10) + 543);
      }
      function yearLabelFull(y) {
        if (isEn()) return String(parseInt(y, 10));
        return dateEra() === 'en' ? `พ.ศ. ${parseInt(y, 10) + 543} (${parseInt(y, 10)})` : yearLabel(y);
      }
      function yy(y) { return String(yearNum(y)).slice(-2); }
      function fmtDate(dateStr) {
        if (!isDateStr(dateStr)) return String(dateStr == null ? '' : dateStr);
        const m = parseInt(dateStr.slice(5, 7), 10);
        if (dateEra() === 'en') return dateStr.slice(8, 10) + '-' + displayMonthName(m) + '-' + dateStr.slice(2, 4);
        return parseInt(dateStr.slice(8, 10), 10) + ' ' + displayMonthName(m) + ' ' + yy(dateStr.slice(0, 4));
      }
      function fmtDateShort(dateStr) {
        if (!isDateStr(dateStr)) return String(dateStr == null ? '' : dateStr);
        const m = parseInt(dateStr.slice(5, 7), 10);
        if (dateEra() === 'en') return dateStr.slice(8, 10) + '-' + displayMonthName(m);
        return parseInt(dateStr.slice(8, 10), 10) + ' ' + displayMonthName(m);
      }
      function fmtMonth(ym) {
        if (!/^\d{4}-\d{2}/.test(String(ym || ''))) return String(ym == null ? '' : ym);
        const m = parseInt(ym.slice(5, 7), 10);
        if (dateEra() === 'en') return displayMonthName(m) + '-' + ym.slice(2, 4);
        return displayMonthName(m) + ' ' + yy(ym.slice(0, 4));
      }
      // kept under its old name: every caller now gets dd-MMM-yy
      function formatThaiDate(dateStr) {
        return isDateStr(dateStr) ? fmtDate(dateStr) : '';
      }

      function cleanHolidayName(n) {
        let t = String(n == null ? '' : n).replace(/\s+/g, ' ').replace(/\([^)]*\)/g, '').trim();
        t = t.replace('วันพระบาทสมเด็จพระพุทธยอดฟ้าจุฬาโลกมหาราช และวันที่ระลึกมหาจักรีบรมราชวงศ์', 'วันจักรี').replace(/\s+/g, ' ').trim();
        if (t.length > 42) t = t.slice(0, 40).trim() + '…';
        return t || 'วันหยุดธนาคาร';
      }

      // English names for Bank of Thailand holidays (names come in Thai, sometimes cut with "…"). Unknown names stay as they are.
      const HOLIDAY_EN_RULES = [
        [/^วันหยุดพิเศษที่กำหนดเอง$/, 'a holiday you added'],
        [/สุทิ|พระบรมราชินี/, "Queen Suthida's Birthday"],
        [/สิริ|นางเจ้าสิ|วันแม่/, "Mother's Day"],
        [/พระเจ้าอย|เจ้าอยู่หัว/, "King's Birthday"],
        [/พระบรมราชสมภพ|วันพ่อ/, "Father's Day"],
        [/ขึ้นปีใหม่/, "New Year's Day"], [/สิ้นปี/, "New Year's Eve"],
        [/มาฆบูชา/, 'Makha Bucha Day'], [/วิสาขบูชา/, 'Visakha Bucha Day'], [/อาสาฬหบูชา/, 'Asalha Bucha Day'], [/เข้าพรรษา/, 'Buddhist Lent Day'],
        [/จักรี/, 'Chakri Day'], [/สงกรานต์/, 'Songkran'], [/แรงงาน/, 'Labour Day'], [/ฉัตรมงคล/, 'Coronation Day'],
        [/นวมินทร/, 'King Bhumibol Memorial Day'], [/ปิยมหาราช/, 'Chulalongkorn Day'], [/รัฐธรรมนูญ/, 'Constitution Day'],
        [/พืชมงคล/, 'Royal Ploughing Day'], [/หยุดพิเศษ|กรณีพิเศษ/, 'Special holiday'], [/^วันหยุดธนาคาร$/, 'Bank holiday'],
        [/^วันเสาร์-อาทิตย์$|^เสาร์-อาทิตย์$/, 'weekend'], [/^วันเสาร์$/, 'Saturday'], [/^วันอาทิตย์$/, 'Sunday'],
        [/^วันหยุด$/, 'holiday']
      ];
      function holidayNameEn(th) {
        const raw = String(th == null ? '' : th).trim();
        const t = raw.replace(/\s+/g, '');
        for (let i = 0; i < HOLIDAY_EN_RULES.length; i++) {
          if (HOLIDAY_EN_RULES[i][0].test(t)) return HOLIDAY_EN_RULES[i][1] + (/^ชดเชย/.test(t) ? ' (substitute)' : '');
        }
        return raw;
      }

      // Accepts {holidays:[{date, nameTh|name}]} or a plain array of {date, name}
      function parseHolidayPayload(data) {
        const list = (Array.isArray(data) ? data : (data && Array.isArray(data.holidays) ? data.holidays : [])).slice(0, 600);
        const map = {};
        let count = 0;
        list.forEach(h => {
          if (!h || !isDateStr(h.date)) return;
          const d = parseLocalDate(h.date).getDay();
          if (d === 0 || d === 6) return;
          map[h.date] = cleanHolidayName(h.nameTh || h.name || h.nameEn);
          count++;
        });
        return { map, count };
      }

      function holidayYearsCovered() {
        return Array.from(getHolidayLookup().years).sort();
      }

      function applySyncedHolidays(newMap) {
        // 2.0: a year is replaced only when the feed sends a full list for it (at least 5 days and at least half of
        // what is kept now); a short list for a year is added to what is kept (a half-broken feed deletes nothing)
        const old = state.botHolidays || {};
        const countBy = map => Object.keys(map).reduce((c, d) => { const y = d.slice(0, 4); c[y] = (c[y] || 0) + 1; return c; }, {});
        const nNew = countBy(newMap), nOld = countBy(old);
        const years = new Set(Object.keys(nNew).filter(y => nNew[y] >= 5 && nNew[y] >= (nOld[y] || 0) / 2));
        const merged = {};
        Object.keys(old).forEach(d => {
          if (!years.has(d.slice(0, 4))) merged[d] = old[d];
        });
        Object.keys(newMap).forEach(d => { merged[d] = newMap[d]; });
        state.botHolidays = merged;
        invalidateHolidayCache();
      }

      async function syncBotHolidays(manual) {
        if (holidaySyncInFlight) return false;
        if (typeof fetch !== 'function') {
          state.botHolidaysStatus = 'อุปกรณ์นี้ไม่รองรับการซิงก์ ใช้ข้อมูลที่ฝังไว้';
          state.botHolidaysLastAttempt = Date.now();
          if (!state.botHolidaysFailSince) state.botHolidaysFailSince = Date.now();
          saveState();
          renderHolidaySyncUI();
          return false;
        }
        holidaySyncInFlight = true;
        state.botHolidaysLastAttempt = Date.now();
        state.botHolidaysStatus = 'กำลังซิงก์...';
        renderHolidaySyncUI();

        // 1.59: only the default feed (a custom address cannot pass the page's Content-Security-Policy)
        const urls = [DEFAULT_BOT_HOLIDAY_URL];

        let success = false;
        let lastError = '';
        for (const url of urls) {
          let timer = null;
          try {
            const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
            if (ctrl) timer = setTimeout(() => ctrl.abort(), 10000);
            const res = await fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
            if (timer) clearTimeout(timer);
            if (!res.ok) throw new Error('HTTP ' + res.status);
            // 1.57: a holiday list is a few kB; anything over 1 MB is not one
            let data;
            if (typeof res.text === 'function') {
              const body = await res.text();
              if (body.length > 1024 * 1024) throw new Error('ข้อมูลใหญ่เกินไป');
              data = JSON.parse(body);
            } else data = await res.json();
            const parsed = parseHolidayPayload(data);
            if (parsed.count < 5) throw new Error('ข้อมูลไม่ครบ');
            applySyncedHolidays(parsed.map);
            state.botHolidaysSyncedAt = Date.now();
            const ys = Array.from(new Set(Object.keys(parsed.map).map(d => parseInt(d.slice(0, 4), 10) + 543))).sort();
            state.botHolidaysStatus = `ซิงก์สำเร็จ ${parsed.count} วัน (ปี พ.ศ. ${ys.join(', ')})`;
            state.botHolidaysFailSince = 0;
            success = true;
            break;
          } catch (err) {
            if (timer) clearTimeout(timer);
            lastError = (err && err.name === 'AbortError') ? 'หมดเวลา' : (err && err.message) || 'ไม่ทราบสาเหตุ';
          }
        }

        if (!success) {
          state.botHolidaysStatus = `ซิงก์ไม่สำเร็จ (${lastError}) ใช้ข้อมูลที่เก็บไว้ในเครื่อง`;
          if (!state.botHolidaysFailSince) state.botHolidaysFailSince = Date.now();
        }
        holidaySyncInFlight = false;
        saveState();
        renderAll();
        if (manual) {
          triggerToast(success ? 'ซิงก์วันหยุดธนาคารสำเร็จ' : 'ซิงก์ไม่สำเร็จ ใช้ข้อมูลที่มีอยู่', success ? '🏛️' : '⚠️');
        }
        return success;
      }

      // 1.65: automatic, once a day. Called at start-up, when the app returns to the screen, on a new day and after the PIN.
      // Nothing happens when a sync already worked today (local date), when the phone is offline or while the data is locked.
      // After a failed try the next one waits at least an hour (botHolidaysLastAttempt).
      function holidaySyncedToday() {
        const at = Number(state.botHolidaysSyncedAt) || 0;
        return at > 0 && toDateStr(new Date(at)) === todayStr;
      }
      function maybeAutoSyncHolidays() {
        if (holidaySyncInFlight || vaultSealed) return;
        if (holidaySyncedToday()) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        const now = Date.now();
        const last = Number(state.botHolidaysLastAttempt) || 0;
        if (Number(state.botHolidaysFailSince) > 0 && now >= last && now - last < 3600 * 1000) return;
        syncBotHolidays(false);
      }

      // short weekday + date, e.g. "จ. 5 ม.ค. 70" / "Mon 05-Jan-27"
      function fmtDateWd(dateStr) {
        if (!isDateStr(dateStr)) return String(dateStr == null ? '' : dateStr);
        const wd = new Date(parseInt(dateStr.slice(0, 4), 10), parseInt(dateStr.slice(5, 7), 10) - 1, parseInt(dateStr.slice(8, 10), 10)).getDay();
        const day = isEn() ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][wd] : ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'][wd];
        return day + ' ' + fmtDate(dateStr);
      }
      function holidayPlanRows(year, fromDate) {
        const map = getHolidayLookup().map;
        const rows = Object.keys(map).filter(d => d.slice(0, 4) === year && d >= fromDate).map(d => ({ d, n: map[d], own: false }));
        (state.budget.customHolidays || []).filter(h => h && isDateStr(h.date) && h.date.slice(0, 4) === year && h.date >= fromDate)
          .forEach(h => rows.push({ d: h.date, n: h.name || 'วันหยุดที่เพิ่มเอง', own: true }));
        rows.sort((x, y) => x.d.localeCompare(y.d) || (x.own === y.own ? 0 : (x.own ? 1 : -1)));
        return rows;
      }
      // 2.0: is this date the pay day itself (the day the cycle starts, before any move for a holiday)? Only for a
      // pay cycle by day of the month; a holiday on that date is shown in yellow so the user sees it ahead.
      function isPaydayDate(dateStr) {
        if (!isDateStr(dateStr) || !state.budget || state.budget.mode === 'customRange') return false;
        const sd = Math.min(Math.max(parseInt(state.budget.startDay, 10) || 1, 1), 31);
        const y = parseInt(dateStr.slice(0, 4), 10), m = parseInt(dateStr.slice(5, 7), 10), d = parseInt(dateStr.slice(8, 10), 10);
        return d === Math.min(sd, new Date(y, m, 0).getDate());
      }
      function holidayPlanRowHtml(r) {
        const name = isEn() ? holidayNameEn(r.n) : r.n;
        const pay = isPaydayDate(r.d);
        const payCls = pay ? 'holiday-payday' : '';
        return `<li class="holiday-row ${payCls} flex items-start gap-2 py-1 border-b border-neutral-100 last:border-0" data-holiday-date="${r.d}">`
          + '<strong class="holiday-row-date shrink-0 whitespace-nowrap text-xs text-obsidian pt-0.5">' + escapeHtml(fmtDateWd(r.d)) + '</strong>'
          + '<span class="holiday-row-name min-w-0 flex-1 break-words text-sm">' + escapeHtml(name)
          // the tag can wrap inside the row on a narrow screen (max-w-full), it never sticks out
          + (pay ? ' <span class="holiday-payday-badge inline-block max-w-full break-words text-xs font-bold rounded-full px-1.5 leading-tight align-middle">' + escapeHtml(tr('💰 ตรงวันเงินเดือนออก', '💰 Payday')) + '</span>' : '')
          + (r.own ? ' <span class="holiday-own-badge inline-block text-xs font-bold text-gold-deep bg-gold-tint border border-gold-border rounded-full px-1.5 leading-tight align-middle">' + escapeHtml(tr('วันหยุดเพิ่มเอง', 'Own')) + '</span>' : '')
          + '</span></li>';
      }
      function renderHolidayPlanList() {
        const el = document.getElementById('holidayPlanList');
        if (!el) return;
        const year = todayStr.slice(0, 4);
        const next = String(parseInt(year, 10) + 1);
        const head = t => '<h4 class="holiday-year-head text-xs font-bold text-obsidian bg-neutral-50 border border-neutral-200 rounded-lg px-2 py-1 mt-1">' + escapeHtml(t) + '</h4>';
        const cur = holidayPlanRows(year, todayStr);
        const nxt = holidayPlanRows(next, '0000-00-00');
        const sdNum = Math.min(Math.max(parseInt(state.budget.startDay, 10) || 1, 1), 31);
        let h = state.budget.mode === 'customRange' ? '' : '<p class="holiday-payday-legend text-xs leading-snug py-0.5">'
          + escapeHtml(tr(`🟡 ตัวอักษรสีเหลือง = วันหยุดที่ตรงกับวันเงินเดือนออก (วันที่ ${sdNum})`, `🟡 Yellow = a holiday on your payday (day ${sdNum})`)) + '</p>';
        h += head(tr('ปี ' + yearLabel(year) + ' (ที่เหลือ)', 'Year ' + yearLabel(year) + ' (remaining)'));
        h += cur.length ? '<ul class="space-y-0">' + cur.map(holidayPlanRowHtml).join('') + '</ul>'
          : '<p class="text-xs text-neutral-600 py-1">' + escapeHtml(tr('ไม่มีวันหยุดเหลือในปีนี้', 'No more holidays this year')) + '</p>';
        h += head(tr('ปี ' + yearLabel(next), 'Year ' + yearLabel(next)));
        h += nxt.length ? '<ul class="space-y-0">' + nxt.map(holidayPlanRowHtml).join('') + '</ul>'
          : '<p class="holiday-next-empty text-xs text-neutral-600 py-1 break-words">' + escapeHtml(tr('ยังไม่มีข้อมูลปี ' + yearLabel(next) + ' จะซิงก์ให้เมื่อประกาศ', 'No data for ' + yearLabel(next) + ' yet. It will sync when announced')) + '</p>';
        el.innerHTML = h;
      }

      function renderHolidaySyncUI() {
        const statusEl = document.getElementById('holidaySyncStatus');
        if (!statusEl) return;
        const synced = Number(state.botHolidaysSyncedAt) || 0;
        const pad2 = n => String(n).padStart(2, '0');
        statusEl.textContent = synced
          ? tr('ซิงก์ล่าสุด: ', 'Last synced: ') + fmtDate(toDateStr(new Date(synced))) + ' ' + pad2(new Date(synced).getHours()) + ':' + pad2(new Date(synced).getMinutes())
          : tr('ยังไม่เคยซิงก์', 'Never synced');
        const noteEl = document.getElementById('holidaySyncNote');
        if (noteEl) {
          const failed = Number(state.botHolidaysFailSince) > 0 && !holidaySyncInFlight;
          noteEl.textContent = failed ? tr('ซิงก์ครั้งล่าสุดไม่สำเร็จ จะลองใหม่เมื่อเปิดแอปครั้งถัดไป', 'The last sync failed. It will try again next time you open the app') : '';
          noteEl.style.display = failed ? '' : 'none';
        }
        renderHolidayPlanList();

        const payEl = document.getElementById('holidayPayPreview');
        if (payEl) {
          if (state.budget.mode === 'customRange') {
            payEl.textContent = 'ใช้แบบช่วงวันที่ จึงไม่เลื่อนตามวันหยุด';
          } else {
            const w = getBudgetDateWindow(todayStr);
            const rb = state.budget.weekendRollback !== false;
            let t = 'เริ่ม ' + formatThaiDate(w.nextStart);
            if (!rb) t += ' (ไม่เลื่อนตามวันหยุด)';
            else if (w.nextShifted && w.nextShiftReason) t += ' (เลื่อนจากวันที่ ' + w.targetDay + ' เพราะติด' + w.nextShiftReason + ')';
            else t += ' (ตรงวันทำการ)';
            payEl.textContent = t;
          }
        }

        const btn = document.getElementById('holidaySyncBtn');
        if (btn) {
          btn.disabled = holidaySyncInFlight;
          btn.textContent = holidaySyncInFlight ? '⏳ กำลังซิงก์...' : '🔄 ซิงก์ตอนนี้';
        }
      }

      const holidaySyncBtnEl = document.getElementById('holidaySyncBtn');
      if (holidaySyncBtnEl) holidaySyncBtnEl.addEventListener('click', () => { syncBotHolidays(true); });

