      // --- 🔒 PRIVACY: hide all amounts, PIN lock ---
      // The PIN is kept in its own storage key (not in the app data, plus an IndexedDB copy), so it is never written
      // into a backup file and restoring a backup never changes or removes it. It hides the app from people who pick up the phone;
      // it does not encrypt the data.
      const PIN_KEY = 'jamnian_pin_v1';
      let appLocked = false;
      let pinEntry = '';
      let pinPurpose = 'unlock'; // 'unlock' = open the app, 'reveal' = show amounts again
      let pinFailCount = 0;
      let pinBlockedUntil = 0;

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
      function isPinRecord(rec) {
        return !!rec && typeof rec === 'object' && typeof rec.hash === 'string' && typeof rec.salt === 'string';
      }

      function readPinRecord() {
        try {
          const rec = JSON.parse(localStorage.getItem(PIN_KEY) || 'null');
          if (isPinRecord(rec)) return rec;
        } catch (e) {}
        return pinRecordMemo;
      }

      function writePinRecord(rec) {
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

      function pinMatches(pin) {
        const rec = readPinRecord();
        return !!rec && hashPin(pin, rec.salt) === rec.hash;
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
        if (!readPinRecord()) return;
        // a real lock always wins over an open "show amounts" request
        pinPurpose = purpose === 'reveal' && !(appLocked && pinPurpose === 'unlock') ? 'reveal' : 'unlock';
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
      }

      function unlockApp() {
        pinPurpose = 'unlock';
        appLocked = false;
        pinEntry = '';
        pinFailCount = 0;
        document.documentElement.classList.remove('pin-locked');
        const screen = document.getElementById('pinLockScreen');
        if (screen) screen.setAttribute('aria-hidden', 'true');
        lastActiveAt = Date.now();
        setTimeout(maybeGreetToday, 400);
      }

      function pressPinKey(key) {
        if (!appLocked) return;
        const err = document.getElementById('pinLockError');
        if (Date.now() < pinBlockedUntil) {
          if (err) err.textContent = `ใส่ผิดหลายครั้ง รอ ${Math.ceil((pinBlockedUntil - Date.now()) / 1000)} วินาที`;
          return;
        }
        if (key === 'del') { pinEntry = pinEntry.slice(0, -1); renderPinDots(); return; }
        if (!/^\d$/.test(key) || pinEntry.length >= pinLength()) return;
        pinEntry += key;
        renderPinDots();
        if (pinEntry.length < pinLength()) return;
        if (pinMatches(pinEntry)) {
          const wasReveal = pinPurpose === 'reveal';
          unlockApp();
          if (wasReveal) setPrivacyMode(false);
          return;
        }
        pinFailCount++;
        pinEntry = '';
        renderPinDots();
        pinBuzz([70, 50, 70]); // wrong PIN: a longer buzz where the phone allows it (Android)
        if (pinFailCount >= 5) {
          pinBlockedUntil = Date.now() + 30000;
          pinFailCount = 0;
          if (err) err.textContent = 'ใส่ผิด 5 ครั้ง รอ 30 วินาทีแล้วลองใหม่';
        } else if (err) {
          err.textContent = `PIN ไม่ถูกต้อง (เหลืออีก ${5 - pinFailCount} ครั้งก่อนต้องรอ)`;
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

      // app version, shown at the bottom of the page. 1.<round>: raise it by 1 with every change that is published.
      var MAKER_NAME_TH = 'ณัฐฏ์ ทรัพย์อมรพันธ์', MAKER_NAME_EN = 'Natt Tsub-amornphan';
      // also called from renderAll, so it follows a language switch
      function renderAppVersion() {
        const el = document.getElementById('appVersionText');
        if (el) el.textContent = tr('เวอร์ชัน ', 'Version ') + APP_VERSION;
        const about = document.getElementById('aboutVersionText');
        if (about) about.textContent = APP_VERSION;
        // the maker's name in the app's language
        const maker = tr(MAKER_NAME_TH, MAKER_NAME_EN);
        ['appMakerName', 'aboutMakerName'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = maker; });
        const prefix = document.getElementById('appMakerPrefix');
        if (prefix) prefix.textContent = tr('พัฒนาโดย', 'Powered by');
      }
      renderAppVersion();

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
            const hasRecovery = !!readRecovery();
            document.getElementById('pinResetBox').style.display = hasRecovery ? '' : 'none';
            const oldRec = recoveryIsOld();
            const idLabel = document.getElementById('pinResetIdLabel');
            if (idLabel) idLabel.textContent = oldRec ? 'เลขบัตรประชาชน 13 หลัก (ตั้งไว้แบบเดิม)' : 'เลขบัตรประชาชน 4 ตัวท้าย';
            const idInput = document.getElementById('pinResetId');
            if (idInput) { idInput.maxLength = oldRec ? 17 : 4; idInput.placeholder = oldRec ? 'x-xxxx-xxxxx-xx-x' : 'เช่น 1234'; }
            const wipeText = document.getElementById('pinWipeText');
            if (wipeText) wipeText.innerHTML = (hasRecovery ? '' : 'ยังไม่ได้ตั้งข้อมูลกู้คืน PIN วิธีเดียวคือ ') + '<strong>ล้างข้อมูลทั้งหมดในเครื่องนี้</strong> แล้วกู้คืนข้อมูลที่สำรองไว้ที่หน้าต้อนรับ รายการที่ยังไม่ได้สำรองจะหายไป';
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

      // Forgotten PIN: the only way in is to clear this phone's data (and every local copy), then restore a backup file.
      function wipeForForgottenPin() {
        // the backup holds the forgotten PIN: the next restore must not bring it back
        try { localStorage.setItem('jamnian_skip_backup_pin_v1', '1'); } catch (e) {}
        writePinRecord(null);
        writeRecovery(null);
        try { localStorage.removeItem(SNAPSHOT_KEY); } catch (e) {}
        try { localStorage.removeItem(WIZARD_KEY); } catch (e) {}
        idbPut('safety_snapshot', null);
        state = createFreshDefaultState();
        saveState();
        unlockApp();
        syncFormControlsFromState();
        renderAll();
        switchScreen('screen-chat');
        window.openSetupWizard();
        triggerToast('ล้างข้อมูลและ PIN แล้ว กู้คืนจากไฟล์สำรอง (.json) ได้ที่หน้าต้อนรับ', '🔓', { duration: 8000 });
      }

      function autoLockMinutes() {
        const rec = readPinRecord();
        const m = rec ? Number(rec.autoLock) : 0;
        if (m === 1) return 3; // older "1 minute" choice
        return [0, 3, 5].includes(m) ? m : 0;
      }

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          markActive();
          // lock right away when "immediately" is chosen, so the app switcher preview is already covered
          if (readPinRecord() && autoLockMinutes() === 0) lockApp();
        } else if (readPinRecord() && !appLocked && Date.now() - lastActiveAt >= autoLockMinutes() * 60000) {
          lockApp();
        }
      });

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
        if (status) status.textContent = !has ? 'ยังไม่ได้ตั้ง PIN' : (pinLength() === 4 ? '⚠️ PIN ที่ใช้อยู่เป็นแบบเก่า 4 หลัก ใส่ PIN เดิมแล้วตั้ง PIN ใหม่ 6 หลักด้านล่าง' : '✅ เปิดใช้ PIN อยู่ แอปจะขอ PIN ทุกครั้งที่เปิด');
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
        const recGroup = document.getElementById('pinRecoveryGroup');
        if (recGroup) recGroup.style.display = readRecovery() ? 'none' : '';
      }

      function clearPinInputs() {
        ['pinCurrentInput', 'pinNewInput', 'pinConfirmInput', 'pinRecoveryIdInput', 'pinRecoveryBirthInput'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
      }

      const pinFormEl = document.getElementById('pinForm');
      if (pinFormEl) {
        pinFormEl.addEventListener('submit', (e) => {
          e.preventDefault();
          const has = !!readPinRecord();
          const cur = (document.getElementById('pinCurrentInput').value || '').trim();
          const pin = (document.getElementById('pinNewInput').value || '').trim();
          const again = (document.getElementById('pinConfirmInput').value || '').trim();
          if (has && !pinMatches(cur)) { triggerToast('PIN ปัจจุบันไม่ถูกต้อง', '⚠️'); return; }
          if (!/^\d{6}$/.test(pin)) { triggerToast('PIN ต้องเป็นตัวเลข 6 หลัก', '⚠️'); return; }
          if (/^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) { triggerToast('PIN นี้เดาง่ายเกินไป ลองตัวเลขอื่น', '⚠️'); return; }
          if (pin !== again) { triggerToast('PIN ทั้งสองช่องไม่ตรงกัน', '⚠️'); return; }
          const needRecovery = !readRecovery();
          const recId = cleanThaiId((document.getElementById('pinRecoveryIdInput') || {}).value);
          const recBirth = (document.getElementById('pinRecoveryBirthInput') || {}).value;
          if (needRecovery) {
            const rp = recoveryProblem(recId, recBirth);
            if (rp) { triggerToast(rp + ' (ใช้ตั้ง PIN ใหม่ถ้าลืม)', '⚠️'); return; }
          }
          const salt = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
          const prev = readPinRecord();
          const chosenLock = parseInt((document.getElementById('pinAutoLockSelect') || {}).value, 10);
          if (!writePinRecord({ salt, hash: hashPin(pin, salt), len: 6, autoLock: [0, 3, 5].includes(chosenLock) ? chosenLock : (prev ? autoLockMinutes() : 0) })) {
            triggerToast('บันทึก PIN ไม่สำเร็จ (พื้นที่เครื่องเต็ม)', '⚠️');
            return;
          }
          if (needRecovery) writeRecovery(idLast4(recId), recBirth);
          clearPinInputs();
          renderAll();
          triggerToast(has ? 'เปลี่ยน PIN แล้ว' : 'ตั้ง PIN แล้ว ถ้าลืม ใช้เลขบัตร 4 ตัวท้าย + วันเกิดตั้งใหม่ได้ที่หน้าล็อก', '🔒', { duration: 7000 });
        });
      }

      const pinRemoveBtnEl = document.getElementById('pinRemoveBtn');
      if (pinRemoveBtnEl) {
        pinRemoveBtnEl.addEventListener('click', () => {
          const cur = (document.getElementById('pinCurrentInput').value || '').trim();
          if (!pinMatches(cur)) { triggerToast('ใส่ PIN ปัจจุบันในช่องแรกก่อน เพื่อปิดการล็อก', '⚠️'); return; }
          writePinRecord(null);
          writeRecovery(null);
          clearPinInputs();
          renderAll();
          triggerToast('ปิดการล็อกด้วย PIN แล้ว (ลบข้อมูลกู้คืน PIN ด้วย)', '🔓');
        });
      }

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

      // ----- personal info, PIN recovery, greetings -----
      // Last 4 digits of the ID card + birthday, kept as a salted hash inside the app data (state.pinRecovery),
      // so they are in the backup file and the IndexedDB copy too. Older records (v1) used all 13 digits.
      const PIN_RECOVERY_KEY = 'jamnian_pin_recovery_v1'; // old separate key, moved into the app data at start

      function readRecovery() {
        const r = state && state.pinRecovery;
        if (r && typeof r.hash === 'string' && typeof r.salt === 'string') return r;
        try {
          const old = JSON.parse(localStorage.getItem(PIN_RECOVERY_KEY) || 'null');
          if (old && typeof old.hash === 'string' && typeof old.salt === 'string') return { salt: old.salt, hash: old.hash, v: 1 };
        } catch (e) {}
        return null;
      }

      function migrateRecoveryIntoState() {
        try {
          const raw = localStorage.getItem(PIN_RECOVERY_KEY);
          if (!raw) return;
          const old = JSON.parse(raw);
          if (!(state.pinRecovery && state.pinRecovery.hash) && old && typeof old.hash === 'string' && typeof old.salt === 'string') {
            state.pinRecovery = { salt: old.salt, hash: old.hash, v: 1 };
            saveState();
          }
        } catch (e) {}
      }

      function writeRecovery(last4, birth) {
        try { localStorage.removeItem(PIN_RECOVERY_KEY); } catch (e) {}
        if (!last4) {
          state.pinRecovery = null;
        } else {
          const salt = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
          state.pinRecovery = { salt, hash: hashPin(last4 + '|' + birth, salt), v: 2 };
        }
        markDataModified();
        return true;
      }

      function cleanThaiId(raw) {
        return String(raw || '').replace(/[\s-]/g, '');
      }

      // 4 digits, or all 13 (then the last 4 are used)
      function idLast4(raw) {
        const d = cleanThaiId(raw);
        if (/^\d{4}$/.test(d)) return d;
        if (/^\d{13}$/.test(d)) return d.slice(-4);
        return '';
      }

      function recoveryProblem(raw, birth) {
        if (!idLast4(raw)) return 'ใส่เลขบัตรประชาชน 4 ตัวท้าย (ตัวเลข 4 หลัก)';
        if (!isDateStr(birth) || birth > todayStr) return 'เลือกวันเกิดให้ถูกต้อง';
        return '';
      }

      function recoveryIsOld() {
        const rec = readRecovery();
        return !!rec && rec.v !== 2;
      }

      function recoveryMatches(raw, birth) {
        const rec = readRecovery();
        if (!rec) return false;
        const d = cleanThaiId(raw);
        if (rec.v === 2) {
          const l4 = idLast4(d);
          return !!l4 && hashPin(l4 + '|' + birth, rec.salt) === rec.hash;
        }
        return /^\d{13}$/.test(d) && hashPin(d + '|' + birth, rec.salt) === rec.hash;
      }

      function pinProblem(pin) {
        if (!/^\d{6}$/.test(pin)) return 'PIN ต้องเป็นตัวเลข 6 หลัก';
        if (/^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) return 'PIN นี้เดาง่ายเกินไป ลองตัวเลขอื่น';
        return '';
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
        if (el) el.textContent = displayName() ? `${partOfDayGreeting()} ${displayName()}` : 'บันทึกรายรับ-รายจ่ายอัจฉริยะ';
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
        const hasPin = !!readPinRecord();
        const hasRec = !!readRecovery();
        const status = document.getElementById('profileRecoveryStatus');
        if (status) {
          status.textContent = !hasPin
            ? 'ยังไม่ได้ตั้ง PIN'
            : (!hasRec ? '⚠️ ยังไม่ได้ตั้ง'
              : (recoveryIsOld() ? '⚠️ ตั้งไว้แบบเดิม 13 หลัก • บันทึกใหม่ด้วย 4 ตัวท้ายได้ด้านล่าง'
                : '✅ ตั้งแล้ว (เลขบัตร 4 ตัวท้าย + วันเกิด)'));
        }
        const fields = document.getElementById('profileRecoveryFields');
        const form = document.getElementById('profileRecoveryForm');
        if (form) form.style.display = hasPin ? '' : 'none';
        if (!hasPin || !hasRec) profileRecoveryEditing = false;
        if (fields) fields.style.display = hasPin && (!hasRec || profileRecoveryEditing) ? '' : 'none';
        const editBtn = document.getElementById('profileRecoveryEditBtn');
        if (editBtn) editBtn.style.display = hasPin && hasRec && !profileRecoveryEditing ? '' : 'none';
      }

      var profileRecoveryEditing = false;
      const profileRecoveryEditBtnEl = document.getElementById('profileRecoveryEditBtn');
      if (profileRecoveryEditBtnEl) {
        profileRecoveryEditBtnEl.addEventListener('click', () => {
          profileRecoveryEditing = true;
          renderProfileSettings();
          const pinEl = document.getElementById('profileRecoveryPin');
          if (pinEl) pinEl.focus();
        });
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

      const profileRecoveryFormEl = document.getElementById('profileRecoveryForm');
      if (profileRecoveryFormEl) {
        profileRecoveryFormEl.addEventListener('submit', (e) => {
          e.preventDefault();
          const pin = (document.getElementById('profileRecoveryPin').value || '').trim();
          const id = cleanThaiId(document.getElementById('profileRecoveryId').value);
          const birth = document.getElementById('profileRecoveryBirth').value;
          if (!pinMatches(pin)) { triggerToast('PIN ปัจจุบันไม่ถูกต้อง', '⚠️'); return; }
          const problem = recoveryProblem(id, birth);
          if (problem) { triggerToast(problem, '⚠️'); return; }
          if (!writeRecovery(idLast4(id), birth)) { triggerToast('บันทึกไม่สำเร็จ (พื้นที่เครื่องเต็ม)', '⚠️'); return; }
          ['profileRecoveryPin', 'profileRecoveryId', 'profileRecoveryBirth'].forEach(x => { const el = document.getElementById(x); if (el) el.value = ''; });
          profileRecoveryEditing = false;
          renderAll();
          triggerToast('บันทึกข้อมูลกู้คืน PIN แล้ว', '🪪');
        });
      }

      // Forgot PIN on the lock screen: ID card number + birthday -> new PIN, data kept
      let resetFailCount = 0;
      let resetBlockedUntil = 0;
      function resetPinWithRecovery() {
        const err = document.getElementById('pinResetError');
        const say = t => { if (err) err.textContent = t; };
        if (Date.now() < resetBlockedUntil) { say(`ลองผิดหลายครั้ง รอ ${Math.ceil((resetBlockedUntil - Date.now()) / 1000)} วินาที`); return; }
        const id = cleanThaiId(document.getElementById('pinResetId').value);
        const birth = document.getElementById('pinResetBirth').value;
        const pin = (document.getElementById('pinResetNew').value || '').trim();
        const again = (document.getElementById('pinResetConfirm').value || '').trim();
        const oldRec = recoveryIsOld();
        const formatProblem = oldRec
          ? (!/^\d{13}$/.test(id) ? 'ข้อมูลนี้ตั้งไว้แบบเดิม ครั้งนี้ใส่เลขบัตรครบ 13 หลัก' : (!isDateStr(birth) ? 'เลือกวันเกิดให้ถูกต้อง' : ''))
          : recoveryProblem(id, birth);
        if (formatProblem) { say(formatProblem); return; }
        if (!recoveryMatches(id, birth)) {
          resetFailCount++;
          if (resetFailCount >= 5) { resetFailCount = 0; resetBlockedUntil = Date.now() + 60000; say('ข้อมูลไม่ตรง 5 ครั้ง รอ 60 วินาทีแล้วลองใหม่'); }
          else say(`เลขบัตรหรือวันเกิดไม่ตรงกับที่ตั้งไว้ (เหลืออีก ${5 - resetFailCount} ครั้งก่อนต้องรอ)`);
          return;
        }
        const p = pinProblem(pin);
        if (p) { say(p); return; }
        if (pin !== again) { say('PIN ใหม่ทั้งสองช่องไม่ตรงกัน'); return; }
        const prev = readPinRecord();
        const salt = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        if (!writePinRecord({ salt, hash: hashPin(pin, salt), len: 6, autoLock: prev ? autoLockMinutes() : 0 })) { say('บันทึก PIN ไม่สำเร็จ'); return; }
        if (oldRec) writeRecovery(id.slice(-4), birth); // upgrade to the 4-digit form
        resetFailCount = 0;
        ['pinResetId', 'pinResetBirth', 'pinResetNew', 'pinResetConfirm'].forEach(x => { const el = document.getElementById(x); if (el) el.value = ''; });
        say('');
        unlockApp();
        renderAll();
        triggerToast('ตั้ง PIN ใหม่แล้ว ข้อมูลยังอยู่ครบ', '🔓', { duration: 6000 });
      }
      const pinResetBtnEl = document.getElementById('pinResetBtn');
      if (pinResetBtnEl) pinResetBtnEl.addEventListener('click', resetPinWithRecovery);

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
      if (readPinRecord()) lockApp(); else document.documentElement.classList.remove('pin-locked');

      // localStorage lost after a restart, IndexedDB kept: bring the PIN back and lock before anything is shown.
      function finishPinRestore() { document.documentElement.classList.remove('pin-pending'); }
      idbGet('pin_record', function (saved) {
        const local = readPinRecord();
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

