      // --- 📦 ROBUST EXCEL & JSON IMPORT/EXPORT ---
      // Spreadsheet programs run text that starts with = + - @ as a formula. Neutralise it.
      function csvCell(value) {
        let text = String(value == null ? '' : value);
        if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
        return '"' + text.replace(/"/g, '""') + '"';
      }

      // 1.58: list = the entries of the chosen period (fallback when the Excel library could not load)
      window.exportCsvFile = exportCsvFile; // (also used by the tests: the CSV export and import round trip)
      function exportCsvFile(exportDate, list) {
        const headers = ['วันที่ (Date)', 'บัญชีต้นทาง (Account)', 'ไปยังบัญชีปลายทาง (To Account)', 'รายการ (Description)', 'หมวดหมู่ (Tag)', 'ประเภท (Type)', 'สกุลเงิน (Currency)', 'จำนวนเงิน (Amount)', 'เวลา (Time)',
          // 2.0: at the end (the columns before keep their places): what arrived in the destination wallet of a cross-currency transfer
          'ยอดที่ได้รับ (Received Amount)', 'สกุลที่ได้รับ (Received Currency)'];
        // 1.82: the exact time, or the period of the day the user picked (as in Excel)
        const csvTime = t => { if (t.time) return t.time; const p = periodInfo(txPeriod(t)); return p ? p.th : ''; };
        const csvLines = [
          headers.join(','),
          ...(Array.isArray(list) ? list : state.transactions).map(t => [
            csvCell(t.date),
            csvCell(t.accountName || 'บัญชีหลัก'),
            csvCell(t.toAccountName || ''),
            csvCell(t.note || ''),
            csvCell(t.tagName || ''),
            t.type === 'income' ? 'รายรับ' : (t.type === 'transfer' ? 'โอนเงิน' : 'รายจ่าย'),
            normalizeCurrencyCode(t.currency),
            t.amount,
            csvCell(csvTime(t)),
            isFxTransfer(t) ? t.toAmount : '',
            isFxTransfer(t) ? normalizeCurrencyCode(t.toCurrency) : ''
          ].join(','))
        ];
        const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `JamNian_บันทึก_${exportDate}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        showPortabilityNotice('ส่งออกไฟล์ CSV เรียบร้อยแล้ว', false);
      }

      // 1.58: the button first asks for the period (see 16b_excel_export.js)
      exportExcelBtn.addEventListener('click', () => window.openExcelExport());

      window.triggerExportVaultJson = async function(fromWizard) {
        // Build the file with "backed up" markers, but only commit them to the live state once delivery is confirmed.
        let jsonString;
        try { jsonString = await buildBackupJson(true); }
        catch (e) { triggerToast('สร้างไฟล์สำรองไม่สำเร็จ', '⚠️'); return false; }
        const fileName = 'JamNian_Vault_' + todayStr + '.json'; // 2.0: the day in the name, so older backups are not replaced

        let delivered = false;
        let cancelled = false;
        try {
          if (navigator.canShare && typeof File !== 'undefined') {
            const file = new File([jsonString], fileName, { type: 'application/json' });
            if (navigator.canShare({ files: [file] })) {
              // Pass ONLY files: [file] without any text/title parameters to prevent iOS from creating a separate .txt file!
              await navigator.share({ files: [file] });
              delivered = true;
            }
          }
        } catch (shareErr) {
          if (shareErr && shareErr.name === 'AbortError') {
            cancelled = true;
          }
        }

        if (cancelled) {
          triggerToast('ยกเลิกแล้ว ยังไม่ได้สำรองข้อมูล', '⚠️');
          return false;
        }

        if (!delivered) {
          try {
            const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const downloadAnchor = document.createElement('a');
            downloadAnchor.href = url;
            downloadAnchor.setAttribute('download', fileName);
            downloadAnchor.style.display = 'none';
            document.body.appendChild(downloadAnchor);
            downloadAnchor.click();
            setTimeout(() => {
              try {
                document.body.removeChild(downloadAnchor);
                URL.revokeObjectURL(url);
              } catch (e) {}
            }, 2000);
            delivered = true;
          } catch (err) {
            console.warn('Sandbox blocked download:', err);
          }
        }

        if (!delivered) {
          triggerToast('สำรองข้อมูลไม่สำเร็จ', '⚠️');
          return false;
        }

        state.unsavedChangesCount = 0;
        state.vaultInitialized = true;
        state.everExported = true;
        state.lastVaultExportDate = todayStr;
        state.backupRemindDay = todayStr; state.backupRemindDue = false; // 1.77: backed up: no reminder until tomorrow
        state.lastBackupAt = Date.now();
        state.lastBackupLocked = !!vaultKey; // 1.82: was this file locked with a PIN? (the status box says so)
        saveState();
        if (typeof xpOnBackup === 'function') xpOnBackup(); // 2.0: EXP for a real backup (once a day)
        renderBudgetSection();
        if (typeof updateNotificationCenterBadge === 'function') updateNotificationCenterBadge(); // the reminder goes away at once

        const wizardStatus = document.getElementById('wizardVaultStatusText');
        if (wizardStatus) {
          wizardStatus.textContent = '✅ สำรองข้อมูลแล้ว';
          wizardStatus.className = 'text-xs text-emerald-700 font-bold text-center pt-0.5';
        }
        // 1.57: with a PIN the file is locked by it; remind to keep the file private
        triggerToast('สำรองข้อมูลแล้ว ✅' + (vaultKey ? tr(' • ไฟล์ล็อกด้วย PIN เก็บไว้กับตัว อย่าส่งให้คนอื่น', ' • locked with your PIN: keep it to yourself, do not send it to anyone') : ''), '💾', vaultKey ? { duration: 6000 } : undefined);
        return true;
      };

      window.triggerImportVaultJson = function() {
        if (jsonFileInput) jsonFileInput.click();
      };


      jsonFileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        // 1.57: a real backup is far below this (about 1 MB for 5,000 entries); a huge file could freeze the phone
        if (file.size > 20 * 1024 * 1024) {
          jsonFileInput.value = '';
          triggerToast(tr('ไฟล์ใหญ่เกินไป (เกิน 20 MB) ไม่ใช่ไฟล์สำรองของ JamNian', 'File too large (over 20 MB): not a JamNian backup'), '⚠️');
          return;
        }

        const reader = new FileReader();
        reader.onload = function (evt) {
          try {
            const parsed = JSON.parse(evt.target.result);
            pendingVaultAdopt = null;
            if (isEncryptedBackup(parsed)) askPinForBackup(parsed);
            else if (isBackupData(parsed)) startRestore(parsed, 'file');
            else {
              triggerToast('รูปแบบไฟล์ .json ไม่ถูกต้อง', '⚠️');
            }
          } catch (err) {
            triggerToast('ไม่สามารถอ่านไฟล์ .json ได้', '⚠️');
          }
          jsonFileInput.value = '';
        };
        reader.readAsText(file);
      });

      // The backup file content.
      // 1.52: with a PIN, the file is encrypted with the same data key, and carries the PIN-wrapped key: opening the file
      // needs the PIN that was in use when it was made. Without a PIN the file is plain JSON, as before.
      window.buildBackupJson = buildBackupJson; // for the tests
      async function buildBackupJson(pretty) {
        const exportedState = Object.assign({}, state, {
          unsavedChangesCount: 0,
          vaultInitialized: true,
          everExported: true,
          lastVaultExportDate: todayStr,
          savedAt: Date.now(),
          // which app made the file (old apps ignore these two fields)
          appVersion: APP_VERSION,
          build: appBuildId || ''
        });
        delete exportedState.pinRecovery;
        const pinRec = readPinRecord();
        if (vaultKey && isVaultPinRecord(pinRec)) {
          const env = await vaultEncryptText(vaultKey, JSON.stringify(exportedState), exportedState.savedAt);
          const lock = { v: 2, kdf: pinRec.kdf, iter: pinRec.iter, salt: pinRec.salt, wrap: pinRec.wrap, len: pinRec.len, autoLock: pinRec.autoLock };
          return JSON.stringify({ jamnianBackup: 'encrypted-1', appVersion: APP_VERSION, build: appBuildId || '', savedAt: exportedState.savedAt,
            count: state.transactions.length, pinLock: lock, vault: env }, null, pretty ? 2 : 0);
        }
        // 1.57: a plain backup no longer carries the old-style PIN hash (it could be guessed from the file)
        delete exportedState.pinLock;
        return JSON.stringify(exportedState, null, pretty ? 2 : 0);
      }
      // 1.70: the PIN record taken over from an encrypted backup: only { v, kdf, iter, salt, wrap, len, autoLock }, each checked
      function cleanBackupPinRecord(rec) {
        if (!isVaultPinRecord(rec) || !vaultIterOk(rec.iter)) return null;
        const b64 = (s, max) => typeof s === 'string' && s.length > 0 && s.length <= max && /^[A-Za-z0-9+/=_-]+$/.test(s);
        if (rec.kdf != null && rec.kdf !== 'PBKDF2-SHA256') return null;
        if (!b64(rec.salt, 64) || !b64(rec.wrap.iv, 64) || !b64(rec.wrap.ct, 256)) return null;
        const out = { v: 2, kdf: 'PBKDF2-SHA256', salt: rec.salt, wrap: { iv: rec.wrap.iv, ct: rec.wrap.ct },
          len: rec.len === 4 ? 4 : 6, autoLock: [0, 3, 5].includes(rec.autoLock) ? rec.autoLock : 0 };
        if (rec.iter != null) out.iter = Number(rec.iter);
        return out;
      }
      window.cleanBackupPinRecord = cleanBackupPinRecord; // for the tests (a pure check, changes nothing)
      function isEncryptedBackup(parsed) {
        return !!parsed && typeof parsed === 'object' && parsed.jamnianBackup === 'encrypted-1' && isVaultPinRecord(parsed.pinLock) && vaultIterOk(parsed.pinLock.iter) && isVaultEnvelope(parsed.vault);
      }

      // ----- 1.52: opening an encrypted backup file: ask for the PIN it was made with -----
      var pendingVaultAdopt = null; // { rec, dek } from the file, used by applyRestore when this phone has no PIN
      let encryptedBackupPending = null;
      let backupPinFails = 0, backupPinBlockedUntil = 0, backupPinBusy = false;
      function askPinForBackup(parsed) {
        encryptedBackupPending = parsed;
        const m = document.getElementById('backupPinModal');
        const input = document.getElementById('backupPinInput');
        const err = document.getElementById('backupPinError');
        if (!m || !input) { triggerToast('เปิดไฟล์ที่ล็อกด้วย PIN ไม่ได้', '⚠️'); return; }
        input.value = '';
        input.maxLength = parsed.pinLock.len === 4 ? 4 : 6;
        if (err) err.textContent = '';
        m.style.display = 'flex';
        setTimeout(() => { try { input.focus(); } catch (e) {} }, 50);
      }
      function closeBackupPinModal() {
        encryptedBackupPending = null;
        const m = document.getElementById('backupPinModal');
        if (m) m.style.display = 'none';
      }
      async function submitBackupPin() {
        const parsed = encryptedBackupPending;
        const input = document.getElementById('backupPinInput');
        const err = document.getElementById('backupPinError');
        const say = t => { if (err) err.textContent = t; };
        if (!parsed || !input || backupPinBusy) return;
        if (Date.now() < backupPinBlockedUntil) { say(tr('ใส่ผิดหลายครั้ง รอ ' + Math.ceil((backupPinBlockedUntil - Date.now()) / 1000) + ' วินาที', 'Too many tries. Wait ' + Math.ceil((backupPinBlockedUntil - Date.now()) / 1000) + ' s')); return; }
        const pin = (input.value || '').trim();
        if (!/^\d{4,6}$/.test(pin)) { say(tr('ใส่ PIN ที่ใช้ตอนสำรองไฟล์นี้', 'Enter the PIN used when this file was made')); return; }
        backupPinBusy = true;
        say(tr('กำลังเปิดไฟล์…', 'Opening the file…'));
        try {
          const dek = await vaultOpenPinRecord(parsed.pinLock, pin);
          if (!dek) {
            backupPinFails++;
            input.value = '';
            if (backupPinFails >= 5) { backupPinFails = 0; backupPinBlockedUntil = Date.now() + 30000; say(tr('ใส่ผิด 5 ครั้ง รอ 30 วินาทีแล้วลองใหม่', 'Wrong 5 times. Wait 30 seconds')); }
            else say(tr('PIN ไม่ตรงกับไฟล์นี้', 'This PIN does not open the file'));
            return;
          }
          let data;
          try { data = JSON.parse(await vaultDecryptText(dek, parsed.vault)); }
          catch (e) { say(tr('ไฟล์เสีย อ่านข้อมูลไม่ได้', 'The file is damaged')); return; }
          if (!isBackupData(data)) { say(tr('ไฟล์เสีย อ่านข้อมูลไม่ได้', 'The file is damaged')); return; }
          backupPinFails = 0;
          closeBackupPinModal();
          pendingVaultAdopt = { rec: parsed.pinLock, dek };
          startRestore(data, 'file');
        } finally { backupPinBusy = false; }
      }
      (function wireBackupPin() {
        const form = document.getElementById('backupPinForm');
        if (form) form.addEventListener('submit', e => { e.preventDefault(); submitBackupPin(); });
        const cancel = document.getElementById('backupPinCancelBtn');
        if (cancel) cancel.addEventListener('click', closeBackupPinModal);
      })();

      // 1.82: the old home backup card and line (gone since 1.74) were removed; the backup status is in Settings → ข้อมูลและการสำรอง

      // ----- first backup: after 5 entries, show how (once) -----
      function maybeFirstBackupTip(tries) {
        if (state.firstBackupTipShown || state.everExported || state.transactions.length < 5) return;
        // never cover another message (e.g. "Undo" or "learned this word"): wait for it to go, at most 3 times
        const t = document.getElementById('toastNotification');
        if (t && t.classList.contains('opacity-100')) { if ((tries || 0) < 3) setTimeout(() => maybeFirstBackupTip((tries || 0) + 1), 3500); return; }
        state.firstBackupTipShown = true;
        saveState();
        // a message with a button (does not block the screen)
        triggerToast('จดครบ 5 รายการแล้ว สำรองเก็บไว้กันข้อมูลหาย: แตะสำรอง → "บันทึกไปยังไฟล์" → iCloud Drive', '💾', { label: 'สำรอง', duration: 9000, onClick: () => window.triggerExportVaultJson() });
      }

      // ----- install helper (phone browser, app not on the home screen yet) -----
      function inAppBrowser() { return /FBAN|FBAV|Instagram|Line\/|LIFF|MicroMessenger|TikTok/i.test(navigator.userAgent || ''); }
      function runningAsApp() {
        try { if (window.matchMedia && matchMedia('(display-mode: standalone)').matches) return true; } catch (e) {}
        return navigator.standalone === true;
      }
      function renderInstallHelp() {
        const card = document.getElementById('installHelpCard');
        if (!card) return;
        const ua = navigator.userAgent || '';
        const phone = /iPhone|iPad|iPod|Android/i.test(ua);
        // 1.51: "ซ่อน" hides the card for 7 days only. A browser that is not installed may lose the data
        // (Safari clears a site's storage after 7 days without a visit), so the card comes back.
        if (state.installHelpHidden && !isDateStr(state.installHelpHiddenOn)) { state.installHelpHiddenOn = todayStr; state.installHelpHidden = false; saveState(); }
        const hiddenOn = state.installHelpHiddenOn;
        const hiddenNow = isDateStr(hiddenOn) && (parseLocalDate(todayStr) - parseLocalDate(hiddenOn)) / 86400000 < 7;
        const show = location.protocol === 'https:' && phone && !runningAsApp() && !hiddenNow;
        card.style.display = show ? '' : 'none';
        if (!show) return;
        const inApp = inAppBrowser();
        const android = /Android/i.test(ua);
        const sf = document.getElementById('installHelpSafari');
        const an = document.getElementById('installHelpAndroid');
        const ia = document.getElementById('installHelpInApp');
        if (sf) sf.style.display = !inApp && !android ? '' : 'none';
        if (an) an.style.display = !inApp && android ? '' : 'none';
        if (ia) ia.style.display = inApp ? '' : 'none';
      }
      (function wireInstallHelp() {
        const hide = document.getElementById('installHelpHideBtn');
        if (hide) hide.addEventListener('click', () => { state.installHelpHiddenOn = todayStr; state.installHelpHidden = false; saveState(); renderInstallHelp(); });
        const copy = document.getElementById('installCopyLinkBtn');
        if (copy) copy.addEventListener('click', async () => {
          const url = location.origin + location.pathname;
          try { await navigator.clipboard.writeText(url); triggerToast('คัดลอกลิงก์แล้ว เปิด Safari แล้ววางในช่องที่อยู่', '📋'); }
          catch (e) { triggerToast(url, '📋', { duration: 8000 }); }
        });
      })();

      // ----- date boxes: show the app's own short date on one line (tap still opens the phone's date picker) -----
      function dateLabelText(input) {
        const v = input.value;
        if (!isDateStr(v)) return '';
        // birthdays need the full year; everything else uses the short app style ("27 พ.ย. 69" / "27-Nov-26")
        if (/birth/i.test(input.id || '')) {
          const y = parseInt(v.slice(0, 4), 10), m = parseInt(v.slice(5, 7), 10), d = parseInt(v.slice(8, 10), 10);
          if (isEn() || dateEra() === 'en') return d + ' ' + displayMonthName(m) + ' ' + y;
          return d + ' ' + displayMonthName(m) + ' ' + (dateEra() === 'ce' ? y : y + 543);
        }
        return fmtDate(v);
      }
      var dateLabelsIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      function syncDateLabels() {
        document.querySelectorAll('input[type="date"]').forEach(input => {
          if (!input.classList.contains('input')) return;
          let wrap = input.parentElement;
          if (!wrap || !wrap.classList.contains('date-wrap')) {
            wrap = document.createElement('span');
            wrap.className = 'date-wrap';
            input.parentNode.insertBefore(wrap, input);
            wrap.appendChild(input);
            const lab = document.createElement('span');
            lab.className = 'date-label';
            lab.setAttribute('aria-hidden', 'true');
            lab.innerHTML = '<span class="dl-text"></span>' + (dateLabelsIOS ? '<span class="dl-icon">📅</span>' : '');
            wrap.appendChild(lab);
            input.addEventListener('input', syncDateLabels);
            input.addEventListener('change', syncDateLabels);
          }
          const lab = wrap.querySelector('.date-label');
          const text = lab && lab.querySelector('.dl-text');
          if (!text) return;
          const t = dateLabelText(input);
          const shown = t || tr('แตะเพื่อเลือกวันที่', 'Tap to pick a date');
          const changed = text.textContent !== shown || lab.__fitW !== wrap.clientWidth;
          if (text.textContent !== shown) text.textContent = shown;
          lab.classList.toggle('is-empty', !t);
          // narrow phone + big text: make the date a little smaller (down to 70%) so it stays whole on one line
          if (changed && wrap.clientWidth > 0) {
            lab.__fitW = wrap.clientWidth;
            const baseRem = input.classList.contains('text-sm') ? 0.875 : 0.95;
            const icon = lab.querySelector('.dl-icon');
            if (icon) icon.style.display = '';
            let k = 1;
            lab.style.fontSize = baseRem + 'rem';
            lab.style.paddingLeft = lab.style.paddingRight = '';
            const tight = () => text.scrollWidth > text.clientWidth + 1;
            while (tight() && k > 0.7) { k -= 0.05; lab.style.fontSize = (baseRem * k).toFixed(3) + 'rem'; }
            if (tight() && icon) icon.style.display = 'none'; // still tight: drop the 📅
            if (tight()) { lab.style.paddingLeft = lab.style.paddingRight = '8px'; } // then use less inner space
            while (tight() && k > 0.55) { k -= 0.05; lab.style.fontSize = (baseRem * k).toFixed(3) + 'rem'; }
          }
        });
      }
      setInterval(syncDateLabels, 700); // values set by the app itself (quick ranges, editing) show up too

      function isBackupData(parsed) {
        return !!parsed && typeof parsed === 'object' && (Array.isArray(parsed.transactions) || Array.isArray(parsed.tags));
      }
      // When this phone already has entries, ask: merge (nothing lost) or replace. A new phone just restores.
      let pendingRestore = null;
      // 2.0: this phone has something of its own (not only entries: wallets, goals, bills, installments)
      function phoneHasOwnData() {
        return state.transactions.length > 0 || (state.goals || []).length > 0 || (state.installments || []).length > 0 || (state.debts || []).length > 0 ||
          (state.recurring || []).length > 0 || (state.accounts || []).length > 1 || (state.accounts || []).some(a => Number(a.opening) || Number(a.limit));
      }
      function restoreCountsText(p) {
        const n = k => Array.isArray(p[k]) ? p[k].length : 0;
        let t = `ในไฟล์มี ${n('transactions')} รายการ`;
        if (n('accounts')) t += ` • กระเป๋า ${n('accounts')}`;
        if (n('goals')) t += ` • เป้าหมาย ${n('goals')}`;
        const dates = Array.isArray(p.transactions) ? p.transactions.map(x => x && typeof x.date === 'string' ? x.date.slice(0, 10) : '').filter(isDateStr).sort() : [];
        if (dates.length) t += ` • ${fmtDate(dates[0])} ถึง ${fmtDate(dates[dates.length - 1])}`;
        return t;
      }
      function startRestore(parsed, source) {
        if (!phoneHasOwnData()) { applyRestore(parsed, 'replace', source); return; }
        pendingRestore = { parsed, source };
        const info = document.getElementById('restoreChoiceInfo');
        if (info) info.textContent = `${restoreCountsText(parsed)} • ในเครื่องนี้มี ${state.transactions.length} รายการ`;
        const m = document.getElementById('restoreChoiceModal');
        if (m) m.style.display = 'flex';
        else applyRestore(parsed, 'merge', source);
      }
      (function wireRestoreChoice() {
        const m = document.getElementById('restoreChoiceModal');
        if (!m) return;
        const close = () => { m.style.display = 'none'; };
        const go = mode => { const p = pendingRestore; pendingRestore = null; close(); if (p) applyRestore(p.parsed, mode, p.source); };
        document.getElementById('restoreMergeBtn').addEventListener('click', () => go('merge'));
        document.getElementById('restoreReplaceBtn').addEventListener('click', () => go('replace'));
        document.getElementById('restoreCancelBtn').addEventListener('click', () => { pendingRestore = null; pendingVaultAdopt = null; close(); });
        m.addEventListener('click', e => { if (e.target === m) { pendingRestore = null; pendingVaultAdopt = null; close(); } });
      })();

      // lists joined by id: the phone's own items win, items only in the file are added
      function mergeById(mine, theirs, key) {
        const k = key || 'id';
        const out = Array.isArray(mine) ? mine.slice() : [];
        const seen = new Set(out.map(x => x && x[k]));
        let added = 0;
        (Array.isArray(theirs) ? theirs : []).forEach(x => { if (x && x[k] != null && !seen.has(x[k])) { out.push(x); seen.add(x[k]); added++; } });
        return { list: out, added };
      }

      // 2.0: merging two lists of debts: the phone's debt wins field by field, but a debt with the same id takes the
      // repayments (by payment id) and the starting entry link it does not have yet from the file's copy
      function mergeDebtLists(mine, theirs) {
        const out = (Array.isArray(mine) ? mine : []).map(d => Object.assign({}, d, { payments: (d.payments || []).slice() }));
        const byId = new Map(out.map(d => [d.id, d]));
        (Array.isArray(theirs) ? theirs : []).forEach(t => {
          if (!t || t.id == null) return;
          const m = byId.get(t.id);
          if (!m) { const c = Object.assign({}, t, { payments: (t.payments || []).slice() }); out.push(c); byId.set(c.id, c); return; }
          const have = new Set(m.payments.map(p => p.id));
          let addedPay = 0;
          (t.payments || []).forEach(p => { if (p && !have.has(p.id)) { m.payments.push(p); have.add(p.id); addedPay++; } });
          if (!m.txId && t.txId) m.txId = t.txId;
          if (addedPay > 0) {
            m.payments.sort((a, b) => String(a.date).localeCompare(String(b.date)));
            m.settledDate = ''; // the numbers decide (sanitizeDebts sets it again when nothing is left)
          }
        });
        return out;
      }

      window.mergeDebtLists = mergeDebtLists; // for the tests

      // 2.0: settings of this phone that an older file does not have stay as they are on "replace"
      const RESTORE_KEEP_IF_MISSING = ['notifyPrefs', 'uiScale', 'dateEra', 'lang', 'theme', 'simpleMode', 'pinHaptics', 'privacyMode', 'profile', 'moneyStyleAsked', 'fxRates', 'cardPayRound'];
      // 2.0: entries that name a wallet the file does not have get that wallet back (name and currency from the entry)
      function addMissingWallets() {
        const have = new Set(state.accounts.map(a => a.id));
        const add = (id, name, cur) => {
          if (!id || have.has(id) || state.accounts.length >= 50) return;
          have.add(id);
          state.accounts.push({ id: String(id).slice(0, 80), name: String(name || '').trim().slice(0, 60) || ('กระเป๋า ' + (state.accounts.length + 1)), currency: normalizeCurrencyCode(cur), kind: 'spend' });
        };
        state.transactions.forEach(t => { add(t.accountId, t.accountName, t.currency); if (t.type === 'transfer') add(t.toAccountId, t.toAccountName, isFxTransfer(t) ? t.toCurrency : t.currency); });
      }
      let restoreUndoCopy = null;
      function undoRestore() {
        const copy = restoreUndoCopy;
        restoreUndoCopy = null;
        if (!copy) return;
        state = createFreshDefaultState();
        hydrateParsedState(copy);
        state.unsavedChangesCount = Number(copy.unsavedChangesCount) || 0;
        syncFormControlsFromState();
        saveState();
        renderAll();
        updateChatPreview(false);
        triggerToast('ย้อนกลับแล้ว ข้อมูลเป็นเหมือนก่อนกู้คืน', '↩️');
      }
      window.applyRestore = applyRestore; // for the tests
      function applyRestore(parsed, mode, source) {
        const localCopy = JSON.parse(JSON.stringify(state));
        try {
          applyRestoreInner(parsed, mode, localCopy);
        } catch (e) {
          // 2.0: something went wrong half way: put this phone's data back as it was
          try { state = createFreshDefaultState(); hydrateParsedState(localCopy); state.unsavedChangesCount = Number(localCopy.unsavedChangesCount) || 0; saveState(); renderAll(); } catch (e2) {}
          pendingVaultAdopt = null;
          triggerToast('กู้คืนไม่สำเร็จ ข้อมูลในเครื่องยังอยู่ครบเหมือนเดิม', '⚠️', { duration: 8000 });
        }
      }
      function applyRestoreInner(parsed, mode, localCopy) {
        // 1.57: the holiday feed address is a setting of this phone; a file (maybe not the user's own) cannot change it
        const keepHolidayUrl = state.botHolidaysUrl || '';
        const localUnsaved = Number(state.unsavedChangesCount) || 0;
        const hadOwnData = phoneHasOwnData();
        state = createFreshDefaultState();
        hydrateParsedState(parsed); // checks and cleans the file's data
        let added = 0;
        if (mode === 'merge') {
          const fromFile = state;
          state = createFreshDefaultState();
          hydrateParsedState(localCopy); // this phone's data and settings stay
          const tx = mergeById(state.transactions, fromFile.transactions);
          state.transactions = tx.list.sort((a, b) => String(b.date).localeCompare(String(a.date)));
          added = tx.added;
          ['goals', 'installments', 'recurring', 'favorites', 'tags', 'accounts'].forEach(k => { if (Array.isArray(state[k]) || Array.isArray(fromFile[k])) state[k] = mergeById(state[k], fromFile[k]).list; });
          cleanInstallmentCards(); // 2.0: an installment's card must be in the joined wallet list
          // 2.0: a debt found in both: the repayments of both are joined by id (the entries came with the merge above), then the numbers are checked again
          state.debts = sanitizeDebts(mergeDebtLists(state.debts, fromFile.debts));
          cleanDebtLinks();
          if (state.budget && fromFile.budget) state.budget.customHolidays = mergeById(state.budget.customHolidays, fromFile.budget.customHolidays, 'date').list;
          if (Array.isArray(fromFile.currencies)) state.currencies = Array.from(new Set((state.currencies || []).concat(fromFile.currencies)));
          if (!state.profile || !state.profile.name) state.profile = fromFile.profile || state.profile;
          state.xp = xpMerge(state.xp, fromFile.xp); // 2.0: the EXP of both are joined (nothing counted twice)
        } else {
          // 2.0: "replace" swaps the data, but the level never goes down: an older file keeps this phone's EXP
          state.xp = xpMerge(sanitizeXp(localCopy.xp), state.xp);
          RESTORE_KEEP_IF_MISSING.forEach(k => {
            if (!Object.prototype.hasOwnProperty.call(parsed, k) && localCopy[k] !== undefined) state[k] = JSON.parse(JSON.stringify(localCopy[k]));
          });
        }
        addMissingWallets();
        state.xp.seen = xpLevelOf(xpTotalOf(state.xp)); // 2.0: a restored level is not "new": no pop-up for it
        // PIN lock from the backup: used only when this phone has no PIN yet (a PIN set here is never replaced)
        let pinRestored = false;
        let skipBackupPin = false;
        try { skipBackupPin = localStorage.getItem('jamnian_skip_backup_pin_v1') === '1'; localStorage.removeItem('jamnian_skip_backup_pin_v1'); } catch (e) {}
        const adopt = pendingVaultAdopt;
        pendingVaultAdopt = null;
        const cleanRec = adopt ? cleanBackupPinRecord(adopt.rec) : null;
        if (adopt && cleanRec && !skipBackupPin && !isPinRecord(readPinRecord())) {
          // 1.52: an encrypted backup opened with its PIN: this phone takes the same PIN and data key
          // 1.70: only the known, checked fields are copied (nothing else from the file is kept)
          pinRestored = writePinRecord(cleanRec);
          if (pinRestored) { vaultKey = adopt.dek; }
        }
        // 1.57: an old plain backup's PIN (a hash) is no longer taken over. Anyone can write such a file, and taking
        // it would lock this phone with a PIN its owner does not know. Set a PIN in Settings after restoring instead.
        state.botHolidaysUrl = keepHolidayUrl;
        runStartupMigrations();
        // merge: entries made on this phone after the file may still need a backup
        state.unsavedChangesCount = mode === 'merge' ? localUnsaved : 0;
        state.vaultInitialized = true;
        state.backupRemindDay = todayStr; state.backupRemindDue = false; // 1.77: just restored: no reminder until tomorrow
        syncFormControlsFromState();
        saveState();
        closeSetupWizard();
        renderAll();
        updateChatPreview(false);
        const msg = mode === 'merge' ? `รวมข้อมูลแล้ว เพิ่ม ${added} รายการ • รวม ${state.transactions.length} รายการ` : `กู้คืนข้อมูลสำเร็จ ${state.transactions.length} รายการ`;
        // 2.0: the phone had its own data: "ย้อนกลับ" puts it back (not after a PIN came from the file)
        restoreUndoCopy = hadOwnData && !pinRestored ? localCopy : null;
        // 1.70: say clearly that the PIN now comes from the file
        triggerToast(msg + (pinRestored ? ' • เปิดล็อก PIN จากไฟล์แล้ว • ใช้ PIN ของไฟล์สำรองนี้เปิดแอป' : ''), '📲',
          pinRestored ? { duration: 8000 } : (restoreUndoCopy ? { label: 'ย้อนกลับ', duration: 12000, onClick: undoRestore } : undefined));
      }

