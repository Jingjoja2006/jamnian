      // ---------- 🏅 2.0: Level / EXP engine (logic only: the screens are in js/22b_xp_ui.js) ----------
      // The only stored number is the ledger (state.xp.ledger): one line per reward, each with a key that can be earned once.
      // Total EXP = state.xp.base (old lines folded in) + the sum of the ledger. The Level is always calculated from the total,
      // never stored, so the numbers cannot disagree. Nothing here is ever taken back: EXP and badges only go up.
      // Not at the top of the app scope's first use: only plain consts and function declarations (no calls that need later parts).
      const XP_MAX_LEVEL = 200;
      // EXP needed to go from level L to L+1: ceil(40 + 2.5 L + 0.015 L^2), in whole numbers (no floating point error)
      function xpRequired(L) {
        L = Math.max(1, Math.floor(Number(L) || 1));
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
      const XP_STAGES = [
        { th: 'ผู้เริ่มต้น', en: 'Beginner', icon: '🌱' },
        { th: 'นักบันทึกมือใหม่', en: 'Rookie Recorder', icon: '✏️' },
        { th: 'นักสำรวจรายจ่าย', en: 'Spending Explorer', icon: '🔍' },
        { th: 'ผู้จัดระเบียบการเงิน', en: 'Money Organizer', icon: '🗂️' },
        { th: 'นักวางแผนงบประมาณ', en: 'Budget Planner', icon: '🧮' },
        { th: 'ผู้คุมงบอย่างชาญฉลาด', en: 'Smart Budgeter', icon: '🧠' },
        { th: 'ผู้สร้างวินัย', en: 'Discipline Builder', icon: '💪' },
        { th: 'นักออมผู้มุ่งมั่น', en: 'Dedicated Saver', icon: '🐷' },
        { th: 'ผู้พิชิตเป้าหมาย', en: 'Goal Conqueror', icon: '🎯' },
        { th: 'ผู้สร้างเงินสำรอง', en: 'Reserve Builder', icon: '🏦' },
        { th: 'นักวิเคราะห์การเงิน', en: 'Financial Analyst', icon: '📊' },
        { th: 'นักกลยุทธ์งบประมาณ', en: 'Budget Strategist', icon: '♟️' },
        { th: 'ผู้จัดสมดุลการเงิน', en: 'Balance Keeper', icon: '⚖️' },
        { th: 'นักวางแผนชั้นยอด', en: 'Elite Planner', icon: '🧭' },
        { th: 'ผู้เชี่ยวชาญด้านการเงิน', en: 'Finance Expert', icon: '🎓' },
        { th: 'ปรมาจารย์แห่งวินัย', en: 'Master of Discipline', icon: '🥋' },
        { th: 'ผู้พิทักษ์อนาคต', en: 'Future Guardian', icon: '🛡️' },
        { th: 'ผู้บัญชาการงบประมาณ', en: 'Budget Commander', icon: '🎖️' },
        { th: 'ยอดนักวางแผน', en: 'Master Planner', icon: '🌟' },
        { th: 'ตำนานการเงิน', en: 'Financial Legend', icon: '👑' }
      ];
      const XP_TOP = { th: 'ตำนานการเงินสูงสุด', en: 'Ultimate Financial Legend', icon: '🏆' };
      function xpStageNo(level) { return Math.min(20, Math.max(1, Math.ceil(level / 10))); }
      function xpTitleOf(level) { return level >= XP_MAX_LEVEL ? XP_TOP : XP_STAGES[xpStageNo(level) - 1]; }
      function xpTitleText(level) { const s = xpTitleOf(level); return typeof tr === 'function' ? tr(s.th, s.en) : s.th; }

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
        chest: 10,       // all 3 weekly quests done (once a week)
        quest: 0         // a weekly quest done (a marker only)
      };
      const XP_ENTRY_DAILY_CAP = 20;
      const XP_GOAL_WEEK_CAP = 15;
      // most EXP a type can give in one week (stops "make many goals / installments to farm")
      const XP_WEEK_CAPS = { goalProg: XP_GOAL_WEEK_CAP, goalNew: 10, goalMs: 30, instNew: 10 };
      // types that can only come again after this many days (changing the pay day makes a "new cycle", that must not farm)
      const XP_GAP_DAYS = { budget: 25, budgetSum: 25 };
      const XP_MILESTONE = { 25: 10, 50: 15, 75: 20, 100: 30 };
      // these lines are kept forever (they stop a reward being earned twice); the others are folded into base after 2 years
      const XP_ONCE_TYPES = ['backup1', 'goalNew', 'goalMs', 'instNew', 'instDone'];
      const XP_FOLD_DAYS = 730;
      const XP_LEDGER_MAX = 20000;

      // ----- badges: given for things that were really done; counters are in state.xp.stats -----
      const XP_BADGES = [
        { id: 'first_entry', icon: '✏️', th: 'จดรายการแรก', en: 'First entry', test: s => s.entries >= 1 },
        { id: 'entries_100', icon: '📒', th: 'จดครบ 100 รายการ', en: '100 entries', test: s => s.entries >= 100 },
        { id: 'entries_500', icon: '📚', th: 'จดครบ 500 รายการ', en: '500 entries', test: s => s.entries >= 500 },
        { id: 'days_7', icon: '📅', th: 'ใช้งาน 7 วัน', en: '7 active days', test: s => s.days >= 7 },
        { id: 'days_30', icon: '🗓️', th: 'ใช้งาน 30 วัน', en: '30 active days', test: s => s.days >= 30 },
        { id: 'days_100', icon: '🌟', th: 'ใช้งาน 100 วัน', en: '100 active days', test: s => s.days >= 100 },
        { id: 'backup_first', icon: '💾', th: 'สำรองข้อมูลครั้งแรก', en: 'First backup', test: s => s.backups >= 1 },
        { id: 'backup_7', icon: '🛟', th: 'สำรองข้อมูล 7 วัน', en: '7 backup days', test: s => s.backups >= 7 },
        { id: 'backup_30', icon: '🔐', th: 'สำรองข้อมูล 30 วัน', en: '30 backup days', test: s => s.backups >= 30 },
        { id: 'review_first', icon: '🔎', th: 'ตรวจทานรายการครั้งแรก', en: 'First review', test: s => s.reviews >= 1 },
        { id: 'budget_set', icon: '💰', th: 'ตั้งงบประมาณ', en: 'Budget set', test: s => s.budgets >= 1 },
        { id: 'goal_first', icon: '🎯', th: 'สร้างเป้าหมายออม', en: 'Savings goal created', test: s => s.goals >= 1 },
        { id: 'goal_done', icon: '🏁', th: 'ถึงเป้าหมายออม', en: 'Goal reached', test: s => s.goalsDone >= 1 },
        { id: 'inst_first', icon: '💳', th: 'เพิ่มรายการผ่อน', en: 'Installment added', test: s => s.insts >= 1 },
        { id: 'inst_done', icon: '🎉', th: 'ผ่อนครบ', en: 'Installment paid off', test: s => s.instDone >= 1 },
        { id: 'quest_week', icon: '🏅', th: 'ภารกิจสัปดาห์ครบ', en: 'Weekly quests done', test: s => s.chests >= 1 },
        { id: 'quest_4', icon: '🥇', th: 'ภารกิจครบ 4 สัปดาห์', en: '4 weeks of quests', test: s => s.chests >= 4 },
        { id: 'level_10', icon: '🔟', th: 'ถึงเลเวล 10', en: 'Level 10', test: (s, lv) => lv >= 10 },
        { id: 'level_50', icon: '⭐', th: 'ถึงเลเวล 50', en: 'Level 50', test: (s, lv) => lv >= 50 },
        { id: 'level_100', icon: '💯', th: 'ถึงเลเวล 100', en: 'Level 100', test: (s, lv) => lv >= 100 },
        { id: 'level_200', icon: '🏆', th: 'ถึงเลเวล 200', en: 'Level 200', test: (s, lv) => lv >= 200 }
      ];
      const XP_STAT_KEYS = ['entries', 'days', 'backups', 'reviews', 'budgets', 'goals', 'goalsDone', 'insts', 'instDone', 'chests'];

      // ----- the stored object (state.xp) -----
      function xpFresh() {
        const stats = {};
        XP_STAT_KEYS.forEach(k => { stats[k] = 0; });
        return { ledger: [], base: 0, seen: 1, badges: {}, stats, lb: 0, path: {}, init: 0 };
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
        (Array.isArray(raw.ledger) ? raw.ledger.slice(-XP_LEDGER_MAX) : []).forEach(e => {
          if (!e || typeof e !== 'object') return;
          const k = typeof e.k === 'string' ? e.k.slice(0, 120) : '';
          if (!k || seenKeys.has(k) || !Object.prototype.hasOwnProperty.call(XP_RULES, e.ty) || !isDateStr(e.d)) return;
          seenKeys.add(k);
          const line = { k, ty: e.ty, a: int(e.a, 60), d: e.d, t: int(e.t, 8.64e15) };
          if (typeof e.r === 'string' && e.r) line.r = e.r.slice(0, 160);
          out.ledger.push(line);
        });
        out.base = int(raw.base, XP_MAX_TOTAL);
        out.lb = int(raw.lb, 1e12);
        if (raw.stats && typeof raw.stats === 'object') XP_STAT_KEYS.forEach(k => { out.stats[k] = int(raw.stats[k], 1e8); });
        if (raw.badges && typeof raw.badges === 'object') {
          XP_BADGES.forEach(b => { if (typeof raw.badges[b.id] === 'string' && isDateStr(raw.badges[b.id])) out.badges[b.id] = raw.badges[b.id]; });
        }
        const level = xpLevelOf(xpTotalOf(out));
        out.seen = Math.min(level, Math.max(1, int(raw.seen, XP_MAX_LEVEL)));
        out.init = raw.init === 1 ? 1 : 0;
        // the day each level was reached (level path); only levels the EXP really reaches
        if (raw.path && typeof raw.path === 'object') {
          Object.keys(raw.path).forEach(k => { const L = Number(k); if (Number.isInteger(L) && L >= 2 && L <= level && isDateStr(raw.path[k])) out.path[L] = raw.path[k]; });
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
      // two phones' EXP joined (restore "merge"): the ledgers are joined by key, the biggest counters win
      function xpMerge(a, b) {
        const out = xpFresh();
        const seen = new Set();
        [a, b].forEach(src => { ((src && src.ledger) || []).forEach(e => { if (!seen.has(e.k)) { seen.add(e.k); out.ledger.push(e); } }); });
        out.ledger.sort((p, q) => p.t - q.t);
        out.base = Math.max((a && a.base) || 0, (b && b.base) || 0);
        out.lb = (a && a.lb) || (b && b.lb) || 0;
        XP_STAT_KEYS.forEach(k => { out.stats[k] = Math.max((a && a.stats && a.stats[k]) || 0, (b && b.stats && b.stats[k]) || 0); });
        [a, b].forEach(src => { Object.keys((src && src.badges) || {}).forEach(id => { if (!out.badges[id] || src.badges[id] < out.badges[id]) out.badges[id] = src.badges[id]; }); });
        out.seen = Math.max((a && a.seen) || 1, (b && b.seen) || 1);
        [a, b].forEach(src => { Object.keys((src && src.path) || {}).forEach(L => { if (!out.path[L] || src.path[L] < out.path[L]) out.path[L] = src.path[L]; }); });
        out.init = 0; // goals / installments from the other copy are checked again (no EXP for what was already done)
        return out;
      }

      // ----- giving EXP (the only way EXP is added) -----
      let xpBusy = false;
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
        xpAfterAward(before, type, amt);
        return amt;
      }
      // (named xpAfterAward: the Excel export part already has an xpFinish)
      function xpAfterAward(before, type, amt) {
        if (xpBusy) return;
        xpBusy = true;
        let badges = [];
        try {
          xpCheckQuests();
          badges = xpCheckBadges();
        } finally { xpBusy = false; }
        xpQueue(xpLevelOf(before), amt, badges);
      }
      // saving and the screens run once after a burst of rewards (a batch of 20 lines = one save, one "+n EXP")
      var xpPend = null;
      function xpQueue(fromLevel, amt, badges) {
        if (!xpPend) { xpPend = { from: fromLevel, amount: 0, badges: [] }; setTimeout(xpFlush, 0); }
        xpPend.from = Math.min(xpPend.from, fromLevel);
        xpPend.amount += amt;
        (badges || []).forEach(id => { if (xpPend.badges.indexOf(id) === -1) xpPend.badges.push(id); });
      }
      function xpFlush() {
        const p = xpPend;
        xpPend = null;
        if (!p || xpLocked()) return;
        const x = xpState();
        const to = xpLevel();
        if (!x.path || typeof x.path !== 'object') x.path = {};
        for (let L = p.from + 1; L <= to; L++) if (!x.path[L]) x.path[L] = todayStr; // level path: the day each level was reached
        try { saveState(); } catch (e) {}
        if (typeof xpUiChanged === 'function') xpUiChanged({ amount: p.amount, from: p.from, to, badges: p.badges });
      }
      // first start with levels (or after a restore): goal milestones and installments already done count as reached,
      // with 0 EXP, so old progress is not given as a gift (everyone starts at Lv 1)
      function xpInitOnce() {
        if (xpLocked()) return;
        const x = xpState();
        if (x.init === 1) return;
        try {
          if (typeof getGoalsProgress === 'function') getGoalsProgress().forEach(g => {
            [25, 50, 75, 100].forEach(m => { const k = 'ms:' + xpGoalKey(g) + ':' + m; if (g.pct >= m && !xpHasKey(k)) xpPush('goalMs', k, 0, 'msi:' + g.id + ':' + m); });
          });
          (state.installments || []).forEach(i => { if (i && i.finishedDate) { const k = 'if:' + xpInstKey(i); if (!xpHasKey(k)) xpPush('instDone', k, 0, 'ifi:' + i.id); } });
        } catch (e) {}
        x.init = 1;
      }
      function xpInstKey(inst) { return String((inst && inst.title) || '').trim().toLowerCase().slice(0, 40) || String((inst && inst.id) || ''); }

      // ----- weekly quests (no penalty: not done = nothing happens) -----
      function xpQuests() {
        const x = xpState();
        const wk = xpWeekKey(todayStr);
        const days = new Set(x.ledger.filter(e => e.ty === 'daily' && e.d >= wk).map(e => e.d)).size;
        const backups = x.ledger.filter(e => e.ty === 'backup' && e.d >= wk).length;
        const review = x.ledger.some(e => e.ty === 'review' && e.d >= wk);
        return [
          { id: 1, icon: '✏️', th: 'จดรายการอย่างน้อย 4 วัน', en: 'Add entries on 4 days', now: Math.min(days, 4), goal: 4, done: days >= 4 },
          { id: 2, icon: '💾', th: 'สำรองข้อมูลอย่างน้อย 3 วัน', en: 'Back up on 3 days', now: Math.min(backups, 3), goal: 3, done: backups >= 3 },
          { id: 3, icon: '🔎', th: 'เปิดดูรายงานของสัปดาห์', en: 'Look at your weekly report', now: review ? 1 : 0, goal: 1, done: review }
        ];
      }
      function xpCheckQuests() {
        const wk = xpWeekKey(todayStr);
        const qs = xpQuests();
        qs.forEach(q => { if (q.done && !xpHasKey('q:' + wk + ':' + q.id)) xpPush('quest', 'q:' + wk + ':' + q.id, 0); });
        if (qs.every(q => q.done) && !xpHasKey('qc:' + wk)) {
          const x = xpState();
          const amt = Math.max(0, Math.min(XP_RULES.chest, XP_MAX_TOTAL - xpTotalOf(x)));
          xpPush('chest', 'qc:' + wk, amt);
          x.stats.chests++;
        }
      }
      // ----- badges -----
      function xpCheckBadges() {
        const x = xpState();
        const lv = xpLevelOf(xpTotalOf(x));
        const fresh = [];
        XP_BADGES.forEach(b => { if (!x.badges[b.id] && b.test(x.stats, lv)) { x.badges[b.id] = todayStr; fresh.push(b.id); } });
        return fresh;
      }

      // ----- the real activities (called from the places where the work is done; the screens never add EXP) -----
      // a new entry the user made (called when it is created, before it is stored)
      function xpOnEntry(tx) {
        if (xpLocked() || !tx || !tx.id) return;
        const x = xpState();
        if (tx.type !== 'transfer') {
          // the same entry (same day, amount and note) twice in the same minute (a double tap) counts once
          const ref = 'ed:' + todayStr + ':' + nowTimeStr() + ':' + tx.date + ':' + tx.type + ':' + tx.amount + ':' + String(tx.note || '').toLowerCase().slice(0, 30);
          if (xpHasRef(ref) || xpHasKey('e:' + tx.id)) return;
          x.stats.entries++;
          xpAward('entry', 'e:' + tx.id, { ref });
          if (xpAward('daily', 'd:' + todayStr) > 0) x.stats.days++;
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
        xpAward('goalProg', 'gp:' + xpGoalKey(g) + ':' + xpWeekKey(todayStr));
        xpCheckGoalMilestones();
      }
      function xpCheckGoalMilestones() {
        if (xpLocked() || typeof getGoalsProgress !== 'function') return;
        const x = xpState();
        getGoalsProgress().forEach(g => {
          [25, 50, 75, 100].forEach(m => {
            if (g.pct >= m && xpAward('goalMs', 'ms:' + xpGoalKey(g) + ':' + m, { amount: XP_MILESTONE[m], ref: 'msi:' + g.id + ':' + m }) > 0 && m === 100) x.stats.goalsDone++;
          });
        });
      }
      function xpOnGoalCreated(g) {
        if (xpLocked() || !g) return;
        if (xpAward('goalNew', 'gn:' + xpGoalKey(g), { ref: 'gni:' + g.id }) > 0) { xpState().stats.goals++; xpFinishStats(); }
      }
      function xpOnInstAdded(inst) {
        if (xpLocked() || !inst) return;
        if (xpAward('instNew', 'in:' + xpInstKey(inst), { ref: 'ini:' + inst.id }) > 0) { xpState().stats.insts++; xpFinishStats(); }
      }
      // paidBefore: payments made before a pay-off. Paying off with no payment made yet gives nothing
      // (otherwise: add an installment and pay it off at once, again and again)
      function xpOnInstDone(inst, paidBefore) {
        if (xpLocked() || !inst) return;
        if (paidBefore != null && !(paidBefore >= 1)) return;
        if (xpAward('instDone', 'if:' + xpInstKey(inst), { ref: 'ifi:' + inst.id }) > 0) { xpState().stats.instDone++; xpFinishStats(); }
      }
      // counters that changed after the award: badges again, and save (with the next flush)
      function xpFinishStats() {
        xpQueue(xpLevel(), 0, xpCheckBadges());
      }
      // the user typed / changed the budget amount (when the field is left)
      function xpOnBudgetCommit() {
        if (xpLocked()) return;
        const amt = Number(state.budget && state.budget.amount) || 0;
        if (amt <= 0) return;
        const x = xpState();
        const win = getBudgetDateWindow();
        if (xpAward('budget', 'bs:' + win.start) > 0) { x.stats.budgets++; x.lb = amt; xpFinishStats(); return; }
        if (amt !== x.lb) { x.lb = amt; xpAward('budgetAdj', 'ba:' + xpWeekKey(todayStr)); }
      }
      // the report of the cycle that just ended was opened (only if that cycle has entries)
      function xpOnPrevCycleReport() {
        if (xpLocked()) return;
        const win = getBudgetDateWindow();
        const prev = getBudgetDateWindow(addDaysStr(win.start, -1));
        if (!state.transactions.some(t => t.date >= prev.start && t.date <= prev.end)) return;
        xpAward('budgetSum', 'bsum:' + prev.start);
      }
      // a successful backup
      function xpOnBackup() {
        if (xpLocked()) return;
        const x = xpState();
        xpAward('backup1', 'b1');
        if (xpAward('backup', 'bk:' + todayStr) > 0) { x.stats.backups++; xpFinishStats(); }
      }
      // the user opened a screen
      function xpOnScreen(screenId) {
        if (xpLocked()) return;
        if (screenId === 'screen-list' || screenId === 'screen-reports') {
          if (xpAward('review', 'wr:' + xpWeekKey(todayStr)) > 0) { xpState().stats.reviews++; xpFinishStats(); }
        } else if (screenId === 'screen-plan') {
          if ((state.installments || []).some(i => !i.finishedDate)) xpAward('instRev', 'ir:' + todayStr.slice(0, 7));
        }
      }
      // for the tests and the screens
      window.JamXp = { required: xpRequired, levelOf: xpLevelOf, infoOf: xpInfoOf, at: XP_AT, maxTotal: XP_MAX_TOTAL, total: xpTotal, award: xpAward,
        sanitize: sanitizeXp, merge: xpMerge, weekKey: xpWeekKey, titleOf: xpTitleOf, badges: XP_BADGES, quests: xpQuests, rules: XP_RULES,
        onInstDone: xpOnInstDone, state: xpState };
