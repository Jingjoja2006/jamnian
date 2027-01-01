      // ---------- Data sanitising (protects the app from corrupt or hand-edited vault files) ----------
      // 1.70: names that every JavaScript object already has are never used as an id (a file could carry "__proto__")
      var RESERVED_IDS = new Set(['__proto__', 'constructor', 'prototype', 'hasOwnProperty', 'isPrototypeOf', 'propertyIsEnumerable',
        'toString', 'toLocaleString', 'valueOf', '__defineGetter__', '__defineSetter__', '__lookupGetter__', '__lookupSetter__']);
      function safeId(value, fallback) {
        let s = String(value == null ? '' : value).replace(/[^\w.\-]/g, '_').slice(0, 80);
        if (RESERVED_IDS.has(s)) s = 'x_' + s;
        return s || fallback;
      }

      function safeColor(value, fallback) {
        return /^#[0-9a-fA-F]{3,8}$/.test(String(value || '')) ? String(value) : fallback;
      }

      function toNumberOrNull(v) {
        if (typeof v === 'number') return Number.isFinite(v) ? v : null;
        if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
        return null;
      }

      function sanitizeGoals(list) {
        const seen = new Set();
        const out = [];
        (Array.isArray(list) ? list : []).forEach((g, i) => {
          if (!g || typeof g !== 'object') return;
          const name = String(g.name == null ? '' : g.name).trim().slice(0, 40);
          const target = toNumberOrNull(g.target);
          if (!name || target === null || target <= 0) return;
          if (out.some(x => x.name.toLowerCase() === name.toLowerCase())) return;
          let id = safeId(g.id, 'goal_imp_' + i);
          while (seen.has(id)) id += '_';
          seen.add(id);
          const keywords = Array.isArray(g.keywords)
            ? g.keywords.map(k => String(k == null ? '' : k).trim().slice(0, 30)).filter(k => k.length >= 2).slice(0, 10)
            : [];
          out.push({ id, name, target, keywords, start: isDateStr(g.start) ? g.start : '' });
        });
        return out.slice(0, 20);
      }

      // Data from before multi-goals had one goal (goalName/goalTarget/goalStart). Turn it into goals[0].
      function migrateSingleGoalToGoals() {
        const name = String(state.goalName || '').trim().slice(0, 40);
        const target = Number(state.goalTarget) || 0;
        if (name && target > 0 && state.goals.length === 0) {
          const start = isDateStr(state.goalStart) ? state.goalStart : '';
          const id = 'goal_legacy';
          state.goals.push({ id, name, target, keywords: [], start });
          state.transactions.forEach(t => {
            if (!t.goalId && normalizeCurrencyCode(t.currency) === 'THB' && isSavingsTx(t) && (!start || t.date >= start)) t.goalId = id;
          });
        }
        state.goalName = '';
        state.goalTarget = 0;
        state.goalStart = '';
      }

      // 2.0: the last rate used per currency pair for transfers between currencies ({ 'USD>THB': 35.2 }, at most 20)
      function sanitizeFxRates(raw) {
        const out = {};
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
        const keys = Object.keys(raw).filter(k => {
          const m = /^([A-Z]{3})>([A-Z]{3})$/.exec(k);
          const r = Number(raw[k]);
          return !!m && m[1] !== m[2] && isKnownCurrencyCode(m[1]) && isKnownCurrencyCode(m[2]) && typeof raw[k] === 'number' && Number.isFinite(r) && r >= 1e-6 && r <= 1e9;
        });
        keys.slice(-20).forEach(k => { out[k] = Math.round(raw[k] * 1e6) / 1e6; });
        return out;
      }

      function sanitizeTransactions(list) {
        const seen = new Set();
        const out = [];
        const rejected = [];
        list.forEach((t, i) => {
          if (!t || typeof t !== 'object') { rejected.push(t); return; }
          const amount = toNumberOrNull(t.amount);
          const date = typeof t.date === 'string' ? t.date.slice(0, 10) : '';
          if (amount === null || !isOkAmount(round2(amount)) || !isDateStr(date)) { rejected.push(t); return; }
          let id = safeId(t.id, 'tx_imp_' + i);
          while (seen.has(id)) id += '_';
          seen.add(id);
          const type = (t.type === 'income' || t.type === 'transfer') ? t.type : 'expense';
          const clean = {
            id,
            date,
            note: String(t.note == null ? '' : t.note).slice(0, 500),
            amount: round2(amount),
            tagId: String(t.tagId == null ? 'other' : t.tagId).slice(0, 80),
            tagName: String(t.tagName == null ? '' : t.tagName).slice(0, 100),
            tagColor: safeColor(t.tagColor, '#404040'),
            type,
            accountId: String(t.accountId == null ? '' : t.accountId).slice(0, 80),
            accountName: String(t.accountName == null ? '' : t.accountName).slice(0, 100),
            currency: normalizeCurrencyCode(t.currency)
          };
          if (type === 'transfer' || t.toAccountId) {
            clean.toAccountId = String(t.toAccountId == null ? '' : t.toAccountId).slice(0, 80);
            clean.toAccountName = String(t.toAccountName == null ? '' : t.toAccountName).slice(0, 100);
          }
          // 2.0: a transfer to a wallet of another currency: the amount that arrived (kept only when valid and the
          // currencies really differ; otherwise the transfer counts amount / currency on both sides as before)
          if (type === 'transfer' && t.toCurrency != null && t.toAmount != null) {
            const toAmt = toNumberOrNull(t.toAmount);
            const rawCur = String(t.toCurrency).trim().toUpperCase();
            const toCur = /^[A-Z]{3}$/.test(rawCur) && isKnownCurrencyCode(rawCur) ? rawCur : '';
            if (toCur && toAmt !== null && isOkAmount(round2(toAmt)) && toCur !== clean.currency) { clean.toAmount = round2(toAmt); clean.toCurrency = toCur; }
          }
          if (typeof t.goalId === 'string' && t.goalId.trim()) clean.goalId = t.goalId.trim().slice(0, 60);
          if (typeof t.installmentId === 'string' && t.installmentId.trim()) clean.installmentId = t.installmentId.trim().slice(0, 60);
          // 2.0: what a "จ่ายเงิน" payment changed on its installment, so deleting the entry can put it back
          if (clean.installmentId && t.instUndo && typeof t.instUndo === 'object' && typeof t.instUndo.after === 'string' && t.instUndo.after.length <= 80) {
            const before = sanitizeInstSnap(t.instUndo.before);
            if (before) clean.instUndo = { before, after: t.instUndo.after };
          }
          // 1.80: time of day (only valid values; a time wins over a period)
          if (typeof t.time === 'string' && TIME_RE.test(t.time)) clean.time = t.time;
          else if (t.period === 'm' || t.period === 'n' || t.period === 'e') clean.period = t.period;
          out.push(clean);
        });
        return { list: out, rejected };
      }

      function sanitizeTags(list) {
        const seen = new Set();
        const out = [];
        list.forEach((t, i) => {
          if (!t || typeof t !== 'object' || !String(t.name == null ? '' : t.name).trim()) return;
          let id = safeId(t.id, 'tag_imp_' + i);
          while (seen.has(id)) id += '_';
          seen.add(id);
          const clean = {
            id,
            name: String(t.name).trim().slice(0, 100),
            type: t.type === 'income' ? 'income' : 'expense',
            color: safeColor(t.color, '#C59B47'),
            keywords: Array.isArray(t.keywords) ? t.keywords.slice(0, 2000).map(k => String(k == null ? '' : k).trim().slice(0, 60)).filter(Boolean) : []
          };
          if (typeof t.inLiving === 'boolean') clean.inLiving = t.inLiving;
          // 2.0: optional budget per pay cycle (expense categories only, not savings)
          const bud = toNumberOrNull(t.budget);
          if (clean.type === 'expense' && clean.id !== 'savings' && bud !== null && bud > 0 && bud <= 999999999.99) clean.budget = Math.round(bud * 100) / 100;
          out.push(clean);
        });
        const otherIdx = out.findIndex(t => t.id === 'other');
        if (otherIdx === -1) {
          out.push({ id: 'other', name: 'อื่นๆ', type: 'expense', color: '#404040', keywords: [] });
        } else if (otherIdx !== out.length - 1) {
          out.push(out.splice(otherIdx, 1)[0]);
        }
        return out;
      }

      function sanitizeAccounts(list) {
        const seen = new Set();
        const out = [];
        list.forEach((a, i) => {
          if (!a || typeof a !== 'object') return;
          let id = safeId(a.id, 'acc_imp_' + i);
          while (seen.has(id)) id += '_';
          seen.add(id);
          out.push({
            id,
            name: String(a.name == null ? '' : a.name).trim().slice(0, 60) || ('บัญชี ' + (out.length + 1)),
            currency: normalizeCurrencyCode(a.currency),
            kind: ['hold', 'savings', 'invest', 'credit'].indexOf(a.kind) !== -1 ? a.kind : 'spend' // 2.0: account type
          });
          const acc = out[out.length - 1];
          // 2.0: money that was in the account before the first entry ("ยอดยกมา"; not income of any cycle)
          const op = Number(a.opening);
          if (Number.isFinite(op) && op !== 0) acc.opening = Math.round(Math.max(-1e12, Math.min(1e12, op)) * 100) / 100;
          // 2.0: credit card settings: limit (> 0, at most one entry's maximum), statement day and due day (1-31),
          // the wallet it is paid from (checked against the wallet list in hydrateParsedState)
          const lim = Number(a.limit);
          if (Number.isFinite(lim) && lim > 0 && lim <= 999999999.99) acc.limit = Math.round(lim * 100) / 100;
          const day = v => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 31 ? n : 0; };
          if (day(a.statementDay)) acc.statementDay = day(a.statementDay);
          if (day(a.dueDay)) acc.dueDay = day(a.dueDay);
          if (typeof a.payFrom === 'string' && a.payFrom && a.payFrom.length <= 80) acc.payFrom = a.payFrom;
          // 2.0: what the user types from the bank app when matching a card ('available' limit left | 'owed' amount)
          if (a.reconcileBy === 'available' || a.reconcileBy === 'owed') acc.reconcileBy = a.reconcileBy;
          // 2.0: automatic card payment on the due day (full amount owed), and the last due date already handled
          if (a.autoPay === true) acc.autoPay = true;
          if (isDateStr(a.lastAutoPay)) acc.lastAutoPay = a.lastAutoPay;
        });
        // a card's pay-from wallet must be another wallet that exists
        const ids = new Set(out.map(a => a.id));
        out.forEach(a => { if (a.payFrom && (a.payFrom === a.id || !ids.has(a.payFrom))) delete a.payFrom; });
        return out;
      }

      function sanitizeFavorites(list) {
        const out = [];
        list.forEach((f, i) => {
          if (!f || typeof f !== 'object') return;
          const amount = toNumberOrNull(f.amount);
          const title = String(f.title == null ? '' : f.title).trim().slice(0, 60);
          if (!title || amount === null || amount <= 0) return;
          out.push({ id: safeId(f.id, 'fav_imp_' + i), title, amount });
        });
        return out;
      }

      function sanitizeRecurring(list) {
        const out = [];
        list.forEach((r, i) => {
          if (!r || typeof r !== 'object') return;
          const amount = toNumberOrNull(r.amount);
          const title = String(r.title == null ? '' : r.title).trim().slice(0, 60);
          const day = parseInt(r.dayOfMonth, 10);
          if (!title || amount === null || amount <= 0 || !Number.isFinite(day)) return;
          out.push({
            id: safeId(r.id, 'rec_imp_' + i),
            type: r.type === 'income' ? 'income' : 'expense',
            title,
            amount,
            accountId: String(r.accountId == null ? '' : r.accountId).slice(0, 80),
            dayOfMonth: Math.min(Math.max(day, 1), 31),
            lastProcessedMonth: /^\d{4}-\d{2}$/.test(String(r.lastProcessedMonth || '')) ? r.lastProcessedMonth : '',
            startDate: isDateStr(r.startDate) ? r.startDate : ''
          });
        });
        return out;
      }

      function sanitizeInstallments(list) {
        const out = [];
        const seen = new Set();
        (Array.isArray(list) ? list : []).forEach((r, i) => {
          if (!r || typeof r !== 'object') return;
          const title = String(r.title == null ? '' : r.title).trim().slice(0, 40);
          const total = toNumberOrNull(r.total);
          const months = parseInt(r.months, 10);
          const day = parseInt(r.dayOfMonth, 10);
          if (!title || total === null || total <= 0 || !(months >= 1 && months <= 120) || !(day >= 1 && day <= 31)) return;
          let id = safeId(r.id, 'inst_imp_' + i);
          while (seen.has(id)) id += '_';
          seen.add(id);
          const paid = Math.min(Math.max(parseInt(r.paidCount, 10) || 0, 0), months);
          const item = {
            id, title, total: Math.round(total * 100) / 100, months, dayOfMonth: day,
            accountId: String(r.accountId == null ? '' : r.accountId),
            paidCount: paid,
            startDate: isDateStr(r.startDate) ? r.startDate : todayStr,
            lastProcessedMonth: /^\d{4}-\d{2}$/.test(String(r.lastProcessedMonth || '')) ? r.lastProcessedMonth : '',
            finishedDate: isDateStr(r.finishedDate) ? r.finishedDate : (paid >= months ? (isDateStr(r.startDate) ? r.startDate : todayStr) : ''),
            paidOff: r.paidOff === true
          };
          // 2.0: the credit card an installment is posted on (must be an existing card: checked in cleanInstallmentCards)
          if (typeof r.cardId === 'string' && r.cardId && r.cardId.length <= 80) item.cardId = r.cardId;
          Object.assign(item, sanitizeInstPlan(r, months, paid)); // 2.0: the plan after a "จ่ายเงิน" payment (see 07_installments.js)
          out.push(item);
        });
        return out.slice(0, 100);
      }

      // 2.0: the plan an installment follows after a part payment: schedule = the amounts of periods schedFrom+1 .. months
      // (so its length must be months - schedFrom and schedFrom <= paidCount), schedPer = the regular amount going forward,
      // basePer = the regular amount the installment started with. All four or none: anything off drops the plan and the
      // installment goes back to total / months (old data has none of these fields).
      window.sanitizeInstallments = sanitizeInstallments; window.sanitizeTransactions = sanitizeTransactions; // for the tests
      function sanitizeInstPlan(r, months, paid) {
        const okAmt = v => { const n = toNumberOrNull(v); return n !== null && round2(n) > 0 && round2(n) <= 999999999.99 ? round2(n) : null; };
        const from = Number(r && r.schedFrom);
        if (!r || !Array.isArray(r.schedule) || !Number.isInteger(from) || from < 0 || from > paid || r.schedule.length !== months - from || r.schedule.length < 1 || r.schedule.length > 120) return {};
        const sched = r.schedule.map(okAmt);
        const per = okAmt(r.schedPer), base = okAmt(r.basePer);
        if (sched.some(v => v === null) || per === null || base === null) return {};
        return { schedule: sched, schedFrom: from, schedPer: per, basePer: base };
      }
      // 2.0: the installment as it was before a payment (kept on that payment's entry as tx.instUndo.before)
      function sanitizeInstSnap(s) {
        if (!s || typeof s !== 'object') return null;
        const months = parseInt(s.months, 10), paid = parseInt(s.paidCount, 10);
        if (!(months >= 1 && months <= 120) || !(paid >= 0 && paid <= months)) return null;
        const snap = {
          paidCount: paid, months,
          lastProcessedMonth: /^\d{4}-\d{2}$/.test(String(s.lastProcessedMonth || '')) ? s.lastProcessedMonth : '',
          finishedDate: isDateStr(s.finishedDate) ? s.finishedDate : '',
          paidOff: s.paidOff === true
        };
        return Object.assign(snap, sanitizeInstPlan(s, months, paid));
      }

      // 2.0: money lent / borrowed (Plan → หนี้ยืม). At most 300 debts, 200 repayments each, amounts 0.01 - 999,999,999.99.
      // Repayments beyond the debt's amount are dropped; "settled" always follows from the numbers (left = 0).
      window.sanitizeDebts = sanitizeDebts; // for the tests
      function sanitizeDebts(list) {
        const out = [];
        const seen = new Set();
        (Array.isArray(list) ? list : []).forEach((r, i) => {
          if (!r || typeof r !== 'object') return;
          const person = String(r.person == null ? '' : r.person).replace(/\s+/g, ' ').trim().slice(0, 40);
          const amount = toNumberOrNull(r.amount);
          if (!person || amount === null || !(round2(amount) > 0) || round2(amount) > 999999999.99) return;
          if (r.dir !== 'lent' && r.dir !== 'borrowed') return;
          let id = safeId(r.id, 'debt_imp_' + i);
          while (seen.has(id)) id += '_';
          seen.add(id);
          const total = round2(amount);
          const payments = [];
          const pseen = new Set();
          let paid = 0;
          (Array.isArray(r.payments) ? r.payments : []).slice(0, 200).forEach((p, j) => {
            if (!p || typeof p !== 'object') return;
            const pa = toNumberOrNull(p.amount);
            if (pa === null || !(round2(pa) > 0) || round2(paid + round2(pa)) > total) return;
            let pid = safeId(p.id, 'pay_imp_' + j);
            while (pseen.has(pid)) pid += '_';
            pseen.add(pid);
            paid = round2(paid + round2(pa));
            payments.push({ id: pid, date: isDateStr(p.date) ? p.date : (isDateStr(r.date) ? r.date : todayStr), amount: round2(pa), txId: String(p.txId == null ? '' : p.txId).slice(0, 80) });
          });
          const date = isDateStr(r.date) ? r.date : todayStr;
          const settled = round2(total - paid) <= 0;
          const lastPay = payments.reduce((m, p) => (p.date > m ? p.date : m), date);
          out.push({
            id, person, dir: r.dir, amount: total, date,
            note: String(r.note == null ? '' : r.note).slice(0, 200),
            accountId: String(r.accountId == null ? '' : r.accountId).slice(0, 80),
            currency: normalizeCurrencyCode(r.currency),
            payments,
            txId: String(r.txId == null ? '' : r.txId).slice(0, 80),
            settledDate: settled ? (isDateStr(r.settledDate) ? r.settledDate : lastPay) : ''
          });
        });
        return out.slice(0, 300);
      }
      // a link to an entry that is gone (deleted in History, or removed by "delete old data") is dropped; the debt stays
      function cleanDebtLinks() {
        if (!Array.isArray(state.debts)) { state.debts = []; return; }
        const ids = new Set((state.transactions || []).map(t => t.id));
        state.debts.forEach(d => {
          if (d.txId && !ids.has(d.txId)) d.txId = '';
          (d.payments || []).forEach(p => { if (p.txId && !ids.has(p.txId)) p.txId = ''; });
        });
      }

      function sanitizeBudget(base, b) {
        const nb = Object.assign({}, base);
        const amount = toNumberOrNull(b.amount);
        if (amount !== null && amount >= 0) nb.amount = amount;
        const salary = toNumberOrNull(b.salaryAmount);
        if (salary !== null && salary >= 0) nb.salaryAmount = salary;
        const startDay = toNumberOrNull(b.startDay);
        if (startDay !== null) nb.startDay = Math.min(Math.max(Math.round(startDay), 1), 31);
        if (b.mode === 'cycleDay' || b.mode === 'customRange') nb.mode = b.mode;
        if (isDateStr(b.startDate)) nb.startDate = b.startDate;
        if (isDateStr(b.endDate)) nb.endDate = b.endDate;
        nb.weekendRollback = typeof b.weekendRollback === 'boolean' ? b.weekendRollback : true;
        if (typeof b.limitOn === 'boolean') nb.limitOn = b.limitOn; else delete nb.limitOn;
        nb.customHolidays = Array.isArray(b.customHolidays)
          ? b.customHolidays.filter(h => h && isDateStr(h.date)).slice(0, 500).map(h => ({ date: h.date, name: String(h.name == null ? '' : h.name).slice(0, 60) }))
          : [];
        nb.excludedHolidays = Array.isArray(b.excludedHolidays) ? b.excludedHolidays.filter(isDateStr) : [];
        return nb;
      }

      function hydrateParsedState(parsed) {
        if (!parsed || typeof parsed !== 'object') return;
        state.schemaVersion = (typeof parsed.schemaVersion === 'number') ? parsed.schemaVersion : 0;
        if (typeof parsed.savedAt === 'number') state.savedAt = parsed.savedAt;
        // 1.57: limits, so a hand-made or broken file cannot fill the phone (far above real use)
        const smallItem = x => { try { return JSON.stringify(x).length <= 2000; } catch (e) { return false; } };
        if (Array.isArray(parsed.quarantine)) state.quarantine = parsed.quarantine.slice(-200).filter(smallItem);
        if (Array.isArray(parsed.transactions)) {
          const res = sanitizeTransactions(parsed.transactions.slice(0, 100000));
          state.transactions = res.list;
          if (res.rejected.length > 0) {
            state.quarantine = (Array.isArray(state.quarantine) ? state.quarantine : []).concat(res.rejected.filter(smallItem)).slice(-200);
          }
        }
        if (Array.isArray(parsed.tags) && parsed.tags.length > 0) {
          const tags = sanitizeTags(parsed.tags.slice(0, 300));
          if (tags.length > 0) state.tags = tags;
        }
        if (Array.isArray(parsed.accounts) && parsed.accounts.length > 0) {
          const accounts = sanitizeAccounts(parsed.accounts.slice(0, 50));
          if (accounts.length > 0) state.accounts = accounts;
        }
        if (Array.isArray(parsed.favorites)) state.favorites = sanitizeFavorites(parsed.favorites.slice(0, 200));
        if (Array.isArray(parsed.recurring)) state.recurring = sanitizeRecurring(parsed.recurring.slice(0, 200));
        if (Array.isArray(parsed.readNotificationKeys)) {
          state.readNotificationKeys = parsed.readNotificationKeys.filter(k => typeof k === 'string').slice(-300);
        }
        if (parsed.budget && typeof parsed.budget === 'object') {
          state.budget = sanitizeBudget(state.budget, parsed.budget);
        }
        if (typeof parsed.lastRecurringProcessedMonth === 'string') {
          state.lastRecurringProcessedMonth = parsed.lastRecurringProcessedMonth;
        }
        // remembers that the salary prompt was already shown (or answered) for this cycle
        if (parsed.lastSalaryProcessedCycle === '' || isDateStr(parsed.lastSalaryProcessedCycle)) {
          state.lastSalaryProcessedCycle = parsed.lastSalaryProcessedCycle;
        }
        if (isDateStr(parsed.lastVaultExportDate)) {
          state.lastVaultExportDate = parsed.lastVaultExportDate;
        }
        if (typeof parsed.everExported === 'boolean') {
          state.everExported = parsed.everExported;
        }
        if (typeof parsed.unsavedChangesCount === 'number' && parsed.unsavedChangesCount >= 0) {
          state.unsavedChangesCount = parsed.unsavedChangesCount;
        }
        if (typeof parsed.vaultInitialized === 'boolean') {
          state.vaultInitialized = parsed.vaultInitialized;
        }
        if (typeof parsed.showFavorites === 'boolean') {
          state.showFavorites = parsed.showFavorites;
        }
        if (parsed.botHolidays && typeof parsed.botHolidays === 'object' && !Array.isArray(parsed.botHolidays)) {
          const clean = {};
          Object.keys(parsed.botHolidays).slice(0, 600).forEach(d => {
            if (isDateStr(d) && typeof parsed.botHolidays[d] === 'string') clean[d] = parsed.botHolidays[d].slice(0, 80);
          });
          state.botHolidays = clean;
          invalidateHolidayCache();
        }
        if (typeof parsed.botHolidaysSyncedAt === 'number') state.botHolidaysSyncedAt = parsed.botHolidaysSyncedAt;
        if (typeof parsed.botHolidaysLastAttempt === 'number') state.botHolidaysLastAttempt = parsed.botHolidaysLastAttempt;
        // 1.59: the custom holiday feed address is gone (the page's security policy only allows the default feed).
        // An old saved botHolidaysUrl is simply not read.
        if (typeof parsed.botHolidaysStatus === 'string') state.botHolidaysStatus = parsed.botHolidaysStatus.slice(0, 200);
        if (parsed.dailyAlertSeen && typeof parsed.dailyAlertSeen === 'object' && typeof parsed.dailyAlertSeen.date === 'string') {
          state.dailyAlertSeen = { date: parsed.dailyAlertSeen.date.slice(0, 10), level: [0, 80, 100].includes(parsed.dailyAlertSeen.level) ? parsed.dailyAlertSeen.level : 0 };
        }
        if (typeof parsed.botHolidaysFailSince === 'number' && parsed.botHolidaysFailSince >= 0) state.botHolidaysFailSince = parsed.botHolidaysFailSince;
        if (parsed.notifyPrefs && typeof parsed.notifyPrefs === 'object' && !Array.isArray(parsed.notifyPrefs)) {
          const prefs = {};
          ['budget', 'daily', 'pace', 'bills', 'summary', 'goal', 'uncategorized', 'backup', 'paycheck', 'holiday', 'holidaysoon', 'installment', 'catbudget', 'debt', 'carddue'].forEach(k => {
            if (typeof parsed.notifyPrefs[k] === 'boolean') prefs[k] = parsed.notifyPrefs[k];
          });
          state.notifyPrefs = prefs;
        }
        if (parsed.uiScale === 'normal' || parsed.uiScale === 'large' || parsed.uiScale === 'xlarge') state.uiScale = parsed.uiScale;
        if (parsed.dateEra === 'be' || parsed.dateEra === 'ce' || parsed.dateEra === 'en') state.dateEra = parsed.dateEra;
        state.lang = (parsed.lang === 'th' || parsed.lang === 'en') ? parsed.lang : 'th'; // older data had no English
        if (parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system') state.theme = parsed.theme;
        state.simpleMode = typeof parsed.simpleMode === 'boolean' ? parsed.simpleMode : false; // older data had no simple mode: keep the full screen
        state.xp = sanitizeXp(parsed.xp); // 2.0: level / EXP (old data has none: starts at level 1)
        // 2.0: the level row and the level-up pop-up are always on (old data may still say false: not used)
        state.levelsOn = true;
        state.celebrateOn = true;
        if (typeof parsed.cashflowCollapsed === 'boolean') state.cashflowCollapsed = parsed.cashflowCollapsed;
        if (typeof parsed.installmentsCollapsed === 'boolean') state.installmentsCollapsed = parsed.installmentsCollapsed;
        if (typeof parsed.pinHaptics === 'boolean') state.pinHaptics = parsed.pinHaptics;
        // 2.0: the quick "top up" transfer button (from a wallet to another, a set amount) and the money-style question
        state.topup = null;
        if (parsed.topup && typeof parsed.topup === 'object') {
          const amt = Number(parsed.topup.amount);
          const from = String(parsed.topup.from || '').slice(0, 80), to = String(parsed.topup.to || '').slice(0, 80);
          if (from && to && from !== to && Number.isFinite(amt) && amt > 0 && amt <= 1e9) state.topup = { from, to, amount: Math.round(amt * 100) / 100 };
        }
        state.moneyStyleAsked = parsed.moneyStyleAsked === true;
        // 2.0: the last round-off choice in "💳 ชำระบัตร" (pay what is above the nearest 10 / 100 / 1,000)
        state.cardPayRound = [10, 100, 1000].indexOf(Number(parsed.cardPayRound)) !== -1 ? Number(parsed.cardPayRound) : 100;
        // 2.0: the default wallet and the last salary wallet: ids of wallets that exist, else '' (= the first wallet)
        const walletIds = new Set((state.accounts || []).map(a => a.id));
        state.defaultAccountId = typeof parsed.defaultAccountId === 'string' && walletIds.has(parsed.defaultAccountId) ? parsed.defaultAccountId : '';
        state.salaryAccountId = typeof parsed.salaryAccountId === 'string' && walletIds.has(parsed.salaryAccountId) ? parsed.salaryAccountId : '';
        delete state.drive; // the cloud backup was removed (round 41): old backups may still carry its settings
        state.lastBackupAt = Number.isFinite(Number(parsed.lastBackupAt)) && Number(parsed.lastBackupAt) > 0 ? Number(parsed.lastBackupAt) : 0;
        if (typeof parsed.firstBackupTipShown === 'boolean') state.firstBackupTipShown = parsed.firstBackupTipShown;
        state.backupRemindDay = isDateStr(parsed.backupRemindDay) ? parsed.backupRemindDay : '';
        state.backupRemindDue = parsed.backupRemindDue === true;
        if (typeof parsed.lastBackupLocked === 'boolean') state.lastBackupLocked = parsed.lastBackupLocked; else delete state.lastBackupLocked;
        if (typeof parsed.installHelpHidden === 'boolean') state.installHelpHidden = parsed.installHelpHidden;
        state.installHelpHiddenOn = isDateStr(parsed.installHelpHiddenOn) ? parsed.installHelpHiddenOn : '';
        delete state.faceId; // Face ID was removed (round 40): old backups may still carry it
        if (typeof parsed.goalName === 'string') state.goalName = parsed.goalName.slice(0, 40);
        if (typeof parsed.goalTarget === 'number' && Number.isFinite(parsed.goalTarget) && parsed.goalTarget >= 0) state.goalTarget = parsed.goalTarget;
        if (typeof parsed.goalStart === 'string' && (parsed.goalStart === '' || isDateStr(parsed.goalStart))) state.goalStart = parsed.goalStart;
        state.goals = sanitizeGoals(parsed.goals);
        migrateSingleGoalToGoals();
        const goalIds = new Set(state.goals.map(g => g.id));
        state.transactions.forEach(t => { if (t.goalId && !goalIds.has(t.goalId)) delete t.goalId; });
        state.currencies = sanitizeCurrencies(parsed.currencies);
        if (typeof parsed.chartCurrency === 'string') state.chartCurrency = normalizeCurrencyCode(parsed.chartCurrency);
        state.fxRates = sanitizeFxRates(parsed.fxRates);
        ensureCurrenciesInUse();
        if (typeof parsed.privacyMode === 'boolean') state.privacyMode = parsed.privacyMode;
        state.installments = sanitizeInstallments(parsed.installments);
        cleanInstallmentCards(); // 2.0: a cardId must be an existing card; an old card installment moves to the new shape
        state.debts = sanitizeDebts(parsed.debts);
        cleanDebtLinks();
        state.planTabHintShown = parsed.planTabHintShown === true;
        if (parsed.profile && typeof parsed.profile === 'object' && typeof parsed.profile.name === 'string') state.profile = { name: parsed.profile.name.trim().slice(0, 40) };
        if (isDateStr(parsed.lastGreetDate)) state.lastGreetDate = parsed.lastGreetDate;
        // 1.52: pinRecovery (ID card + birthday) is no longer read: that way to reset the PIN was removed
      }

      // ---------- IndexedDB (secondary copy + safety snapshot) ----------
      function idbOpen(cb) {
        try {
          if (typeof indexedDB === 'undefined') { cb(null); return; }
          const req = indexedDB.open('jamnian_vault_db', 1);
          req.onupgradeneeded = function (e) {
            const db = e.target.result;
            if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
          };
          req.onsuccess = function (e) { cb(e.target.result); };
          req.onerror = function () { cb(null); };
          req.onblocked = function () { cb(null); };
        } catch (err) {
          cb(null);
        }
      }

      function idbPut(key, value) {
        idbOpen(function (db) {
          if (!db) return;
          try {
            const tx = db.transaction('kv', 'readwrite');
            tx.objectStore('kv').put(value, key);
            tx.oncomplete = function () { db.close(); };
            tx.onerror = function () { db.close(); };
            tx.onabort = function () { db.close(); };
          } catch (err) {
            try { db.close(); } catch (e) {}
          }
        });
      }

      function idbGet(key, cb) {
        idbOpen(function (db) {
          if (!db) { cb(null); return; }
          try {
            const req = db.transaction('kv', 'readonly').objectStore('kv').get(key);
            req.onsuccess = function () { db.close(); cb(req.result || null); };
            req.onerror = function () { db.close(); cb(null); };
          } catch (err) {
            try { db.close(); } catch (e) {}
            cb(null);
          }
        });
      }

      function writeIndexedDBMirror(payload) { idbPut('app_state', payload); }
      function readIndexedDBMirror(callback) { idbGet('app_state', callback); }

      // 1.52: encrypted data (PIN set) is kept aside until the PIN opens it; nothing is saved over it meanwhile
      try {
        const venv = JSON.parse(localStorage.getItem(VAULT_LS_KEY) || 'null');
        if (isVaultEnvelope(venv)) {
          vaultSealed = { local: venv, idb: null };
          vaultApplyUi(venv.ui);
        }
      } catch (e) {}
      try {
        const raw = vaultSealed ? null : localStorage.getItem(STORAGE_KEY);
        if (raw) {
          try { hydrateParsedState(JSON.parse(raw)); }
          catch (e) {
            // 2.0: data that cannot be read is kept as it was (a copy) before anything is saved over it
            try { localStorage.setItem('jamnian_v5_corrupt', raw); } catch (e2) {}
            throw e;
          }
        }
      } catch (e) {}

      applyUiPrefs();

      // While true, the IndexedDB copy is not overwritten (it is read first at startup, then synced).
      let idbBootDone = false;
      let storageFailureNotified = false;

      function saveState() {
        if (vaultSealed) return; // the saved data is still locked: never write the empty start-up state over it
        state.savedAt = Date.now();
        if (vaultKey) {
          vaultWriteState(() => {
            if (storageFailureNotified) return;
            storageFailureNotified = true;
            triggerToast('บันทึกในเครื่องไม่สำเร็จ (พื้นที่เต็ม) กรุณาสำรองข้อมูลตอนนี้', '⚠️');
          });
          updateSettingsSummaries();
          return;
        }
        let localOk = true;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {
          localOk = false;
        }
        if (idbBootDone) {
          try { writeIndexedDBMirror(JSON.parse(JSON.stringify(state))); } catch (e) {}
        }
        if (!localOk && !storageFailureNotified) {
          storageFailureNotified = true;
          triggerToast('บันทึกในเครื่องไม่สำเร็จ (พื้นที่เต็ม) กรุณาสำรองข้อมูลตอนนี้', '⚠️');
        } else if (localOk) {
          storageFailureNotified = false;
        }
        updateSettingsSummaries();
      }

      // ---------- Safety snapshot (removed in 1.65) ----------
      // The "undo" snapshot is gone: nothing is taken any more and an old one is deleted when the app starts.
      function takeSafetySnapshot() {}
      function convertSafetySnapshot() {}
      function purgeOldSafetySnapshot() {
        try { localStorage.removeItem(SNAPSHOT_KEY); } catch (e) {}
        try { idbPut('safety_snapshot', null); } catch (e) {}
      }
      try { localStorage.removeItem(SNAPSHOT_KEY); } catch (e) {}

      var dailyCheckPending = false;

      function markDataModified() {
        dailyCheckPending = true;
        state.unsavedChangesCount = (Number(state.unsavedChangesCount) || 0) + 1;
        saveState();
        if (typeof maybeFirstBackupTip === 'function') setTimeout(maybeFirstBackupTip, 1800); // after the "saved" message
      }

