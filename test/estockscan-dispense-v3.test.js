// E-StockScan DISPENSE page (#estockscan-dispense) — 2026-12-03
// Loads the real browser module (ES module) with a stubbed API import and
// checks the Ver3 sticker parser and that the camera can always be stopped.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const file = path.resolve(__dirname, "../public/modules/estockscan/dispense.client.js");

async function loadModule() {
  const source = fs.readFileSync(file, "utf8").replace(
    /import \{[^}]*\} from "\.\/estockscan\.api\.js";/,
    "const getDispenseLots = async () => []; const submitDispense = async () => ({});"
  );
  return import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
}

test("Ver3 sticker text: patient, HN, vaccine name and dose (# 1 โด๊ส / Thai digits)", async () => {
  const { parseStickerText } = await loadModule();
  const a = parseStickerText("โรงพยาบาลทดสอบ\nนาย สมชาย ใจดี วันที่ 03/12/2569\nHN 0001234567\nVaccine Speeda (FS1) # 1 โด๊ส\n");
  assert.equal(a.patient_name, "นาย สมชาย ใจดี");
  assert.equal(a.hn, "0001234567");
  assert.equal(a.medicine_name, "Vaccine Speeda (FS1)");
  assert.equal(a.dose_count, "1");

  const b = parseStickerText("น ส มาลี ดีงาม HN: 12345678\nวัคซีนไข้หวัดใหญ่ # ๒ โดส");
  assert.equal(b.patient_name, "น.ส. มาลี ดีงาม");
  assert.equal(b.medicine_name, "วัคซีนไข้หวัดใหญ่");
  assert.equal(b.dose_count, "2");

  const missing = parseStickerText("ข้อความที่ไม่ใช่ Sticker");
  assert.equal(missing.patient_name, "");
  assert.equal(missing.dose_count, "");
});

test("stop/destroy never throw (old page threw ReferenceError: qrBusy is not defined)", async () => {
  const mod = await loadModule();
  const previous = globalThis.document;
  globalThis.document = { getElementById: () => null };
  try {
    await assert.doesNotReject(() => mod.destroy());
  } finally {
    globalThis.document = previous;
  }
});
