      // ---------- 📖 1.80: user manual (Settings → คู่มือการใช้งาน) ----------
      // A full page inside the app, so it works without internet and always matches this version.
      // The text is written here in Thai and English (not run through the page translator) and drawn when the page opens.
      // Only fixed text written here goes into innerHTML (no user data).
      const K = s => `<span class="man-key">${s}</span>`;
      const MANUAL = [
        { id: 'start', icon: '🚀',
          th: { t: 'เริ่มต้นใช้งาน', i: [
            `<b>ติดตั้งลงมือถือ (ทำครั้งเดียว)</b><br>🍎 iPhone: เปิด <b class="man-url">jingjoja2006.github.io/jamnian</b> ด้วย Safari → แตะปุ่มแชร์ ${K('⬆')} → <b>"เพิ่มไปยังหน้าจอโฮม"</b><br>🤖 Android: เปิดด้วย Chrome → แตะ ${K('⋮')} → <b>"ติดตั้งแอป"</b>`,
            `⚠️ iPhone ต้องเพิ่มลงหน้าจอโฮม ถ้าใช้ใน Safari เฉยๆ แล้วไม่ได้เปิด 7 วัน Safari อาจลบข้อมูลทิ้ง`,
            `<b>เปิดครั้งแรก</b>: ใส่ชื่อของคุณ (ต้องใส่) เงินเดือน และเลือกว่าจะ <b>จำกัดงบไลฟ์สไตล์</b> หรือไม่ ถ้ามีไฟล์สำรองจากเครื่องเก่า เลือกกู้ข้อมูลจากไฟล์ได้เลย`,
            `🔒 ข้อมูลทั้งหมดอยู่ในมือถือเครื่องนี้ ไม่ต้องสมัคร และไม่ถูกส่งไปที่ไหน`,
            `เมนูด้านล่าง 4 ปุ่ม: <b>หน้าหลัก</b> (จดรายการ ดูงบ) • <b>รายงาน</b> (รายการและกราฟ) • <b>วางแผน</b> (เป้าหมาย ผ่อน บิล) • <b>ตั้งค่า</b>`] },
          en: { t: 'Getting started', i: [
            `<b>Install on your phone (once)</b><br>🍎 iPhone: open <b class="man-url">jingjoja2006.github.io/jamnian</b> in Safari → tap Share ${K('⬆')} → <b>"Add to Home Screen"</b><br>🤖 Android: open it in Chrome → tap ${K('⋮')} → <b>"Install app"</b>`,
            `⚠️ On iPhone, add it to the Home Screen. If you only use it in Safari and do not open it for 7 days, Safari may delete the data`,
            `<b>First start</b>: type your name (required), your salary, and choose whether to <b>limit the lifestyle budget</b>. If you have a backup file from an old phone, you can restore it right away`,
            `🔒 All your data stays on this phone. No sign-up, nothing is sent anywhere`,
            `The 4 buttons at the bottom: <b>Home</b> (add entries, see the budget) • <b>Reports</b> (entries and charts) • <b>Plan</b> (goals, installments, bills) • <b>Settings</b>`] } },
        { id: 'entry', icon: '✍️',
          th: { t: 'จดรายการ', i: [
            `พิมพ์ <b>ชื่อ + จำนวนเงิน</b> แล้วแตะ <b>บันทึก</b> เช่น ${K('ข้าว 50')} ${K('กาแฟ 65')}`,
            `💵 <b>รายรับ</b>: ใส่ + หน้าตัวเลข เช่น ${K('โบนัส +5000')}`,
            `🐷 <b>เงินออม</b>: ${K('ออม 500')} หรือชื่อเป้าหมาย + จำนวนเงิน เงินออมไม่นับเป็นรายจ่าย • ถ้ามี + หน้าตัวเลข (เช่น ${K('ดอกเบี้ยเงินออม +50')}) เป็นรายรับเสมอ`,
            `🔢 ตัวย่อ: ${K('1.5k')} ${K('2พัน')} ${K('3หมื่น')} ${K('1แสน')} ${K('1.2ล้าน')} • เลขไทย ${K('๑๒๐')} ก็ได้ • สูงสุด 999,999,999.99 ต่อรายการ • สกุลเงินอื่น: ${K('75USD')} (เปิดใช้สกุลเงินก่อนที่ ตั้งค่า → กระเป๋าเงินและสกุลเงิน)`,
            `📦 <b>หลายรายการพร้อมกัน</b>: พิมพ์หรือวางหลายบรรทัด แอปบันทึกแยกทีละบรรทัด`,
            `🏷️ แอปเลือกหมวดหมู่จากคำให้เอง ถ้าขึ้น <b>"อื่นๆ • เลือกหมวด"</b> แตะเพื่อเลือก แอปจะจำคำนั้นไว้ครั้งหน้า`,
            `⚡ <b>ปุ่มลัดบันทึกด่วน</b>: แตะครั้งเดียวบันทึกเลย ตั้งปุ่มได้ที่ ตั้งค่า → ปุ่มลัดบันทึกด่วน • ปุ่มเยอะเกิน 2 แถว แตะ <b>▼ ดูเพิ่มเติม</b> เพื่อดูทั้งหมด`,
            `👛 <b>จ่ายจาก</b>: เลือกกระเป๋าที่จ่ายบนการ์ดบันทึกได้เลย (มีเมื่อมีกระเป๋าตั้งแต่ 2 ใบ) แสดงเฉพาะกระเป๋าใช้จ่ายและบัตรเครดิต • รายรับ (${K('โบนัส +5000')}) เข้ากระเป๋าที่เลือก ถ้าจะเข้ากระเป๋าอื่น ใช้หน้ากระเป๋านั้น คำถามเงินเดือน หรือโอนเงิน`,
            `⚙️ <b>ตัวเลือกเพิ่มเติม</b> (เมื่อปิดโหมดง่าย): เลือกวันที่ หมวดหมู่ หรือโอนเงินระหว่างกระเป๋า (ตอนโอน ต้นทางเลือกได้ทุกกระเป๋า)`,
            `✏️ จดผิด? ไปที่ <b>รายงาน</b> แล้วแตะรายการเพื่อแก้หรือลบ`] },
          en: { t: 'Adding entries', i: [
            `Type <b>a name + an amount</b> and tap <b>Save</b>, e.g. ${K('rice 50')} ${K('coffee 65')}`,
            `💵 <b>Income</b>: put + before the number, e.g. ${K('bonus +5000')}`,
            `🐷 <b>Savings</b>: type the name of a savings goal + an amount. Savings is not counted as spending • with + before the number (e.g. ${K('interest +50')}) it is always income`,
            `🔢 Shortcuts: ${K('1.5k')} • at most 999,999,999.99 per entry • other currencies: ${K('75USD')} (switch the currency on first in Settings → Wallets & currencies)`,
            `📦 <b>Several entries at once</b>: type or paste several lines; each line is saved on its own`,
            `🏷️ The app picks the category from the words. If it shows <b>"Other • choose a category"</b>, tap it and choose; the app remembers the word next time`,
            `⚡ <b>Quick-add buttons</b>: one tap saves the entry. Set them up in Settings → Quick-add buttons • more than 2 rows: tap <b>▼ More</b> to see them all`,
            `👛 <b>Pay from</b>: choose the wallet that pays right on the entry card (shown when you have 2 or more wallets). Only spending wallets and credit cards are listed • income (${K('bonus +5000')}) goes into the chosen wallet; for another wallet use that wallet's page, the salary prompt, or a transfer`,
            `⚙️ <b>More options</b> (when simple mode is off): pick the date, category, or move money between wallets (for a transfer the source can be any wallet)`,
            `✏️ Made a mistake? Go to <b>Reports</b> and tap the entry to edit or delete it`] } },
        { id: 'time', icon: '🕒',
          th: { t: 'วันที่และเวลา', i: [
            `จดตอนนั้นเลย แอปเก็บ <b>เวลาที่กดบันทึก</b> ให้เอง เช่น ${K('☀️ 12:34')}`,
            `📅 <b>จดย้อนหลัง</b>: พิมพ์ ${K('เมื่อวาน ข้าว 50')} หรือ ${K('เมื่อวานซืน')} หรือเลือกวันในตัวเลือกเพิ่มเติม แล้วเลือกช่วงของวัน (ไม่เลือกก็ได้)`,
            `🌄 <b>เช้า</b> 05:00–10:59 • ☀️ <b>เที่ยง</b> 11:00–15:59 • 🌃 <b>เย็น–ค่ำ</b> 16:00–04:59`,
            `ในหน้ารายงาน ใต้วันที่จะเห็น ${K('☀️ 12:34')} (มีเวลา) หรือ ${K('☀️')} (มีแค่ช่วง)`,
            `✏️ แก้ทีหลังได้: แตะรายการ → ช่อง <b>เวลา</b> ใส่เวลา แตะช่วง หรือ <b>ไม่ระบุ</b> • ย้ายรายการไปวันอื่น เวลาจะเหลือเป็นช่วง`,
            `บิลรายเดือนและค่าผ่อนที่แอปจดให้เองไม่มีเวลา รายการเก่าก่อนเวอร์ชัน 1.80 ไม่มีเวลา แต่เติมเองได้`] },
          en: { t: 'Date and time', i: [
            `Add an entry right away and the app keeps <b>the time you saved it</b>, e.g. ${K('☀️ 12:34')}`,
            `📅 <b>An earlier day</b>: type ${K('yesterday coffee 40')} or pick the date in More options, then choose the time of day (optional)`,
            `🌄 <b>Morning</b> 05:00–10:59 • ☀️ <b>Noon</b> 11:00–15:59 • 🌃 <b>Evening–Night</b> 16:00–04:59`,
            `In Reports you see ${K('☀️ 12:34')} (a time) or ${K('☀️')} (only the time of day) under the date`,
            `✏️ Change it later: tap the entry → <b>Time</b>: type a time, tap a time of day, or <b>Not set</b> • moving an entry to another day keeps only the time of day`,
            `Bills and installments the app records itself have no time. Entries made before version 1.80 have none, but you can add it`] } },
        { id: 'receipt', icon: '🧾',
          th: { t: 'อ่านบิล / ใบเสร็จ', i: [
            `หน้าหลัก → <b>🧾 อ่านบิล / ใบเสร็จ</b> → ถ่ายรูปบิล หรือเลือกรูป`,
            `แอปอ่านยอดเงินและวันที่ให้ ตรวจตัวเลข ใส่ชื่อรายการ แล้วแตะ <b>บันทึกรายจ่าย</b>`,
            `💡 ถ่ายให้เห็นบรรทัด "รวม" ชัดๆ วางบิลบนพื้นเรียบ มีแสงพอ`,
            `แอปอ่านรูปในเครื่อง ไม่ส่งรูปไปที่ไหน ครั้งแรกต้องใช้เน็ตโหลดตัวอ่าน`] },
          en: { t: 'Reading a receipt', i: [
            `Home → <b>🧾 Read a receipt</b> → take a photo or choose one`,
            `The app reads the amount and the date. Check the numbers, type a name, then tap <b>Save expense</b>`,
            `💡 Make the "Total" line clear, lay the receipt flat, use enough light`,
            `The photo is read on your phone and not sent anywhere. The first time needs internet to load the reader`] } },
        { id: 'home', icon: '🏠',
          th: { t: 'หน้าหลัก', i: [
            `การ์ด <b>วันนี้ใช้ไป</b> บอกว่าวันนี้ใช้ไปกี่ % ของที่ใช้ได้วันนี้ พร้อมหน้าบอกสภาพเงิน:<br>😊 คล่องตัว • 🙂 เพียงพอ • 😐 เริ่มตึงมือ • 😬 ตึงมือ • 😭 ขาดดุล<br>แตะหน้าเพื่อดูว่าแต่ละระดับคือกี่ %`,
            `💰 <b>ใช้ได้อีก</b> ฿x / ฿y = ยังใช้ได้อีกเท่าไรวันนี้ ถ้าเกิน จะบอกยอดที่เกินและพรุ่งนี้ใช้ได้วันละเท่าไร`,
            `ⓘ <b>ที่มาของตัวเลข</b>: วิธีคิดงบวันนี้ = (งบที่เหลือ + ที่ใช้วันนี้) ÷ จำนวนวันที่เหลือในรอบ`,
            `🌱 นับ <b>วันไม่ใช้เงิน</b> ในรอบนี้`,
            `การ์ดงบบอกวันเริ่มและวันสุดท้ายของรอบ ถ้ารอบเลื่อนเพราะวันหยุด แตะ ⓘ เพื่อดูเหตุผล`,
            `💳 การ์ด <b>เงินเดือนรอบนี้</b>: แตะช่อง รายรับ / บิล / เงินออม / ไลฟ์สไตล์ เพื่อดูรายการ • แตะชื่อการ์ดเพื่อย่อหรือขยาย`,
            `🏅 ใต้ชื่อคือ <b>แถบเลเวล</b> แตะเพื่อดูความคืบหน้า (ดูหัวข้อ "เลเวลและ EXP")`] },
          en: { t: 'Home', i: [
            `The <b>Spent today</b> card shows how much of today's allowance you used, with a face for how it is going:<br>😊 Comfortable • 🙂 Sufficient • 😐 Getting tight • 😬 Tight • 😭 Deficit<br>Tap the face to see the % for each level`,
            `💰 <b>Left</b> ฿x / ฿y = what you can still spend today. When you go over, it shows by how much and what you can spend per day from tomorrow`,
            `ⓘ <b>How the numbers work</b>: today's budget = (budget left + spent today) ÷ days left in the cycle`,
            `🌱 Counts the <b>no-spend days</b> in this cycle`,
            `The budget card shows the first and last day of the cycle. If a holiday moved the start, tap ⓘ to see why`,
            `💳 The <b>This pay cycle</b> card: tap Income / Bills / Savings / Lifestyle to see those entries • tap the card title to fold or open it`,
            `🏅 Under your name is the <b>level bar</b>: tap it to see your progress (see "Levels and EXP")`] } },
        { id: 'levels', icon: '🏅',
          th: { t: 'เลเวลและ EXP', i: [
            `ใช้แอปอย่างสม่ำเสมอ เช่น จดรายรับรายจ่าย สำรองข้อมูล ดูรายงาน วางแผนงบและการออม จะได้ <b>EXP</b> สะสมเป็น<b>เลเวล</b> • แตะ<b>แถบเลเวล</b>ใต้ชื่อในหน้าหลักเพื่อดูความคืบหน้า`,
            `⬆️ EXP และเลเวล<b>ไม่ลดลง</b> และไม่มีผลกับเงินหรือการทำงานของแอป • EXP ต่อวันได้ถึงระดับหนึ่ง ใช้ทุกวันจะไปได้ไกลที่สุด`,
            `🎁 มี <b>EXP พิเศษ</b>: ทำบางอย่างเป็นครั้งแรก • บันทึกต่อเนื่องหลายวัน • กลับมาใช้หลังหายไปหลายวัน • วันที่<b>ใช้เงินน้อยกว่าที่ใช้ได้</b>วันนั้นพอสมควร (เมื่อตั้งงบไว้)`,
            `🌱 ช่วงแรกเลเวลขึ้นเร็ว แล้วค่อยๆ ยากขึ้น • ยิ่งเลเวลสูง ยิ่งได้ชื่อ ไอคอน และสีแถบเลเวลใหม่ ไปลุ้นกันเองว่ามีอะไรบ้าง`,
            `🎉 ขึ้นเลเวลแล้ว<b>แชร์เป็นรูป</b>ได้ ในรูปไม่มียอดเงินหรือข้อมูลส่วนตัว • แตะ <b>คัดลอกลิงก์แอป</b> แล้ววางลิงก์ในโพสต์ เพื่อนจะกดเข้ามาได้`,
            `💾 ข้อมูลเลเวลอยู่ในไฟล์สำรองด้วย`] },
          en: { t: 'Levels and EXP', i: [
            `Use the app often, for example add income and expenses, back up, look at reports, plan your budget and savings, and you earn <b>EXP</b> that builds your <b>level</b> • Tap the <b>level bar</b> under your name on Home to see your progress`,
            `⬆️ EXP and level <b>never go down</b>, and they do not change your money or how the app works • You can earn only so much EXP a day: using the app every day takes you furthest`,
            `🎁 There is <b>extra EXP</b>: doing some things for the first time • adding entries many days in a row • coming back after some days away • a day when you <b>spend clearly less than you could</b> (with a budget set)`,
            `🌱 The first levels come quickly, then it gets harder • Higher levels bring new names, icons and level bar colours. Find out for yourself what they are`,
            `🎉 After a level-up you can <b>share it as a picture</b>. It has no money or personal data • Tap <b>Copy app link</b> and paste the link in your post so friends can tap it`,
            `💾 Your level is saved in your backup file too`] } },
        { id: 'reports', icon: '📊',
          th: { t: 'รายงานและกราฟ', i: [
            `📋 <b>รายการ</b>: ดูรายวัน รายเดือน รายปี หรือกำหนดช่วง พร้อมสรุป จ่าย / รับ / สุทธิ`,
            `แตะรายการเพื่อแก้หรือลบ ระบบให้ยืนยันก่อน และมีปุ่ม <b>เลิกทำ</b> หลังบันทึก`,
            `📊 <b>กราฟ</b>: แนวโน้มรายรับ-รายจ่าย • สัดส่วนตามหมวดหมู่ • รายจ่ายตาม <b>ช่วงเวลาของวัน</b> (เฉพาะรายการที่มีเวลาหรือช่วง) • รายจ่ายตาม <b>วันในสัปดาห์</b>`,
            `เงินออมไม่นับรวมในรายจ่ายของทุกกราฟ`,
            `📊 <b>ส่งออก Excel</b>: เลือกเดือน ปี รอบเงินเดือน หรือกำหนดช่วง ได้ไฟล์ที่มีชีตสรุปและชีตรายการ (มีคอลัมน์เวลา)`] },
          en: { t: 'Reports and charts', i: [
            `📋 <b>Entries</b>: by day, month, year or your own dates, with Spent / Received / Net`,
            `Tap an entry to edit or delete it. You confirm first, and there is an <b>Undo</b> button after saving`,
            `📊 <b>Charts</b>: income and spending over time • spending by category • spending by <b>time of day</b> (only entries with a time or time of day) • spending by <b>day of the week</b>`,
            `Savings is never counted as spending in the charts`,
            `📊 <b>Export to Excel</b>: choose a month, a year, a pay cycle or your own dates. The file has a summary sheet and an entries sheet (with a Time column)`] } },
        { id: 'plan', icon: '🎯',
          th: { t: 'วางแผน', i: [
            `🎯 <b>เป้าหมายออม</b>: ตั้งชื่อ ยอดเป้าหมาย และคำที่ใช้จด พิมพ์ชื่อเป้าหมาย + จำนวนเงินเพื่อออมเข้าเป้าหมาย จำเนียรบอกจะแจ้งเมื่อถึง 25 / 50 / 75 / 100%`,
            `💳 <b>รายการผ่อน</b>: แอปจดค่าผ่อนให้ทุกเดือน ไม่นับในงบไลฟ์สไตล์ • ต้องการจ่ายเอง กดปุ่ม <b>💰 จ่ายเงิน</b> ที่รายการผ่อน แล้วเลือก 3 แบบ: <b>จ่ายงวดนี้</b> (นับงวดถัดไปว่าจ่ายแล้ว ถึงวันตัดแอปจะไม่จดซ้ำ) • <b>โปะปิดยอด</b> (จ่ายส่วนที่เหลือทั้งหมด ผ่อนจบทันที) • <b>กำหนดเอง</b> (จ่ายกี่บาทก็ได้ ไม่เกินยอดคงเหลือ) แอปถามว่า <b>หลังจ่าย อยากให้เป็นแบบไหน?</b> และแสดงผลของแต่ละแบบให้ดูก่อน: <b>🏁 จบเร็วขึ้น</b> (ค่างวดเท่าเดิม จบเร็วขึ้น เลือกไว้ให้ก่อน) เช่น เหลือ 6,048 บาท ต้องจ่ายงวดละ 756 อีก 8 งวด จ่ายเพิ่ม 2,000 เหลือ 4,048 ผ่อนต่อเดือนละ 756 อีก 6 งวด (งวดสุดท้าย 268) จบเร็วขึ้น 2 เดือน • <b>🪶 ผ่อนเบาลง</b> (จบเดือนเดิม ค่างวดลดลง) จากตัวอย่างเดียวกัน งวดนี้นับว่าจ่ายแล้ว เหลือ 4,048 ผ่อนต่อเดือนละ 578.29 อีก 7 งวด จบเดือนเดิม • ถ้าจ่ายน้อยกว่างวดนี้ แอปไม่นับว่าจ่ายครบงวด แต่ลดยอดงวดถัดไปตามที่จ่าย • แอปจดการจ่ายเป็นรายจ่าย 1 รายการ ลบรายการนั้นในประวัติได้ แอปจะคืนรายการผ่อนเป็นก่อนจ่าย (ถ้ายังไม่เปลี่ยนอะไรหลังจ่าย) • <b>แอปคิดแบบไม่มีดอกเบี้ย</b> ถ้าเป็นสินเชื่อที่มีดอกเบี้ย ให้ใช้ <b>กำหนดเอง</b> แล้วใส่ยอดตามใบแจ้งหนี้ของธนาคาร • เงินที่ผ่อนออกจาก<b>กระเป๋าใช้จ่าย</b>เสมอ • ซื้อด้วยบัตรเครดิต เลือก <b>ผ่อนผ่านบัตรเครดิต</b>: ค่างวดแต่ละเดือนเข้า<b>ยอดค้างของบัตร</b> (วงเงินคงเหลือไม่เปลี่ยน เพราะงวดที่เหลือถูกนับไว้แล้ว) เงินออกจากกระเป๋าใช้จ่ายตอน<b>ชำระบัตร</b> • ดูรายการผ่อนของบัตรได้ที่หน้ากระเป๋าของบัตร (ผ่อนในบัตรนี้)`,
            `💳 ในหน้าแรก แตะรายการในการ์ด <b>รายการผ่อน</b> เพื่อไปดูรายการนั้นในหน้าแผน แอปไฮไลต์ให้ครู่หนึ่ง`,
            `🤝 <b>หนี้ยืม</b>: จดคนที่ยืมเงินเรา (ค้างรับ) หรือที่เรายืมเขา (ค้างจ่าย) ติ๊ก <b>เงินออก/เข้ากระเป๋าแล้ว</b> เพื่อให้แอปจดรายการในหมวด <b>🤝 ยืม/คืนเงิน</b> ยอดกระเป๋าเปลี่ยนตามจริง แต่เงินยืมไม่นับเป็นรายรับ รายจ่าย หรืองบของรอบ กด <b>💰 รับคืน / จ่ายคืน</b> เมื่อมีการคืนเงิน (คืนทีละส่วนได้) พอครบหนี้จะย้ายไป <b>ปิดแล้ว</b> ตอนลบหนี้เลือกได้ว่าจะลบรายการเงินที่เชื่อมอยู่ด้วยหรือไม่ • ถ้าจดการคืนผิด กด <b>✏️ แก้ไข</b> ที่หนี้ แล้วกด 🗑️ ข้างการคืนนั้น (รายการเงินของการคืนจะถูกลบด้วย และเลิกทำได้) • รายการที่เชื่อมกับหนี้ แก้ยอด กระเป๋า และประเภทได้ที่การ์ดหนี้ยืมเท่านั้น • ลบรายการเหล่านั้นใน ประวัติ แล้วหนี้จะปรับตาม`,
            `🧾 <b>หารบิล</b>: เราจ่ายบิลไปก่อน ใส่ยอดบิล หมวดของเรา และชื่อคนอื่น (หารเท่ากันรวมเรา หรือกำหนดยอดแต่ละคนเอง) แอปจดส่วนของเราเป็นรายจ่ายตามหมวด ส่วนของคนอื่นเป็นหนี้ค้างรับรายคน เฉพาะส่วนของเราที่นับเป็นรายจ่าย`,
            `📅 <b>บิลรายเดือน</b>: แอปจดให้ในวันที่ตั้งไว้ ถ้าไม่ได้เปิดแอปหลายเดือน แอปจดย้อนให้สูงสุด 12 เดือน`,
            `💵 <b>รายรับประจำ</b>: ในหัวข้อเดียวกัน เลือกประเภท <b>รายรับประจำ</b> (เช่น ค่าเช่าที่ได้รับ เงินที่ได้ทุกเดือน) แอปจดเป็นรายรับในวันที่ตั้งไว้ ไม่นับรวมในภาระประจำ`,
            `🎯 <b>งบรายหมวด</b>: ตั้งค่า → หมวดหมู่ แตะชื่อหมวดรายจ่าย แล้วใส่ <b>งบต่อรอบ (บาท)</b> การ์ด <b>งบรายหมวด</b> ในหน้าวางแผนแสดงที่ใช้ไปและที่เหลือในรอบนี้ จำเนียรบอกจะเตือนเมื่อใช้ถึง 80% และเมื่อเกินงบ`,
            `📈 การ์ด <b>แผนการเงินรายเดือน</b> รวมบิลรายเดือนและค่าผ่อนเป็น <b>ภาระประจำ</b> แล้วบอกว่ากี่ % ของเงินเดือน (เกณฑ์ตามคำแนะนำของธนาคาร):<br>🟢 ไม่เกิน 42% ยังดี จ่ายได้ตามปกติ แต่ถ้าลดหนี้ได้ก็ควรลด<br>🟡 43–49% เริ่มก่อหนี้เกินตัว ควรลดหนี้ที่ไม่จำเป็นให้เร็วที่สุด<br>🔴 50% ขึ้นไป ขั้นอันตราย รายได้ครึ่งหนึ่งต้องไปจ่ายหนี้ ควรหยุดก่อหนี้ใหม่และรีบปลดหนี้เก่า<br> บอกส่วนที่เป็นค่าผ่อน (หนี้) เงินออมรอบนี้ และความคืบหน้าเป้าหมายออมด้วย`,
            `ทุกรายการแตะ <b>✏️ แก้ไข</b> หรือ <b>🗑️ ลบ</b> ได้ (ลบต้องยืนยันก่อน)`] },
          en: { t: 'Plan', i: [
            `🎯 <b>Savings goals</b>: set a name, a target and the words you type. Type the goal name + an amount to save toward it. The alerts tell you at 25 / 50 / 75 / 100%`,
            `💳 <b>Installments</b>: the app records each payment every month (not in the lifestyle budget). To pay yourself, tap <b>💰 Pay</b> on the installment and choose one of 3: <b>Pay this payment</b> (the next payment counts as paid, so the app does not record it again on its due day) • <b>Pay it all off</b> (pays everything left, the installment ends) • <b>Another amount</b> (any amount up to what is left). The app asks <b>After paying, which do you prefer?</b> and shows the result of each way first: <b>🏁 Finish sooner</b> (same payment, ends sooner; picked for you) e.g. 6,048 left at 756 for 8 payments, you pay 2,000: 4,048 left, 756 a month for 6 more periods (last one 268), it ends 2 months sooner • <b>🪶 Smaller payments</b> (ends in the same month, lower payment): with the same example this payment counts as paid and 4,048 is paid as 578.29 a month for 7 more periods, ending in the same month • Paying less than this payment does not count a payment as paid, it lowers the next one by what you paid • The app records the payment as one expense; delete it in History and the installment goes back to before the payment (if nothing changed it since) • <b>The app assumes no interest.</b> For a loan with interest use <b>Another amount</b> with the figure on the bank's statement • the money always leaves a <b>spending wallet</b> • bought with a credit card? Choose <b>On a credit card</b>: each month's payment goes into the card's <b>owed amount</b> (the limit left does not change, because the payments still to come were already counted) and the money leaves the spending wallet when you <b>pay the card</b> • the installments of a card are listed on the card's wallet page (Installments on this card)`,
            `💳 On Home, tap a line of the <b>💳 Installments</b> card to jump to that installment on the Plan screen; it is highlighted for a moment`,
            `🤝 <b>Debts</b>: note people who borrowed from you (owed to you) or whom you borrowed from (you owe). Tick <b>The money already left / came into the wallet</b> and the app records an entry in the <b>🤝 Lent / borrowed</b> category. The wallet balance changes for real, but borrowed money is not counted as income, spending or the budget of the cycle. Tap <b>💰 Received / Repay</b> when money comes back (in parts if you like). A debt with nothing left moves to <b>Settled</b>. When you delete a debt you choose whether its linked entries go too • If a repayment was recorded by mistake, tap <b>✏️ Edit</b> on the debt and 🗑️ next to that repayment (its entry is deleted too, and Undo works) • An entry linked to a debt can change its amount, wallet and type only on the debt card • Deleting such an entry in History updates the debt`,
            `🧾 <b>Split a bill</b>: you paid the bill first. Enter the total, your category and the names of the others (split equally with you, or set each amount). The app records your share as spending in your category and the others' parts as one debt per person. Only your share counts as spending`,
            `📅 <b>Monthly bills</b>: the app records them on their day. If the app was not opened for months, it catches up to 12 months back`,
            `💵 <b>Monthly income</b>: in the same section, choose the type <b>Monthly income</b> (e.g. rent you receive, money that arrives every month). The app records it as income on its day and does not count it in fixed costs`,
            `🎯 <b>Category budgets</b>: Settings → Categories, tap an expense category and enter a <b>Budget per cycle (THB)</b>. The <b>Category budgets</b> card on the Plan screen shows what you spent and what is left this cycle. the message centre warns you at 80% and when you go over`,
            `📈 The <b>Monthly money plan</b> card adds monthly bills and installments as <b>fixed costs</b> and shows them as a % of your salary (levels from a bank's guide):<br>🟢 Up to 42%: fine, you can pay as usual, but cut debt if you can<br>🟡 43–49%: getting beyond your means, cut debt you do not need soon<br>🔴 50% or more: danger, half your income goes to debt; stop new debt and pay off old debt fast<br> It also shows the installment (debt) part, this cycle's savings and your savings goals`,
            `Every item has <b>✏️ Edit</b> and <b>🗑️ Delete</b> (delete asks first)`] } },
        { id: 'budget', icon: '💰',
          th: { t: 'งบและวันตัดรอบ', i: [
            `ตั้งค่า → <b>งบประมาณและวันตัดรอบ</b>: ตั้งวันเงินเดือนออก (วันเริ่มรอบ) หรือกำหนดช่วงเอง`,
            `🏛️ ถ้าวันเริ่มรอบตรงวันหยุด ธปท. หรือเสาร์-อาทิตย์ แอปเลื่อนเป็นวันทำการก่อนหน้าได้`,
            `🗓️ วันหยุดธนาคารซิงก์จาก ธปท. ให้เอง เพิ่มวันหยุดบริษัทเองได้ที่ ตั้งค่า → วันหยุด`,
            `🎨 <b>จำกัดงบไลฟ์สไตล์</b>: ปิด = ใช้จากเงินเดือนทั้งหมด • เปิด = คุมตามงบที่ตั้งไว้`,
            `ในหมวดหมู่ สวิตช์ <b>ไลฟ์สไตล์</b> เลือกว่าหมวดไหนนับในงบ (ปิดสำหรับค่าเช่า ค่าเทอม)`,
            `💰 การ์ด <b>เงินเดือนรอบนี้</b> นับเฉพาะรายการในรอบนี้ และเริ่มใหม่ทุกรอบ (ไม่สะสมต่อ) • <b>เงินเหลือ</b> = รายรับ − บิลประจำ − เงินออม − ไลฟ์สไตล์`,
            `💼 <b>ประเภทบัญชี</b> (ตั้งค่า → กระเป๋าเงินและสกุลเงิน): 💵 <b>ใช้จ่าย</b> นับตามปกติ • 🅿️ <b>พักเงิน</b> เงินเดือนที่พักไว้ก่อนโอนมาใช้ โอนไปมาไม่นับอะไร ยังเป็นเงินเหลือ • 🐷 <b>เงินออม</b> และ 📈 <b>ลงทุน</b> ไม่นับเป็นเงินเหลือ โอนเข้า = ออม โอนออกมาใช้ = ถอนออม`,
            `🧭 มีบัญชีที่ 2 เมื่อไร แอปถามสั้น ๆ ทีละข้อ (ข้ามข้อไหนก็ได้): เงินเดือนเข้าบัญชีเดียวกับที่ใช้จ่ายไหม • มีบัญชีเงินออมหรือลงทุนไหม • พักเงินไว้แล้วโอนมาใช้ทีละก้อนไหม • ใช้บัตรเครดิตไหม แล้วสรุปให้ดูก่อน กด <b>บันทึก</b> จึงตั้งทั้งหมดทีเดียว กด <b>ยกเลิก</b> ไม่มีอะไรเปลี่ยน (เปิดใหม่ได้ที่ปุ่ม 🧭 ในหน้าตั้งค่าเดียวกัน)`,
            `💳 <b>บัตรเครดิต</b>: ตั้งประเภทกระเป๋าเป็น 💳 บัตรเครดิต • <b>รูดบัตร</b> = จดรายจ่ายจากกระเป๋าบัตรตามปกติ นับในหมวด งบไลฟ์สไตล์/บิล และการ์ดเงินเดือนในวันที่รูด • <b>จ่ายบัตร</b> = โอนจากบัญชีธนาคารเข้าบัตร ไม่ใช่รายจ่ายและไม่ใช่รายรับ จึงไม่นับซ้ำ`,
            `💳 ในหน้ากระเป๋าของบัตร (ส่วน <b>บัตรเครดิต</b>) ใส่วงเงิน วันตัดรอบบัตร วันครบกำหนดชำระ และบัญชีที่ใช้จ่ายบัตร • แอปบอกรอบบัตรนี้และยอดรูดในรอบ • ในหน้าแรก (💼 ยอดรวมบัญชี) บัตรอยู่กลุ่มของตัวเอง ไม่รวมในยอดใช้ได้: <b>ค้างชำระ</b> หรือ <b>จ่ายเกิน</b> (หักกับยอดรูดครั้งถัดไป) • <b>วงเงินคงเหลือ</b> = วงเงิน − ยอดค้าง − ค่าผ่อนงวดที่เหลือในบัตร + ยอดจ่ายเกิน`,
            `💳 ปุ่ม <b>ชำระบัตร</b>: เลือกบัญชีที่จ่าย (สกุลเงินเดียวกัน) แล้วเลือก <b>จ่ายเต็มยอดค้าง</b> • หรือพิมพ์ยอดเอง จ่ายเกินยอดค้างได้ • <b>จำเนียรบอก</b> เตือนก่อนครบกำหนด 3 วัน 1 วัน และวันครบกำหนด เมื่อยังมียอดค้าง (ปิดได้ที่ ตั้งค่า → จำเนียรบอก)`,
            `💳 สวิตช์ <b>ชำระบัตรอัตโนมัติ</b> (หน้ากระเป๋าของบัตร) • <b>เปิด</b>: ทุกวันครบกำหนด แอปโอนเต็มยอดค้างในวันนั้นจากบัญชีที่ใช้จ่ายบัตรเข้าบัตรให้เอง (จดเป็นรายการโอน ไม่ใช่รายจ่าย) ถ้าปิดแอปไว้หลายวันก็ตามจดให้ครบ วันละหนึ่งครั้ง และถ้าไม่มียอดค้างก็ไม่ตัด • เปิดสวิตช์ไม่ได้ตัดย้อนหลัง • จำเนียรบอกไม่เตือนให้จ่าย แต่บอกเมื่อตัดแล้ว และเตือนก่อนหนึ่งวันถ้าเงินในบัญชีอาจไม่พอ • <b>ปิด</b> (ค่าเริ่มต้น): จ่ายเองตามสะดวกด้วยปุ่ม <b>ชำระบัตร</b> จะจ่ายเท่าไรก็ได้ • ต้องตั้ง <b>วันครบกำหนดชำระ</b> และเลือก <b>บัญชีที่ใช้จ่ายบัตร</b> (บัญชีใช้จ่าย) ก่อน`,
            `✏️ <b>แตะกระเป๋าเพื่อดูและตั้งค่า</b>: ที่ ตั้งค่า → กระเป๋าเงินและสกุลเงิน แต่ละกระเป๋าเป็นหนึ่งแถว (ชื่อ ประเภท ยอดตอนนี้) แตะแล้วเปิดหน้ากระเป๋า มี <b>ชื่อ</b> (รายการเดิมเปลี่ยนชื่อตามให้) <b>ประเภท</b> และสวิตช์ <b>⭐ กระเป๋าหลัก</b> • กระเป๋าหลักถูกเลือกไว้ก่อนในช่องจดรายการ ปุ่มลัด สแกนใบเสร็จ และตอนเพิ่มบิล ค่าผ่อน หรือหนี้ยืม • ลบกระเป๋าหลัก แอปใช้บัญชีใช้จ่ายบัญชีแรกเป็นกระเป๋าหลักแทน`,
            `💼 <b>ยอดเงินตอนนี้</b> ตั้งที่ <b>🏦 ยอดเงินตอนนี้</b> ในหน้ากระเป๋า พิมพ์ยอดที่เห็นในแอปธนาคาร แอปเก็บส่วนต่างไว้เป็นเงินเดิมของกระเป๋า ไม่นับเป็นรายรับ • รายรับที่จดไปแล้วแต่จริงๆ เป็นเงินเดิม แตะรายการแล้วเลือก <b>เปลี่ยนเป็นยอดยกมา</b>`,
            `💼 <b>ยอดรวมบัญชี</b> ใต้การ์ดเงินเดือน: เงินในแต่ละบัญชีตอนนี้ (ยอดยกมา + ทุกรายการ) แยก 2 กลุ่ม • <b>เงินที่ใช้ได้</b> (ใช้จ่ายและพักเงิน) พร้อมยอดรวม • <b>เงินออมและลงทุน</b> แยกต่างหาก ไม่รวมในยอดใช้ได้ และไม่รวมใน <b>เงินเหลือ</b> • เงินจะกลับมาใช้ได้เมื่อโอนกลับมาบัญชีใช้จ่าย`,
            `💼 แตะกระเป๋าในการ์ดยอดรวมบัญชี เพื่อดูรับ–จ่ายของกระเป๋านั้นในรอบนี้`,
            `🏦 ยอดในแอปไม่ตรงกับธนาคาร? ที่ ตั้งค่า → กระเป๋าเงินและสกุลเงิน แตะกระเป๋า แล้วแตะ <b>🏦 ยอดเงินตอนนี้</b> แล้วพิมพ์ยอดที่เห็นในแอปธนาคาร (รายการเดิมไม่เปลี่ยน เงินเหลือของรอบไม่เปลี่ยน) • ถ้าต่างกันเพราะลืมจด ควรจดรายการที่ขาดแทน • <b>บัตรเครดิต</b> แตะ <b>🏦 ปรับยอดให้ตรงกับธนาคาร</b> แล้วเลือกพิมพ์ <b>วงเงินคงเหลือ</b> (แอปหักผ่อนที่ยังไม่ตัดงวดให้ ต้องตั้งวงเงินก่อน) หรือ <b>ยอดค้างชำระ</b> • ถ้าผลดูแปลก ลองตรวจรายการผ่อนในแอป หรือพิมพ์ยอดค้างชำระแทน`,
            `🗑️ ลบกระเป๋า: แตะกระเป๋า แล้วแตะ <b>🗑️ ลบกระเป๋านี้</b> ที่ท้ายหน้า ถ้ามีรายการอยู่ แอปถามว่าจะ <b>ย้ายรายการไปที่กระเป๋าไหน</b> (รายการไม่หาย ยอดยกมาย้ายตามไปด้วย) • ต้องเหลือบัญชีใช้จ่ายอย่างน้อย 1 บัญชี`,
            `📆 ตั้งค่า → <b>งบประมาณและวันตัดรอบ</b> บอก <b>รอบถัดไป</b> ว่าเริ่มและจบวันไหน มีกี่วัน และวันเงินเดือนออกถูกเลื่อนไหม จะได้วางแผนล่วงหน้า 1 เดือน`,
            `🟡 ตั้งค่า → <b>วันหยุด</b>: วันหยุดที่ตรงกับ <b>วันเงินเดือนออก</b> (วันเริ่มรอบ) แสดงเป็นตัวอักษรสีเหลือง ให้รู้ล่วงหน้าว่าวันนั้นเงินจะออกวันเดิมหรือเลื่อน`,
            `🔁 <b>ปุ่มเติมเงิน</b>: ตั้งที่ ตั้งค่า → กระเป๋าเงินและสกุลเงิน (จากบัญชีไหน ไปบัญชีไหน ครั้งละเท่าไร) แล้วแตะปุ่ม <b>เติมเงิน</b> สีเขียวในปุ่มลัดหน้าแรกเพื่อบันทึกการโอนทันที • โหมดง่ายซ่อนเรื่องเหล่านี้ไว้`,
            `💱 <b>โอนข้ามสกุลเงิน</b> (เช่น กระเป๋า USD ไปกระเป๋าบาท): เลือก 🔄 โอนเงิน แล้วพิมพ์จำนวนเป็นสกุลเงินของกระเป๋าต้นทาง แอปจะถาม <b>ได้รับเท่าไร</b> เป็นสกุลเงินปลายทาง พร้อมแสดงเรท เช่น 1 USD = 35.20 THB • ครั้งหน้าแอปเติมยอดให้จากเรทล่าสุด แก้ได้ • ยอดแต่ละกระเป๋าลดและเพิ่มตามสกุลเงินของตัวเอง • โอนเข้ากระเป๋าเงินออมที่เป็นบาท นับเงินออมตามยอดบาทที่ได้รับ • ปุ่มเติมเงินและการย้ายรายการตอนลบกระเป๋าใช้ได้เฉพาะสกุลเงินเดียวกัน`,
            `🎉 ถึงวันเงินเดือนออก แอปจะชวนให้ลงเงินเดือนรอบนี้ • มีกระเป๋าเงินบาทหลายใบ เลือกได้ว่า <b>เงินเดือนเข้ากระเป๋าไหน</b> (แอปจำไว้ครั้งหน้า) • เข้ากระเป๋าเงินออมหรือลงทุน ไม่นับเป็นรายรับของรอบนี้`] },
          en: { t: 'Budget and pay cycle', i: [
            `Settings → <b>Budget & cycle day</b>: set your payday (the first day of the cycle) or your own dates`,
            `🏛️ If the payday falls on a bank holiday or a weekend, the app can move it to the working day before`,
            `🗓️ Bank holidays sync from the Bank of Thailand by themselves. Add your company's days off in Settings → Holidays`,
            `🎨 <b>Limit lifestyle budget</b>: off = spend from the whole salary • on = keep to the budget you set`,
            `In Categories, the <b>Lifestyle</b> switch decides which categories count toward the budget (switch off for rent or school fees)`,
            `💰 The <b>This pay cycle</b> card counts only this cycle's entries and starts again every cycle (it does not add up) • <b>Money left</b> = income − bills − savings − lifestyle`,
            `💼 <b>Wallet types</b> (Settings → Wallets & currencies): 💵 <b>Spending</b> counts as usual • 🅿️ <b>Holding</b> salary parked before you move it to spend; moving money back and forth changes nothing, it is still money left • 🐷 <b>Savings</b> and 📈 <b>Investment</b> are not money left; moving money in = saving, taking it out = using savings`,
            `🧭 When you add a 2nd wallet, the app asks a few short questions, one at a time (skip any): does your salary go into the wallet you spend from • do you have a savings or investment account • do you park money and move some to spend bit by bit • do you use a credit card. A summary comes first: <b>Save</b> sets it all at once, <b>Cancel</b> changes nothing (open it again with the 🧭 button on the same settings page)`,
            `💳 <b>Credit card</b>: set the wallet type to 💳 Credit card • <b>swiping</b> = an ordinary expense from the card wallet; it counts in categories, lifestyle / bills and the salary card on the day of the swipe • <b>paying the card</b> = a transfer from the bank to the card, neither spending nor income, so nothing is counted twice`,
            `💳 On a card's wallet page (the <b>Credit card</b> section), set the limit, statement day, due day and the wallet you pay it from • the app shows this statement period and what you swiped in it • on Home (💼 All wallets) cards have their own group, not in the total you can use: <b>Owed</b> or <b>Overpaid</b> (taken off your next swipes) • <b>Limit left</b> = limit − owed − installment periods still to come on the card + overpaid`,
            `💳 The <b>Pay the card</b> button: pick the wallet you pay from (same currency), then <b>Pay all that is owed</b> • or type any amount; paying more than owed is fine • <b>JamNian alerts</b> remind you 3 days and 1 day before the due day and on the day, while something is owed (switch off in Settings → Alerts)`,
            `💳 The <b>Pay the card automatically</b> switch (card's wallet page) • <b>On</b>: on each due date the app moves the full amount owed that day from the wallet you pay the card from into the card (recorded as a transfer, not an expense); if the app stayed closed for days it catches up, once per due date, and it pays nothing when nothing is owed • turning it on does not pay past due dates • the alerts no longer ask you to pay, they tell you it was paid, and warn a day before if the wallet may not have enough • <b>Off</b> (default): you pay yourself with <b>Pay the card</b>, any amount you like • it needs the <b>Due day</b> and a <b>Pay the card from</b> wallet (a spending wallet) first`,
            `✏️ <b>Tap a wallet to see and set it up</b>: in Settings → Wallets & currencies each wallet is one row (name, type, balance now); tapping it opens the wallet page with its <b>Name</b> (its entries follow the new name), <b>Type</b> and the <b>⭐ Default wallet</b> switch • the default wallet is picked first in the entry box, the quick-add buttons, receipt scans and new bills, installments and debts • if you delete the default wallet, the first spending wallet becomes the default`,
            `💼 <b>Balance now</b>: set it with <b>🏦 Balance now</b> on the wallet page. Type the balance you see in your bank app; the app keeps the difference as the wallet's earlier money, not as income • an income entry that was really old money: tap it and choose <b>Make it the opening amount</b>`,
            `💼 <b>All wallets</b> under the salary card: the money in each wallet now (opening amount + every entry) in two groups • <b>Money you can use</b> (spending and holding) with its total • <b>Savings and investments</b> kept apart: not in that total and not in <b>Money left</b> • the money is usable again once you move it back to a spending wallet`,
            `💼 Tap a wallet in the <b>All wallets</b> card to see that wallet's income and spending for this cycle (tap ✕ on the chip to go back)`,
            `🏦 The app's balance is not the bank's? In Settings → Wallets & currencies tap the wallet, then <b>🏦 Balance now</b> on its page, and type the balance you see in your bank app (the entries and this cycle's money left stay the same) • if the gap is a forgotten entry, add that entry instead • <b>Credit card</b>: tap <b>🏦 Match the bank</b> and choose to type the <b>limit left</b> (the app subtracts installments not posted yet; set the limit first) or the <b>amount owed</b> • if the result looks odd, check the installments in the app or type the amount owed instead`,
            `🗑️ Deleting a wallet: tap the wallet, then <b>🗑️ Delete this wallet</b> at the end of its page. If it has entries, the app asks <b>which wallet to move them to</b> (nothing is lost; the opening amount goes along) • at least one spending wallet must stay`,
            `📆 Settings → <b>Budget & cycle day</b> shows the <b>next cycle</b>: its first and last day, how many days, and whether the payday was moved, so you can plan a month ahead`,
            `🟡 Settings → <b>Holidays</b>: a holiday that falls on your <b>payday</b> (the first day of the cycle) is shown in yellow, so you know ahead whether the money comes on the usual day or moves`,
            `🔁 <b>Top-up button</b>: set it in Settings → Wallets & currencies (from which wallet, to which, how much) and tap the green <b>Top up</b> button in the Home shortcuts to save the transfer at once • simple mode hides all this`,
            `💱 <b>Transfers between currencies</b> (e.g. a USD wallet to a baht wallet): choose 🔄 Transfer and type the amount in the source wallet's currency; the app asks <b>how much arrived</b> in the other currency and shows the rate, e.g. 1 USD = 35.20 THB • next time it fills the amount from the last rate (you can change it) • each wallet goes down or up in its own currency • into a baht savings wallet, savings count the baht that arrived • the Top-up button and moving entries when deleting a wallet work within one currency only`,
            `🎉 On payday the app asks you to enter this cycle's salary • with several baht wallets you choose <b>which wallet the salary goes to</b> (remembered for next time) • salary put into a savings or investment wallet is not this cycle's income`] } },
        { id: 'alerts', icon: '🔔',
          th: { t: 'จำเนียรบอก (การแจ้งเตือน)', i: [
            `แตะ <b>โลโก้ JamNian</b> มุมซ้ายบน ตัวเลขสีแดงคือจำนวนข้อความใหม่`,
            `เรื่องที่แจ้ง: งบใกล้หมดหรือเกิน • งบวันนี้ • ใช้เร็วกว่าเวลาในรอบ • บิลและค่าผ่อนใกล้ถึงกำหนด • สรุปเมื่อจบรอบ • เป้าหมายออม • รายการที่ยังไม่มีหมวด • สำรองข้อมูล • เงินเดือนออก • วันหยุดธนาคาร • <b>ก่อนวันหยุด</b> (3 วันและ 1 วันก่อนวันหยุดธนาคารหรือวันหยุดที่เพิ่มเอง บอกว่าหยุดติดกันกี่วันรวมเสาร์-อาทิตย์ ส่วนเสาร์-อาทิตย์ธรรมดาไม่เตือน) • หนี้ยืมที่ค้างนานเกิน 30 วัน (สัปดาห์ละครั้ง)`,
            `แสดงครั้งละ 3 เรื่องที่สำคัญที่สุด แตะปุ่มในข้อความเพื่อไปยังหน้าที่เกี่ยวข้อง`,
            `เลือกได้ว่าเรื่องไหนจะให้เตือน ที่ ตั้งค่า → <b>จำเนียรบอก</b> (หรือแตะ <b>เลือกเรื่องที่ให้จำเนียรบอก</b> ในหน้าจำเนียรบอก)`,
            `💾 เตือนสำรองข้อมูล <b>วันละครั้ง</b> ตอนเปิดแอปครั้งแรกของวัน เมื่อมีรายการที่ยังไม่ได้สำรอง`,
            `⚠️ ใช้งบไลฟ์สไตล์ถึง <b>80%</b> หรือเกินงบ จำเนียรบอกจะเตือน<b>ทุกวัน</b>จนจบรอบ แตะ <b>ปรับงบ</b> เพื่อเพิ่มงบ หรือแตะ <b>รับทราบ</b> แล้วพรุ่งนี้จะเตือนอีกครั้ง`] },
          en: { t: 'Alerts', i: [
            `Tap the <b>JamNian logo</b> at the top left. The red number is how many new messages there are`,
            `Topics: budget almost used up or over • today's budget • spending faster than the cycle • bills and installments due soon • cycle summary • savings goals • entries without a category • backup • payday • bank holidays • <b>before a holiday</b> (3 days and 1 day before a bank holiday or one you added, with how many days off in a row including the weekend; a plain weekend is not told) • debts open for more than 30 days (once a week)`,
            `The 3 most important are shown. Tap the button in a message to go to the right page`,
            `Choose which topics you want in Settings → <b>Alerts</b> (or tap <b>Choose what to be told about</b> in the alerts window)`,
            `💾 The backup reminder comes <b>once a day</b>, the first time you open the app that day, when some entries are not backed up`,
            `⚠️ When you have used <b>80%</b> of the lifestyle budget or gone over it, the alerts remind you <b>every day</b> until the cycle ends. Tap <b>Change budget</b> to raise it, or <b>Got it</b> and you are reminded again tomorrow`] } },
        { id: 'backup', icon: '💾',
          th: { t: 'สำรองและกู้ข้อมูล', i: [
            `ข้อมูลอยู่ในเครื่องนี้เท่านั้น <b>ถ้าลบแอปหรือเปลี่ยนมือถือ ข้อมูลจะหาย</b> จึงควรสำรองเมื่อจำเนียรบอกเตือน`,
            `💾 ตั้งค่า → <b>ข้อมูลและการสำรอง</b> → <b>สำรองข้อมูลตอนนี้</b> → เลือก "บันทึกไปยังไฟล์" เก็บไว้ใน iCloud Drive หรือในเครื่อง`,
            `กล่องสถานะ: <b>❌ ยังไม่ได้สำรอง</b> (สีแดง) • <b>✅ สำรองแล้ว ข้อมูลปลอดภัย</b> (สีเขียว) ถ้าตั้ง PIN ไว้ ไฟล์จะล็อกด้วย PIN`,
            `🔐 เก็บไฟล์สำรองไว้กับตัวเอง อย่าส่งให้คนอื่น`,
            `📲 <b>เครื่องใหม่</b>: ตั้งค่า → ข้อมูลและการสำรอง → <b>กู้คืนข้อมูลจากไฟล์</b> → <b>รวมกับข้อมูลในเครื่อง</b> (แนะนำ) หรือ <b>แทนที่ทั้งหมด</b> • ไฟล์ที่ล็อกไว้ต้องใส่ PIN ของไฟล์`,
            `📅 ชื่อไฟล์สำรองมีวันที่ด้วย ไฟล์ใหม่ไม่ทับไฟล์เก่า • ก่อนกู้คืน แอปบอกว่าในไฟล์มีกี่รายการ กี่กระเป๋า และช่วงวันที่ไหน`,
            `↩️ กู้คืนแล้วไม่ใช่ไฟล์ที่ต้องการ? แตะ <b>ย้อนกลับ</b> ในข้อความที่ขึ้นหลังกู้คืน ข้อมูลเดิมในเครื่องจะกลับมา • ถ้ากู้คืนไม่สำเร็จ ข้อมูลในเครื่องยังอยู่ครบ`,
            `📥 <b>นำเข้ารายการจากไฟล์ CSV</b> (รายการจากแอปธนาคารหรือตารางที่คุณทำเอง): ตั้งค่า → ข้อมูลและการสำรอง → <b>นำเข้ารายการจากไฟล์ CSV</b> → เลือกไฟล์ แอปเดาคอลัมน์ให้ ตรวจและแก้ได้ในหน้าตัวอย่าง แล้วเลือกกระเป๋า กด <b>นำเข้า</b> • รายการที่ซ้ำกับที่มีอยู่จะข้าม • แตะ <b>ย้อนกลับ</b> ในข้อความหลังนำเข้าเพื่อเอาออก • ไฟล์ CSV ที่แอปนี้ส่งออกเอง นำเข้ากลับได้รวมถึงรายการโอน (ต้องมีกระเป๋าชื่อเดียวกันในเครื่อง ไม่เช่นนั้นจะข้ามและบอกจำนวนไว้)`] },
          en: { t: 'Backup and restore', i: [
            `Your data is only on this phone. <b>If you delete the app or change phones, it is lost.</b> Back up when the alerts remind you`,
            `💾 Settings → <b>Data & backup</b> → <b>Back up now</b> → choose "Save to Files" and keep it in iCloud Drive or on the phone`,
            `The status box: <b>❌ Not backed up</b> (red) • <b>✅ Backed up, your data is safe</b> (green). With a PIN, the file is locked with it`,
            `🔐 Keep your backup files to yourself. Do not send them to anyone`,
            `📲 <b>New phone</b>: Settings → Data & backup → <b>Restore from a file</b> → <b>Combine with the data on this phone</b> (recommended) or <b>Replace everything</b> • a locked file asks for its PIN`,
            `📅 The backup file's name has the date, so a new file never replaces an older one • before restoring, the app shows how many entries and wallets the file has and which dates`,
            `↩️ Restored the wrong file? Tap <b>Undo</b> in the message after the restore and this phone's data comes back • if a restore fails, the data on this phone stays as it was`,
            `📥 <b>Import entries from a CSV file</b> (from your bank app or a table you made): Settings → Data & backup → <b>Import entries from a CSV file</b> → pick the file. The app guesses the columns; check or change them in the preview, choose the wallet and tap <b>Import</b> • entries already on this phone are skipped • tap <b>Undo</b> in the message after importing to remove them • A CSV file exported by this app can be imported back, transfers included (wallets with the same names must exist here; otherwise the transfers are skipped and counted)`] } },
        { id: 'privacy', icon: '🔒',
          th: { t: 'ความเป็นส่วนตัวและ PIN', i: [
            `🕶️ <b>ซ่อนยอดเงิน</b>: แตะรูปตามุมขวาบน เมื่อมีคนอยู่ใกล้ (ถ้ามี PIN ต้องใส่ PIN เพื่อแสดงอีกครั้ง)`,
            `🔢 <b>PIN 6 หลัก</b>: ตั้งที่ ตั้งค่า → ข้อมูลส่วนตัวและความปลอดภัย ข้อมูลในเครื่องจะถูกเข้ารหัสด้วย PIN`,
            `ใส่ PIN ผิดหลายครั้ง ต้องรอก่อนลองใหม่`,
            `⚠️ <b>ลืม PIN</b> = ต้องล้างข้อมูลแล้วกู้จากไฟล์สำรอง ไม่มีทางอื่น จึงต้องสำรองสม่ำเสมอ`] },
          en: { t: 'Privacy and PIN', i: [
            `🕶️ <b>Hide amounts</b>: tap the eye at the top right when people are near (with a PIN, you type it to show them again)`,
            `🔢 <b>6-digit PIN</b>: set it in Settings → Profile & security. The data on this phone is encrypted with it`,
            `After several wrong PINs you have to wait before trying again`,
            `⚠️ <b>Forgot the PIN</b> = wipe the app and restore from a backup file. There is no other way, so back up often`] } },
        { id: 'display', icon: '⚙️',
          th: { t: 'การแสดงผลและอื่นๆ', i: [
            `ตั้งค่า → <b>การแสดงผล</b>: ภาษา ไทย / English • ขนาดตัวอักษร ปกติ / ใหญ่ / ใหญ่มาก • ธีมสว่างหรือมืด • <b>โหมดง่าย</b> (ซ่อนหมวดหมู่ สกุลเงิน และตัวเลือกขั้นสูง)`,
            `🔄 <b>อัปเดต</b>: เมื่อขึ้นข้อความ แตะ "อัปเดต" ข้อมูลไม่หาย ถ้าไม่เห็นข้อความ: ตั้งค่า → เกี่ยวกับแอป → <b>ตรวจหาอัปเดต</b>`,
            `📶 ติดตั้งแล้ว ไม่มีเน็ตก็จดได้ (อัปเดตต้องใช้เน็ต)`,
            `📲 <b>แชร์ให้เพื่อน</b>: ตั้งค่า → เกี่ยวกับแอป → สแกน QR หรือแตะ "แชร์แอปให้เพื่อน"`] },
          en: { t: 'Display and more', i: [
            `Settings → <b>Display</b>: language Thai / English • text size normal / large / extra large • light or dark theme • <b>Simple mode</b> (hides categories, currencies and advanced options)`,
            `🔄 <b>Updates</b>: when the message appears, tap "Update"; your data stays. No message? Settings → About → <b>Check for updates</b>`,
            `📶 Once installed, you can add entries without internet (updating needs internet)`,
            `📲 <b>Share with friends</b>: Settings → About → let them scan the QR or tap "Share the app with friends"`] } },
        { id: 'faq', icon: '❓',
          th: { t: 'คำถามที่พบบ่อย', i: [
            `<b>ทำไมเงินออมไม่นับเป็นรายจ่าย?</b><br>เงินยังเป็นของคุณ แอปแยกไว้ในช่องเงินออม และยังหักออกจากยอดสุทธิ`,
            `<b>ทำไมรายการบางรายการไม่มีเวลา?</b><br>รายการที่จดย้อนหลังโดยไม่เลือกช่วง รายการก่อนเวอร์ชัน 1.80 และบิลหรือค่าผ่อนที่แอปจดให้ ไม่มีเวลา แตะรายการเพื่อเติมเองได้`,
            `<b>ทำไมวันนี้ไม่มีเตือนสำรองข้อมูล?</b><br>ตอนเปิดแอปครั้งแรกของวัน ไม่มีรายการที่ค้างสำรอง รายการที่จดเพิ่มวันนี้จะเตือนพรุ่งนี้`,
            `<b>เปลี่ยนมือถือทำอย่างไร?</b><br>สำรองข้อมูลที่เครื่องเก่า ติดตั้งแอปที่เครื่องใหม่ แล้วกู้คืนจากไฟล์ เลเวลและ EXP ย้ายมาด้วย`,
            `<b>ลบรายการแล้ว EXP ลดไหม?</b><br>ไม่ลด EXP และเลเวลไม่ลดลงเลย`] },
          en: { t: 'Questions', i: [
            `<b>Why is savings not spending?</b><br>The money is still yours. The app keeps it in its own Savings box, and it still comes off the net total`,
            `<b>Why do some entries have no time?</b><br>Entries for an earlier day without a time of day, entries made before version 1.80, and bills or installments the app recorded have none. Tap the entry to add it`,
            `<b>Why no backup reminder today?</b><br>When you first opened the app today, nothing was waiting to be backed up. Entries added today are reminded tomorrow`,
            `<b>How do I move to a new phone?</b><br>Back up on the old phone, install the app on the new one, then restore from the file. Your level and EXP come along`,
            `<b>Does deleting an entry take EXP away?</b><br>No. EXP and level never go down`] } }
      ];

      function renderManual() {
        const body = document.getElementById('manualBody');
        if (!body) return;
        const en = isEn();
        const L = s => (en ? s.en : s.th);
        const toc = `<nav class="man-toc bg-white border border-neutral-200 rounded-2xl p-3" aria-label="${en ? 'Contents' : 'สารบัญ'}">
            <p class="text-sm font-bold text-obsidian mb-2">${en ? '📑 Contents' : '📑 สารบัญ'}</p>
            <div class="grid grid-cols-2 gap-1.5">${MANUAL.map(s => `<button type="button" data-man-jump="${s.id}" class="man-toc-btn text-left text-sm font-semibold text-obsidian bg-canvas border border-neutral-200 rounded-xl px-2.5 py-2 min-h-[44px] cursor-pointer active:scale-95 transition">${s.icon} ${L(s).t}</button>`).join('')}</div>
          </nav>`;
        const secs = MANUAL.map((s, n) => `<section id="man-${s.id}" class="man-sec bg-white border border-neutral-200 rounded-2xl p-4 space-y-2.5">
            <h3 class="text-base font-bold text-obsidian flex items-center gap-2"><span class="man-num">${n + 1}</span>${s.icon} ${L(s).t}</h3>
            <ul class="space-y-2">${L(s).i.map(x => `<li class="text-sm text-neutral-700 leading-relaxed">${x}</li>`).join('')}</ul>
          </section>`).join('');
        const foot = `<p class="text-xs text-neutral-600 text-center">${en ? 'JamNian version ' : 'JamNian เวอร์ชัน '}${escapeHtml(APP_VERSION)}</p>`;
        body.innerHTML = toc + secs + foot;
        const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
        set('manualTitle', en ? '📖 User manual' : '📖 คู่มือการใช้งาน');
        set('manualCloseBtn', en ? '‹ Back' : '‹ กลับ');
        const top = document.getElementById('manualTopBtn');
        if (top) top.setAttribute('aria-label', en ? 'Back to top' : 'ขึ้นบนสุด');
      }

      let manualOpener = null;
      window.openManual = function() {
        const scr = document.getElementById('manualScreen');
        if (!scr) return;
        manualOpener = document.activeElement;
        renderManual();
        scr.style.display = 'block';
        scr.scrollTop = 0;
        // 1.82: focus moves into the manual (screen readers, keyboards) and comes back to the button on close
        const back = document.getElementById('manualCloseBtn');
        if (back && typeof back.focus === 'function') back.focus();
      };
      window.closeManual = function() {
        const scr = document.getElementById('manualScreen');
        if (!scr || scr.style.display === 'none') return;
        scr.style.display = 'none';
        if (manualOpener && document.contains(manualOpener) && typeof manualOpener.focus === 'function') manualOpener.focus();
        manualOpener = null;
      };
      (function wireManual() {
        const scr = document.getElementById('manualScreen');
        if (!scr) return;
        scr.addEventListener('click', e => {
          const j = e.target.closest('[data-man-jump]');
          if (j) {
            const sec = document.getElementById('man-' + j.getAttribute('data-man-jump'));
            if (sec && typeof sec.scrollIntoView === 'function') sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
          }
          if (e.target.closest('#manualTopBtn')) scr.scrollTop = 0;
        });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && scr.style.display === 'block') window.closeManual(); });
      })();
      // ---------- 1.83: the phone's Back button (Android, and the browser's back) ----------
      // Back closes the pop-up on top (or the manual); with nothing open it goes to Home first; only on Home does
      // Back leave the app. While a pop-up is open (or another tab is shown) one extra history step is kept;
      // it is taken back when the pop-up is closed with its own button, so the history never grows.
      const BACK_LAYERS = [
        ['shareCardModal', () => closeShareCard()],
        ['levelUpModal', () => closeLevelUp()],
        ['backupPinModal', () => closeBackupPinModal()],
        ['restoreChoiceModal', () => { const c = document.getElementById('restoreCancelBtn'); if (c) c.click(); }],
        ['actionConfirmModal', () => { const c = document.getElementById('actionConfirmCancelBtn'); if (c) c.click(); }],
        ['tagPickModal', () => closeTagPicker()],
        ['walletMoveModal', () => closeWalletMove()],
        ['csvImportModal', () => window.closeCsvImport()],
        ['debtModal', () => closeDebtModal()],
        ['fxTransferModal', () => closeFxTransfer()],
        ['moneyStyleModal', () => closeMoneyStyle()],
        ['cardPayModal', () => closeCardPay()],
        ['instPayModal', () => closeInstPay()],
        ['excelExportModal', () => closeExcelExport()],
        ['levelSheet', () => closeLevelSheet()],
        ['receiptModal', () => closeReceiptModal()],
        ['goalPickerModal', () => window.closeGoalPicker()],
        ['notificationCenterModal', () => window.closeNotificationCenterModal()],
        ['paycheckPromptModal', () => window.closePaycheckPromptModal()],
        ['resetConfirmModal', () => window.closeFactoryResetModal()],
        ['savingsPickerModal', () => window.closeSavingsPickerModal()],
        ['walletScreen', () => closeWalletScreen()],
        ['manualScreen', () => window.closeManual()],
        ['editModal', () => window.closeEditModal()]
      ];
      const layerOpen = id => { const el = document.getElementById(id); return !!el && !!el.style.display && el.style.display !== 'none'; };
      const pinShown = () => { const p = document.getElementById('pinLockScreen'); return !!p && window.getComputedStyle(p).display !== 'none' && p.style.display !== 'none'; };
      const onHome = () => { const h = document.getElementById('screen-chat'); return !h || h.classList.contains('active'); };
      let backGuard = false;   // our extra history step is there
      let backSkip = 0;        // pops we made ourselves (history.back) and must ignore
      function backNeeded() { return !onHome() || BACK_LAYERS.some(([id]) => layerOpen(id)); }
      function syncBackGuard() {
        if (!window.history || typeof history.pushState !== 'function') return;
        const need = backNeeded();
        if (need && !backGuard) {
          try { history.pushState({ jamnianBack: 1 }, ''); backGuard = true; } catch (e) {}
        } else if (!need && backGuard && history.state && history.state.jamnianBack) {
          backGuard = false; backSkip++;
          try { history.back(); } catch (e) { backSkip--; }
        }
      }
      let backSyncQueued = false;
      function queueBackSync() { if (backSyncQueued) return; backSyncQueued = true; setTimeout(() => { backSyncQueued = false; syncBackGuard(); }, 0); }
      window.addEventListener('popstate', () => {
        if (backSkip > 0) { backSkip--; return; }
        backGuard = false;
        // the PIN screen stays: Back does not close anything behind it, and the app does not leave
        if (pinShown()) { queueBackSync(); return; }
        const top = BACK_LAYERS.find(([id]) => layerOpen(id));
        if (top) { try { top[1](); } catch (e) { const el = document.getElementById(top[0]); if (el) el.style.display = 'none'; } }
        else if (!onHome() && typeof window.switchScreen === 'function') window.switchScreen('screen-chat');
        queueBackSync();
      });
      // 2.0: Escape on a keyboard closes the pop-up on top, the same way as Back (the manual has its own Escape)
      document.addEventListener('keydown', e => {
        if (e.key !== 'Escape' || pinShown()) return;
        const top = BACK_LAYERS.find(([id]) => id !== 'manualScreen' && layerOpen(id));
        if (!top) return;
        e.preventDefault();
        try { top[1](); } catch (err) { const el = document.getElementById(top[0]); if (el) el.style.display = 'none'; }
      });
      (function watchBackLayers() {
        if (typeof MutationObserver !== 'function') return;
        const mo = new MutationObserver(queueBackSync);
        BACK_LAYERS.forEach(([id]) => { const el = document.getElementById(id); if (el) mo.observe(el, { attributes: true, attributeFilter: ['style'] }); });
        document.querySelectorAll('.screen').forEach(sec => mo.observe(sec, { attributes: true, attributeFilter: ['class'] }));
      })();
    })(); // end of the app's block (opened in js/00_core.js)
