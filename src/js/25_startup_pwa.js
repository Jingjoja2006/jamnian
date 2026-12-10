      // --- Day rollover: refresh "today" when the app stays open (e.g. HTML Keep) past midnight ---
      function refreshForNewDay() {
        const newToday = getLocalTodayStr();
        if (newToday === todayStr) return;
        const old = todayStr;
        todayStr = newToday;

        if (entryDateInput && (!entryDateInput.value || entryDateInput.value === old)) entryDateInput.value = newToday;
        if (statsEndDate && statsEndDate.value === old) statsEndDate.value = newToday;
        if (statsRangeKind) applyStatsRange(statsRangeKind, false);
        if (state.historySelectedDay === old) state.historySelectedDay = newToday;
        if (state.historySelectedMonth === old.slice(0, 7)) state.historySelectedMonth = newToday.slice(0, 7);
        if (state.historySelectedYear === old.slice(0, 4)) state.historySelectedYear = newToday.slice(0, 4);
        if (state.historyCustomEnd === old) state.historyCustomEnd = newToday;

        if (historyDayInput) historyDayInput.value = state.historySelectedDay || todayStr;
        if (historyMonthInput) historyMonthInput.value = state.historySelectedMonth || todayStr.slice(0, 7);
        if (historyCustomEnd) historyCustomEnd.value = state.historyCustomEnd || todayStr;
        if (historyYearInput) {
          const curY = parseInt(todayStr.slice(0, 4), 10);
          let yearOpts = '';
          for (let y = curY + 2; y >= curY - 4; y--) {
            yearOpts += `<option value="${y}" ${String(y) === state.historySelectedYear ? 'selected' : ''}>${yearLabelFull(y)}</option>`;
          }
          historyYearInput.innerHTML = yearOpts;
        }
        renderAll();
        maybeAutoSyncHolidays(); // 1.65: first moment of a new day
      }
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          refreshForNewDay();
          maybeAutoSyncHolidays();
        }
      });
      window.addEventListener('pageshow', refreshForNewDay);
      window.addEventListener('focus', refreshForNewDay);
      setInterval(refreshForNewDay, 60000);

      // ---------- Buttons without inline onclick (1.59) ----------
      // The page's Content-Security-Policy blocks inline event attributes, so a button says what it does with
      // data-action="functionName" (and optional data-arg="text"). One listener runs window[functionName](arg).
      // 1.70: only these functions can be started this way (never alert, eval or any other global)
      var DATA_ACTIONS = new Set(['acknowledgeAllNotifications', 'closeEditModal', 'closeFactoryResetModal', 'closeGoalPicker',
        'closeNotificationCenterModal', 'closePaycheckPromptModal', 'closeSavingsPickerModal', 'deleteActiveTransaction', 'dismissVaultBanner',
        'openEditModal', 'openNotificationCenterModal', 'openPaycheckPromptModal', 'openSettingsSection', 'triggerExportVaultJson',
        'triggerFactoryResetModal', 'triggerImportVaultJson']);
      document.addEventListener('click', e => {
        const el = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
        if (!el) return;
        const name = el.getAttribute('data-action');
        if (!DATA_ACTIONS.has(name)) return;
        const fn = window[name];
        if (typeof fn !== 'function') return;
        const arg = el.getAttribute('data-arg');
        if (arg === null) fn(); else fn(arg);
      });

      // ---------- Startup ----------
      // The IndexedDB copy is read first. It replaces the localStorage copy only if it is newer
      // (or if localStorage lost its data), so a stale copy can never overwrite fresh data.
      const loadedSavedAt = Number(state.savedAt) || 0;

      runStartupMigrations();
      showHistoryCycle(); // 1.67: the entry list starts on รายวัน (today)
      renderAll();
      setTimeout(maybeShowPlanTabHint, 2500);
      setTimeout(maybeGreetToday, 1200);
      updateChatPreview(false);

      try {
        if (navigator.storage && typeof navigator.storage.persist === 'function') {
          navigator.storage.persist().catch(function () {});
        }
      } catch (e) {}

      // ---------- Installable web app (PWA) ----------
      // Only on a https address (or localhost for testing). In HTML Keep or a local file nothing happens.
      // A new version waits until the user taps "Update", so nothing changes in the middle of typing.
      (function setupPwa() {
        try {
          if (!('serviceWorker' in navigator)) return;
          const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
          if (!secure) return;
          const hadController = !!navigator.serviceWorker.controller;
          let reloading = false;
          navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (!hadController || reloading) return; // first install: no reload needed
            reloading = true;
            location.reload();
          });
          // "1.9" < "1.10": compares the numbers, not the text
          const versionLess = (a, b) => {
            const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
            for (let i = 0; i < Math.max(pa.length, pb.length); i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) < (pb[i] || 0); }
            return false;
          };
          const offerUpdate = worker => {
            if (!worker || !hadController) return;
            const show = v => triggerToast(v ? tr('มีเวอร์ชันใหม่ ' + v, 'New version ' + v) : 'มีเวอร์ชันใหม่ของแอป', '⬆️', { label: 'อัปเดต', duration: 15000, onClick: () => worker.postMessage({ type: 'SKIP_WAITING' }) });
            // ask the new version for its number (older versions do not answer: then no number)
            try {
              const ch = new MessageChannel();
              let done = false;
              ch.port1.onmessage = e => {
                if (done) return;
                done = true;
                const v = e.data && /^\d+\.\d+$/.test(e.data.version || '') ? e.data.version : '';
                const minSafe = e.data && /^\d+\.\d+$/.test(e.data.minSafe || '') ? e.data.minSafe : '';
                // 1.57: the new version fixes a security problem in this one: update now, without waiting for a tap
                // (unless something is being typed: then the usual message, so nothing typed is lost)
                if (minSafe && versionLess(APP_VERSION, minSafe)) {
                  const typing = chatInput && chatInput.value.trim();
                  if (!typing) {
                    triggerToast(tr('กำลังอัปเดตความปลอดภัย…', 'Installing a security update…'), '🔒', { duration: 4000 });
                    worker.postMessage({ type: 'SKIP_WAITING' });
                    return;
                  }
                }
                show(v && v !== APP_VERSION ? v : '');
              };
              worker.postMessage({ type: 'VERSION' }, [ch.port2]);
              setTimeout(() => { if (!done) { done = true; show(''); } }, 800);
            } catch (e) { show(''); }
          };
          navigator.serviceWorker.register('sw.js').then(reg => {
            if (reg.waiting) offerUpdate(reg.waiting);
            reg.addEventListener('updatefound', () => {
              const nw = reg.installing;
              if (!nw) return;
              nw.addEventListener('statechange', () => { if (nw.state === 'installed') offerUpdate(nw); });
            });
            // look for a new version each time the app comes back to the screen
            document.addEventListener('visibilitychange', () => {
              if (document.visibilityState !== 'visible') return;
              if (reg.waiting) offerUpdate(reg.waiting); // closed the message last time: ask again
              reg.update().catch(() => {});
            });
          }).catch(() => {});
        } catch (e) {}
      })();

      function finishBoot(recovered) {
        if (idbBootDone) return;
        idbBootDone = true;

        if (recovered && typeof recovered === 'object' && !vaultSealed && !vaultKey && !vaultForgotten) {
          const recoveredIsNewer = (Number(recovered.savedAt) || 0) > loadedSavedAt;
          const localIsEmpty = state.transactions.length === 0;
          const recoveredHasData = Array.isArray(recovered.transactions) && recovered.transactions.length > 0;
          if (recoveredIsNewer || (localIsEmpty && recoveredHasData)) {
            hydrateParsedState(recovered);
            runStartupMigrations();
          }
        }
        migrateRecoveryIntoState();
        if (!document.getElementById('screen-list').classList.contains('active')) showHistoryCycle();

        saveState();
        syncFormControlsFromState();
        renderAll();
        updateChatPreview(false);
        purgeOldSafetySnapshot(); // 1.65: the "undo" snapshot was removed; delete an old one
        setTimeout(maybeAutoSyncHolidays, 1500);

        let isWizardDone = false;
        try {
          isWizardDone = localStorage.getItem(WIZARD_KEY) === 'true';
        } catch (e) {}

        // Data exists but the "wizard done" flag was lost (storage partly cleared): do not re-run the wizard over real data.
        // (1.52: data still locked by the PIN counts as real data too)
        if (!isWizardDone && (state.transactions.length > 0 || vaultSealed)) {
          isWizardDone = true;
          try { localStorage.setItem(WIZARD_KEY, 'true'); } catch (e) {}
        }

        if (!isWizardDone) {
          window.openSetupWizard();
        }
      }

      // 1.52: the encrypted IndexedDB copy is read first. It is opened with the PIN together with the localStorage copy
      // (the newer one wins); if localStorage lost everything, it alone brings the data back after the PIN.
      idbGet(VAULT_IDB_KEY, function (venv) {
        if (isVaultEnvelope(venv) && !vaultKey && !vaultForgotten) {
          if (vaultSealed) vaultSealed.idb = venv;
          else if (!state.transactions.length) {
            vaultSealed = { local: null, idb: venv };
            vaultApplyUi(venv.ui);
            applyUiPrefs();
            lockApp();
          }
        }
        readIndexedDBMirror(finishBoot);
      });
      setTimeout(function () { finishBoot(null); }, 4000);
    })();
