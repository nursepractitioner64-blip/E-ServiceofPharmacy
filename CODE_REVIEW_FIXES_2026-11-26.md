# Code Review & Fixes — 26 พ.ย. 2026 (ต่อจาก V6)

ผลทดสอบ: `npm test` → **166/166 ผ่าน** (ก่อนแก้ 122/136 ผ่าน, ล้ม 14) — รวมรอบทบทวน Equipment 2 ธ.ค. 2026

## ⚠️ ต้องทำทันทีหลังรับไฟล์

1. **เปลี่ยน secret ทั้งหมด** — ZIP V6 แนบ `.env` และ `service-account.json` มาด้วย
   - สร้าง Google Service Account key ใหม่ แล้วลบ key เดิมใน Google Cloud Console
   - เปลี่ยน `LINE_CHANNEL_SECRET`, `LINE_CHANNEL_ACCESS_TOKEN`, `SESSION_SECRET`, รหัสผ่านฐานข้อมูลใน `DATABASE_URL`
   - เปลี่ยนรหัสผ่าน Admin ที่สร้างจาก `AUTH_BOOTSTRAP_ADMIN_PASSWORD` แล้วลบค่านี้ออกจาก environment
2. ZIP ชุดนี้ **ไม่มี** `.env`, `service-account.json`, `.git`, `node_modules` — ให้คัดลอก `.env` เดิม (หลังเปลี่ยน secret) กลับมาเอง แล้วรัน `npm install`
3. ดูตัวแปรที่ต้องตั้งทั้งหมดใน `.env.example`

## ความปลอดภัย

| ปัญหา | แก้ไข |
|---|---|
| 28 API เรียกได้โดยไม่ล็อกอิน เช่น `DELETE /api/inventory-master/:code`, `DELETE /api/vaccine-master/:code`, `POST /api/receivedrug`, `POST /api/dispense/upload` (ข้อมูลผู้ป่วย + เลขบัตรประชาชน), `/api/stock/balance`, `/api/dashboard/unified` | เพิ่ม `requireAuth` ทุก route ยกเว้น flow login/สมัคร; การลบข้อมูลหลัก (Inventory/Vaccine Master) ต้องเป็น Admin; upload ต้องเลือกสาขา |
| `app.use("/modules/sticker-print", express.static(src/...))` เปิดให้ดาวน์โหลด source ฝั่ง server | เสิร์ฟเฉพาะ `sticker.view.html` และ `sticker.js` |
| Formula injection: ข้อความที่ขึ้นต้นด้วย `=` ถูกบันทึกเป็นสูตรใน Google Sheets (`USER_ENTERED`) | `sanitizeCellValue()` ใน `config/google.js` และใช้กับ appendRow/updateRow, dispense, temperature, emergency remark |
| XSS: หน้า Receive Drug, Drug Balance, Dispense, Receive Stock, Controlled Drug แสดงข้อมูลจากชีตด้วย innerHTML โดยไม่ escape | เพิ่ม `esc()` และเลิกฝัง JSON ใน `onclick` |
| LINE login/link ไม่ตรวจ nonce | ตรวจ ID token + nonce ทุก intent ใน callback |
| Log ข้อมูลผู้ป่วย (CID/ชื่อ/วันเกิด) ตอนอัปโหลด และ log ทั้งแถวทุกครั้งที่เขียนชีต | ลบการ log ข้อมูลส่วนบุคคล |
| ไม่มี security header | เพิ่ม `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Cache-Control: no-store` สำหรับ API, ปิด `x-powered-by` |

## ข้อผิดพลาดเชิงตรรกะ/ข้อมูล

| ปัญหา | ผลกระทบ | แก้ไข |
|---|---|---|
| `dispense.running.getMovementId` อ่าน prefix `MOV` แต่เขียน `MOVID` | MOVEMENT_ID เป็น `-00001` ทุกครั้ง | ใช้ `MOVID` |
| Upload DRUG_OPD เรียกออกเลขต่อแถวแต่ยังไม่เขียนชีต | REF_NO/MOVEMENT_ID ซ้ำกันทั้งชุด | ออกเลขครั้งเดียวแล้วเพิ่มทีละ 1 ภายใต้ lock |
| ตรวจนำเข้าซ้ำเทียบกับ TARGET ทั้งข้อความ vs CID | อัปโหลด ZIP เดิมซ้ำได้ | เทียบ DATE + CODE + CID |
| Upload ไม่บันทึก `BRANCH_ID` | — | บันทึกสาขาของผู้อัปโหลด |
| หน้า Receive Drug ไม่เคยเติม hidden field `code` | DRUG_RECEIVE / STOCK_MOVEMENT ไม่มี CODE → ยอดคงเหลือผิด | เติม CODE + ตรวจข้อมูลฝั่ง server + ชื่อ/หน่วยจาก DRUG_MASTER + ผู้บันทึกจาก session |
| Daily Check ใช้ `getDate()` ของ server กับเวลา ISO UTC | บน Render (UTC) การตรวจ 00:00–06:59 น. ไปอยู่วันก่อน | แปลงเป็นวันที่ Asia/Bangkok |
| Admin เลือก "ภาพรวมทุกสาขา (ALL)" แล้วทุกหน้าที่ต้องใช้สาขา error | เอกสาร ADMIN_BRANCH_VISIBILITY_FIX บอกว่าแก้แล้ว แต่โค้ดถูกเขียนทับ | ใช้ตามเอกสาร: ไม่รับ ALL, Admin กลับไปสาขาแรกที่ใช้งานได้ |
| SQL `remapBranchId` อ้าง alias `item` ที่ไม่มีอยู่ | เปลี่ยน BRANCH_ID แล้ว session ไม่ถูก remap | ใช้ `value` |
| `updateRow()` เขียนทับคอลัมน์ที่ไม่ได้ส่งมาเป็นค่าว่าง | แก้ Vaccine Master แล้วคอลัมน์อื่นหาย | อัปเดตเฉพาะคอลัมน์ที่ส่งมา (อ่านค่าเดิมแบบ FORMULA) |
| หน้า Controlled Drug เรียก API ที่คืนข้อมูลคนละรูปแบบ | การ์ดเป็น 0 ตารางว่าง | ใช้ `/api/dashboard/system` → `controlled` |
| `/api/dashboard/system` ส่วน emergency รวมทุกสาขา | — | กรองตามสาขาที่เลือก + REQUIRED ของสาขา |
| `inventorymaster` ใช้ได้เฉพาะ env EMAIL+KEY | ถ้าใช้ `GOOGLE_SERVICE_ACCOUNT` (JSON) หรือไฟล์ key → หน้า Inventory Master ใช้ไม่ได้ | ใช้ credential ชุดเดียวกับ `config/google.js` |
| `modal.js` เรียก `window.closeReceiveModal()` ทุกครั้งที่กด Esc | TypeError ในทุกหน้าที่ไม่ใช่ Receive Drug | ตรวจว่ามีฟังก์ชันก่อน |
| `index.html` ลิงก์ `vaccinemaster.css` ที่ไม่มีอยู่ | 404 ทุกครั้งที่เปิดระบบ | ลบลิงก์ |
| SPA fallback ส่ง `index.html` แทนไฟล์ .js/.css ที่หาย | error MIME type ที่หาสาเหตุยาก | ไฟล์ที่มีนามสกุลแต่ไม่พบ → 404 |
| JSON ผิดรูปแบบ → 500 | — | 400 / 413 ตามจริง |
| กดเมนูเร็ว ๆ ระหว่างหน้ากำลังโหลด | init ของ module เก่าทำงานบน view ใหม่ | navigation token ใน `app.js` |

## ประสิทธิภาพ (Google Sheets quota)

- Cache รายชื่อสาขา (`BRANCH`) และผู้ใช้ (`USERS`) 15 วินาที ล้าง cache ทันทีเมื่อแก้ไขผ่านระบบ — เดิมทุก API ที่ใช้ `requireBranch` อ่านชีต BRANCH ใหม่ทุกครั้ง
- Temperature Check ตรวจ/สร้างชีตครั้งเดียวต่อ process (เดิม 6 API call ต่อ request)

## UI

- หน้า Emergency Checklist: เพิ่มปุ่ม **Daily Check** / **Controlled Drug** และการ์ดสรุปของสาขาปัจจุบัน
- ช่อง "ผู้ใช้งาน" ในหน้ารับยา Controlled Drug เติมชื่อผู้ล็อกอินอัตโนมัติ (แก้ไม่ได้)

## ไฟล์ที่ลบ (ไม่มีส่วนใดอ้างอิง)

`public/assets/js/css/` (CSS ซ้ำทั้งโฟลเดอร์), `public/assets/js/core/` (router ตัวเก่า), `api.js`, `utils.js`,
`emergencycheck.view.js`, `emergencycheck2.*.js`, `receivestock.api.js` (มี top-level fetch ไป endpoint ที่ไม่มี),
`receivestock.view.js`, `receivedrug.api.js`/`receivedrug.view.js` (ไฟล์ว่าง), `vaccinemasterstock.view copy.js`,
`stockscan-session` ฝั่งหน้าเว็บ (API ไม่ได้ mount; ใช้ `estockscan-session` แทน), `dashboard-unified.html`,
`unified-dashboard.client.js`, `dispense.upload.js`, `controlleddrug.api.js`, `layout.html`,
`src/modules/controlleddrug/dailycheck/` (สำเนาของ dailycheck ที่ไม่ได้ mount), `src/modules/movement/`

## Test

- ใหม่: `test/security-route-auth.test.js` (ไล่ทุก route จริง), `test/dispense-upload-numbering.test.js`, `test/review-fixes.test.js`
- ปรับ test ที่ล้าสมัย (มาจาก E-StockScan หรือขัดกับการออกแบบปัจจุบัน): `emergency-multibranch`, `inventory-stock`, `temperaturecheck-two-view` (ข้อ 3–4), `persistent-auth-session` (ALL)

## ยังไม่ได้แก้ (ต้องตัดสินใจก่อน)

**หน้า Drug Dispense (Controlled Drug) บันทึกผิด ledger** — การจ่ายแบบกรอกฟอร์มใช้ `/api/dispense` ซึ่งเขียน `INVENTORY_MOVEMENT` (คลัง Emergency) และหา LOT จาก `INVENTORY_MOVEMENT`
แต่การรับยา Controlled Drug และหน้า Drug Balance ใช้ `STOCK_MOVEMENT` ผลคือยา Controlled Drug ที่รับเข้าจะไม่มี LOT ให้เลือกตอนจ่าย และการจ่ายจะไม่ไปหักยอดใน Drug Balance
ต้องยืนยันว่าต้องการให้ Controlled Drug ใช้ `STOCK_MOVEMENT` ทั้งรับ–จ่าย–คงเหลือหรือไม่ ก่อนแก้ เพราะกระทบข้อมูลจริงในชีต

ยังไม่ได้ทดสอบกับ Google Sheets จริง — ทดสอบด้วย unit test, ไล่ route จริง และรัน server กับ PostgreSQL ในเครื่อง ควรทดสอบกับสำเนาชีตก่อนใช้งานจริง


## ทบทวนโมดูล Equipment — 2 ธ.ค. 2026 (V6.2)

| ปัญหา | ผลกระทบ | แก้ไข |
|---|---|---|
| `loadContext()` เขียนค่าลง `#eqCurrentBranch`, `#eqScanMessage`, `#eqStartScanner` ซึ่งถูกลบออกจาก view เมื่อ 15 พ.ย. | หน้า Equipment error ทันทีที่เปิด: ไม่โหลด Master/รายการ/รายงาน, แท็บ Master ของ Admin ถูกซ่อน, dropdown ประเภทอุปกรณ์ว่าง ลงทะเบียนเครื่องไม่ได้ | ตรวจว่ามี element ก่อนเขียน |
| `.eq-result-card{display:flex}` ทับ attribute `hidden` | การ์ด "บันทึกผลสำเร็จ ✓" แสดงตั้งแต่ก่อนกดบันทึก | CSS `[hidden]{display:none!important}` สำหรับการ์ด |
| NUMBER ที่ "ไม่ใช้ตัดสินผล" และไม่มี min/max | ตรวจเครื่องนั้นไม่ได้เลย (HTTP 500) | บันทึกเป็นค่าอ่านอย่างเดียว (NA) |
| Checklist editor ไม่ตรวจ SELECT ไม่มีตัวเลือก, ค่าผ่านไม่อยู่ในตัวเลือก, min > max, ตัวเลขไม่ถูกต้อง | แบบตรวจที่ตอบไม่ได้หรือไม่มีวันผ่าน | ตรวจก่อนสร้างเวอร์ชันใหม่ |
| PHOTO บังคับตอบไม่ถูกบังคับ, ลิงก์รูปไม่ตรวจ | — | บังคับ และรับเฉพาะ http(s) |
| ข้อผิดพลาดจากการกรอกคืน 500 | แยกปัญหาผู้ใช้กับปัญหาระบบไม่ได้ | 400 / 409 |
| Admin ออก Checklist เวอร์ชันใหม่ระหว่างที่ผู้ตรวจกรอกอยู่ | ข้อความ "กรุณาตอบ" ที่ทำให้งง | ส่งเวอร์ชันไปตรวจ ได้ 409 "กรุณาสแกน QR ใหม่" |
| บันทึก header ก่อน detail | ถ้าล้มกลางทาง มีผลตรวจที่ไม่มีรายละเอียด | เขียน detail ก่อน header |
| สถานะ/รอบตรวจรับค่าอะไรก็ได้, ลบรหัสเครื่องเป็นค่าว่างได้ | ข้อมูลผิดรูปแบบ | ตรวจ ACTIVE/INACTIVE, 1–365, DAY/WEEK/MONTH |
| รายงานรายเดือนใช้เฉพาะเครื่องที่ ACTIVE ณ ปัจจุบัน | เพิ่มเครื่องใหม่แล้ววันก่อนหน้ากลายจาก ✓ เป็น ◐; ปิดใช้งานเครื่องแล้วผล ✕ ในอดีตหายไป | นับเครื่องตั้งแต่วันลงทะเบียนถึงวันปิดใช้งาน (ประมาณจาก UPDATED_AT) |
| ไม่มีหน้าจอปิดใช้งานเครื่อง/Master | เลิกใช้เครื่องไม่ได้ รายงานแสดง "ยังไม่ตรวจ" ตลอด | เพิ่มช่องสถานะในโหมดแก้ไข และตัวเลือก "แสดงที่ปิดใช้งาน" |
| กดบันทึกซ้ำได้ | ลงทะเบียนเครื่องซ้ำ/Checklist ซ้ำเวอร์ชัน | ปิดปุ่มระหว่างบันทึก |
| Modal ผลตรวจแสดง UUID แทนรหัสเครื่อง, ออกจากหน้าตอน modal เปิดแล้วหน้าเลื่อนไม่ได้ | — | แสดงรหัสเครื่อง, ปิด modal/ล้าง timer/ลบ hook ใน destroy |

ยังเปิดอยู่: **ไม่มีโมดูลใดเรียก `openEquipmentInspectionByQr` หรือส่ง event `equipment:qr-scanned`** จึงเริ่มตรวจอุปกรณ์จากหน้าจอไม่ได้ ต้องเลือกว่าจะให้สแกนจากที่ใด

### ปรับหน้าจอแก้ไขรายการตรวจ (2 ธ.ค. 2026)

ผู้ใช้หาไม่เจอว่าแก้รายการตรวจที่ไหน: ปุ่มเดิมชื่อ "Checklist" อยู่ในแท็บ Equipment Master (เฉพาะ Admin) ซึ่งใน V6 ไม่แสดงเลยเพราะบั๊กหน้า error ตอนเปิด
- ปุ่ม **แก้ไขรายการตรวจ** (สีหลัก) ในตาราง Master + คอลัมน์ "รายการตรวจ" บอกจำนวนข้อ/เวอร์ชัน หรือ "ยังไม่มีรายการตรวจ"
- กล่องอธิบายขั้นตอนบนแท็บ Master, ปุ่มลัด **รายการตรวจ** ในรายการอุปกรณ์ของสาขา (Admin)
- ตัวแก้ไขแสดงเฉพาะช่องที่ใช้กับรูปแบบคำตอบที่เลือก, ลำดับ "ข้อ 1, 2, …", เลื่อนขึ้น/ลง, ปุ่มปิด
- ทดสอบใน Chrome จริง (mock API): Admin/Staff, เปลี่ยนชนิดคำตอบ, เพิ่ม/เลื่อน/บันทึก, การ์ดผลตรวจไม่โผล่ก่อนบันทึก
