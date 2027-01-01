      // --- 🌐 LANGUAGE (English round 1: header, bottom menu, Settings, PIN lock screen) ---
      // Thai stays in the page. In English mode a translator swaps known Thai pieces for English as they appear,
      // so anything not translated yet simply stays Thai and nothing breaks. User data (names, notes, holidays,
      // categories) is not in the list, so it is never changed.
      function isEn() { return typeof state === 'object' && state !== null && state.lang === 'en'; }
      function tr(th, en) { return isEn() ? en : th; }

      // 1.60: English names of the categories and the wallet that come with the app. Used by the page translator and
      // by the Excel export. Names the user typed or renamed are not in the list, so they stay as typed.
      var CATEGORY_NAMES_EN = {
        'อาหารและเครื่องดื่ม': 'Food & drinks', 'เดินทาง': 'Transport', 'ช้อปปิ้งและของใช้': 'Shopping & household', 'บิลและค่าสาธารณูปโภค': 'Bills & utilities',
        'ครอบครัวและคนที่รัก': 'Family & loved ones', 'สุขภาพและการแพทย์': 'Health & medical', 'บันเทิงและงานอดิเรก': 'Entertainment & hobbies', 'บันเทิงและไลฟ์สไตล์': 'Entertainment & hobbies', 'สัตว์เลี้ยง': 'Pets',
        'เงินเดือนและรายรับ': 'Salary & income', 'เงินออมและเงินเก็บ': 'Savings', '🐷 เงินออมและเงินเก็บ': '🐷 Savings', 'อื่นๆ': 'Other', 'ผ่อนชำระ': 'Installments', '🤝 ยืม/คืนเงิน': '🤝 Lent / borrowed'
      };
      var WALLET_NAMES_EN = { '💵 บัญชีหลัก (เงินสด)': '💵 Main account (cash)', 'บัญชีหลัก (เงินสด)': 'Main account (cash)', 'บัญชีหลัก': 'Main account' };
      function catNameOut(name) { const n = String(name == null ? '' : name); return isEn() && CATEGORY_NAMES_EN[n] ? CATEGORY_NAMES_EN[n] : n; }
      function walletNameOut(name) { const n = String(name == null ? '' : name); return isEn() && WALLET_NAMES_EN[n] ? WALLET_NAMES_EN[n] : n; }

      var i18nCache = null;
      function i18nTables() {
        if (i18nCache) return i18nCache;
        const plural = (n, one, many) => n + ' ' + (String(n) === '1' ? one : many);
        const noKhun = s => String(s).replace(/^คุณ/, '');
        const CUR_EN = { THB: 'Thai baht', USD: 'US dollar', EUR: 'Euro', JPY: 'Japanese yen', GBP: 'British pound', CNY: 'Chinese yuan', KRW: 'Korean won',
          SGD: 'Singapore dollar', HKD: 'Hong Kong dollar', TWD: 'Taiwan dollar', AUD: 'Australian dollar', CAD: 'Canadian dollar', MYR: 'Malaysian ringgit',
          VND: 'Vietnamese dong', LAK: 'Lao kip', INR: 'Indian rupee', IDR: 'Indonesian rupiah', PHP: 'Philippine peso', CHF: 'Swiss franc', NZD: 'New Zealand dollar' };
        const GREET = { 'อรุณสวัสดิ์': 'Good morning', 'สวัสดีตอนบ่าย': 'Good afternoon', 'สวัสดีตอนเย็น': 'Good evening', 'สวัสดี': 'Hello' };
        const W = {
          // header and bottom menu
          'JamNian (จำเนียร)': 'JamNian', 'บันทึกรายรับ-รายจ่ายอัจฉริยะ': 'Smart income & expense tracker', 'ก': 'A',
          'จำเนียรบอก': 'Alerts', 'ปรับขนาดตัวอักษร': 'Text size', 'ซ่อนยอดเงินทั้งแอป': 'Hide all amounts', 'แสดงยอดเงิน': 'Show amounts',
          'การแจ้งเตือน': 'Notifications', 'คลิกดูข้อความแจ้งเตือนจากคุณจำเนียร': 'Open alerts',
          'บันทึกด่วน': 'Quick add', 'หน้าหลัก': 'Home', 'ประวัติ': 'History', 'วางแผน': 'Plan', 'สถิติ': 'Stats', 'ตั้งค่า': 'Settings',
          // settings: groups and budget
          'โหมดง่าย: ซ่อนหมวดที่ไม่ค่อยใช้ไว้ (หมวดหมู่ สกุลเงิน) ปิดโหมดง่ายได้ที่ "การแสดงผล"': 'Simple mode: rarely used parts (categories, currencies) are hidden. Turn it off in "Display".',
          '💰 เงินและรอบเงินเดือน': '💰 Money & pay cycle', 'งบประมาณและวันตัดรอบ': 'Budget & cycle day', 'ยังไม่ได้ตั้งงบไลฟ์สไตล์': 'No lifestyle budget set',
          '🎨 งบไลฟ์สไตล์ที่จำกัดไว้ต่อรอบ (บาท)': '🎨 Lifestyle budget per cycle (THB)', 'ไม่ตั้งก็ได้': 'Optional', 'รูปแบบการกำหนดวัน': 'How the cycle is set',
          'วันเริ่มรอบของทุกเดือน': 'Same start day every month', 'ช่วงวันที่เริ่มต้น-สิ้นสุด': 'Custom start and end dates',
          'วันเริ่มรอบงบ / เงินเดือนออก (วันที่ 1 - 31)': 'Cycle start / payday (day 1-31)',
          '🏛️ เลื่อนเป็นวันทำการก่อนหน้า หากตรงกับวันหยุด ธปท. หรือเสาร์-อาทิตย์': '🏛️ Move to the working day before if it falls on a bank holiday or weekend',
          'รอบการตัดงบประมาณปัจจุบัน:': 'Current budget cycle:', 'วันที่เริ่มตั้งงบ': 'Start date', 'ถึงวันที่': 'End date',
          // holidays
          'วันหยุด': 'Holidays', '📆 รอบงบถัดไป': '📆 Next cycle', 'ใช้แบบช่วงวันที่ จึงไม่เลื่อนตามวันหยุด': 'Custom dates are used, so holidays do not move the cycle',
          'ตรงวันทำการ': 'a working day', 'ไม่เลื่อนตามวันหยุด': 'not moved for holidays', '🏛️ วันหยุดธนาคาร (ธปท.)': '🏛️ Bank holidays (Bank of Thailand)',
          'ยังไม่เคยซิงก์': 'Never synced', '🔄 ซิงก์วันหยุดธนาคารตอนนี้': '🔄 Sync bank holidays now', 'ซิงก์อัตโนมัติเมื่อมีอินเทอร์เน็ต': 'Sync automatically when online',
          'ลิงก์ข้อมูลสำรอง (ไม่บังคับ)': 'Backup data link (optional)', 'https://... (JSON รูปแบบเดียวกัน)': 'https://... (same JSON format)',
          '📅 วันหยุดที่เพิ่มเอง': '📅 Your own holidays', 'วันที่หยุด': 'Date', 'ชื่อวันหยุด': 'Name', 'เช่น วันหยุดพิเศษ ครม., หยุดบริษัท': 'e.g. special day off, company holiday',
          '+ เพิ่มวันหยุดพิเศษ': '+ Add holiday', 'ลบวันหยุดนี้': 'Remove this holiday', '🗓️ วันหยุดที่จะถึง (ธปท. และที่เพิ่มเอง)': '🗓️ Upcoming holidays (bank + yours)',
          '(เพิ่มเอง)': '(yours)',
          // wallets and currencies
          'กระเป๋าเงินและสกุลเงิน': 'Wallets & currencies', 'ชื่อบัญชี': 'Account name', 'ประเภทบัญชี': 'Account type', '💵 ใช้จ่าย': '💵 Spending', '🅿️ พักเงิน': '🅿️ Holding', '🐷 เงินออม': '🐷 Savings', '📈 ลงทุน': '📈 Investment',
        'ยอดเงินตอนนี้ (ไม่ใส่ก็ได้)': 'Balance now (optional)', '🧭 เลือกแบบการใช้เงินของฉัน': '🧭 Choose how I use my money', '🧭 ตั้งค่าตามการใช้เงินของฉัน': '🧭 Set up by how I use my money', '+ เพิ่มกระเป๋า': '+ Add wallet', '🧭 คุณใช้เงินแบบไหน?': '🧭 How do you use your money?',
        'แอปจะตั้งประเภทบัญชีให้ เพื่อให้ "เงินเหลือ" ตรงกับที่คุณใช้จริง เปลี่ยนเองได้ทีหลังทุกเมื่อ': 'The app sets the wallet types so "money left" matches how you really use money. You can change them any time',
        'ไว้ทีหลัง': 'Later', '🔁 ปุ่มเติมเงิน (หน้าแรก)': '🔁 Top-up button (Home)', 'แตะครั้งเดียว บันทึกการโอนจากบัญชีหนึ่งไปอีกบัญชี ตามยอดที่ตั้งไว้ • ใส่ 0 เพื่อปิดปุ่ม': 'One tap saves a transfer of the set amount from one wallet to another • enter 0 to turn it off',
        'จากบัญชี': 'From', 'ไปบัญชี': 'To', 'ครั้งละ (บาท)': 'Amount each time (baht)', 'เช่น 1000': 'e.g. 1000', '📆 วางแผนล่วงหน้า': '📆 Plan ahead', '💼 ยอดรวมบัญชี': '💼 All wallets', 'สกุลเงิน': 'Currency', 'เช่น บัญชีเงินออม': 'e.g. Savings account',
          '+ เพิ่มบัญชี': '+ Add account', '💱 สกุลเงิน': '💱 Currencies', 'และ': 'and',
          '• สกุลหลัก': '• main currency', 'ลบ': 'Delete', 'เพิ่มสกุลเงิน': 'Add currency', 'อื่น ๆ (พิมพ์รหัส 3 ตัวอักษรเอง)': 'Other (type a 3-letter code)',
          'รหัสสกุลเงิน 3 ตัวอักษร': '3-letter currency code', 'เช่น NZD': 'e.g. NZD', '+ เพิ่มสกุลเงิน': '+ Add currency',
          // categories and quick buttons
          '✏️ การบันทึก': '✏️ Recording', 'หมวดหมู่': 'Categories',
          'ชื่อหมวดหมู่': 'Category name', 'ประเภท': 'Type', 'รายจ่าย': 'Expense', 'รายรับ': 'Income', 'คำค้นหา (คั่นด้วยจุลภาค ,)': 'Keywords (separate with commas)',
          'สีป้าย:': 'Color:', '+ เพิ่มหมวดหมู่': '+ Add category', 'เช่น สุขภาพ': 'e.g. Health', 'เช่น ยา, คลินิก, หมอ': 'e.g. medicine, clinic, doctor',
          'นับรวมในงบไลฟ์สไตล์': 'Counts toward the lifestyle budget', 'ลบหมวดหมู่': 'Delete category',
          'ปุ่มลัดบันทึกด่วน': 'Quick-add buttons', 'แสดงบนหน้าแรก': 'shown on home', 'ซ่อนอยู่': 'hidden', 'แสดงแผงปุ่มลัดบนหน้าแรก': 'Show quick-add buttons on home',
          'หากปิด จะแสดงตัวอย่างสั้น ๆ ใต้ช่องแชทแทน': 'When off, short examples show under the input instead', 'ชื่อรายการปุ่มลัด': 'Button label', 'จำนวนเงิน': 'Amount',
          'เช่น กาแฟ, วิน, ราเมง': 'e.g. coffee, taxi, ramen', 'เช่น 65': 'e.g. 65', '+ เพิ่มปุ่มลัด': '+ Add button', 'ปุ่ม': 'Button',
          // profile and PIN
          '📱 แอปและข้อมูล': '📱 App & data', 'ข้อมูลส่วนตัวและความปลอดภัย': 'Profile & security', 'ยังไม่ได้ใส่ชื่อ': 'No name yet', 'ไม่ได้ตั้ง PIN': 'No PIN',
          'ล็อกด้วย PIN': 'PIN lock on', '⚠️ ยังไม่ได้ตั้งข้อมูลตอนลืม PIN': '⚠️ No forgotten-PIN info', 'ชื่อของคุณ': 'Your name',
          'เช่น นัท (แอปจะเรียกว่า คุณนัท)': 'e.g. Natt', 'เว้นว่างได้ (แอปจะไม่เรียกชื่อ)': 'Optional (the app will not use a name)', 'บันทึกชื่อ': 'Save name',
          '🔢 ล็อกแอปด้วย PIN 6 หลัก': '🔢 Lock the app with a 6-digit PIN', 'ยังไม่ได้ตั้ง PIN': 'No PIN set',
          '✅ เปิดใช้ PIN อยู่ แอปจะขอ PIN ทุกครั้งที่เปิด': '✅ PIN is on. The app asks for it every time it opens',
          '⚠️ PIN ที่ใช้อยู่เป็นแบบเก่า 4 หลัก ใส่ PIN เดิมแล้วตั้ง PIN ใหม่ 6 หลักด้านล่าง': '⚠️ Your PIN is the old 4-digit kind. Enter it, then set a new 6-digit PIN below',
          'PIN ปัจจุบัน': 'Current PIN', 'PIN ใหม่': 'New PIN', 'ใส่ซ้ำอีกครั้ง': 'Enter again', '🪪 ใช้ตอนลืม PIN': '🪪 For a forgotten PIN',
          'เลขบัตรประชาชน 4 ตัวท้าย': 'Last 4 digits of your Thai ID card', 'เลขบัตรประชาชน 13 หลัก (ตั้งไว้แบบเดิม)': 'All 13 digits of your Thai ID card (older setting)',
          'เช่น 1234': 'e.g. 1234', 'วันเกิด': 'Birthday', 'ล็อกอัตโนมัติ': 'Auto-lock', 'ทันทีที่ออกจากแอป': 'As soon as you leave the app',
          'ไม่ได้ใช้งาน 3 นาที (หรือออกจากแอปนานกว่านั้น)': 'After 3 minutes without use (or away that long)',
          'ไม่ได้ใช้งาน 5 นาที (หรือออกจากแอปนานกว่านั้น)': 'After 5 minutes without use (or away that long)',
          'ตั้ง PIN': 'Set PIN', 'เปลี่ยน PIN': 'Change PIN', '🔒 ล็อกตอนนี้': '🔒 Lock now', 'ปิดการล็อกด้วย PIN': 'Turn off PIN lock',
          'ซ่อนยอดเงินได้ที่ปุ่มรูปตามุมขวาบน': 'Hide amounts with the eye button at the top right', 'เปลี่ยนเลขบัตร / วันเกิด': 'Change ID digits / birthday', 'บันทึก': 'Save',
          '🔐 เก็บแบบเข้ารหัส ไม่มีใครเปิดดูได้ • ติดไปกับข้อมูลที่สำรองไว้ด้วย': '🔐 Stored encrypted, nobody can read it • included in your backup',
          '⚠️ ยังไม่ได้ตั้ง': '⚠️ Not set', '✅ ตั้งแล้ว (เลขบัตร 4 ตัวท้าย + วันเกิด)': '✅ Set (ID last 4 digits + birthday)',
          '⚠️ ตั้งไว้แบบเดิม 13 หลัก': '⚠️ Older 13-digit setting', 'บันทึกใหม่ด้วย 4 ตัวท้ายได้ด้านล่าง': 'save again with the last 4 digits below',
          // display
          'การแสดงผล': 'Display', '🌐 ภาษา / Language': '🌐 Language', 'ภาษา / Language': 'Language',
          'ขนาดตัวอักษร': 'Text size', 'ปกติ': 'Normal', 'ใหญ่': 'Large', 'ใหญ่มาก': 'Extra large',
          'ตัวอักษรปกติ': 'Text normal', 'ตัวอักษรใหญ่': 'Text large', 'ตัวอักษรใหญ่มาก': 'Text extra large', 'ปี พ.ศ.': '', 'ปี ค.ศ.': '',
          'โหมดง่ายปิด': 'Simple mode off', 'โหมดง่ายเปิด': 'Simple mode on', 
          'ปีที่แสดงในวันที่': 'Year in dates', 'โหมดง่าย': 'Simple mode', 'ซ่อนตัวเลือกขั้นสูง เหลือแค่ช่องพิมพ์กับปุ่มลัด': 'Hide advanced options, keep the input and quick buttons',
          // backup
          'ข้อมูลและการสำรอง': 'Data & backup', '⚠️ ยังไม่เคยสำรองข้อมูล': '⚠️ Never backed up', 'ยังไม่มีข้อมูล': 'No data yet',
          '⚠️ ยังไม่เคยสำรอง': '⚠️ Never backed up', 'ข้อมูลล่าสุดแล้ว': 'up to date', 'ยังไม่มีรายการให้สำรอง': 'Nothing to back up yet',
          '💾 สำรองข้อมูลตอนนี้': '💾 Back up now', '📲 กู้คืนข้อมูลจากไฟล์': '📲 Restore from a file', '📥 นำเข้ารายการจากไฟล์ CSV': '📥 Import entries from a CSV file',
          'กดสำรองแล้วเลือก "บันทึกไปยังไฟล์" เก็บไว้ใน iCloud หรือในเครื่อง': 'Tap Back up, then choose "Save to Files" (iCloud or this phone)',
          '🧹 บำรุงรักษาข้อมูลย้อนหลัง': '🧹 Old data clean-up', 'เก็บรายการไว้ย้อนหลัง': 'Keep entries from the last', '5 ปีล่าสุด': '5 years', '3 ปีล่าสุด': '3 years',
          'ไม่มีข้อมูลเก่าให้ลบ': 'Nothing old to delete', 'แอปไม่ลบเอง • เงินออมของเป้าหมายที่ยังไม่ครบจะเก็บไว้': 'Nothing is deleted automatically • savings for unfinished goals are kept',
          '🔄 ตั้งค่าเริ่มต้นใหม่อีกครั้ง': '🔄 Run the setup again', '🧹 ล้างข้อมูลทั้งหมดเพื่อเริ่มเครื่องใหม่': '🧹 Clear all data and start over',
          '⚠️ แตะอีกครั้งเพื่อยืนยัน (ข้อมูลปัจจุบันจะถูกแทนที่)': '⚠️ Tap again to confirm (current data will be replaced)',
          'การกู้คืนจากไฟล์': 'restoring a file', 'การล้างข้อมูลทั้งหมด': 'clearing all data', 'การย้อนกลับ': 'the last undo', 'การเปลี่ยนแปลง': 'the last change',
          // PIN lock screen
          'ลืม PIN': 'Forgot PIN', 'ยกเลิก (ยอดเงินยังซ่อนอยู่)': 'Cancel (amounts stay hidden)',
          'ใส่เลขบัตรประชาชน 4 ตัวท้ายและวันเกิดที่ตั้งไว้ แล้วตั้ง PIN ใหม่ ข้อมูลในแอปไม่หาย': 'Enter the last 4 ID digits and the birthday you saved, then set a new PIN. Your data stays.',
          'PIN ใหม่ 6 หลัก': 'New 6-digit PIN', 'ใส่ PIN ใหม่ซ้ำอีกครั้ง': 'Enter the new PIN again', 'ตั้ง PIN ใหม่': 'Set new PIN',
          'ถ้าจำเลขบัตรหรือวันเกิดที่ตั้งไว้ไม่ได้ ใช้วิธีด้านล่าง': 'If you do not remember them, use the option below',
          'ล้างข้อมูลทั้งหมดในเครื่องนี้': 'Clear all data on this phone',
          'แล้วกู้คืนข้อมูลที่สำรองไว้ที่หน้าต้อนรับ รายการที่ยังไม่ได้สำรองจะหายไป': 'then restore your backup on the welcome screen. Entries not backed up will be lost.',
          'ยังไม่ได้ตั้งข้อมูลกู้คืน PIN วิธีเดียวคือ': 'No forgotten-PIN info was set. The only way is to',
          'พิมพ์คำว่า "ล้าง" เพื่อยืนยัน': 'Type "clear" to confirm', 'ล้างข้อมูลและ PIN': 'Clear data and PIN', 'กลับไปใส่ PIN': 'Back to PIN', 'ลบตัวเลข': 'Delete digit',
          'ใส่ผิด 5 ครั้ง รอ 30 วินาทีแล้วลองใหม่': 'Wrong 5 times. Wait 30 seconds and try again', 'PIN ใหม่ทั้งสองช่องไม่ตรงกัน': 'The two new PINs do not match',
          'เลือกวันเกิดให้ถูกต้อง': 'Choose a valid birthday', 'ใส่เลขบัตรประชาชน 4 ตัวท้าย (ตัวเลข 4 หลัก)': 'Enter the last 4 digits of your ID card',
          'ข้อมูลนี้ตั้งไว้แบบเดิม ครั้งนี้ใส่เลขบัตรครบ 13 หลัก': 'This was saved the old way. Enter all 13 ID digits this time',
          'ข้อมูลไม่ตรง 5 ครั้ง รอ 60 วินาทีแล้วลองใหม่': 'Wrong 5 times. Wait 60 seconds and try again', 'PIN ต้องเป็นตัวเลข 6 หลัก': 'The PIN must be 6 digits',
          'PIN นี้เดาง่ายเกินไป ลองตัวเลขอื่น': 'This PIN is too easy to guess. Try another', 'บันทึก PIN ไม่สำเร็จ': 'Could not save the PIN'
        };
        const R = [
          [/^(อรุณสวัสดิ์|สวัสดีตอนบ่าย|สวัสดีตอนเย็น|สวัสดี) (.+)$/, m => GREET[m[1]] + ', ' + noKhun(m[2])],
          [/^ยินดีต้อนรับกลับ (.+)$/, m => 'Welcome back, ' + noKhun(m[1])],
          [/^แอปจะเรียกว่า "(.+)"$/, m => 'The app will call you "' + noKhun(m[1]) + '"'],
          [/^คุณ(\S+)$/, m => (state && state.profile && state.profile.name && noKhun(state.profile.name.trim()) === m[1] ? m[1] : null)],
          [/^งบไลฟ์สไตล์ (.+)$/, m => 'Lifestyle budget ' + m[1]],
          [/^ตัดรอบวันที่ (\d+)$/, m => 'cycle day ' + m[1]],
          [/^ช่วง (\S+) ถึง (\S+)$/, m => m[1] + ' to ' + m[2]],
          [/^([\d,]+) บัญชี$/, m => plural(m[1], 'account', 'accounts')],
          [/^สกุลเงิน (.+)$/, m => 'currencies ' + m[1]],
          [/^([\d,]+) รายการ$/, m => plural(m[1], 'entry', 'entries')],
          [/^([\d,]+) ปุ่ม$/, m => plural(m[1], 'button', 'buttons')],
          [/^([\d,]+) หมวดหมู่$/, m => plural(m[1], 'category', 'categories')],
          [/^([\d,]+) วัน$/, m => plural(m[1], 'day', 'days')],
          [/^([\d,]+) กระเป๋า$/, m => plural(m[1], 'wallet', 'wallets')],
          [/^ธปท\. \+ เพิ่มเอง ([\d,]+) วัน$/, m => 'Bank + ' + m[1] + ' of yours'],
          [/^ซิงก์ล่าสุด:? (.+)$/, m => 'Last synced ' + m[1]],
          [/^ครอบคลุมปี \S+ (.+)$/, m => 'Covers ' + m[1]],
          [/^ซิงก์สำเร็จ ([\d,]+) วัน.*$/, m => 'Synced ' + m[1] + ' days'],
          [/^ยึดวันที่ (\d+) เป็นหลัก: รอบปัจจุบันเริ่ม (\S+) ➔ ตัดรอบใหม่ (\S+)(.*)$/, m => 'Day ' + m[1] + ': this cycle ' + m[2] + ' ➔ next ' + m[3] + (m[4].trim() ? ' (moved for a holiday)' : '')],
          [/^เริ่ม (\S+) \((.+)\)$/, m => 'Starts ' + m[1] + ' (' + (trPiece(m[2]) || m[2]) + ')'],
          [/^เลื่อนจากวันที่ (\d+) เพราะติด(.+)$/, m => 'moved from day ' + m[1] + ': ' + holidayNameEn(m[2])],
          [/^พิมพ์ได้: (.+)$/, m => 'Type: ' + m[1].split(' • ').filter(x => !/[ก-๛]/.test(x)).join(' • ')],
          [/^ใช้อยู่ ([\d,]+) รายการ$/, m => 'used in ' + plural(m[1], 'entry', 'entries')],
          [/^([A-Z]{3}) (\([^)]*\)) - (.+)$/, m => m[1] + ' ' + m[2] + ' - ' + (CUR_EN[m[1]] || m[3])],
          [/^([A-Z]{3}) - (.+)$/, m => m[1] + ' - ' + (CUR_EN[m[1]] || m[2])],
          [/^ลบสกุลเงิน ([A-Z]{3})$/, m => 'Remove ' + m[1]],
          [/^(⚠️|✅) สำรองล่าสุด (.+)$/, m => m[1] + ' Last backup ' + m[2]],
          [/^สำรองล่าสุด (.+)$/, m => 'Last backup ' + m[1]],
          [/^รอสำรอง ([\d,]+)$/, m => m[1] + ' not backed up'],
          [/^มีรายการใหม่ ([\d,]+) รายการที่ยังไม่ได้สำรอง$/, m => plural(m[1], 'new entry', 'new entries') + ' not backed up'],
          [/^([\d,]+) รายการอยู่ในเครื่องนี้ที่เดียว$/, m => plural(m[1], 'entry', 'entries') + ' only on this phone'],
          [/^ข้อมูลในเครื่องประมาณ (.+)$/, m => 'About ' + m[1] + ' on this phone'],
          [/^ตั้งแต่ (.+)$/, m => 'since ' + m[1]],
          [/^เก่ากว่า (\d) ปี \(ก่อน (\S+)\): ([\d,]+) รายการ ช่วง (\S+) ถึง (\S+)$/, m => 'Older than ' + m[1] + ' years (before ' + m[2] + '): ' + plural(m[3], 'entry', 'entries') + ', ' + m[4] + ' to ' + m[5]],
          [/^ยังไม่มีรายการที่เก่ากว่า (\d) ปี \(ก่อน (\S+)\) ไม่ต้องลบอะไร$/, m => 'Nothing older than ' + m[1] + ' years (before ' + m[2] + ')'],
          [/^เก็บรายการออมของเป้าหมายที่ยังไม่ครบไว้ ([\d,]+) รายการ$/, m => 'keeps ' + m[1] + ' savings of unfinished goals'],
          [/^มีรายการออมของเป้าหมายที่ยังไม่ครบ ([\d,]+) รายการ ซึ่งจะเก็บไว้$/, m => m[1] + ' savings of unfinished goals will be kept'],
          [/^🗑️ ลบข้อมูลที่เก่ากว่า (\d) ปี \(([\d,]+) รายการ\)$/, m => '🗑️ Delete entries older than ' + m[1] + ' years (' + m[2] + ')'],
          [/^การลบข้อมูลเก่ากว่า (\d) ปี$/, m => 'deleting data older than ' + m[1] + ' years'],
          [/^ใส่ PIN (\d) หลักเพื่อแสดงยอดเงิน$/, m => 'Enter your ' + m[1] + '-digit PIN to show amounts'],
          [/^ใส่ PIN (\d) หลักเพื่อเปิดแอป$/, m => 'Enter your ' + m[1] + '-digit PIN to open the app'],
          [/^ใส่ PIN เพื่อแสดงยอดเงิน$/, () => 'Enter PIN to show amounts'],
          [/^ใส่ PIN เพื่อเปิดแอป$/, () => 'Enter PIN to open the app'],
          [/^PIN ไม่ถูกต้อง \(เหลืออีก (\d) ครั้งก่อนต้องรอ\)$/, m => 'Wrong PIN (' + m[1] + ' tries left before a wait)'],
          [/^(ใส่|ลอง)ผิดหลายครั้ง รอ (\d+) วินาที$/, m => 'Too many tries. Wait ' + m[2] + ' seconds'],
          [/^เลขบัตรหรือวันเกิดไม่ตรงกับที่ตั้งไว้ \(เหลืออีก (\d) ครั้งก่อนต้องรอ\)$/, m => 'ID digits or birthday do not match (' + m[1] + ' tries left)']
        ];
        // ----- round 2: home, history, plan, stats, จำเนียรบอก, dialogs, welcome screen -----
        const CAT_EN = Object.assign({}, CATEGORY_NAMES_EN, { '🔄 โอนเงิน': '🔄 Transfer', 'โอนเงิน': 'Transfer', 'อาหาร': 'Food', 'เงินเดือน': 'Salary' });
        const cat = s => CAT_EN[s] || s;
        const THMON = { 'มกราคม': 'January', 'กุมภาพันธ์': 'February', 'มีนาคม': 'March', 'เมษายน': 'April', 'พฤษภาคม': 'May', 'มิถุนายน': 'June', 'กรกฎาคม': 'July',
          'สิงหาคม': 'August', 'กันยายน': 'September', 'ตุลาคม': 'October', 'พฤศจิกายน': 'November', 'ธันวาคม': 'December' };
        const ent = n => plural(n, 'entry', 'entries');
        Object.assign(W, CAT_EN, {
          // home
          '💾 มีข้อมูลจากเครื่องเดิมไหม?': '💾 Data from another phone?', 'ถ้าเคยสำรองไว้ กดกู้คืนได้เลย ถ้าเริ่มใหม่ กดปิดได้': 'If you backed up before, restore it. Starting fresh? Just close this.',
          '📲 กู้คืนข้อมูล': '📲 Restore', '💾 สำรองข้อมูล': '💾 Back up', 'ปิดการแจ้งเตือนนี้': 'Close this notice',
          'ตั้งงบในหน้าตั้งค่า เพื่อดูว่าเหลือใช้ได้วันละเท่าไร': 'Set a budget in Settings to see how much you can spend per day',
          '✍️ วันนี้ยังไม่ได้บันทึกรายการ พิมพ์ในช่องด้านล่างได้เลย': '✍️ Nothing recorded today yet. Type below to add one', '✅ บันทึกวันนี้แล้ว': '✅ Recorded today',
          'วันนี้ยังไม่ได้บันทึก': 'nothing recorded today', 'การใช้จ่ายเทียบกับงบวันนี้': "Spending vs today's budget",
          'ดูแผนการเงิน →': 'See the money plan →', '▼ ดูเพิ่มเติม': '▼ More', 'ตั้งค่า →': 'Settings →', 'บันทึก': 'Save',
          'พิมพ์ชื่อรายการและตัวเลข เช่น กาแฟ 65': 'Type a name and an amount, e.g. กาแฟ 65', 'เช่น กาแฟ 65 (แตะ 🎤 เพื่อพูด)': 'e.g. กาแฟ 65 (tap 🎤 to speak)',
          'พิมพ์รายการรายรับรายจ่าย': 'Type an income or expense', '⚙️ ตัวเลือกเพิ่มเติม': '⚙️ More options', '(วันที่ • สกุลเงิน • หมวดหมู่)': '(date • currency • category)',
          'วันที่ทำรายการ': 'Date', 'หมวดหมู่ / โอนเงิน': 'Category / transfer', '✨ แยกหมวดอัตโนมัติ': '✨ Auto category', '🔄 โอนเงินข้ามบัญชี': '🔄 Transfer between accounts',
          'กระเป๋าเงิน / บัญชี': 'Wallet / account', 'จ่ายจาก:': 'Pay from:', 'โอนจาก:': 'Transfer from:', 'โอนไปยังบัญชี': 'Transfer to', '⚠️ แจ้งเตือนสำคัญ': '⚠️ Important',
          '🎨 กระเป๋าคุมงบไลฟ์สไตล์ (ไม่รวมบิล)': '🎨 Lifestyle budget (bills not included)', '🗓️ เหลือเวลาในรอบนี้:': '🗓️ Time left in this cycle:',
          '🚨 ใช้เกินงบรอบนี้แล้ว • เหลือเวลา:': '🚨 Over budget this cycle • time left:', 'ระบุวงเงินงบประมาณ (บาท) ในหน้าตั้งค่าเพื่อเริ่มติดตาม': 'Set a budget (THB) in Settings to start tracking',
          'รายการผ่อน': 'Installments', 'จัดการ →': 'Manage →', 'งวดสุดท้าย!': 'last installment!',
          'กระเป๋าเงินเดือน & หักบิลรายเดือน': 'Salary & monthly bills',
          '💰 ลงเงินเดือนรอบนี้': "💰 Enter this cycle's salary", '✅ ลงเงินเดือนแล้ว': '✅ Salary entered', '💰 รายรับ / เงินเดือน': '💰 Income / salary',
          '🐷 หักเงินออมสะสม': '🐷 Savings',
          '🏦 เงินเดือนคงเหลือสุทธิ (หลังหักทุกอย่าง)': '🏦 Salary left (after everything)',
          // history
          '📝 รายการบันทึกทั้งหมด': '📝 All entries', 'ทุกกระเป๋าเงิน': 'All wallets', 'ทุกหมวดหมู่': 'All categories', 'ทุกสกุลเงิน': 'All currencies', 'ทั้งหมด': 'All',
          'โอน': 'Transfer', 'รายวัน': 'Day', 'รายเดือน': 'Month', 'รายปี': 'Year', 'กำหนดช่วง': 'Custom', 'เลือกวันที่ต้องการดู': 'Choose a day', 'เลือกเดือนที่ต้องการดู': 'Choose a month',
          'เลือกปีที่ต้องการดู': 'Choose a year', 'เริ่มต้นวันที่': 'From', 'ถึงวันสุดท้าย': 'To', 'ช่วงที่แสดงผล:': 'Showing:', '📊 สรุปวันนี้': '📊 Today', '📊 สรุปเมื่อวาน': '📊 Yesterday',
          '📊 สรุปช่วงที่เลือก': '📊 Selected range', 'จ่าย': 'Spent', 'รับ': 'Received', 'สุทธิ': 'Net', 'วันที่': 'Date', 'รายการ / หมวดหมู่': 'Entry / category',
          'แตะที่รายการเพื่อแก้ไขหรือลบ': 'Tap an entry to edit or delete it', 'ยังไม่มีรายการในช่วงเวลานี้': 'No entries in this period',
          'เริ่มพิมพ์ในหน้าหลัก หรือกู้คืนข้อมูลที่ ตั้งค่า → ข้อมูลและการสำรอง': 'Start typing on Home, or restore your data in Settings → Data & backup',
          '📤 ส่งออกรายงาน Excel': '📤 Export to Excel', '📤 ส่งออกรายงาน Excel (.xlsx) สำหรับทำ Report': '📤 Export an Excel report (.xlsx)',
          'สำรองหรือกู้คืนข้อมูลได้ที่': 'Back up or restore in', 'ตั้งค่า → สำรองข้อมูล': 'Settings → Data & backup', 'ตั้งค่า → ข้อมูลและการสำรอง': 'Settings → Data & backup', 'ค้นหาชื่อรายการ เช่น กาแฟ, บิล...': 'Search entries...',
          'กรองตามสกุลเงิน': 'Filter by currency', 'กรองตามประเภทรายการ': 'Filter by type',
          // plan
          '🎯 แผนการเงินรายเดือน': '🎯 Monthly money plan', 'ภาระประจำต่อเดือน (บิล + ผ่อน)': 'Fixed costs per month (bills + installments)',
          'เกณฑ์: ≤42% ดี • 43–49% เริ่มเกินตัว • ≥50% อันตราย': 'Levels: ≤42% healthy • 43–49% too high • ≥50% danger',
          '🎯 ยังไม่ได้ตั้งเป้าหมายออม เพิ่มได้ด้านล่าง': '🎯 No savings goal yet. Add one below', 'แตะหัวข้อเพื่อเปิดดูหรือแก้ไข (เปิดได้ทีละหมวด)': 'Tap a heading to open it',
          'เป้าหมายออมเงิน': 'Savings goals', 'ยังไม่ได้ตั้งเป้าหมาย': 'No goals yet',
          '💡 ตั้งได้หลายเป้าหมาย เวลาออมให้พิมพ์ชื่อเป้าหมายตามด้วยจำนวนเงินที่หน้าบันทึก เช่น': '💡 You can have several goals. To save, type the goal name and an amount on Home, e.g.',
          'ระบบจะบันทึกเป็นเงินออม (หมวดเงินออมและเงินเก็บ) และนับเข้าเป้าหมายนั้นให้ ถ้าพิมพ์แค่ "ออม 500" แล้วมีหลายเป้าหมาย ระบบจะถามว่าเข้าเป้าหมายไหน':
            'It is saved as savings and counted toward that goal. If you type only "ออม 500" and have several goals, the app asks which one.',
          '+ เพิ่มเป้าหมายใหม่': '+ New goal', 'ชื่อเป้าหมาย': 'Goal name', 'จำนวนเงินเป้าหมาย (บาท)': 'Target amount (THB)', 'คำอื่นที่พิมพ์แล้วเข้าเป้าหมายนี้ (ไม่บังคับ)': 'Other words for this goal (optional)',
          'ชื่อเป้าหมายใช้เป็นคำค้นให้อยู่แล้ว เช่น ตั้งชื่อ "ไปญี่ปุ่น" พิมพ์แค่ "ญี่ปุ่น 500" ก็เข้าเป้าหมายนี้': 'The goal name already works as a keyword: name it "ไปญี่ปุ่น" and "ญี่ปุ่น 500" goes to it',
          'ยกเลิกแก้ไข': 'Cancel edit', 'เพิ่มเป้าหมาย': 'Add goal', 'บันทึกเป้าหมาย': 'Save goal', 'เช่น ไปญี่ปุ่น, ซื้อโทรศัพท์': 'e.g. trip to Japan, new phone', 'เช่น 30000': 'e.g. 30000',
          'เช่น japan, โตเกียว (คั่นด้วยจุลภาค)': 'e.g. japan, tokyo (comma separated)', 'ยังไม่มีรายการผ่อน': 'No installments', 'ผ่อนจบหมดแล้ว 🎉': 'All paid off 🎉',
          '💡 ทุกเดือนพอถึงวันตัด แอปจะจดค่าผ่อนให้เอง เช่น "[ผ่อน] มือถือ งวด 3/10" ในหมวด': '💡 Every month on the due day the app records the payment, e.g. "[ผ่อน] มือถือ งวด 3/10" in',
          '💰 จ่ายเงิน': '💰 Pay', '🗑️ ลบรายการ': '🗑️ Delete', '+ เพิ่มรายการผ่อน': '+ Add installment', 'ผ่อนอะไร': 'What is it', 'ยอดรวมที่ต้องผ่อน': 'Total to pay',
          'ผ่อนกี่เดือน': 'Months', 'ตัดทุกวันที่': 'Due day', 'จ่ายไปแล้ว (งวด)': 'Already paid (months)', 'จ่ายจากกระเป๋า': 'Paid from', 'ผ่อนผ่านบัตรเครดิต': 'On a credit card',
          'กรอกยอดรวมและจำนวนเดือน แล้วแอปจะคำนวณยอดต่องวดให้': 'Enter the total and the months; the app works out each payment', '✅ ผ่อนจบแล้ว (': '✅ Paid off (',
          'เช่น มือถือ, คอมพิวเตอร์': 'e.g. phone, computer', 'เช่น 24000': 'e.g. 24000', 'เช่น 10': 'e.g. 10', '0 = เพิ่งเริ่ม': '0 = just started', 'ลบหรือปิด': 'Delete or pay off',
          // 2.0: debts and split bills (Plan → หนี้ยืม); the lists and pop-ups are written with tr() in js/07b_debts.js
          'หนี้ยืม': 'Debts', '💡 จดเงินที่ให้ยืมหรือยืมมา เงินในกระเป๋าเปลี่ยนตามจริง แต่ไม่นับเป็นรายรับรายจ่ายของรอบ': '💡 Note money you lent or borrowed. Wallet balances change for real, but it is not income or spending of the cycle',
          '✅ ปิดแล้ว (': '✅ Settled (', '🧾 หารบิล': '🧾 Split a bill', '+ เพิ่มหนี้ยืม': '+ Add debt', 'ชื่อคน': 'Name', 'กระเป๋า': 'Wallet', 'เช่น พี่เอก': 'e.g. Ek', 'ใครยืมใคร': 'Who borrowed from whom',
          'เขายืมฉัน (ค้างรับ)': 'They borrowed from me (owed to me)', 'ฉันยืมเขา (ค้างจ่าย)': 'I borrowed from them (I owe)', 'หมายเหตุ (ไม่บังคับ)': 'Note (optional)', 'เช่น ค่าข้าว, ค่าตั๋ว': 'e.g. lunch, tickets',
          'เงินออกจากกระเป๋าแล้ว (จดเป็นรายการ)': 'The money already left the wallet (record an entry)', 'หนี้ยืมที่ค้างนานเกิน 30 วัน': 'Debts open for more than 30 days',
          'บิลรายเดือนตัดอัตโนมัติ': 'Monthly bills', 'ชื่อบิลรายเดือน': 'Bill name', 'ตัดจากบัญชี': 'Paid from', 'ตัดทุกวันที่ (1-31)': 'Due day (1-31)', '+ เพิ่มบิลรายเดือน': '+ Add bill',
          'เช่น ค่าไฟ, เน็ต': 'e.g. electricity, internet', '(โปะปิดยอด)': '(paid off early)',
          // stats
          '📊 สรุปยอดและสถิติ': '📊 Totals & stats', 'รอบนี้': 'This cycle', 'รอบที่แล้ว': 'Last cycle', 'เดือนนี้': 'This month', 'ทั้งปี': 'This year', 'ถึงวันสุดท้ายวันที่': 'To',
          'มุมมองกระเป๋าเงิน / บัญชี': 'Wallet / account', '🌐 ทุกกระเป๋าเงิน (ภาพรวมสุทธิ)': '🌐 All wallets (overall)', 'สกุลเงินที่แสดง': 'Currency shown',
          'ช่วงเวลาที่เลือก': 'Selected period', 'รายรับรวม': 'Total income', 'รายจ่ายรวม': 'Total spending', 'คงเหลือสุทธิ': 'Net', '🐷 ออมได้ในช่วงนี้': '🐷 Saved in this period', 'ออมได้ในช่วงนี้': 'Saved in this period',
          'ช่วงเวลาลัด': 'Quick ranges', 'สัดส่วนรายจ่ายตามหมวดหมู่': 'Spending by category', 'ยังไม่มีข้อมูลในช่วงนี้': 'No data for this period',
          // จำเนียรบอก
          'ไม่ต้องเตือนเรื่องนี้อีก': 'Do not remind me about this', 'ไม่มีข้อความแจ้งเตือนใหม่ค้างอยู่': 'No new alerts', 'คุณอ่านข้อความทั้งหมดเรียบร้อยแล้ว': 'You have read everything',
          '🔔 เลือกเรื่องที่ให้จำเนียรบอก': '🔔 Choose what to be told about', '⚙️ เลือกเรื่องที่ให้จำเนียรบอก': '⚙️ Choose what to be told about', 'ข้อความจะขึ้นเมื่อเปิดแอปเท่านั้น และแต่ละเรื่องขึ้นครั้งเดียวต่อรอบ': 'Alerts appear only when you open the app, once per topic per cycle',
          'งบไลฟ์สไตล์ใกล้หมดหรือเกินงบ': 'Lifestyle budget nearly used or over', 'ใกล้ถึงหรือเกินงบรายวัน': 'Near or over the daily budget', 'ใช้จ่ายเร็วกว่าเวลาในรอบ': 'Spending faster than the cycle',
          'บิลรายเดือนใกล้ถึงกำหนด': 'Monthly bills coming up', 'สรุปเมื่อจบรอบงบ': 'Summary at the end of a cycle', 'ความคืบหน้าเป้าหมายออมเงิน': 'Savings goal progress',
          'รายการที่ยังไม่มีหมวดหมู่': 'Entries without a category', 'เตือนสำรองข้อมูล': 'Backup reminders', 'ถึงรอบเงินเดือนออก': 'Payday',
          'วันหยุดธนาคารและการเลื่อนรอบงบ': 'Bank holidays and moved cycles', 'รายการผ่อน (ก่อนวันตัด งวดสุดท้าย ผ่อนจบ)': 'Installments (due soon, last one, paid off)',
          'รับทราบ (อ่านแล้ว)': 'Mark as read', 'รับทราบ': 'Got it', 'ปิด': 'Close', 'ดูรายการ': 'See entries', 'ปรับงบ': 'Change budget', 'ดูสรุปวันนี้': 'See today', 'ลงเงินเดือน': 'Enter salary', 'สำรองตอนนี้': 'Back up now',
          'ดูเป้าหมายออม': 'See goals', 'ดูรายงานรอบนั้น': 'See that cycle', 'ไปหน้าบันทึก': 'Go to Home', 'ดูวันหยุด': 'See holidays', 'ไปหน้าซิงก์': 'Go to sync', 'ดูการตั้งค่า': 'See settings',
          'ดูบิล': 'See bills', 'ดูรายการผ่อน': 'See installments', 'ไปดู': 'Show me', 'ไปตั้งค่า': 'Open Settings', 'เลิกทำ': 'Undo',
          'งบไลฟ์สไตล์ใช้เกินวงเงินแล้ว!': 'Lifestyle budget exceeded!', 'งบไลฟ์สไตล์ใกล้แตะวงเงิน (80%+)': 'Lifestyle budget almost used (80%+)', 'ใช้เกินงบวันนี้แล้ว': "Over today's budget",
          'ใกล้ถึงงบวันนี้': "Close to today's budget", 'สรุปรอบงบที่ผ่านมา': 'Last cycle summary', 'รอบที่แล้ว ใช้ไม่เกินงบ': 'Last cycle: within budget', 'รอบที่แล้ว ใช้เกินงบ': 'Last cycle: over budget',
          'รอบนี้ยังไม่ได้ออมเลย': 'No savings this cycle yet', 'แตะเพื่อดูรายการ แล้วแก้หมวดทีละรายการ แอปจะจำคำนั้นไว้ให้ครั้งต่อไป': 'Open them and set the category; the app remembers the word next time',
          'ไม่ได้สำรองข้อมูลมา 1 เดือนแล้ว': 'No backup for a month', 'กดสำรอง แล้วเก็บไฟล์ไว้ใน iCloud หรือในเครื่อง': 'Tap Back up and keep the file in iCloud or on this phone',
          'ยังไม่เคยสำรองข้อมูลเลย': 'Never backed up', 'สำรองไว้บ่อย ๆ ปลอดภัยกว่า': 'Backing up often is safer', 'ซิงก์จาก ธปท. สำเร็จ แอปจะใช้คำนวณวันตัดรอบงบให้อัตโนมัติ': 'Synced from the Bank of Thailand; used for your cycle dates',
          'ซิงก์วันหยุดธนาคารไม่สำเร็จมากกว่า 7 วัน': 'Bank holiday sync failing for over 7 days', 'แอปยังใช้ข้อมูลที่เก็บไว้ได้ ตรวจสอบอินเทอร์เน็ต หรือกดซิงก์ด้วยตัวเอง': 'Saved data is still used. Check the internet or sync by hand',
          'ถึงรอบเงินเดือนออกใหม่แล้ว!': 'Payday is here!', 'งบรอบนี้หมดแล้ว': "this cycle's budget is used up",
          // edit dialog and other dialogs
          'แก้ไขรายการ': 'Edit entry', 'ชื่อรายการ': 'Name', 'กระเป๋าเงิน': 'Wallet', 'โอนไปยัง': 'Transfer to', 'ยอดที่ได้รับ': 'Amount received', '🎯 เป้าหมายออม': '🎯 Savings goal', 'ไม่ผูกเป้าหมาย (ออมทั่วไป)': 'No goal (general savings)',
          '🗑️ ลบ': '🗑️ Delete', '💾 บันทึกการแก้ไข': '💾 Save changes', 'ยืนยันหรือไม่?': 'Are you sure?', 'ยืนยัน': 'Confirm', 'ยกเลิก': 'Cancel',
          'ยืนยันที่จะลบรายการนี้ใช่หรือไม่?': 'Delete this entry?', 'ลบรายการ': 'Delete', 'ยืนยันที่จะบันทึกการแก้ไขใช่หรือไม่?': 'Save these changes?', 'บันทึกการแก้ไข': 'Save changes',
          'โปะปิดยอดรายการนี้ใช่หรือไม่?': 'Pay this off now?', 'โปะปิดยอด': 'Pay off', 'แอปจะบันทึกเป็นรายจ่าย 1 รายการ แล้วรายการผ่อนนี้จะจบทันที': 'The app records one expense and the installment ends now',
          'ลบรายการผ่อนนี้ใช่หรือไม่?': 'Delete this installment?', 'แอปจะหยุดจดค่าผ่อนงวดต่อไป': 'The app stops recording future payments', 'งวดที่จดไปแล้วยังอยู่ในหน้าประวัติ': 'Payments already recorded stay in History',
          'ยืนยันที่จะลบเป้าหมายนี้ใช่หรือไม่?': 'Delete this goal?', 'ลบเป้าหมาย': 'Delete goal', 'รายการออมที่บันทึกไว้ยังอยู่ในหมวดเงินออม แต่ไม่ผูกกับเป้าหมายนี้อีก': 'Saved entries stay under Savings but are no longer linked to this goal',
          'ลบข้อมูลเก่า': 'Delete old data', 'เมื่อลบแล้วจะกู้คืนไม่ได้ ถ้าไม่มีไฟล์สำรองไว้': 'Once deleted, it cannot be brought back unless you have a backup file',
          '⚠️ ยังไม่ได้สำรองข้อมูลล่าสุด แนะนำให้กด "สำรองข้อมูลตอนนี้" ก่อน': '⚠️ Your latest data is not backed up. Tap "Back up now" first',
          '🎉 วันเงินเดือนออกรอบใหม่!': '🎉 Payday!', 'รอบนี้คุณได้รับ': 'How much', 'เงินเดือนสุทธิ': 'net salary', 'เข้าบัญชีกี่บาทคะ?': 'did you receive this cycle?',
          'ยอดเงินเดือนสุทธิรอบนี้ (บาท)': 'Net salary this cycle (THB)', '💰 บันทึกเงินเดือนรอบนี้': '💰 Save salary', 'ไว้กรอกทีหลัง': 'Later', 'เช่น 38500': 'e.g. 38500',
          'เลือกบัญชีเงินเก็บปลายทาง': 'Choose the savings account', 'ระบบตรวจพบคำสั่งออมเงิน กรุณาเลือกบัญชีเงินเก็บที่ต้องการโอนเข้าค่ะ': 'This looks like savings. Choose the account to move it to.',
          '🏷️ บันทึกเป็นเงินเก็บในบัญชีนี้ (ไม่ย้ายบัญชี)': '🏷️ Record as savings in this account (no transfer)', 'ออมเข้าเป้าหมายไหน?': 'Which goal?',
          '🐷 ออมทั่วไป (ไม่ผูกเป้าหมาย)': '🐷 General savings (no goal)', 'ยกเลิก (ข้อความที่พิมพ์ยังอยู่)': 'Cancel (your text stays)',
          'ล้างข้อมูลทั้งหมดเพื่อเริ่มใหม่?': 'Clear all data and start over?', 'พิมพ์คำว่า': 'Type', '"ตกลง"': '"yes"', 'หรือ': 'or', '"ใช่"': '"ok"',
          'เพื่อล้างข้อมูลและกลับสู่หน้าตั้งค่าเริ่มต้น': 'to clear the data and go back to the setup screen', 'ยืนยันล้างข้อมูล': 'Clear data', 'พิมพ์ yes หรือ ตกลง': 'Type yes',
          // welcome screen
          'ตั้งค่าเริ่มต้น — JamNian (จำเนียร)': 'Setup — JamNian', 'ขนาดตัวอักษร:': 'Text size:', 'ไม่บังคับ': 'optional', 'ชื่อกระเป๋าเงินหลัก': 'Main wallet name', 'สกุลเงินหลัก': 'Main currency',
          '💰 เงินเดือน (บาท)': '💰 Salary (THB)', '📅 วันเงินเดือนออก (วันที่ 1-31)': '📅 Payday (day 1-31)',
          'ทุกช่องเว้นว่างได้ และแก้ภายหลังได้ที่หน้าตั้งค่า (ถ้าวันเงินเดือนออกตรงวันหยุด ระบบเลื่อนเป็นวันทำการก่อนหน้าให้)': 'Every field is optional and can be changed in Settings (a payday on a holiday moves to the working day before)',
          '✅ บันทึกการตั้งค่าและสำรองข้อมูล': '✅ Save settings and back up', '📲 กู้คืนข้อมูลจากเครื่องเดิม': '📲 Restore from another phone', 'กดปุ่มด้านบนเพื่อเริ่มใช้งาน': 'Tap a button above to start',
          '📲 แนะนำการเปิดใช้งานไฟล์แอปพลิเคชัน': '📲 How to open the app', '💡 คำแนะนำสำคัญ:': '💡 Tip:',
          'แอปบันทึกให้อัตโนมัติ': 'Saved automatically', 'ข้อมูลเก็บในเครื่องทันทีที่บันทึก และแอปจะเตือนเมื่อถึงเวลาสำรองข้อมูล': 'Your data is saved on this phone right away, and the app reminds you to back up',
          '🎉 พร้อมใช้งานแล้ว เริ่มบันทึกรายการกันเลย!': '🎉 All set. Start recording!', 'ข้าม': 'Skip', 'ย้อนกลับ': 'Back', 'ถัดไป': 'Next', 'เว้นว่าง = บัญชีหลัก (เงินสด)': 'Empty = main account (cash)',
          'เว้นว่างได้': 'Optional', 'เว้นว่าง = วันที่ 1 ของเดือน': 'Empty = day 1', '✅ สำรองข้อมูลแล้ว': '✅ Backed up'
        });
        R.push(
          [/^(.+) \((จ่าย|รายจ่าย)\)$/, m => (CAT_EN[m[1]] ? cat(m[1]) + ' (expense)' : null)],
          [/^(.+) \((รับ|รายรับ)\)$/, m => (CAT_EN[m[1]] ? cat(m[1]) + ' (income)' : null)],
          [/^วันนี้ใช้ไป (\S+)$/, m => 'Spent today ' + m[1]],
          [/^⚠️ เกินงบวันนี้ (\S+)$/, m => "⚠️ Over today's budget by " + m[1]],
          [/^พรุ่งนี้เหลือวันละ (\S+)$/, m => 'tomorrow ' + m[1] + ' a day'],
          [/^⚠️ งบรอบนี้หมดแล้ว \(เกิน (\S+)\)$/, m => "⚠️ This cycle's budget is used up (over by " + m[1] + ')'],
          [/^งบวันนี้ (\S+)$/, m => "Today's budget " + m[1]],
          [/^เหลือวันนี้ (\S+)$/, m => 'left today ' + m[1]],
          [/^งบรอบนี้เหลือ (\S+)$/, m => 'Left this cycle ' + m[1]],
          [/^⚠️ เกินงบรอบนี้ (\S+) แล้ว$/, m => '⚠️ Over budget this cycle by ' + m[1]],
          [/^งบวันนี้ = งบไลฟ์สไตล์ที่เหลือตอนเริ่มวัน (\S+) ÷ (\d+) วันที่เหลือในรอบ \(รวมวันนี้\)$/, m => "Today's budget = lifestyle budget left this morning " + m[1] + ' ÷ ' + m[2] + ' days left (incl. today)'],
          [/^🔥 บันทึกต่อเนื่อง (\d+) วัน$/, m => '🔥 ' + m[1] + '-day streak'],
          [/^ความคืบหน้า (.+)$/, m => 'Progress: ' + m[1]],
          [/^ความคืบหน้าการผ่อน (.+)$/, m => 'Installment progress: ' + m[1]],
          [/^⚠️ ระวังค่าใช้จ่ายเกินงบ! คุณใช้จ่ายเกินงบประมาณที่ตั้งไว้แล้ว (\S+)$/, m => '⚠️ Over budget by ' + m[1]],
          [/^⚠️ ระวังค่าใช้จ่ายใกล้เกินงบ! ยอดใช้จ่ายสะสมสูงถึง (\d+)% ของวงเงินแล้ว \((.+)\)$/, m => '⚠️ Almost over budget: ' + m[1] + '% used (' + m[2] + ')'],
          [/^รอบวันที่ (\d+): (\S+ \S+ \S+|\S+) ➔ (\S+ \S+ \S+|\S+)(.*)$/, m => 'Cycle day ' + m[1] + ': ' + m[2] + ' ➔ ' + m[3] + (m[4].trim() ? ' (moved for a holiday)' : '')],
          [/^ช่วงงบ: (.+) ถึง (.+)$/, m => 'Budget period: ' + m[1] + ' to ' + m[2]],
          [/^ช่วงงบกำหนดเอง: เริ่มต้น (.+) ถึง (.+)$/, m => 'Custom period: ' + m[1] + ' to ' + m[2]],
          [/^คงเหลือใช้ได้อีก (\S+)(?: \(ไม่รวมสกุลเงินอื่น ([\d,]+) รายการ\))?$/, m => 'Left to spend ' + m[1] + (m[2] ? ' (' + ent(m[2]) + ' in other currencies not included)' : '')],
          [/^เกินงบประมาณ (\S+)(?: \(ไม่รวมสกุลเงินอื่น ([\d,]+) รายการ\))?$/, m => 'Over budget by ' + m[1] + (m[2] ? ' (' + ent(m[2]) + ' in other currencies not included)' : '')],
          [/^(\d+) วัน \(ถึง (.+)\)$/, m => plural(m[1], 'day', 'days') + ' (until ' + m[2] + ')'],
          [/^ผ่อนรวมเดือนละ (\S+)$/, m => 'Installments per month ' + m[1]],
          [/^งวด (\d+)\/(\d+)$/, m => m[1] + '/' + m[2] + ' paid'],
          [/^(\S+)\/เดือน$/, m => m[1] + '/month'],
          [/^เหลือ (\S+)$/, m => m[1] + ' left'],
          [/^งวดถัดไป (.+)$/, m => 'next ' + m[1]],
          [/^จบ (.+)$/, m => 'ends ' + m[1]],
          [/^งวดละ (\S+)$/, m => m[1] + ' each'],
          [/^ทุกวันที่ (\d+)(?: \((.+)\))?$/, m => 'day ' + m[1] + ' every month' + (m[2] ? ' (' + m[2] + ')' : '')],
          [/^(\S+) • ทุกวันที่ (\d+) \((.+)\)$/, m => m[1] + ' • day ' + m[2] + ' every month (' + m[3] + ')'],
          [/^([\d,]+) งวด$/, m => m[1] + ' months'],
          [/^ผ่อนอยู่ ([\d,]+) รายการ$/, m => m[1] + ' active'],
          [/^สกุลอื่น ([\d,]+) รายการ$/, m => m[1] + ' in other currencies'],
          [/^จากงบที่ตั้งไว้ (\S+)$/, m => 'of the budget ' + m[1]],
          [/^หากกันงบไลฟ์สไตล์ไว้เต็มจำนวน \((\S+)\) จะเหลือเงินนิ่งๆ (\S+)$/, m => 'If you keep the full lifestyle budget (' + m[1] + ') you will have ' + m[2] + ' left'],
          [/^ลงเงินเดือนรอบถัดไปได้วันที่ (\S+ \S+ \S+|\S+)$/, m => 'Next salary from ' + m[1]],
          [/^รายรับอื่นพิมพ์ในช่องแชท เช่น "โบนัส \+5000"$/, () => 'Other income: type it on Home, e.g. "bonus +5000"'],
          [/^วันที่ (.+)$/, m => m[1]],
          [/^เดือน (.+)$/, m => m[1]],
          [/^ปี (.+)$/, m => m[1]],
          [/^ช่วง: (.+) ถึง (.+)$/, m => m[1] + ' to ' + m[2]],
          [/^📊 สรุปวันที่ (.+)$/, m => '📊 ' + m[1]],
          [/^📊 สรุปเดือน(\S+) (\d+)$/, m => '📊 ' + (THMON[m[1]] || m[1]) + ' ' + m[2]],
          [/^📊 สรุปทั้งปี (.+)$/, m => '📊 Year ' + m[1]],
          [/^แก้ไขรายการ (.+)$/, m => 'Edit ' + m[1]],
          [/^📅 บิลรายเดือน ([\d,]+) รายการ (\S+)$/, m => '📅 ' + plural(m[1], 'bill', 'bills') + ' ' + m[2]],
          [/^💳 ผ่อน ([\d,]+) รายการ (\S+)$/, m => '💳 ' + plural(m[1], 'installment', 'installments') + ' ' + m[2]],
          [/^🎯 เป้าหมายออม ([\d,]+) เป้าหมาย$/, m => '🎯 ' + plural(m[1], 'goal', 'goals')],
          [/^ออมแล้ว (\S+) จาก (\S+)$/, m => 'saved ' + m[1] + ' of ' + m[2]],
          [/^ออมได้ (\S+) จาก (\S+)$/, m => 'Saved ' + m[1] + ' of ' + m[2]],
          [/^เงินเดือน (\S+) หักภาระประจำแล้วเหลือ (\S+)$/, m => 'Salary ' + m[1] + ', ' + m[2] + ' left after fixed costs'],
          [/^([\d,]+) เป้าหมาย$/, m => plural(m[1], 'goal', 'goals')],
          [/^พิมพ์คำว่า: (.+)$/, m => 'Words: ' + m[1]],
          [/^แก้ไขเป้าหมาย (.+)$/, m => 'Edit goal ' + m[1]],
          [/^ลบเป้าหมาย (.+)$/, m => 'Delete goal ' + m[1]],
          [/^ลบ (.+) ออกจากรายการที่จบแล้ว$/, m => 'Remove ' + m[1] + ' from paid off'],
          [/^งวดละ (\S+) \(งวดสุดท้าย (\S+)\)$/, m => m[1] + ' each (last one ' + m[2] + ')'],
          [/^จ่ายไปแล้ว (\d+) งวด เหลือ (\d+) งวด$/, m => m[1] + ' paid, ' + m[2] + ' to go'],
          [/^และอีก (\d+) รายการ \(ดูทั้งหมดในตั้งค่า\)$/, m => 'and ' + m[1] + ' more (see Plan)'],
          [/^(รอบนี้|รอบที่แล้ว|เดือนนี้|ทั้งปี)$/, m => ({ 'รอบนี้': 'This cycle', 'รอบที่แล้ว': 'Last cycle', 'เดือนนี้': 'This month', 'ทั้งปี': 'This year' })[m[1]]],
          [/^🪙 สรุปยอดสกุลเงิน ([A-Z]{3})$/, m => '🪙 ' + m[1] + ' totals'],
          [/^แนวโน้มในช่วงเวลาที่เลือก \(([A-Z]{3})\)$/, m => 'Trend in the selected period (' + m[1] + ')'],
          [/^สัดส่วนรายจ่ายแยกตามหมวดหมู่ \(([A-Z]{3})\)$/, m => 'Spending by category (' + m[1] + ')'],
          [/^เปิด (\d+) จาก (\d+) เรื่อง$/, m => m[1] + ' of ' + m[2] + ' on'],
          [/^และอีก (\d+) ข้อความ \(จะแสดงหลังกดรับทราบ\)$/, m => 'and ' + m[1] + ' more (shown after you mark these as read)'],
          [/^(.+) ถึงรอบเงินเดือนออกใหม่แล้ว!$/, m => 'Payday is here, ' + noKhun(m[1]) + '!'],
          [/^(วันนี้เงินเดือนออก )?รอบวันที่ (.+) อย่าลืมบันทึกเงินเดือนรอบนี้ เพื่อให้สรุปยอดถูกต้อง$/, m => (m[1] ? 'Payday today. ' : '') + 'Cycle from ' + m[2] + ': remember to enter your salary so the totals are right'],
          [/^ยอดใช้จ่ายไลฟ์สไตล์ในรอบนี้ \((\S+)\) เกินงบที่ตั้งไว้ (\S+) แล้ว(?: ระวังการใช้เงินจนจบรอบ)?$/, m => 'Lifestyle spending this cycle (' + m[1] + ') is ' + m[2] + ' over budget. Spend carefully until the cycle ends'],
          [/^ใช้จ่ายไลฟ์สไตล์ไปแล้ว (\d+)% \((.+)\) เหลือใช้ได้อีก (\S+)(?: ระวังการใช้เงิน)?$/, m => m[1] + '% of the lifestyle budget used (' + m[2] + '), ' + m[3] + ' left. Spend carefully'],
          // 2.0: the debt (installments) share in the monthly plan
          [/^💳 ค่าผ่อน \(หนี้\) = (\S+) ของเงินเดือน$/, m => '💳 Installments (debt) = ' + m[1] + ' of salary'],
          [/^💳 ค่าผ่อน \(หนี้\) = (\S+) ของรายรับรอบนี้$/, m => "💳 Installments (debt) = " + m[1] + " of this cycle's income"],
          [/^📅 บิลรายเดือน = (\S+) ของเงินเดือน$/, m => '📅 Monthly bills = ' + m[1] + ' of salary'],
          [/^📅 บิลรายเดือน = (\S+) ของรายรับรอบนี้$/, m => "📅 Monthly bills = " + m[1] + " of this cycle's income"],
          [/^ผ่านไป (\d+)% ของรอบ แต่ใช้งบไปแล้ว (\d+)% \(([^)]+)\)(?: ถ้าใช้ในอัตรานี้ต่อไป คาดว่าจะใช้ถึง (\S+) ก่อนสิ้นรอบ)?$/, m => m[1] + '% of the cycle has passed but ' + m[2] + '% of the budget is used (' + m[3] + ')' + (m[4] ? '. At this pace you will spend about ' + m[4] : '')],
          [/^ใช้ไป (\S+) จากงบวันนี้ (\S+)$/, m => 'Spent ' + m[1] + " of today's " + m[2]],
          [/^พรุ่งนี้จะเหลือวันละ (\S+) \(ลดจากวันนี้ (\S+)\)$/, m => 'tomorrow ' + m[1] + ' a day (down from ' + m[2] + ')'],
          [/^ใช้ไป (\d+)% ของงบวันนี้ \(([^)]+)\) เหลืออีก (\S+)$/, m => m[1] + "% of today's budget used (" + m[2] + '), ' + m[3] + ' left'],
          [/^บิล "(.+)" ถึงกำหนดวันนี้$/, m => 'Bill "' + m[1] + '" is due today'],
          [/^บิล "(.+)" อีก (\d+) วันถึงกำหนด$/, m => 'Bill "' + m[1] + '" is due in ' + plural(m[2], 'day', 'days')],
          [/^ยอด (\S+) ตัดวันที่ (.+) แอปจะจดบิลนี้ให้เองในวันนั้น ตรวจดูว่าเงินพอ$/, m => m[1] + ' on ' + m[2] + '. The app records it that day; make sure you have enough'],
          [/^ยินดีด้วย(.*)! ผ่อน "(.+)" ครบแล้ว!$/, m => 'Congratulations' + (m[1].trim() ? ', ' + noKhun(m[1].trim()) : '') + '! "' + m[2] + '" is paid off!'],
          [/^เคยผ่อนเดือนละ (\S+) ลองเอาเงินก้อนนี้ไปออมเข้าเป้าหมายแทน เช่น พิมพ์ "(.+)"$/, m => 'You paid ' + m[1] + ' a month. Try saving it toward a goal, e.g. type "' + m[2] + '"'],
          [/^(งวดสุดท้ายแล้ว! )?ค่าผ่อน "(.+)" ตัดวันนี้$/, m => (m[1] ? 'Last one! ' : '') + '"' + m[2] + '" is due today'],
          [/^(งวดสุดท้ายแล้ว! )?ค่าผ่อน "(.+)" อีก (\d+) วันถึงกำหนด$/, m => (m[1] ? 'Last one! ' : '') + '"' + m[2] + '" is due in ' + plural(m[3], 'day', 'days')],
          [/^งวด (\d+)\/(\d+) ยอด (\S+) ตัดวันที่ (.+) แอปจะจดให้เองในวันนั้น$/, m => 'Payment ' + m[1] + '/' + m[2] + ': ' + m[3] + ' on ' + m[4] + '. The app records it that day'],
          [/^รอบ (.+) – (.+) ใช้งบไลฟ์สไตล์ (\S+)(?: จาก (\S+) \((\d+)%\))?$/, m => m[1] + ' – ' + m[2] + ': lifestyle ' + m[3] + (m[4] ? ' of ' + m[4] + ' (' + m[5] + '%)' : '')],
          [/^ออมได้ (\S+)$/, m => 'saved ' + m[1]],
          [/^ถึงเป้าหมาย "(.+)" แล้ว!$/, m => 'Goal "' + m[1] + '" reached!'],
          [/^ออมถึง (\d+)% ของเป้าหมาย "(.+)"$/, m => m[1] + '% of "' + m[2] + '" saved'],
          [/^ผ่านไปครึ่งรอบแล้ว ยังไม่มีรายการออมเงินสำหรับ (.+) พิมพ์ "(.+)" ที่หน้าบันทึกเพื่อเริ่มได้เลย$/, m => 'Half the cycle has passed with no savings for ' + m[1] + '. Type "' + m[2] + '" on Home to start'],
          [/^มี ([\d,]+) รายการที่ยังไม่มีหมวดหมู่$/, m => ent(m[1]) + ' without a category'],
          [/^มีรายการใหม่ ([\d,]+) รายการ ยังไม่ได้สำรอง$/, m => plural(m[1], 'new entry', 'new entries') + ' not backed up'],
          [/^มีรายการใหม่ ([\d,]+) รายการ$/, m => plural(m[1], 'new entry', 'new entries')],
          [/^มี ([\d,]+) รายการอยู่ในเครื่องนี้ที่เดียว ถ้าเปลี่ยนเครื่องหรือแอปถูกลบ ข้อมูลจะหาย$/, m => ent(m[1]) + ' exist only on this phone. If you change phones or the app is deleted, they are lost'],
          [/^ปฏิทินวันหยุดธนาคารปี (.+) พร้อมแล้ว$/, m => 'Bank holidays for ' + m[1] + ' are ready'],
          [/^รอบงบถัดไปเริ่ม (.+)$/, m => 'Next cycle starts ' + m[1]],
          [/^(รายการ|จำนวนเงิน|วันที่|ประเภท|กระเป๋าเงิน|โอนไปยัง|ยอดที่ได้รับ|หมวดหมู่|เป้าหมาย): (.*) → (.*)$/, m => ({ 'รายการ': 'Name', 'จำนวนเงิน': 'Amount', 'วันที่': 'Date', 'ประเภท': 'Type', 'กระเป๋าเงิน': 'Wallet', 'โอนไปยัง': 'Transfer to', 'ยอดที่ได้รับ': 'Amount received', 'หมวดหมู่': 'Category', 'เป้าหมาย': 'Goal' })[m[1]] + ': ' + (trPiece(m[2]) || m[2]) + ' → ' + (trPiece(m[3]) || m[3])],
          [/^จ่ายส่วนที่เหลือ (\S+) วันนี้ \(งวด (\d+)–(\d+)\)$/, m => 'Pay the remaining ' + m[1] + ' today (payments ' + m[2] + '–' + m[3] + ')'],
          [/^ลบข้อมูลที่เก่ากว่า (\d) ปีใช่หรือไม่\?$/, m => 'Delete data older than ' + m[1] + ' years?'],
          [/^([\d,]+) รายการ ช่วง (.+) ถึง (.+)$/, m => ent(m[1]) + ', ' + m[2] + ' to ' + m[3]],
          [/^✅ สำรองล่าสุด (.+) รายการเหล่านี้อยู่ในไฟล์นั้นแล้ว$/, m => '✅ Last backup ' + m[1] + '; these entries are in that file'],
          [/^รอบวันที่ (.+) ➔ (.+)$/, m => m[1] + ' ➔ ' + m[2]],
        );
        R.unshift([/^(อรุณสวัสดิ์|สวัสดีตอนบ่าย|สวัสดีตอนเย็น|สวัสดี) (.+) 😊(?: วันนี้ใช้ไป (\S+))?$/, m => GREET[m[1]] + ', ' + noKhun(m[2]) + ' 😊' + (m[3] ? ' Spent today ' + m[3] : '')]);
        // ----- round 3: short messages (toasts, notices, errors) -----
        const q = s => (trPiece(s) || s);
        Object.assign(W, {
          'พิมพ์ชื่อรายการและตัวเลข เช่น กาแฟ 65': 'Type a name and an amount, e.g. coffee 65', 'เช่น กาแฟ 65 (แตะ 🎤 เพื่อพูด)': 'e.g. coffee 65 (tap 🎤 to speak)', 'เช่น กาแฟ 65': 'e.g. coffee 65',
          '▲ ย่อลง': '▲ Less', 'บันทึกในเครื่องไม่สำเร็จ (พื้นที่เต็ม) กรุณาสำรองข้อมูลตอนนี้': 'Could not save on this phone (storage full). Back up now',
          'ลบปุ่มลัดแล้ว': 'Quick-add button deleted', 'เพิ่มปุ่มลัดจดด่วนสำเร็จ': 'Quick-add button added', 'ลบบิลอัตโนมัติแล้ว': 'Bill deleted', 'เพิ่มบิลอัตโนมัติสำเร็จ': 'Bill added',
          'ใส่ชื่อรายการผ่อนก่อน เช่น มือถือ': 'Enter a name first, e.g. phone', 'ใส่ยอดรวมที่ต้องผ่อน': 'Enter the total to pay', 'จำนวนเดือนต้องอยู่ระหว่าง 1–120': 'Months must be 1–120',
          'วันตัดต้องเป็นวันที่ 1–31': 'The due day must be 1–31', 'งวดที่จ่ายไปแล้วต้องน้อยกว่าจำนวนเดือน': 'Months already paid must be fewer than the total months',
          'เพิ่มรายการผ่อนได้สูงสุด 30 รายการ': 'Up to 30 installments', 'ลบรายการผ่อนแล้ว': 'Installment deleted', 'ลบวันหยุดพิเศษแล้ว': 'Holiday removed',
          'ซิงก์วันหยุดธนาคารสำเร็จ': 'Bank holidays synced', 'ซิงก์ไม่สำเร็จ ใช้ข้อมูลที่มีอยู่': 'Sync failed; using the saved data', 'ลิงก์ต้องขึ้นต้นด้วย https://': 'The link must start with https://',
          'บันทึกลิงก์สำรองแล้ว': 'Backup link saved', 'ล้างลิงก์สำรองแล้ว': 'Backup link cleared', 'โอนเงินบันทึกได้ทีละรายการ กรุณาส่งทีละบรรทัด': 'Transfers are one at a time. Send one line at a time',
          'ไม่พบรายการที่มีจำนวนเงินถูกต้อง กรุณาตรวจสอบข้อความ': 'No line with a valid amount. Check your text',
          'กรุณาเลือกบัญชีปลายทางให้แตกต่างจากบัญชีต้นทาง': 'Choose a different account to transfer to', 'บันทึกโอนเงินเรียบร้อยแล้ว': 'Transfer saved',
          'เพิ่มหมวดหมู่ใหม่สำเร็จ': 'Category added', 'เพิ่มกระเป๋าเงินสำเร็จ': 'Wallet added', 'กรอกรหัสสกุลเงิน 3 ตัวอักษร เช่น NZD': 'Enter a 3-letter currency code, e.g. NZD',
          'เพิ่มสกุลเงินได้สูงสุด 20 สกุล': 'Up to 20 currencies', '🎯 เป้าหมายออม รายการผ่อน และบิลรายเดือน ย้ายไปแท็บ "วางแผน" แล้ว': '🎯 Savings goals, installments and monthly bills are now in the "Plan" tab',
          'English on': 'English on', 'เปลี่ยนเป็นภาษาไทยแล้ว': 'เปลี่ยนเป็นภาษาไทยแล้ว', 'ส่งออกไฟล์ CSV เรียบร้อยแล้ว': 'CSV file exported', 'ยกเลิกการส่งออก Excel': 'Excel export cancelled',
          'เตรียมไฟล์ Excel (.xlsx) เรียบร้อยแล้ว': 'Excel file (.xlsx) ready', 'ยกเลิกแล้ว ยังไม่ได้สำรองข้อมูล': 'Cancelled. Nothing was backed up',
          'สำรองข้อมูลไม่สำเร็จ': 'Backup failed',
          'ย้อนกลับ': 'Undo', 'ย้อนกลับแล้ว ข้อมูลเป็นเหมือนก่อนกู้คืน': 'Undone: the data is as it was before the restore',
          'กู้คืนไม่สำเร็จ ข้อมูลในเครื่องยังอยู่ครบเหมือนเดิม': 'Restore failed. The data on this phone is unchanged',
          'จำนวนเงินมากเกินไป (สูงสุด 999,999,999.99)': 'Amount too large (max 999,999,999.99)',
          '💼 ยอดเงินในแต่ละกระเป๋าคงเดิม (ย้ายไปรวมใน "ยอดยกมา")': '💼 Each wallet keeps its balance (moved into the opening amount)',
          'เติมเงินได้เฉพาะกระเป๋าสกุลเงินเดียวกัน': 'Top up works only between wallets of the same currency',
          'สำรองข้อมูลเรียบร้อย': 'Backup done', 'สำรองข้อมูลแล้ว ✅': 'Backed up ✅', 'รูปแบบไฟล์ฐานข้อมูล (.json) ไม่ถูกต้อง': 'This is not a JamNian backup file', 'รูปแบบไฟล์ .json ไม่ถูกต้อง': 'This is not a JamNian backup file',
          'ไม่สามารถอ่านไฟล์ JSON ที่เลือกได้': 'Could not read the chosen file', 'ไม่สามารถอ่านไฟล์ .json ได้': 'Could not read the file',
          'ลบรายการแล้ว': 'Entry deleted', 'กู้รายการคืนแล้ว': 'Entry restored', 'บันทึกการแก้ไขแล้ว': 'Changes saved', 'ยกเลิกการแก้ไขแล้ว': 'Change undone',
          'กรุณากรอกข้อมูลให้ครบถ้วนถูกต้อง': 'Please fill in every field correctly', 'โอนข้ามสกุลเงินยังไม่รองรับ เลือกกระเป๋าปลายทางที่ใช้สกุลเงินเดียวกัน': 'Transfers between currencies are not supported. Choose a wallet with the same currency',
          'ไม่มีการเปลี่ยนแปลง': 'Nothing changed', 'ปิดการเตือนเรื่องนี้แล้ว เปิดใหม่ได้ที่ ตั้งค่า > จำเนียรบอก': 'This alert is off. Turn it back on in Settings → Alerts',
          'อ่านข้อความแจ้งเตือนทั้งหมดแล้ว': 'All alerts read', 'กรุณาระบุยอดเงินเดือนที่มากกว่า 0 บาท': 'Enter a salary above 0',
          'ล้างข้อมูลทั้งหมดเรียบร้อย': 'All data cleared', 'เปิดโหมดง่ายแล้ว': 'Simple mode on', 'ปิดโหมดง่ายแล้ว': 'Simple mode off',
          'แก้ไขเป้าหมาย': 'Edit goal', 'ลบเป้าหมายแล้ว': 'Goal deleted', 'กรอกชื่อเป้าหมายและจำนวนเงินให้ครบก่อนนะ': 'Enter a goal name and an amount first', 'มีเป้าหมายชื่อนี้อยู่แล้ว': 'A goal with this name already exists',
          'ตั้งเป้าหมายได้สูงสุด 20 รายการ': 'Up to 20 goals', 'แก้ไขเป้าหมายแล้ว': 'Goal updated', 'ตั้งเป้าหมายออมเงินแล้ว': 'Savings goal added',
          'ล้างข้อมูลและ PIN แล้ว กู้คืนจากไฟล์สำรอง (.json) ได้ที่หน้าต้อนรับ': 'Data and PIN cleared. Restore your backup on the welcome screen',
          'ซ่อนยอดเงินแล้ว • แสดงอีกครั้งต้องใส่ PIN': 'Amounts hidden • showing them needs the PIN', 'ซ่อนยอดเงินทั้งแอปแล้ว แตะปุ่มรูปตาด้านบนเพื่อแสดง': 'All amounts hidden. Tap the eye button at the top to show them',
          'แสดงยอดเงินแล้ว': 'Amounts shown', 'แสดงยอดเงินแล้ว • ตั้ง PIN ที่ "ข้อมูลส่วนตัวและความปลอดภัย" เพื่อให้ต้องใส่ PIN ก่อนแสดงยอด': 'Amounts shown • set a PIN in "Profile & security" to require it',
          'PIN ปัจจุบันไม่ถูกต้อง': 'Current PIN is wrong', 'PIN ทั้งสองช่องไม่ตรงกัน': 'The two PINs do not match', 'บันทึก PIN ไม่สำเร็จ (พื้นที่เครื่องเต็ม)': 'Could not save the PIN (storage full)',
          'เปลี่ยน PIN แล้ว': 'PIN changed', 'ตั้ง PIN แล้ว ถ้าลืม ใช้เลขบัตร 4 ตัวท้าย + วันเกิดตั้งใหม่ได้ที่หน้าล็อก': 'PIN set. If you forget it, use the ID last 4 digits + birthday on the lock screen',
          'ใส่ PIN ปัจจุบันในช่องแรกก่อน เพื่อปิดการล็อก': 'Enter your current PIN in the first box to turn the lock off', 'ปิดการล็อกด้วย PIN แล้ว (ลบข้อมูลกู้คืน PIN ด้วย)': 'PIN lock off (forgotten-PIN info removed too)',
          'ลบชื่อแล้ว': 'Name removed', 'บันทึกไม่สำเร็จ (พื้นที่เครื่องเต็ม)': 'Could not save (storage full)', 'บันทึกข้อมูลกู้คืน PIN แล้ว': 'Forgotten-PIN info saved',
          'ตั้ง PIN ใหม่แล้ว ข้อมูลยังอยู่ครบ': 'New PIN set. All your data is still here', 'แก้ไขเป้าหมาย ': 'Edit goal'
        });
        R.push(
          [/^บันทึกด่วน "(.+)" เรียบร้อยแล้ว(?: เข้าเป้าหมาย "(.+)"(?: \(เป้าหมายนับเฉพาะเงินบาท\))?)?$/, m => '"' + m[1] + '" saved' + (m[2] ? ' to goal "' + m[2] + '"' : '')],
          [/^เพิ่มรายการผ่อน "(.+)" แล้ว งวดถัดไป (.+)$/, m => 'Installment "' + m[1] + '" added. Next payment ' + m[2]],
          [/^🎉 ปิดยอด "(.+)" แล้ว ผ่อนจบ!$/, m => '🎉 "' + m[1] + '" paid off!'],
          [/^🎉 ผ่อน "(.+)" ครบแล้ว! \(จดงวดผ่อน (\d+) รายการ\)$/, m => '🎉 "' + m[1] + '" paid off! (' + plural(m[2], 'payment', 'payments') + ' recorded)'],
          [/^💳 จดค่าผ่อนอัตโนมัติ (\d+) รายการ$/, m => '💳 ' + plural(m[1], 'installment payment', 'installment payments') + ' recorded'],
          [/^เพิ่มวันหยุด "(.+)" สำเร็จ$/, m => 'Holiday "' + m[1] + '" added'],
          [/^🐷 หักเก็บเข้า "(.+)" (\S+)(?: เข้าเป้าหมาย "(.+?)"(?: \(เป้าหมายนับเฉพาะเงินบาท\))?)? เรียบร้อยแล้ว$/, m => '🐷 ' + m[2] + ' moved to "' + m[1] + '"' + (m[3] ? ' for goal "' + m[3] + '"' : '')],
          [/^🐷 บันทึกเงินเก็บ (\S+)(?: เข้าเป้าหมาย "(.+?)"(?: \(เป้าหมายนับเฉพาะเงินบาท\))?)? เรียบร้อยแล้ว$/, m => '🐷 ' + m[1] + ' saved' + (m[2] ? ' to goal "' + m[2] + '"' : '')],
          [/^ระบบตรวจพบคำสั่งออมเงิน: "(.+)" \((\S+)\) กรุณาเลือกบัญชีเงินเก็บปลายทางค่ะ$/, m => 'Savings "' + m[1] + '" (' + m[2] + '). Choose the savings account'],
          [/^ออม (\S+) เข้าเป้าหมายไหน\? \(ครั้งหน้าพิมพ์ชื่อเป้าหมายตามได้เลย เช่น "(.+)"\)$/, m => 'Save ' + m[1] + ' to which goal? (Next time type the goal name, e.g. "' + m[2] + '")'],
          [/^📦 แตกบันทึกสำเร็จทั้งหมด (\d+) รายการเรียบร้อยแล้ว(?: \(ข้าม (\d+) บรรทัดที่ไม่มีจำนวนเงิน\))?$/, m => '📦 ' + plural(m[1], 'entry', 'entries') + ' saved' + (m[2] ? ' (' + plural(m[2], 'line', 'lines') + ' without an amount skipped)' : '')],
          [/^โอนข้ามสกุลเงิน \((\S+) → (\S+)\) ยังไม่รองรับ.*$/, m => 'Transfers between currencies (' + m[1] + ' → ' + m[2] + ') are not supported. Record an expense from one wallet and an income to the other'],
          [/^บันทึก "(.+)" \((\S+)\) เรียบร้อย$/, m => '"' + q(m[1]) + '" (' + m[2] + ') saved'],
          [/^นับ "(.+)" ในงบไลฟ์สไตล์แล้ว$/, m => '"' + q(m[1]) + '" now counts toward the lifestyle budget'],
          [/^ไม่นับ "(.+)" ในงบไลฟ์สไตล์แล้ว$/, m => '"' + q(m[1]) + '" no longer counts toward the lifestyle budget'],
          [/^ลบไม่ได้: กระเป๋านี้มี (\d+) รายการ$/, m => 'Cannot delete: this wallet has ' + plural(m[1], 'entry', 'entries')],
          [/^สกุลเงิน ([A-Z]{3}) ยังไม่ได้เปิดใช้ เพิ่มได้ที่ ตั้งค่า → สกุลเงิน$/, m => m[1] + ' is not switched on. Add it in Settings → Currencies'],
          [/^ลบ ([A-Z]{3}) ไม่ได้: ยังใช้อยู่ (\d+) รายการ และ (\d+) กระเป๋า$/, m => 'Cannot delete ' + m[1] + ': used in ' + plural(m[2], 'entry', 'entries') + ' and ' + plural(m[3], 'wallet', 'wallets')],
          [/^ลบสกุลเงิน ([A-Z]{3}) แล้ว$/, m => m[1] + ' removed'],
          [/^ไม่รู้จักรหัสสกุลเงิน ([A-Z]{3})$/, m => 'Unknown currency code ' + m[1]],
          [/^([A-Z]{3}) เปิดใช้อยู่แล้ว$/, m => m[1] + ' is already on'],
          [/^เพิ่ม ([A-Z]{3}) แล้ว พิมพ์ได้ เช่น "(.+)"$/, m => m[1] + ' added. Type e.g. "' + m[2] + '"'],
          [/^ลบข้อมูลเก่ากว่า (\d) ปีแล้ว ([\d,]+) รายการ$/, m => 'Deleted ' + plural(m[2], 'entry', 'entries') + ' older than ' + m[1] + ' years'],
          [/^กู้คืนข้อมูลสำเร็จ ([\d,]+) รายการ$/, m => 'Restored ' + plural(m[1], 'entry', 'entries')],
          [/^บันทึกแล้ว และจำไว้ว่า "(.+)" อยู่ในหมวดนี้$/, m => 'Saved. "' + m[1] + '" will go to this category from now on'],
          [/^ลงเงินเดือนรอบนี้แล้ว รอบถัดไปลงได้วันที่ (\S+ \S+ \S+|\S+) .*$/, m => "This cycle's salary is already entered. Next one from " + m[1] + ' (fix a wrong amount in History; type other income on Home, e.g. "โบนัส +5000")'],
          [/^💰 บันทึกเงินเดือนรอบนี้ (\S+) เรียบร้อยแล้ว$/, m => '💰 Salary ' + m[1] + ' saved'],
          [/^จดบิลรายเดือนอัตโนมัติสำเร็จ (\d+) รายการ$/, m => plural(m[1], 'monthly bill', 'monthly bills') + ' recorded'],
          [/^ขนาดตัวอักษร: (\S+)$/, m => 'Text size: ' + q(m[1])],
          [/^และอีก (\d+) เป้าหมาย$/, m => 'and ' + plural(m[1], 'more goal', 'more goals')],
          [/^(.+) \(ใช้ตั้ง PIN ใหม่ถ้าลืม\)$/, m => q(m[1]) + ' (used if you forget the PIN)'],
          [/^บันทึกชื่อแล้ว สวัสดี(.+)$/, m => 'Name saved. Hello, ' + noKhun(m[1])],
          [/^เกินงบวันนี้แล้ว \(ใช้ (\S+) จาก (\S+)\)(?: พรุ่งนี้เหลือวันละ (\S+))?$/, m => "Over today's budget (" + m[1] + ' of ' + m[2] + ')' + (m[3] ? '. Tomorrow ' + m[3] + ' a day' : '')],
          [/^ใช้ไป (\d+)% ของงบวันนี้ เหลืออีก (\S+)$/, m => m[1] + "% of today's budget used, " + m[2] + ' left'],
          [/^แสดงปีเป็น \S+ แล้ว • (.+)$/, m => 'Year style changed • ' + m[1]]
        );
        Object.assign(W, {
          '💡 พิมพ์ชื่อเป้าหมาย + จำนวนเงิน เช่น': '💡 Type the goal name + an amount, e.g.', 'ไม่บังคับ ชื่อเป้าหมายใช้ได้อยู่แล้ว': 'Optional. The goal name already works',
          '💡 แอปจดค่าผ่อนให้เองทุกเดือน ไม่นับในงบไลฟ์สไตล์': '💡 The app records each payment every month; not in the lifestyle budget',
          '🕘 ใช้บ่อย': '🕘 Frequent', 'ธีม': 'Theme', 'สว่าง': 'Light', 'มืด': 'Dark', 'ตามเครื่อง': 'Device',
          'ธีมสว่าง': 'Light theme', 'ธีมมืด': 'Dark theme', 'ธีมตามเครื่อง': 'Device theme',
          'เปิดโหมดมืดแล้ว': 'Dark mode on', 'เปิดโหมดสว่างแล้ว': 'Light mode on', 'ธีมเปลี่ยนตามเครื่องแล้ว': 'Theme follows your phone'
        });
        // ----- round 31: shorter English (these win over the longer rules above) -----
        R.unshift(
          [/^งบวันนี้ = งบไลฟ์สไตล์ที่เหลือตอนเริ่มวัน (\S+) ÷ (\d+) วันที่เหลือในรอบ \(รวมวันนี้\)$/, m => "Today's budget = " + m[1] + ' left ÷ ' + plural(m[2], 'day', 'days')],
          [/^คงเหลือใช้ได้อีก (\S+)(?: \(ไม่รวมสกุลเงินอื่น ([\d,]+) รายการ\))?$/, m => m[1] + ' left' + (m[2] ? ' (excl. ' + ent(m[2]) + ' in other currencies)' : '')],
          [/^เกินงบประมาณ (\S+)(?: \(ไม่รวมสกุลเงินอื่น ([\d,]+) รายการ\))?$/, m => 'Over by ' + m[1] + (m[2] ? ' (excl. ' + ent(m[2]) + ' in other currencies)' : '')],
          [/^หากกันงบไลฟ์สไตล์ไว้เต็มจำนวน \((\S+)\) จะเหลือเงินนิ่งๆ (\S+)$/, m => 'With the full lifestyle budget (' + m[1] + '): ' + m[2] + ' left'],
          [/^(วันนี้เงินเดือนออก )?รอบวันที่ (.+) อย่าลืมบันทึกเงินเดือนรอบนี้ เพื่อให้สรุปยอดถูกต้อง$/, m => (m[1] ? 'Payday! ' : '') + 'Enter your salary for the cycle from ' + m[2]],
          [/^ผ่านไป (\d+)% ของรอบ แต่ใช้งบไปแล้ว (\d+)% \(([^)]+)\)(?: ถ้าใช้ในอัตรานี้ต่อไป คาดว่าจะใช้ถึง (\S+) ก่อนสิ้นรอบ)?$/, m => m[1] + '% of cycle gone, ' + m[2] + '% of budget used (' + m[3] + ')' + (m[4] ? '. At this pace: ' + m[4] : '')],
          [/^มี ([\d,]+) รายการอยู่ในเครื่องนี้ที่เดียว ถ้าเปลี่ยนเครื่องหรือแอปถูกลบ ข้อมูลจะหาย$/, m => ent(m[1]) + ' only on this phone. Back up to keep them safe'],
          [/^ลงเงินเดือนรอบนี้แล้ว รอบถัดไปลงได้วันที่ (\S+ \S+ \S+|\S+) .*$/, m => 'Salary already entered. Next from ' + m[1]],
          [/^ผ่านไปครึ่งรอบแล้ว ยังไม่มีรายการออมเงินสำหรับ (.+) พิมพ์ "(.+)" ที่หน้าบันทึกเพื่อเริ่มได้เลย$/, m => 'No savings yet for ' + m[1] + '. Type "' + m[2] + '" on Home'],
          [/^โอนข้ามสกุลเงิน \((\S+) → (\S+)\) ยังไม่รองรับ.*$/, m => "Can't transfer " + m[1] + ' → ' + m[2] + '. Record an expense and an income instead']
        );
        Object.assign(W, {
          "โหมดง่าย: ซ่อนหมวดที่ไม่ค่อยใช้ไว้ (หมวดหมู่ สกุลเงิน) ปิดโหมดง่ายได้ที่ \"การแสดงผล\"": "Simple mode hides categories and currencies. Turn it off in \"Display\".",
          "🏛️ เลื่อนเป็นวันทำการก่อนหน้า หากตรงกับวันหยุด ธปท. หรือเสาร์-อาทิตย์": "🏛️ Move to the previous working day on holidays and weekends",
          "ใช้แบบช่วงวันที่ จึงไม่เลื่อนตามวันหยุด": "Custom dates: holidays do not move the cycle",
          "หากปิด จะแสดงตัวอย่างสั้น ๆ ใต้ช่องแชทแทน": "When off, examples show under the input",
          "✅ เปิดใช้ PIN อยู่ แอปจะขอ PIN ทุกครั้งที่เปิด": "✅ PIN on. Asked every time the app opens",
          "⚠️ PIN ที่ใช้อยู่เป็นแบบเก่า 4 หลัก ใส่ PIN เดิมแล้วตั้ง PIN ใหม่ 6 หลักด้านล่าง": "⚠️ Old 4-digit PIN. Enter it, then set a new 6-digit PIN below",
          "ไม่ได้ใช้งาน 3 นาที (หรือออกจากแอปนานกว่านั้น)": "After 3 min idle",
          "ไม่ได้ใช้งาน 5 นาที (หรือออกจากแอปนานกว่านั้น)": "After 5 min idle",
          "🔐 เก็บแบบเข้ารหัส ไม่มีใครเปิดดูได้ • ติดไปกับข้อมูลที่สำรองไว้ด้วย": "🔐 Encrypted • included in backups",
          "ซ่อนตัวเลือกขั้นสูง เหลือแค่ช่องพิมพ์กับปุ่มลัด": "Hide advanced options",
          "กดสำรองแล้วเลือก \"บันทึกไปยังไฟล์\" เก็บไว้ใน iCloud หรือในเครื่อง": "Tap Back up, then \"Save to Files\"",
          "แอปไม่ลบเอง • เงินออมของเป้าหมายที่ยังไม่ครบจะเก็บไว้": "Never deleted automatically • unfinished goal savings stay",
          "ใส่เลขบัตรประชาชน 4 ตัวท้ายและวันเกิดที่ตั้งไว้ แล้วตั้ง PIN ใหม่ ข้อมูลในแอปไม่หาย": "Enter your ID last 4 digits and birthday, then set a new PIN. Your data stays.",
          "ถ้าเคยสำรองไว้ กดกู้คืนได้เลย ถ้าเริ่มใหม่ กดปิดได้": "Restore a backup, or close this to start fresh.",
          "ตั้งงบในหน้าตั้งค่า เพื่อดูว่าเหลือใช้ได้วันละเท่าไร": "Set a budget in Settings to see your daily limit",
          "✍️ วันนี้ยังไม่ได้บันทึกรายการ พิมพ์ในช่องด้านล่างได้เลย": "✍️ Nothing yet today. Type below to add",
          "🎨 กระเป๋าคุมงบไลฟ์สไตล์ (ไม่รวมบิล)": "🎨 Lifestyle budget",
          "🏦 เงินเดือนคงเหลือสุทธิ (หลังหักทุกอย่าง)": "🏦 Salary left",
          "ข้อความจะขึ้นเมื่อเปิดแอปเท่านั้น และแต่ละเรื่องขึ้นครั้งเดียวต่อรอบ": "Shown when you open the app, once per cycle",
          "ปิดเพื่อแสดงหมวดหมู่ สกุลเงิน และตัวเลือกขั้นสูง": "Turn off to show categories, currencies and advanced options",
          // round 34: empty lists and leftovers
          'ยังไม่มีปุ่มลัด กด "ตั้งค่า" เพื่อเพิ่มรายการที่ใช้บ่อย': 'No quick-add buttons yet. Add them in "Settings"',
          'ยังไม่มีรายการผ่อน เพิ่มได้ด้านล่าง': 'No installments yet. Add one below',
          'ยังไม่มีเป้าหมาย เพิ่มได้ด้านล่าง เช่น "ไปญี่ปุ่น" 30,000 บาท': 'No goals yet. Add one below, e.g. "Trip to Japan" 30,000 THB',
          'ยังไม่มีการเพิ่มวันหยุดพิเศษ กำหนดเองด้านล่างได้ทันที': 'No holidays of your own yet. Add one below',
          'เปิดล็อก PIN จากไฟล์แล้ว': 'PIN lock restored from the file',
          'มีเวอร์ชันใหม่ของแอป': 'A new version is ready', 'อัปเดต': 'Update', 'ซ่อนยอดเงินทั้งแอป': 'Hide all amounts', 'แสดงยอดเงิน': 'Show amounts',
          'แตะเพื่อปิด': 'Tap to close', 'ปิดข้อความ': 'Close message', 'สั่นเมื่อกด PIN': 'Vibrate on PIN keys',
          'แตะปุ่ม PIN แล้วเครื่องสั่นเบา ๆ (iPhone iOS 18 ขึ้นไป และ Android)': 'A light tap on each PIN key (iPhone with iOS 18+, and Android)',
          'ยังไม่มีรายการ': 'None yet', 'ทำรายการสำเร็จ': 'Done', '"ญี่ปุ่น 500"': '"Japan 500"', 'ลบบัญชี': 'Delete account', 'บัญชีหลัก': 'Main account',
          "ไม่ต้องเตือนเรื่องนี้อีก": "Don't remind me",
          "คุณอ่านข้อความทั้งหมดเรียบร้อยแล้ว": "You're all caught up",
          "ทุกช่องเว้นว่างได้ และแก้ภายหลังได้ที่หน้าตั้งค่า (ถ้าวันเงินเดือนออกตรงวันหยุด ระบบเลื่อนเป็นวันทำการก่อนหน้าให้)": "All optional. Change them later in Settings.",
          "ข้อมูลเก็บในเครื่องทันทีที่บันทึก และแอปจะเตือนเมื่อถึงเวลาสำรองข้อมูล": "Saved on this phone instantly. The app reminds you to back up",
          "แตะเพื่อดูรายการ แล้วแก้หมวดทีละรายการ แอปจะจำคำนั้นไว้ให้ครั้งต่อไป": "Set their category; the app learns the word",
          "แอปยังใช้ข้อมูลที่เก็บไว้ได้ ตรวจสอบอินเทอร์เน็ต หรือกดซิงก์ด้วยตัวเอง": "Using saved data. Check the internet or sync again",
          "รายการออมที่บันทึกไว้ยังอยู่ในหมวดเงินออม แต่ไม่ผูกกับเป้าหมายนี้อีก": "Saved entries stay in Savings, unlinked from this goal",
          "เมื่อลบแล้วจะกู้คืนไม่ได้ ถ้าไม่มีไฟล์สำรองไว้": "Once deleted, it cannot be brought back unless you have a backup file",
          "🎯 เป้าหมายออม รายการผ่อน และบิลรายเดือน ย้ายไปแท็บ \"วางแผน\" แล้ว": "🎯 Goals, installments and bills are now in \"Plan\"",
          "โอนข้ามสกุลเงินยังไม่รองรับ เลือกกระเป๋าปลายทางที่ใช้สกุลเงินเดียวกัน": "Can't transfer between currencies. Pick a wallet with the same currency",
          "ปิดการเตือนเรื่องนี้แล้ว เปิดใหม่ได้ที่ ตั้งค่า > จำเนียรบอก": "Alert off. Turn it on again in Settings → Alerts",
          "ตั้ง PIN แล้ว ถ้าลืม ใช้เลขบัตร 4 ตัวท้าย + วันเกิดตั้งใหม่ได้ที่หน้าล็อก": "PIN set. Forgot it? Use your ID last 4 + birthday",
          "บันทึกในเครื่องไม่สำเร็จ (พื้นที่เต็ม) กรุณาสำรองข้อมูลตอนนี้": "Storage full. Back up now",
          "โอนเงินบันทึกได้ทีละรายการ กรุณาส่งทีละบรรทัด": "One transfer per line, please",
          "ล้างข้อมูลและ PIN แล้ว กู้คืนจากไฟล์สำรอง (.json) ได้ที่หน้าต้อนรับ": "Data and PIN cleared. Restore a backup on the welcome screen"
        });
        // ----- round 39: merge restore, backup card, install help -----
        Object.assign(W, {
          '📲 ติดตั้งเป็นแอป 3 ขั้น': '📲 Install as an app in 3 steps', 'ซ่อน': 'Hide',
          '1. แตะปุ่มแชร์': '1. Tap the Share button', 'ที่แถบล่างของ Safari': 'at the bottom of Safari',
          '2. เลื่อนลงแล้วแตะ': '2. Scroll down and tap', '"เพิ่มไปยังหน้าจอโฮม"': '"Add to Home Screen"', '3. แตะ': '3. Tap', '"เพิ่ม"': '"Add"',
          'แล้วเปิด JamNian จากไอคอนบนหน้าจอโฮม': ', then open JamNian from its icon on the home screen', 'ใช้ได้แม้ไม่มีอินเทอร์เน็ต และเปิดเต็มจอเหมือนแอปทั่วไป': 'Works without internet and opens full screen like any app',
          'ตอนนี้เปิดอยู่ในแอปอื่น (เช่น LINE) ซึ่งติดตั้งไม่ได้ แตะ': 'This page is open inside another app (e.g. LINE), which cannot install it. Tap',
          'มุมบนแล้วเลือก': 'at the top and choose', '"เปิดใน Safari"': '"Open in Safari"', 'หรือคัดลอกลิงก์ไปวางใน Safari': 'or copy the link into Safari', '📋 คัดลอกลิงก์': '📋 Copy link',
          'คัดลอกลิงก์แล้ว เปิด Safari แล้ววางในช่องที่อยู่': 'Link copied. Open Safari and paste it in the address bar',
          'เมื่อสักครู่': 'just now', 'สำรอง': 'Back up',
          '💾 ยังไม่เคยสำรองข้อมูล': '💾 Never backed up', 'แตะสำรองเก็บไว้ปลอดภัย': 'tap Back up to keep it safe',
          'กู้คืนข้อมูลแบบไหน?': 'How do you want to restore?', '✅ รวมกับข้อมูลในเครื่อง (แนะนำ)': '✅ Combine with the data on this phone (recommended)',
          'รายการเดิมอยู่ครบ เพิ่มเฉพาะรายการที่ยังไม่มี ไม่ซ้ำกัน': 'Your entries stay. Only missing ones are added, no duplicates',
          'แทนที่ทั้งหมดด้วยข้อมูลในไฟล์': 'Replace everything with the backup',
          'วันนี้คุณสำรองข้อมูลแล้วหรือยัง?': 'Have you backed up today?', 'ยังไม่เคยสำรองข้อมูล': 'Never backed up',
          'สำรองล่าสุด เมื่อวาน': 'Last backup yesterday', 'การกู้คืนข้อมูล': 'a restore',
          'จดครบ 5 รายการแล้ว สำรองเก็บไว้กันข้อมูลหาย: แตะสำรอง → "บันทึกไปยังไฟล์" → iCloud Drive': '5 entries so far. Back up so nothing is lost: tap Back up → "Save to Files" → iCloud Drive'
        });
        // ----- 1.51: install card (Safari data-loss warning, Android steps) -----
        Object.assign(W, {
          '⚠️ ถ้าใช้ใน Safari โดยไม่เพิ่มลงหน้าจอโฮม แล้วไม่ได้เปิดแอป 7 วัน Safari อาจลบข้อมูลทั้งหมดทิ้ง': '⚠️ If you use it in Safari without adding it to the Home Screen and do not open it for 7 days, Safari may delete all the data',
          '1. แตะ': '1. Tap', 'มุมขวาบนของ Chrome': 'at the top right of Chrome', '2. แตะ': '2. Tap', '"ติดตั้งแอป"': '"Install app"', 'หรือ': 'or',
          '"เพิ่มลงในหน้าจอหลัก"': '"Add to Home screen"', '3. เปิด JamNian จากไอคอนบนหน้าจอ': '3. Open JamNian from its icon on the home screen'
        });
        // ----- 1.52: data encrypted with the PIN -----
        Object.assign(W, {
          'เข้ารหัสแล้ว': 'encrypted',
          'ยังไม่ได้ตั้ง PIN • ตั้งแล้วข้อมูลในเครื่องจะถูกเข้ารหัสด้วย PIN': 'No PIN set • with a PIN, the data on this phone is encrypted',
          '✅ เปิดใช้ PIN อยู่ • ข้อมูลในเครื่องเข้ารหัสด้วย PIN': '✅ PIN is on • the data on this phone is encrypted with it',
          '🔐 เมื่อตั้ง PIN ข้อมูลในเครื่องและไฟล์สำรองจะถูกเข้ารหัสด้วย PIN': '🔐 With a PIN, the data on this phone and your backup files are encrypted with it.',
          'ถ้าลืม PIN จะเปิดข้อมูลไม่ได้': 'A forgotten PIN cannot be recovered:',
          'ต้องล้างข้อมูลแล้วกู้จากไฟล์สำรองที่ไม่ได้ล็อก หรือไฟล์ที่จำ PIN ได้': 'you must clear the data and restore an unlocked backup, or one whose PIN you remember',
          'ข้อมูลในเครื่องเข้ารหัสด้วย PIN จึงเปิดโดยไม่มี PIN ไม่ได้ วิธีเดียวคือ': 'The data on this phone is encrypted with the PIN and cannot be opened without it. The only way is to',
          'แล้วกู้คืนจากไฟล์สำรองที่หน้าต้อนรับ รายการที่ยังไม่ได้สำรองจะหายไป': 'then restore a backup file on the welcome screen. Entries not backed up will be lost.',
          'ไฟล์สำรองที่ทำตอนมี PIN ต้องใช้ PIN นั้นเปิด': 'A backup made while a PIN was on needs that PIN to open',
          'ไฟล์สำรองนี้ล็อกด้วย PIN': 'This backup is locked with a PIN', 'ใส่ PIN ที่ใช้อยู่ตอนสำรองไฟล์นี้': 'Enter the PIN that was in use when this backup was made',
          'เปิดไฟล์': 'Open file', 'สร้างไฟล์สำรองไม่สำเร็จ': 'Could not create the backup file', 'บันทึก PIN ไม่สำเร็จ': 'Could not save the PIN',
          'ตั้ง PIN แล้ว ข้อมูลในเครื่องเข้ารหัสด้วย PIN • ถ้าลืม PIN ต้องล้างข้อมูลแล้วกู้จากไฟล์สำรอง': 'PIN set. Your data is now encrypted with it • a forgotten PIN means clearing the data and restoring a backup',
          'ตั้ง PIN แล้ว': 'PIN set', 'ปิดการล็อกด้วย PIN แล้ว ข้อมูลในเครื่องไม่ได้เข้ารหัสแล้ว': 'PIN lock off. The data on this phone is no longer encrypted'
        });
        // ----- 1.55: categories as rows with a "ไลฟ์สไตล์" switch -----
        Object.assign(W, {
          '🎨 สวิตช์ "ไลฟ์สไตล์" เปิด = รายจ่ายหมวดนี้นับรวมในงบไลฟ์สไตล์ และในช่อง ไลฟ์สไตล์ ของเงินเดือนรอบนี้': '🎨 "Lifestyle" switch on = this category counts toward the lifestyle budget and the Lifestyle box of this pay cycle',
          'นับเป็นไลฟ์สไตล์': 'Counts as lifestyle', 'นับรวมในงบไลฟ์สไตล์ (ปิดสำหรับหมวดอย่างค่าเช่า หรือค่าเทอม)': 'Counts toward the lifestyle budget (switch off for things like rent or school fees)'
        });
        // ----- 1.56: choose a category for an unknown word -----
        Object.assign(W, {
          'เลือกหมวดหมู่': 'Choose a category', 'อื่นๆ ไว้ก่อน': 'Keep as Other',
          'แอปจะจำคำนี้ไว้ ครั้งหน้าใส่หมวดให้เอง': 'The app remembers this word and picks the category next time'
        });
        // ----- 1.58: Excel export -----
        Object.assign(W, {
          '📊 ส่งออก Excel': '📊 Export to Excel', 'ช่วงเวลา': 'Period', 'รายเดือน': 'Monthly', 'รายปี': 'Yearly',
          'รอบเงินเดือน': 'Pay cycle', 'กำหนดช่วง': 'Custom dates', 'เดือน': 'Month', 'ปี': 'Year', 'ตั้งแต่': 'From', 'ส่งออก': 'Export',
          'ในไฟล์มี 2 แผ่น: สรุป (ภาพรวม หมวดหมู่ รายเดือน) และรายการทั้งหมด': 'The file has 2 sheets: Summary (totals, categories, months) and all entries'
        });
        // ----- 1.57: security -----
        Object.assign(W, {
          '🔐 เก็บไฟล์สำรองไว้กับตัวเอง อย่าส่งให้คนอื่น': '🔐 Keep your backup files to yourself. Do not send them to anyone.'
        });
        // ----- 1.44: Settings → About -----
        Object.assign(W, {
          'เกี่ยวกับแอป': 'About', 'ผู้จัดทำ': 'Made by', 'เวอร์ชัน': 'Version',
          '📲 สแกนเพื่อดาวน์โหลดแอป': '📲 Scan to get the app', '📤 แชร์แอปให้เพื่อน': '📤 Share the app with friends',
          'ให้เพื่อนสแกน QR หรือส่งลิงก์ไป ข้อมูลของคุณไม่ได้ส่งไปด้วย': 'Friends can scan the QR or open the link. Your data is not shared.'
        });
        // ----- 1.45: Reports tab, lifestyle budget switch, shorter salary card -----
        Object.assign(W, {
          'รายงาน': 'Reports', '📋 รายการ': '📋 Entries', '📊 กราฟ': '📊 Charts',
          'จำกัดงบไลฟ์สไตล์': 'Limit lifestyle budget', 'จำกัดงบไลฟ์สไตล์ตามที่ตั้งไว้': 'Lifestyle spending is limited to your budget',
          'ไม่จำกัด: ใช้เงินเดือนที่เหลือหลังหักบิลและเงินออม': 'No limit: use the salary left after bills and savings',
          '💰 ใช้จากเงินเดือนทั้งหมด': '💰 Spending from the whole salary',
          'ลงเงินเดือนรอบนี้ หรือตั้งงบไลฟ์สไตล์ในหน้าตั้งค่าเพื่อเริ่มติดตาม': "Enter this cycle's salary, or set a lifestyle budget in Settings, to start tracking",
          'เงินเดือนรอบนี้หมดแล้ว (หักบิลและเงินออมแล้ว)': "This cycle's salary is used up (after bills and savings)",
          'ลงเงินเดือนรอบนี้ หรือตั้งงบในหน้าตั้งค่า เพื่อดูว่าเหลือใช้ได้วันละเท่าไร': "Enter this cycle's salary, or set a budget in Settings, to see your daily limit",
          'เงินเดือนรอบนี้': 'This pay cycle', 'แตะช่องเพื่อดูรายการ': 'Tap a box to see its entries',
          '💰 รายรับ': '💰 Income', '📅 บิลประจำ': '📅 Bills', '🐷 เงินออม': '🐷 Savings', '🎨 ไลฟ์สไตล์': '🎨 Lifestyle', '🏦 เงินเหลือ': '🏦 Salary left',
          '✕ ดูทั้งหมด': '✕ Show all'
        });
        // ----- 1.49 -----
        Object.assign(W, {
          'ลบปุ่มลัดนี้ใช่หรือไม่?': 'Delete this quick-add button?', 'รายการที่บันทึกด้วยปุ่มนี้แล้วยังอยู่ครบ': 'Entries already saved with it stay', 'ลบปุ่มลัด': 'Delete button'
        });
        // ----- 1.47: welcome screen (name required, lifestyle budget switch) -----
        Object.assign(W, {
          'ใส่ชื่อของคุณก่อน': 'Type your name first', '🎨 จำกัดงบไลฟ์สไตล์': '🎨 Limit lifestyle budget',
          'งบไลฟ์สไตล์ต่อรอบ (บาท)': 'Lifestyle budget per cycle (THB)', 'เปิด "จำกัดงบไลฟ์สไตล์" ก่อน': 'Switch on "Limit lifestyle budget" first'
        });
        // ----- 1.47: receipts -----
        Object.assign(W, {
          '🧾 อ่านบิล / ใบเสร็จ': '🧾 Read a receipt', '📷 ถ่ายรูปบิล': '📷 Take a photo', '🖼️ เลือกรูป': '🖼️ Choose a photo',
          'แอปอ่านรูปในเครื่อง ไม่ส่งรูปไปที่ไหน • ครั้งแรกต้องใช้เน็ตโหลดตัวอ่าน': 'Read on your phone, the photo is not sent anywhere • the first time needs internet',
          '📋 หรือวางข้อความจากบิล': '📋 Or paste text from the receipt',
          'ใช้ Live Text (iPhone) หรือ Google Lens คัดลอกข้อความจากรูปบิล แล้ววางที่นี่': 'Copy the text from a receipt photo with Live Text (iPhone) or Google Lens, then paste it here',
          'วางข้อความจากบิลที่นี่': 'Paste the receipt text here', '📋 วาง': '📋 Paste', 'อ่านข้อความ': 'Read text',
          'แอปอ่านตัวเลขจากรูปบิลในเครื่อง ไม่ส่งรูปไปที่ไหน • ครั้งแรกต้องใช้เน็ตโหลดตัวอ่าน': 'Numbers are read on your phone, the photo is not sent anywhere • the first time needs internet',
          '💡 ถ่ายให้เห็นบรรทัด "รวม" ชัด ๆ วางบิลบนพื้นเรียบ มีแสงพอ': '💡 Make the "Total" line sharp: lay the receipt flat, in good light',
          'ชื่อรายการ': 'Item', 'เช่น ข้าวกล่อง, ของใช้ในบ้าน': 'e.g. lunch box, household items',
          'ร้าน / รายการ': 'Shop / item', 'จำนวนเงิน': 'Amount', 'วันที่': 'Date', 'หมวดหมู่': 'Category',
          '⚠️ ตรวจตัวเลขก่อนบันทึก แอปอาจอ่านผิดได้': '⚠️ Check the numbers before saving: the app can misread', 'ย้อนกลับ': 'Back', '💾 บันทึกรายจ่าย': '💾 Save expense'
        });
        // ----- 1.47: one standard for the Plan lists (edit / delete with a confirm) -----
        Object.assign(W, {
          '✏️ แก้ไข': '✏️ Edit', '🗑️ ลบ': '🗑️ Delete', '+ เพิ่มเป้าหมาย': '+ Add goal',
          'แก้ไขบิลรายเดือน': 'Edit monthly bill', 'แก้ไขรายการผ่อน': 'Edit installment',
          '💡 แอปจดบิลให้เองทุกเดือนตามวันที่ตั้งไว้': '💡 The app records each bill every month on its day',
          // 2.0: monthly income and budget per category
          '💡 แอปจดบิลและรายรับประจำให้เองทุกเดือนตามวันที่ตั้งไว้': '💡 The app records each bill and regular income every month on its day',
          'บิลและรายรับประจำเดือน': 'Monthly bills & income', '📅 รายจ่าย (บิล)': '📅 Expense (bill)', '💵 รายรับประจำ': '💵 Monthly income',
          'ชื่อรายรับประจำ': 'Income name', 'เข้าบัญชี': 'Paid into', 'เข้าทุกวันที่ (1-31)': 'Paid on day (1-31)',
          '+ เพิ่มรายรับประจำ': '+ Add monthly income', 'แก้ไขรายรับประจำ': 'Edit monthly income', 'เช่น ค่าเช่าห้อง, เงินพิเศษ': 'e.g. rent, side income',
          '🎯 งบรายหมวด (รอบนี้)': '🎯 Category budgets (this cycle)', 'งบรายหมวดใกล้หมดหรือเกินงบ': 'Category budget nearly used or over',
          'ยังไม่มีบิลรายเดือน เพิ่มได้ด้านล่าง เช่น ค่าเน็ต': 'No monthly bills yet. Add one below, e.g. internet',
          'ลบบิลรายเดือนนี้ใช่หรือไม่?': 'Delete this monthly bill?', 'แอปจะหยุดจดบิลนี้ตั้งแต่เดือนหน้า': 'The app stops recording this bill from next month',
          'บิลที่จดไปแล้วยังอยู่ในหน้ารายงาน': 'Bills already recorded stay in Reports', 'ลบบิล': 'Delete bill',
          'ใส่ชื่อบิลก่อน เช่น ค่าเน็ต': 'Type the bill name first, e.g. internet', 'ใส่จำนวนเงินของบิล': 'Type the bill amount',
          'แก้ไขบิลแล้ว': 'Bill updated', 'แก้ไขรายการผ่อนแล้ว': 'Installment updated',
          'ลบออกจากรายการที่ผ่อนจบแล้วใช่หรือไม่?': 'Remove from finished installments?', 'งวดที่จดไปแล้วยังอยู่ในหน้ารายงาน': 'Installments already recorded stay in Reports'
        });
        R.unshift(
          [/^แก้ไขบิล (.+)$/, m => 'Edit bill ' + m[1]], [/^ลบบิล (.+)$/, m => 'Delete bill ' + m[1]],
          [/^แก้ไขรายการผ่อน (.+)$/, m => 'Edit installment ' + m[1]], [/^ลบรายการผ่อน (.+)$/, m => 'Delete installment ' + m[1]], [/^จ่ายค่าผ่อน (.+)$/, m => 'Pay installment ' + m[1]]
        );
        // ----- 1.46: lifestyle budget switch in Settings, "money left" on the home card -----
        Object.assign(W, {
          '💰 เงินเหลือใช้รอบนี้': '💰 Money left this cycle', 'ไม่จำกัดงบไลฟ์สไตล์': 'No lifestyle budget limit',
          'เปิด "จำกัดงบไลฟ์สไตล์" ก่อน จึงจะใส่งบไลฟ์สไตล์ได้': 'Switch on "Limit lifestyle budget" to type a budget'
        });
        R.unshift(
          [/^ใช้ไลฟ์สไตล์ไป (\S+) จาก (\S+) \(หลังหักบิลและเงินออม\)$/, m => 'Lifestyle spent ' + m[1] + ' of ' + m[2] + ' (after bills and savings)']
        );
        R.unshift(
          [/^(\d+) นาทีที่แล้ว$/, m => plural(m[1], 'minute', 'minutes') + ' ago'],
          [/^(\d+) ชั่วโมงที่แล้ว$/, m => plural(m[1], 'hour', 'hours') + ' ago'],
          [/^(\d+) วันที่แล้ว$/, m => plural(m[1], 'day', 'days') + ' ago'],
          [/^มีรายการใหม่ ([\d,]+) รายการ$/, m => plural(m[1], 'new entry', 'new entries')],
          [/^💾 สำรองล่าสุด วันนี้$/, () => '💾 Last backup today'],
          [/^สำรองล่าสุด (\d+) วันก่อน$/, m => 'Last backup ' + plural(m[1], 'day', 'days') + ' ago'],
          [/^💾 สำรองล่าสุด (\d+) วันก่อน$/, m => '💾 Last backup ' + plural(m[1], 'day', 'days') + ' ago'],
          [/^ในไฟล์มี ([\d,]+) รายการ$/, m => 'Backup: ' + ent(m[1])],
          [/^ในเครื่องนี้มี ([\d,]+) รายการ$/, m => 'This phone: ' + ent(m[1])],
          [/^รวมข้อมูลแล้ว เพิ่ม ([\d,]+) รายการ$/, m => 'Combined: ' + ent(m[1]) + ' added'],
          [/^รวม ([\d,]+) รายการ$/, m => ent(m[1]) + ' in total']
        );
        // ----- 1.65: automatic daily holiday sync, holiday list, categories on one line -----
        Object.assign(W, {
          '🔄 ซิงก์ตอนนี้': '🔄 Sync now',
          '🗓️ วันหยุดสำหรับวางแผน (ธปท. และที่เพิ่มเอง)': '🗓️ Holidays for planning (bank + yours)',
          '🗓 วันหยุดสำหรับวางแผน (ธปท. และที่เพิ่มเอง)': '🗓 Holidays for planning (bank + yours)'
        });
        // ----- 1.70: notes and names the app writes itself are shown in English (the saved text stays Thai) -----
        const TH_SHORT_MON = { 'ม.ค.': 'Jan', 'ก.พ.': 'Feb', 'มี.ค.': 'Mar', 'เม.ย.': 'Apr', 'พ.ค.': 'May', 'มิ.ย.': 'Jun', 'ก.ค.': 'Jul', 'ส.ค.': 'Aug', 'ก.ย.': 'Sep', 'ต.ค.': 'Oct', 'พ.ย.': 'Nov', 'ธ.ค.': 'Dec' };
        const shortDateEn = s => String(s).replace(/(ม\.ค\.|ก\.พ\.|มี\.ค\.|เม\.ย\.|พ\.ค\.|มิ\.ย\.|ก\.ค\.|ส\.ค\.|ก\.ย\.|ต\.ค\.|พ\.ย\.|ธ\.ค\.)/g, x => TH_SHORT_MON[x]);
        R.push(
          [/^\[ผ่อน\] (.+) งวด (\d+)\/(\d+)$/, m => `[Installment] ${m[1]} payment ${m[2]}/${m[3]}`],
          [/^\[ผ่อน\] (.+) โปะปิดยอด \(งวด (.+)\)$/, m => `[Installment] ${m[1]} paid off (payments ${m[2]})`],
          [/^\[ผ่อน\] (.+) จ่ายเอง (.+)$/, m => `[Installment] ${m[1]} extra payment ${m[2]}`],
          [/^\[บิลรายเดือน\] (.+)$/, m => `[Monthly bill] ${m[1]}`],
          [/^\[รายรับประจำ\] (.+)$/, m => `[Monthly income] ${m[1]}`],
          [/^💰 เงินเดือนเข้าบัญชีหลัก \[รอบ (.+)\]$/, m => `💰 Salary to the main account [cycle ${shortDateEn(m[1])}]`],
          [/^💰 เงินเดือนเข้าบัญชีหลัก$/, () => '💰 Salary to the main account'],
          [/^🐷 หักเก็บเข้า (.+)$/, m => `🐷 Saved to ${WALLET_NAMES_EN[m[1]] || m[1]}`],
          [/^แก้ไขรายการ (.+)$/, m => 'Edit entry ' + m[1]],
          [/^ทั้งรอบใช้ได้อีก (\S+)(?: \(ไม่รวมสกุลเงินอื่น ([\d,]+) รายการ\))?$/, m => 'Left this cycle ' + m[1] + (m[2] ? ' (excl. ' + ent(m[2]) + ' in other currencies)' : '')],
          [/^จะลบรายการ ([\d,]+) รายการ$/, m => ent(m[1]) + ' will be deleted']
        );
        Object.assign(W, {
          'หักเก็บเงิน': 'Saved', '🐷 หักเก็บเงิน': '🐷 Saved', 'บัญชีหลัก': 'Main account',
          '👆 แตะชื่อหมวดเพื่อดูชื่อเต็ม': '👆 Tap a name to see it in full',
          'ลบกระเป๋าเงินนี้ใช่หรือไม่?': 'Delete this wallet?', 'ลบกระเป๋า': 'Delete wallet', 'ลบบัญชี': 'Delete wallet',
          'ยังไม่มีรายการในกระเป๋านี้ ลบแล้วสร้างใหม่ได้ทุกเมื่อ': 'It has no entries. You can add it again any time',
          'บิลรายเดือนที่ตัดจากกระเป๋านี้จะย้ายไปตัดจาก': 'Monthly bills from this wallet will be paid from',
          'ใช้ PIN ของไฟล์สำรองนี้เปิดแอป': 'Use this backup\'s PIN to open the app', 'ไปหน้าสำรองข้อมูล': 'Open Backup',
          'ลองใส่ PIN ใหม่ได้แล้ว': 'You can try the PIN again',
          'ยังไม่ลงเงินเดือนรอบนี้': 'No salary entered this cycle yet'
        });
        // ----- 1.80: time of day -----
        Object.assign(W, {
          'เวลา': 'Time', 'ไม่ระบุ': 'Not set', 'ช่วงไหนของวัน (ไม่บังคับ)': 'Time of day (optional)',
          'ดูบิลรายเดือน': 'See monthly bills', // 1.82: the bill alert's button
          'คู่มือการใช้งาน': 'User manual', 'วิธีใช้ทุกเมนูอย่างละเอียด': 'How to use every part of the app', '‹ กลับ': '‹ Back',
          '📖 คู่มือการใช้งาน': '📖 User manual', 'ขึ้นบนสุด': 'Back to top',
          '🌄 เช้า': '🌄 Morning', '☀️ เที่ยง': '☀️ Noon', '🌃 เย็น–ค่ำ': '🌃 Evening–Night'
        });
        // ----- 2.0: wallets (rename / default), the salary wallet, holiday reminders -----
        Object.assign(W, {
          'เงินเดือนเข้ากระเป๋า': 'Salary goes to', 'เตือนก่อนวันหยุด': 'Before a holiday',
          // 2.0: credit cards and the money-style questions
          'บัตรเครดิตใกล้ครบกำหนดชำระ': 'Credit card payment due', '💳 บัตรเครดิต': '💳 Credit card'
        });
        R.unshift([/^เวลา: (.+) → (.+)$/, m => 'Time: ' + q(m[1]) + ' → ' + q(m[2])]);
        i18nCache = { W, R };
        return i18nCache;
      }

      // English for one piece of Thai text, or null when there is none
      function trPiece(t) {
        const tables = i18nTables();
        if (Object.prototype.hasOwnProperty.call(tables.W, t)) return tables.W[t];
        for (let i = 0; i < tables.R.length; i++) {
          const m = t.match(tables.R[i][0]);
          if (m) return tables.R[i][1](m);
        }
        return null;
      }

      var i18nMemo = new Map();
      function trText(raw) {
        const t = String(raw).replace(/\s+/g, ' ').trim();
        if (!t || !/[ก-๛]/.test(t)) return null;
        if (i18nMemo.has(t)) { const c = i18nMemo.get(t); return c === null ? null : (String(raw).match(/^\s*/)[0]) + c + (String(raw).match(/\s*$/)[0]); }
        if (i18nMemo.size > 4000) i18nMemo.clear();
        const out = trTextRaw(t);
        i18nMemo.set(t, out);
        return out === null ? null : (String(raw).match(/^\s*/)[0]) + out + (String(raw).match(/\s*$/)[0]);
      }
      function trUserText(raw) {
        const t = String(raw).replace(/\s+/g, ' ').trim();
        if (!t || !/[ก-๛]/.test(t)) return null;
        const tables = i18nTables();
        // a whole known note, or one of the app's own note forms (they start with a mark: [บิลรายเดือน], 💰, 🔁 …)
        const out = Object.prototype.hasOwnProperty.call(tables.W, t) ? tables.W[t] : (/^(\[|💰|🔁|🐷|🔄|💳|📅)/.test(t) ? trPiece(t) : null);
        return out === null ? null : (String(raw).match(/^\s*/)[0]) + out + (String(raw).match(/\s*$/)[0]);
      }
      function trTextRaw(t) {
        const tables = i18nTables();
        let r = Object.prototype.hasOwnProperty.call(tables.W, t) ? tables.W[t] : null;
        // "a • b • c": each piece on its own, so one pattern never swallows the rest of the line
        if (r === null && /^พิมพ์ได้: /.test(t)) r = trPiece(t); // currency typing help: keep the list whole so Thai words can be dropped
        if (r === null && t.indexOf(' • ') >= 0) {
          const parts = t.split(' • ');
          const out = parts.map(p => { const x = trPiece(p); return x === null ? p : x; });
          if (out.some((x, i) => x !== parts[i])) r = out.filter(x => x !== '').join(' • ');
        }
        if (r === null) r = trPiece(t);
        // last step: the default wallet name and holiday names still in Thai inside a line
        const base = r === null ? t : r;
        const fixed = trLeftovers(base);
        if (fixed !== base) return fixed;
        return r;
      }
      function trLeftovers(s) {
        if (!/[ก-๛]/.test(s)) return s;
        s = s.split('💵 บัญชีหลัก (เงินสด)').join('💵 Main account (cash)').split('บัญชีหลัก (เงินสด)').join('Main account (cash)');
        const fixOne = seg => {
          const name = seg.trim().replace(/\)+$/, '');
          if (!/^(ชดเชย)?วัน/.test(name) || name.length > 60) return seg;
          const en = holidayNameEn(name);
          return en !== name ? seg.replace(name, en) : seg;
        };
        return s.split(': ').map(fixOne).join(': ');
      }

      const I18N_SCOPES = ['body'];
      const I18N_ATTRS = ['placeholder', 'aria-label', 'title'];
      function i18nNode(n) {
        if (n.nodeType === 3) {
          const p = n.parentElement;
          if (!p || p.closest('script, style')) return;
          const v = n.nodeValue;
          if (n.__i18nEn === v) return;
          // 2.0: a note (marked data-user) changes only when it is a whole note the app wrote itself
          // (e.g. "โอนเงิน", "[บิลรายเดือน] Netflix"); words the user typed are never cut or swapped
          const en = p.closest('[data-user]') ? trUserText(v) : trText(v);
          if (en !== null && en !== v) { n.__i18nTh = v; n.__i18nEn = en; n.nodeValue = en; }
        } else if (n.nodeType === 1) {
          for (let i = 0; i < I18N_ATTRS.length; i++) {
            const a = I18N_ATTRS[i];
            if (!n.hasAttribute(a)) continue;
            const v = n.getAttribute(a);
            if (n.__i18nAttr && n.__i18nAttr[a] && n.__i18nAttr[a].en === v) continue;
            const en = trText(v);
            if (en !== null && en !== v) { n.__i18nAttr = n.__i18nAttr || {}; n.__i18nAttr[a] = { th: v, en }; n.setAttribute(a, en); }
          }
        }
      }
      function i18nEach(root, fn) {
        fn(root);
        const w = document.createTreeWalker(root, 5); // elements + text
        let n;
        while ((n = w.nextNode())) fn(n);
      }

      let i18nObserver = null;
      let i18nApplied = 'th';
      function applyLanguage() {
        const en = isEn();
        try { localStorage.setItem('jamnian_lang_v1', en ? 'en' : 'th'); } catch (e) {}
        document.querySelectorAll('#chatHintsContainer .hint-chip:not([data-auto])').forEach(chip => {
          if (!chip.hasAttribute('data-sample-th')) chip.setAttribute('data-sample-th', chip.getAttribute('data-sample') || '');
          const th = chip.getAttribute('data-sample-th');
          const EN_SAMPLE = { 'ข้าวผัดปู 120': 'fried rice 120', 'กาแฟ 65': 'coffee 65' };
          const v = en && EN_SAMPLE[th] ? EN_SAMPLE[th] : th;
          chip.setAttribute('data-sample', v);
          chip.textContent = v;
        });
        document.querySelectorAll('.lang-btn').forEach(b => {
          const on = b.getAttribute('data-lang') === (en ? 'en' : 'th');
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        const eraRow = document.getElementById('eraRow');
        if (eraRow) eraRow.style.display = en ? 'none' : '';
        const note = document.getElementById('langNote');
        if (note) note.style.display = en ? '' : 'none';
        if ((en ? 'en' : 'th') === i18nApplied) return;
        i18nApplied = en ? 'en' : 'th';
        document.documentElement.lang = i18nApplied;
        const roots = I18N_SCOPES.map(s => document.querySelector(s)).filter(Boolean);
        if (en) {
          roots.forEach(r => i18nEach(r, i18nNode));
          if (!i18nObserver && typeof MutationObserver !== 'undefined') {
            i18nObserver = new MutationObserver(list => {
              list.forEach(m => {
                if (m.type === 'childList') m.addedNodes.forEach(x => { if (x.nodeType === 1) i18nEach(x, i18nNode); else i18nNode(x); });
                else i18nNode(m.target);
              });
            });
            roots.forEach(r => i18nObserver.observe(r, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: I18N_ATTRS }));
          }
        } else {
          if (i18nObserver) { i18nObserver.disconnect(); i18nObserver = null; }
          roots.forEach(r => i18nEach(r, n => {
            if (n.nodeType === 3 && n.__i18nTh !== undefined && n.nodeValue === n.__i18nEn) n.nodeValue = n.__i18nTh;
            if (n.nodeType === 1 && n.__i18nAttr) Object.keys(n.__i18nAttr).forEach(a => { const x = n.__i18nAttr[a]; if (n.getAttribute(a) === x.en) n.setAttribute(a, x.th); });
          }));
        }
      }

      document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const l = btn.getAttribute('data-lang') === 'en' ? 'en' : 'th';
          if (state.lang === l) return;
          state.lang = l;
          saveState();
          const hy = document.getElementById('historyYearInput');
          if (hy) Array.from(hy.options).forEach(o => { o.textContent = yearLabelFull(o.value); });
          renderAll();
          triggerToast(l === 'en' ? 'English on' : 'เปลี่ยนเป็นภาษาไทยแล้ว', '🌐');
        });
      });

