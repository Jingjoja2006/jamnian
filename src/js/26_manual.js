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
            `🐷 <b>เงินออม</b>: ${K('ออม 500')} หรือชื่อเป้าหมาย + จำนวนเงิน เงินออมไม่นับเป็นรายจ่าย`,
            `🔢 ตัวย่อ: ${K('1.5k')} ${K('2พัน')} ${K('3หมื่น')} ${K('1แสน')} • สกุลเงินอื่น: ${K('75USD')} (เปิดใช้สกุลเงินก่อนที่ ตั้งค่า → กระเป๋าเงินและสกุลเงิน)`,
            `📦 <b>หลายรายการพร้อมกัน</b>: พิมพ์หรือวางหลายบรรทัด แอปบันทึกแยกทีละบรรทัด`,
            `🏷️ แอปเลือกหมวดหมู่จากคำให้เอง ถ้าขึ้น <b>"อื่นๆ • เลือกหมวด"</b> แตะเพื่อเลือก แอปจะจำคำนั้นไว้ครั้งหน้า`,
            `⚡ <b>ปุ่มลัดบันทึกด่วน</b>: แตะครั้งเดียวบันทึกเลย ตั้งปุ่มได้ที่ ตั้งค่า → ปุ่มลัดบันทึกด่วน`,
            `⚙️ <b>ตัวเลือกเพิ่มเติม</b> (เมื่อปิดโหมดง่าย): เลือกวันที่ กระเป๋าเงิน หมวดหมู่ หรือโอนเงินระหว่างกระเป๋า`,
            `✏️ จดผิด? ไปที่ <b>รายงาน</b> แล้วแตะรายการเพื่อแก้หรือลบ`] },
          en: { t: 'Adding entries', i: [
            `Type <b>a name + an amount</b> and tap <b>Save</b>, e.g. ${K('rice 50')} ${K('coffee 65')}`,
            `💵 <b>Income</b>: put + before the number, e.g. ${K('bonus +5000')}`,
            `🐷 <b>Savings</b>: type the name of a savings goal + an amount. Savings is not counted as spending`,
            `🔢 Shortcuts: ${K('1.5k')} • other currencies: ${K('75USD')} (switch the currency on first in Settings → Wallets & currencies)`,
            `📦 <b>Several entries at once</b>: type or paste several lines; each line is saved on its own`,
            `🏷️ The app picks the category from the words. If it shows <b>"Other • choose a category"</b>, tap it and choose; the app remembers the word next time`,
            `⚡ <b>Quick-add buttons</b>: one tap saves the entry. Set them up in Settings → Quick-add buttons`,
            `⚙️ <b>More options</b> (when simple mode is off): pick the date, wallet or category, or move money between wallets`,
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
            `🏅 ใต้ชื่อคือ <b>แถบเลเวล</b> แตะเพื่อดูเลเวล EXP ภารกิจสัปดาห์ และเหรียญตรา (ดูหัวข้อ "เลเวลและ EXP")`] },
          en: { t: 'Home', i: [
            `The <b>Spent today</b> card shows how much of today's allowance you used, with a face for how it is going:<br>😊 Comfortable • 🙂 Sufficient • 😐 Getting tight • 😬 Tight • 😭 Deficit<br>Tap the face to see the % for each level`,
            `💰 <b>Left</b> ฿x / ฿y = what you can still spend today. When you go over, it shows by how much and what you can spend per day from tomorrow`,
            `ⓘ <b>How the numbers work</b>: today's budget = (budget left + spent today) ÷ days left in the cycle`,
            `🌱 Counts the <b>no-spend days</b> in this cycle`,
            `The budget card shows the first and last day of the cycle. If a holiday moved the start, tap ⓘ to see why`,
            `💳 The <b>This pay cycle</b> card: tap Income / Bills / Savings / Lifestyle to see those entries • tap the card title to fold or open it`,
            `🏅 Under your name is the <b>level bar</b>: tap it to see your level, EXP, weekly quests and badges (see "Levels and EXP")`] } },
        { id: 'levels', icon: '🏅',
          th: { t: 'เลเวลและ EXP', i: [
            `ใช้แอปแล้วได้ <b>EXP</b> สะสมเป็น <b>เลเวล</b> (1–200) แถบเลเวลอยู่ใต้ชื่อในหน้าหลัก แตะเพื่อดู EXP ที่เหลือ ภารกิจ และเหรียญตรา`,
            `✅ <b>ได้ EXP จากสิ่งที่ทำจริง</b>:<br>✏️ จดรายการ +2 (สูงสุด 20 ต่อวัน) • 🌅 รายการแรกของวัน +3 • 💾 สำรองข้อมูล +3 ต่อวัน (ครั้งแรก +15)<br>🔎 เปิดรายการหรือกราฟ +8 ต่อสัปดาห์ • 💰 ตั้งงบรอบใหม่ +15 • 📊 ดูรายงานรอบที่แล้ว +15<br>🎯 สร้างเป้าหมาย +10 • ออมเข้าเป้าหมาย +5 ต่อสัปดาห์ • ถึง 25/50/75/100% = +10/+15/+20/+30<br>💳 เพิ่มรายการผ่อน +10 • ผ่อนครบ +30`,
            `🏅 <b>ภารกิจสัปดาห์</b> (เริ่มวันจันทร์): จด 4 วัน • สำรอง 3 วัน • เปิดดูรายงาน ครบทั้ง 3 ได้หีบ +10 EXP ไม่ครบไม่มีผลเสีย`,
            `🔒 <b>กันการปั่น</b>: รางวัลแต่ละอย่างได้ครั้งเดียวตามที่กำหนด ลบแล้วจดใหม่ แก้ไข หรือกดซ้ำ ไม่ได้ EXP เพิ่ม รายการที่แอปบันทึกเอง (บิล งวดผ่อน) ไม่ให้ EXP`,
            `⬆️ <b>EXP และเลเวลไม่ลดลง</b> ไม่มีการหัก และไม่กระทบเงินหรือการทำงานของแอป ผู้ใช้เดิมเริ่มที่ Lv 1`,
            `🎉 ขึ้นเลเวลจะมีหน้าจอฉลองและปุ่ม <b>แชร์</b>: แอปสร้างการ์ดภาพบนเครื่อง ดูตัวอย่างและแก้ข้อความได้ก่อน การ์ดมีแค่เลเวล ชื่อขั้น และชื่อแอป ไม่มียอดเงินหรือข้อมูลส่วนตัว แอปไม่ส่งอะไรออกไปจนกว่าคุณจะกดแชร์ และไม่รู้ว่าโพสต์สำเร็จหรือไม่`,
            `🌱 แต่ละช่วง 10 เลเวลมีไอคอนของตัวเอง เช่น 🌱 → 🌿 → 🌳 → ⭐ → 🥇 → 💎 → 👑 • <b>เส้นทางเลเวล</b> ในหน้ารายละเอียดบอกว่าถึงแต่ละเลเวลวันไหน`,
            `⚙️ ปิดแถบเลเวลหรือหน้าจอฉลองได้ที่ ตั้งค่า → การแสดงผล (EXP ยังสะสมต่อ) • ข้อมูลเลเวลอยู่ในไฟล์สำรองด้วย`] },
          en: { t: 'Levels and EXP', i: [
            `Using the app earns <b>EXP</b>, which builds your <b>level</b> (1–200). The level bar is under your name on Home: tap it to see the EXP left, quests and badges`,
            `✅ <b>EXP comes from real actions</b>:<br>✏️ Add an entry +2 (up to 20 a day) • 🌅 First entry of the day +3 • 💾 Back up +3 a day (first time +15)<br>🔎 Open the lists or charts +8 a week • 💰 Set the budget of a new cycle +15 • 📊 Open last cycle's report +15<br>🎯 Create a goal +10 • Save toward a goal +5 a week • Reach 25/50/75/100% = +10/+15/+20/+30<br>💳 Add an installment +10 • Pay it off +30`,
            `🏅 <b>Weekly quests</b> (start Monday): entries on 4 days • back up on 3 days • open the weekly report. All 3 give a chest of +10 EXP. Missing them costs nothing`,
            `🔒 <b>No farming</b>: each reward can be earned only once as described. Deleting and re-adding, editing, or tapping twice gives no extra EXP. Entries the app makes itself (bills, installment payments) give none`,
            `⬆️ <b>EXP and level never go down</b>. Nothing is taken away, and it does not change your money or how the app works. Existing users start at Lv 1`,
            `🎉 A level-up shows a celebration with a <b>Share</b> button: the app draws a picture card on your phone, and you can preview it and edit the text first. The card only has the level, stage name and app name: no money or personal data. Nothing is sent until you tap Share, and the app cannot tell whether a post was made`,
            `🌱 Each stage of 10 levels has its own icon, e.g. 🌱 → 🌿 → 🌳 → ⭐ → 🥇 → 💎 → 👑 • The <b>Level path</b> in the details shows the day you reached each level`,
            `⚙️ Hide the level bar or the celebration in Settings → Display (EXP keeps counting) • Your level is saved in your backup file too`] } },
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
            `💳 <b>รายการผ่อน</b>: แอปจดค่าผ่อนให้ทุกเดือน ไม่นับในงบไลฟ์สไตล์ และโปะปิดยอดได้`,
            `📅 <b>บิลรายเดือน</b>: แอปจดให้ในวันที่ตั้งไว้ ถ้าไม่ได้เปิดแอปหลายเดือน แอปจดย้อนให้สูงสุด 12 เดือน`,
            `ทุกรายการแตะ <b>✏️ แก้ไข</b> หรือ <b>🗑️ ลบ</b> ได้ (ลบต้องยืนยันก่อน)`] },
          en: { t: 'Plan', i: [
            `🎯 <b>Savings goals</b>: set a name, a target and the words you type. Type the goal name + an amount to save toward it. The alerts tell you at 25 / 50 / 75 / 100%`,
            `💳 <b>Installments</b>: the app records each payment every month (not in the lifestyle budget). You can pay one off early`,
            `📅 <b>Monthly bills</b>: the app records them on their day. If the app was not opened for months, it catches up to 12 months back`,
            `Every item has <b>✏️ Edit</b> and <b>🗑️ Delete</b> (delete asks first)`] } },
        { id: 'budget', icon: '💰',
          th: { t: 'งบและวันตัดรอบ', i: [
            `ตั้งค่า → <b>งบประมาณและวันตัดรอบ</b>: ตั้งวันเงินเดือนออก (วันเริ่มรอบ) หรือกำหนดช่วงเอง`,
            `🏛️ ถ้าวันเริ่มรอบตรงวันหยุด ธปท. หรือเสาร์-อาทิตย์ แอปเลื่อนเป็นวันทำการก่อนหน้าได้`,
            `🗓️ วันหยุดธนาคารซิงก์จาก ธปท. ให้เอง เพิ่มวันหยุดบริษัทเองได้ที่ ตั้งค่า → วันหยุด`,
            `🎨 <b>จำกัดงบไลฟ์สไตล์</b>: ปิด = ใช้จากเงินเดือนทั้งหมด • เปิด = คุมตามงบที่ตั้งไว้`,
            `ในหมวดหมู่ สวิตช์ <b>ไลฟ์สไตล์</b> เลือกว่าหมวดไหนนับในงบ (ปิดสำหรับค่าเช่า ค่าเทอม)`,
            `🎉 ถึงวันเงินเดือนออก แอปจะชวนให้ลงเงินเดือนรอบนี้`] },
          en: { t: 'Budget and pay cycle', i: [
            `Settings → <b>Budget & cycle day</b>: set your payday (the first day of the cycle) or your own dates`,
            `🏛️ If the payday falls on a bank holiday or a weekend, the app can move it to the working day before`,
            `🗓️ Bank holidays sync from the Bank of Thailand by themselves. Add your company's days off in Settings → Holidays`,
            `🎨 <b>Limit lifestyle budget</b>: off = spend from the whole salary • on = keep to the budget you set`,
            `In Categories, the <b>Lifestyle</b> switch decides which categories count toward the budget (switch off for rent or school fees)`,
            `🎉 On payday the app asks you to enter this cycle's salary`] } },
        { id: 'alerts', icon: '🔔',
          th: { t: 'จำเนียรบอก (การแจ้งเตือน)', i: [
            `แตะ <b>โลโก้ JamNian</b> มุมซ้ายบน ตัวเลขสีแดงคือจำนวนข้อความใหม่`,
            `เรื่องที่แจ้ง: งบใกล้หมดหรือเกิน • งบวันนี้ • ใช้เร็วกว่าเวลาในรอบ • บิลและค่าผ่อนใกล้ถึงกำหนด • สรุปเมื่อจบรอบ • เป้าหมายออม • รายการที่ยังไม่มีหมวด • สำรองข้อมูล • เงินเดือนออก • วันหยุดธนาคาร`,
            `แสดงครั้งละ 3 เรื่องที่สำคัญที่สุด แตะปุ่มในข้อความเพื่อไปยังหน้าที่เกี่ยวข้อง`,
            `เลือกได้ว่าเรื่องไหนจะให้เตือน ในหน้าจำเนียรบอก`,
            `💾 เตือนสำรองข้อมูล <b>วันละครั้ง</b> ตอนเปิดแอปครั้งแรกของวัน เมื่อมีรายการที่ยังไม่ได้สำรอง`] },
          en: { t: 'Alerts', i: [
            `Tap the <b>JamNian logo</b> at the top left. The red number is how many new messages there are`,
            `Topics: budget almost used up or over • today's budget • spending faster than the cycle • bills and installments due soon • cycle summary • savings goals • entries without a category • backup • payday • bank holidays`,
            `The 3 most important are shown. Tap the button in a message to go to the right page`,
            `Choose which topics you want in the alerts window`,
            `💾 The backup reminder comes <b>once a day</b>, the first time you open the app that day, when some entries are not backed up`] } },
        { id: 'backup', icon: '💾',
          th: { t: 'สำรองและกู้ข้อมูล', i: [
            `ข้อมูลอยู่ในเครื่องนี้เท่านั้น <b>ถ้าลบแอปหรือเปลี่ยนมือถือ ข้อมูลจะหาย</b> จึงควรสำรองเมื่อจำเนียรบอกเตือน`,
            `💾 ตั้งค่า → <b>ข้อมูลและการสำรอง</b> → <b>สำรองข้อมูลตอนนี้</b> → เลือก "บันทึกไปยังไฟล์" เก็บไว้ใน iCloud Drive หรือในเครื่อง`,
            `กล่องสถานะ: <b>❌ ยังไม่ได้สำรอง</b> (สีแดง) • <b>✅ สำรองแล้ว ข้อมูลปลอดภัย</b> (สีเขียว) ถ้าตั้ง PIN ไว้ ไฟล์จะล็อกด้วย PIN`,
            `🏅 สำรองข้อมูลสำเร็จวันละครั้ง ได้ +3 EXP (ครั้งแรก +15)`,
            `🔐 เก็บไฟล์สำรองไว้กับตัวเอง อย่าส่งให้คนอื่น`,
            `📲 <b>เครื่องใหม่</b>: ตั้งค่า → ข้อมูลและการสำรอง → <b>กู้คืนข้อมูลจากไฟล์</b> → <b>รวมกับข้อมูลในเครื่อง</b> (แนะนำ) หรือ <b>แทนที่ทั้งหมด</b> • ไฟล์ที่ล็อกไว้ต้องใส่ PIN ของไฟล์`] },
          en: { t: 'Backup and restore', i: [
            `Your data is only on this phone. <b>If you delete the app or change phones, it is lost.</b> Back up when the alerts remind you`,
            `💾 Settings → <b>Data & backup</b> → <b>Back up now</b> → choose "Save to Files" and keep it in iCloud Drive or on the phone`,
            `The status box: <b>❌ Not backed up</b> (red) • <b>✅ Backed up, your data is safe</b> (green). With a PIN, the file is locked with it`,
            `🏅 A successful backup earns +3 EXP once a day (the first one +15)`,
            `🔐 Keep your backup files to yourself. Do not send them to anyone`,
            `📲 <b>New phone</b>: Settings → Data & backup → <b>Restore from a file</b> → <b>Combine with the data on this phone</b> (recommended) or <b>Replace everything</b> • a locked file asks for its PIN`] } },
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
            `ตั้งค่า → <b>การแสดงผล</b>: ภาษา ไทย / English • ขนาดตัวอักษร ปกติ / ใหญ่ / ใหญ่มาก • ธีมสว่างหรือมืด • <b>โหมดง่าย</b> (ซ่อนหมวดหมู่ สกุลเงิน และตัวเลือกขั้นสูง) • <b>แสดงเลเวลและ EXP</b> • <b>แจ้งเมื่อเลเวลอัป</b>`,
            `🔄 <b>อัปเดต</b>: เมื่อขึ้นข้อความ แตะ "อัปเดต" ข้อมูลไม่หาย ถ้าไม่เห็นข้อความ: ตั้งค่า → เกี่ยวกับแอป → <b>ตรวจหาอัปเดต</b>`,
            `📶 ติดตั้งแล้ว ไม่มีเน็ตก็จดได้ (อัปเดตต้องใช้เน็ต)`,
            `📲 <b>แชร์ให้เพื่อน</b>: ตั้งค่า → เกี่ยวกับแอป → สแกน QR หรือแตะ "แชร์แอปให้เพื่อน"`] },
          en: { t: 'Display and more', i: [
            `Settings → <b>Display</b>: language Thai / English • text size normal / large / extra large • light or dark theme • <b>Simple mode</b> (hides categories, currencies and advanced options) • <b>Show level and EXP</b> • <b>Level-up alerts</b>`,
            `🔄 <b>Updates</b>: when the message appears, tap "Update"; your data stays. No message? Settings → About → <b>Check for updates</b>`,
            `📶 Once installed, you can add entries without internet (updating needs internet)`,
            `📲 <b>Share with friends</b>: Settings → About → let them scan the QR or tap "Share the app with friends"`] } },
        { id: 'faq', icon: '❓',
          th: { t: 'คำถามที่พบบ่อย', i: [
            `<b>ทำไมเงินออมไม่นับเป็นรายจ่าย?</b><br>เงินยังเป็นของคุณ แอปแยกไว้ในช่องเงินออม และยังหักออกจากยอดสุทธิ`,
            `<b>ทำไมรายการบางรายการไม่มีเวลา?</b><br>รายการที่จดย้อนหลังโดยไม่เลือกช่วง รายการก่อนเวอร์ชัน 1.80 และบิลหรือค่าผ่อนที่แอปจดให้ ไม่มีเวลา แตะรายการเพื่อเติมเองได้`,
            `<b>ทำไมวันนี้ไม่มีเตือนสำรองข้อมูล?</b><br>ตอนเปิดแอปครั้งแรกของวัน ไม่มีรายการที่ค้างสำรอง รายการที่จดเพิ่มวันนี้จะเตือนพรุ่งนี้`,
            `<b>เปลี่ยนมือถือทำอย่างไร?</b><br>สำรองข้อมูลที่เครื่องเก่า ติดตั้งแอปที่เครื่องใหม่ แล้วกู้คืนจากไฟล์`] },
          en: { t: 'Questions', i: [
            `<b>Why is savings not spending?</b><br>The money is still yours. The app keeps it in its own Savings box, and it still comes off the net total`,
            `<b>Why do some entries have no time?</b><br>Entries for an earlier day without a time of day, entries made before version 1.80, and bills or installments the app recorded have none. Tap the entry to add it`,
            `<b>Why no backup reminder today?</b><br>When you first opened the app today, nothing was waiting to be backed up. Entries added today are reminded tomorrow`,
            `<b>How do I move to a new phone?</b><br>Back up on the old phone, install the app on the new one, then restore from the file`] } }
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
        ['excelExportModal', () => closeExcelExport()],
        ['levelSheet', () => closeLevelSheet()],
        ['receiptModal', () => closeReceiptModal()],
        ['goalPickerModal', () => window.closeGoalPicker()],
        ['notificationCenterModal', () => window.closeNotificationCenterModal()],
        ['paycheckPromptModal', () => window.closePaycheckPromptModal()],
        ['resetConfirmModal', () => window.closeFactoryResetModal()],
        ['savingsPickerModal', () => window.closeSavingsPickerModal()],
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
      (function watchBackLayers() {
        if (typeof MutationObserver !== 'function') return;
        const mo = new MutationObserver(queueBackSync);
        BACK_LAYERS.forEach(([id]) => { const el = document.getElementById(id); if (el) mo.observe(el, { attributes: true, attributeFilter: ['style'] }); });
        document.querySelectorAll('.screen').forEach(sec => mo.observe(sec, { attributes: true, attributeFilter: ['class'] }));
      })();
    })(); // end of the app's block (opened in js/00_core.js)
