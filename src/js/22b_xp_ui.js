      // ---------- 🏅 2.0: Level / EXP screens (the numbers come from js/00c_xp_engine.js; nothing here adds EXP) ----------
      // Header level row, level details sheet, level-up pop-up, share card. All text is drawn here with tr(), so it follows the language.
      function xpEl(id) { return document.getElementById(id); }
      var xpCelebTimer = null, xpCelebTries = 0;
      var xpPathAll = false; // level path: short list or every level
      // the last time the user touched / typed: the pop-up waits for a calm moment, so it never takes a tap meant for something else
      // (measured with performance.now: a running clock that the phone's date / time setting does not move)
      function xpNowMs() { return (window.performance && typeof performance.now === 'function') ? performance.now() : Date.now(); }
      var xpLastTouch = -1e9;
      ['pointerdown', 'touchstart', 'keydown', 'input'].forEach(t => document.addEventListener(t, () => { xpLastTouch = xpNowMs(); }, { capture: true, passive: true }));
      const XP_CALM_MS = 1500;

      // ----- header level row -----
      function renderXp() {
        const row = xpEl('xpHeaderRow');
        const on = state.levelsOn !== false;
        const t1 = xpEl('levelsOnToggle'); if (t1) t1.checked = on;
        const t2 = xpEl('celebrateToggle'); if (t2) t2.checked = state.celebrateOn !== false;
        const cb = xpEl('levelSheetClose'); if (cb) cb.setAttribute('aria-label', tr('ปิด', 'Close'));
        xpInitOnce();
        xpCheckFrugal(); // a thrifty day just gone (once a day; adds EXP through the engine)
        if (!row) return;
        row.style.display = on ? '' : 'none';
        if (row.parentElement) row.parentElement.style.display = on ? '' : 'none'; // no empty gap under the header when off
        xpCelebTries = 0; // a redraw starts the waiting again (a pop-up is never lost while another window stays open)
        if (!on) { xpMaybeCelebrate(); return; }
        const info = xpInfoOf(xpTotal());
        const ti = xpTitleOf(info.level);
        const title = xpTitleText(info.level);
        xpEl('xpRowIcon').textContent = ti.icon;
        xpEl('xpRowLv').textContent = 'Lv ' + info.level;
        xpEl('xpRowTitle').textContent = title;
        // 2.0: no EXP numbers here (they are in the details): only the bar behind the text shows how far it is
        xpEl('xpRowFill').style.width = info.pct + '%';
        // 2.0: the bar's colour follows the stage group (css .xp-tier-1 ... .xp-tier-5)
        ['xp-tier-1', 'xp-tier-2', 'xp-tier-3', 'xp-tier-4', 'xp-tier-5'].forEach((c, i) => row.classList.toggle(c, i + 1 === xpTierOf(info.level)));
        row.setAttribute('aria-label', tr(`เลเวล ${info.level} ${title} แตะเพื่อดูรายละเอียด`, `Level ${info.level} ${title}. Tap for details`));
        xpMaybeCelebrate();
      }

      // the engine tells the screens that the EXP changed
      function xpUiChanged(ev) {
        renderXp();
        if (xpEl('levelSheet') && xpEl('levelSheet').style.display === 'flex') renderLevelSheet();
        if (state.levelsOn === false || xpIsBlocked()) return;
        if (ev && ev.amount > 0) {
          // one small bubble "+5 EXP" (never the toast: that one carries the app's own messages); a special reward says why
          xpBubble('+' + ev.amount + ' EXP' + (ev.why ? ' · ' + ev.why : ''), ev.why ? 2600 : 1800);
          // the level row glows for a moment, so the user sees where the EXP went
          const row = xpEl('xpHeaderRow');
          if (row) { row.classList.remove('xp-row-pulse'); void row.offsetWidth; row.classList.add('xp-row-pulse'); setTimeout(() => row.classList.remove('xp-row-pulse'), 900); }
        }
      }
      function xpBubble(text, ms) {
        const old = document.querySelector('.xp-float'); if (old && old.parentNode) old.parentNode.removeChild(old);
        const f = document.createElement('div');
        f.className = 'xp-float';
        f.textContent = text;
        f.setAttribute('aria-hidden', 'true');
        f.style.animationDuration = (ms / 1000) + 's';
        document.body.appendChild(f);
        setTimeout(() => { if (f.parentNode) f.parentNode.removeChild(f); }, ms);
      }

      function xpIsBlocked() {
        if (document.documentElement.classList.contains('pin-locked')) return true;
        const wiz = xpEl('setupWizard');
        return !!(wiz && wiz.style.display === 'flex');
      }
      // other dialogs that must not be covered by a celebration (the user is in the middle of something)
      function xpBusyDialog() {
        return ['editModal', 'actionConfirmModal', 'savingsPickerModal', 'goalPickerModal', 'receiptModal', 'resetConfirmModal', 'backupPinModal', 'restoreChoiceModal',
          'levelUpModal', 'shareCardModal', 'levelSheet', 'manualScreen', 'excelExportModal', 'tagPickModal', 'notificationCenterModal', 'paycheckPromptModal']
          .some(id => { const m = xpEl(id); return !!m && m.style.display && m.style.display !== 'none'; });
      }

      // ----- level-up pop-up (one per level; several levels in one go = one pop-up "Lv a → b") -----
      function xpMaybeCelebrate(delay) {
        clearTimeout(xpCelebTimer);
        xpCelebTimer = setTimeout(xpCelebrateNow, delay == null ? 900 : delay);
      }
      function xpCelebrateNow() {
        if (xpLocked()) return;
        const x = xpState();
        const lvl = xpLevel();
        if (lvl <= x.seen) { xpCelebTries = 0; return; }
        if (state.celebrateOn === false || state.levelsOn === false) { x.seen = lvl; try { saveState(); } catch (e) {} return; } // silent: EXP still counts
        if (xpIsBlocked() || xpBusyDialog()) { if (++xpCelebTries < 40) xpMaybeCelebrate(2000); return; }
        const calm = xpNowMs() - xpLastTouch;
        if (calm < XP_CALM_MS) { xpMaybeCelebrate(XP_CALM_MS - calm + 50); return; } // still tapping: a moment later
        xpCelebTries = 0;
        const from = x.seen;
        x.seen = lvl;
        try { saveState(); } catch (e) {}
        // 2.0: the first levels come quickly: Lv 2-4 get only a small bubble (no window in the way); Lv 5 and up get the pop-up
        if (lvl < XP_SMALL_UNTIL) { xpBubble('🎉 ' + tr('เลเวลอัป! ', 'Level up! ') + 'Lv ' + lvl, 2600); return; }
        showLevelUp(from, lvl);
      }
      const XP_SMALL_UNTIL = 5;
      function showLevelUp(from, to) {
        const m = xpEl('levelUpModal'), body = xpEl('levelUpBody');
        if (!m || !body) return;
        const info = xpInfoOf(xpTotal());
        const ti = xpTitleOf(to);
        const title = xpTitleText(to);
        const multi = to - from > 1;
        const newStage = xpStageNo(to) !== xpStageNo(from) || to >= XP_MAX_LEVEL;
        body.innerHTML = '';
        const add = (tag, cls, text, id) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (id) e.id = id; body.appendChild(e); return e; };
        add('div', 'xp-pop-icon', ti.icon).setAttribute('aria-hidden', 'true');
        add('h2', 'text-lg font-bold text-obsidian', to >= XP_MAX_LEVEL ? tr('ถึงเลเวลสูงสุดแล้ว!', 'You reached the top level!') : tr('เลเวลอัป!', 'Level up!'), 'levelUpTitle');
        add('div', 'xp-pop-lv text-obsidian', multi ? `Lv ${from} → ${to}` : `Lv ${to}`);
        add('div', 'xp-pop-title', title);
        if (newStage) add('p', 'text-sm text-neutral-700', to >= XP_MAX_LEVEL ? tr('คุณคือ "ตำนานการเงินสูงสุด"', 'You are the "Ultimate Financial Legend"') : tr('ขึ้นขั้นใหม่แล้ว: ', 'New stage: ') + title);
        if (xpTierOf(to) !== xpTierOf(from)) add('p', 'text-sm text-neutral-700', '🎨 ' + tr('แถบเลเวลได้สีใหม่แล้ว', 'Your level bar has a new colour'));
        if (!info.atMax) add('p', 'text-sm text-neutral-600', tr(`อีก ${info.remaining} EXP ถึง Lv ${info.level + 1}`, `${info.remaining} EXP to Lv ${info.level + 1}`));
        const b1 = add('button', 'xp-btn xp-btn-main', '📤 ' + tr('แชร์ความสำเร็จ', 'Share'));
        b1.type = 'button';
        b1.addEventListener('click', () => { closeLevelUp(); openShareCard({ kind: 'level', level: to }); });
        const b2 = add('button', 'xp-btn xp-btn-soft', tr('ปิด', 'Close'));
        b2.type = 'button';
        b2.addEventListener('click', closeLevelUp);
        // confetti (drawn with CSS; hidden when the phone asks for less motion)
        const box = xpEl('levelUpConfetti');
        if (box) {
          box.innerHTML = '';
          const colors = ['#E2B93B', '#C59B47', '#F2D675', '#E5736B', '#6BC48A', '#6AA9E9'];
          for (let i = 0; i < 30; i++) {
            const p = document.createElement('i');
            p.className = 'xp-conf';
            p.style.left = (Math.random() * 100).toFixed(1) + '%';
            p.style.background = colors[i % colors.length];
            p.style.animationDelay = (Math.random() * 1.2).toFixed(2) + 's';
            box.appendChild(p);
          }
        }
        m.style.display = 'flex';
        // a short buzz only after the user has touched the page (Chrome refuses it before, with a console warning)
        try { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(30); } catch (e) {}
        b1.focus();
      }
      function closeLevelUp() {
        const m = xpEl('levelUpModal');
        if (m) m.style.display = 'none';
        xpMaybeCelebrate(1200); // another level may be waiting
      }

      // ----- level details -----
      function renderLevelSheet() {
        const body = xpEl('levelSheetBody'), head = xpEl('levelSheetTitle');
        if (!body) return;
        const x = xpState();
        const info = xpInfoOf(xpTotal());
        const ti = xpTitleOf(info.level);
        head.textContent = '🏅 ' + tr('เลเวลและ EXP', 'Level & EXP');
        const closeBtn = xpEl('levelSheetClose'); if (closeBtn) closeBtn.setAttribute('aria-label', tr('ปิด', 'Close'));
        const h = [];
        const E = escapeHtml;
        h.push(`<div class="xp-hero"><div class="xp-hero-icon" aria-hidden="true">${ti.icon}</div><div class="xp-hero-lv">Lv ${info.level}</div><div class="xp-hero-title">${E(xpTitleText(info.level))}</div>`
          + `<div class="xp-note" style="color:inherit;opacity:.8">${info.level >= XP_MAX_LEVEL ? E(tr('ระดับสูงสุด', 'Top level')) : E(tr(`ขั้นที่ ${xpStageNo(info.level)} จาก 20`, `Stage ${xpStageNo(info.level)} of 20`))}</div>`
          + `<div class="xp-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${info.pct}"><div class="xp-bar-fill" style="width:${info.pct}%"></div></div>`
          + `<div class="xp-line" style="margin-top:.45rem"><span>${info.atMax ? 'MAX' : info.inLevel + ' / ' + info.need + ' EXP'}</span><span>${info.atMax ? '' : E(tr(`อีก ${info.remaining} EXP ถึง Lv ${info.level + 1}`, `${info.remaining} EXP to Lv ${info.level + 1}`))}</span></div></div>`);
        const usedToday = x.ledger.reduce((s, e) => s + (e.ty === 'entry' && e.d === todayStr ? e.a : 0), 0);
        const gotToday = x.ledger.reduce((s, e) => s + (e.d === todayStr ? e.a : 0), 0);
        h.push(`<div><div class="xp-h">${E(tr('วันนี้', 'Today'))}</div>`
          + `<div class="xp-line"><span>${E(tr('EXP ที่ได้วันนี้', 'EXP earned today'))}</span><span class="xp-plus">+${gotToday}</span></div>`
          + `<div class="xp-line"><span>${E(tr('EXP จากการจดรายการ (สูงสุดต่อวัน)', 'EXP from entries (daily limit)'))}</span><span>${usedToday}/${XP_ENTRY_DAILY_CAP}</span></div>`
          + `<div class="xp-line"><span>${E(tr('EXP ทั้งหมด', 'Total EXP'))}</span><span>${info.total}</span></div></div>`);
        // level path: the day each level was reached (saved when it happens). Short list: the last 5 levels and
        // the start of each stage; "show all" lists every level.
        const reached = Object.keys(x.path || {}).map(Number).filter(L => L >= 2 && L <= info.level && x.path[L]).sort((a, b) => b - a);
        const shown = xpPathAll ? reached : reached.filter((L, i) => i < 5 || (L - 1) % 10 === 0 || L === XP_MAX_LEVEL);
        h.push(`<div><div class="xp-h">${E(tr('เส้นทางเลเวล', 'Level path'))}</div>`
          + (reached.length ? shown.map(L => `<div class="xp-hist"><span>${xpTitleOf(L).icon} Lv ${L}${(L - 1) % 10 === 0 || L === XP_MAX_LEVEL ? ' · ' + E(xpTitleText(L)) : ''}</span><span>${E(fmtDateShort(x.path[L]))}</span></div>`).join('')
            + (reached.length > shown.length || xpPathAll ? `<button type="button" id="xpPathToggle" class="xp-btn xp-btn-soft" style="margin-top:.5rem;min-height:44px">${E(xpPathAll ? tr('แสดงแบบย่อ', 'Show less') : tr(`ดูทั้งหมด (${reached.length})`, `Show all (${reached.length})`))}</button>` : '')
            : `<p class="xp-note">${E(tr('ยังไม่มี: เมื่อเลเวลขึ้น วันที่จะแสดงที่นี่', 'Nothing yet: the day you reach each level shows here'))}</p>`)
          + `</div>`);
        h.push(`<p class="xp-note">${E(tr('EXP และเลเวลไม่ลดลง และไม่มีผลกับเงินหรือการใช้งานแอป ใช้แอปทุกวันจะได้ EXP มากที่สุด', 'EXP and level never go down and do not change your money or how the app works. Using the app every day earns the most EXP'))}</p>`);
        h.push(`<button type="button" id="levelSheetShare" class="xp-btn xp-btn-main">📤 ${E(tr('แชร์เลเวลของฉัน', 'Share my level'))}</button>`);
        body.innerHTML = h.join('');
        const pt = xpEl('xpPathToggle');
        if (pt) pt.addEventListener('click', () => { xpPathAll = !xpPathAll; renderLevelSheet(); const n = xpEl('xpPathToggle'); if (n) n.focus(); });
        const sb = xpEl('levelSheetShare');
        if (sb) sb.addEventListener('click', () => { closeLevelSheet(); openShareCard({ kind: 'level', level: info.level }); });
      }
      function openLevelSheet() {
        const m = xpEl('levelSheet');
        if (!m) return;
        xpPathAll = false;
        renderLevelSheet();
        m.style.display = 'flex';
        const body = xpEl('levelSheetBody'); if (body && body.parentElement) body.parentElement.scrollTop = 0;
        const c = xpEl('levelSheetClose'); if (c) c.focus();
      }
      function closeLevelSheet() {
        const m = xpEl('levelSheet');
        if (m) m.style.display = 'none';
        xpMaybeCelebrate(800);
      }
      window.openLevelSheet = openLevelSheet;
      window.closeLevelSheet = closeLevelSheet;

      // ----- share card (drawn on this phone; nothing leaves it until the user taps share) -----
      // 2.0: only a PICTURE is shared: no text, no link and no web address (a link opened the app instead of showing
      // the level). The picture holds the level, its icon, the stage name and the word "JamNian". No money, no name, no data.
      var xpShareOpt = null;
      // returns false when this device cannot draw (the screen then says so)
      function xpDrawCard(canvas, o) {
        const W = 1080, H = o.ratio === '1:1' ? 1080 : 1920;
        canvas.width = W; canvas.height = H;
        const c = canvas.getContext ? canvas.getContext('2d') : null;
        if (!c || typeof c.fillRect !== 'function' || typeof c.fillText !== 'function' || typeof c.createLinearGradient !== 'function') return false;
        try {
          const tall = H > W;
          const g = c.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, '#17171A'); g.addColorStop(1, '#3B2E0E');
          c.fillStyle = g; c.fillRect(0, 0, W, H);
          c.fillStyle = 'rgba(226,185,59,0.10)';
          c.beginPath(); c.arc(W * 0.85, H * 0.12, W * 0.42, 0, Math.PI * 2); c.fill();
          c.beginPath(); c.arc(W * 0.1, H * 0.92, W * 0.34, 0, Math.PI * 2); c.fill();
          const FONT = '"IBM Plex Sans Thai","Noto Sans Thai","Sarabun",sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle';
          const text = (s, y, px, weight, color, maxW) => {
            let size = px;
            c.fillStyle = color;
            c.font = `${weight} ${size}px ${FONT}`;
            while (typeof c.measureText === 'function' && size > 24 && c.measureText(s).width > maxW) { size -= 4; c.font = `${weight} ${size}px ${FONT}`; }
            c.fillText(s, W / 2, y);
          };
          const lvl = o.level;
          const icon = xpTitleOf(lvl).icon, l1 = 'Level ' + lvl, l2 = xpTitleText(lvl);
          const l3 = lvl >= XP_MAX_LEVEL ? tr('ระดับสูงสุด', 'Top level') : tr(`ขั้นที่ ${xpStageNo(lvl)} จาก 20`, `Stage ${xpStageNo(lvl)} of 20`);
          const y = f => Math.round(H * f);
          text('JamNian', y(tall ? 0.09 : 0.1), 76, '800', '#E2B93B', 900);
          text(icon, y(tall ? 0.33 : 0.34), tall ? 300 : 230, '400', '#FFFFFF', 600);
          text(l1, y(tall ? 0.52 : 0.57), tall ? 150 : 120, '800', '#FFFFFF', 940);
          text(l2, y(tall ? 0.595 : 0.69), 70, '700', '#F2D675', 940);
          text(l3, y(tall ? 0.65 : 0.77), 46, '500', '#CFCFCF', 940);
          // bar: how far up the 200 levels, with "Lv n / 200" under it
          const bw = 700, bx = (W - bw) / 2, by = y(tall ? 0.72 : 0.85);
          c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(bx, by, bw, 26);
          c.fillStyle = '#E2B93B'; c.fillRect(bx, by, Math.max(10, bw * Math.min(1, lvl / XP_MAX_LEVEL)), 26);
          text('Lv ' + lvl + ' / ' + XP_MAX_LEVEL, by + (tall ? 80 : 66), 40, '600', '#CFCFCF', 940);
          // the app's address in plain words at the bottom (a picture cannot hold a tappable link: people type it)
          text(xpShortUrl(), y(tall ? 0.94 : 0.955), tall ? 42 : 36, '600', '#E2B93B', 960);
          return true;
        } catch (e) { return false; }
      }
      function xpShortUrl() { return String(APP_SHARE_URL).replace(/^https?:\/\//, '').replace(/\/$/, ''); }
      // the link is copied for the user to paste into the post (Facebook and others drop text that an app sends with a picture)
      async function xpCopyLink() {
        let ok = false;
        try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(APP_SHARE_URL); ok = true; } } catch (e) {}
        if (ok) triggerToast(tr('คัดลอกลิงก์แล้ว แชร์รูปแล้ววางลิงก์ในโพสต์ได้เลย', 'Link copied. Share the picture, then paste the link in your post'), '🔗', { duration: 4500 });
        else triggerToast(tr('คัดลอกไม่ได้ พิมพ์ลิงก์นี้ในโพสต์: ', 'Could not copy. Type this link in your post: ') + xpShortUrl(), '🔗', { duration: 7000 });
      }
      function xpCanvasBlob(canvas) {
        return new Promise(resolve => {
          try { if (typeof canvas.toBlob === 'function') canvas.toBlob(b => resolve(b || null), 'image/png'); else resolve(null); } catch (e) { resolve(null); }
        });
      }
      // can this phone put a picture into its share sheet? (iPhone iOS 15+, Android Chrome: yes; most computers: no)
      function xpCanShareFiles() {
        try {
          return typeof File === 'function' && !!navigator.share && !!navigator.canShare
            && navigator.canShare({ files: [new File([new Blob(['x'], { type: 'image/png' })], 'x.png', { type: 'image/png' })] });
        } catch (e) { return false; }
      }
      // one button: phones open their share sheet with the picture only (it also has "Save Image");
      // a device without picture sharing saves the picture instead
      async function xpShareNow() {
        const o = xpShareOpt; if (!o || !o.drawn) return;
        // the picture file is made when the card is drawn, so the share sheet opens right after the tap
        // (Safari refuses one that opens too late); a tap right after drawing waits the few ms still needed
        const blob = o.blob || (o.blobP ? await o.blobP : null);
        if (!blob) { triggerToast(tr('สร้างรูปไม่สำเร็จ ลองใหม่อีกครั้ง', 'Could not make the picture. Please try again'), '⚠️'); return; }
        if (xpCanShareFiles()) {
          const file = new File([blob], xpShareFileName(o), { type: 'image/png' });
          try {
            if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } // the picture only: no text, no link
          } catch (e) {
            if (e && e.name === 'AbortError') return; // closed the share sheet: nothing to say
            triggerToast(tr('เปิดหน้าแชร์ไม่ได้ แตะแชร์อีกครั้ง', 'Could not open sharing. Tap Share again'), '⚠️');
            return;
          }
        }
        xpSaveImage(blob);
      }
      function xpShareFileName(o) { return 'jamnian-level-' + o.level + '.png'; }
      // a computer (or a phone without picture sharing): the picture is downloaded
      function xpSaveImage(blob) {
        const o = xpShareOpt, canvas = xpEl('xpShareCanvas');
        if (!o || !canvas || !o.drawn) return;
        let href = '', revoke = null;
        try {
          if (blob && window.URL && URL.createObjectURL) { href = URL.createObjectURL(blob); revoke = href; }
          else if (typeof canvas.toDataURL === 'function') href = canvas.toDataURL('image/png');
        } catch (e) {}
        if (!href) { triggerToast(tr('บันทึกรูปไม่ได้บนเครื่องนี้', 'This device cannot save the picture'), '⚠️'); return; }
        const a = document.createElement('a');
        a.href = href; a.download = xpShareFileName(o);
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        if (revoke) setTimeout(() => { try { URL.revokeObjectURL(revoke); } catch (e) {} }, 15000);
        triggerToast(tr('สั่งบันทึกรูปแล้ว ดูได้ในไฟล์ / ดาวน์โหลดของเครื่อง', 'Save started. Look in Files / Downloads on your device'), '🖼️');
      }
      function openShareCard(o) {
        const m = xpEl('shareCardModal'), body = xpEl('shareCardBody');
        if (!m || !body) return;
        xpShareOpt = { level: Math.min(XP_MAX_LEVEL, Math.max(1, Math.floor(o && o.level) || 1)), ratio: '9:16', drawn: false };
        const E = escapeHtml;
        const canFiles = xpCanShareFiles();
        body.innerHTML = `<div class="flex items-center gap-2"><h2 id="shareCardTitle" class="flex-1 min-w-0 text-base font-bold truncate">${E(tr('แชร์ความสำเร็จ', 'Share your progress'))}</h2>`
          + `<button type="button" id="shareCardClose" class="xp-x min-h-[44px] min-w-[44px] rounded-xl text-lg font-bold cursor-pointer" aria-label="${E(tr('ปิด', 'Close'))}">✕</button></div>`
          + `<div class="xp-ratio" role="group" aria-label="${E(tr('ขนาดรูป', 'Picture size'))}"><button type="button" class="xp-ratio-btn is-on" data-ratio="9:16">${E(tr('แนวตั้ง 9:16', 'Tall 9:16'))}</button><button type="button" class="xp-ratio-btn" data-ratio="1:1">${E(tr('จัตุรัส 1:1', 'Square 1:1'))}</button></div>`
          + `<canvas id="xpShareCanvas" class="xp-share-canvas" role="img" aria-label="${E(tr('ตัวอย่างการ์ดแชร์', 'Share card preview'))}"></canvas>`
          + `<p id="xpShareNoDraw" class="xp-note" style="display:none">${E(tr('เครื่องนี้สร้างรูปไม่ได้ จึงแชร์ไม่ได้', 'This device cannot make the picture, so it cannot be shared'))}</p>`
          + `<p class="xp-note">${E(tr('รูปสร้างบนเครื่องนี้ มีเลเวล ชื่อขั้น ชื่อแอป และที่อยู่เว็บของแอป ไม่มียอดเงินหรือข้อมูลส่วนตัว • อยากให้เพื่อนกดลิงก์ได้: แตะ "คัดลอกลิงก์แอป" แล้ววางในโพสต์', 'The picture is made on this device. It shows the level, stage name, app name and the app\'s web address: no money or personal data • Want a tappable link? Tap "Copy app link" and paste it in your post'))}</p>`
          + (canFiles
            ? `<button type="button" id="xpShareBtn" class="xp-btn xp-btn-main">📤 ${E(tr('แชร์รูป / บันทึกรูป', 'Share / save picture'))}</button>`
            : `<button type="button" id="xpShareBtn" class="xp-btn xp-btn-main">🖼️ ${E(tr('บันทึกรูป', 'Save picture'))}</button>`)
          + `<button type="button" id="xpCopyLinkBtn" class="xp-btn xp-btn-soft">🔗 ${E(tr('คัดลอกลิงก์แอป', 'Copy app link'))}</button>`;
        const redraw = () => {
          const cv = xpEl('xpShareCanvas');
          xpShareOpt.drawn = xpDrawCard(cv, xpShareOpt);
          xpShareOpt.blob = null;
          const mine = xpShareOpt;
          const seq = mine.seq = (mine.seq || 0) + 1; // switching 9:16 / 1:1 fast: only the newest picture is kept
          mine.blobP = mine.drawn ? xpCanvasBlob(cv).then(bl => { if (mine.seq === seq) mine.blob = bl; return mine.seq === seq ? bl : (mine.blobP ? mine.blobP : bl); }) : null;
          cv.style.display = xpShareOpt.drawn ? '' : 'none';
          xpEl('xpShareNoDraw').style.display = xpShareOpt.drawn ? 'none' : '';
          xpEl('xpShareBtn').style.display = xpShareOpt.drawn ? '' : 'none';
        };
        redraw();
        body.querySelectorAll('[data-ratio]').forEach(b => b.addEventListener('click', () => {
          xpShareOpt.ratio = b.getAttribute('data-ratio');
          body.querySelectorAll('[data-ratio]').forEach(z => z.classList.toggle('is-on', z === b));
          redraw();
        }));
        xpEl('shareCardClose').addEventListener('click', closeShareCard);
        xpEl('xpShareBtn').addEventListener('click', xpShareNow);
        xpEl('xpCopyLinkBtn').addEventListener('click', xpCopyLink);
        m.style.display = 'flex';
        (xpShareOpt.drawn ? xpEl('xpShareBtn') : xpEl('shareCardClose')).focus();
      }
      function closeShareCard() {
        const m = xpEl('shareCardModal');
        if (m) m.style.display = 'none';
        xpMaybeCelebrate(1200);
      }
      window.showLevelUp = showLevelUp; // (also used by the layout test)
      window.openShareCard = openShareCard;
      window.closeShareCard = closeShareCard;

      // ----- wiring -----
      (function wireXpUi() {
        const t1 = xpEl('levelsOnToggle'), t2 = xpEl('celebrateToggle');
        if (t1) t1.addEventListener('change', () => { state.levelsOn = t1.checked; saveState(); renderXp(); });
        if (t2) t2.addEventListener('change', () => { state.celebrateOn = t2.checked; saveState(); xpMaybeCelebrate(300); });
        const sheet = xpEl('levelSheetClose'); if (sheet) sheet.addEventListener('click', closeLevelSheet);
        if (typeof closeOnOutsideTap === 'function') { closeOnOutsideTap('levelSheet', closeLevelSheet); closeOnOutsideTap('levelUpModal', closeLevelUp); closeOnOutsideTap('shareCardModal', closeShareCard); }
        // the budget counts when the amount field is left (not on every key)
        const bud = xpEl('budgetAmountInput');
        if (bud) bud.addEventListener('change', () => { if (typeof xpOnBudgetCommit === 'function') xpOnBudgetCommit(); });
      })();
