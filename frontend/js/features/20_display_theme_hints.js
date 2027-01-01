      // --- 🔤 DISPLAY PREFERENCES (text size, simple mode) ---
      var lastAppliedSimpleMode = null;

      function applyUiPrefs() {
        const scales = ['normal', 'large', 'xlarge'];
        const scale = scales.indexOf(state.uiScale) >= 0 ? state.uiScale : 'normal';
        document.documentElement.setAttribute('data-scale', scale);
        document.body.classList.toggle('simple-mode', !!state.simpleMode);
        try { localStorage.setItem('jamnian_simple_v1', state.simpleMode ? '1' : '0'); } catch (e) {} // a fresh start keeps the last choice
        document.querySelectorAll('.ui-scale-btn').forEach(b => {
          const on = b.getAttribute('data-scale') === scale;
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        const toggle = document.getElementById('simpleModeToggle');
        if (toggle) toggle.checked = !!state.simpleMode;
        applyTheme();
        scheduleFitAmounts();
        const era = dateEra();
        document.querySelectorAll('.era-btn').forEach(b => {
          const on = b.getAttribute('data-era') === era;
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        document.querySelectorAll('[data-era-example]').forEach(el => {
          const e = el.getAttribute('data-era-example');
          const m = parseInt(todayStr.slice(5, 7), 10);
          const y = parseInt(todayStr.slice(0, 4), 10);
          el.textContent = parseInt(todayStr.slice(8, 10), 10) + ' ' + thMonthShort(m) + ' ' + String(e === 'ce' ? y : y + 543).slice(-2);
        });
        const adv = document.getElementById('chatAdvancedDetails');
        if (adv && lastAppliedSimpleMode !== !!state.simpleMode) {
          adv.open = !state.simpleMode;
          // "More options" is hidden in simple mode: hidden choices go back to normal (today, auto category)
          if (state.simpleMode) {
            const dIn = document.getElementById('entryDateInput');
            if (dIn) { dIn.value = todayStr; if (typeof renderPeriodChips === 'function') renderPeriodChips(); }
            const tagSel = document.getElementById('overrideTagSelect');
            if (tagSel && tagSel.value !== 'auto') { tagSel.value = 'auto'; tagSel.dispatchEvent(new Event('change', { bubbles: true })); }
          }
          lastAppliedSimpleMode = !!state.simpleMode;
        }
        applyCashflowCollapse();
        applyInstallmentsCollapse();
      }

      // Salary & monthly bills card on home: tap the title to fold / unfold it (remembered, also in the backup)
      function applyCashflowCollapse() {
        const card = document.getElementById('monthlyCashflowCard');
        const body = document.getElementById('cashflowCardBody');
        const btn = document.getElementById('cashflowCollapseBtn');
        if (!card || !body || !btn) return;
        const folded = !!state.cashflowCollapsed;
        card.classList.toggle('is-collapsed', folded);
        body.style.display = folded ? 'none' : '';
        btn.setAttribute('aria-expanded', folded ? 'false' : 'true');
      }
      // 1.47: the installments card on home folds the same way
      function applyInstallmentsCollapse() {
        const card = document.getElementById('installmentsCard');
        const body = document.getElementById('installmentsHomeList');
        const btn = document.getElementById('installmentsCollapseBtn');
        if (!card || !body || !btn) return;
        const folded = !!state.installmentsCollapsed;
        card.classList.toggle('is-collapsed', folded);
        body.style.display = folded ? 'none' : '';
        btn.setAttribute('aria-expanded', folded ? 'false' : 'true');
      }
      const installmentsCollapseBtnEl = document.getElementById('installmentsCollapseBtn');
      if (installmentsCollapseBtnEl) {
        installmentsCollapseBtnEl.addEventListener('click', () => {
          state.installmentsCollapsed = !state.installmentsCollapsed;
          saveState();
          applyInstallmentsCollapse();
          if (!state.installmentsCollapsed && typeof scheduleFitAmounts === 'function') scheduleFitAmounts();
        });
      }
      const cashflowCollapseBtnEl = document.getElementById('cashflowCollapseBtn');
      if (cashflowCollapseBtnEl) {
        cashflowCollapseBtnEl.addEventListener('click', () => {
          state.cashflowCollapsed = !state.cashflowCollapsed;
          saveState();
          applyCashflowCollapse();
          if (!state.cashflowCollapsed && typeof scheduleFitAmounts === 'function') scheduleFitAmounts();
        });
      }

      const UI_SCALE_LABELS = { normal: 'ปกติ', large: 'ใหญ่', xlarge: 'ใหญ่มาก' };

      function setUiScale(scale) {
        if (!UI_SCALE_LABELS[scale]) return;
        state.uiScale = scale;
        saveState();
        applyUiPrefs();
        if (typeof scheduleFavLayout === 'function') scheduleFavLayout(); // 2.0: the quick-add rows change height
        triggerToast('ขนาดตัวอักษร: ' + UI_SCALE_LABELS[scale], '🔤');
      }

      document.querySelectorAll('.ui-scale-btn').forEach(btn => {
        btn.addEventListener('click', () => setUiScale(btn.getAttribute('data-scale')));
      });

      // ----- theme: light / dark / follow the phone -----
      // The choice is in the app data (so it is in the backup) and also in its own small key,
      // which the first script in <head> reads so a dark app never flashes white while opening.
      const THEME_KEY = 'jamnian_theme_v1';
      function themeChoice() {
        const t = (typeof state === 'object' && state) ? state.theme : '';
        return t === 'dark' || t === 'system' ? t : 'light';
      }
      var themeMql = null;
      try { themeMql = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null; } catch (e) { themeMql = null; }
      function isDark() {
        const c = themeChoice();
        return c === 'dark' || (c === 'system' && !!(themeMql && themeMql.matches));
      }
      function applyTheme() {
        const dark = isDark();
        document.documentElement.classList.toggle('theme-dark', dark);
        try { localStorage.setItem(THEME_KEY, themeChoice()); } catch (e) {}
        const c = themeChoice();
        document.querySelectorAll('.theme-btn').forEach(b => {
          const on = b.getAttribute('data-theme') === c;
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }
      if (themeMql) {
        const onSystemTheme = () => { if (themeChoice() === 'system') renderAll(); };
        if (typeof themeMql.addEventListener === 'function') themeMql.addEventListener('change', onSystemTheme);
        else if (typeof themeMql.addListener === 'function') themeMql.addListener(onSystemTheme);
      }
      document.querySelectorAll('.theme-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const t = btn.getAttribute('data-theme');
          state.theme = t === 'dark' || t === 'system' ? t : 'light';
          saveState();
          renderAll();
          triggerToast(state.theme === 'dark' ? 'เปิดโหมดมืดแล้ว' : (state.theme === 'system' ? 'ธีมเปลี่ยนตามเครื่องแล้ว' : 'เปิดโหมดสว่างแล้ว'), state.theme === 'dark' ? '🌙' : (state.theme === 'system' ? '📱' : '☀️'));
        });
      });

      // ----- chips under the chat box: what you type most often (last 60 days) -----
      var chatHintsDefaultHtml = null;
      var chatHintsSig = '';
      function frequentEntries() {
        const since = addDaysStr(todayStr, -60);
        const favs = new Set((state.favorites || []).map(f => String(f.title || '').trim().toLowerCase()));
        const map = new Map();
        state.transactions.forEach(t => {
          if (!t || t.type === 'transfer' || !isDateStr(t.date) || t.date < since) return;
          const note = String(t.note || '').replace(/\s+/g, ' ').trim();
          if (!note || note.length > 30 || /^\[/.test(note) || note === 'รายการทั่วไป') return;
          const key = note.toLowerCase();
          if (favs.has(key)) return;
          const e = map.get(key) || { note, count: 0, date: '', amount: 0, type: t.type, currency: 'THB' };
          e.count++;
          // the list is newest first, so the first entry seen for a day is the latest one
          if (!e.date || t.date > e.date) { e.date = t.date; e.amount = t.amount; e.type = t.type; e.currency = normalizeCurrencyCode(t.currency); e.note = note; }
          map.set(key, e);
        });
        return [...map.values()].filter(e => e.count >= 2)
          .sort((a, b) => b.count - a.count || b.date.localeCompare(a.date)).slice(0, 4)
          .map(e => {
            const amt = Number.isInteger(e.amount) ? String(e.amount) : Number(e.amount).toFixed(2);
            return e.note + ' ' + (e.type === 'income' ? '+' : '') + amt + (e.currency !== 'THB' ? ' ' + e.currency : '');
          });
      }
      function renderChatHints() {
        const box = document.getElementById('chatHintsContainer');
        if (!box) return;
        if (chatHintsDefaultHtml === null) chatHintsDefaultHtml = box.innerHTML;
        const list = frequentEntries();
        const sig = list.join('|');
        box.style.display = state.showFavorites !== false ? 'none' : 'flex'; // 1.49: only when the quick-add buttons are off
        if (sig === chatHintsSig && box.childElementCount > 0) return;
        chatHintsSig = sig;
        if (list.length === 0) { box.innerHTML = chatHintsDefaultHtml; return; }
        box.textContent = '';
        const label = document.createElement('span');
        label.className = 'text-xs font-bold text-neutral-600 self-center';
        label.textContent = '🕘 ใช้บ่อย';
        box.appendChild(label);
        list.forEach(text => {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'hint-chip text-sm font-medium bg-canvas hover:bg-gold-tint border border-neutral-200 hover:border-gold-border text-obsidian px-3 py-1.5 rounded-full transition cursor-pointer';
          chip.setAttribute('data-sample', text);
          chip.setAttribute('data-auto', '1');
          chip.textContent = text;
          box.appendChild(chip);
        });
      }

      document.querySelectorAll('.era-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const e = btn.getAttribute('data-era') === 'ce' ? 'ce' : 'be';
          state.dateEra = e;
          saveState();
          const hy = document.getElementById('historyYearInput');
          if (hy) Array.from(hy.options).forEach(o => { o.textContent = yearLabelFull(o.value); });
          renderAll();
          triggerToast('แสดงปีเป็น ' + (e === 'ce' ? 'ค.ศ.' : 'พ.ศ.') + ' แล้ว • ' + fmtDate(todayStr), '📅');
        });
      });


      const simpleModeToggleEl = document.getElementById('simpleModeToggle');
      if (simpleModeToggleEl) {
        simpleModeToggleEl.addEventListener('change', () => {
          state.simpleMode = simpleModeToggleEl.checked;
          saveState();
          applyUiPrefs();
          triggerToast(state.simpleMode ? 'เปิดโหมดง่ายแล้ว' : 'ปิดโหมดง่ายแล้ว', '✨');
        });
      }

      // Give icon-only buttons (×, ✏️ ...) an accessible name and a comfortable touch width.
      function labelIconButtons() {
        document.querySelectorAll('button').forEach(btn => {
          const text = (btn.textContent || '').trim();
          if (/[ก-๙A-Za-z0-9]/.test(text)) return;
          if (!btn.hasAttribute('aria-label')) {
            const t = btn.getAttribute('title');
            btn.setAttribute('aria-label', t || (text === '×' ? 'ลบหรือปิด' : (text.indexOf('✏') >= 0 ? 'แก้ไขรายการ' : 'ปุ่ม')));
          }
          btn.classList.add('tap-44');
        });
      }

      // --- 📋 TODAY SUMMARY (plain-language answer to "how am I doing?") ---
      // 1.70: the "days in a row" streak is gone (a day with nothing to record broke it). Instead:
      // the average lifestyle spending per day in this cycle against the budget's pace, and the days with no lifestyle spending.
      function cyclePaceInfo(win, spentTHB, budgetAmt) {
        if (!(budgetAmt > 0) || !win || !win.start || !win.end) return null;
        const firstEntry = state.transactions.reduce((m, t) => (!m || t.date < m ? t.date : m), '');
        if (!firstEntry) return null;
        // count from the start of the cycle, or from the first entry ever if the app was started inside this cycle
        const from = firstEntry > win.start ? firstEntry : win.start;
        if (from > todayStr) return null;
        const daysSoFar = daysBetweenStr(from, todayStr) + 1; // including today
        if (daysSoFar < 2) return null;
        const cycleDays = daysBetweenStr(win.start, win.end) + 1;
        const avg = round2(spentTHB / daysSoFar);
        const pace = round2(budgetAmt / cycleDays);
        // no-spend days: finished days (before today) without any lifestyle spending
        const spentDays = new Set(state.transactions.filter(t => t.date >= from && t.date < todayStr && isLivingExpense(t)).map(t => t.date));
        const noSpend = Math.max(0, (daysSoFar - 1) - spentDays.size);
        return { avg, pace, noSpend, over: avg > pace };
      }

