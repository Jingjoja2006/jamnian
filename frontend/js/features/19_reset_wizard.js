      // Factory Reset Modal
      const resetConfirmModal = document.getElementById('resetConfirmModal');
      const resetConfirmInput = document.getElementById('resetConfirmInput');
      const resetConfirmBtn = document.getElementById('resetConfirmBtn');

      window.triggerFactoryResetModal = function() {
        if (!resetConfirmModal || !resetConfirmInput || !resetConfirmBtn) return;
        resetConfirmInput.value = '';
        resetConfirmBtn.disabled = true;
        resetConfirmBtn.className = "w-1/2 bg-neutral-200 text-neutral-500 font-bold py-2.5 rounded-xl text-xs transition cursor-not-allowed opacity-60";
        resetConfirmModal.style.display = 'flex';
        setTimeout(() => resetConfirmInput.focus(), 50);
      };

      window.closeFactoryResetModal = function() {
        if (resetConfirmModal) resetConfirmModal.style.display = 'none';
      };

      if (resetConfirmInput && resetConfirmBtn) {
        resetConfirmInput.addEventListener('input', () => {
          const val = resetConfirmInput.value.trim().toLowerCase();
          const isMatched = (val === 'yes' || val === 'ตกลง' || val === 'ใช่' || val === 'ล้าง');
          resetConfirmBtn.disabled = !isMatched;
          if (isMatched) {
            resetConfirmBtn.className = "w-1/2 bg-rose-600 hover:bg-rose-700 text-white font-bold py-2.5 rounded-xl text-xs transition cursor-pointer";
          } else {
            resetConfirmBtn.className = "w-1/2 bg-neutral-200 text-neutral-500 font-bold py-2.5 rounded-xl text-xs transition cursor-not-allowed opacity-60";
          }
        });

        resetConfirmBtn.addEventListener('click', () => {
          writePinRecord(null);
          vaultForget();
          purgeOldSafetySnapshot();
          try {
            localStorage.removeItem('jamnian_pin_v1');
            localStorage.removeItem('jamnian_pin_recovery_v1');
            localStorage.removeItem(WIZARD_KEY);
          } catch (e) {}

          state = createFreshDefaultState();
          syncFormControlsFromState();
          saveState();
          closeFactoryResetModal();
          renderAll();
          switchScreen('screen-chat');
          window.openSetupWizard();
          triggerToast('ล้างข้อมูลทั้งหมดเรียบร้อย', '🧹');
        });
      }

      // Wizard Setup
      let currentStep = 1;
      function setWizardStep(step) {
        currentStep = step;
        document.querySelectorAll('.wizard-step').forEach(el => el.classList.add('hidden'));
        const activeStepEl = document.querySelector(`.wizard-step[data-step="${step}"]`);
        if (activeStepEl) activeStepEl.classList.remove('hidden');

        const backBtn = document.getElementById('wizardBackBtn');
        const nextBtn = document.getElementById('wizardNextBtn');
        const skipBtn = document.getElementById('wizardSkipBtn');

        if (backBtn) backBtn.style.display = step > 1 ? 'inline-flex' : 'none';

        if (nextBtn) {
          if (step === 1) {
            nextBtn.style.display = 'none';
          } else {
            nextBtn.style.display = 'inline-flex';
            nextBtn.textContent = step === 2 ? tr('เริ่มใช้งาน JamNian', 'Start using JamNian') : tr('ถัดไป', 'Next');
          }
        }

        if (skipBtn) {
          skipBtn.style.display = step === 1 ? 'inline-flex' : 'none';
        }

        document.querySelectorAll('.indicator-dot').forEach((dot, idx) => {
          dot.className = (idx + 1 === step)
            ? 'w-5 h-1.5 rounded-full bg-gold inline-block indicator-dot'
            : 'w-1.5 h-1.5 rounded-full bg-neutral-200 inline-block indicator-dot';
        });
      }

      function populateWizardFieldsFromState() {
        const accInput = document.getElementById('wizardAccountNameInput');
        const currSelect = document.getElementById('wizardCurrencySelect');
        const budgetInput = document.getElementById('wizardBudgetInput');
        const cycleInput = document.getElementById('wizardCycleDayInput');
        const salaryInput = document.getElementById('wizardSalaryInput');
        const primaryAcc = state.accounts[0] || { name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' };

        // First run: empty fields. Running the setup again later: show the values currently in use.
        let configured = state.vaultInitialized === true || state.transactions.length > 0;
        try { if (localStorage.getItem(WIZARD_KEY) === 'true') configured = true; } catch (e) {}
        if (accInput) accInput.value = (configured && primaryAcc.name) ? primaryAcc.name : '';
        const nameInput = document.getElementById('wizardNameInput');
        if (nameInput) nameInput.value = profileName();
        if (currSelect) currSelect.value = normalizeCurrencyCode(primaryAcc.currency || 'THB');
        if (budgetInput) budgetInput.value = state.budget.amount > 0 ? state.budget.amount : '';
        const budgetToggle = document.getElementById('wizardBudgetToggle');
        if (budgetToggle) budgetToggle.checked = budgetLimited();
        syncWizardBudgetBox();
        const nameErr = document.getElementById('wizardNameError');
        if (nameErr) nameErr.style.display = 'none';
        if (cycleInput) cycleInput.value = configured && state.budget.startDay ? state.budget.startDay : '';
        if (salaryInput) salaryInput.value = state.budget.salaryAmount > 0 ? state.budget.salaryAmount : '';
      }

      // 1.47: the lifestyle budget box can only be typed in when "จำกัดงบไลฟ์สไตล์" is on
      function syncWizardBudgetBox() {
        const tg = document.getElementById('wizardBudgetToggle');
        const box = document.getElementById('wizardBudgetInput');
        const hint = document.getElementById('wizardBudgetHint');
        if (!tg || !box) return;
        box.disabled = !tg.checked;
        box.placeholder = tg.checked ? tr('เช่น 8000', 'e.g. 8000') : tr('เปิด "จำกัดงบไลฟ์สไตล์" ก่อน', 'Switch on "Limit lifestyle budget" first');
        if (hint) hint.textContent = tg.checked ? tr('จำกัดงบไลฟ์สไตล์ตามที่ตั้งไว้', 'Lifestyle spending is limited to your budget') : tr('ไม่จำกัด: ใช้เงินเดือนที่เหลือหลังหักบิลและเงินออม', 'No limit: use the salary left after bills and savings');
      }
      (function wireWizardBudget() {
        const tg = document.getElementById('wizardBudgetToggle');
        if (!tg) return;
        tg.addEventListener('change', () => {
          syncWizardBudgetBox();
          if (tg.checked) { try { document.getElementById('wizardBudgetInput').focus(); } catch (e) {} }
        });
        const nameIn = document.getElementById('wizardNameInput');
        if (nameIn) nameIn.addEventListener('input', () => { const er = document.getElementById('wizardNameError'); if (er && nameIn.value.trim()) er.style.display = 'none'; });
      })();
      // 1.47: a name is required to finish the setup
      function wizardNameOk() {
        const nameIn = document.getElementById('wizardNameInput');
        const er = document.getElementById('wizardNameError');
        const okName = !!(nameIn && nameIn.value.trim());
        if (er) er.style.display = okName ? 'none' : 'block';
        if (!okName && nameIn) { try { nameIn.focus(); nameIn.scrollIntoView({ block: 'center' }); } catch (e) {} }
        const status = document.getElementById('wizardVaultStatusText');
        if (status && !okName) status.textContent = tr('ใส่ชื่อของคุณก่อน', 'Type your name first');
        return okName;
      }

      function applyWizardInitialSetup() {
        const accInput = document.getElementById('wizardAccountNameInput');
        const currSelect = document.getElementById('wizardCurrencySelect');
        const budgetInput = document.getElementById('wizardBudgetInput');
        const cycleInput = document.getElementById('wizardCycleDayInput');
        const salaryInput = document.getElementById('wizardSalaryInput');

        const accName = (accInput && accInput.value.trim()) ? accInput.value.trim() : '💵 บัญชีหลัก (เงินสด)';
        const wizName = document.getElementById('wizardNameInput');
        if (wizName) state.profile = { name: wizName.value.trim().slice(0, 40) };
        const accCurr = currSelect ? normalizeCurrencyCode(currSelect.value) : 'THB';
        const budgetToggle = document.getElementById('wizardBudgetToggle');
        const limitOn = budgetToggle ? budgetToggle.checked : true;
        // off: the amount typed earlier is kept (it comes back when the limit is switched on in Settings)
        const budgetVal = !limitOn ? Math.max(0, Number(state.budget.amount) || 0) : (budgetInput ? Math.max(0, parseFloat(budgetInput.value) || 0) : 0);
        state.budget.limitOn = limitOn;
        const cycleDayVal = cycleInput ? Math.min(Math.max(parseInt(cycleInput.value, 10) || 1, 1), 31) : 1;
        const salaryVal = salaryInput ? Math.max(0, parseFloat(salaryInput.value) || 0) : 0;

        if (state.accounts.length === 0) {
          state.accounts = [{ id: 'main', name: accName, currency: accCurr }];
        } else {
          const primary = state.accounts[0];
          primary.name = accName;
          // Changing the currency of a wallet that already has entries would make them inconsistent
          if (state.transactions.length === 0) primary.currency = accCurr;
          state.transactions.forEach(t => {
            if (t.accountId === primary.id) t.accountName = accName;
            if (t.toAccountId === primary.id) t.toAccountName = accName;
          });
        }

        state.budget.amount = budgetVal;
        state.budget.salaryAmount = salaryVal;
        state.budget.startDay = cycleDayVal;
        state.chartCurrency = state.accounts[0].currency;
        // 2.0: a budget set in the welcome steps counts like one set in Settings (EXP for the cycle + the first-time reward)
        if (limitOn && budgetVal > 0 && typeof xpOnBudgetCommit === 'function') { try { xpOnBudgetCommit(); } catch (e) {} }

        const windowInfo = getBudgetDateWindow();
        if (salaryVal > 0 && windowInfo && windowInfo.start) {
          const primaryAcc = state.accounts[0];
          const salaryTag = state.tags.find(t => t.id === 'salary') || {
            id: 'salary',
            name: 'เงินเดือนและรายรับ',
            color: '#059669',
            type: 'income'
          };

          const hasSalaryThisCycle = state.transactions.some(t =>
            t.type === 'income' && !isDebtTx(t) && t.date >= windowInfo.start && t.date <= windowInfo.end && t.note.includes('เงินเดือน')
          );

          const initialSalaryTx = hasSalaryThisCycle ? null : {
            id: 'tx_sal_init_' + Date.now(),
            date: windowInfo.start,
            note: `💰 เงินเดือนเข้าบัญชีหลัก [รอบ ${fmtDateShort(windowInfo.start)}]`,
            amount: salaryVal,
            tagId: salaryTag.id,
            tagName: salaryTag.name,
            tagColor: salaryTag.color,
            type: 'income',
            accountId: primaryAcc.id,
            accountName: primaryAcc.name,
            currency: primaryAcc.currency || 'THB'
          };
          if (initialSalaryTx) state.transactions.unshift(initialSalaryTx);
          state.lastSalaryProcessedCycle = windowInfo.start;
        }

        syncFormControlsFromState();
        saveState();
        renderAll();
        return true;
      }

      const wizardCreateVaultBtn = document.getElementById('wizardCreateVaultBtn');
      if (wizardCreateVaultBtn) {
        wizardCreateVaultBtn.addEventListener('click', async () => {
          if (!wizardNameOk()) return;
          applyWizardInitialSetup();
          try {
            await window.triggerExportVaultJson(true);
          } catch (err) {
            console.warn('Vault export error:', err);
          }
          setTimeout(() => {
            setWizardStep(2);
          }, 350);
        });
      }

      const wizardRestoreVaultBtn = document.getElementById('wizardRestoreVaultBtn');
      if (wizardRestoreVaultBtn) {
        wizardRestoreVaultBtn.addEventListener('click', () => {
          window.triggerImportVaultJson();
        });
      }

      const wizardNext = document.getElementById('wizardNextBtn');
      if (wizardNext) {
        wizardNext.addEventListener('click', () => {
          if (currentStep === 1) {
            if (!wizardNameOk()) return;
            applyWizardInitialSetup();
            setWizardStep(2);
          } else if (currentStep < 2) {
            setWizardStep(currentStep + 1);
          } else {
            closeSetupWizard();
          }
        });
      }

      const wizardBack = document.getElementById('wizardBackBtn');
      if (wizardBack) {
        wizardBack.addEventListener('click', () => {
          if (currentStep > 1) setWizardStep(currentStep - 1);
        });
      }

      // 1.48: no "ข้าม" (skip) button: the name is required, so the setup is either filled in or a backup is restored

      window.openSetupWizard = function() {
        const wizard = document.getElementById('setupWizard');
        if (wizard) {
          populateWizardFieldsFromState();
          wizard.style.display = 'flex';
          setWizardStep(1);
        }
      };

      window.closeSetupWizard = function() {
        const wizard = document.getElementById('setupWizard');
        if (wizard) wizard.style.display = 'none';
        try {
          localStorage.setItem(WIZARD_KEY, 'true');
        } catch (e) {}
      };

      window.dismissVaultBanner = function() {
        state.vaultInitialized = true;
        saveState();
        renderBudgetSection();
      };

      const openWizard = document.getElementById('openWizardBtn');
      if (openWizard) {
        openWizard.addEventListener('click', () => {
          window.openSetupWizard();
        });
      }

