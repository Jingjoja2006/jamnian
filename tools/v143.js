// JamNian dev tool (not needed on the phone). Version 1.43: less empty space at the bottom of home. Usage: node v143.js
const fs = require('fs');
const path = require('path');
const LOCAL = path.join(__dirname, '..', 'JamNian.html');
const FILE = fs.existsSync(LOCAL) ? LOCAL : 'd:/JamNian/JamNian.html';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const html = fs.readFileSync(FILE, 'utf8');
const tag = (html.match(/<section id="screen-chat"[^>]*>/) || [''])[0];
const pb = (tag.match(/\bpb-(\d+)\b/) || [])[1];
ok(tag && pb !== undefined && Number(pb) <= 4, 'home bottom padding is small (pb-' + pb + ')');
ok(!/\bpb-28\b/.test(tag), 'no big pb-28 gap on home');
const v = (html.match(/var APP_VERSION = '(\d+\.\d+)'/) || [])[1];
ok(v && Number(v.split('.')[1]) >= 43, 'APP_VERSION >= 1.43: ' + v);
console.log(`v143: ${pass} passed, ${failN} failed`);
process.exit(failN ? 1 : 0);
