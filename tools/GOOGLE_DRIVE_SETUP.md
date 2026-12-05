# ตั้งค่า Google Drive ให้ JamNian (ทำครั้งเดียว ประมาณ 10 นาที)

ผลลัพธ์ที่ต้องได้: **Client ID** หน้าตาแบบ `123456789-abcxyz.apps.googleusercontent.com`
Client ID ไม่ใช่ความลับ (อยู่ในแอปให้ทุกคนเห็นได้) ส่งให้ Kiro ใส่ในแอปได้เลย

## 1. สร้างโปรเจกต์
1. เปิด https://console.cloud.google.com แล้วล็อกอินด้วย Gmail ของคุณ (ครั้งแรกให้กดยอมรับเงื่อนไข)
2. มุมบนซ้าย กดช่องเลือกโปรเจกต์ → **New project** → Project name: `JamNian` → **Create**
3. รอจนสร้างเสร็จ แล้วเลือกโปรเจกต์ `JamNian` ที่มุมบนซ้าย

## 2. เปิด Google Drive API
1. ช่องค้นหาด้านบน พิมพ์ `Google Drive API` → เลือก **Google Drive API**
2. กด **Enable**

## 3. หน้าขออนุญาต (Google Auth Platform / OAuth consent screen)
1. ช่องค้นหาด้านบน พิมพ์ `Google Auth Platform` (หรือ `OAuth consent screen`) → เปิด
2. กด **Get started**
   - App name: `JamNian`
   - User support email: เลือก Gmail ของคุณ → **Next**
   - Audience: เลือก **External** → **Next**
   - Contact information: ใส่ Gmail ของคุณ → **Next** → ติ๊กยอมรับ → **Create**
3. เมนูซ้าย **Data access** → **Add or remove scopes** → ช่องค้นหาพิมพ์ `drive.appdata` → ติ๊ก
   `.../auth/drive.appdata` → **Update** → **Save**
4. เมนูซ้าย **Audience** → หัวข้อ **Test users** → **Add users** → ใส่ Gmail ของคุณ (และของคนที่จะให้ลองใช้) → **Save**

## 4. สร้าง Client ID
1. เมนูซ้าย **Clients** → **Create client**
2. Application type: **Web application**
3. Name: `JamNian web`
4. **Authorized JavaScript origins** → **Add URI** → ใส่ `https://jingjoja2006.github.io` (ไม่มี / ท้าย และไม่ต้องใส่ /jamnian)
5. **Authorized redirect URIs**: ไม่ต้องใส่
6. กด **Create** → หน้าต่างจะแสดง **Client ID** → กดคัดลอก

## 5. ส่ง Client ID ให้ Kiro
วางในแชท เช่น "Client ID: 123456789-abcxyz.apps.googleusercontent.com"
Kiro จะใส่ในแอป ทดสอบ และอัปโหลดให้

## หมายเหตุ
- ช่วงแรกแอปอยู่ในโหมด **Testing**: ใช้ได้เฉพาะ Gmail ที่ใส่ไว้ใน Test users และตอนเชื่อมต่อจะขึ้นคำเตือน
  "Google hasn't verified this app" ให้กด **Continue** (เป็นแอปของคุณเอง ปลอดภัย)
- ถ้าจะเปิดให้ทุกคนใช้: Audience → **Publish app** สิทธิ์ `drive.appdata` เป็นสิทธิ์ระดับต่ำ (เห็นแค่ไฟล์ของแอปเอง)
  แต่ Google อาจยังขอให้ยืนยันข้อมูลแอปเพิ่มเติม ถ้าขึ้นให้ทำอะไร ส่งภาพมาให้ Kiro ดู
- ไม่มีค่าใช้จ่าย
