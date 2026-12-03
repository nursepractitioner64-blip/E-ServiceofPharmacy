# E-StockScan DISPENSE — สแกนไม่ได้ (2026-12-03)

## อาการ
หน้า `#estockscan-dispense` เปิดกล้องได้ แต่กด "อ่าน Sticker (OCR)" แล้วขึ้น
"อ่าน Sticker ไม่สำเร็จ — qrBusy is not defined" ทุกครั้ง ปุ่ม "สแกน QR Sticker" ก็ใช้ไม่ได้
ปุ่ม "หยุด" ไม่ปิดกล้อง และกล้องยังเปิดค้างหลังออกจากหน้า

## สาเหตุ
`public/modules/estockscan/dispense.client.js` เพิ่มปุ่มสแกน QR ที่ใช้ตัวแปร `qrBusy`, `qrFrame`,
`qrDetector` โดยไม่ได้ประกาศไว้ ไฟล์นี้เป็น ES module (strict mode) จึงเกิด `ReferenceError`
ทุกครั้งที่เรียก `stopCamera()` ซึ่งถูกเรียกหลัง OCR อ่านสำเร็จ, ตอนกดหยุด และตอนออกจากหน้า
(ตรวจไฟล์ที่ใช้งานอยู่บน Render แล้วพบปัญหาเดียวกัน)

## แก้ไข — ทำงานแบบ Dispense ใน E-StockScan Ver3
- เปิดกล้อง → อ่าน Sticker (OCR ภาษาไทย+อังกฤษ) → ตรวจ/แก้ ชื่อผู้รับบริการ, ชื่อยา/วัคซีน, จำนวนโดส
  → เลือก Lot (EXP เติมอัตโนมัติ) → ยืนยันการจ่าย → สแกนรายการถัดไป
- ใช้ตัวอ่านข้อความ Sticker ชุดเดียวกับ Ver3 (เพิ่ม: ตัด "# ๑ โดส" ที่เป็นเลขไทยออกจากชื่อวัคซีน)
- นำปุ่ม "สแกน QR Sticker" ออก (Sticker ไม่มี QR เหมือน Ver3) — API `/api/estockscan/dispense/lookup/:id` ยังอยู่
- คงสิ่งที่ระบบนี้มีมากกว่า Ver3: Lot เฉพาะสาขาที่เลือก, ส่ง CODE/LOT/EXP ของ Lot ที่เลือก,
  `request_id` กันบันทึกซ้ำเมื่อกดซ้ำ, ไม่บังคับ HN
- ปิดกล้องและปิด OCR worker เมื่อออกจากหน้า; งานที่ค้างอยู่ไม่แตะหน้าจอหลังออกจากหน้า
- ไม่ส่งข้อความ OCR ทั้งก้อน (มีชื่อผู้รับบริการ) ไปที่ server

## ไฟล์
- `public/modules/estockscan/dispense.client.js` (เขียนใหม่)
- `public/views/estockscan-dispense.html` (ปุ่ม 3 ปุ่มแบบ Ver3)
- `test/estockscan-dispense-v3.test.js` (ใหม่), `test/estockscan-vaccine-qr-lookup.test.js` (ปรับ 2 ข้อที่ตรวจปุ่ม QR)

## ทดสอบ
- Chrome + กล้องจำลอง: เปิดกล้อง → อ่าน Sticker → เลือก Lot → EXP 12/31/2027 → ยืนยัน → บันทึก → กล้องเปิดรอรายการถัดไป;
  กดหยุดแล้วกล้องปิด; ออกจากหน้าแล้วกล้องและ OCR ปิด; ไม่มี error ใน console
- `node --test`: 189/190 (ข้อที่ไม่ผ่านคือ `router-structure` เรื่องไฟล์เก่า 2 ไฟล์ ไม่เกี่ยวกับหน้านี้)
- ยังไม่ได้ทดสอบ OCR กับภาพ Sticker จริง — ทดสอบด้วยข้อความ Sticker ตัวอย่างรูปแบบเดียวกับ Ver3
