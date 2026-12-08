// Random-action stress test: performs many random UI actions and checks invariants after each one.
const { boot, sleep } = require('./harness');
const FILE = 'd:/JamNian/JamNian.html';
const SEEDS = (process.argv[2] || '1,2,3').split(',').map(Number);
const STEPS = parseInt(process.argv[3] || '250', 10);

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const NOTES = ['กาแฟ 65', 'ข้าว 50', 'เงินเดือน +35000', 'ออม 500', 'ค่าไฟ 1200', 'grab 3.5k', 'ซื้อทอง 5000', '+ โบนัส 2พัน', 'กาแฟ 65 เมื่อวาน', '7-11 กาแฟ 60', '50 USD ข้าว', '100 EUR ของฝาก', '', '   ', '+', '-5', '0', 'abc', '1e9', '99999999999999', '0.001 ขนม', 'ข้าว 12,345.67', '<img src=x onerror=alert(1)> 10', '"><script>1</script> 20', '😀 30', 'ก'.repeat(300) + ' 40', 'ข้าว 10\nกาแฟ 20\nไม่มีเลข', 'ข้าว 10\nออม 100\n#อาหาร 5', 'โอน 100', 'ค่าน้ำมัน 800', 'หมา 90', 'a'.repeat(50) + ' 1'];
const BAD_TEXT = /NaN|undefined|Infinity|\[object/;

(async () => {
  let totalFail = 0, totalSteps = 0;
  for (const seed of SEEDS) {
    const r = rng(seed);
    const pick = a => a[Math.floor(r() * a.length)];
    const int = n => Math.floor(r() * n);
    const { w, d, errors } = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true' }, beforeParse(win) {
      win.navigator.share = undefined;
    } });
    await sleep(500);
    const fire = (el, t) => el && el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
    const st = () => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
    const click = el => { if (el && !el.disabled) el.click(); };
    const setVal = (id, v) => { const el = d.getElementById(id); if (el) { el.value = v; fire(el, 'input'); fire(el, 'change'); } };
    const closeModals = () => {
      const ac = d.getElementById('actionConfirmModal'); if (ac && ac.style.display === 'flex') click(d.getElementById(r() < 0.5 ? 'actionConfirmOkBtn' : 'actionConfirmCancelBtn'));
      for (const id of ['editModal', 'savingsPickerModal', 'notificationCenterModal', 'paycheckPromptModal', 'resetConfirmModal']) { const m = d.getElementById(id); if (m) m.style.display = 'none'; }
      const wiz = d.getElementById('setupWizard'); if (wiz && wiz.style.display === 'flex' && r() < 0.7) w.closeSetupWizard();
    };
    const chat = text => { setVal('chatInput', text); fire(d.getElementById('chatEntryForm'), 'submit'); };

    const actions = {
      chat: () => chat(pick(NOTES)),
      batch: () => chat([pick(NOTES), pick(NOTES), pick(NOTES)].join('\n')),
      savingsPick: () => { const m = d.getElementById('savingsPickerModal'); if (m && m.style.display === 'flex') { const b = m.querySelector('[data-savings-acc-id]'); click(r() < 0.7 ? b : d.getElementById('savingsRecordWithoutTransferBtn')); } },
      fav: () => { setVal('newFavoriteTitle', pick(['กาแฟ', 'วิน', '<b>x</b>', 'ข้าว'])); setVal('newFavoriteAmount', pick(['30', '0', '-1', '12.5', 'x'])); fire(d.getElementById('addFavoriteForm'), 'submit'); click(d.querySelector('.favorite-action-btn')); },
      edit: () => {
        const s = st(); if (!s.transactions.length) return;
        const t = pick(s.transactions); w.openEditModal(t.id);
        setVal('editTxNote', pick(['แก้ไข', '', 'x'.repeat(40), '<i>1</i>']));
        setVal('editTxAmount', pick(['10', '0', '-5', 'abc', '1e3', '99999999', '0.005', '12.345']));
        setVal('editTxDate', pick(['2026-11-29', '', '2025-02-30', '2026-01-01']));
        const ty = d.getElementById('editTxType'); ty.value = pick(['income', 'expense', 'transfer']); fire(ty, 'change');
        const tag = d.getElementById('editTxTag'); if (tag.options.length) tag.value = tag.options[int(tag.options.length)].value;
        const ac = d.getElementById('editTxAccount'); if (ac.options.length) ac.value = ac.options[int(ac.options.length)].value;
        const to = d.getElementById('editTxToAccount'); if (to.options.length) to.value = to.options[int(to.options.length)].value;
        setVal('editTxCurrency', pick(['THB', 'USD', 'EUR', 'JPY']));
        fire(d.getElementById('editTxForm'), 'submit');
        const ac2 = d.getElementById('actionConfirmModal');
        if (ac2.style.display === 'flex') click(d.getElementById(r() < 0.8 ? 'actionConfirmOkBtn' : 'actionConfirmCancelBtn'));
        if (r() < 0.3) click(d.getElementById('toastActionBtn'));
      },
      del: () => { const s = st(); if (!s.transactions.length) return; w.openEditModal(pick(s.transactions).id); w.deleteActiveTransaction(); click(d.getElementById(r() < 0.8 ? 'actionConfirmOkBtn' : 'actionConfirmCancelBtn')); if (r() < 0.4) click(d.getElementById('toastActionBtn')); },
      undo: () => click(d.getElementById('toastActionBtn')),
      budget: () => { setVal('budgetAmountInput', pick(['0', '5000', '-3', 'abc', '12345.678', '100000'])); setVal('salaryAmountInput', pick(['0', '35000', 'x', '-1'])); setVal('budgetStartDay', pick(['1', '15', '29', '31', '0', '99', ''])); const m = d.getElementById('budgetCycleMode'); m.value = pick(['cycleDay', 'customRange']); fire(m, 'change'); const rb = d.getElementById('budgetWeekendRollbackInput'); rb.checked = r() < 0.5; fire(rb, 'change'); setVal('budgetStartDate', pick(['2026-11-01', '', '2026-12-31'])); setVal('budgetEndDate', pick(['2026-12-31', '', '2026-01-01'])); },
      period: () => { const b = pick([...d.querySelectorAll('.period-segment-btn')]); click(b); setVal('historyDayInput', pick(['2026-11-29', '', '2026-02-30'])); setVal('historyMonthInput', pick(['2026-11', '', '2025-01'])); setVal('historyCustomStart', pick(['2026-11-01', '', '2026-12-01'])); setVal('historyCustomEnd', pick(['2026-11-30', '', '2026-01-01'])); const y = d.getElementById('historyYearInput'); if (y && y.options.length) { y.value = y.options[int(y.options.length)].value; fire(y, 'change'); } },
      filter: () => { for (const id of ['filterTagSelect', 'filterAccountSelect', 'statsAccountSelect', 'chartCurrencySelect']) { const el = d.getElementById(id); if (el && el.options.length) { el.value = el.options[int(el.options.length)].value; fire(el, 'change'); } } setVal('transactionSearchInput', pick(['', 'กาแฟ', '<', '.*', '(']));  setVal('statsStartDate', pick(['2026-01-01', '2026-11-01', ''])); setVal('statsEndDate', pick(['2026-11-30', '2027-12-31', ''])); },
      tag: () => { if (r() < 0.6) { setVal('newTagName', pick(['สุขภาพ', 'x', '<b>t</b>', 'อาหาร'])); setVal('newTagKeywords', pick(['ยา, หมอ', '', ',,,', 'a,b'])); setVal('newTagType', pick(['expense', 'income'])); fire(d.getElementById('addTagForm'), 'submit'); } else { const b = d.querySelectorAll('[data-remove-tag]'); if (b.length) click(b[int(b.length)]); const t = d.querySelectorAll('[data-toggle-living]'); if (t.length) click(t[int(t.length)]); } },
      account: () => { if (r() < 0.6) { setVal('newAccountName', pick(['ออม', 'USD', '<x>', 'บัญชี 2'])); setVal('newAccountCurrency', pick(['THB', 'USD', 'EUR'])); fire(d.getElementById('addAccountForm'), 'submit'); } else { const b = d.querySelectorAll('[data-remove-account]'); if (b.length) click(b[int(b.length)]); } },
      recurring: () => { if (r() < 0.6) { setVal('newRecurringTitle', pick(['ค่าเน็ต', 'x'])); setVal('newRecurringAmount', pick(['599', '0', '-1'])); setVal('newRecurringDay', pick(['1', '15', '31', '0', '40'])); fire(d.getElementById('addRecurringForm'), 'submit'); } else { const b = d.querySelectorAll('[data-remove-rec]'); if (b.length) click(b[int(b.length)]); } },
      holiday: () => { if (r() < 0.6) { setVal('newHolidayDate', pick(['2026-12-01', '2027-01-04', ''])); setVal('newHolidayName', pick(['หยุดบริษัท', ''])); fire(d.getElementById('addCustomHolidayForm'), 'submit'); } else { const b = d.querySelectorAll('[data-remove-holiday]'); if (b.length) click(b[int(b.length)]); } },
      goal: () => { if (r() < 0.7) { setVal('goalNameInput', pick(['โทรศัพท์', '', '<b>g</b>'])); setVal('goalTargetInput', pick(['5000', '0', '-5', 'x', '1'])); setVal('goalKeywordsInput', pick(['', 'japan, โตเกียว', 'a,,'])); fire(d.getElementById('goalForm'), 'submit'); } else { const b = d.querySelectorAll(pick(['[data-goal-delete]', '[data-goal-edit]'])); if (b.length) { click(b[int(b.length)]); const okb = d.getElementById('actionConfirmOkBtn'); if (okb && r() < 0.7) click(okb); } } },
      goalchat: () => { const g = (JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || '{}').goals || [])[0]; setVal('chatInput', pick([(g ? g.name : 'ญี่ปุ่น') + ' 300', 'ออม 200', 'โทรศัพท์ 50', '+โทรศัพท์ 10'])); fire(d.getElementById('chatEntryForm'), 'submit'); const gp = d.querySelectorAll('[data-pick-goal]'); if (gp.length && r() < 0.6) click(gp[int(gp.length)]); else if (w.closeGoalPicker) w.closeGoalPicker(); if (w.closeSavingsPickerModal) w.closeSavingsPickerModal(); },
      currency: () => { if (r() < 0.6) { const sel = d.getElementById('newCurrencySelect'); if (sel && sel.options.length) { sel.value = sel.options[int(sel.options.length)].value; fire(sel, 'change'); } setVal('newCurrencyCustomCode', pick(['NZD', 'zzz', 'ab', 'SEK', ''])); fire(d.getElementById('addCurrencyForm'), 'submit'); } else { const b = d.querySelectorAll('[data-remove-currency]'); if (b.length) click(b[int(b.length)]); } setVal('chatInput', pick(['ราเมง 800 เยน', 'ข้าว 50 JPY', 'ของฝาก 20 €', 'php 500', 'กาแฟ ¥300'])); fire(d.getElementById('chatEntryForm'), 'submit'); click(d.getElementById('privacyToggleBtn')); },
      notify: () => { w.openNotificationCenterModal(); if (r() < 0.5) w.acknowledgeAllNotifications(); const m = d.querySelector('[data-n-mute]'); if (m && r() < 0.3) click(m); const a = d.querySelector('[data-n-act]'); if (a && r() < 0.4) click(a); const cbs = d.querySelectorAll('[data-notify-type]'); if (cbs.length && r() < 0.4) { const c = cbs[int(cbs.length)]; c.checked = r() < 0.5; fire(c, 'change'); } },
      screen: () => w.switchScreen(pick(['screen-chat', 'screen-list', 'screen-plan', 'screen-reports', 'screen-settings'])),
      accordion: () => { const ds = d.querySelectorAll('.screen details.settings-section'); if (ds.length) ds[int(ds.length)].open = r() < 0.7; },
      ui: () => { const b = pick([...d.querySelectorAll('.ui-scale-btn')]); click(b); const tg = d.getElementById('simpleModeToggle'); if (r() < 0.3) { tg.checked = !tg.checked; fire(tg, 'change'); } click(d.querySelector('#screen-settings .ui-scale-btn[data-scale="' + pick(['normal', 'large', 'xlarge']) + '"]')); },
      wizard: () => { w.openSetupWizard(); for (let i = 0; i < int(4); i++) click(d.getElementById(pick(['wizardNextBtn', 'wizardBackBtn']))); if (r() < 0.5) click(d.getElementById('wizardSkipBtn')); else if (r() < 0.5) { setVal('wizardSalaryInput', pick(['35000', '0', 'x'])); setVal('wizardBudgetInput', pick(['10000', '-1'])); setVal('wizardCycleDayInput', pick(['1', '29', '99'])); setVal('wizardAccountNameInput', pick(['หลัก', '', '<b>'])); setVal('wizardCurrencySelect', pick(['THB', 'USD'])); click(d.getElementById('wizardNextBtn')); } },
      exportJson: () => { w.triggerExportVaultJson(false); },
      exportExcel: () => { click(d.getElementById('exportExcelBtn')); click(d.querySelector('#xpModeBtns [data-xp-mode="' + pick(['month', 'year', 'cycle', 'custom']) + '"]')); setVal('xpStart', pick(['2000-01-01', '2026-11-01', '', '2026-12-31'])); setVal('xpEnd', pick(['2099-12-31', '2026-11-30', '', '2026-01-01'])); click(d.getElementById(r() < 0.8 ? 'xpOkBtn' : 'xpCancelBtn')); },
      importJson: () => {
        const payloads = [
          JSON.stringify(st()),
          JSON.stringify({ transactions: [{ id: 'z"><img src=x onerror=1>', date: '2026-11-29', note: '<b>x</b>', amount: 5, type: 'expense', tagId: 'food', tagName: 'f', tagColor: 'red;}', currency: 'EUR' }, { amount: 'x' }, null], tags: [{ name: '' }], budget: { amount: 'abc' } }),
          '{"transactions": "no"}', 'not json', '[]', JSON.stringify({ tags: [] })
        ];
        const fi = d.getElementById('jsonFileInput');
        Object.defineProperty(fi, 'files', { value: [new w.File([pick(payloads)], 'v.json')], configurable: true });
        fire(fi, 'change');
      },
      reset: () => { if (r() < 0.15) { w.triggerFactoryResetModal(); setVal('resetConfirmInput', 'ล้าง'); click(d.getElementById('resetConfirmBtn')); } },
      restoreSnap: () => { const b = d.getElementById('restoreSnapshotBtn'); if (b && b.style.display === 'block') { click(b); click(b); } },
      visibility: () => fire(d, 'visibilitychange'),
      holidaySync: () => click(d.getElementById('holidaySyncBtn'))
    };
    const names = Object.keys(actions);
    const weights = names.map(n => ({ chat: 12, batch: 4, edit: 5, del: 3, reset: 1, importJson: 2 }[n] || 2));
    const bag = names.flatMap((n, i) => Array(weights[i]).fill(n));

    let fails = 0;
    const history = [];
    for (let step = 0; step < STEPS; step++) {
      const name = pick(bag);
      history.push(name);
      try { actions[name](); } catch (e) { fails++; console.log(`seed ${seed} step ${step} action ${name}: THROWN ${e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e}`); }
      await sleep(3);
      if (r() < 0.25) closeModals();

      // ---- invariants ----
      const problems = [];
      if (errors.length) problems.push('runtime errors: ' + errors.splice(0).join(' || ').slice(0, 400));
      const s = st();
      if (!s) problems.push('state missing');
      else {
        const ids = new Set();
        for (const t of s.transactions) {
          if (!(typeof t.id === 'string' && /^[\w.\-]+$/.test(t.id))) problems.push('bad tx id ' + t.id);
          if (ids.has(t.id)) problems.push('duplicate tx id ' + t.id); ids.add(t.id);
          if (!/^\d{4}-\d{2}-\d{2}$/.test(t.date)) problems.push('bad date ' + t.date);
          if (!(Number.isFinite(t.amount) && t.amount > 0)) problems.push('bad amount ' + t.amount);
          if (!['income', 'expense', 'transfer'].includes(t.type)) problems.push('bad type ' + t.type);
          if (typeof t.note !== 'string' || typeof t.tagName !== 'string') problems.push('bad strings');
          if (!/^[A-Z]{3}$/.test(t.currency) || !(s.currencies || []).includes(t.currency)) problems.push('bad or switched-off currency ' + t.currency + ' / ' + JSON.stringify(s.currencies));
          if (t.type === 'transfer' && t.toAccountId) {
            const fa = s.accounts.find(a => a.id === t.accountId), ta = s.accounts.find(a => a.id === t.toAccountId);
            if (fa && ta && fa.currency !== ta.currency && t.id.indexOf('tx_imp') !== 0 && !/^z/.test(t.id)) problems.push('cross-currency transfer created ' + t.id);
          }
        }
        if (!Array.isArray(s.accounts) || s.accounts.length < 1) problems.push('no accounts');
        if (!s.tags.some(t => t.id === 'other')) problems.push('other tag missing');
        for (const k of ['amount', 'salaryAmount']) if (!(Number.isFinite(s.budget[k]) && s.budget[k] >= 0)) problems.push('bad budget ' + k + '=' + s.budget[k]);
        if (!(s.budget.startDay >= 1 && s.budget.startDay <= 31)) problems.push('bad startDay ' + s.budget.startDay);
        if (s.goalTarget !== undefined && !(Number.isFinite(s.goalTarget) && s.goalTarget >= 0)) problems.push('bad goal');
        if (!Array.isArray(s.goals) || s.goals.length > 20) problems.push('bad goals list');
        else {
          const gids = new Set(s.goals.map(g => g.id));
          if (gids.size !== s.goals.length) problems.push('duplicate goal id');
          for (const g of s.goals) if (!(g.name && Number.isFinite(g.target) && g.target > 0)) problems.push('bad goal entry ' + JSON.stringify(g));
          for (const t of s.transactions) if (t.goalId && !gids.has(t.goalId)) problems.push('dangling goalId ' + t.goalId);
          for (const t of s.transactions) if (t.goalId && t.tagId !== 'savings') problems.push('goalId on non-savings tx ' + t.tagId + ' ' + t.type);
        }
      }
      const clone = d.getElementById('main-scroll').cloneNode(true);
      clone.querySelectorAll('script,style,textarea,input,select').forEach(e => e.remove());
      const text = clone.textContent;
      const bad = text.match(BAD_TEXT);
      if (bad) { const i = text.indexOf(bad[0]); problems.push('bad text "' + text.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, ' ') + '"'); }
      if (d.querySelector('img[src="x"], [onerror], script[src=""], b[data-x]')) problems.push('HTML injection element present');
      // amounts are masked as ฿••••• while "hide amounts" is on
      // "spent / budget" with a lifestyle budget limit, or just the money left when there is no limit (1.46)
      if (!/^(?:฿(?:[\d,]+\.\d{2}|•••••) \/ ฿(?:[\d,]+\.\d{2}|•••••)|-?฿(?:[\d,]+\.\d{2}|•••••))$/.test(d.getElementById('budgetStatusText').textContent.trim())) problems.push('budget status format: ' + d.getElementById('budgetStatusText').textContent);

      if (problems.length) {
        fails++;
        console.log(`seed ${seed} step ${step} after "${name}" (recent: ${history.slice(-6).join(',')}):\n   - ` + problems.slice(0, 5).join('\n   - '));
        if (fails > 12) break;
      }
    }
    totalFail += fails; totalSteps += STEPS;
    console.log(`seed ${seed}: ${STEPS} steps, ${fails} problems, ${st() ? st().transactions.length : 0} transactions at the end`);
  }
  console.log(`\nfuzz finished: ${totalSteps} steps, ${totalFail} problems`);
  process.exit(totalFail ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
