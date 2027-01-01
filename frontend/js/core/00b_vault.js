      // ---------- 🔐 1.52: data encrypted with the PIN (Web Crypto) ----------
      // With a PIN set, the saved data is AES-GCM ciphertext. A random data key (DEK) locks the data; the PIN, stretched with
      // PBKDF2-SHA256 (600,000 rounds), locks the DEK ("wrap"). Changing the PIN only re-wraps the DEK. There is no other
      // way to open the data: a forgotten PIN means clearing the phone and restoring a backup file (that also needs its PIN).
      // Encrypted data lives under its own keys, so an older app version never overwrites it with empty data.
      var VAULT_LS_KEY = 'jamnian_vault_v6';   // localStorage: { enc:'jn1', iv, ct, savedAt }
      var VAULT_IDB_KEY = 'vault_state';       // IndexedDB copy of the same envelope
      var VAULT_PIN_LS_KEY = 'jamnian_pin_v1'; // the PIN record (same key as before; v:2 records hold the wrapped DEK)
      var VAULT_KDF_ITER = 600000;
      var vaultKey = null;    // the DEK while the data is open; null when there is no PIN (data saved as plain JSON)
      var vaultSealed = null; // { local, idb } encrypted envelopes read at start and not opened yet (waiting for the PIN)
      var vaultSaveSeq = 0;
      // 1.53: set once the encrypted data was cleared or the PIN switched off in this session. A start-up read of the
      // IndexedDB copy that comes back later (it was asked for before the clearing) must not bring the old data back.
      var vaultForgotten = false;

      function vaultCryptoReady() {
        try { return !!(window.crypto && window.crypto.subtle && typeof window.crypto.getRandomValues === 'function' && typeof TextEncoder === 'function'); }
        catch (e) { return false; }
      }
      function vaultB64(buf) {
        const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
        let s = '';
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return btoa(s);
      }
      function vaultUnB64(str) {
        const s = atob(String(str || ''));
        const out = new Uint8Array(s.length);
        for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
        return out;
      }
      function vaultRandom(n) { return window.crypto.getRandomValues(new Uint8Array(n)); }
      function isVaultEnvelope(o) {
        return !!o && typeof o === 'object' && o.enc === 'jn1' && typeof o.iv === 'string' && typeof o.ct === 'string';
      }
      function isVaultPinRecord(rec) {
        return !!rec && typeof rec === 'object' && rec.v === 2 && typeof rec.salt === 'string' &&
          !!rec.wrap && typeof rec.wrap.iv === 'string' && typeof rec.wrap.ct === 'string';
      }
      async function vaultDeriveKek(pin, saltB64, iter) {
        const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveKey']);
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: vaultUnB64(saltB64), iterations: iter, hash: 'SHA-256' },
          base, { name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey']);
      }
      function vaultNewDek() {
        return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
      }
      // A new PIN record for this DEK (no hash of the PIN is kept: the only check is opening the wrapped key)
      async function vaultMakePinRecord(pin, dek, extra) {
        const salt = vaultB64(vaultRandom(16));
        const kek = await vaultDeriveKek(pin, salt, VAULT_KDF_ITER);
        const iv = vaultRandom(12);
        const wrapped = await crypto.subtle.wrapKey('raw', dek, kek, { name: 'AES-GCM', iv });
        return Object.assign({ v: 2, kdf: 'PBKDF2-SHA256', iter: VAULT_KDF_ITER, salt, wrap: { iv: vaultB64(iv), ct: vaultB64(wrapped) }, len: 6 }, extra || {});
      }
      // 1.57: the rounds come from the record (a backup file can carry its own). Too few would be weak, too many would
      // freeze the phone, so only 100,000 to 2,000,000 are accepted (missing = the app's own 600,000).
      function vaultIterOk(iter) {
        if (iter == null) return true;
        const n = Number(iter);
        return Number.isInteger(n) && n >= 100000 && n <= 2000000;
      }
      // The DEK if the PIN is right, otherwise null
      async function vaultOpenPinRecord(rec, pin) {
        if (!isVaultPinRecord(rec) || !vaultCryptoReady()) return null;
        if (!vaultIterOk(rec.iter)) return null;
        try {
          const iter = Number(rec.iter) > 0 ? Number(rec.iter) : VAULT_KDF_ITER;
          const kek = await vaultDeriveKek(pin, rec.salt, iter);
          return await crypto.subtle.unwrapKey('raw', vaultUnB64(rec.wrap.ct), kek, { name: 'AES-GCM', iv: vaultUnB64(rec.wrap.iv) },
            { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
        } catch (e) { return null; }
      }
      async function vaultEncryptText(dek, text, savedAt) {
        const iv = vaultRandom(12);
        const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, dek, new TextEncoder().encode(text));
        return { enc: 'jn1', iv: vaultB64(iv), ct: vaultB64(ct), savedAt: Number(savedAt) || 0 };
      }
      async function vaultDecryptText(dek, env) {
        const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: vaultUnB64(env.iv) }, dek, vaultUnB64(env.ct));
        return new TextDecoder().decode(pt);
      }
      // Writes the current data encrypted (the newest save wins), and removes the plain copies
      function vaultWriteState(onFail) {
        const seq = ++vaultSaveSeq;
        const key = vaultKey;
        const text = JSON.stringify(state);
        const savedAt = state.savedAt;
        // 1.54: display settings stay readable next to the ciphertext, so the PIN lock screen already looks the way the
        // user set the app (dark mode, language, text size). They say nothing about the user's money.
        const ui = { theme: state.theme, lang: state.lang, uiScale: state.uiScale, simpleMode: state.simpleMode, dateEra: state.dateEra, pinHaptics: state.pinHaptics };
        // 1.70: the "forgot PIN" screen says what clearing would remove: the number of entries and the last backup day
        // (no amounts, names or notes)
        const meta = { count: state.transactions.length, lastBackup: state.everExported && isDateStr(state.lastVaultExportDate) ? state.lastVaultExportDate : '' };
        vaultEncryptText(key, text, savedAt).then(env => {
          if (seq !== vaultSaveSeq || key !== vaultKey) return;
          env.ui = ui;
          env.meta = meta;
          let ok = true;
          try { localStorage.setItem(VAULT_LS_KEY, JSON.stringify(env)); } catch (e) { ok = false; }
          // 2.0: the plain copies go only after the encrypted one is safely written
          if (ok) { try { localStorage.removeItem(STORAGE_KEY); } catch (e) {} }
          if (idbBootDone) { idbPut(VAULT_IDB_KEY, env); if (ok) idbPut('app_state', null); }
          if (!ok && onFail) onFail();
        }).catch(() => { if (onFail) onFail(); });
      }
      // The PIN was switched off (or the phone was cleared): forget the key and the encrypted copies
      function vaultForget() {
        vaultForgotten = true;
        vaultKey = null;
        vaultSealed = null;
        vaultSaveSeq++;
        try { localStorage.removeItem(VAULT_LS_KEY); } catch (e) {}
        idbPut(VAULT_IDB_KEY, null);
      }
      // 1.54: while the data is locked, the lock screen uses the display settings saved next to it.
      // Data saved by 1.52-1.53 has none yet: then the theme comes from its own small key (as the <head> script does).
      function vaultApplyUi(ui) {
        if (!ui || typeof ui !== 'object') {
          try { const t = localStorage.getItem('jamnian_theme_v1'); if (t === 'dark' || t === 'system') state.theme = t; } catch (e) {}
          return;
        }
        if (ui.theme === 'light' || ui.theme === 'dark' || ui.theme === 'system') state.theme = ui.theme;
        if (ui.lang === 'th' || ui.lang === 'en') state.lang = ui.lang;
        if (ui.uiScale === 'normal' || ui.uiScale === 'large' || ui.uiScale === 'xlarge') state.uiScale = ui.uiScale;
        if (typeof ui.simpleMode === 'boolean') state.simpleMode = ui.simpleMode;
        if (ui.dateEra === 'be' || ui.dateEra === 'ce' || ui.dateEra === 'en') state.dateEra = ui.dateEra;
        if (typeof ui.pinHaptics === 'boolean') state.pinHaptics = ui.pinHaptics;
      }

      // Open the data read at start with the DEK. true = opened (state now holds it)
      async function vaultOpenSealed(dek) {
        if (!vaultSealed) return true;
        const list = [vaultSealed.local, vaultSealed.idb].filter(isVaultEnvelope).sort((a, b) => (Number(b.savedAt) || 0) - (Number(a.savedAt) || 0));
        for (const env of list) {
          try {
            const parsed = JSON.parse(await vaultDecryptText(dek, env));
            vaultSealed = null;
            vaultKey = dek;
            state = createFreshDefaultState();
            hydrateParsedState(parsed);
            runStartupMigrations();
            syncFormControlsFromState();
            if (typeof showHistoryCycle === 'function') showHistoryCycle(); // 1.67: the list starts on รายวัน (today)
            saveState();
            renderAll();
            if (typeof updateChatPreview === 'function') updateChatPreview(false);
            return true;
          } catch (e) {}
        }
        return false;
      }
