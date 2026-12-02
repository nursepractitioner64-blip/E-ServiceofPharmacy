# Pharmacy Stock Card

Hospital Enterprise Ready

## Features
- Receive
- Dispense
- Stock Card
- Google Sheets
- Dashboard
- Excel Upload


node test.js
node server.js                      
netstat -ano | findstr :2003
taskkill /PID <PID> /F
Get-NetTCPConnection -LocalPort 2003 -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique |
    ForEach-Object { Stop-Process -Id $_ -Force }

cd "F:\STM\eNursing Smart Care System"

git status

git add .

git commit -m "Update eNursing Smart Care System 2026 Ver 3"

git push

25322532

1. เข้าโฟลเดอร์โปรเจกต์
cd "F:\STM\ชื่อโปรเจกต์ใหม่" ื่ 
2. เริ่ม Git
git init
3. เพิ่มไฟล์
git add -A
4. Commit
git commit -m "Initial commit"
5. สร้าง Repository ใหม่บน GitHub

สร้าง Repo แล้ว ไม่ต้องสร้าง README ก่อน

6. เชื่อม GitHub
git remote add origin https://github.com/USERNAME/ชื่อ-REPO.git
7. Push ขึ้น GitHub
git branch -M main
git push -u origin main

จบครับ ✅
หลังจากนี้เวลาแก้โปรเจกต์แล้วใช้แค่:

git add -A
git commit -m "Update project"
git push

cd /d F:\Mithmitree_SP4\ระบบงานเภสัชกรรม\PharmacyStockCard_NEW


PharmacyStockCard_NEW
 ┣ public
 ┃ ┣ assets
 ┃ ┃ ┣ css
 ┃ ┃ ┃ ┣ dashboard.css
 ┃ ┃ ┃ ┣ dispense.css
 ┃ ┃ ┃ ┣ emergency.css
 ┃ ┃ ┃ ┣ inventory.css
 ┃ ┃ ┃ ┣ pharmacy.css
 ┃ ┃ ┃ ┗ receivestock.css
 ┃ ┃ ┣ images
 ┃ ┃ ┗ js
 ┃ ┃ ┃ ┣ core
 ┃ ┃ ┃ ┃ ┣ layout.js
 ┃ ┃ ┃ ┃ ┣ router.js
 ┃ ┃ ┃ ┃ ┗ sidebar.js
 ┃ ┃ ┃ ┣ api.js
 ┃ ┃ ┃ ┣ app.js
 ┃ ┃ ┃ ┣ modal.js
 ┃ ┃ ┃ ┗ utils.js
 ┃ ┣ modules
 ┃ ┃ ┣ controlleddrug
 ┃ ┃ ┃ ┗ controlleddrug.client.js
 ┃ ┃ ┣ dailycheck
 ┃ ┃ ┃ ┣ dailycheck.client.js
 ┃ ┃ ┃ ┗ dailycheck.style.css
 ┃ ┃ ┣ dashboard
 ┃ ┃ ┃ ┗ dashboard.view.js
 ┃ ┃ ┣ dispense
 ┃ ┃ ┃ ┗ dispense.client.js
 ┃ ┃ ┣ emergencycheck
 ┃ ┃ ┃ ┣ emergencycheck.client.js
 ┃ ┃ ┃ ┗ emergencycheck.view.js
 ┃ ┃ ┣ inventorymaster
 ┃ ┃ ┃ ┗ inventorymaster.client.js
 ┃ ┃ ┗ receivestock
 ┃ ┃ ┃ ┣ receivestock.api.js
 ┃ ┃ ┃ ┣ receivestock.client.js
 ┃ ┃ ┃ ┗ receivestock.view.js
 ┃ ┣ views
 ┃ ┃ ┣ controlleddrug.html
 ┃ ┃ ┣ dailycheck.html
 ┃ ┃ ┣ dashboard.html
 ┃ ┃ ┣ dispense.html
 ┃ ┃ ┣ emergencycheck.html
 ┃ ┃ ┣ inventory-master.html
 ┃ ┃ ┣ layout.html
 ┃ ┃ ┣ pharmacy.html
 ┃ ┃ ┗ receive-stock.html
 ┃ ┗ index.html
 ┣ src
 ┃ ┣ config
 ┃ ┃ ┗ google.js
 ┃ ┣ constants
 ┃ ┃ ┗ running.constants.js
 ┃ ┣ modules
 ┃ ┃ ┣ dailycheck
 ┃ ┃ ┃ ┗ dailycheck.routes.js
 ┃ ┃ ┣ dispense
 ┃ ┃ ┃ ┣ dispense.controller.js
 ┃ ┃ ┃ ┣ dispense.repository.js
 ┃ ┃ ┃ ┣ dispense.routes.js
 ┃ ┃ ┃ ┣ dispense.running.js
 ┃ ┃ ┃ ┗ dispense.service.js
 ┃ ┃ ┣ inventorymaster
 ┃ ┃ ┃ ┗ inventorymaster.routes.js
 ┃ ┃ ┣ movement
 ┃ ┃ ┃ ┗ movement.running.js
 ┃ ┃ ┣ receivestock
 ┃ ┃ ┃ ┣ receivestock.controller.js
 ┃ ┃ ┃ ┣ receivestock.repository.js
 ┃ ┃ ┃ ┣ receivestock.routes.js
 ┃ ┃ ┃ ┗ receivestock.service.js
 ┃ ┃ ┗ sticker-print
 ┃ ┃ ┃ ┣ sticker.controller.js
 ┃ ┃ ┃ ┣ sticker.js
 ┃ ┃ ┃ ┣ sticker.repository.js
 ┃ ┃ ┃ ┣ sticker.routes.js
 ┃ ┃ ┃ ┣ sticker.service.js
 ┃ ┃ ┃ ┗ sticker.view.html
 ┃ ┣ routes
 ┃ ┃ ┗ index.js
 ┃ ┗ utils
 ┃ ┃ ┗ running
 ┃ ┃ ┃ ┣ running.repository.js
 ┃ ┃ ┃ ┗ running.service.js
 ┣ .env
 ┣ README.md
 ┣ server.js
 ┗ service-account.json


 😀 หน้ายิ้ม / อารมณ์

😀 😃 😄 😁 😆 😂 🙂 🙃 😉 😊 😇 😍 🤩 😎 🥳 😢 😭 😡 😠 😱 😴

👤 คน / อาชีพ / บุคคล

👤 👥 🧑 👨 👩 🧑‍⚕️ 👨‍⚕️ 👩‍⚕️ 🧑‍💻 👨‍💻 👩‍💻 🧑‍🔧 👨‍🔧 👩‍🔧

🏠 สถานที่ / อาคาร

🏠 🏡 🏢 🏬 🏥 🏫 🏭 🏪 🏦 🏰 🌆 🌃

🚗 การเดินทาง

🚗 🚕 🚌 🚎 🚑 🚒 🚓 🚲 🛵 🏍️ ✈️ 🚀 🚢

🍔 อาหาร / เครื่องดื่ม

🍎 🍌 🍇 🍉 🍔 🍟 🍕 🌭 🍣 🍜 🍱 🍰 ☕ 🥤 🍺

💊 สุขภาพ / วิทยาศาสตร์

💊 💉 🧬 🦠 🧪 🧫 🧠 🫀 🫁 🦷 🦴 ⚕️

💰 การเงิน / ธุรกิจ

💰 💸 💵 💴 💶 💷 🪙 📈 📉 📊 🧾 🏦

🛠️ เครื่องมือ / เทคโนโลยี

⚙️ 🔧 🛠️ 🔨 🧰 💻 🖥️ 📱 🖨️ 🛰️ 📡 🤖

🚨 เตือน / สัญญาณ / ความปลอดภัย

🚨 ⚠️ ❗ ❌ ✅ 🔒 🔓 🛑 🧯 🔥

⭐ สัญลักษณ์ทั่วไป

⭐ 🌟 ✨ 💫 ⚡ 🔥 💥 💯 ✔️ ➕ ➖ ➗

🌍 ธรรมชาติ / โลก

🌍 🌎 🌏 🌱 🌿 🌳 🌴 🌊 ☀️ 🌙 ⭐ ☁️ ❄️

🎉 งาน / ความสนุก

🎉 🎊 🎈 🎁 🎮 🎧 🎤 🎬 🎯 🎲

📊 Dashboard / Analytics

📊 📈 📉 🧮 📌 📍 🗂️ 📁 📋

🏥 โรงพยาบาล / ระบบพยาบาล

🏥 🩺 💉 🧑‍⚕️ 👩‍⚕️ 🚑 🏨 🧪 💊 🧬

👤 ผู้ใช้งาน / โปรไฟล์

👤 👥 🧑‍🤝‍🧑 🙍‍♂️ 🙍‍♀️ 🪪 🔐

📦 Stock / คลังยา / อุปกรณ์

📦 🧰 🧾 📊 📉 🔢 🏷️ ⚙️

🚨 ฉุกเฉิน / แจ้งเตือน

🚨 ⚠️ ❗ ❌ 🔥 🆘 📢

📅 นัดหมาย / ปฏิทิน

📅 🗓️ ⏰ ⏳ 📌 📍

💬 แชท / LINE / ติดต่อ

💬 🗨️ 📩 📤 📥 📱 📲

⚙️ ตั้งค่า / ระบบ

⚙️ 🛠️ 🔧 🧩 🖥️ 💻

📁 เอกสาร / รายงาน

📄 📑 📝 📚 📊 🗃️

🔍 ค้นหา / ตรวจสอบ

🔍 🔎 🧭 🧾

Smileys & Emotion

😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😙 😚 😋 😛 😝 🤪 🤨 🧐 🤓 😎 🥸 🤩 🥳 😏 😒 😞 😔 😢 😭 😤 😡 🤯 😱 😴 🤗 🤔 🫡

Medical / Hospital

💊 💉 🩺 🏥 🧬 🧪 🩹 🩻 🚑 🧫 ⚕️ 👨‍⚕️ 👩‍⚕️ ❤️‍🩹 🏨

Pharmacy / Inventory / Stock

📦 📋 🗂️ 🏷️ 📊 📈 📉 🧾 🛒 🏪 🧰 🔖 📑 🗃️ 🏭 🚚 📥 📤

Programmer / Developer

💻 🖥️ ⌨️ 🖱️ 🧑‍💻 👨‍💻 👩‍💻 ⚙️ 🔧 🔨 🛠️ 🧠 📡 🌐 🗄️ 🔒 🐞 🚀 🔥

UI / Dashboard

📊 📈 📉 🧭 🪄 🎛️ 🖼️ 🧩 📱 💡 ✨ 🎨 🪟 🧱 🧿

Business / Office

💼 📁 📂 🗓️ 🕒 📞 🖨️ 🧮 📌 📝 📎 🧾 📇 🏢

Warning / Status

✅ ❌ ⚠️ ⛔ 🚫 🔴 🟢 🟡 🔵 🟣 🟠 ☑️ ✔️ ❗ ❓

Tech / Futuristic

🤖 🛰️ 🌌 ⚡ 🔋 🧠 🪐 ☄️ 🌐 📡 🛸 🧬

Cute

🐶 🐱 🐻 🐼 🐰 🦊 🐸 🐥 🌸 🍓 🍭 🧸 💖 ✨

Fire / Cool

🔥 ⚡ 😎 🕶️ 💥 🚀 🐉 🎯 👑 🦾

Nature

🌳 🌴 🍀 🌿 🌱 🌻 🌞 🌈 🌧️ 🌊 ⛰️

Food & Drink

🍔 🍕 🍜 🍣 🍩 ☕ 🧋 🍺 🍎 🍓 🥑

Travel

✈️ 🚗 🚕 🚄 🚢 🗺️ 🧳 🏝️ 🏕️

Symbols

❤️ 💙 💚 💛 🖤 🤍 💜 🤎 💯 ⭐ 🌟 ✨ 💫 🎉 🎊

ตัวอย่างใช้กับระบบ Pharmacy

💊 รับยาเข้า
📦 Stock Balance
🚚 Supplier
📊 Inventory Dashboard
⚠️ ยาใกล้หมดอายุ
✅ บันทึกสำเร็จ
❌ เกิดข้อผิดพลาด
🏥 ระบบคลังยาโรงพยาบาล
🧾 รายงานการเบิกจ่าย
🚀 Production Ready




| Icon | Main Menu                 | ภาษาไทย                  | ขอบเขต                                   |
| ---- | ------------------------- | ------------------------ | ---------------------------------------- |
| 📊   | **Dashboard**             | ภาพรวมงานบริการ          | ภาพรวมสถานะและงานที่ต้องดำเนินการ        |
| ✅    | **Nursing Checklists**    | ระบบตรวจสอบงานพยาบาล     | Checklist ต่าง ๆ และการตรวจความพร้อม     |
| 💉   | **Immunization Services** | งานบริการวัคซีน          | วัคซีน บันทึก นัดหมาย แจ้งเตือน          |
| 📋   | **Nursing Documentation** | บันทึกทางการพยาบาล       | บันทึกการปฏิบัติงานและข้อมูลทางการพยาบาล |
| 📄   | **Reports & Analytics**   | รายงานและวิเคราะห์ข้อมูล | รายงาน สถิติ และการวิเคราะห์             |
| 🛠️  | **System Settings**       | ตั้งค่าระบบ              | ผู้ใช้ สิทธิ์ และการตั้งค่าระบบ          |


## สมัครสมาชิกผ่าน LINE (ใช้บัญชีร่วมกับ E-StockScan)

- ตั้งค่า `LINE_CHANNEL_ID` เป็น LINE Login channel ID เดียวกับ E-StockScan
- ตั้งค่า `LINE_LIFF_ID` เป็น LIFF app ID ที่ endpoint URL ชี้มาที่ deployment ของ eNursing Smart Care System
- LIFF ต้องเปิด scope `openid` และ `profile`
- ตั้งค่า `GOOGLE_SHEET_ID` ให้ตรงกับ E-StockScan และใช้ชีต `USERS` เดียวกัน
- การสมัครใหม่จะถูกบันทึกเป็น `STATUS=PENDING`, `ROLE=USER`, `BRANCH_IDS` ว่าง จนกว่า Admin จะอนุมัติและกำหนดสิทธิ์
- LINE identity ได้จาก ID Token ที่เซิร์ฟเวอร์ตรวจสอบกับ LINE เท่านั้น
- รหัสผ่านใช้ scrypt และรองรับรูปแบบ hash เดิมร่วมกับ E-StockScan
