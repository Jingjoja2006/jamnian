      // --- 🏷️ 1.56: choose a category when the app could not tell ("อื่นๆ") ---
      // Before saving: the "อื่นๆ" label under the entry box becomes a "เลือกหมวด ▾" button (works in simple mode too).
      // After saving an entry that is still "อื่นๆ": the message has a "เลือกหมวด" button that moves it.
      // Either way the word is remembered for that category (the same rule as editing in Reports), with a way back.
      var previewPickedTag = ''; // category chosen with the button for the entry being typed ('' = none)
      let tagPickHandler = null;

      // 1.70: income entries are offered the income categories, expenses the expense ones
      function pickableTags(kind) {
        const want = kind === 'income' ? 'income' : 'expense';
        return state.tags.filter(t => (t.type === 'income' ? 'income' : 'expense') === want && t.id !== 'savings' && t.id !== 'other' && t.id !== 'debt');
      }
      window.pickableTags = pickableTags; // for the tests (read only)
      function openTagPicker(note, onPick, kind) {
        const m = document.getElementById('tagPickModal');
        const list = document.getElementById('tagPickList');
        if (!m || !list) return;
        const noteEl = document.getElementById('tagPickNote');
        if (noteEl) noteEl.textContent = note ? '"' + note + '"' : '';
        list.innerHTML = pickableTags(kind).map(t => `
          <button type="button" data-pick-tag="${escapeHtml(t.id)}" class="flex items-center gap-2 w-full text-left bg-white border border-neutral-200 hover:border-gold-border rounded-xl px-3 py-2.5 min-h-[48px] text-sm font-bold text-obsidian cursor-pointer active:scale-95 transition">
            <span class="w-3 h-3 rounded-full shrink-0" style="background:${escapeHtml(t.color)}" aria-hidden="true"></span>
            <span class="min-w-0 break-words leading-snug">${escapeHtml(t.name)}</span>
          </button>`).join('');
        tagPickHandler = onPick;
        m.style.display = 'flex';
      }
      function closeTagPicker() {
        tagPickHandler = null;
        const m = document.getElementById('tagPickModal');
        if (m) m.style.display = 'none';
      }
      (function wireTagPicker() {
        const list = document.getElementById('tagPickList');
        if (list) list.addEventListener('click', e => {
          const b = e.target.closest('[data-pick-tag]');
          if (!b) return;
          const h = tagPickHandler;
          closeTagPicker();
          if (h) h(b.getAttribute('data-pick-tag'));
        });
        const cancel = document.getElementById('tagPickCancelBtn');
        if (cancel) cancel.addEventListener('click', closeTagPicker);
        closeOnOutsideTap('tagPickModal', closeTagPicker);
        // the button in the preview under the entry box
        const badge = document.getElementById('previewTagBadge');
        if (badge) badge.addEventListener('click', e => {
          if (!e.target.closest('#previewPickTagBtn')) return;
          const parsed = parseChatMessage(chatInput.value);
          openTagPicker(parsed ? parsed.note : '', id => {
            previewPickedTag = id;
            overrideTagSelect.value = id;
            overrideTagSelect.dispatchEvent(new Event('change'));
          }, parsed && parsed.isExplicitIncome ? 'income' : 'expense');
        });
        // the entry box was emptied: the choice was only for that entry
        chatInput.addEventListener('input', () => {
          if (previewPickedTag && !chatInput.value.trim()) {
            previewPickedTag = '';
            if (overrideTagSelect.value !== 'transfer') { overrideTagSelect.value = 'auto'; overrideTagSelect.dispatchEvent(new Event('change')); }
          }
        });
      })();

      // after saving: move an entry that went to "อื่นๆ" to the chosen category, and remember its word
      function pickTagForSavedTx(txId) {
        const tx = state.transactions.find(t => t.id === txId);
        if (!tx) return;
        openTagPicker(tx.note, id => {
          const tag = state.tags.find(t => t.id === id);
          if (!tag || tag.id === tx.tagId) return;
          const before = { tagId: tx.tagId, tagName: tx.tagName, tagColor: tx.tagColor, type: tx.type };
          tx.tagId = tag.id; tx.tagName = tag.name; tx.tagColor = tag.color; tx.type = tag.type;
          const kw = learnKeywordFromEdit(tx.note, tag);
          markDataModified();
          renderAll();
          triggerToast(tr(`ย้าย "${tx.note}" ไปหมวด ${tag.name} แล้ว`, `"${tx.note}" moved to ${tag.name}`) + (kw ? tr(' • จำคำนี้ไว้ใช้ครั้งหน้า', ' • remembered for next time') : ''), '🏷️', {
            label: tr('เลิกทำ', 'Undo'), duration: 7000,
            onClick: () => {
              Object.assign(tx, before);
              if (kw && Array.isArray(tag.keywords)) tag.keywords = tag.keywords.filter(k => String(k).toLowerCase() !== kw);
              markDataModified();
              renderAll();
              triggerToast(tr('ยกเลิกแล้ว', 'Undone'), '↩️');
            }
          });
        }, tx.type === 'income' ? 'income' : 'expense');
      }

      // the message after saving one typed entry
      function savedEntryToast(tx, parsedTag, learned, learnedTag, currency) {
        const base = `บันทึก "${tx.note}" (${formatValueByCurrency(tx.amount, currency)}) เรียบร้อย`;
        if (learned) {
          triggerToast(base + tr(` • จำไว้ว่า "${learned}" อยู่ในหมวด ${learnedTag.name}`, ` • "${learned}" will go to ${learnedTag.name} from now on`), '✨', {
            label: tr('ไม่ต้องจำ', "Don't remember"), duration: 7000,
            onClick: () => {
              learnedTag.keywords = (learnedTag.keywords || []).filter(k => String(k).toLowerCase() !== learned);
              saveState();
              triggerToast(tr(`ไม่จำ "${learned}" แล้ว`, `"${learned}" forgotten`), '↩️');
            }
          });
          return;
        }
        if (tx.tagId === 'other' && parsedTag && parsedTag.id === 'other' && pickableTags(tx.type === 'income' ? 'income' : 'expense').length) {
          triggerToast(base + tr(' • อยู่ในหมวด อื่นๆ', ' • filed under Other'), '❓', {
            label: tr('เลือกหมวด', 'Choose'), duration: 7000, onClick: () => pickTagForSavedTx(tx.id)
          });
          return;
        }
        triggerToast(base, '✨');
      }
