      // ---------- 💱 Currencies ----------
      // THB is the base currency: lifestyle budget, savings goals and the salary card count THB only.
      // THB and USD are on by default; other currencies are switched on in Settings -> สกุลเงิน.
      // Typed words are only the unambiguous ones, so "ผักดอง" never turns into Vietnamese dong.
      // (var + functions: hydrateParsedState runs before this point during startup, so no const here.)
      var currencyCatalogCache = null;
      function getCurrencyCatalog() {
        if (currencyCatalogCache) return currencyCatalogCache;
        currencyCatalogCache = {
          THB: { symbol: '฿', name: 'บาทไทย', words: [], locale: 'th-TH', digits: 2 },
          USD: { symbol: '$', name: 'ดอลลาร์สหรัฐ', words: ['ดอลลาร์สหรัฐ', 'ดอลลาร์', 'ดอลล่าร์', 'dollar'], locale: 'en-US', digits: 2 },
          EUR: { symbol: '€', name: 'ยูโร', words: ['ยูโร', 'euro'], locale: 'en-US', digits: 2 },
          JPY: { symbol: '¥', name: 'เยนญี่ปุ่น', words: ['เยน', 'yen'], locale: 'ja-JP', digits: 0 },
          GBP: { symbol: '£', name: 'ปอนด์อังกฤษ', words: ['ปอนด์'], locale: 'en-GB', digits: 2 },
          CNY: { symbol: '¥', name: 'หยวนจีน', words: ['หยวน', 'rmb'], locale: 'zh-CN', digits: 2 },
          KRW: { symbol: '₩', name: 'วอนเกาหลี', words: ['วอนเกาหลี'], locale: 'en-US', digits: 0 },
          SGD: { symbol: 'S$', name: 'ดอลลาร์สิงคโปร์', words: ['ดอลลาร์สิงคโปร์'], locale: 'en-US', digits: 2 },
          HKD: { symbol: 'HK$', name: 'ดอลลาร์ฮ่องกง', words: ['ดอลลาร์ฮ่องกง'], locale: 'en-US', digits: 2 },
          TWD: { symbol: 'NT$', name: 'ดอลลาร์ไต้หวัน', words: ['ดอลลาร์ไต้หวัน'], locale: 'en-US', digits: 0 },
          AUD: { symbol: 'A$', name: 'ดอลลาร์ออสเตรเลีย', words: ['ดอลลาร์ออสเตรเลีย'], locale: 'en-US', digits: 2 },
          CAD: { symbol: 'C$', name: 'ดอลลาร์แคนาดา', words: ['ดอลลาร์แคนาดา'], locale: 'en-US', digits: 2 },
          MYR: { symbol: 'RM', name: 'ริงกิตมาเลเซีย', words: ['ริงกิต'], locale: 'en-US', digits: 2 },
          VND: { symbol: '₫', name: 'ดองเวียดนาม', words: ['ดองเวียดนาม'], locale: 'en-US', digits: 0 },
          LAK: { symbol: '₭', name: 'กีบลาว', words: ['กีบลาว'], locale: 'en-US', digits: 0 },
          INR: { symbol: '₹', name: 'รูปีอินเดีย', words: ['รูปี'], locale: 'en-US', digits: 2 },
          IDR: { symbol: 'Rp', name: 'รูเปียห์อินโดนีเซีย', words: ['รูเปียห์'], locale: 'en-US', digits: 0 },
          PHP: { symbol: '₱', name: 'เปโซฟิลิปปินส์', words: ['เปโซ'], locale: 'en-US', digits: 2 },
          CHF: { symbol: 'CHF', name: 'ฟรังก์สวิส', words: ['ฟรังก์'], locale: 'en-US', digits: 2 }
        };
        return currencyCatalogCache;
      }

      function currencyInfo(code) {
        return getCurrencyCatalog()[code] || { symbol: code, name: code, words: [], locale: 'en-US', digits: 2 };
      }

      function currencyLabel(code) {
        const info = currencyInfo(code);
        return (info.symbol && info.symbol !== code ? `${code} (${info.symbol})` : code) + (info.name && info.name !== code ? ` - ${info.name}` : '');
      }

      function enabledCurrencies() {
        return (typeof state !== 'undefined' && state && Array.isArray(state.currencies) && state.currencies.length > 0) ? state.currencies : ['THB', 'USD'];
      }

      function isCurrencyEnabled(code) {
        return enabledCurrencies().includes(code);
      }

      var supportedCurrencySet;
      function isKnownCurrencyCode(code) {
        if (getCurrencyCatalog()[code]) return true;
        if (supportedCurrencySet === undefined) {
          supportedCurrencySet = null;
          try {
            if (typeof Intl !== 'undefined' && typeof Intl.supportedValuesOf === 'function') supportedCurrencySet = new Set(Intl.supportedValuesOf('currency'));
          } catch (e) {}
        }
        // older phones without the list: accept any 3-letter code
        return supportedCurrencySet ? supportedCurrencySet.has(code) : true;
      }

      function sanitizeCurrencies(list) {
        if (!Array.isArray(list)) return ['THB', 'USD'];
        const out = ['THB'];
        list.forEach(c => {
          const code = String(c == null ? '' : c).trim().toUpperCase();
          if (/^[A-Z]{3}$/.test(code) && isKnownCurrencyCode(code) && !out.includes(code)) out.push(code);
        });
        return out.slice(0, 30);
      }

      // Any currency already used by a wallet or an entry stays switched on, so imported or old data never disappears.
      function ensureCurrenciesInUse() {
        const list = sanitizeCurrencies(state.currencies);
        const add = c => { const code = normalizeCurrencyCode(c); if (!list.includes(code)) list.push(code); };
        state.accounts.forEach(a => add(a.currency));
        state.transactions.forEach(t => { add(t.currency); if (t.toCurrency) add(t.toCurrency); });
        state.currencies = list;
        if (!list.includes(state.chartCurrency)) state.chartCurrency = 'THB';
      }

      // Words / symbols / codes typed in the chat. Switched-on currencies come first, so "¥" means JPY unless only CNY is on.
      var currencyTokenCache = { key: '', map: null, re: null };
      function currencyTokens() {
        const enabled = enabledCurrencies();
        const key = enabled.join(',');
        if (currencyTokenCache.key === key && currencyTokenCache.re) return currencyTokenCache;
        const catalog = getCurrencyCatalog();
        const order = enabled.concat(Object.keys(catalog).filter(c => !enabled.includes(c)));
        const map = {};
        order.forEach(code => {
          const info = currencyInfo(code);
          [code, info.symbol].concat(info.words || []).forEach(t => {
            const k = String(t || '').toLowerCase();
            if (k && !(k in map)) map[k] = code;
          });
        });
        const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const keys = Object.keys(map).sort((a, b) => b.length - a.length);
        const ascii = keys.filter(k => /^[a-z]+$/.test(k));
        const other = keys.filter(k => !/^[a-z]+$/.test(k));
        // group 1 = character before a latin token (kept), group 2 = latin token, group 3 = symbol / Thai word
        const re = new RegExp('(^|[^a-z])(' + ascii.map(esc).join('|') + ')(?![a-z])|(' + (other.length ? other.map(esc).join('|') : '(?!)') + ')', 'gi');
        currencyTokenCache = { key, map, re };
        return currencyTokenCache;
      }

      // A currency that is not switched on only counts when typed as a symbol, a Thai word or an UPPER-CASE code ("JPY"),
      // so ordinary words such as "php" or "cad" in a note are left alone.
      function currencyTokenCounts(token, code) {
        if (isCurrencyEnabled(code)) return true;
        return !/^[a-z]+$/.test(token);
      }

      function detectCurrencyInText(text) {
        const tk = currencyTokens();
        let found = null;
        String(text || '').replace(tk.re, (all, pre, latin, other) => {
          if (found) return all;
          const token = latin || other || '';
          const code = tk.map[token.toLowerCase()];
          if (code && currencyTokenCounts(token, code)) found = code;
          return all;
        });
        return found;
      }

      function stripCurrencyTokens(text) {
        const tk = currencyTokens();
        return String(text || '').replace(tk.re, (all, pre, latin, other) => {
          const token = latin || other || '';
          const code = tk.map[token.toLowerCase()];
          return (code && currencyTokenCounts(token, code)) ? (pre || '') + ' ' : all;
        });
      }

      function normalizeCurrencyCode(raw) {
        const s = String(raw == null ? '' : raw).trim();
        if (!s) return 'THB';
        const up = s.toUpperCase();
        // keep any real ISO code (the old normalizer silently turned every code it did not list into THB)
        if (/^[A-Z]{3}$/.test(up)) return isKnownCurrencyCode(up) ? up : 'THB';
        const low = s.toLowerCase();
        if (low === 'บาท') return 'THB';
        const catalog = getCurrencyCatalog();
        for (const code of Object.keys(catalog)) {
          const info = catalog[code];
          if (String(info.symbol).toLowerCase() === low || (info.words || []).includes(low)) return code;
        }
        return 'THB';
      }

      var currencyFormatterCache = {};
      // On screen every amount goes through here; with "hide amounts" on it becomes ฿•••••.
      function formatValueByCurrency(val, curr) {
        if (typeof isPrivacyOn === 'function' && isPrivacyOn()) {
          const info = currencyInfo(normalizeCurrencyCode(curr));
          return (info.symbol || normalizeCurrencyCode(curr)) + '•••••';
        }
        return formatMoneyRaw(val, curr);
      }

      // The real figure: used only where the user is looking at what they just typed (chat preview, edit confirmation).
      function formatMoneyRaw(val, curr) {
        const code = normalizeCurrencyCode(curr);
        let formatter = currencyFormatterCache[code];
        if (!formatter) {
          const info = currencyInfo(code);
          try {
            formatter = new Intl.NumberFormat(info.locale || 'en-US', { style: 'currency', currency: code, minimumFractionDigits: info.digits, maximumFractionDigits: info.digits });
          } catch (e) {
            formatter = { format: n => code + ' ' + Number(n).toFixed(info.digits) };
          }
          currencyFormatterCache[code] = formatter;
        }
        return formatter.format(Number(val) || 0);
      }

