      // 2.0: import entries from a CSV file (bank statement or spreadsheet).
      // The reading part (window.JamCsv: decode, parse, detect, toEntries) is pure; the preview window is drawn below.
      // Imported entries get no EXP: this file never calls xpOnEntry and never uses stampNewTx.
      (function () {
        const MAX_BYTES = 5 * 1024 * 1024;
        const MAX_ROWS = 20000;

        // ---------- decoding ----------
        function utf8Manual(b) {
          let s = '', i = 0;
          const cont = k => k < b.length && (b[k] & 0xC0) === 0x80;
          while (i < b.length) {
            const c = b[i++];
            if (c < 0x80) s += String.fromCharCode(c);
            else if (c >= 0xC2 && c < 0xE0 && cont(i)) s += String.fromCharCode(((c & 31) << 6) | (b[i++] & 63));
            else if (c >= 0xE0 && c < 0xF0 && cont(i) && cont(i + 1)) { s += String.fromCharCode(((c & 15) << 12) | ((b[i] & 63) << 6) | (b[i + 1] & 63)); i += 2; }
            else if (c >= 0xF0 && c < 0xF5 && cont(i) && cont(i + 1) && cont(i + 2)) { s += String.fromCodePoint(((c & 7) << 18) | ((b[i] & 63) << 12) | ((b[i + 1] & 63) << 6) | (b[i + 2] & 63)); i += 3; }
            else s += '\uFFFD';
          }
          return s;
        }
        // windows-874 (TIS-620 + a few punctuation marks), done by hand so it also works where TextDecoder has no such label
        const W874 = { 0x80: 0x20AC, 0x85: 0x2026, 0x91: 0x2018, 0x92: 0x2019, 0x93: 0x201C, 0x94: 0x201D, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014, 0xA0: 0xA0 };
        function win874(b) {
          let s = '';
          for (let i = 0; i < b.length; i++) {
            const c = b[i];
            if (c < 0x80) s += String.fromCharCode(c);
            else if (W874[c]) s += String.fromCharCode(W874[c]);
            else if (c >= 0xA1 && c <= 0xFB && !(c >= 0xDB && c <= 0xDE)) s += String.fromCharCode(0x0E00 + c - 0xA0);
            else s += '\uFFFD';
          }
          return s;
        }
        function decode(input) {
          const b = input instanceof Uint8Array ? input : new Uint8Array(input);
          let s;
          try { s = typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8').decode(b) : utf8Manual(b); } catch (e) { s = utf8Manual(b); }
          if (s.indexOf('\uFFFD') !== -1) s = win874(b);
          return s.replace(/^\uFEFF/, '');
        }

        // ---------- splitting into rows ----------
        function sniff(text) {
          const lines = [];
          let cur = '', q = false;
          for (let i = 0; i < text.length && lines.length < 10; i++) {
            const c = text[i];
            if (c === '"') { q = !q; cur += c; }
            else if (!q && (c === '\n' || c === '\r')) { if (cur.trim()) lines.push(cur); cur = ''; }
            else cur += c;
          }
          if (cur.trim() && lines.length < 10) lines.push(cur);
          let best = ',', bestScore = -1;
          [',', ';', '\t'].forEach(sep => {
            const freq = {};
            lines.forEach(l => {
              let n = 0, qq = false;
              for (let i = 0; i < l.length; i++) { if (l[i] === '"') qq = !qq; else if (!qq && l[i] === sep) n++; }
              if (n) freq[n] = (freq[n] || 0) + 1;
            });
            Object.keys(freq).forEach(k => { const score = freq[k] * 1000 + Number(k); if (score > bestScore) { bestScore = score; best = sep; } });
          });
          return best;
        }
        function parse(text, maxRows) {
          text = String(text == null ? '' : text).replace(/^\uFEFF/, '');
          const cap = maxRows || MAX_ROWS;
          const sep = sniff(text);
          const rows = [];
          let row = [], cell = '', q = false, truncated = false;
          const endRow = () => { row.push(cell); cell = ''; if (row.some(c => String(c).trim() !== '')) rows.push(row.map(c => String(c).trim())); row = []; };
          for (let i = 0; i < text.length; i++) {
            const c = text[i];
            if (q) {
              if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
              else cell += c;
            } else if (c === '"' && cell.trim() === '') { q = true; cell = ''; }
            else if (c === sep) { row.push(cell); cell = ''; }
            else if (c === '\n' || c === '\r') {
              if (c === '\r' && text[i + 1] === '\n') i++;
              endRow();
              if (rows.length > cap) { rows.length = cap; truncated = true; break; }
            } else cell += c;
          }
          if (!truncated && (cell !== '' || row.length)) { endRow(); if (rows.length > cap) { rows.length = cap; truncated = true; } }
          return { sep, rows, truncated };
        }

        // ---------- dates and amounts ----------
        const TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
        const TH_ABBR = ['มค', 'กพ', 'มีค', 'เมย', 'พค', 'มิย', 'กค', 'สค', 'กย', 'ตค', 'พย', 'ธค'];
        const EN_ABBR = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
        function monthOf(tok) {
          const t = String(tok).replace(/[.\s]/g, '').toLowerCase();
          let i = TH_ABBR.indexOf(t);
          if (i < 0) i = TH_MONTHS.indexOf(t);
          if (i < 0 && /^[a-z]{3,9}$/.test(t)) i = EN_ABBR.indexOf(t.slice(0, 3));
          return i < 0 ? 0 : i + 1;
        }
        function mkDate(y, m, d) {
          y = Number(y); m = Number(m); d = Number(d);
          if (y < 100) y = y >= 60 ? 1957 + y : 2000 + y;   // two digits: 60-99 = Buddhist 2560-2599, else 20yy
          else if (y >= 2400) y -= 543;
          if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1) return '';
          if (d > new Date(Date.UTC(y, m, 0)).getUTCDate()) return '';
          return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        }
        function parseDate(raw, mdy) {
          const s = thaiDigitsToAscii(String(raw == null ? '' : raw)).replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
          if (!s) return '';
          let m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?!\d)/);
          if (m) return mkDate(m[1], m[2], m[3]);
          m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d{2})(?!\d)/);
          if (m) return mdy ? mkDate(m[3], m[1], m[2]) : mkDate(m[3], m[2], m[1]);
          m = s.match(/^(\d{1,2})\s*[-\/ ]?\s*([A-Za-z\u0E00-\u0E7F][A-Za-z\u0E00-\u0E7F.\s]*?)\s*[-\/ ]?\s*(\d{4}|\d{2})(?!\d)/);
          if (m) { const mo = monthOf(m[2]); return mo ? mkDate(m[3], mo, m[1]) : ''; }
          m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?\s+(\d{4})(?!\d)/);
          if (m) { const mo = monthOf(m[1]); return mo ? mkDate(m[3], mo, m[2]) : ''; }
          return '';
        }
        // -> { v, neg } or null
        function parseAmount(raw) {
          let s = thaiDigitsToAscii(String(raw == null ? '' : raw)).replace(/[\u2212\u2013\u2014]/g, '-').replace(/\u00A0/g, ' ');
          s = s.replace(/บาท|thb|฿|\$|€|£|¥/gi, '').replace(/\s+/g, '');
          if (!s) return null;
          let neg = false;
          if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
          if (/^-/.test(s)) { neg = true; s = s.slice(1); }
          if (/-$/.test(s)) { neg = true; s = s.slice(0, -1); }
          if (/dr$/i.test(s)) { neg = true; s = s.slice(0, -2); } else if (/cr$/i.test(s)) s = s.slice(0, -2);
          s = s.replace(/^\+/, '');
          if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
          const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
          if (lc !== -1 && ld !== -1) s = lc > ld ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
          else if (lc !== -1) s = (s.indexOf(',') === lc && /,\d{1,2}$/.test(s)) ? s.replace(',', '.') : s.replace(/,/g, '');
          if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return null;
          const v = round2(parseFloat(s));
          return Number.isFinite(v) ? { v, neg } : null;
        }

        // ---------- column detection ----------
        const SYN = {
          date: ['วันที่', 'วันที่ทำรายการ', 'date', 'transaction date', 'posting date', 'trans date', 'value date'],
          time: ['เวลา', 'time'],
          desc: ['รายการ', 'รายละเอียด', 'บันทึก', 'description', 'details', 'detail', 'note', 'notes', 'memo', 'narrative', 'particulars'],
          amount: ['จำนวนเงิน', 'จำนวน', 'amount', 'ยอดเงิน'],
          debit: ['ถอน', 'ถอนเงิน', 'เดบิต', 'จ่าย', 'withdrawal', 'withdrawals', 'debit', 'money out', 'paid out'],
          credit: ['ฝาก', 'ฝากเงิน', 'เครดิต', 'รับ', 'deposit', 'deposits', 'credit', 'money in', 'paid in'],
          type: ['ประเภท', 'ประเภทรายการ', 'type', 'transaction type'],
          category: ['หมวดหมู่', 'หมวด', 'category', 'tag'],
          currency: ['สกุลเงิน', 'currency', 'ccy'],
          wallet: ['บัญชีต้นทาง', 'กระเป๋า', 'บัญชี', 'account', 'wallet', 'from account'],
          // the columns at the end of this app's own export (transfers): the wallet it went to, and what arrived in another currency
          toWallet: ['ไปยังบัญชีปลายทาง', 'to account', 'to wallet'],
          toAmount: ['ยอดที่ได้รับ', 'received amount', 'amount received'],
          toCurrency: ['สกุลที่ได้รับ', 'received currency', 'currency received']
        };
        const SUB = {
          debit: ['withdraw', 'debit', 'money out', 'ถอน', 'เดบิต'],
          credit: ['deposit', 'credit', 'money in', 'ฝาก', 'เครดิต'],
          date: ['date', 'วันที่'], type: ['type', 'ประเภท'], category: ['category', 'หมวด'], currency: ['currency', 'สกุล'],
          wallet: ['account', 'wallet', 'บัญชี', 'กระเป๋า'], desc: ['description', 'detail', 'narrative', 'memo', 'รายละเอียด', 'รายการ', 'note', 'บันทึก'], amount: ['amount', 'จำนวน']
        };
        const EXACT_ORDER = ['date', 'time', 'desc', 'amount', 'debit', 'credit', 'type', 'category', 'currency', 'wallet'];
        const SUB_ORDER = ['debit', 'credit', 'date', 'type', 'category', 'currency', 'wallet', 'desc', 'amount'];
        const EXTRA_ORDER = ['toWallet', 'toAmount', 'toCurrency'];
        // (these columns are found by their exact names only; the name-part search below never takes them for another column)
        const IGNORE = /ปลายทาง|to account|balance|คงเหลือ|ที่ได้รับ|received/i;
        function headerCols(cells) {
          const cols = {};
          const used = new Set();
          const cands = cells.map(c => {
            const w = String(c).replace(/^\uFEFF/, '').trim().toLowerCase().replace(/\s+/g, ' ');
            const out = [w], pm = w.match(/^(.*?)\s*\((.*)\)\s*$/);
            if (pm) { out.push(pm[1].trim(), pm[2].trim()); }
            return out;
          });
          const skip = cells.map(c => IGNORE.test(String(c)));
          cells.forEach((c, i) => {
            for (const role of (skip[i] ? EXTRA_ORDER : EXACT_ORDER.concat(EXTRA_ORDER))) {
              if (cols[role] === undefined && cands[i].some(x => SYN[role].indexOf(x) !== -1)) { cols[role] = i; used.add(i); break; }
            }
          });
          SUB_ORDER.forEach(role => {
            if (cols[role] !== undefined) return;
            for (let i = 0; i < cells.length; i++) {
              if (skip[i] || used.has(i)) continue;
              if (cands[i][0] && SUB[role].some(t => cands[i][0].indexOf(t) !== -1)) { cols[role] = i; used.add(i); break; }
            }
          });
          return cols;
        }
        function detect(rows) {
          const ncols = rows.reduce((m, r) => Math.max(m, r.length), 0);
          let best = null;
          for (let r = 0; r < Math.min(rows.length, 15); r++) {
            const cols = headerCols(rows[r]);
            const n = Object.keys(cols).length;
            const valid = cols.date !== undefined && (cols.amount !== undefined || cols.debit !== undefined || cols.credit !== undefined);
            const score = (valid ? 100 : 0) + n;
            if (n >= 2 && (!best || score > best.score)) best = { r, cols, score, valid };
          }
          const out = { headerIndex: -1, ncols, cols: {} };
          if (best) { out.headerIndex = best.r; out.cols = best.cols; }
          // nothing recognised by name: look at what the cells contain
          const data = rows.slice(out.headerIndex + 1, out.headerIndex + 51);
          const usedNow = () => new Set(Object.keys(out.cols).map(k => out.cols[k]));
          const share = (col, test) => { const v = data.map(r => r[col]).filter(x => x !== undefined && x !== ''); return v.length ? v.filter(test).length / v.length : 0; };
          if (out.cols.date === undefined) {
            for (let c = 0; c < ncols; c++) if (!usedNow().has(c) && share(c, x => !!parseDate(x)) >= 0.6) { out.cols.date = c; break; }
          }
          if (out.cols.amount === undefined && out.cols.debit === undefined && out.cols.credit === undefined) {
            for (let c = ncols - 1; c >= 0; c--) if (!usedNow().has(c) && share(c, x => !!parseAmount(x) && !parseDate(x)) >= 0.6) { out.cols.amount = c; break; }
          }
          if (out.cols.desc === undefined) {
            for (let c = 0; c < ncols; c++) if (!usedNow().has(c) && share(c, x => !parseAmount(x) && !parseDate(x)) >= 0.6) { out.cols.desc = c; break; }
          }
          if (out.headerIndex < 0 && out.cols.date !== undefined && rows.length && !parseDate(rows[0][out.cols.date])) out.headerIndex = 0;
          return out;
        }

        // ---------- rows -> entries ----------
        const lc = s => String(s == null ? '' : s).trim().toLowerCase();
        const stripLead = s => lc(s).replace(/^[^\p{L}\p{N}]+/u, '');
        function typeWord(s) {
          const t = lc(s);
          if (!t) return '';
          if (/โอน|transfer/.test(t)) return 'transfer';
          if (/รายรับ|income|credit|deposit|ฝาก|เงินเข้า|รับ/.test(t)) return 'income';
          if (/รายจ่าย|expense|debit|withdraw|ถอน|จ่าย|เงินออก/.test(t)) return 'expense';
          return '';
        }
        function defaultGuess(note, amount, type, tags) {
          let tag = null;
          try {
            const text = String(note).replace(/#/g, ' ') + (type === 'income' ? ' +' : ' ') + amount;
            const p = parseChatMessage(text);
            if (p && p.tag && p.tag.type === type && p.tag.id !== 'savings') tag = p.tag;
          } catch (e) { /* use the fallback below */ }
          if (!tag) tag = type === 'income' ? (tags.find(t => t.type === 'income') || getFallbackTag()) : getFallbackTag();
          return tag;
        }
        function toEntries(rows, det, ctx) {
          ctx = ctx || {};
          const wallets = ctx.wallets || state.accounts;
          const wallet = ctx.wallet || wallets[0] || { id: 'main', name: 'Cash', currency: 'THB' };
          const tags = ctx.tags || state.tags;
          const existing = ctx.existing || state.transactions;
          const curOk = ctx.currencyOk || (c => isCurrencyEnabled(c));
          const guess = ctx.guess || defaultGuess;
          const cols = det.cols || {};
          const data = rows.slice((det.headerIndex == null ? -1 : det.headerIndex) + 1);
          const cell = (r, k) => (cols[k] === undefined || cols[k] === '' || cols[k] === null ? '' : String(r[Number(cols[k])] == null ? '' : r[Number(cols[k])]).trim());
          const res = { entries: [], total: 0, bad: 0, dup: 0, expense: 0, income: 0, transfer: 0, skipT: 0, minDate: '', maxDate: '', mapped: cols.date !== undefined && (cols.amount !== undefined || cols.debit !== undefined || cols.credit !== undefined) };
          if (!res.mapped) { res.bad = data.length; return res; }
          // day / month order for the whole file: DD/MM unless a month number above 12 shows MM/DD
          let firstBig = false, secondBig = false, hasNeg = false;
          data.forEach(r => {
            const m = thaiDigitsToAscii(cell(r, 'date')).match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.]\d{2,4}/);
            if (m) { if (Number(m[1]) > 12) firstBig = true; if (Number(m[2]) > 12) secondBig = true; }
            if (cols.amount !== undefined) { const a = parseAmount(cell(r, 'amount')); if (a && a.neg) hasNeg = true; }
          });
          const mdy = secondBig && !firstBig;
          const keyOf = (date, amount, type, accId, note, toId) => date + '|' + Number(amount).toFixed(2) + '|' + type + '|' + accId + '|' + lc(note) + (type === 'transfer' ? '|' + (toId || '') : '');
          // one for one: every entry already on the phone cancels only ONE row of the file (two real "coffee 60" rows
          // on one day are both kept when the phone has none, and only one is dropped when the phone has one)
          const have = new Map();
          existing.forEach(t => { if (!t) return; const k = keyOf(t.date, t.amount, t.type, t.accountId, t.note, t.toAccountId); have.set(k, (have.get(k) || 0) + 1); });
          const findWallet = name => wallets.find(a => lc(a.name) === lc(name) || (typeof walletNameOut === 'function' && lc(walletNameOut(a.name)) === lc(name))) || null;
          const stamp = ctx.now || Date.now();
          const memo = new Map();
          data.forEach(r => {
            const date = parseDate(cell(r, 'date'), mdy);
            let type = '', amount = null;
            const dv = cols.debit !== undefined ? parseAmount(cell(r, 'debit')) : null;
            const cv = cols.credit !== undefined ? parseAmount(cell(r, 'credit')) : null;
            const tw = typeWord(cell(r, 'type'));
            if (dv && dv.v > 0 && cv && cv.v > 0) { res.bad++; return; }
            if (dv && dv.v > 0) { type = 'expense'; amount = dv.v; }
            else if (cv && cv.v > 0) { type = 'income'; amount = cv.v; }
            else if (cols.amount !== undefined) {
              const a = parseAmount(cell(r, 'amount'));
              if (a) { amount = a.v; type = tw === 'income' || tw === 'expense' ? tw : (hasNeg ? (a.neg ? 'expense' : 'income') : 'expense'); }
            }
            if (tw === 'transfer' && amount !== null) type = 'transfer';
            if (!date || amount === null || !(amount > 0) || amount > MAX_AMOUNT || !type) { res.bad++; return; }
            let acc = wallet;
            const wn = cell(r, 'wallet');
            if (wn) { const f = findWallet(wn); if (f) acc = f; }
            if (type === 'transfer') {
              // 2.0: a transfer of this app's own export: both wallets must exist here (by name). Otherwise it is counted
              // as a skipped transfer (not as an unreadable row), because a wrong wallet would change a balance.
              const toAcc = findWallet(cell(r, 'toWallet'));
              const fromAcc = wn ? findWallet(wn) : wallet;
              const srcCur = fromAcc ? normalizeCurrencyCode(fromAcc.currency) : '';
              const ccT = cell(r, 'currency').toUpperCase();
              if (!fromAcc || !toAcc || toAcc.id === fromAcc.id || (/^[A-Z]{3}$/.test(ccT) && ccT !== srcCur)) { res.skipT++; return; }
              const toCur = normalizeCurrencyCode(toAcc.currency);
              let fxT = null;
              if (toCur !== srcCur) {
                const ta = parseAmount(cell(r, 'toAmount'));
                if (!ta || !(ta.v > 0) || ta.v > MAX_AMOUNT) { res.skipT++; return; }
                fxT = { toAmount: ta.v, toCurrency: toCur };
              }
              const note = cell(r, 'desc').replace(/^'(?=[=+\-@])/, '').slice(0, 500) || 'โอนเงิน';
              const catT = cell(r, 'category');
              const sav = /🐷/.test(catT);
              const txT = { id: 'tx_csv_' + stamp + '_' + res.entries.length, date, note, amount, type: 'transfer', tagId: sav ? 'savings' : 'transfer', tagName: sav ? catT.slice(0, 60) : '🔄 โอนเงิน', tagColor: sav ? '#D4AF37' : '#fbbf24',
                accountId: fromAcc.id, accountName: fromAcc.name, currency: srcCur, toAccountId: toAcc.id, toAccountName: toAcc.name };
              if (fxT) { txT.toAmount = fxT.toAmount; txT.toCurrency = fxT.toCurrency; }
              const tmT = cell(r, 'time');
              const hmT = tmT.match(/^([01]?\d|2[0-3]):([0-5]\d)/);
              if (hmT) txT.time = hmT[1].padStart(2, '0') + ':' + hmT[2];
              else if (tmT) { const p = typeof TIME_PERIODS !== 'undefined' ? TIME_PERIODS.find(x => x.th === tmT) : null; if (p) txT.period = p.id; }
              const kT = keyOf(txT.date, txT.amount, 'transfer', txT.accountId, txT.note, txT.toAccountId);
              if ((have.get(kT) || 0) > 0) { have.set(kT, have.get(kT) - 1); res.dup++; return; }
              res.entries.push(txT);
              res.transfer++;
              if (!res.minDate || date < res.minDate) res.minDate = date;
              if (!res.maxDate || date > res.maxDate) res.maxDate = date;
              return;
            }
            let cur = normalizeCurrencyCode(acc.currency);
            const cc = cell(r, 'currency').toUpperCase();
            if (/^[A-Z]{3}$/.test(cc) && curOk(cc)) cur = cc;
            let note = cell(r, 'desc').replace(/^'(?=[=+\-@])/, '').slice(0, 500);
            if (!note) note = 'รายการทั่วไป';
            let tag = null;
            const cn = stripLead(cell(r, 'category'));
            if (cn) tag = tags.find(t => t.type === type && stripLead(t.name) === cn) || null;
            if (!tag) { const gk = type + '|' + note; if (!memo.has(gk)) memo.set(gk, guess(note, amount, type, tags)); tag = memo.get(gk); }
            const tx = { id: 'tx_csv_' + stamp + '_' + res.entries.length, date, note, amount, type, tagId: tag.id, tagName: tag.name, tagColor: tag.color, accountId: acc.id, accountName: acc.name, currency: cur };
            const tm = cell(r, 'time');
            const hm = tm.match(/^([01]?\d|2[0-3]):([0-5]\d)/);
            if (hm) tx.time = hm[1].padStart(2, '0') + ':' + hm[2];
            else if (tm) { const p = typeof TIME_PERIODS !== 'undefined' ? TIME_PERIODS.find(x => x.th === tm) : null; if (p) tx.period = p.id; }
            const kx = keyOf(tx.date, tx.amount, tx.type, tx.accountId, tx.note);
            if ((have.get(kx) || 0) > 0) { have.set(kx, have.get(kx) - 1); res.dup++; return; }
            res.entries.push(tx);
            if (type === 'income') res.income++; else res.expense++;
            if (!res.minDate || date < res.minDate) res.minDate = date;
            if (!res.maxDate || date > res.maxDate) res.maxDate = date;
          });
          res.total = data.length;
          return res;
        }
        window.JamCsv = { parse, detect, toEntries, decode, parseDate, parseAmount };

        // ---------- preview window ----------
        let S = null;   // { rows, det, truncated, walletId, res }
        const ROLES = [
          ['date', 'วันที่', 'Date'], ['desc', 'รายการ', 'Description'], ['amount', 'จำนวนเงิน', 'Amount'], ['debit', 'เงินออก (ถอน)', 'Money out'],
          ['credit', 'เงินเข้า (ฝาก)', 'Money in'], ['type', 'ประเภท', 'Type'], ['category', 'หมวดหมู่', 'Category'], ['currency', 'สกุลเงิน', 'Currency'], ['wallet', 'กระเป๋า', 'Wallet'],
          ['toWallet', 'ไปยังกระเป๋า (โอน)', 'To wallet (transfer)'], ['toAmount', 'ยอดที่ได้รับ (โอนข้ามสกุล)', 'Amount received (cross-currency)']
        ];
        function colName(i) {
          const h = S.det.headerIndex >= 0 ? (S.rows[S.det.headerIndex][i] || '') : '';
          return (i + 1) + '. ' + (h ? h.slice(0, 22) : tr('คอลัมน์', 'Column'));
        }
        function ctxNow() {
          const w = state.accounts.find(a => a.id === S.walletId) || state.accounts[0];
          return { wallet: w, wallets: state.accounts, tags: state.tags, existing: state.transactions };
        }
        function fmtAmt(t) { return (t.type === 'income' ? '+' : '−') + formatValueByCurrency(t.amount, t.currency); }
        function refreshSummary() {
          const box = document.getElementById('csvSummary'), ok = document.getElementById('csvOkBtn');
          if (!box || !S) return;
          const r = S.res = toEntries(S.rows, S.det, ctxNow());
          const c = S.det.cols;
          let h = '';
          if (!r.mapped) {
            h += `<p class="text-sm font-bold text-rose-700 leading-relaxed">${escapeHtml(tr('เลือกคอลัมน์วันที่ และคอลัมน์จำนวนเงิน (หรือเงินออก/เงินเข้า) ก่อน', 'Choose the date column and an amount column (or money out / money in) first'))}</p>`;
          } else {
            h += `<p class="text-sm font-bold text-obsidian leading-relaxed">${escapeHtml(tr(`จะนำเข้า ${r.entries.length} รายการ (รายจ่าย ${r.expense} • รายรับ ${r.income}${r.transfer ? ` • โอน ${r.transfer}` : ''}) • ข้าม ${r.bad} แถวที่อ่านไม่ได้ • ซ้ำกับที่มีอยู่ ${r.dup}`,
              `Will import ${r.entries.length} entries (expenses ${r.expense} • income ${r.income}${r.transfer ? ` • transfers ${r.transfer}` : ''}) • skipping ${r.bad} unreadable rows • ${r.dup} already on this phone`))}</p>`;
            if (r.skipT) h += `<p class="text-xs text-amber-700 font-semibold leading-relaxed">${escapeHtml(tr(`ข้ามรายการโอน ${r.skipT} รายการ (ไม่พบกระเป๋าต้นทางหรือปลายทางในเครื่องนี้ หรือไม่มียอดที่ได้รับ) สร้างกระเป๋าให้ชื่อตรงกันก่อน แล้วนำเข้าใหม่ได้`, `Skipped ${r.skipT} transfer${r.skipT === 1 ? '' : 's'} (the source or destination wallet is not on this phone, or the received amount is missing). Add wallets with the same names and import again`))}</p>`;
            if (r.minDate) h += `<p class="text-xs text-neutral-700 leading-relaxed">${escapeHtml(tr(`ช่วงวันที่ ${r.minDate} ถึง ${r.maxDate}`, `Dates ${r.minDate} to ${r.maxDate}`))}</p>`;
            if (r.entries.length) {
              h += `<div class="space-y-1">${r.entries.slice(0, 5).map(t => `<div class="csv-prev-row text-xs leading-relaxed bg-neutral-50 border border-neutral-200 rounded-lg px-2.5 py-1.5"><span class="font-bold">${escapeHtml(t.date)}</span> • ${escapeHtml(t.note.slice(0, 40))} • <span class="font-bold ${t.type === 'income' ? 'text-emerald-700' : 'text-rose-700'}">${escapeHtml(fmtAmt(t))}</span> • ${escapeHtml(catNameOut(t.tagName))}</div>`).join('')}</div>`;
            }
          }
          if (S.truncated) h += `<p class="text-xs text-amber-700 font-semibold leading-relaxed">${escapeHtml(tr(`ไฟล์ยาวมาก อ่านเฉพาะ ${MAX_ROWS.toLocaleString('en-US')} แถวแรก`, `The file is very long, only the first ${MAX_ROWS.toLocaleString('en-US')} rows were read`))}</p>`;
          box.innerHTML = h;
          if (ok) { ok.disabled = !r.entries.length; ok.textContent = tr(`นำเข้า ${r.entries.length} รายการ`, `Import ${r.entries.length} entries`); }
        }
        function openPreview() {
          const m = document.getElementById('csvImportModal'), body = document.getElementById('csvImportBody');
          if (!m || !body || !S) return;
          const colOpts = role => `<option value="">${escapeHtml(tr('— ไม่ใช้ —', '— not used —'))}</option>` +
            Array.from({ length: S.det.ncols }, (_, i) => `<option value="${i}"${S.det.cols[role] === i ? ' selected' : ''}>${escapeHtml(colName(i))}</option>`).join('');
          body.innerHTML = `
            <h2 id="csvImportTitle" class="text-lg font-bold text-obsidian leading-snug">📥 ${escapeHtml(tr('นำเข้ารายการจากไฟล์ CSV', 'Import entries from a CSV file'))}</h2>
            <p class="text-xs text-neutral-700 leading-relaxed">${escapeHtml(tr('แอปเดาคอลัมน์ให้แล้ว ตรวจให้ตรงกับไฟล์ แล้วดูตัวอย่างก่อนนำเข้า', 'The app guessed the columns. Check them against your file and look at the preview before importing'))}</p>
            <label class="block text-sm font-bold text-obsidian" for="csvWallet">${escapeHtml(tr('นำเข้าไปที่กระเป๋า', 'Import into wallet'))}</label>
            <select id="csvWallet" class="select">${state.accounts.map(a => `<option value="${escapeHtml(a.id)}"${a.id === S.walletId ? ' selected' : ''}>${escapeHtml(walletNameOut(a.name))} (${escapeHtml(a.currency)})</option>`).join('')}</select>
            <div class="space-y-1.5">${ROLES.map(([role, th, en]) => `<div class="flex items-center gap-2"><label class="w-28 shrink-0 text-xs font-bold text-obsidian leading-relaxed" for="csvCol-${role}">${escapeHtml(tr(th, en))}</label><select id="csvCol-${role}" data-csv-role="${role}" class="select">${colOpts(role)}</select></div>`).join('')}</div>
            <div id="csvSummary" class="space-y-2" aria-live="polite"></div>
            <button type="button" id="csvOkBtn" class="w-full bg-obsidian text-gold-satin text-sm font-bold py-3 min-h-[44px] rounded-xl cursor-pointer active:scale-95 transition disabled:opacity-50 disabled:cursor-not-allowed"></button>
            <button type="button" id="csvCancelBtn" class="w-full bg-neutral-100 text-obsidian text-sm font-bold py-3 min-h-[44px] rounded-xl cursor-pointer">${escapeHtml(tr('ยกเลิก', 'Cancel'))}</button>`;
          body.querySelectorAll('select[data-csv-role]').forEach(sel => sel.addEventListener('change', () => {
            if (sel.value === '') delete S.det.cols[sel.dataset.csvRole]; else S.det.cols[sel.dataset.csvRole] = Number(sel.value);
            refreshSummary();
          }));
          document.getElementById('csvWallet').addEventListener('change', e => { S.walletId = e.target.value; refreshSummary(); });
          document.getElementById('csvCancelBtn').addEventListener('click', closeCsvImport);
          document.getElementById('csvOkBtn').addEventListener('click', doImport);
          refreshSummary();
          m.style.display = 'flex';
          const box = m.firstElementChild; if (box) box.scrollTop = 0;
        }
        function closeCsvImport() {
          const m = document.getElementById('csvImportModal');
          if (m) m.style.display = 'none';
          S = null;
        }
        function doImport() {
          if (!S || !S.res || !S.res.entries.length) return;
          const list = S.res.entries;
          const t0 = Date.now();
          list.forEach((t, i) => { t.id = 'tx_csv_' + t0 + '_' + i; });
          const ids = new Set(list.map(t => t.id));
          state.transactions.unshift(...list);
          markDataModified();
          renderAll();
          closeCsvImport();
          triggerToast(tr(`นำเข้าแล้ว ${list.length} รายการ`, `Imported ${list.length} entries`), '📥', {
            label: tr('ย้อนกลับ', 'Undo'), duration: 9000,
            onClick: () => {
              state.transactions = state.transactions.filter(t => !ids.has(t.id));
              markDataModified();
              renderAll();
              triggerToast(tr('ยกเลิกการนำเข้าแล้ว', 'Import undone'), '↩️');
            }
          });
        }
        function readBuf(file) {
          return new Promise((res, rej) => {
            if (file.arrayBuffer) file.arrayBuffer().then(res, rej);
            else { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error); fr.readAsArrayBuffer(file); }
          });
        }
        async function handleFile(file) {
          if (!file) return;
          if (file.size > MAX_BYTES) { triggerToast(tr('ไฟล์ใหญ่เกิน 5 MB นำเข้าไม่ได้ ลองแบ่งไฟล์เป็นช่วงสั้นๆ', 'The file is over 5 MB and cannot be imported. Try splitting it into shorter periods'), '⚠️', { duration: 6000 }); return; }
          let parsed;
          try { parsed = parse(decode(await readBuf(file))); } catch (e) { parsed = null; }
          if (!parsed || !parsed.rows.length) { triggerToast(tr('อ่านไฟล์ไม่ได้ หรือไฟล์ไม่มีรายการ', 'Could not read the file, or it has no rows'), '⚠️', { duration: 5000 }); return; }
          const det = detect(parsed.rows);
          S = { rows: parsed.rows, det, truncated: parsed.truncated, walletId: (typeof defaultAccountId === 'function' && defaultAccountId()) || (state.accounts[0] && state.accounts[0].id) || '', res: null };
          openPreview();
        }
        window.openCsvImport = function () { const fi = document.getElementById('csvFileInput'); if (fi) fi.click(); };
        window.closeCsvImport = closeCsvImport;
        const fi = document.getElementById('csvFileInput');
        if (fi) fi.addEventListener('change', () => { const f = fi.files && fi.files[0]; handleFile(f).finally(() => { try { fi.value = ''; } catch (e) { /* ignore */ } }); });
        if (typeof closeOnOutsideTap === 'function') closeOnOutsideTap('csvImportModal', closeCsvImport);
      })();
