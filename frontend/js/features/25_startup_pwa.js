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
        if (typeof renderPeriodChips === 'function') renderPeriodChips(); // 1.82: yesterday may now be today (or the other way)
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
      var DATA_ACTIONS = new Set(['acknowledgeAllNotifications', 'closeEditModal', 'closeFactoryResetModal', 'closeGoalPicker', 'closeManual',
        'closeNotificationCenterModal', 'closePaycheckPromptModal', 'closeSavingsPickerModal', 'closeWalletScreen', 'toggleAddAccountForm', 'deleteActiveTransaction', 'dismissVaultBanner',
        'openEditModal', 'openCsvImport', 'openLevelSheet', 'openManual', 'openNotificationCenterModal', 'openPaycheckPromptModal', 'openSettingsSection', 'triggerExportVaultJson',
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

      // ---------- 1.73: Settings → About: "ตรวจหาอัปเดต" / "อัปเดตตอนนี้" ----------
      // Normal case: the browser downloads the new version and it waits; the button installs it (the page reloads).
      // If no new version arrives although the website already has a newer one (a stuck copy), the button clears only
      // the app's own cached files and reloads from the website. The saved data (localStorage, IndexedDB) is never touched.
      var aboutUpdateState = { reg: null, busy: false, msg: '', waitingVersion: '' };
      // 1.84: the message is kept as Thai + English and picked when drawn, so a language change redraws it in the new language
      const aboutSay = (th, en) => ({ th, en });
      function aboutMsg() { const m = aboutUpdateState.msg; return m ? tr(m.th, m.en) : ''; }
      function renderAboutUpdate() {
        const box = document.getElementById('aboutUpdateBox');
        const text = document.getElementById('aboutUpdateText');
        const btn = document.getElementById('aboutUpdateBtn');
        if (!box || !text || !btn) return;
        const usable = 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');
        box.style.display = usable ? '' : 'none';
        if (!usable) return;
        const reg = aboutUpdateState.reg;
        const waiting = !!(reg && reg.waiting);
        if (aboutUpdateState.busy) {
          text.textContent = aboutMsg() || tr('กำลังตรวจหาเวอร์ชันใหม่…', 'Checking for a new version…');
          btn.textContent = tr('⏳ กรุณารอสักครู่', '⏳ Please wait');
          btn.disabled = true;
          return;
        }
        btn.disabled = false;
        if (waiting) {
          const v = aboutUpdateState.waitingVersion;
          text.textContent = v ? tr('⬆️ มีเวอร์ชันใหม่ ' + v + ' พร้อมติดตั้ง', '⬆️ Version ' + v + ' is ready to install') : tr('⬆️ มีเวอร์ชันใหม่พร้อมติดตั้ง', '⬆️ A new version is ready to install');
          btn.textContent = tr('⬆️ อัปเดตตอนนี้', '⬆️ Update now');
        } else {
          text.textContent = aboutMsg() || tr('แอปตรวจหาเวอร์ชันใหม่ให้เองทุกครั้งที่เปิด กดตรวจเองได้ถ้ายังไม่ขึ้นข้อความอัปเดต', 'The app checks for a new version each time it opens. Check here if no update message appeared');
          btn.textContent = tr('🔄 ตรวจหาอัปเดต', '🔄 Check for updates');
        }
      }
      // the live site's version number and build id (read from its sw.js); '' when it cannot be read
      async function liveAppInfo() {
        try {
          const res = await fetch('sw.js?check=' + Date.now(), { cache: 'no-store' });
          if (!res.ok) return { version: '', build: '' };
          const t = await res.text();
          return { version: (t.match(/const APP_VERSION = '(\d+\.\d+)'/) || [])[1] || '', build: (t.match(/const VERSION = '([0-9a-f]{6,64})'/) || [])[1] || '' };
        } catch (e) { return { version: '', build: '' }; }
      }
      async function liveAppVersion() { return (await liveAppInfo()).version; }
      // ask a service worker for { version, minSafe, build } (an old one answers without build, none answers in 0.8 s: {})
      function askWorkerInfo(worker) {
        return new Promise(resolve => {
          try {
            const ch = new MessageChannel();
            let done = false;
            ch.port1.onmessage = e => { if (done) return; done = true; resolve((e.data && typeof e.data === 'object') ? e.data : {}); };
            worker.postMessage({ type: 'VERSION' }, [ch.port2]);
            setTimeout(() => { if (!done) { done = true; resolve({}); } }, 800);
          } catch (e) { resolve({}); }
        });
      }
      const cleanBuildId = b => /^[0-9a-f]{6,64}$/.test(b || '') ? b : '';
      // 2.0: the same APP_VERSION can be two different builds. The build id of the worker that serves this page is kept in appBuildId.
      async function learnOwnBuild() {
        try {
          const c = navigator.serviceWorker && navigator.serviceWorker.controller;
          if (!c) return '';
          const info = await askWorkerInfo(c);
          appBuildId = cleanBuildId(info.build);
        } catch (e) {}
        return appBuildId;
      }
      // (for the tests: these only read, except setAppBuildId, which sets the build id the backup file carries)
      window.learnOwnBuild = learnOwnBuild;
      window.liveAppInfo = liveAppInfo;
      window.askWorkerInfo = askWorkerInfo;
      window.setAppBuildId = v => { appBuildId = cleanBuildId(v); };
      function versionIsLess(a, b) {
        const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
        for (let i = 0; i < Math.max(pa.length, pb.length); i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) < (pb[i] || 0); }
        return false;
      }
      // the stuck-copy repair: the app's cached files and its service worker go, the page loads fresh from the website
      async function forceFreshApp() {
        try { const keys = await caches.keys(); await Promise.all(keys.filter(k => k.startsWith('jamnian-')).map(k => caches.delete(k))); } catch (e) {}
        try { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.unregister())); } catch (e) {}
        location.reload();
      }
      async function checkForUpdateNow() {
        const st = aboutUpdateState;
        if (st.busy) return;
        if (st.reg && st.reg.waiting) { st.busy = true; st.msg = aboutSay('กำลังติดตั้ง…', 'Installing…'); renderAboutUpdate(); st.reg.waiting.postMessage({ type: 'SKIP_WAITING' }); return; }
        if (typeof navigator !== 'undefined' && navigator.onLine === false) { st.msg = aboutSay('⚠️ ไม่มีอินเทอร์เน็ต ต่อเน็ตแล้วลองอีกครั้ง', '⚠️ No internet. Connect and try again'); renderAboutUpdate(); return; }
        st.busy = true; st.msg = ''; renderAboutUpdate();
        try {
          if (st.reg) await st.reg.update().catch(() => {});
          // a new version may take a few seconds to download
          for (let i = 0; i < 20 && st.reg && !st.reg.waiting; i++) {
            if (!st.reg.installing && i > 3) break;
            await new Promise(r => setTimeout(r, 500));
          }
          if (st.reg && st.reg.waiting) {
            st.msg = aboutSay('กำลังติดตั้งเวอร์ชันใหม่…', 'Installing the new version…'); renderAboutUpdate();
            st.reg.waiting.postMessage({ type: 'SKIP_WAITING' }); // the page reloads when it takes over
            return;
          }
          const liveInfo = await liveAppInfo();
          const live = liveInfo.version;
          if (!live) { st.busy = false; st.msg = aboutSay('⚠️ ตรวจไม่ได้ ลองใหม่อีกครั้ง', '⚠️ Could not check. Try again'); renderAboutUpdate(); return; }
          // stuck copy: an older version number, or the same number but another build than the one this page is served by
          const hasController = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
          if (hasController) await learnOwnBuild();
          const otherBuild = hasController && !!liveInfo.build && appBuildId !== liveInfo.build;
          if (versionIsLess(APP_VERSION, live) || otherBuild) {
            const label = versionIsLess(APP_VERSION, live) ? live : live + ' (' + liveInfo.build.slice(0, 6) + ')';
            st.msg = aboutSay('กำลังโหลดเวอร์ชัน ' + label + ' ใหม่ทั้งหมด…', 'Loading version ' + label + ' fresh…'); renderAboutUpdate();
            await forceFreshApp();
            return;
          }
          st.busy = false; st.msg = aboutSay('✅ เป็นเวอร์ชันล่าสุดแล้ว (' + APP_VERSION + ')', '✅ You have the latest version (' + APP_VERSION + ')'); renderAboutUpdate();
        } catch (e) { st.busy = false; st.msg = aboutSay('⚠️ ตรวจไม่ได้ ลองใหม่อีกครั้ง', '⚠️ Could not check. Try again'); renderAboutUpdate(); }
      }
      (function wireAboutUpdate() {
        const btn = document.getElementById('aboutUpdateBtn');
        if (btn) btn.addEventListener('click', checkForUpdateNow);
        renderAboutUpdate();
      })();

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
            // 1.73: the message waits until the PIN screen is gone (shown under it, it was easy to miss), and it is
            // shown a moment after the start-up messages so they do not replace it. Settings → About also lists it.
            const show = v => {
              if (v) aboutUpdateState.waitingVersion = v;
              renderAboutUpdate();
              const tryShow = (left) => {
                if (typeof appLocked !== 'undefined' && appLocked && left > 0) { setTimeout(() => tryShow(left - 1), 2000); return; }
                triggerToast(v ? tr('มีเวอร์ชันใหม่ ' + v, 'New version ' + v) : 'มีเวอร์ชันใหม่ของแอป', '⬆️', { label: 'อัปเดต', duration: 20000, onClick: () => worker.postMessage({ type: 'SKIP_WAITING' }) });
              };
              setTimeout(() => tryShow(600), 2600);
            };
            // ask the new version for its number (older versions do not answer: then no number)
            try {
              const ch = new MessageChannel();
              let done = false;
              ch.port1.onmessage = e => {
                if (done) return;
                done = true;
                const v0 = e.data && /^\d+\.\d+$/.test(e.data.version || '') ? e.data.version : '';
                // 2.0: the same number can be a different build: then the message adds a short build id
                const b = cleanBuildId(e.data && e.data.build);
                const v = v0 && b && v0 === APP_VERSION ? v0 + ' (' + tr('อัปเดต ', 'update ') + b.slice(0, 6) + ')' : v0;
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
                show(v0 && (v0 !== APP_VERSION || b) ? v : '');
              };
              worker.postMessage({ type: 'VERSION' }, [ch.port2]);
              setTimeout(() => { if (!done) { done = true; show(''); } }, 800);
            } catch (e) { show(''); }
          };
          navigator.serviceWorker.register('sw.js').then(reg => {
            aboutUpdateState.reg = reg;
            renderAboutUpdate();
            learnOwnBuild();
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
      // 1.80: the app's block goes on in js/26_manual.js and is closed there
