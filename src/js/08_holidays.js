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
          <span class="bg-gold-tint border border-gold-border px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-gold-deep">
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
        const years = new Set(Object.keys(newMap).map(d => d.slice(0, 4)));
        const merged = {};
        Object.keys(state.botHolidays || {}).forEach(d => {
          if (!years.has(d.slice(0, 4))) merged[d] = state.botHolidays[d];
        });
        Object.keys(newMap).forEach(d => { merged[d] = newMap[d]; });
        state.botHolidays = merged;
        invalidateHolidayCache();
      }

      async function syncBotHolidays(manual) {
        if (holidaySyncInFlight) return false;
        if (typeof fetch !== 'function') {
          state.botHolidaysStatus = 'อุปกรณ์นี้ไม่รองรับการซิงก์ ใช้ข้อมูลที่ฝังไว้';
          saveState();
          renderHolidaySyncUI();
          return false;
        }
        holidaySyncInFlight = true;
        state.botHolidaysLastAttempt = Date.now();
        state.botHolidaysStatus = 'กำลังซิงก์...';
        renderHolidaySyncUI();

        const urls = [];
        if (state.botHolidaysUrl) urls.push(state.botHolidaysUrl);
        urls.push(DEFAULT_BOT_HOLIDAY_URL);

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

      // Called at startup, when the app returns to the foreground and on a new day. Cheap: at most one request per 6 hours.
      function maybeAutoSyncHolidays() {
        if (state.botHolidaysAuto === false || holidaySyncInFlight) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        const now = Date.now();
        if (now - (Number(state.botHolidaysLastAttempt) || 0) < 6 * 3600 * 1000) return;
        const year = todayStr.slice(0, 4);
        const nextYear = String(parseInt(year, 10) + 1);
        const years = getHolidayLookup().years;
        const stale = now - (Number(state.botHolidaysSyncedAt) || 0) > 3 * 86400000;
        const missingYear = !years.has(year) || (parseInt(todayStr.slice(5, 7), 10) >= 9 && !years.has(nextYear));
        if (stale || missingYear) syncBotHolidays(false);
      }

      function renderHolidaySyncUI() {
        const statusEl = document.getElementById('holidaySyncStatus');
        if (!statusEl) return;
        const synced = Number(state.botHolidaysSyncedAt) || 0;
        const years = holidayYearsCovered().map(y => yearNum(y));
        const lines = [];
        lines.push(synced ? `ซิงก์ล่าสุด ${formatThaiDate(toDateStr(new Date(synced)))}` : 'ยังไม่เคยซิงก์');
        lines.push(`ครอบคลุมปี ${dateEra() === 'ce' ? 'ค.ศ.' : 'พ.ศ.'} ${years.join(', ')}`);
        if (state.botHolidaysStatus) lines.push(state.botHolidaysStatus);
        statusEl.textContent = lines.join(' • ');

        const nextEl = document.getElementById('holidayNextList');
        if (nextEl) {
          const upcoming = Object.keys(getHolidayLookup().map).filter(d => d >= todayStr).sort().slice(0, 3);
          nextEl.textContent = upcoming.length > 0
            ? 'วันหยุดธนาคารถัดไป: ' + upcoming.map(d => `${formatThaiDate(d)} ${getHolidayLookup().map[d]}`).join(' • ')
            : 'ยังไม่มีข้อมูลวันหยุดที่จะถึง';
        }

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

        const upEl = document.getElementById('holidayUpcomingList');
        if (upEl) {
          const rows = Object.keys(getHolidayLookup().map).filter(d => d >= todayStr).map(d => ({ d, n: getHolidayLookup().map[d], own: false }));
          (state.budget.customHolidays || []).filter(h => h.date >= todayStr).forEach(h => rows.push({ d: h.date, n: h.name || 'วันหยุดที่เพิ่มเอง', own: true }));
          rows.sort((x, y) => x.d.localeCompare(y.d));
          upEl.innerHTML = rows.length === 0
            ? '<li class="text-neutral-600">ยังไม่มีข้อมูลวันหยุดที่จะถึง</li>'
            : rows.slice(0, 10).map(r => '<li>' + (r.own ? '📅' : '🏛️') + ' <strong>' + escapeHtml(formatThaiDate(r.d)) + '</strong> ' + escapeHtml(r.n) + (r.own ? ' <span class="text-xs text-gold-deep">(เพิ่มเอง)</span>' : '') + '</li>').join('');
        }

        const autoEl = document.getElementById('holidayAutoToggle');
        if (autoEl) autoEl.checked = state.botHolidaysAuto !== false;
        const urlEl = document.getElementById('holidayUrlInput');
        if (urlEl && document.activeElement !== urlEl) urlEl.value = state.botHolidaysUrl || '';
        const btn = document.getElementById('holidaySyncBtn');
        if (btn) {
          btn.disabled = holidaySyncInFlight;
          btn.textContent = holidaySyncInFlight ? '⏳ กำลังซิงก์...' : '🔄 ซิงก์วันหยุดธนาคารตอนนี้';
        }
      }

      const holidaySyncBtnEl = document.getElementById('holidaySyncBtn');
      if (holidaySyncBtnEl) holidaySyncBtnEl.addEventListener('click', () => { syncBotHolidays(true); });
      const holidayAutoToggleEl = document.getElementById('holidayAutoToggle');
      if (holidayAutoToggleEl) {
        holidayAutoToggleEl.addEventListener('change', () => {
          state.botHolidaysAuto = holidayAutoToggleEl.checked;
          saveState();
          if (state.botHolidaysAuto) maybeAutoSyncHolidays();
        });
      }
      const holidayUrlInputEl = document.getElementById('holidayUrlInput');
      if (holidayUrlInputEl) {
        holidayUrlInputEl.addEventListener('change', () => {
          const v = holidayUrlInputEl.value.trim();
          if (v && !/^https:\/\//i.test(v)) {
            triggerToast('ลิงก์ต้องขึ้นต้นด้วย https://', '⚠️');
            holidayUrlInputEl.value = state.botHolidaysUrl || '';
            return;
          }
          state.botHolidaysUrl = v.slice(0, 300);
          saveState();
          triggerToast(v ? 'บันทึกลิงก์สำรองแล้ว' : 'ล้างลิงก์สำรองแล้ว', '🏛️');
        });
      }

