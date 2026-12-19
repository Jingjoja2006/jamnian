// JamNian dev tool (not needed on the phone). Version 1.48: no "ข้าม" (skip) on the welcome screen, the name is required.
// Usage: node v148.js
const fs = require('fs');
const path = require('path');
const { boot, sleep } = require('./harness');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const html = fs.readFileSync(FILE, 'utf8');

(async () => {
  const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
  ok(v && (Number(v.split('.')[0]) > 1 || Number(v.split('.')[1]) >= 48), 'APP_VERSION >= 1.48: ' + v);
  const b = boot(FILE);
  await sleep(600);
  const { w, d } = b;
  ok(d.getElementById('setupWizard').style.display === 'flex', 'welcome screen on first run');
  ok(!d.getElementById('wizardSkipBtn') && !/>\s*ข้าม\s*</.test(d.getElementById('setupWizard').innerHTML), 'no skip button');
  d.getElementById('wizardNextBtn').click(); await sleep(40);
  ok(d.getElementById('setupWizard').style.display === 'flex' && d.getElementById('wizardNameError').style.display === 'block', 'no name: cannot go on');
  ok(!!d.getElementById('wizardRestoreVaultBtn'), 'restoring from the old phone is still possible without a name');
  d.getElementById('wizardNameInput').value = 'นัท';
  d.getElementById('wizardNextBtn').click(); await sleep(60);
  ok(!d.querySelector('.wizard-step[data-step="2"]').classList.contains('hidden'), 'with a name: on to the last page');
  d.getElementById('wizardNextBtn').click(); await sleep(40);
  ok(d.getElementById('setupWizard').style.display === 'none' && JSON.parse(w.localStorage.getItem('jamnian_v5_clean')).profile.name === 'นัท', '"เริ่มใช้งาน JamNian" closes it, name saved');
  ok(b.errors.length === 0, 'no errors: ' + JSON.stringify(b.errors));

  // the backup section is called "ข้อมูลและการสำรอง" / "Data & backup" (it also has clean-up and reset)
  const T = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
  const sec = bb => T(bb.d.querySelector('details[data-section="backup"] > summary .text-base'));
  ok(sec(b) === 'ข้อมูลและการสำรอง', 'Thai title: ' + sec(b));
  const en = boot(FILE, { english: true, storage: { jamnian_wizard_v5_done: 'true', jamnian_lang_v1: 'en' } });
  await sleep(600);
  ok(sec(en) === 'Data & backup', 'English title: ' + sec(en));
  ok(!/การสำรองข้อมูล</.test(html), 'old title gone');
  console.log(`v148: ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
