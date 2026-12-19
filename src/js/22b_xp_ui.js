      // ---------- 🏅 2.0: Level / EXP screens (the numbers come from js/00c_xp_engine.js; nothing here adds EXP) ----------
      // Header level row, level details sheet, level-up pop-up, share card. All text is drawn here with tr(), so it follows the language.
      function xpEl(id) { return document.getElementById(id); }
      var XP_TYPE_LABEL = {
        entry: ['จดรายการ', 'Entry added'], daily: ['โบนัสรายวัน', 'Daily bonus'], backup: ['สำรองข้อมูล', 'Backup'],
        backup1: ['สำรองข้อมูลครั้งแรก', 'First backup'], review: ['ตรวจทานประจำสัปดาห์', 'Weekly review'], budget: ['ตั้งงบประมาณ', 'Budget set'],
        budgetAdj: ['ปรับงบประมาณ', 'Budget changed'], budgetSum: ['ดูรายงานรอบที่แล้ว', 'Last cycle report'], goalNew: ['สร้างเป้าหมายออม', 'New savings goal'],
        goalProg: ['ออมเข้าเป้าหมาย', 'Saved to a goal'], goalMs: ['ความคืบหน้าเป้าหมาย', 'Goal milestone'], instNew: ['เพิ่มรายการผ่อน', 'Installment added'],
        instRev: ['ตรวจแผนผ่อน', 'Plan review'], instDone: ['ผ่อนครบ', 'Installment paid off'], chest: ['หีบภารกิจสัปดาห์', 'Weekly quest chest']
      };
      var xpCelebTimer = null, xpCelebTries = 0;
      var xpPathAll = false; // level path: short list or every level

      // ----- header level row -----
      function renderXp() {
        const row = xpEl('xpHeaderRow');
        const on = state.levelsOn !== false;
        const t1 = xpEl('levelsOnToggle'); if (t1) t1.checked = on;
        const t2 = xpEl('celebrateToggle'); if (t2) t2.checked = state.celebrateOn !== false;
        const cb = xpEl('levelSheetClose'); if (cb) cb.setAttribute('aria-label', tr('ปิด', 'Close'));
        xpInitOnce();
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
        xpEl('xpRowNum').textContent = info.atMax ? 'MAX' : info.inLevel + '/' + info.need;
        xpEl('xpRowFill').style.width = info.pct + '%';
        row.setAttribute('aria-label', info.atMax
          ? tr(`เลเวล ${info.level} ${title} สูงสุดแล้ว แตะเพื่อดูรายละเอียด`, `Level ${info.level} ${title}, top level. Tap for details`)
          : tr(`เลเวล ${info.level} ${title} EXP ${info.inLevel} จาก ${info.need} แตะเพื่อดูรายละเอียด`, `Level ${info.level} ${title}, EXP ${info.inLevel} of ${info.need}. Tap for details`));
        xpMaybeCelebrate();
      }

      // the engine tells the screens that EXP / badges changed
      function xpUiChanged(ev) {
        renderXp();
        if (xpEl('levelSheet') && xpEl('levelSheet').style.display === 'flex') renderLevelSheet();
        if (state.levelsOn === false || xpIsBlocked()) return;
        const nb = (ev && ev.badges && state.celebrateOn !== false) ? ev.badges.length : 0;
        if (ev && (ev.amount > 0 || nb > 0)) {
          // one small bubble: "+5 EXP" and a new badge (never the toast: that one carries the app's own messages)
          const old = document.querySelector('.xp-float'); if (old && old.parentNode) old.parentNode.removeChild(old);
          const f = document.createElement('div');
          f.className = 'xp-float';
          f.textContent = (ev.amount > 0 ? '+' + ev.amount + ' EXP' : '') + (nb ? (ev.amount > 0 ? ' · ' : '') + '🏅 ' + tr('เหรียญใหม่', 'New badge') : '');
          f.setAttribute('aria-hidden', 'true');
          document.body.appendChild(f);
          setTimeout(() => { if (f.parentNode) f.parentNode.removeChild(f); }, 1800);
        }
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
        xpCelebTries = 0;
        const from = x.seen;
        x.seen = lvl;
        try { saveState(); } catch (e) {}
        showLevelUp(from, lvl);
      }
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
        try { if (navigator.vibrate) navigator.vibrate(30); } catch (e) {}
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
        const qs = xpQuests();
        h.push(`<div><div class="xp-h">${E(tr('ภารกิจสัปดาห์นี้', 'This week\'s quests'))}</div><div class="space-y-1.5">`
          + qs.map(q => `<div class="xp-quest${q.done ? ' is-done' : ''}"><span aria-hidden="true">${q.done ? '✅' : q.icon}</span><span class="xp-quest-text">${E(tr(q.th, q.en))}</span><span class="xp-quest-n">${q.now}/${q.goal}</span></div>`).join('')
          + `</div><p class="xp-note" style="margin-top:.4rem">${E(tr(`ครบทั้ง 3 ภารกิจ รับ +${XP_RULES.chest} EXP (ไม่ครบไม่มีผลเสียใด ๆ)`, `Finish all 3 for +${XP_RULES.chest} EXP (nothing is lost if you do not)`))}</p></div>`);
        const got = XP_BADGES.filter(b => x.badges[b.id]).length;
        h.push(`<div><div class="xp-h">${E(tr('เหรียญตรา', 'Badges'))} ${got}/${XP_BADGES.length}</div><div class="xp-badges">`
          + XP_BADGES.map(b => { const own = !!x.badges[b.id]; const nm = tr(b.th, b.en);
            return own ? `<button type="button" class="xp-badge" data-badge="${b.id}" aria-label="${E(nm)}"><span class="xp-badge-icon" aria-hidden="true">${b.icon}</span><span class="xp-badge-name">${E(nm)}</span></button>`
              : `<div class="xp-badge is-locked"><span class="xp-badge-icon" aria-hidden="true">🔒</span><span class="xp-badge-name">${E(nm)}</span></div>`; }).join('')
          + `</div><p class="xp-note" style="margin-top:.4rem">${E(tr('แตะเหรียญที่ได้แล้วเพื่อแชร์', 'Tap an earned badge to share it'))}</p></div>`);
        // level path: the day each level was reached (saved when it happens). Short list: the last 5 levels and
        // the start of each stage; "show all" lists every level.
        const reached = Object.keys(x.path || {}).map(Number).filter(L => L >= 2 && L <= info.level && x.path[L]).sort((a, b) => b - a);
        const shown = xpPathAll ? reached : reached.filter((L, i) => i < 5 || (L - 1) % 10 === 0 || L === XP_MAX_LEVEL);
        h.push(`<div><div class="xp-h">${E(tr('เส้นทางเลเวล', 'Level path'))}</div>`
          + (reached.length ? shown.map(L => `<div class="xp-hist"><span>${xpTitleOf(L).icon} Lv ${L}${(L - 1) % 10 === 0 || L === XP_MAX_LEVEL ? ' · ' + E(xpTitleText(L)) : ''}</span><span>${E(fmtDateShort(x.path[L]))}</span></div>`).join('')
            + (reached.length > shown.length || xpPathAll ? `<button type="button" id="xpPathToggle" class="xp-btn xp-btn-soft" style="margin-top:.5rem;min-height:44px">${E(xpPathAll ? tr('แสดงแบบย่อ', 'Show less') : tr(`ดูทั้งหมด (${reached.length})`, `Show all (${reached.length})`))}</button>` : '')
            : `<p class="xp-note">${E(tr('ยังไม่มี: เมื่อเลเวลขึ้น วันที่จะแสดงที่นี่', 'Nothing yet: the day you reach each level shows here'))}</p>`)
          + `</div>`);
        const hist = x.ledger.filter(e => e.a > 0).slice(-30).reverse();
        h.push(`<div><div class="xp-h">${E(tr('EXP ล่าสุด', 'Recent EXP'))}</div>`
          + (hist.length ? hist.map(e => { const lb = XP_TYPE_LABEL[e.ty] || [e.ty, e.ty]; return `<div class="xp-hist"><span>${E(fmtDateShort(e.d))} · ${E(tr(lb[0], lb[1]))}</span><span class="xp-plus">+${e.a}</span></div>`; }).join('')
            : `<p class="xp-note">${E(tr('ยังไม่มี EXP: จดรายการแรกเพื่อเริ่มสะสม', 'No EXP yet: add your first entry to start'))}</p>`)
          + `</div>`);
        h.push(`<p class="xp-note">${E(tr('EXP และเลเวลไม่ลดลง และไม่มีผลกับเงินหรือการใช้งานแอป ดูวิธีรับ EXP ได้ในคู่มือการใช้งาน', 'EXP and level never go down and do not change your money or how the app works. See the manual for how to earn EXP'))}</p>`);
        h.push(`<button type="button" id="levelSheetShare" class="xp-btn xp-btn-main">📤 ${E(tr('แชร์เลเวลของฉัน', 'Share my level'))}</button>`);
        body.innerHTML = h.join('');
        const pt = xpEl('xpPathToggle');
        if (pt) pt.addEventListener('click', () => { xpPathAll = !xpPathAll; renderLevelSheet(); const n = xpEl('xpPathToggle'); if (n) n.focus(); });
        const sb = xpEl('levelSheetShare');
        if (sb) sb.addEventListener('click', () => { closeLevelSheet(); openShareCard({ kind: 'level', level: info.level }); });
        body.querySelectorAll('[data-badge]').forEach(b => b.addEventListener('click', () => { closeLevelSheet(); openShareCard({ kind: 'badge', level: info.level, badge: b.getAttribute('data-badge') }); }));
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
      // The picture and the caption only hold: the level, stage / badge name, the app name and its address. No money, no name, no data.
      var xpShareOpt = null;
      function xpShareCaption(o) {
        const url = APP_SHARE_URL;
        if (o.kind === 'badge') {
          const b = XP_BADGES.find(z => z.id === o.badge);
          const nm = b ? tr(b.th, b.en) : '';
          return tr(`ฉันได้เหรียญตรา "${nm}" ใน JamNian แล้ว 🏅\nลองใช้ดูได้ที่ ${url}`, `I earned the "${nm}" badge in JamNian 🏅\nTry it: ${url}`);
        }
        const title = xpTitleText(o.level);
        return tr(`ฉันถึงเลเวล ${o.level} "${title}" ใน JamNian แล้ว 🎉\nลองใช้ดูได้ที่ ${url}`, `I reached Level ${o.level} "${title}" in JamNian 🎉\nTry it: ${url}`);
      }
      // returns false when this device cannot draw (the screen then says so and offers the text only)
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
          let icon, l1, l2, l3;
          if (o.kind === 'badge') {
            const b = XP_BADGES.find(z => z.id === o.badge) || XP_BADGES[0];
            icon = b.icon; l1 = tr(b.th, b.en); l2 = tr('เหรียญตรา', 'Badge'); l3 = `Lv ${lvl} · ${xpTitleText(lvl)}`;
          } else {
            icon = xpTitleOf(lvl).icon; l1 = 'Level ' + lvl; l2 = xpTitleText(lvl);
            l3 = lvl >= XP_MAX_LEVEL ? tr('ระดับสูงสุด', 'Top level') : tr(`ขั้นที่ ${xpStageNo(lvl)} จาก 20`, `Stage ${xpStageNo(lvl)} of 20`);
          }
          const y = f => Math.round(H * f);
          text('JamNian', y(tall ? 0.09 : 0.1), 76, '800', '#E2B93B', 900);
          text(icon, y(tall ? 0.33 : 0.34), tall ? 300 : 230, '400', '#FFFFFF', 600);
          text(l1, y(tall ? 0.52 : 0.57), tall ? 150 : 120, '800', '#FFFFFF', 940);
          text(l2, y(tall ? 0.595 : 0.69), 70, '700', '#F2D675', 940);
          text(l3, y(tall ? 0.65 : 0.77), 46, '500', '#CFCFCF', 940);
          // bar: how far up the 200 levels
          const bw = 700, bx = (W - bw) / 2, by = y(tall ? 0.72 : 0.84);
          c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(bx, by, bw, 26);
          c.fillStyle = '#E2B93B'; c.fillRect(bx, by, Math.max(10, bw * Math.min(1, lvl / XP_MAX_LEVEL)), 26);
          text(tr('บันทึกรายรับ-รายจ่าย ใช้ฟรี', 'Free income & expense tracker'), y(tall ? 0.88 : 0.93), 40, '500', '#E5E5E5', 940);
          if (tall) text(String(APP_SHARE_URL).replace(/^https?:\/\//, '').replace(/\/$/, ''), y(0.93), 38, '600', '#E2B93B', 940);
          return true;
        } catch (e) { return false; }
      }
      function xpCanvasBlob(canvas) {
        return new Promise(resolve => {
          try { if (typeof canvas.toBlob === 'function') canvas.toBlob(b => resolve(b || null), 'image/png'); else resolve(null); } catch (e) { resolve(null); }
        });
      }
      async function xpCopyText(text) {
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); triggerToast(tr('คัดลอกข้อความแล้ว วางในแอปที่ต้องการได้เลย', 'Text copied. Paste it in any app'), '📋'); return true; }
        } catch (e) {}
        const ta = xpEl('xpShareText');
        if (ta) { ta.focus(); ta.select(); }
        triggerToast(tr('คัดลอกอัตโนมัติไม่ได้ กดค้างที่ข้อความเพื่อคัดลอกเอง', 'Could not copy automatically. Press and hold the text to copy it'), '⚠️');
        return false;
      }
      async function xpShareNow() {
        const o = xpShareOpt; if (!o) return;
        const ta = xpEl('xpShareText');
        const text = ta ? ta.value : xpShareCaption(o);
        // the picture file was made when the card was drawn: no waiting here, so the phone still sees the tap
        // (Safari refuses a share sheet that opens too long after the tap)
        // (a tap right after drawing waits the few ms the file still needs)
        const blob = o.drawn ? (o.blob || (o.blobP ? await o.blobP : null)) : null;
        try {
          if (blob && typeof File === 'function' && navigator.canShare && navigator.share) {
            const file = new File([blob], xpShareFileName(o), { type: 'image/png' });
            if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, title: 'JamNian' }); return; }
          }
          if (navigator.share) { await navigator.share({ title: 'JamNian', text }); return; }
        } catch (e) { if (e && e.name === 'AbortError') return; }
        await xpCopyText(text); // this phone cannot open a share sheet: the text is copied instead
      }
      function xpShareFileName(o) { return o.kind === 'badge' ? 'jamnian-badge-' + String(o.badge).replace(/[^a-z0-9_]/gi, '') + '.png' : 'jamnian-level-' + o.level + '.png'; }
      async function xpSaveImage() {
        const o = xpShareOpt, canvas = xpEl('xpShareCanvas');
        if (!o || !canvas || !o.drawn) { triggerToast(tr('เครื่องนี้สร้างรูปไม่ได้ ใช้ปุ่มคัดลอกข้อความแทน', 'This device cannot make the picture. Use Copy text instead'), '⚠️'); return; }
        const blob = o.blob || (o.blobP ? await o.blobP : null);
        // phones (iPhone app on the home screen especially): a download link can open a page with no way back,
        // so the share sheet is used: it has "Save Image" / "Save to Files"
        try {
          if (blob && typeof File === 'function' && navigator.canShare && navigator.share) {
            const file = new File([blob], xpShareFileName(o), { type: 'image/png' });
            if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; }
          }
        } catch (e) { if (e && e.name === 'AbortError') return; }
        let href = '', revoke = null;
        try {
          if (blob && window.URL && URL.createObjectURL) { href = URL.createObjectURL(blob); revoke = href; }
          else if (typeof canvas.toDataURL === 'function') href = canvas.toDataURL('image/png');
        } catch (e) {}
        if (!href) { triggerToast(tr('บันทึกรูปไม่ได้ ลองแชร์หรือคัดลอกข้อความแทน', 'Could not save the picture. Try Share or Copy text'), '⚠️'); return; }
        const a = document.createElement('a');
        a.href = href; a.download = xpShareFileName(o);
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        if (revoke) setTimeout(() => { try { URL.revokeObjectURL(revoke); } catch (e) {} }, 15000);
        triggerToast(tr('สั่งบันทึกรูปแล้ว ดูได้ในไฟล์ / ดาวน์โหลดของเครื่อง', 'Save started. Look in Files / Downloads on your device'), '🖼️');
      }
      function openShareCard(o) {
        const m = xpEl('shareCardModal'), body = xpEl('shareCardBody');
        if (!m || !body) return;
        xpShareOpt = { kind: o.kind === 'badge' ? 'badge' : 'level', level: Math.min(XP_MAX_LEVEL, Math.max(1, Math.floor(o.level) || 1)), badge: o.badge || '', ratio: '9:16', drawn: false };
        const E = escapeHtml;
        body.innerHTML = `<div class="flex items-center gap-2"><h2 id="shareCardTitle" class="flex-1 min-w-0 text-base font-bold truncate">${E(tr('แชร์ความสำเร็จ', 'Share your progress'))}</h2>`
          + `<button type="button" id="shareCardClose" class="xp-x min-h-[44px] min-w-[44px] rounded-xl text-lg font-bold cursor-pointer" aria-label="${E(tr('ปิด', 'Close'))}">✕</button></div>`
          + `<div class="xp-ratio" role="group" aria-label="${E(tr('ขนาดรูป', 'Picture size'))}"><button type="button" class="xp-ratio-btn is-on" data-ratio="9:16">${E(tr('แนวตั้ง 9:16', 'Tall 9:16'))}</button><button type="button" class="xp-ratio-btn" data-ratio="1:1">${E(tr('จัตุรัส 1:1', 'Square 1:1'))}</button></div>`
          + `<canvas id="xpShareCanvas" class="xp-share-canvas" role="img" aria-label="${E(tr('ตัวอย่างการ์ดแชร์', 'Share card preview'))}"></canvas>`
          + `<p id="xpShareNoDraw" class="xp-note" style="display:none">${E(tr('เครื่องนี้สร้างรูปไม่ได้ แชร์เป็นข้อความได้', 'This device cannot make the picture. You can still share the text'))}</p>`
          + `<label class="xp-h" for="xpShareText" style="display:block">${E(tr('ข้อความที่จะแชร์ (แก้ไขได้)', 'Caption (you can edit it)'))}</label>`
          + `<textarea id="xpShareText" class="input xp-share-text" maxlength="400"></textarea>`
          + `<p class="xp-note">${E(tr('รูปสร้างบนเครื่องนี้ มีเพียงเลเวล ชื่อขั้น และชื่อแอป ไม่มียอดเงินหรือข้อมูลส่วนตัว ยังไม่มีอะไรถูกส่งออกจนกว่าคุณจะกดแชร์', 'The picture is made on this device. It only shows the level, stage name and app name: no money or personal data. Nothing is sent until you tap Share'))}</p>`
          + `<button type="button" id="xpShareBtn" class="xp-btn xp-btn-main">📤 ${E(tr('แชร์', 'Share'))}</button>`
          + `<div class="grid grid-cols-2 gap-2"><button type="button" id="xpSaveBtn" class="xp-btn xp-btn-soft">🖼️ ${E(tr('บันทึกรูป', 'Save image'))}</button><button type="button" id="xpCopyBtn" class="xp-btn xp-btn-soft">📋 ${E(tr('คัดลอกข้อความ', 'Copy text'))}</button></div>`;
        xpEl('xpShareText').value = xpShareCaption(xpShareOpt);
        const redraw = () => {
          const cv = xpEl('xpShareCanvas');
          xpShareOpt.drawn = xpDrawCard(cv, xpShareOpt);
          xpShareOpt.blob = null;
          const mine = xpShareOpt;
          mine.blobP = mine.drawn ? xpCanvasBlob(cv).then(bl => { mine.blob = bl; return bl; }) : null;
          cv.style.display = xpShareOpt.drawn ? '' : 'none';
          xpEl('xpShareNoDraw').style.display = xpShareOpt.drawn ? 'none' : '';
        };
        redraw();
        body.querySelectorAll('[data-ratio]').forEach(b => b.addEventListener('click', () => {
          xpShareOpt.ratio = b.getAttribute('data-ratio');
          body.querySelectorAll('[data-ratio]').forEach(z => z.classList.toggle('is-on', z === b));
          redraw();
        }));
        xpEl('shareCardClose').addEventListener('click', closeShareCard);
        xpEl('xpShareBtn').addEventListener('click', xpShareNow);
        xpEl('xpSaveBtn').addEventListener('click', xpSaveImage);
        xpEl('xpCopyBtn').addEventListener('click', () => xpCopyText(xpEl('xpShareText').value));
        m.style.display = 'flex';
        xpEl('xpShareBtn').focus();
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
