      // --- 🔒 PRIVACY: hide all amounts, PIN lock ---
      // The PIN is kept in its own storage key (not in the app data, plus an IndexedDB copy), so it is never written
      // into a backup file and restoring a backup never changes or removes it. It hides the app from people who pick up the phone;
      // it does not encrypt the data.
      const PIN_KEY = 'jamnian_pin_v1';
      let appLocked = false;
      let pinEntry = '';
      let pinPurpose = 'unlock'; // 'unlock' = open the app, 'reveal' = show amounts again
      // 1.57: wrong tries are kept in storage, so closing and reopening the app does not reset them.
      // Every 5 wrong tries in a row: wait 30 s, then 1, 2, 4 ... minutes (at most 30). A right PIN clears it.
      const PIN_TRIES_KEY = 'jamnian_pin_tries_v1';
      let pinFailCount = 0;
      let pinBlockedUntil = 0;
      let pinFailTotal = 0;
      try {
        const t = JSON.parse(localStorage.getItem(PIN_TRIES_KEY) || 'null');
        if (t && typeof t === 'object') {
          pinFailTotal = Math.max(0, Math.min(10000, Number(t.n) || 0));
          pinFailCount = pinFailTotal % 5;
          pinBlockedUntil = Math.min(Number(t.until) || 0, Date.now() + 30 * 60000);
        }
      } catch (e) {}
      function savePinTries() {
        try {
          if (!pinFailTotal && !pinBlockedUntil) localStorage.removeItem(PIN_TRIES_KEY);
          else localStorage.setItem(PIN_TRIES_KEY, JSON.stringify({ n: pinFailTotal, until: pinBlockedUntil }));
        } catch (e) {}
      }
      function pinWaitText(ms) {
        const s = Math.ceil(ms / 1000);
        return s >= 90 ? tr(Math.ceil(s / 60) + ' นาที', Math.ceil(s / 60) + ' min') : tr(s + ' วินาที', s + ' s');
      }
      // 1.70: while the PIN keys wait, the time left counts down every second
      let pinWaitTimer = null;
      function pinWaitTick() {
        const err = document.getElementById('pinLockError');
        const left = pinBlockedUntil - Date.now();
        if (!appLocked || left <= 0) {
          clearInterval(pinWaitTimer); pinWaitTimer = null;
          if (err && appLocked && /รอ |Wait /.test(err.textContent)) err.textContent = tr('ลองใส่ PIN ใหม่ได้แล้ว', 'You can try the PIN again');
          return;
        }
        if (err) err.textContent = tr('ใส่ผิดหลายครั้ง รอ ', 'Too many wrong tries. Wait ') + pinWaitText(left);
      }
      function startPinWaitCountdown() {
        if (pinBlockedUntil <= Date.now()) return;
        pinWaitTick();
        if (!pinWaitTimer) pinWaitTimer = setInterval(pinWaitTick, 1000);
      }
      // 1.70: another open tab of the app shares the same count, so two tabs do not give twice the tries
      window.addEventListener('storage', e => {
        if (e.key !== PIN_TRIES_KEY) return;
        try {
          const t = JSON.parse(e.newValue || 'null');
          pinFailTotal = t && typeof t === 'object' ? Math.max(0, Math.min(10000, Number(t.n) || 0)) : 0;
          pinFailCount = pinFailTotal % 5;
          pinBlockedUntil = t && typeof t === 'object' ? Math.min(Number(t.until) || 0, Date.now() + 30 * 60000) : 0;
          if (appLocked) startPinWaitCountdown();
        } catch (err) {}
      });

      function sha256Hex(ascii) {
        // compact SHA-256 (works without crypto.subtle, which some HTML viewers do not offer)
        const rightRotate = (v, a) => (v >>> a) | (v << (32 - a));
        const maxWord = Math.pow(2, 32);
        let result = '';
        const words = [];
        const asciiBitLength = ascii.length * 8;
        const hash = [], k = [];
        let primeCounter = 0;
        const isComposite = {};
        for (let candidate = 2; primeCounter < 64; candidate++) {
          if (!isComposite[candidate]) {
            for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
            hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
            k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
          }
        }
        ascii += '\x80';
        while (ascii.length % 64 - 56) ascii += '\x00';
        for (let i = 0; i < ascii.length; i++) {
          const j = ascii.charCodeAt(i);
          if (j >> 8) return '';
          words[i >> 2] |= j << ((3 - i) % 4) * 8;
        }
        words[words.length] = ((asciiBitLength / maxWord) | 0);
        words[words.length] = (asciiBitLength);
        for (let j = 0; j < words.length;) {
          const w = words.slice(j, j += 16);
          const oldHash = hash.slice(0, 8);
          for (let i = 0; i < 64; i++) {
            const w15 = w[i - 15], w2 = w[i - 2];
            const a = hash[0], e = hash[4];
            const temp1 = hash[7] + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) + ((e & hash[5]) ^ ((~e) & hash[6])) + k[i] +
              (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0);
            const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
            hash.unshift((temp1 + temp2) | 0);
            hash[4] = (hash[4] + temp1) | 0;
            hash.pop();
          }
          for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
        }
        for (let i = 0; i < 8; i++) {
          for (let j = 3; j + 1; j--) {
            const b = (hash[i] >> (j * 8)) & 255;
            result += ((b < 16) ? 0 : '') + b.toString(16);
          }
        }
        return result;
      }

      function hashPin(pin, salt) {
        let h = salt + ':' + pin;
        for (let i = 0; i < 500; i++) h = sha256Hex(salt + h);
        return h;
      }

      // The PIN record is also copied to IndexedDB: some phones / HTML viewers clear localStorage on a restart.
      let pinRecordMemo = null;
      // v:2 (1.52) = wrapped data key, no PIN hash; older records = salted hash, upgraded at the first right PIN
      function isPinRecord(rec) {
        return isVaultPinRecord(rec) || (!!rec && typeof rec === 'object' && typeof rec.hash === 'string' && typeof rec.salt === 'string');
      }

      function readPinRecord() {
        try {
          const rec = JSON.parse(localStorage.getItem(PIN_KEY) || 'null');
          if (isPinRecord(rec)) return rec;
        } catch (e) {}
        return pinRecordMemo;
      }

      let pinRecordWritten = false; // 1.53: the PIN was set, changed or cleared in this session
      function writePinRecord(rec) {
        pinRecordWritten = true;
        pinRecordMemo = rec || null;
        idbPut('pin_record', rec || null);
        try {
          if (rec) localStorage.setItem(PIN_KEY, JSON.stringify(rec));
          else localStorage.removeItem(PIN_KEY);
          return true;
        } catch (e) { return false; }
      }

      function pinLength() {
        const rec = readPinRecord();
        return rec && rec.len === 4 ? 4 : (rec && rec.len === 6 ? 6 : (rec ? 4 : 6));
      }

      // 1.52: { ok, dek } for a v:2 record (the PIN opens the data key); { ok, legacy } for an older hash record
      async function pinCheck(pin) {
        const rec = readPinRecord();
        if (!rec || !/^\d{4,6}$/.test(String(pin || ''))) return { ok: false };
        if (isVaultPinRecord(rec)) {
          const dek = await vaultOpenPinRecord(rec, pin);
          return { ok: !!dek, dek };
        }
        return { ok: hashPin(pin, rec.salt) === rec.hash, legacy: true };
      }

      // The first right PIN on an older record: from now on the data is saved encrypted with this PIN.
      // The ID-card + birthday recovery is removed at the same time (it would be a second, weaker way in).
      async function vaultUpgradeFromLegacy(pin) {
        if (!vaultCryptoReady()) return false;
        try {
          const rec = readPinRecord();
          const dek = await vaultNewDek();
          const nrec = await vaultMakePinRecord(pin, dek, { len: pinLength(), autoLock: rec && typeof rec.autoLock === 'number' ? rec.autoLock : 0 });
          if (!writePinRecord(nrec)) return false;
          vaultKey = dek;
          dropPinRecovery();
          saveState();
          convertSafetySnapshot(null);
          return true;
        } catch (e) { return false; }
      }

      function renderPinDots() {
        const len = pinLength();
        const dots = document.querySelectorAll('#pinLockDots span');
        const hint = document.getElementById('pinLockHint');
        if (hint) hint.textContent = pinPurpose === 'reveal' ? `ใส่ PIN ${len} หลักเพื่อแสดงยอดเงิน` : `ใส่ PIN ${len} หลักเพื่อเปิดแอป`;
        dots.forEach((dot, i) => {
          dot.style.display = i < len ? '' : 'none';
          dot.className = 'w-4 h-4 rounded-full border-2 border-gold inline-block ' + (i < pinEntry.length ? 'bg-gold' : 'bg-transparent');
        });
      }

      function lockApp(purpose) {
        if (!readPinRecord() && !vaultSealed) return;
        // a real lock always wins over an open "show amounts" request
        pinPurpose = purpose === 'reveal' && !(appLocked && pinPurpose === 'unlock') ? 'reveal' : 'unlock';
        // 1.82: a real lock closes the manual, so the app opens on its own screens again after the PIN
        if (pinPurpose === 'unlock' && typeof window.closeManual === 'function') window.closeManual();
        appLocked = true;
        pinEntry = '';
        const cancel = document.getElementById('pinCancelBtn');
        if (cancel) cancel.style.display = pinPurpose === 'reveal' ? '' : 'none';
        const forgetBtn = document.getElementById('pinForgetBtn');
        if (forgetBtn) forgetBtn.style.visibility = pinPurpose === 'reveal' ? 'hidden' : '';
        const lockScreen = document.getElementById('pinLockScreen');
        if (lockScreen) lockScreen.setAttribute('aria-label', pinPurpose === 'reveal' ? 'ใส่ PIN เพื่อแสดงยอดเงิน' : 'ใส่ PIN เพื่อเปิดแอป');
        renderPinDots();
        const err = document.getElementById('pinLockError');
        if (err) err.textContent = '';
        const forget = document.getElementById('pinForgetPanel');
        if (forget) forget.style.display = 'none';
        const pad = document.getElementById('pinKeypadPanel');
        if (pad) pad.style.display = '';
        document.documentElement.classList.add('pin-locked');
        const screen = document.getElementById('pinLockScreen');
        if (screen) screen.setAttribute('aria-hidden', 'false');
        startPinWaitCountdown(); // 1.70: a wait still running (also after reopening the app) is shown right away
      }

      function unlockApp() {
        pinPurpose = 'unlock';
        appLocked = false;
        pinEntry = '';
        pinFailCount = 0;
        pinFailTotal = 0;
        pinBlockedUntil = 0;
        savePinTries();
        document.documentElement.classList.remove('pin-locked', 'pin-cover');
        const screen = document.getElementById('pinLockScreen');
        if (screen) screen.setAttribute('aria-hidden', 'true');
        // 1.63: draw the home cards again once the page is visible (iPhone skipped changes made while it was hidden)
        const redraw = () => { try { renderBudgetSection(); scheduleFitAmounts(); } catch (e) {} repaintTopBar(); };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(redraw); else setTimeout(redraw, 0);
        lastActiveAt = Date.now();
        setTimeout(maybeGreetToday, 400);
        setTimeout(() => { try { maybeAutoSyncHolidays(); } catch (e) {} }, 800); // 1.65: the daily holiday sync waits for the PIN
      }

      let pinChecking = false;
      function pressPinKey(key) {
        if (!appLocked || pinChecking) return;
        const err = document.getElementById('pinLockError');
        if (Date.now() < pinBlockedUntil) {
          startPinWaitCountdown();
          return;
        }
        if (key === 'del') { pinEntry = pinEntry.slice(0, -1); renderPinDots(); return; }
        if (!/^\d$/.test(key) || pinEntry.length >= pinLength()) return;
        pinEntry += key;
        renderPinDots();
        if (pinEntry.length < pinLength()) return;
        // 1.52: opening the data key takes a moment (about half a second on a phone)
        const tried = pinEntry;
        pinChecking = true;
        if (err) err.textContent = tr('กำลังตรวจ PIN…', 'Checking PIN…');
        pinCheck(tried).then(async r => {
          if (r.ok) {
            if (r.legacy) await vaultUpgradeFromLegacy(tried);
            else if (r.dek && !vaultKey && !vaultSealed) vaultKey = r.dek;
            if (vaultSealed && !(await vaultOpenSealed(r.dek || vaultKey))) {
              pinChecking = false;
              pinEntry = '';
              renderPinDots();
              if (err) err.textContent = tr('PIN ถูกต้อง แต่อ่านข้อมูลในเครื่องไม่ได้ (ไฟล์เสีย) ใช้ "ลืม PIN" เพื่อล้างแล้วกู้จากไฟล์สำรอง', 'The PIN is right, but the saved data cannot be read (damaged). Use "Forgot PIN" to clear and restore a backup');
              return;
            }
            pinChecking = false;
            if (err) err.textContent = '';
            const wasReveal = pinPurpose === 'reveal';
            unlockApp();
            if (wasReveal) setPrivacyMode(false);
            return;
          }
          pinChecking = false;
          pinWrong(err);
        }).catch(() => { pinChecking = false; pinWrong(err); });
      }
      function pinWrong(err) {
        pinFailCount++;
        pinFailTotal++;
        pinEntry = '';
        renderPinDots();
        pinBuzz([70, 50, 70]); // wrong PIN: a longer buzz where the phone allows it (Android)
        if (pinFailCount >= 5) {
          const rounds = Math.floor(pinFailTotal / 5); // 1st block 30 s, then 1, 2, 4 ... min, at most 30 min
          const wait = Math.min(30000 * Math.pow(2, rounds - 1), 30 * 60000);
          pinBlockedUntil = Date.now() + wait;
          pinFailCount = 0;
          savePinTries();
          if (err) err.textContent = rounds === 1 ? tr('ใส่ผิด 5 ครั้ง รอ 30 วินาทีแล้วลองใหม่', 'Wrong 5 times. Wait 30 s and try again') : tr('ใส่ผิดหลายครั้ง รอ ', 'Too many wrong tries. Wait ') + pinWaitText(wait);
          if (!pinWaitTimer) pinWaitTimer = setInterval(pinWaitTick, 1000);
        } else {
          savePinTries();
          if (err) err.textContent = `PIN ไม่ถูกต้อง (เหลืออีก ${5 - pinFailCount} ครั้งก่อนต้องรอ)`;
        }
      }

      // ----- light vibration on the PIN keys -----
      // iPhone has no web vibration; its own switch control plays a system tick when a finger toggles it.
      // So each key carries an invisible native switch the finger really taps (iOS 18+). Android uses navigator.vibrate.
      function pinHapticsOn() { return !(state && state.pinHaptics === false); }
      function pinBuzz(pattern) {
        if (!pinHapticsOn()) return;
        try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
      }
      function applyPinHaptics() {
        const on = pinHapticsOn();
        document.querySelectorAll('#pinLockScreen .pin-haptic').forEach(sw => { sw.style.pointerEvents = on ? '' : 'none'; });
        const tg = document.getElementById('pinHapticsToggle');
        if (tg) tg.checked = on;
      }
      (function buildHapticKeys() {
        document.querySelectorAll('#pinLockScreen button[data-pin-key]').forEach(btn => {
          const key = document.createElement('div');
          key.className = btn.className;
          key.setAttribute('data-pin-key', btn.getAttribute('data-pin-key'));
          key.setAttribute('role', 'button');
          key.setAttribute('tabindex', '0');
          key.setAttribute('aria-label', btn.getAttribute('aria-label') || btn.textContent.trim());
          key.innerHTML = '<span aria-hidden="true">' + btn.innerHTML + '</span>';
          const sw = document.createElement('input');
          sw.type = 'checkbox';
          sw.setAttribute('switch', '');
          sw.className = 'pin-haptic';
          sw.tabIndex = -1;
          sw.setAttribute('aria-hidden', 'true');
          key.appendChild(sw);
          key.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); key.click(); } });
          btn.replaceWith(key);
        });
        applyPinHaptics();
      })();
      const pinHapticsToggleEl = document.getElementById('pinHapticsToggle');
      if (pinHapticsToggleEl) {
        pinHapticsToggleEl.addEventListener('change', () => {
          state.pinHaptics = pinHapticsToggleEl.checked;
          saveState();
          applyPinHaptics();
          if (pinHapticsToggleEl.checked) pinBuzz(15);
        });
      }

      // 1.70: the maker's name and the app version are shown only in Settings → About (no footer on the pages)
      var MAKER_NAME_TH = 'ณัฐฏ์ ทรัพย์อมรพันธ์', MAKER_NAME_EN = 'Natt Tsub-amornphan';
      // also called from renderAll, so it follows a language switch
      function renderAppVersion() {
        const about = document.getElementById('aboutVersionText');
        if (about) about.textContent = APP_VERSION;
        // the maker's name in the app's language
        const mk = document.getElementById('aboutMakerName');
        if (mk) mk.textContent = tr(MAKER_NAME_TH, MAKER_NAME_EN);
        fitMakerName();
      }
      // 1.65: the English name stays on one line: smaller type (CSS .maker-en), then a few steps smaller if it still does not fit
      function fitMakerName() {
        const mk = document.getElementById('aboutMakerName');
        if (!mk) return;
        mk.classList.toggle('maker-en', isEn());
        mk.style.fontSize = '';
        if (!isEn() || !mk.clientWidth) return;
        let fs = parseFloat(getComputedStyle(mk).fontSize) || 13;
        while (mk.scrollWidth > mk.clientWidth + 0.5 && fs > 9) { fs -= 0.5; mk.style.fontSize = fs + 'px'; }
      }
      renderAppVersion();
      window.addEventListener('resize', () => { clearTimeout(window.__jnMakerFit); window.__jnMakerFit = setTimeout(fitMakerName, 150); });
      document.querySelectorAll('details.settings-section').forEach(d => d.addEventListener('toggle', () => { if (d.open) fitMakerName(); }));

      // Settings → About: share the app link (the share sheet on phones, otherwise copy the link)
      const APP_SHARE_URL = 'https://jingjoja2006.github.io/jamnian/';
      async function shareJamNianApp() {
        const text = tr('JamNian แอปจดรายรับรายจ่าย ใช้ง่าย ฟรี ไม่ต้องสมัคร', 'JamNian: a free, simple income & expense tracker. No sign-up.');
        try {
          if (navigator.share) { await navigator.share({ title: 'JamNian', text, url: APP_SHARE_URL }); return; }
        } catch (e) { if (e && e.name === 'AbortError') return; }
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(APP_SHARE_URL);
          else throw new Error('no clipboard');
          triggerToast(tr('คัดลอกลิงก์แอปแล้ว ส่งให้เพื่อนได้เลย', 'App link copied. Send it to a friend'), '📋');
        } catch (e) {
          triggerToast(APP_SHARE_URL, '🔗');
        }
      }
      window.shareJamNianApp = shareJamNianApp;
      (function wireShareApp() {
        const btn = document.getElementById('shareAppBtn');
        if (btn) btn.addEventListener('click', shareJamNianApp);
      })();

      (function wirePinLock() {
        const screen = document.getElementById('pinLockScreen');
        if (!screen) return;
        screen.addEventListener('click', (e) => {
          const k = e.target.closest('[data-pin-key]');
          if (k) { pinBuzz(12); pressPinKey(k.getAttribute('data-pin-key')); return; }
          if (e.target.closest('#pinForgetBtn')) {
            document.getElementById('pinKeypadPanel').style.display = 'none';
            document.getElementById('pinForgetPanel').style.display = '';
            const input = document.getElementById('pinForgetConfirmInput');
            if (input) input.value = '';
            renderPinForgetFacts();
            return;
          }
          if (e.target.closest('#pinCancelBtn')) {
            if (pinPurpose === 'reveal') { unlockApp(); applyPrivacyButton(); }
            return;
          }
          if (e.target.closest('#pinForgetCancelBtn')) {
            document.getElementById('pinForgetPanel').style.display = 'none';
            document.getElementById('pinKeypadPanel').style.display = '';
            return;
          }
          if (e.target.closest('#pinForgetWipeBtn')) {
            const input = document.getElementById('pinForgetConfirmInput');
            if (!input || !['ล้าง', 'clear'].includes(input.value.trim().toLowerCase())) {
              triggerToast(tr('พิมพ์คำว่า "ล้าง" ก่อน เพื่อยืนยัน', 'Type "clear" first to confirm'), '⚠️');
              return;
            }
            wipeForForgottenPin();
          }
        });
        const logo = document.getElementById('pinLockLogo');
        const headerLogo = document.querySelector('header img');
        if (logo && headerLogo) logo.src = headerLogo.getAttribute('src');
        document.addEventListener('keydown', (e) => {
          if (!appLocked) return;
          if (e.key === 'Escape' && pinPurpose === 'reveal') { unlockApp(); applyPrivacyButton(); return; }
          if (/^\d$/.test(e.key)) pressPinKey(e.key);
          else if (e.key === 'Backspace') pressPinKey('del');
        });
      })();

      // 1.70: what clearing would remove: the number of entries and the last backup day (read from the plain note
      // saved next to the encrypted data, or from the open data)
      function pinForgetFacts() {
        let count = null, last = '';
        if (vaultSealed) {
          const envs = [vaultSealed.local, vaultSealed.idb].filter(x => isVaultEnvelope(x) && x.meta && typeof x.meta === 'object')
            .sort((a, b) => (Number(b.savedAt) || 0) - (Number(a.savedAt) || 0));
          const m = envs[0] && envs[0].meta;
          if (m && Number.isInteger(m.count) && m.count >= 0) count = m.count;
          if (m && isDateStr(m.lastBackup)) last = m.lastBackup;
        } else if (state && Array.isArray(state.transactions)) {
          count = state.transactions.length;
          last = state.everExported && isDateStr(state.lastVaultExportDate) ? state.lastVaultExportDate : '';
        }
        return { count, last };
      }
      function renderPinForgetFacts() {
        const box = document.getElementById('pinForgetFacts');
        if (!box) return;
        const f = pinForgetFacts();
        const lines = [];
        if (f.count !== null) lines.push(tr(`จะลบรายการ ${f.count.toLocaleString('en-US')} รายการ`, `${f.count.toLocaleString('en-US')} ${f.count === 1 ? 'entry' : 'entries'} will be deleted`));
        lines.push(f.last ? tr('สำรองล่าสุด ' + fmtDate(f.last), 'Last backup ' + fmtDate(f.last)) : tr('ยังไม่เคยสำรองข้อมูล', 'Never backed up'));
        box.innerHTML = lines.map((l, i) => `<p class="${i === 0 ? 'font-bold' : ''}">⚠️ ${escapeHtml(l)}</p>`).join('');
        box.style.display = '';
      }

      // Forgotten PIN: the only way in is to clear this phone's data (and every local copy), then restore a backup file.
      function wipeForForgottenPin() {
        // 1.70: the wrong-PIN count and wait are kept (clearing is not a way to get more tries for a restored PIN)
        const keepTries = { n: pinFailTotal, until: pinBlockedUntil };
        // the backup holds the forgotten PIN: the next restore must not bring it back
        try { localStorage.setItem('jamnian_skip_backup_pin_v1', '1'); } catch (e) {}
        writePinRecord(null);
        vaultForget(); // the encrypted data cannot be opened without the PIN: it goes too
        try { localStorage.removeItem(PIN_RECOVERY_KEY); } catch (e) {}
        try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
        try { localStorage.removeItem(WIZARD_KEY); } catch (e) {}
        purgeOldSafetySnapshot();
        idbPut('app_state', null);
        state = createFreshDefaultState();
        saveState();
        unlockApp();
        pinFailTotal = keepTries.n;
        pinFailCount = pinFailTotal % 5;
        pinBlockedUntil = keepTries.until;
        savePinTries();
        syncFormControlsFromState();
        renderAll();
        switchScreen('screen-chat');
        window.openSetupWizard();
        triggerToast('ล้างข้อมูลและ PIN แล้ว กู้คืนจากไฟล์สำรอง (.json) ได้ที่หน้าต้อนรับ', '🔓', { duration: 8000 });
      }

      // 2.0: iPhone Safari sometimes leaves the top bar (name, level row) blank after the page was hidden and shown
      // again (lock screen, app switcher) or after a pop-up bubble over it. A short layer change makes it draw again.
      function repaintTopBar() {
        const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (f => setTimeout(f, 16));
        const els = [document.querySelector('#app-frame header'), document.getElementById('xpHeaderRow')].filter(Boolean);
        raf(() => {
          els.forEach(e => { e.style.transform = 'translateZ(0)'; });
          raf(() => { els.forEach(e => { e.style.transform = ''; }); });
        });
      }
      window.repaintTopBar = repaintTopBar;

      function autoLockMinutes() {
        const rec = readPinRecord();
        const m = rec ? Number(rec.autoLock) : 0;
        if (m === 1) return 3; // older "1 minute" choice
        return [0, 3, 5].includes(m) ? m : 0;
      }

      // 2.0: with a 3 or 5 minute auto-lock the app used to stay open when it went to the background, so the phone kept a
      // picture of the home page and showed it on return until the page woke up and locked. Now the page is always
      // covered (lock screen look) as it leaves; on return the cover goes away at once if the wait has not passed yet.
      function coverOnLeave() {
        if (!readPinRecord()) return;
        markActive();
        if (autoLockMinutes() === 0) lockApp(); // "immediately": lock right away
        else if (!appLocked) document.documentElement.classList.add('pin-cover');
      }
      function checkOnReturn() {
        const h = document.documentElement;
        if (readPinRecord() && !appLocked && Date.now() - lastActiveAt >= autoLockMinutes() * 60000) lockApp();
        if (h.classList.contains('pin-cover')) { h.classList.remove('pin-cover'); repaintTopBar(); }
      }
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') coverOnLeave(); else checkOnReturn();
      });
      window.addEventListener('pagehide', coverOnLeave);
      window.addEventListener('pageshow', () => { if (document.visibilityState !== 'hidden') checkOnReturn(); });

      // ----- privacy mode (all amounts shown as •••) -----
      function isPrivacyOn() {
        return typeof state !== 'undefined' && state && state.privacyMode === true;
      }

      function applyPrivacyButton() {
        const on = isPrivacyOn();
        const btn = document.getElementById('privacyToggleBtn');
        if (btn) {
          // line icon: open eye = amounts shown, crossed eye = amounts hidden (drawn here, works offline)
          const eye = '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>';
          const eyeOff = '<path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c4.97 0 8.54 3.6 9.94 6.65a1 1 0 0 1 0 .7 10.8 10.8 0 0 1-1.45 2.4"/><path d="M14.08 14.16a3 3 0 0 1-4.24-4.24"/><path d="M17.48 17.5A10.75 10.75 0 0 1 2.06 12.35a1 1 0 0 1 0-.7 10.8 10.8 0 0 1 4.43-5.13"/><path d="m2 2 20 20"/>';
          btn.innerHTML = '<svg class="jn-eye" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (on ? eyeOff : eye) + '</svg>';
          btn.setAttribute('aria-pressed', String(on));
          btn.setAttribute('aria-label', on ? 'แสดงยอดเงิน' : 'ซ่อนยอดเงินทั้งแอป');
          btn.setAttribute('title', on ? 'แสดงยอดเงิน' : 'ซ่อนยอดเงินทั้งแอป');
          btn.classList.toggle('bg-obsidian', on);
          btn.classList.toggle('bg-white', !on);
        }
        const toggle = document.getElementById('privacyModeToggle');
        if (toggle) toggle.checked = on;
      }

      function setPrivacyMode(on) {
        state.privacyMode = !!on;
        saveState();
        renderAll();
        updateChatPreview(false);
        if (on) triggerToast(readPinRecord() ? 'ซ่อนยอดเงินแล้ว • แสดงอีกครั้งต้องใส่ PIN' : 'ซ่อนยอดเงินทั้งแอปแล้ว แตะปุ่มรูปตาด้านบนเพื่อแสดง', '🔒');
        else if (readPinRecord()) triggerToast('แสดงยอดเงินแล้ว', '🔓');
      }

      // Hiding is instant. Showing the real amounts again asks for the PIN, so a slip of the finger during a presentation reveals nothing.
      function requestPrivacyMode(on) {
        if (on) { setPrivacyMode(true); return; }
        if (!isPrivacyOn()) return;
        if (readPinRecord()) {
          applyPrivacyButton(); // keep the switch on until the PIN is right
          lockApp('reveal');
          return;
        }
        setPrivacyMode(false);
        triggerToast('แสดงยอดเงินแล้ว • ตั้ง PIN ที่ "ข้อมูลส่วนตัวและความปลอดภัย" เพื่อให้ต้องใส่ PIN ก่อนแสดงยอด', '🔓', { duration: 6000 });
      }
      const privacyToggleBtnEl = document.getElementById('privacyToggleBtn');
      if (privacyToggleBtnEl) privacyToggleBtnEl.addEventListener('click', () => requestPrivacyMode(!isPrivacyOn()));
      const privacyModeToggleEl = document.getElementById('privacyModeToggle');
      if (privacyModeToggleEl) privacyModeToggleEl.addEventListener('change', () => requestPrivacyMode(privacyModeToggleEl.checked));

      // ----- PIN settings -----
      function renderPinSettings() {
        if (typeof applyPinHaptics === 'function') applyPinHaptics();
        const has = !!readPinRecord();
        const status = document.getElementById('pinStatusText');
        if (status) status.textContent = !has ? 'ยังไม่ได้ตั้ง PIN • ตั้งแล้วข้อมูลในเครื่องจะถูกเข้ารหัสด้วย PIN' : (pinLength() === 4 ? '⚠️ PIN ที่ใช้อยู่เป็นแบบเก่า 4 หลัก ใส่ PIN เดิมแล้วตั้ง PIN ใหม่ 6 หลักด้านล่าง' : (vaultKey ? '✅ เปิดใช้ PIN อยู่ • ข้อมูลในเครื่องเข้ารหัสด้วย PIN' : '✅ เปิดใช้ PIN อยู่ แอปจะขอ PIN ทุกครั้งที่เปิด'));
        const cur = document.getElementById('pinCurrentGroup');
        if (cur) cur.style.display = has ? '' : 'none';
        const save = document.getElementById('pinSaveBtn');
        if (save) save.textContent = has ? 'เปลี่ยน PIN' : 'ตั้ง PIN';
        const off = document.getElementById('pinRemoveBtn');
        if (off) off.style.display = has ? '' : 'none';
        const lockNow = document.getElementById('pinLockNowBtn');
        if (lockNow) lockNow.style.display = has ? '' : 'none';
        const auto = document.getElementById('pinAutoLockSelect');
        if (auto) { if (has) auto.value = String(autoLockMinutes()); auto.disabled = false; }
      }

      function clearPinInputs() {
        ['pinCurrentInput', 'pinNewInput', 'pinConfirmInput'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
      }

      const pinFormEl = document.getElementById('pinForm');
      if (pinFormEl) {
        // 1.52: setting or changing the PIN locks the data key with it; the first PIN also starts encrypting the data
        let pinFormBusy = false;
        pinFormEl.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (pinFormBusy) return;
          const prev = readPinRecord();
          const has = !!prev;
          const cur = (document.getElementById('pinCurrentInput').value || '').trim();
          const pin = (document.getElementById('pinNewInput').value || '').trim();
          const again = (document.getElementById('pinConfirmInput').value || '').trim();
          if (has && !/^\d{4,6}$/.test(cur)) { triggerToast('PIN ปัจจุบันไม่ถูกต้อง', '⚠️'); return; }
          if (!/^\d{6}$/.test(pin)) { triggerToast('PIN ต้องเป็นตัวเลข 6 หลัก', '⚠️'); return; }
          if (/^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) { triggerToast('PIN นี้เดาง่ายเกินไป ลองตัวเลขอื่น', '⚠️'); return; }
          if (pin !== again) { triggerToast('PIN ทั้งสองช่องไม่ตรงกัน', '⚠️'); return; }
          const chosenLock = parseInt((document.getElementById('pinAutoLockSelect') || {}).value, 10);
          const autoLock = [0, 3, 5].includes(chosenLock) ? chosenLock : (prev ? autoLockMinutes() : 0);
          const saveBtn = document.getElementById('pinSaveBtn');
          pinFormBusy = true;
          if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = tr('กำลังบันทึก…', 'Saving…'); }
          try {
            let dek = null;
            if (has) {
              const r = await pinCheck(cur);
              if (!r.ok) { triggerToast('PIN ปัจจุบันไม่ถูกต้อง', '⚠️'); return; }
              dek = r.dek || null;
            }
            const oldKey = vaultKey;
            if (vaultCryptoReady()) {
              if (!dek) dek = vaultKey || await vaultNewDek();
              const nrec = await vaultMakePinRecord(pin, dek, { len: 6, autoLock });
              if (!writePinRecord(nrec)) { triggerToast('บันทึก PIN ไม่สำเร็จ (พื้นที่เครื่องเต็ม)', '⚠️'); return; }
              vaultKey = dek;
              dropPinRecovery();
              saveState();
              if (oldKey !== dek) convertSafetySnapshot(oldKey);
            } else {
              // no Web Crypto (not a https page): the PIN locks the screen only, as before 1.52
              const salt = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
              if (!writePinRecord({ salt, hash: hashPin(pin, salt), len: 6, autoLock })) { triggerToast('บันทึก PIN ไม่สำเร็จ (พื้นที่เครื่องเต็ม)', '⚠️'); return; }
            }
            // 1.70: a PIN the user just chose here starts with no wrong tries
            pinFailTotal = 0; pinFailCount = 0; pinBlockedUntil = 0; savePinTries();
            clearPinInputs();
            if (!has && typeof xpFirst === 'function') { try { xpFirst('pin'); } catch (e) {} } // 2.0: first PIN
            renderAll();
            triggerToast(has ? 'เปลี่ยน PIN แล้ว'
              : (vaultKey ? 'ตั้ง PIN แล้ว ข้อมูลในเครื่องเข้ารหัสด้วย PIN • ถ้าลืม PIN ต้องล้างข้อมูลแล้วกู้จากไฟล์สำรอง' : 'ตั้ง PIN แล้ว'), '🔒', { duration: 8000 });
          } catch (err) {
            triggerToast('บันทึก PIN ไม่สำเร็จ', '⚠️');
          } finally {
            pinFormBusy = false;
            if (saveBtn) saveBtn.disabled = false;
            renderPinSettings();
          }
        });
      }

      const pinRemoveBtnEl = document.getElementById('pinRemoveBtn');
      if (pinRemoveBtnEl) {
        pinRemoveBtnEl.addEventListener('click', async () => {
          if (pinFormBusyRemove) return;
          const cur = (document.getElementById('pinCurrentInput').value || '').trim();
          pinFormBusyRemove = true;
          try {
            const r = await pinCheck(cur);
            if (!r.ok) { triggerToast('ใส่ PIN ปัจจุบันในช่องแรกก่อน เพื่อปิดการล็อก', '⚠️'); return; }
            const oldKey = vaultKey;
            writePinRecord(null);
            vaultForget(); // from now on the data is saved as plain JSON again
            dropPinRecovery();
            saveState();
            if (oldKey) convertSafetySnapshot(oldKey);
            clearPinInputs();
            renderAll();
            triggerToast('ปิดการล็อกด้วย PIN แล้ว ข้อมูลในเครื่องไม่ได้เข้ารหัสแล้ว', '🔓');
          } finally { pinFormBusyRemove = false; }
        });
      }
      var pinFormBusyRemove = false;

      const pinLockNowBtnEl = document.getElementById('pinLockNowBtn');
      if (pinLockNowBtnEl) pinLockNowBtnEl.addEventListener('click', () => lockApp());

      const pinAutoLockSelectEl = document.getElementById('pinAutoLockSelect');
      if (pinAutoLockSelectEl) {
        pinAutoLockSelectEl.addEventListener('change', () => {
          const rec = readPinRecord();
          if (!rec) return;
          rec.autoLock = parseInt(pinAutoLockSelectEl.value, 10) || 0;
          writePinRecord(rec);
        });
      }

      // ----- personal info, greetings -----
      // 1.52: the "forgot PIN" recovery with the ID card's last 4 digits + birthday was removed. With the data encrypted by
      // the PIN it would be a second, much easier way in. A forgotten PIN = clear this phone, then restore a backup file.
      const PIN_RECOVERY_KEY = 'jamnian_pin_recovery_v1'; // very old separate key: removed

      function dropPinRecovery() {
        try { localStorage.removeItem(PIN_RECOVERY_KEY); } catch (e) {}
        if (state && state.pinRecovery) state.pinRecovery = null;
      }

      // (name kept: called at start) removes old recovery data left by earlier versions
      function migrateRecoveryIntoState() {
        let had = false;
        try { had = !!localStorage.getItem(PIN_RECOVERY_KEY); } catch (e) {}
        if (!had && !(state && state.pinRecovery)) return;
        dropPinRecovery();
        saveState();
      }

      function profileName() {
        return (state && state.profile && typeof state.profile.name === 'string') ? state.profile.name.trim() : '';
      }

      // "คุณ" + the name the user set (not doubled when the name already starts with คุณ)
      function displayName() {
        const n = profileName();
        if (!n) return '';
        return /^คุณ/.test(n) ? n : 'คุณ' + n;
      }

      function partOfDayGreeting() {
        const h = new Date().getHours();
        if (h >= 5 && h < 12) return 'อรุณสวัสดิ์';
        if (h >= 12 && h < 17) return 'สวัสดีตอนบ่าย';
        if (h >= 17 && h < 22) return 'สวัสดีตอนเย็น';
        return 'สวัสดี';
      }

      function renderGreeting() {
        const el = document.getElementById('headerGreeting');
        // 2.0: no greeting word any more (the level row is under it): just the name, or the tagline when there is no name
        // 2.0: the name only, without "คุณ" (also when the user typed it in front of the name)
        if (el) el.textContent = profileName() ? (profileName().replace(/^คุณ\s*/, '') || profileName()) : 'บันทึกรายรับ-รายจ่ายอัจฉริยะ';
        // today's date after the greeting, e.g. "• อ. 16 ธ.ค. 69" / "• Tue 16-Dec-26" (follows the พ.ศ./ค.ศ. setting)
        const dateEl = document.getElementById('headerDate');
        if (dateEl) {
          const wd = new Date(parseInt(todayStr.slice(0, 4), 10), parseInt(todayStr.slice(5, 7), 10) - 1, parseInt(todayStr.slice(8, 10), 10)).getDay();
          const day = isEn() ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][wd] : ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'][wd];
          dateEl.setAttribute('aria-label', tr('วันนี้ ', 'Today ') + day + ' ' + fmtDate(todayStr));
          // longest form that fits: "• อ. 16 ธ.ค. 69", then without the year, then without the weekday
          const forms = ['• ' + day + ' ' + fmtDate(todayStr), '• ' + day + ' ' + fmtDateShort(todayStr), '• ' + fmtDateShort(todayStr)];
          const row = dateEl.parentElement;
          dateEl.textContent = forms[0];
          // cut = the date box is narrower than its text (the greeting is already down to "…")
          const cut = () => row && row.clientWidth > 0 && (dateEl.scrollWidth > dateEl.clientWidth || dateEl.scrollWidth > row.clientWidth);
          for (let i = 1; i < forms.length && cut(); i++) dateEl.textContent = forms[i];
        }
        const welcome = document.getElementById('pinLockWelcome');
        if (welcome) {
          welcome.textContent = displayName() ? `ยินดีต้อนรับกลับ ${displayName()}` : '';
          welcome.style.display = displayName() ? '' : 'none';
        }
      }

      // the header date picks its length from the room it has: check again when the phone is turned
      window.addEventListener('resize', () => { clearTimeout(window.__jnDateFit); window.__jnDateFit = setTimeout(renderGreeting, 150); });

      // Once a day, when the app is opened or unlocked
      function maybeGreetToday() {
        if (!displayName() || appLocked) return;
        if (state.lastGreetDate === todayStr) return;
        const wiz = document.getElementById('setupWizard');
        if (wiz && wiz.style.display === 'flex') return;
        state.lastGreetDate = todayStr;
        saveState();
        triggerToast(`${partOfDayGreeting()} ${displayName()} 😊` + (isPrivacyOn() ? '' : ` วันนี้ใช้ไป ${formatValueByCurrency(getTodayLivingSpentTHB(), 'THB')}`), '👋');
      }

      function renderProfileSettings() {
        const nameInput = document.getElementById('profileNameInput');
        if (nameInput && document.activeElement !== nameInput) nameInput.value = profileName();
        updateProfileNamePreview();
      }

      function updateProfileNamePreview() {
        const input = document.getElementById('profileNameInput');
        const prev = document.getElementById('profileNamePreview');
        if (!input || !prev) return;
        const n = input.value.trim();
        prev.textContent = n ? `แอปจะเรียกว่า "${/^คุณ/.test(n) ? n : 'คุณ' + n}"` : 'เว้นว่างได้ (แอปจะไม่เรียกชื่อ)';
      }

      const profileNameInputEl = document.getElementById('profileNameInput');
      if (profileNameInputEl) profileNameInputEl.addEventListener('input', updateProfileNamePreview);
      const profileNameSaveBtnEl = document.getElementById('profileNameSaveBtn');
      if (profileNameSaveBtnEl) {
        profileNameSaveBtnEl.addEventListener('click', () => {
          const n = (document.getElementById('profileNameInput').value || '').trim().slice(0, 40);
          state.profile = { name: n };
          markDataModified();
          renderAll();
          triggerToast(n ? `บันทึกชื่อแล้ว สวัสดี${displayName()}` : 'ลบชื่อแล้ว', '👤');
        });
      }

      // ----- auto-lock: right away when leaving the app, or after 3 / 5 minutes without use -----
      let lastActiveAt = Date.now();
      function markActive() {
        if (!appLocked) lastActiveAt = Date.now();
      }
      ['pointerdown', 'touchstart', 'keydown', 'wheel', 'input'].forEach(ev => document.addEventListener(ev, markActive, { passive: true, capture: true }));
      document.addEventListener('scroll', markActive, { passive: true, capture: true });
      setInterval(() => {
        if (appLocked || !readPinRecord()) return;
        const m = autoLockMinutes();
        if (m > 0 && Date.now() - lastActiveAt >= m * 60000) lockApp();
      }, 5000);

      // A PIN set earlier locks the app at start (the page is already covered by the class set in <head>).
      migrateRecoveryIntoState();
      if (readPinRecord() || vaultSealed) lockApp(); else document.documentElement.classList.remove('pin-locked');

      // localStorage lost after a restart, IndexedDB kept: bring the PIN back and lock before anything is shown.
      function finishPinRestore() { document.documentElement.classList.remove('pin-pending'); }
      idbGet('pin_record', function (saved) {
        const local = readPinRecord();
        // 1.53: a PIN cleared (or changed) before this late answer arrived stays as it is now
        if (pinRecordWritten) { finishPinRestore(); return; }
        if (!local && isPinRecord(saved)) {
          pinRecordMemo = saved;
          try { localStorage.setItem(PIN_KEY, JSON.stringify(saved)); } catch (e) {}
          lockApp();
          setTimeout(renderAll, 0);
        } else if (local && !isPinRecord(saved)) {
          idbPut('pin_record', local);
        }
        finishPinRestore();
      });
      setTimeout(finishPinRestore, 1500);

      // Accessibility roles for dialogs and the toast
      ['editModal', 'resetConfirmModal', 'notificationCenterModal', 'paycheckPromptModal', 'savingsPickerModal', 'goalPickerModal', 'setupWizard', 'pinLockScreen'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); }
      });
      // 1.47: every pop-up closes when the user taps outside it, like the edit window in History. The touch must also
      // start outside, so selecting text inside and lifting the finger outside does not close it. Closing = cancel
      // (nothing is saved or deleted). Not for the PIN lock or the first-time setup.
      function closeOnOutsideTap(id, close) {
        const m = document.getElementById(id);
        if (!m || m.__outsideTap) return;
        m.__outsideTap = true;
        let downOutside = false;
        m.addEventListener('pointerdown', e => { downOutside = e.target === m; });
        m.addEventListener('click', e => { if (e.target === m && downOutside) close(); downOutside = false; });
      }
      closeOnOutsideTap('savingsPickerModal', () => window.closeSavingsPickerModal());
      closeOnOutsideTap('resetConfirmModal', () => window.closeFactoryResetModal());
      closeOnOutsideTap('notificationCenterModal', () => window.closeNotificationCenterModal());
      closeOnOutsideTap('paycheckPromptModal', () => window.closePaycheckPromptModal()); // same as "ไว้กรอกทีหลัง"
      closeOnOutsideTap('receiptModal', () => window.closeReceiptModal());

      const toastRoleEl = document.getElementById('toastNotification');
      if (toastRoleEl) { toastRoleEl.setAttribute('role', 'status'); toastRoleEl.setAttribute('aria-live', 'polite'); }

