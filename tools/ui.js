const fs = require('fs');
const { boot, sleep } = require('./harness');
const FILE = 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const st = w => JSON.parse(w.localStorage.getItem('jamnian_v5_clean') || 'null');
const pad = n => String(n).padStart(2, '0');
const ds = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fire = (w, el, t) => el.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
const chat = (w, d, text) => { const i = d.getElementById('chatInput'); i.value = text; fire(w, i, 'input'); fire(w, d.getElementById('chatEntryForm'), 'submit'); };
const mk = (date, amount, id) => ({ id, date, note: 'กาแฟ', amount, type: 'expense', tagId: 'food', tagName: 'อาหาร', tagColor: '#C59B47', accountId: 'main', accountName: 'Cash', currency: 'THB' });

(async () => {
  const src = fs.readFileSync(FILE, 'utf8');
  const bodyHtml = src.slice(src.indexOf('<body'));
  ok(!/text-\[(9|10|11)px\]/.test(src), 'no text smaller than 12px');
  ok(!/ตู้เซฟ/.test(src), 'jargon "ตู้เซฟ" removed from UI');
  ok(!/Welcome Wizard|\(Reset\)/.test(bodyHtml), 'English jargon labels removed');
  ok(!/ไฟล์ไฟล์|สำรองข้อมูลสำรอง/.test(src), 'no doubled wording after replacements');
  ok(!/text-neutral-400/.test(bodyHtml.slice(0, bodyHtml.indexOf('<!-- CARD 1')) ), 'no low-contrast neutral-400 text before the dark cards');

  let { w, d, errors } = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true' } });
  await sleep(600);
  ok(errors.length === 0, 'boots clean: ' + JSON.stringify(errors));

  // ---- text size ----
  ok(d.documentElement.getAttribute('data-scale') === 'normal', 'default scale normal');
  d.querySelector('#screen-settings .ui-scale-btn[data-scale="large"]').click();
  await sleep(50);
  ok(d.documentElement.getAttribute('data-scale') === 'large' && st(w).uiScale === 'large', 'scale -> large and saved');
  ok(!d.getElementById('fontSizeBtn'), 'no text-size button in the header (set in Settings)');
  d.querySelector('#screen-settings .ui-scale-btn[data-scale="normal"]').click(); await sleep(30);
  ok(d.documentElement.getAttribute('data-scale') === 'normal', 'settings button back to normal');
  d.querySelector('.ui-scale-btn[data-scale="xlarge"]').click(); await sleep(30);
  const saved = w.localStorage.getItem('jamnian_v5_clean');
  let b2 = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: saved } });
  await sleep(500);
  ok(b2.d.documentElement.getAttribute('data-scale') === 'xlarge', 'scale restored after reload');
  ok(b2.d.querySelector('#screen-settings .ui-scale-btn[data-scale="xlarge"]').classList.contains('active'), 'active button highlighted');
  ok(/ใหญ่มาก/.test(b2.d.getElementById('settingsSummary-display').textContent), 'summary shows size: ' + b2.d.getElementById('settingsSummary-display').textContent);

  // ---- wizard has the size buttons ----
  const bw = boot(FILE);
  await sleep(500);
  const wbtn = bw.d.querySelector('#setupWizard .ui-scale-btn[data-scale="large"]');
  ok(!!wbtn, 'wizard size buttons exist');
  wbtn.click(); await sleep(30);
  ok(bw.d.documentElement.getAttribute('data-scale') === 'large', 'wizard size button works');

  // ---- simple mode ----
  ({ w, d, errors } = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true' } }));
  await sleep(500);
  const adv = d.getElementById('chatAdvancedDetails');
  ok(adv.open === true, 'advanced options open in normal mode');
  const tog = d.getElementById('simpleModeToggle'); tog.checked = true; fire(w, tog, 'change'); await sleep(30);
  ok(d.body.classList.contains('simple-mode') && adv.open === false && st(w).simpleMode === true, 'simple mode: class set, advanced collapsed, saved');
  tog.checked = false; fire(w, tog, 'change'); await sleep(30);
  ok(!d.body.classList.contains('simple-mode') && adv.open === true, 'simple mode off restores');

  // ---- today summary ----
  ok(/วันนี้ใช้ไป ฿0\.00/.test(d.getElementById('todaySummaryMain').textContent), 'summary starts at 0: ' + d.getElementById('todaySummaryMain').textContent);
  chat(w, d, 'กาแฟ 65'); await sleep(80);
  ok(/วันนี้ใช้ไป ฿65\.00/.test(d.getElementById('todaySummaryMain').textContent), 'summary updates: ' + d.getElementById('todaySummaryMain').textContent);
  ok(/ตั้งงบในหน้าตั้งค่า/.test(d.getElementById('todaySummarySub').textContent), 'no budget yet: invites to set one: ' + d.getElementById('todaySummarySub').textContent);
  const bAmt = d.getElementById('budgetAmountInput'); bAmt.value = '10000'; fire(w, bAmt, 'input'); fire(w, bAmt, 'change'); await sleep(60);
  ok(/ใช้ได้อีก/.test(d.getElementById('todaySummarySub').textContent), 'daily allowance sentence after setting a budget: ' + d.getElementById('todaySummarySub').textContent);
  ok(/บันทึกวันนี้แล้ว/.test(d.getElementById('todaySummaryStreak').textContent), 'recorded-today message: ' + d.getElementById('todaySummaryStreak').textContent);

  // ---- streak ----
  const t0 = new Date(); const y1 = new Date(); y1.setDate(y1.getDate() - 1); const y2 = new Date(); y2.setDate(y2.getDate() - 2); const y4 = new Date(); y4.setDate(y4.getDate() - 4);
  const sb = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify({ schemaVersion: 6, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], transactions: [mk(ds(t0), 10, 'a'), mk(ds(y1), 10, 'b'), mk(ds(y2), 10, 'c'), mk(ds(y4), 10, 'd')] }) } });
  await sleep(500);
  ok(/บันทึกต่อเนื่อง 3 วัน/.test(sb.d.getElementById('todaySummaryStreak').textContent), 'streak = 3 (gap breaks it): ' + sb.d.getElementById('todaySummaryStreak').textContent);
  const sb2 = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true', jamnian_v5_clean: JSON.stringify({ schemaVersion: 6, savedAt: 1, accounts: [{ id: 'main', name: 'Cash', currency: 'THB' }], transactions: [mk(ds(y1), 10, 'b'), mk(ds(y2), 10, 'c')] }) } });
  await sleep(500);
  ok(/บันทึกต่อเนื่อง 2 วัน/.test(sb2.d.getElementById('todaySummaryStreak').textContent), 'streak alive until end of today: ' + sb2.d.getElementById('todaySummaryStreak').textContent);

  // ---- goal ----
  ({ w, d, errors } = boot(FILE, { storage: { jamnian_wizard_v5_done: 'true' } }));
  await sleep(500);
  ok(d.getElementById('todaySummaryGoals').style.display === 'none', 'goal hidden by default');
  d.getElementById('goalNameInput').value = 'ซื้อโทรศัพท์'; d.getElementById('goalTargetInput').value = '5000';
  d.getElementById('goalForm').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true })); await sleep(60);
  ok(st(w).goals.length === 1 && st(w).goals[0].target === 5000 && st(w).goals[0].name === 'ซื้อโทรศัพท์', 'goal saved');
  ok(d.getElementById('todaySummaryGoals').style.display === 'block', 'goal bar visible');
  chat(w, d, 'ออมเงิน 500'); await sleep(100);
  ok(/10%/.test(d.getElementById('todaySummaryGoals').textContent) && d.querySelector('#todaySummaryGoals [role=progressbar] div').style.width === '10%', 'goal progress 10%: ' + d.getElementById('todaySummaryGoals').textContent);
  ok(/ซื้อโทรศัพท์/.test(d.getElementById('settingsSummary-goal').textContent), 'goal summary: ' + d.getElementById('settingsSummary-goal').textContent);
  d.querySelector('[data-goal-delete]').click(); await sleep(30);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(50);
  ok(d.getElementById('todaySummaryGoals').style.display === 'none', 'goal cleared');
  d.getElementById('goalForm').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true }));
  ok(true, 'save with empty goal does not throw');
  // no change -> no dialog
  chat(w, d, 'น้ำ 10'); await sleep(60);
  const t3 = st(w).transactions.find(t => t.amount === 10);
  w.openEditModal(t3.id);
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(40);
  ok(d.getElementById('actionConfirmModal').style.display === 'none' && d.getElementById('editModal').style.display === 'none', 'no changes: no confirm dialog, form just closes');
  // delete asks too, Escape cancels
  w.openEditModal(t3.id); w.deleteActiveTransaction(); await sleep(40);
  ok(d.getElementById('actionConfirmModal').style.display === 'flex' && /ลบ/.test(d.getElementById('actionConfirmTitle').textContent), 'delete dialog shown');
  ok(/น้ำ/.test(d.getElementById('actionConfirmMessage').textContent) && /฿10\.00/.test(d.getElementById('actionConfirmMessage').textContent), 'delete dialog names the item');
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(30);
  ok(d.getElementById('actionConfirmModal').style.display === 'none' && st(w).transactions.some(t => t.id === t3.id), 'Escape cancels delete');
  d.getElementById('editModal').style.display = 'none';

  // ---- edit without typing, with undo ----
  chat(w, d, 'ข้าว 40'); await sleep(60);
  const tx = st(w).transactions.find(t => t.amount === 40);
  w.openEditModal(tx.id);
  d.getElementById('editTxAmount').value = '45';
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(60);
  const cm = d.getElementById('actionConfirmModal');
  ok(cm.style.display === 'flex', 'edit asks for confirmation');
  ok(st(w).transactions.find(t => t.id === tx.id).amount === 40, 'nothing saved before confirming');
  ok(/จำนวนเงิน: ฿40\.00 → ฿45\.00/.test(d.getElementById('actionConfirmMessage').textContent), 'dialog lists the change: ' + d.getElementById('actionConfirmMessage').textContent);
  ok(/ยืนยันที่จะบันทึกการแก้ไข/.test(d.getElementById('actionConfirmTitle').textContent), 'dialog title asks to confirm save');
  d.getElementById('actionConfirmCancelBtn').click(); await sleep(30);
  ok(cm.style.display === 'none' && st(w).transactions.find(t => t.id === tx.id).amount === 40 && d.getElementById('editModal').style.display === 'flex', 'cancel keeps the edit form open and data unchanged');
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(60);
  d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  ok(st(w).transactions.find(t => t.id === tx.id).amount === 45, 'confirmed edit saved');
  ok(d.getElementById('editModal').style.display === 'none', 'edit form closes after saving');
  d.getElementById('toastActionBtn').click(); await sleep(60);
  ok(st(w).transactions.find(t => t.id === tx.id).amount === 40, 'undo restores previous amount');
  // learning + undo
  chat(w, d, 'ขนมปังกรอบ 30'); await sleep(60);
  const tx2 = st(w).transactions.find(t => t.amount === 30);
  w.openEditModal(tx2.id);
  d.getElementById('editTxTag').value = 'shopping';
  fire(w, d.getElementById('editTxForm'), 'submit'); await sleep(60);
  ok(/หมวดหมู่:/.test(d.getElementById('actionConfirmMessage').textContent), 'dialog lists the category change');
  d.getElementById('actionConfirmOkBtn').click(); await sleep(60);
  ok(st(w).tags.find(t => t.id === 'shopping').keywords.includes('ขนมปังกรอบ'), 'keyword learned from edit');
  d.getElementById('toastActionBtn').click(); await sleep(60);
  ok(!st(w).tags.find(t => t.id === 'shopping').keywords.includes('ขนมปังกรอบ') && st(w).transactions.find(t => t.id === tx2.id).tagId !== 'shopping', 'undo also removes the learned keyword');

  // ---- accessibility ----
  const btns = [...d.querySelectorAll('button')];
  const unnamed = btns.filter(b => !/[ก-๙A-Za-z0-9]/.test(b.textContent || '') && !b.getAttribute('aria-label'));
  ok(unnamed.length === 0, 'every button has a name (' + unnamed.length + ' unnamed)');
  const nums = [...d.querySelectorAll('input[type="number"]')];
  ok(nums.length > 0 && nums.every(i => i.getAttribute('inputmode')), `all ${nums.length} number inputs have inputmode`);
  ok(d.getElementById('editModal').getAttribute('role') === 'dialog' && d.getElementById('toastNotification').getAttribute('aria-live') === 'polite', 'dialog/toast roles set');
  ok(d.getElementById('startDayDummy') === null, 'sanity');
  ok(errors.length === 0, 'no runtime errors: ' + JSON.stringify(errors));

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
