      // ---------- 🏅 2.0: Level / EXP engine (logic only: the screens are in js/22b_xp_ui.js) ----------
      // The only stored number is the ledger (state.xp.ledger): one line per reward, each with a key that can be earned once.
      // Total EXP = state.xp.base (old lines folded in) + the sum of the ledger. The Level is always calculated from the total,
      // never stored, so the numbers cannot disagree. Nothing here is ever taken back: EXP only goes up.
      // Not at the top of the app scope's first use: only plain consts and function declarations (no calls that need later parts).
      const XP_MAX_LEVEL = 200;
      // EXP needed to go from level L to L+1: ceil(40 + 2.5 L + 0.015 L^2), in whole numbers (no floating point error).
      // 2.0: like most games the first levels come quickly (Lv 2 on the first day, Lv 5 in the first week), then the
      // formula takes over from Lv 10; the high levels are as hard as before.
      const XP_EARLY = [0, 10, 20, 30, 40, 45, 50, 55, 60, 64];
      function xpRequired(L) {
        L = Math.max(1, Math.floor(Number(L) || 1));
        if (L < XP_EARLY.length) return XP_EARLY[L];
        return Math.floor((40000 + 2500 * L + 15 * L * L + 999) / 1000);
      }
      // XP_AT[L] = total EXP at which level L starts (XP_AT[1] = 0)
      const XP_AT = (function () {
        const t = [0, 0];
        for (let L = 1; L < XP_MAX_LEVEL; L++) t.push(t[L] + xpRequired(L));
        return t;
      })();
      const XP_MAX_TOTAL = XP_AT[XP_MAX_LEVEL];
      function xpLevelOf(total) {
        total = Math.max(0, Math.floor(Number(total) || 0));
        if (total >= XP_MAX_TOTAL) return XP_MAX_LEVEL;
        let lo = 1, hi = XP_MAX_LEVEL;
        while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (XP_AT[mid] <= total) lo = mid; else hi = mid - 1; }
        return lo;
      }
      // everything the screens need about a total: level, EXP inside the level, EXP still missing, progress
      function xpInfoOf(total) {
        const tot = Math.min(XP_MAX_TOTAL, Math.max(0, Math.floor(Number(total) || 0)));
        const level = xpLevelOf(tot);
        const atMax = level >= XP_MAX_LEVEL;
        const need = atMax ? 0 : xpRequired(level);
        const inLevel = atMax ? 0 : tot - XP_AT[level];
        return { total: tot, level, atMax, need, inLevel, remaining: atMax ? 0 : need - inLevel,
          frac: atMax ? 1 : inLevel / need, pct: atMax ? 100 : Math.floor(inLevel * 100 / need) };
      }

      // 20 stages of 10 levels; the names are only here (one place)
      // icons: a growth path (plants → stars → medals → gems, crown); emoji from 2016 or older, so old phones show them too
      // English: simple words (A1-A2), close to the Thai
      const XP_STAGES = [
        { th: 'ผู้เริ่มต้น', en: 'Beginner', icon: '🌱' },
        { th: 'นักบันทึกมือใหม่', en: 'New Note Taker', icon: '🌿' },
        { th: 'นักสำรวจรายจ่าย', en: 'Spending Watcher', icon: '🍀' },
        { th: 'ผู้จัดระเบียบการเงิน', en: 'Money Sorter', icon: '🌳' },
        { th: 'นักวางแผนงบประมาณ', en: 'Budget Planner', icon: '🍎' },
        { th: 'ผู้คุมงบอย่างชาญฉลาด', en: 'Smart Budget Keeper', icon: '⭐' },
        { th: 'ผู้สร้างวินัย', en: 'Good Habit Maker', icon: '🌟' },
        { th: 'นักออมผู้มุ่งมั่น', en: 'Strong Saver', icon: '💫' },
        { th: 'ผู้พิชิตเป้าหมาย', en: 'Goal Winner', icon: '🥉' },
        { th: 'ผู้สร้างเงินสำรอง', en: 'Safe Money Builder', icon: '🥈' },
        { th: 'นักวิเคราะห์การเงิน', en: 'Money Checker', icon: '🥇' },
        { th: 'นักกลยุทธ์งบประมาณ', en: 'Budget Thinker', icon: '🏅' },
        { th: 'ผู้จัดสมดุลการเงิน', en: 'Balance Keeper', icon: '🎖️' },
        { th: 'นักวางแผนชั้นยอด', en: 'Top Planner', icon: '🏵️' },
        { th: 'ผู้เชี่ยวชาญด้านการเงิน', en: 'Money Expert', icon: '💎' },
        { th: 'ปรมาจารย์แห่งวินัย', en: 'Habit Master', icon: '🛡️' },
        { th: 'ผู้พิทักษ์อนาคต', en: 'Future Keeper', icon: '🚀' },
        { th: 'ผู้บัญชาการงบประมาณ', en: 'Budget Leader', icon: '🌈' },
        { th: 'ยอดนักวางแผน', en: 'Great Planner', icon: '☀️' },
        { th: 'ตำนานการเงิน', en: 'Money Legend', icon: '👑' }
      ];
      const XP_TOP = { th: 'ตำนานการเงินสูงสุด', en: 'Greatest Money Legend', icon: '🏆' };
      function xpStageNo(level) { return Math.min(20, Math.max(1, Math.ceil(level / 10))); }
      function xpTitleOf(level) { return level >= XP_MAX_LEVEL ? XP_TOP : XP_STAGES[xpStageNo(level) - 1]; }
      function xpTitleText(level) { const s = xpTitleOf(level); return typeof tr === 'function' ? tr(s.th, s.en) : s.th; }
      // 2.0: the level bar's colour changes every 4 stages (plants green → stars gold → medals bronze → gems violet → crown rose gold)
      function xpTierOf(level) { return level >= XP_MAX_LEVEL ? 5 : Math.min(5, Math.ceil(xpStageNo(level) / 4)); }

      // ----- what earns EXP (the amounts live here only) -----
      const XP_RULES = {
        entry: 2,        // each real income / expense entry, up to XP_ENTRY_DAILY_CAP a day
        daily: 3,        // the first entry of a day (once a day)
        backup: 3,       // a successful backup (once a day)
        backup1: 15,     // the very first successful backup (once)
        review: 8,       // looking at the entries / charts (once a week)
        budget: 15,      // setting the budget of a pay cycle (once a cycle)
        budgetAdj: 5,    // changing the budget (once a week)
        budgetSum: 15,   // opening the report of the cycle that just ended (once a cycle)
        goalNew: 10,     // a new savings goal (once per goal)
        goalProg: 5,     // saving toward a goal (once a week per goal, up to XP_GOAL_WEEK_CAP a week)
        goalMs: 0,       // 25 / 50 / 75 / 100 % of a goal (amount: XP_MILESTONE)
        instNew: 10,     // a new installment (once per installment)
        instRev: 10,     // looking at the installment plan (once a month)
        instDone: 30,    // an installment finished (once per installment)
        first: 10,       // the first time: an entry, a budget, a savings goal, a PIN (once each)
        streak: 0,       // entries on days in a row: day 3, every 7th day, every 30th day (amount: xpStreakAmount)
        rested: 2,       // back after 3 or more days away: the first entries of that day count double (up to XP_RESTED_DAY)
        frugal: 5        // a day (with entries) that spent less than 80% of what could be spent that day (once a day)
      };
      const XP_RESTED_DAY = 10;
      const XP_FRUGAL_PCT = 0.8;
      function xpStreakAmount(n) { return (n === 3 ? 5 : 0) + (n % 7 === 0 ? 10 : 0) + (n % 30 === 0 ? 30 : 0); }
      // (2.0: only EXP and levels. No weekly quests and no badges: nothing that needs new content later)
      const XP_ENTRY_DAILY_CAP = 20;
      const XP_GOAL_WEEK_CAP = 15;
      // most EXP a type can give in one week (stops "make many goals / installments to farm")
      const XP_WEEK_CAPS = { goalProg: XP_GOAL_WEEK_CAP, goalNew: 10, goalMs: 30, instNew: 10, instDone: 30 };
      // an installment added in 2.0 or later must be this old before its end gives EXP (a 1-month one made to farm gives nothing)
      const XP_INST_MIN_DAYS = 28;
      // types that can only come again after this many days (changing the pay day makes a "new cycle", that must not farm)
      const XP_GAP_DAYS = { budget: 25, budgetSum: 25 };
      const XP_MILESTONE = { 25: 10, 50: 15, 75: 20, 100: 30 };
      // these lines are kept forever (they stop a reward being earned twice); the others are folded into base after 2 years
      const XP_ONCE_TYPES = ['backup1', 'goalNew', 'goalMs', 'instNew', 'instDone', 'first'];
      const XP_FOLD_DAYS = 730;
      const XP_LEDGER_MAX = 20000;

      // ----- the stored object (state.xp) -----
      // ledger: the EXP lines • base: old lines folded in • seen: the last level celebrated • lb: last budget amount
      // path: the day each level was reached • init: old progress checked once (no gift for it)
      function xpFresh() {
        return { ledger: [], base: 0, seen: 1, lb: 0, path: {}, init: 0 };
      }
      function xpState() {
        if (!state.xp || !Array.isArray(state.xp.ledger)) state.xp = xpFresh();
        return state.xp;
      }
      function xpTotalOf(x) {
        let s = Number(x && x.base) || 0;
        const L = (x && x.ledger) || [];
        for (let i = 0; i < L.length; i++) s += L[i].a;
        return Math.min(XP_MAX_TOTAL, s);
      }
      function xpTotal() { return xpTotalOf(xpState()); }
      function xpLevel() { return xpLevelOf(xpTotal()); }
      // a week starts on Monday (the key is that Monday's date); a cycle's key is its start date
      function xpWeekKey(dateStr) {
        const d = parseLocalDate(dateStr);
        return addDaysStr(dateStr, -((d.getDay() + 6) % 7));
      }
      function xpGoalKey(g) { return String((g && g.name) || '').trim().toLowerCase().slice(0, 40) || String((g && g.id) || ''); }

      // checks a stored xp object: only known fields, whole numbers, limits (a hand-made file cannot do anything odd)
      function sanitizeXp(raw) {
        const out = xpFresh();
        if (!raw || typeof raw !== 'object') return out;
        const int = (v, max) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : 0; };
        const seenKeys = new Set();
        // EXP dated after tomorrow was earned with the phone's date moved forward: it is not kept
        // (moving the date ahead, collecting days of EXP, then moving it back gives nothing)
        const latest = typeof todayStr === 'string' && isDateStr(todayStr) ? addDaysStr(todayStr, 1) : '9999-12-31';
        (Array.isArray(raw.ledger) ? raw.ledger.slice(-XP_LEDGER_MAX) : []).forEach(e => {
          if (!e || typeof e !== 'object') return;
          const k = typeof e.k === 'string' ? e.k.slice(0, 120) : '';
          if (!k || seenKeys.has(k) || !Object.prototype.hasOwnProperty.call(XP_RULES, e.ty) || !isDateStr(e.d) || e.d > latest) return;
          seenKeys.add(k);
          const line = { k, ty: e.ty, a: int(e.a, 60), d: e.d, t: int(e.t, 8.64e15) };
          if (typeof e.r === 'string' && e.r) line.r = e.r.slice(0, 160);
          out.ledger.push(line);
        });
        out.base = int(raw.base, XP_MAX_TOTAL);
        out.lb = int(raw.lb, 1e12);
        const level = xpLevelOf(xpTotalOf(out));
        out.seen = Math.min(level, Math.max(1, int(raw.seen, XP_MAX_LEVEL)));
        out.init = raw.init === 1 || raw.init === 2 ? raw.init : 0;
        // the day each level was reached (level path); only levels the EXP really reaches
        if (raw.path && typeof raw.path === 'object') {
          Object.keys(raw.path).forEach(k => { const L = Number(k); if (Number.isInteger(L) && L >= 2 && L <= level && isDateStr(raw.path[k]) && raw.path[k] <= latest) out.path[L] = raw.path[k]; });
        }
        xpCompact(out);
        return out;
      }
      // old lines (2 years) are folded into base, except the once-only ones
      function xpCompact(x) {
        if (!x || !Array.isArray(x.ledger) || typeof todayStr !== 'string') return;
        const limit = addDaysStr(todayStr, -XP_FOLD_DAYS);
        if (!x.ledger.some(e => e.d < limit && XP_ONCE_TYPES.indexOf(e.ty) === -1)) return;
        const keep = [];
        x.ledger.forEach(e => { if (e.d < limit && XP_ONCE_TYPES.indexOf(e.ty) === -1) x.base = Math.min(XP_MAX_TOTAL, (x.base || 0) + e.a); else keep.push(e); });
        x.ledger = keep;
      }
      // two phones' EXP joined (restore): the ledgers are joined by key, so nothing is counted twice
      function xpMerge(a, b) {
        const out = xpFresh();
        const seen = new Set();
        [a, b].forEach(src => { ((src && src.ledger) || []).forEach(e => { if (!seen.has(e.k)) { seen.add(e.k); out.ledger.push(e); } }); });
        out.ledger.sort((p, q) => p.t - q.t);
        out.base = Math.max((a && a.base) || 0, (b && b.base) || 0);
        out.lb = (a && a.lb) || (b && b.lb) || 0;
        out.seen = Math.max((a && a.seen) || 1, (b && b.seen) || 1);
        [a, b].forEach(src => { Object.keys((src && src.path) || {}).forEach(L => { if (!out.path[L] || src.path[L] < out.path[L]) out.path[L] = src.path[L]; }); });
        out.init = 0; // goals / installments from the other copy are checked again (no EXP for what was already done)
        return out;
      }

      // ----- giving EXP (the only way EXP is added) -----
      function xpLocked() { return typeof vaultSealed !== 'undefined' && !!vaultSealed; }
      function xpHasKey(key) { return xpState().ledger.some(e => e.k === key); }
      function xpHasRef(ref) { return !!ref && xpState().ledger.some(e => e.r === ref); }
      function xpPush(type, key, amount, ref) {
        const x = xpState();
        const line = { k: key, ty: type, a: amount, d: todayStr, t: Date.now() };
        if (ref) line.r = ref;
        x.ledger.push(line);
        if (x.ledger.length > XP_LEDGER_MAX) xpCompact(x);
      }
      // returns the EXP given (0 when the key was used, a cap is full, or the top is reached). Calling it again does nothing.
      function xpAward(type, key, opts) {
        if (xpLocked() || !Object.prototype.hasOwnProperty.call(XP_RULES, type) || typeof key !== 'string' || !key) return 0;
        const x = xpState();
        const o = opts || {};
        if (xpHasKey(key) || xpHasRef(o.ref)) return 0;
        const before = xpTotalOf(x);
        let amt = o.amount != null ? Math.floor(o.amount) : XP_RULES[type];
        if (type === 'entry') {
          const used = x.ledger.reduce((s, e) => s + (e.ty === 'entry' && e.d === todayStr ? e.a : 0), 0);
          amt = Math.min(amt, XP_ENTRY_DAILY_CAP - used);
        } else if (XP_WEEK_CAPS[type]) {
          const wk = xpWeekKey(todayStr);
          const used = x.ledger.reduce((s, e) => s + (e.ty === type && e.d >= wk ? e.a : 0), 0);
          amt = Math.min(amt, XP_WEEK_CAPS[type] - used);
        }
        if (XP_GAP_DAYS[type]) {
          const since = addDaysStr(todayStr, -XP_GAP_DAYS[type]);
          if (x.ledger.some(e => e.ty === type && e.d > since)) return 0;
        }
        amt = Math.min(amt, XP_MAX_TOTAL - before);
        if (amt <= 0) return 0; // nothing is written: it can still be earned later (next day / week)
        xpPush(type, key, amt, o.ref);
        xpQueue(xpLevelOf(before), amt, o.why);
        return amt;
      }
      // saving and the screens run once after a burst of rewards (a batch of 20 lines = one save, one "+n EXP")
      // why: a short reason shown in the "+n EXP" bubble for the special rewards (first time, days in a row, ...)
      var xpPend = null;
      function xpQueue(fromLevel, amt, why) {
        if (!xpPend) { xpPend = { from: fromLevel, amount: 0, why: '' }; setTimeout(xpFlush, 0); }
        xpPend.from = Math.min(xpPend.from, fromLevel);
        xpPend.amount += amt;
        if (why) xpPend.why = why;
      }
      function xpWhy(th, en) { return typeof tr === 'function' ? tr(th, en) : th; }
      function xpFlush() {
        const p = xpPend;
        xpPend = null;
        if (!p || xpLocked()) return;
        const x = xpState();
        const to = xpLevel();
        if (!x.path || typeof x.path !== 'object') x.path = {};
        for (let L = p.from + 1; L <= to; L++) if (!x.path[L]) x.path[L] = todayStr; // level path: the day each level was reached
        try { saveState(); } catch (e) {}
        if (typeof xpUiChanged === 'function') xpUiChanged({ amount: p.amount, from: p.from, to, why: p.why });
      }
      // first start with levels (or after a restore): goal milestones and installments already done count as reached,
      // with 0 EXP, so old progress is not given as a gift (everyone starts at Lv 1)
      // init 2 (the quicker first levels and the first-time rewards): what was already done before is marked with 0 EXP
      // too, and the levels the new curve gives straight away get today's date in the level path.
      function xpInitOnce() {
        if (xpLocked()) return;
        const x = xpState();
        if (x.init === 2) return;
        try {
          if (x.init !== 1) {
            if (typeof getGoalsProgress === 'function') getGoalsProgress().forEach(g => {
              [25, 50, 75, 100].forEach(m => { const k = 'ms:' + xpGoalKey(g) + ':' + m; if (g.pct >= m && !xpHasKey(k)) xpPush('goalMs', k, 0, 'msi:' + g.id + ':' + m); });
            });
            (state.installments || []).forEach(i => { if (i && i.finishedDate) { const k = 'if:' + xpInstKey(i); if (!xpHasKey(k)) xpPush('instDone', k, 0, 'ifi:' + i.id); } });
          }
          const had = ty => x.ledger.some(e => e.ty === ty);
          const old = x.init === 1 || (state.transactions || []).length > 0; // used before this version
          const done = {
            'f:entry': had('entry') || had('daily') || (old && (state.transactions || []).length > 0),
            'f:budget': had('budget') || had('budgetAdj') || (old && (Number(state.budget && state.budget.amount) || 0) > 0),
            'f:goal': had('goalNew') || (state.goals || []).length > 0,
            'f:pin': typeof readPinRecord === 'function' && !!readPinRecord()
          };
          Object.keys(done).forEach(k => { if (done[k] && !xpHasKey(k)) xpPush('first', k, 0); });
          if (!x.path || typeof x.path !== 'object') x.path = {};
          const lvl = xpLevel();
          for (let L = 2; L <= lvl; L++) if (!x.path[L]) x.path[L] = todayStr;
        } catch (e) {}
        x.init = 2;
      }
      // the first time (once each, never again)
      function xpFirst(what) {
        const why = { entry: ['บันทึกครั้งแรก', 'First entry'], budget: ['ตั้งงบครั้งแรก', 'First budget'], goal: ['เป้าหมายแรก', 'First goal'], pin: ['ตั้ง PIN ครั้งแรก', 'First PIN'] }[what];
        if (!why || xpLocked()) return 0;
        return xpAward('first', 'f:' + what, { why: '🎁 ' + xpWhy(why[0], why[1]) });
      }
      // days in a row with entries, today included (today's daily line must be there already)
      function xpStreakDays() {
        const days = new Set(xpState().ledger.filter(e => e.ty === 'daily').map(e => e.d));
        let n = 0;
        while (days.has(addDaysStr(todayStr, -n))) n++;
        return n;
      }
      // back after 3 or more days without entries (the last day with entries is 4 or more days ago)
      function xpIsComeback() {
        let last = '';
        xpState().ledger.forEach(e => { if (e.ty === 'daily' && e.d < todayStr && e.d > last) last = e.d; });
        return !!last && daysBetweenStr(last, todayStr) >= 4;
      }
      // 2.0: a thrifty day: spent less than 80% of what could be spent that day (the Home "today" limit at the start of
      // that day). Checked for the days just gone (up to 3 back) that have entries made on that day; only with a set
      // lifestyle budget. Once per day, never taken back.
      var xpFrugalChecked = '';
      function xpCheckFrugal() {
        if (xpLocked() || xpFrugalChecked === todayStr) return;
        if (typeof budgetLimited !== 'function' || typeof getBudgetDateWindow !== 'function' || typeof isLivingExpense !== 'function') return;
        xpFrugalChecked = todayStr;
        const amt = Number(state.budget && state.budget.amount) || 0;
        if (!budgetLimited() || !(amt > 0)) return;
        const x = xpState();
        for (let i = 1; i <= 3; i++) {
          const D = addDaysStr(todayStr, -i);
          if (xpHasKey('fr:' + D) || !x.ledger.some(e => e.ty === 'daily' && e.d === D)) continue;
          const win = getBudgetDateWindow(D);
          if (!win || !win.start || D < win.start || D > win.end) continue;
          let before = 0, spent = 0;
          (state.transactions || []).forEach(t => {
            if (t.date < win.start || t.date > D || normalizeCurrencyCode(t.currency) !== 'THB' || !isLivingExpense(t)) return;
            const a = Number(t.amount) || 0;
            if (t.date === D) spent += a; else before += a;
          });
          const limit = (amt - before) / Math.max(1, daysBetweenStr(D, win.end) + 1);
          if (!(limit > 0) || !(spent < limit * XP_FRUGAL_PCT)) continue;
          xpAward('frugal', 'fr:' + D, { why: '💚 ' + (i === 1 ? xpWhy('เมื่อวานใช้เงินประหยัด', 'Thrifty day yesterday') : xpWhy('วันประหยัด', 'Thrifty day')) });
        }
      }
      function xpInstKey(inst) { return String((inst && inst.title) || '').trim().toLowerCase().slice(0, 40) || String((inst && inst.id) || ''); }

      // ----- the real activities (called from the places where the work is done; the screens never add EXP) -----
      // a new entry the user made (called when it is created, before it is stored)
      function xpOnEntry(tx) {
        if (xpLocked() || !tx || !tx.id) return;
        if (tx.type !== 'transfer') {
          // the same entry (same day, amount and note) twice in the same minute (a double tap) counts once
          const ref = 'ed:' + todayStr + ':' + nowTimeStr() + ':' + tx.date + ':' + tx.type + ':' + tx.amount + ':' + String(tx.note || '').toLowerCase().slice(0, 30);
          if (xpHasRef(ref) || xpHasKey('e:' + tx.id)) return;
          const back = xpIsComeback();
          const got = xpAward('entry', 'e:' + tx.id, { ref });
          if (got > 0 && back) {
            const used = xpState().ledger.reduce((s, e) => s + (e.ty === 'rested' && e.d === todayStr ? e.a : 0), 0);
            if (used < XP_RESTED_DAY) xpAward('rested', 'rs:' + tx.id, { amount: Math.min(XP_RULES.rested, XP_RESTED_DAY - used), why: '👋 ' + xpWhy('ยินดีต้อนรับกลับ EXP x2', 'Welcome back: EXP x2') });
          }
          if (xpAward('daily', 'd:' + todayStr) > 0) {
            const n = xpStreakDays();
            const s = xpStreakAmount(n);
            if (n >= 3 && s > 0) xpAward('streak', 'st:' + todayStr, { amount: s, why: '🔥 ' + xpWhy(`บันทึกต่อเนื่อง ${n} วัน`, `${n} days in a row`) });
          }
          xpFirst('entry');
        }
        if (tx.goalId) {
          const id = tx.goalId;
          setTimeout(() => xpOnGoalSaving(id), 0); // after the entry is stored (the goal's % must include it)
        }
      }
      function xpOnGoalSaving(goalId) {
        if (xpLocked()) return;
        const g = (state.goals || []).find(x => x.id === goalId);
        if (!g) return;
        xpAward('goalProg', 'gp:' + g.id + ':' + xpWeekKey(todayStr), { ref: 'gpn:' + xpGoalKey(g) + ':' + xpWeekKey(todayStr) }); // renaming does not give it again
        xpCheckGoalMilestones();
      }
      function xpCheckGoalMilestones() {
        if (xpLocked() || typeof getGoalsProgress !== 'function') return;
        getGoalsProgress().forEach(g => {
          [25, 50, 75, 100].forEach(m => {
            if (g.pct >= m) xpAward('goalMs', 'ms:' + xpGoalKey(g) + ':' + m, { amount: XP_MILESTONE[m], ref: 'msi:' + g.id + ':' + m });
          });
        });
      }
      function xpOnGoalCreated(g) {
        if (xpLocked() || !g) return;
        xpAward('goalNew', 'gn:' + xpGoalKey(g), { ref: 'gni:' + g.id });
        xpFirst('goal');
      }
      function xpOnInstAdded(inst) {
        if (xpLocked() || !inst) return;
        // the day it was added is always noted (0 EXP), also when this week's EXP for new installments is used up
        if (inst.id && !xpHasKey('inm:' + inst.id)) xpPush('instNew', 'inm:' + inst.id, 0);
        xpAward('instNew', 'in:' + xpInstKey(inst), { ref: 'ini:' + inst.id });
      }
      // paidBefore: payments made before a pay-off. Paying off with no payment made yet gives nothing
      // (otherwise: add an installment and pay it off at once, again and again)
      function xpOnInstDone(inst, paidBefore) {
        if (xpLocked() || !inst) return;
        if (paidBefore != null && !(paidBefore >= 1)) return;
        // added in 2.0 or later: it must have run at least XP_INST_MIN_DAYS (older ones were real before levels existed)
        const mark = xpState().ledger.find(e => e.k === 'inm:' + inst.id);
        if (mark && mark.d > addDaysStr(todayStr, -XP_INST_MIN_DAYS)) return;
        xpAward('instDone', 'if:' + xpInstKey(inst), { ref: 'ifi:' + inst.id });
      }
      // the user typed / changed the budget amount (when the field is left)
      function xpOnBudgetCommit() {
        if (xpLocked()) return;
        const amt = Number(state.budget && state.budget.amount) || 0;
        if (amt <= 0) return;
        if (typeof budgetLimited !== 'function' || budgetLimited()) xpFirst('budget');
        const x = xpState();
        const win = getBudgetDateWindow();
        if (xpAward('budget', 'bs:' + win.start) > 0) { x.lb = amt; return; }
        if (amt !== x.lb) { x.lb = amt; xpAward('budgetAdj', 'ba:' + xpWeekKey(todayStr)); }
      }
      // the report of the cycle that just ended was opened (only if that cycle has entries)
      function xpOnPrevCycleReport() {
        if (xpLocked()) return;
        const win = getBudgetDateWindow();
        const prev = getBudgetDateWindow(addDaysStr(win.start, -1));
        // fixed dates (customRange): there is no "cycle before", the window is the same one
        if (!prev || prev.start >= win.start) return;
        if (!state.transactions.some(t => t.date >= prev.start && t.date <= prev.end)) return;
        xpAward('budgetSum', 'bsum:' + prev.start);
      }
      // a successful backup
      function xpOnBackup() {
        if (xpLocked()) return;
        xpAward('backup1', 'b1');
        xpAward('backup', 'bk:' + todayStr);
      }
      // the user opened a screen
      function xpOnScreen(screenId) {
        if (xpLocked()) return;
        if (screenId === 'screen-list' || screenId === 'screen-reports') {
          xpAward('review', 'wr:' + xpWeekKey(todayStr));
        } else if (screenId === 'screen-plan') {
          if ((state.installments || []).some(i => !i.finishedDate)) xpAward('instRev', 'ir:' + todayStr.slice(0, 7));
        }
      }
      // for the tests and the screens
      window.JamXp = { required: xpRequired, levelOf: xpLevelOf, infoOf: xpInfoOf, at: XP_AT, maxTotal: XP_MAX_TOTAL, total: xpTotal, award: xpAward,
        sanitize: sanitizeXp, merge: xpMerge, weekKey: xpWeekKey, titleOf: xpTitleOf, rules: XP_RULES, tierOf: xpTierOf, streakAmount: xpStreakAmount,
        checkFrugal: () => { xpFrugalChecked = ''; xpCheckFrugal(); }, first: xpFirst,
        onInstDone: xpOnInstDone, onInstAdded: xpOnInstAdded, prevCycle: xpOnPrevCycleReport, state: xpState };
