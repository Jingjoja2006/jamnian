      // ---------- Savings goals (many). A saving belongs to a goal through tx.goalId; it always stays in the savings category. ----------
      const GOAL_NAME_PREFIXES = /^(ไป|ซื้อ|เก็บเงิน|เก็บ|ออมเงิน|ออม|เพื่อ|สำหรับ)\s*/;

      // Words that route a typed entry to the goal: the name, the name without a leading verb ("ไปญี่ปุ่น" -> "ญี่ปุ่น"), and extra keywords.
      function goalKeywordList(goal) {
        const list = [];
        const push = k => {
          const v = String(k == null ? '' : k).trim().toLowerCase();
          if (v.length >= 2 && !list.includes(v)) list.push(v);
        };
        push(goal.name);
        push(String(goal.name || '').trim().replace(GOAL_NAME_PREFIXES, ''));
        (Array.isArray(goal.keywords) ? goal.keywords : []).forEach(push);
        return list;
      }

      // The goal whose keyword is the longest match inside the text (null when none matches)
      function findGoalMatch(text) {
        if (!Array.isArray(state.goals) || state.goals.length === 0) return null;
        const lower = String(text || '').toLowerCase();
        let best = null;
        let bestLen = 0;
        state.goals.forEach(goal => {
          goalKeywordList(goal).forEach(kw => {
            const len = keywordMatchLength(lower, kw);
            if (len > bestLen) { best = goal; bestLen = len; }
          });
        });
        return best ? { goal: best, len: bestLen } : null;
      }

      // Goal named in the text, unless a normal category keyword in the same text is longer
      // (goal "ซื้อรถ" gives keyword "รถ", but "ค่ารถเมล์" should stay a travel expense).
      function goalForNote(note) {
        const hit = findGoalMatch(note);
        if (!hit) return null;
        const lower = String(note || '').toLowerCase();
        let tagLen = 0;
        (state.tags || []).forEach(t => {
          if (t.id === 'savings' || !Array.isArray(t.keywords)) return;
          t.keywords.forEach(k => { const l = keywordMatchLength(lower, k); if (l > tagLen) tagLen = l; });
        });
        return tagLen > hit.len ? null : hit.goal;
      }

      function getGoalProgress(goal) {
        // goals count baht: a transfer from another currency into baht counts its received baht (txThbValue)
        const mine = state.transactions.filter(t => t.goalId === goal.id && txTouchesTHB(t));
        // 2.0: money taken back out of savings for this goal lowers its progress (never below 0)
        const saved = Math.max(0, round2(sumThb(mine.filter(t => isSavingsTx(t) && !isSavingsWithdraw(t))) - sumThb(mine.filter(isSavingsWithdraw))));
        const target = Number(goal.target) || 0;
        return {
          id: goal.id,
          name: goal.name,
          target,
          saved,
          // floor: 29,900 of 30,000 is 99%, never a rounded-up 100% "reached"
          pct: target > 0 ? Math.min(100, Math.floor((saved / target) * 100 + 1e-9)) : 0,
          keywords: goalKeywordList(goal)
        };
      }

      function getGoalsProgress() {
        return (Array.isArray(state.goals) ? state.goals : []).map(getGoalProgress);
      }

      function goalNameById(id) {
        if (!id) return 'ไม่ผูกเป้าหมาย';
        const g = (state.goals || []).find(x => x.id === id);
        return g ? g.name : 'ไม่ผูกเป้าหมาย';
      }

      // --- 💸 DAILY BUDGET (the allowance for today is fixed at the start of the day) ---
      function getTodayLivingSpentTHB() {
        return sumAmounts(state.transactions.filter(t =>
          t.date === todayStr && normalizeCurrencyCode(t.currency) === 'THB' && isLivingExpense(t)
        ));
      }

      // limit = (budget left before today) / (days left including today). Null when it makes no sense.
      function getDailyBudgetInfo(win, budgetAmt, spentTHB) {
        if (!(budgetAmt > 0)) return null;
        const todaySpent = getTodayLivingSpentTHB();
        const remainingDays = Math.max(1, daysBetweenStr(todayStr, win.end) + 1);
        const limit = (budgetAmt - round2(spentTHB - todaySpent)) / remainingDays;
        if (!(limit > 0)) return null;
        const pct = (todaySpent / limit) * 100;
        const remainingAfter = budgetAmt - spentTHB;
        const daysAfter = remainingDays - 1;
        const tomorrow = daysAfter > 0 ? Math.max(0, remainingAfter) / daysAfter : 0;
        // Alerts only make sense while at least one more day remains after today
        const level = remainingDays >= 2 ? (pct >= 100 ? 100 : (pct >= 80 ? 80 : 0)) : 0;
        return { limit: round2(limit), todaySpent, pct, remainingDays, remainingAfter, tomorrow: round2(tomorrow), level };
      }

      // 1.73: the mood badge opens / closes the 5 levels under the amount; the level now is outlined
      let todayMoodOpen = false;
      // 1.75: the owner's words for the 5 faces (money flow / "สภาพคล่อง")
      const MOOD_WORDS = [['คล่องตัว', 'Comfortable'], ['เพียงพอ', 'Sufficient'], ['เริ่มตึงมือ', 'Getting tight'],
        ['ตึงมือ', 'Tight'], ['ขาดดุล', 'Deficit']];
      function renderTodayMoodLegend(level, face) {
        const box = document.getElementById('todayMoodLegend');
        if (!box) return;
        const open = todayMoodOpen && level > 0;
        box.style.display = open ? '' : 'none';
        const title = document.getElementById('todayMoodTitle');
        if (title) title.textContent = tr('ใช้ไปกี่ % ของที่ใช้ได้วันนี้', "% of today's limit used");
        box.querySelectorAll('.mood-cell').forEach(c => {
          const n = Number(c.getAttribute('data-mood'));
          const words = MOOD_WORDS[n - 1] ? tr(MOOD_WORDS[n - 1][0], MOOD_WORDS[n - 1][1]) : '';
          const wordEl = c.querySelector('.mood-word');
          if (wordEl) wordEl.textContent = words;
          const range = (c.querySelector('.mood-range') || {}).textContent || '';
          c.classList.toggle('mood-now', n === level);
          c.setAttribute('aria-label', words + ' ' + range + (n === level ? tr(' (ตอนนี้)', ' (now)') : ''));
        });
        // the outline shows the level now, so no extra "now" line (kept empty for screen readers' sake)
        const now = document.getElementById('todayMoodNow');
        if (now) now.textContent = level > 0 ? tr('ตอนนี้: ' + face + ' ' + MOOD_WORDS[level - 1][0], 'Now: ' + face + ' ' + MOOD_WORDS[level - 1][1]) : '';
        if (open) scheduleFitAmounts();
      }
      (function wireTodayMood() {
        const badge = document.getElementById('todayPctBadge');
        if (badge) badge.addEventListener('click', () => { todayMoodOpen = !todayMoodOpen; renderBudgetSection(); });
      })();

      // 1.73: the "ⓘ ที่มาของตัวเลข" button opens / closes the short formula on the today card
      let todayHowOpen = false;
      (function wireTodayHow() {
        const btn = document.getElementById('todayHowBtn');
        if (btn) btn.addEventListener('click', () => { todayHowOpen = !todayHowOpen; renderBudgetSection(); });
      })();

      function renderTodaySummary(windowInfo, spentTHB, budgetAmt) {
        const mainEl = document.getElementById('todaySummaryMain');
        if (!mainEl) return;
        const subEl = document.getElementById('todaySummarySub');
        const streakEl = document.getElementById('todaySummaryStreak');
        const goalsBox = document.getElementById('todaySummaryGoals');
        const barTrack = document.getElementById('todayBarTrack');
        const barFill = document.getElementById('todayBarFill');
        const thb = v => formatValueByCurrency(v, 'THB');

        const daily = getDailyBudgetInfo(windowInfo, budgetAmt, spentTHB);
        const todaySpent = daily ? daily.todaySpent : getTodayLivingSpentTHB();
        mainEl.textContent = 'วันนี้ใช้ไป ' + thb(todaySpent);

        if (subEl) {
          if (daily) {
            // 1.70: "💰 ใช้ได้อีก ฿409.41 / ฿529.41" (what can still be spent today / what could be spent today)
            if (daily.pct >= 100) {
              subEl.textContent = daily.remainingAfter > 0
                ? tr('⚠️ เกินมา ' + thb(daily.todaySpent - daily.limit) + ' • พรุ่งนี้ใช้ได้วันละ ' + thb(daily.tomorrow),
                  '⚠️ Over by ' + thb(daily.todaySpent - daily.limit) + ' • tomorrow ' + thb(daily.tomorrow) + ' a day')
                : '⚠️ งบรอบนี้หมดแล้ว (เกิน ' + thb(-daily.remainingAfter) + ')';
              subEl.className = 'text-base text-amber-800 font-bold leading-snug';
            } else {
              subEl.textContent = tr('💰 ใช้ได้อีก ', '💰 Left ') + thb(daily.limit - daily.todaySpent) + ' / ' + thb(daily.limit);
              subEl.className = (daily.pct >= 85 ? 'text-base text-amber-800 font-semibold' : 'text-base text-neutral-700') + ' leading-snug';
            }
          } else if (budgetAmt > 0) {
            const diff = budgetAmt - spentTHB;
            subEl.textContent = diff >= 0 ? 'งบรอบนี้เหลือ ' + thb(diff) : '⚠️ เกินงบรอบนี้ ' + thb(-diff) + ' แล้ว';
            subEl.className = (diff >= 0 ? 'text-base text-neutral-700' : 'text-base text-amber-800 font-bold') + ' leading-snug';
          } else {
            subEl.textContent = budgetLimited()
              ? 'ตั้งงบในหน้าตั้งค่า เพื่อดูว่าเหลือใช้ได้วันละเท่าไร'
              : 'ลงเงินเดือนรอบนี้ หรือตั้งงบในหน้าตั้งค่า เพื่อดูว่าเหลือใช้ได้วันละเท่าไร';
            subEl.className = 'text-base text-neutral-700 leading-snug';
          }
        }

        const howEl = document.getElementById('todaySummaryHow');
        const howBtn = document.getElementById('todayHowBtn');
        if (howEl) {
          // 1.70: built from the numbers on the budget card: (left this cycle + spent today) ÷ days left (incl. today).
          // 1.73: short, whole baht, one line, and hidden until "ⓘ ที่มาของตัวเลข" is tapped.
          const baht = v => (isPrivacyOn() ? thb(v) : '฿' + Math.round(v).toLocaleString('en-US'));
          howEl.textContent = daily
            ? (() => {
                const leftNow = baht(round2(budgetAmt - spentTHB)), spentToday = baht(daily.todaySpent);
                const days = daily.remainingDays, daysEn = days + (days === 1 ? ' day' : ' days');
                return daily.todaySpent > 0
                  ? tr(`🧮 (เหลือ ${leftNow} + วันนี้ ${spentToday}) ÷ ${days} วัน`, `🧮 (${leftNow} left + ${spentToday} today) ÷ ${daysEn}`)
                  : tr(`🧮 เหลือ ${leftNow} ÷ ${days} วัน`, `🧮 ${leftNow} left ÷ ${daysEn}`);
              })()
            : '';
          const open = !!daily && todayHowOpen;
          howEl.style.display = open ? 'block' : 'none';
          if (howBtn) {
            howBtn.style.display = daily ? '' : 'none';
            howBtn.textContent = open ? tr('ⓘ ซ่อนที่มาของตัวเลข', 'ⓘ Hide how it is worked out') : tr('ⓘ ที่มาของตัวเลข', 'ⓘ How it is worked out');
            howBtn.setAttribute('aria-expanded', String(open));
          }
        }

        if (barTrack && barFill) {
          const badge = document.getElementById('todayPctBadge');
          if (daily) {
            const w = Math.min(100, Math.round(daily.pct));
            barTrack.style.display = 'block';
            barTrack.setAttribute('aria-valuenow', String(w));
            barFill.style.width = w + '%';
            barFill.className = 'h-full rounded-full ' + gaugeClass(daily.pct);
            // 1.70: a mood badge with the share of what can be spent today, in the bar's colours
            // (😊 0-49, 🙂 50-69, 😐 70-84, 😬 85-99, 😭 100+). Shown even when amounts are hidden: a % is not an amount.
            if (badge) {
              const p = Math.round(daily.pct);
              const g = gaugeClass(daily.pct);
              const level = Number(g.slice(-1));
              const face = ['😊', '🙂', '😐', '😬', '😭'][level - 1];
              badge.textContent = face + ' ' + p + '%';
              badge.className = 'today-badge ' + g.replace('gauge-g', 'gauge-b');
              badge.setAttribute('aria-label', tr(`ใช้ไป ${p}% ของที่ใช้ได้วันนี้ • แตะเพื่อดูความหมายของแต่ละหน้า`, `${p}% of today's limit used • tap to see what each face means`));
              badge.setAttribute('aria-expanded', String(todayMoodOpen));
              badge.style.display = '';
              renderTodayMoodLegend(level, face);
            }
          } else {
            barTrack.style.display = 'none';
            if (badge) { badge.style.display = 'none'; badge.textContent = ''; }
            todayMoodOpen = false;
            renderTodayMoodLegend(0, '');
          }
        }

        // One gentle toast per level per day, right after the entry that crossed the line
        if (dailyCheckPending) {
          dailyCheckPending = false;
          const seen = (state.dailyAlertSeen && state.dailyAlertSeen.date === todayStr) ? Number(state.dailyAlertSeen.level) || 0 : 0;
          if (daily && daily.level > seen && notifyEnabled('daily')) {
            state.dailyAlertSeen = { date: todayStr, level: daily.level };
            saveState();
            const msg = daily.level === 100
              ? 'เกินงบวันนี้แล้ว (ใช้ ' + thb(daily.todaySpent) + ' จาก ' + thb(daily.limit) + ')' + (daily.remainingAfter > 0 ? ' พรุ่งนี้เหลือวันละ ' + thb(daily.tomorrow) : '')
              : 'ใช้ไป ' + Math.round(daily.pct) + '% ของงบวันนี้ เหลืออีก ' + thb(daily.limit - daily.todaySpent);
            setTimeout(() => triggerToast(msg, daily.level === 100 ? '💸' : '🧮'), 1600);
          }
        }

        if (streakEl) {
          // 1.70: no-spend days (instead of the streak). 1.72: the "average per day vs plan" line was removed
          // (being told "over plan by ฿…" every day felt like pressure); the element stays hidden.
          const pace = cyclePaceInfo(windowInfo, spentTHB, budgetAmt);
          const noSpendEl = document.getElementById('todaySummaryNoSpend');
          streakEl.textContent = '';
          streakEl.style.display = 'none';
          if (noSpendEl) {
            const n = pace ? pace.noSpend : 0;
            noSpendEl.textContent = n > 0 ? tr(`🌱 รอบนี้มีวันไม่ใช้เงิน ${n} วัน`, `🌱 ${n} no-spend ${n === 1 ? 'day' : 'days'} this cycle`) : '';
            noSpendEl.style.display = n > 0 ? '' : 'none';
          }
          scheduleFitAmounts();
        }

        if (goalsBox) {
          const goals = getGoalsProgress();
          goalsBox.textContent = '';
          goalsBox.style.display = goals.length > 0 ? 'block' : 'none';
          goals.slice(0, 3).forEach(goal => {
            const wrap = document.createElement('div');
            wrap.className = 'space-y-1';
            const label = document.createElement('p');
            label.className = 'text-sm font-bold text-obsidian break-words';
            label.textContent = '🎯 ' + goal.name + ': ' + thb(goal.saved) + ' / ' + thb(goal.target) + ' (' + goal.pct + '%)' + (goal.pct >= 100 ? ' 🏆' : '');
            const track = document.createElement('div');
            track.className = 'h-3 bg-neutral-200 rounded-full overflow-hidden';
            track.setAttribute('role', 'progressbar');
            track.setAttribute('aria-label', 'ความคืบหน้า ' + goal.name);
            track.setAttribute('aria-valuemin', '0');
            track.setAttribute('aria-valuemax', '100');
            track.setAttribute('aria-valuenow', String(goal.pct));
            const fill = document.createElement('div');
            fill.className = 'h-full bg-gold rounded-full transition-all duration-500';
            fill.style.width = goal.pct + '%';
            track.appendChild(fill);
            wrap.appendChild(label);
            wrap.appendChild(track);
            goalsBox.appendChild(wrap);
          });
          if (goals.length > 3) {
            const more = document.createElement('p');
            more.className = 'text-xs text-neutral-600';
            more.textContent = 'และอีก ' + (goals.length - 3) + ' เป้าหมาย';
            goalsBox.appendChild(more);
          }
          if (goals.length > 0) {
            const link = document.createElement('button');
            link.type = 'button';
            link.className = 'text-sm font-bold text-gold-deep min-h-[44px] cursor-pointer';
            link.textContent = 'ดูแผนการเงิน →';
            link.addEventListener('click', () => openSettingsSection('goal'));
            goalsBox.appendChild(link);
          }
        }
      }

      // --- 🎯 SAVINGS GOALS (several goals; typing a goal's name or keyword saves into it) ---
      const goalFormEl = document.getElementById('goalForm');
      const goalNameInputEl = document.getElementById('goalNameInput');
      const goalTargetInputEl = document.getElementById('goalTargetInput');
      const goalKeywordsInputEl = document.getElementById('goalKeywordsInput');
      const goalCancelEditBtnEl = document.getElementById('goalCancelEditBtn');
      const goalSaveBtnEl = document.getElementById('goalSaveBtn');
      const goalsListEl = document.getElementById('goalsList');
      let goalEditingId = null;

      function resetGoalForm() {
        goalEditingId = null;
        if (goalNameInputEl) goalNameInputEl.value = '';
        if (goalTargetInputEl) goalTargetInputEl.value = '';
        if (goalKeywordsInputEl) goalKeywordsInputEl.value = '';
        setPlanFormMode('goal', false, '+ เพิ่มเป้าหมายใหม่', 'แก้ไขเป้าหมาย', '+ เพิ่มเป้าหมาย');
      }

      function renderGoalsUI() {
        if (!goalsListEl) return;
        const thb = v => formatValueByCurrency(v, 'THB');
        const goals = getGoalsProgress();
        if (goals.length === 0) {
          goalsListEl.innerHTML = '<p class="text-sm text-neutral-600 leading-relaxed">ยังไม่มีเป้าหมาย เพิ่มได้ด้านล่าง เช่น "ไปญี่ปุ่น" 30,000 บาท</p>';
          return;
        }
        goalsListEl.innerHTML = goals.map(g => planItemCard({
          title: `🎯 ${escapeHtml(g.name)}${g.pct >= 100 ? ' 🏆' : ''}`,
          lines: [`${thb(g.saved)} / ${thb(g.target)} (${g.pct}%)`, `พิมพ์คำว่า: ${escapeHtml(g.keywords.slice(0, 6).join(' • '))}`],
          bar: planBar(g.pct, 'ความคืบหน้า ' + g.name, 'bg-gold'),
          buttons: [
            planBtn('edit', 'data-goal-edit', g.id, '✏️ แก้ไข', 'แก้ไขเป้าหมาย ' + g.name),
            planBtn('delete', 'data-goal-delete', g.id, '🗑️ ลบ', 'ลบเป้าหมาย ' + g.name)
          ]
        })).join('');
      }

      if (goalsListEl) {
        goalsListEl.addEventListener('click', (e) => {
          const editBtn = e.target.closest('[data-goal-edit]');
          if (editBtn) {
            const goal = state.goals.find(g => g.id === editBtn.getAttribute('data-goal-edit'));
            if (!goal) return;
            goalEditingId = goal.id;
            goalNameInputEl.value = goal.name;
            goalTargetInputEl.value = goal.target;
            goalKeywordsInputEl.value = (goal.keywords || []).join(', ');
            setPlanFormMode('goal', true, '+ เพิ่มเป้าหมายใหม่', 'แก้ไขเป้าหมาย', '+ เพิ่มเป้าหมาย');
            return;
          }
          const delBtn = e.target.closest('[data-goal-delete]');
          if (delBtn) {
            const goal = state.goals.find(g => g.id === delBtn.getAttribute('data-goal-delete'));
            if (!goal) return;
            const info = getGoalProgress(goal);
            openActionConfirm({
              tone: 'danger',
              icon: '🗑️',
              title: 'ยืนยันที่จะลบเป้าหมายนี้ใช่หรือไม่?',
              lines: [goal.name, 'ออมได้ ' + formatValueByCurrency(info.saved, 'THB') + ' จาก ' + formatValueByCurrency(info.target, 'THB'), 'รายการออมที่บันทึกไว้ยังอยู่ในหมวดเงินออม แต่ไม่ผูกกับเป้าหมายนี้อีก'],
              confirmLabel: 'ลบเป้าหมาย',
              onConfirm: () => {
                state.goals = state.goals.filter(g => g.id !== goal.id);
                state.transactions.forEach(t => { if (t.goalId === goal.id) delete t.goalId; });
                if (goalEditingId === goal.id) resetGoalForm();
                markDataModified();
                renderAll();
                triggerToast('ลบเป้าหมายแล้ว', '🗑️');
              }
            });
          }
        });
      }

      if (goalCancelEditBtnEl) goalCancelEditBtnEl.addEventListener('click', resetGoalForm);

      if (goalFormEl) {
        goalFormEl.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = (goalNameInputEl.value || '').trim().slice(0, 40);
          const target = parseFloat(goalTargetInputEl.value);
          const keywords = (goalKeywordsInputEl.value || '').split(/[,\n]/).map(s => s.trim().slice(0, 30)).filter(k => k.length >= 2).slice(0, 10);
          if (!name || !(target > 0)) {
            triggerToast('กรอกชื่อเป้าหมายและจำนวนเงินให้ครบก่อนนะ', '⚠️');
            return;
          }
          if (state.goals.some(g => g.id !== goalEditingId && g.name.toLowerCase() === name.toLowerCase())) {
            triggerToast('มีเป้าหมายชื่อนี้อยู่แล้ว', '⚠️');
            return;
          }
          if (!goalEditingId && state.goals.length >= 20) {
            triggerToast('ตั้งเป้าหมายได้สูงสุด 20 รายการ', '⚠️');
            return;
          }
          if (goalEditingId) {
            const goal = state.goals.find(g => g.id === goalEditingId);
            if (goal) { goal.name = name; goal.target = target; goal.keywords = keywords; }
          } else {
            state.goals.push({ id: 'goal_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, target, keywords, start: todayStr });
            if (typeof xpOnGoalCreated === 'function') xpOnGoalCreated(state.goals[state.goals.length - 1]); // 2.0
          }
          const wasEditing = !!goalEditingId;
          markDataModified();
          resetGoalForm();
          renderAll();
          triggerToast(wasEditing ? 'แก้ไขเป้าหมายแล้ว' : 'ตั้งเป้าหมายออมเงินแล้ว', '🎯');
        });
      }

