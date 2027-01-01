    // App version: 1.<round number>. Raise it by 1 with every change that is published (1.42, 1.43, ...).
    // The app is edited in d:\JamNian\src and built into JamNian.html with "node tools/build_app.js".
    var APP_VERSION = '2.0';
    // 1.57: raise this to the new version number when a release fixes a security problem. Phones running an older
    // version then update by themselves as soon as they see it (no "อัปเดต" tap needed).
    // 1.73: raised so phones still on 1.70-1.72 (they missed the "อัปเดต" message) update by themselves once
    var SECURITY_MIN_VERSION = '1.73';
    // Build id of the service worker that serves this page (a hash of the page and vendor files, made by tools/build/build_pwa.js).
    // The page cannot hold its own hash (the hash is computed from the page), so the service worker tells it at start-up.
    // It tells two builds with the same APP_VERSION apart. Empty until known (or with no service worker).
    var appBuildId = '';
    // 1.70: the app never runs inside another site's frame (a page could lay fake buttons over the PIN keys).
    // A meta tag cannot forbid framing, so the page hides itself and tries to open on its own instead.
    try {
      if (window.top !== window.self) {
        document.documentElement.style.display = 'none';
        try { window.top.location = window.location.href; } catch (e) {}
      }
    } catch (e) { document.documentElement.style.display = 'none'; }
    (function () {
      function getLocalTodayStr() {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      }

      function daysInMonth(year, monthIndex) {
        return new Date(year, monthIndex + 1, 0).getDate();
      }

      function toDateStr(dateObj) {
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const d = String(dateObj.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      }

      // Parse "YYYY-MM-DD" as a LOCAL date (never UTC) so results do not shift with the phone's timezone.
      function parseLocalDate(str) {
        const p = String(str || '').split('-').map(Number);
        return new Date(p[0] || 1970, (p[1] || 1) - 1, p[2] || 1);
      }

      function isDateStr(str) {
        return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str) && !isNaN(parseLocalDate(str).getTime());
      }

      function addDaysStr(str, n) {
        const d = parseLocalDate(str);
        d.setDate(d.getDate() + n);
        return toDateStr(d);
      }

      function daysBetweenStr(a, b) {
        return Math.round((parseLocalDate(b).getTime() - parseLocalDate(a).getTime()) / 86400000);
      }

      function round2(n) {
        return Math.round((Number(n) || 0) * 100) / 100;
      }
      // 2.0: the largest amount one entry may have (999,999,999.99). Bigger numbers (or Infinity) would be lost
      // when saved, so they are refused.
      const MAX_AMOUNT = 999999999.99;
      function isOkAmount(n) {
        const v = Number(n);
        return Number.isFinite(v) && v > 0 && v <= MAX_AMOUNT;
      }
      // Thai digits ๐-๙ as 0-9 (typed on a Thai keyboard)
      function thaiDigitsToAscii(s) {
        return String(s == null ? '' : s).replace(/[๐-๙]/g, d => String(d.charCodeAt(0) - 0x0E50));
      }

      function sumAmounts(list) {
        return round2(list.reduce((s, t) => s + (Number(t.amount) || 0), 0));
      }

      function updateStatusClock() {
        const el = document.getElementById('statusClockText');
        if (!el) return;
        const now = new Date();
        el.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      }
      updateStatusClock();

      // Mobile Visual Viewport Keyboard Handling - Smooth scroll without squishing app frame
      if (window.visualViewport) {
        const handleVisualViewportChange = () => {
          const activeEl = document.activeElement;
          if (activeEl && activeEl.matches('input, textarea, select')) {
            setTimeout(() => {
              activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 80);
          }
        };

        window.visualViewport.addEventListener('resize', handleVisualViewportChange);
        window.visualViewport.addEventListener('scroll', handleVisualViewportChange);
      }

      document.addEventListener('focusin', (e) => {
        if (e.target && e.target.matches('input, textarea, select')) {
          setTimeout(() => {
            e.target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 320);
        }
      });

      let toastTimer = null;
      function triggerToast(message, icon, action) {
        const container = document.getElementById('toastNotification');
        const iconEl = document.getElementById('toastIcon');
        const msgEl = document.getElementById('toastMessage');
        const actionBtn = document.getElementById('toastActionBtn');
        if (!container || !iconEl || !msgEl) return;

        iconEl.textContent = icon || '✨';
        msgEl.textContent = message;

        if (actionBtn) {
          if (action && typeof action.onClick === 'function') {
            actionBtn.textContent = action.label || 'เลิกทำ';
            actionBtn.style.display = 'inline-block';
            actionBtn.onclick = function () {
              actionBtn.onclick = null;
              actionBtn.style.display = 'none';
              hideToast();
              action.onClick();
            };
          } else {
            actionBtn.onclick = null;
            actionBtn.style.display = 'none';
          }
        }

        // sit just above the bottom menu (its height depends on the phone and the text size)
        const nav = document.querySelector('#app-frame nav') || document.querySelector('nav');
        const navTop = nav && nav.getBoundingClientRect ? nav.getBoundingClientRect().top : 0;
        const vh = window.innerHeight || 0;
        if (navTop > 0 && vh > navTop) container.style.bottom = Math.round(vh - navTop + 10) + 'px';
        container.classList.remove('opacity-0', 'translate-y-12', 'pointer-events-none');
        container.classList.add('opacity-100', 'translate-y-0');

        clearTimeout(toastTimer);
        toastTimer = setTimeout(hideToast, (action && action.duration) ? action.duration : 2800);
      }
      // closes the message now (timer, ✕, or a tap anywhere on it except its action button)
      function hideToast() {
        clearTimeout(toastTimer);
        const container = document.getElementById('toastNotification');
        const actionBtn = document.getElementById('toastActionBtn');
        if (!container) return;
        container.classList.add('opacity-0', 'translate-y-12', 'pointer-events-none');
        container.classList.remove('opacity-100', 'translate-y-0');
        if (actionBtn) { actionBtn.onclick = null; actionBtn.style.display = 'none'; }
      }
      window.triggerToast = triggerToast; // used by the test tools
      (function () {
        const body = document.getElementById('toastBody');
        if (body) body.addEventListener('click', e => { if (!e.target.closest('#toastActionBtn')) hideToast(); });
      })();

      // Everyday food words (fruit, milk, market ...) added in data version 8
      const FOOD_WORDS_V8 = [
        'ผลไม้', 'นม', 'นมสด', 'นมเปรี้ยว', 'นมถั่วเหลือง', 'น้ำเต้าหู้', 'โยเกิร์ต', 'ยาคูลท์', 'ดัชมิลล์',
        'อาโวคาโด', 'อาโวคาโด้', 'อะโวคาโด', 'กล้วย', 'แอปเปิ้ล', 'แอปเปิล', 'ส้ม', 'มะม่วง', 'มะละกอ', 'ทุเรียน',
        'แตงโม', 'สับปะรด', 'องุ่น', 'สตรอว์เบอร์รี่', 'สตรอเบอรี่', 'มังคุด', 'ลำไย', 'เงาะ', 'มะพร้าว', 'ฝรั่ง',
        'ผัก', 'สลัด', 'ตลาดสด', 'ของสด', 'ไข่', 'ไข่ไก่', 'ขนมปัง', 'แซนด์วิช', 'น้ำผลไม้', 'น้ำส้ม', 'สมูทตี้',
        'ซีเรียล', 'ชีส', 'เนย', 'โจ๊ก', 'ปาท่องโก๋', 'เนื้อ', 'ปลา', 'กุ้ง', 'ซีฟู้ด', 'ข้าวสาร', 'ช็อกโกแลต',
        'คุกกี้', 'เค้ก', 'โดนัท', 'ขนมจีน', 'ติ่มซำ', 'ข้าวโพด', 'ไก่ทอด', 'น้ำแข็ง', 'โกโก้', 'มัทฉะ', 'ขนมขบเคี้ยว'
      ];

      const DEFAULT_TAGS = [
        {
          id: 'food',
          name: 'อาหารและเครื่องดื่ม',
          type: 'expense',
          color: '#C59B47',
          keywords: [
            'ข้าว', 'อาหาร', 'กาแฟ', 'ชา', 'ก๋วยเตี๋ยว', 'มื้อ', 'ขนม', 'บุฟเฟ่ต์', 'ส้มตำ', 'ไก่', 'หมู',
            'คาเฟ่', 'กิน', 'ลาเต้', 'อเมริกาโน่', 'ราเมง', 'ชานม', 'ชาบู', 'หมูกระทะ', 'พิซซ่า', 'เบอร์เกอร์',
            'ซูชิ', 'kfc', 'mcdonald', 'grabfood', 'lineman', 'robinhood', 'ข้าวมันไก่', 'ข้าวผัด', 'ผัดไทย',
            'ข้าวแกง', 'ข้าวต้ม', 'สเต็ก', 'เบเกอรี่', 'ไอศกรีม', 'ชาไข่มุก', 'น้ำดื่ม', 'น้ำหวาน', 'น้ำอัดลม',
            'เหล้า', 'เบียร์', 'ไวน์', 'ปาร์ตี้', 'บาร์', 'starbucks', 'amazon', 'เต่าบิน', 'ตี๋น้อย', 'สเวนเซ่นส์', 'บาร์บีคิว',
            'มื้อเช้า', 'มื้อเที่ยง', 'มื้อเย็น', 'ข้าวเหนียว', 'หมูปิ้ง', 'สุกี้', 'เครื่องดื่ม', 'ชาไทย', 'ชาเขียว',
            'เอ็มเค', 'mk', 'สุกี้ตี๋น้อย', 'มาม่า', 'บะหมี่', 'ก๋วยจั๊บ', 'เกาเหลา', 'ลูกชิ้น', 'ข้าวไข่เจียว',
            'ไข่เจียว', 'กับข้าว', 'อาหารตามสั่ง', 'กะเพรา', 'กระเพรา', 'ข้าวหมูกรอบ', 'ข้าวหมูแดง', 'ต้มยำ',
            'แกง', 'ผัดซีอิ๊ว', 'ราดหน้า', 'ของกิน', 'กินข้าว', 'ค่ากิน',
            ...FOOD_WORDS_V8
          ]
        },
        {
          id: 'transport',
          name: 'เดินทาง',
          type: 'expense',
          color: '#121212',
          keywords: [
            'bts', 'mrt', 'รถไฟ', 'แท็กซี่', 'taxi', 'grab', 'น้ำมัน', 'ค่าน้ำมัน', 'ค่าน้ำมันรถ', 'น้ำมันรถ',
            'เติมน้ำมัน', 'ทางด่วน', 'วิน', 'รถเมล์', 'เดินทาง', 'ค่ารถ', 'ค่าจอด', 'ที่จอดรถ',
            'ptt', 'บางจาก', 'shell', 'ปตท', 'แก๊ส', 'lpg', 'ngv', 'ตั๋ว', 'เครื่องบิน', 'สายการบิน',
            'นกแอร์', 'แอร์เอเชีย', 'รถตู้', 'สองแถว', 'เรือ', 'มอไซค์', 'มอเตอร์ไซค์', 'ซ่อมรถ',
            'พรบ', 'ทะเบียนรถ', 'เปลี่ยนยาง', 'ล้างรถ', 'แอร์พอร์ตลิงก์', 'easypass', 'mflow',
            'grab bike', 'grabbike', 'grab car', 'grabcar'
          ]
        },
        {
          id: 'shopping',
          name: 'ช้อปปิ้งและของใช้',
          type: 'expense',
          color: '#8C5A2B',
          keywords: [
            'ซื้อ', 'เสื้อ', 'รองเท้า', 'shopee', 'lazada', 'ของใช้', 'สบู่', 'แชมพู', 'ยาสีฟัน', 'ผงซักฟอก',
            'น้ำยา', 'ทิชชู่', 'เซเว่น', '7-11', 'ห้าง', 'ช้อป', 'กระเป๋า', 'แว่น', 'กางเกง', 'เครื่องสำอาง',
            'สกินแคร์', 'ครีม', 'วัตสัน', 'watsons', 'boots', 'eveandboy', 'uniqlo', 'zara', 'โลตัส', 'บิ๊กซี',
            'lotus', 'big c', 'tops', 'makro', 'อิเล็กทรอนิกส์', 'แกดเจ็ต', 'สายชาร์จ', 'หูฟัง', 'เคส',
            'แฟชั่น', 'น้ำหอม', 'ikea', 'ไทวัสดุ', 'โฮมโปร', 'homepro'
          ]
        },
        {
          id: 'bills',
          name: 'บิลและค่าสาธารณูปโภค',
          type: 'expense',
          color: '#737373',
          keywords: [
            'ค่าไฟ', 'ค่าน้ำ', 'ค่าเน็ต', 'อินเทอร์เน็ต', 'โทรศัพท์', 'ค่ามือถือ', 'ค่าโทรศัพท์', 'รายเดือนมือถือ', 'เติมเงิน',
            'ค่าเช่า', 'ค่าบ้าน', 'บ้าน', 'ค่าคอนโด', 'คอนโด', 'บิล', 'ส่วนกลาง', 'ค่าส่วนกลาง', 'ค่าห้อง', 'ไฟฟ้า', 'ประปา',
            'ทรู', 'ais', 'dtac', 'true', '3bb', 'nt', 'ค่างวด', 'ค่างวดบ้าน', 'ค่างวดรถ', 'ผ่อนบ้าน', 'ผ่อนรถ', 'ผ่อนคอนโด',
            'บัตรเครดิต', 'ค่าบัตร', 'จ่ายบัตร', 'บัตร', 'ชำระหนี้', 'ดอกเบี้ย', 'ภาษี',
            'ค่าประกัน', 'ประกัน', 'เบี้ยประกัน', 'ประกันชีวิต', 'ประกันรถ', 'ประกันสุขภาพ', 'ประกันสังคม', 'ประกันภัย', 'ต่อประกัน',
            'ค่าสินเชื่อ', 'สินเชื่อ', 'ผ่อนสินเชื่อ', 'เงินกู้', 'กู้เงิน', 'ชำระสินเชื่อ'
          ]
        },
        {
          id: 'family',
          name: 'ครอบครัวและคนที่รัก',
          type: 'expense',
          color: '#ec4899',
          keywords: [
            'ให้แม่', 'ให้พ่อ', 'โอนให้แม่', 'โอนให้พ่อ', 'เงินเดือนแม่', 'เงินเดือนพ่อ', 'ให้แฟน', 'โอนให้แฟน',
            'ให้ลูก', 'ค่าขนมลูก', 'ค่าเทอม', 'เงินให้ที่บ้าน', 'ให้ญาติ', 'ส่งเงินกลับบ้าน', 'ช่วยที่บ้าน',
            'ค่าเลี้ยงดู', 'ให้เงินแม่', 'ให้เงินพ่อ', 'กตัญญู', 'ครอบครัว', 'ให้ยาย', 'ให้ตา'
          ]
        },
        {
          id: 'health',
          name: 'สุขภาพและการแพทย์',
          type: 'expense',
          color: '#2563eb',
          keywords: [
            'ยา', 'หมอ', 'คลินิก', 'โรงพยาบาล', 'รพ', 'หมอฟัน', 'ขูดหินปูน', 'ตรวจสุขภาพ', 'ฟิตเนส', 'วิตามิน',
            'อาหารเสริม', 'รักษา', 'ฉีดยา', 'วัคซีน', 'นวด', 'กายภาพ', 'ทันตกรรม', 'แว่นตา', 'คอนแทคเลนส์',
            'ตัดแว่น', 'ค่ายา', 'ค่าหมอ', 'พารา'
          ]
        },
        {
          id: 'entertainment',
          name: 'บันเทิงและงานอดิเรก',
          type: 'expense',
          color: '#9333ea',
          keywords: [
            'หนัง', 'เพลง', 'เกม', 'netflix', 'spotify', 'youtube', 'disney', 'คอนเสิร์ต', 'ตั๋วหนัง', 'sf',
            'major', 'steam', 'playstation', 'nintendo', 'สตรีมมิ่ง', 'ท่องเที่ยว', 'ที่พัก', 'โรงแรม',
            'รีสอร์ท', 'agoda', 'booking', 'คาราโอเกะ', 'เที่ยว', 'ดำน้ำ', 'สวนสนุก'
          ]
        },
        {
          id: 'pets',
          name: 'สัตว์เลี้ยง',
          type: 'expense',
          color: '#ea580c',
          keywords: [
            'อาหารหมา', 'อาหารแมว', 'ทรายแมว', 'คลินิกสัตว์', 'โรงพยาบาลสัตว์', 'สัตวแพทย์', 'ขนมแมว',
            'ขนมหมา', 'อาบน้ำหมา', 'ตัดขน', 'หมา', 'แมว', 'สัตว์เลี้ยง', 'วัคซีนแมว', 'วัคซีนหมา'
          ]
        },
        {
          id: 'salary',
          name: 'เงินเดือนและรายรับ',
          type: 'income',
          color: '#059669',
          keywords: [
            'เงินเดือน', 'โบนัส', 'รายรับ', 'ขายของ', 'ค่าจ้าง', 'ฟรีแลนซ์', 'ปันผล', 'ได้เงิน', 'รับเงิน',
            'คืนเงิน', 'ค่าสอน', 'คอมมิชชั่น', 'commission', 'ดอกเบี้ยรับ', 'แคชแบ็ก', 'cashback',
            'ขายของออนไลน์', 'กำไร', 'ถูกหวย', 'ถูกรางวัล', 'เงินโอนเข้า', 'salary', 'income', 'wage', 'ot', 'ค่าล่วงเวลา'
          ]
        },
        {
          id: 'savings',
          name: 'เงินออมและเงินเก็บ',
          type: 'expense',
          color: '#D4AF37',
          keywords: [
            'หักเก็บ', 'เงินเก็บ', 'ออมเงิน', 'เงินออม', 'เก็บเงิน', 'ฝากประจำ', 'กองทุน', 'สะสม', 'หักออม', 'ออม',
            'สลาก', 'สลากออมสิน', 'สลากธกส', 'ทอง', 'ซื้อทอง', 'สำรองฉุกเฉิน', 'เงินสำรอง', 'พอร์ต'
          ]
        },
        {
          // 2.0: money lent / borrowed (Plan → หนี้ยืม). No words, never picked by the chat, counted in no total.
          id: 'debt',
          name: '🤝 ยืม/คืนเงิน',
          type: 'expense',
          color: '#0E7490',
          keywords: []
        },
        {
          id: 'other',
          name: 'อื่นๆ',
          type: 'expense',
          color: '#404040',
          keywords: []
        }
      ];

      // English words, so "coffee 65" or "taxi 120" lands in the right category
      const EN_WORDS_V9 = {
        food: ['food', 'lunch', 'dinner', 'breakfast', 'brunch', 'coffee', 'tea', 'latte', 'snack', 'snacks', 'drink', 'drinks', 'beer', 'wine', 'water', 'milk', 'fruit', 'fruits',
          'bread', 'cake', 'rice', 'noodle', 'noodles', 'pizza', 'burger', 'sushi', 'ramen', 'restaurant', 'cafe', 'meal', 'avocado', 'banana', 'apple', 'egg', 'eggs', 'yogurt',
          'dessert', 'ice cream', 'party'],
        transport: ['bus', 'train', 'taxi', 'uber', 'bolt', 'fuel', 'petrol', 'gasoline', 'gas', 'parking', 'toll', 'flight', 'airfare', 'motorbike', 'car wash', 'car repair',
          'metro', 'subway', 'ferry', 'boat', 'transport'],
        shopping: ['shopping', 'clothes', 'shirt', 'shoes', 'bag', 'soap', 'shampoo', 'toothpaste', 'tissue', 'cosmetics', 'skincare', 'grocery', 'groceries', 'supermarket',
          'household', 'electronics', 'charger', 'headphones'],
        bills: ['bill', 'bills', 'electricity', 'electric', 'water bill', 'internet', 'wifi', 'phone bill', 'mobile', 'rent', 'insurance', 'loan', 'credit card', 'tax', 'utility', 'utilities'],
        family: ['mom', 'dad', 'mother', 'father', 'parent', 'parents', 'family', 'kids', 'son', 'daughter', 'wife', 'husband', 'girlfriend', 'boyfriend'],
        health: ['doctor', 'hospital', 'clinic', 'medicine', 'pharmacy', 'dentist', 'vitamin', 'vitamins', 'gym', 'fitness', 'massage', 'glasses'],
        entertainment: ['movie', 'movies', 'cinema', 'concert', 'game', 'games', 'hotel', 'travel', 'trip', 'karaoke', 'streaming'],
        pets: ['pet', 'pets', 'dog', 'cat', 'vet', 'pet food', 'cat food', 'dog food'],
        salary: ['paycheck', 'freelance', 'dividend', 'refund'],
        savings: ['save', 'saving', 'savings', 'deposit', 'invest']
      };
      DEFAULT_TAGS.forEach(t => { if (EN_WORDS_V9[t.id]) EN_WORDS_V9[t.id].forEach(k => { if (!t.keywords.includes(k)) t.keywords.push(k); }); });

      const DEFAULT_ACCOUNTS = [
        { id: 'main', name: '💵 บัญชีหลัก (เงินสด)', currency: 'THB' }
      ];

      const DEFAULT_FAVORITES = [];
      const DEFAULT_RECURRING = [];

      const STORAGE_KEY = 'jamnian_v5_clean';
      const WIZARD_KEY = 'jamnian_wizard_v5_done';
      const SNAPSHOT_KEY = 'jamnian_safety_snapshot_v1';
      const SCHEMA_VERSION = 9;

      let todayStr = getLocalTodayStr();

      // 1.80: time of day. An entry logged live (dated today) keeps the time it was saved (tx.time 'HH:MM').
      // A back-dated entry keeps only a period of the day that the user picked (tx.period): m / n / e.
      const TIME_PERIODS = [
        { id: 'm', icon: '🌄', th: 'เช้า', en: 'Morning' },
        { id: 'n', icon: '☀️', th: 'เที่ยง', en: 'Noon' },
        { id: 'e', icon: '🌃', th: 'เย็น–ค่ำ', en: 'Evening–Night' }
      ];
      const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
      // morning 05:00-10:59, noon 11:00-15:59, evening-night 16:00-04:59
      function periodOfTime(hhmm) {
        const h = parseInt(String(hhmm).slice(0, 2), 10);
        return h >= 5 && h < 11 ? 'm' : (h >= 11 && h < 16 ? 'n' : 'e');
      }
      function nowTimeStr() {
        const n = new Date();
        return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0');
      }
      function periodInfo(id) { return TIME_PERIODS.find(p => p.id === id) || null; }
      function txPeriod(t) { return t && t.time ? periodOfTime(t.time) : (t && t.period ? t.period : ''); }
      function stampNewTx(tx, period) {
        if (tx.date === todayStr) tx.time = nowTimeStr();
        else if (period) tx.period = period;
        if (typeof xpOnEntry === 'function') { try { xpOnEntry(tx); } catch (e) {} } // 2.0: EXP for a real entry (the engine checks duplicates)
        return tx;
      }

      function createFreshDefaultState() {
        return {
          transactions: [],
          tags: JSON.parse(JSON.stringify(DEFAULT_TAGS)),
          accounts: JSON.parse(JSON.stringify(DEFAULT_ACCOUNTS)),
          favorites: JSON.parse(JSON.stringify(DEFAULT_FAVORITES)),
          recurring: JSON.parse(JSON.stringify(DEFAULT_RECURRING)),
          budget: {
            amount: 0,
            salaryAmount: 0,
            mode: 'cycleDay',
            startDay: 1,
            startDate: todayStr.slice(0, 8) + '01',
            endDate: todayStr,
            weekendRollback: true,
            customHolidays: [],
            excludedHolidays: []
          },
          activePeriod: 'daily',
          historySelectedDay: todayStr,
          historySelectedMonth: todayStr.slice(0, 7),
          historySelectedYear: todayStr.slice(0, 4),
          historyCustomStart: todayStr.slice(0, 8) + '01',
          historyCustomEnd: todayStr,
          tagFilter: 'all',
          accountFilter: 'all',
          chartCurrency: 'THB',
          fxRates: {}, // 2.0: last rate per currency pair for transfers between currencies ({ 'USD>THB': 35.2 })
          lastRecurringProcessedMonth: '',
          lastSalaryProcessedCycle: '',
          lastVaultExportDate: todayStr,
          unsavedChangesCount: 0,
          vaultInitialized: false,
          showFavorites: true,
          readNotificationKeys: [],
          schemaVersion: SCHEMA_VERSION,
          savedAt: 0,
          everExported: false,
          quarantine: [],
          botHolidays: {},
          botHolidaysSyncedAt: 0,
          botHolidaysLastAttempt: 0,
          botHolidaysUrl: '',
          botHolidaysStatus: '',
          botHolidaysFailSince: 0,
          notifyPrefs: {},
          dailyAlertSeen: { date: '', level: 0 },
          uiScale: 'normal',
          theme: 'light',
          dateEra: 'be',
          lang: (function () { try { const l = localStorage.getItem('jamnian_lang_v1'); return l === 'th' || l === 'en' ? l : 'en'; } catch (e) { return 'en'; } })(),
          simpleMode: (function () { try { return localStorage.getItem('jamnian_simple_v1') !== '0'; } catch (e) { return true; } })(), // new installs start simple
          cashflowCollapsed: false,
        installmentsCollapsed: false,
          xp: { ledger: [], base: 0, seen: 1, lb: 0, path: {}, init: 0 },
          levelsOn: true, // 2.0: always on (the switches were removed)
          celebrateOn: true,
          defaultAccountId: '', // 2.0: the default wallet ('' = the first wallet)
          salaryAccountId: '', // 2.0: the wallet the salary went to last time
          cardPayRound: 100, // 2.0: "💳 ชำระบัตร": the last round-off choice (10 / 100 / 1,000)
          pinHaptics: true,
          firstBackupTipShown: false,
          backupRemindDay: '', // 1.77: the day the backup reminder was decided (first open of that day)
          backupRemindDue: false,
          installHelpHidden: false,
          installHelpHiddenOn: '',
          goalName: '',
          goalTarget: 0,
          goalStart: '',
          goals: [],
          currencies: ['THB', 'USD'],
          currencyFilter: 'all',
          typeFilter: 'all',
          privacyMode: false,
          installments: [],
          debts: [],
          planTabHintShown: true,
          profile: { name: '' },
          pinRecovery: null,
          lastGreetDate: ''
        };
      }

      let state = createFreshDefaultState();

