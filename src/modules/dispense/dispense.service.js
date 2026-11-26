const AdmZip = require("adm-zip");
const repository = require("./dispense.repository");
const mapper = require("./dispense.mapper");
const running = require("./dispense.running");
const { withSequenceLock } = require("../../utils/running/sequence-lock");
const { getBangkokDateParts } = require("../../utils/running/bangkok-date");
const { maxAnnualSequence, formatAnnualNumber } = require("../../utils/running/annual-number-format");

// จำกัดขนาดไฟล์หลังแตก ZIP ป้องกัน zip bomb (ไฟล์ 43 แฟ้มปกติไม่ถึงระดับนี้)
const MAX_UNZIPPED_BYTES = 200 * 1024 * 1024;

function digitsOnly(value) {
  return String(value ?? "").replace(/\D/g, "");
}

// TARGET ที่บันทึกไว้มีรูปแบบ "คำนำหน้า ชื่อ สกุล วันเกิด CID" จึงใช้ token สุดท้ายเป็น CID
function cidFromTarget(target) {
  const parts = String(target ?? "").trim().split(/\s+/);
  const last = parts[parts.length - 1] || "";
  return /^\d{13}$/.test(last) ? last : String(target ?? "").trim();
}

function duplicateKey(date, code, cid) {
  return [digitsOnly(date) || String(date ?? "").trim(), String(code ?? "").trim().toUpperCase(), String(cid ?? "").trim()].join("|");
}

const { mapToSchema } = require("../../config/mapping.engine");

// =========================
// HELPERS
// =========================

function formatPrename(code) {
  const map = {
    "001": "เด็กชาย",
    "002": "เด็กหญิง",
    "003": "นาย",
    "004": "นางสาว",
    "005": "นาง"
  };
  return map[String(code || "").trim()] || "";
}

function formatBirth(v) {
  if (!v) return "";
  const s = String(v);
  if (s.length !== 8) return s;
  return `${s.slice(6, 8)}/${s.slice(4, 6)}/${s.slice(0, 4)}`;
}

function clean(v) {
  const s = String(v || "").trim();
  if (!s || s === "0" || s === "-") return "";
  return s;
}

function buildLocationKey(addr) {
  return [
    addr?.CHANGWAT,
    addr?.AMPUR,
    addr?.TAMBON
  ]
    .map(v => String(v || "").trim().padStart(2, "0"))
    .join("");
}

// =========================
// MAIN UPLOAD
// =========================

async function uploadDrugOpd(buffer, context = {}) {
  // ทำงานภายใต้ lock เดียวกับการออกเลข RCOUT เพื่อไม่ให้เลขซ้ำเมื่ออัปโหลดพร้อมกัน
  return withSequenceLock("STOCK_MOVEMENT:RCOUT", () => uploadDrugOpdLocked(buffer, context));
}

async function uploadDrugOpdLocked(buffer, context = {}) {

  console.log("ZIP SIZE:", buffer.length);

  const [drugMaster, locationMaster, existingMovements, existingLogs, inventoryMovements] =
    await Promise.all([
      repository.getDrugMaster(),
      repository.getLocationMaster(),
      repository.getStockMovements(),
      repository.getDispenseLogs().catch(() => []),
      repository.getInventoryMovements().catch(() => [])
    ]);

  // กันนำเข้าซ้ำ: เทียบ DATE + CODE + CID (เดิมเทียบกับ TARGET ทั้งข้อความ จึงไม่เคยตรงกัน)
  const existingSet = new Set(
    (existingMovements || []).map(r =>
      duplicateKey(r.date, r.code, cidFromTarget(r.target))
    )
  );

  // ออกเลขครั้งเดียวจากข้อมูลปัจจุบัน แล้วเพิ่มทีละ 1 ภายใน batch
  // (เดิมเรียก getRefNo/getMovementId ต่อแถว แต่ยังไม่ได้เขียนชีต ทำให้ได้เลขเดียวกันทั้ง batch)
  const now = new Date();
  const { yyyy: year } = getBangkokDateParts(now);
  let refSequence = Math.max(
    maxAnnualSequence((existingMovements || []).map(r => r.refNo), "RCOUT", year),
    maxAnnualSequence((existingLogs || []).map(r => r.refNo), "RCOUT", year),
    maxAnnualSequence((inventoryMovements || []).map(r => r.REF_NO), "RCOUT", year)
  );
  let movementSequence = maxAnnualSequence((existingMovements || []).map(r => r.movementId), "MOVID", year);
  const nextRefNo = () => formatAnnualNumber("RCOUT", ++refSequence, now);
  const nextMovementId = () => formatAnnualNumber("MOVID", ++movementSequence, now);
  const branchId = String(context.branchId || "").trim();

  const zip = new AdmZip(buffer);
  const entries = zip.getEntries();

  const unzippedBytes = entries.reduce((total, entry) => total + Number(entry.header?.size || 0), 0);
  if (unzippedBytes > MAX_UNZIPPED_BYTES) {
    const err = new Error("ไฟล์ ZIP มีขนาดหลังแตกไฟล์ใหญ่เกินกำหนด");
    err.status = 413;
    throw err;
  }

  let drugOpdRows = [];
  let persons = [];
  let addresses = [];

  for (const entry of entries) {
    if (entry.isDirectory) continue;

    const name = entry.entryName.toLowerCase();
    const text = entry.getData().toString("utf8");

    if (name.includes("drug_opd")) {
      drugOpdRows = mapper.parseDrugOpd(text);
    }

    if (name.includes("person")) {
      persons = mapper.parsePerson(text);
    }

    if (name.includes("address")) {
      addresses = mapper.parseAddress(text);
    }
  }

  // =========================
  // MAPS
  // =========================

  const personMap = new Map();
  const addressMap = new Map();
  const locationMap = new Map();
  const drugMap = new Map();

  for (const p of persons) {
    const cid = String(p.CID || "").trim();
    if (cid) personMap.set(cid, p);
  }

  for (const a of addresses) {
    const cid = String(a.CID || "").trim();
    if (!cid) continue;

    if (!addressMap.has(cid)) addressMap.set(cid, []);
    addressMap.get(cid).push(a);
  }

  for (const l of locationMaster) {
    const key = String(l.code || l.CODE || "").trim();
    const value = String(l.name || l.NAME || "").trim();
    if (key) locationMap.set(key, value);
  }

  for (const r of drugOpdRows) {
    const keys = [r.DNAME, r.DIDSTD, r.CODE]
      .filter(Boolean)
      .map(v => String(v).trim().toLowerCase());

    for (const k of keys) {
      if (!drugMap.has(k)) drugMap.set(k, []);
      drugMap.get(k).push(r);
    }
  }

  // =========================
  // PROCESS
  // =========================

  const dispenseLogs = [];
  const stockMovements = [];

  let count = 0;

  for (const drug of drugMaster) {

    const lookup = [drug.CODE, drug.NAME]
      .filter(Boolean)
      .map(v => String(v).trim().toLowerCase());

    let rows = [];

    for (const k of lookup) {
      rows.push(...(drugMap.get(k) || []));
    }

    // กันซ้ำ DRUG_OPD
    rows = [...new Map(
      rows.map(x => [
        [x.CID, x.SEQ, x.DATESERV, x.DNAME].join("|"),
        x
      ])
    ).values()];

    for (const r of rows) {

      const opd = mapToSchema(r, "STOCK");

      const key = duplicateKey(opd.DATE, drug.CODE, r.CID);

      // กัน import ซ้ำ MOV
      if (existingSet.has(key)) continue;
      existingSet.add(key);

      const REF_NO = nextRefNo();
      const MOVEMENT_ID = nextMovementId();

      const cid = String(r.CID || "").trim();
      const person = personMap.get(cid);
      const addr = (addressMap.get(cid) || [])[0];

      const TARGET = person
        ? [
            formatPrename(person.PRENAME),
            person.NAME,
            person.LNAME,
            formatBirth(person.BIRTH),
            person.CID
          ].join(" ")
        : "";

      const locationKey = buildLocationKey(addr);

      const LOCATION = [
        clean(addr?.HOUSENO),
        clean(locationMap.get(locationKey))
      ]
        .filter(Boolean)
        .join(" ");

      const TIME = new Date().toISOString();

      dispenseLogs.push([
        REF_NO,
        opd.DATE,
        "OUT",
        drug.CODE,
        drug.NAME,
        Number(opd.QTY || 0),
        drug.UNIT,
        "",
        "",
        TARGET,
        "SYSTEM",
        TIME
      ]);

      stockMovements.push([
        MOVEMENT_ID,
        "OUT",
        REF_NO,
        opd.DATE,
        drug.CODE,
        drug.NAME,
        Number(opd.QTY || 0),
        drug.UNIT,
        "",
        "",
        TARGET,
        "SYSTEM",
        TIME,
        branchId,
        LOCATION
      ]);

      count++;
    }
  }

  if (!dispenseLogs.length) {
    // ไม่มีรายการใหม่ (อาจนำเข้าไปแล้วทั้งหมด หรือไม่พบไฟล์ DRUG_OPD)
    const err = new Error(
      drugOpdRows.length
        ? "ไม่มีรายการใหม่ให้นำเข้า (ข้อมูลใน ZIP นี้ถูกนำเข้าแล้ว หรือไม่ตรงกับ DRUG_MASTER)"
        : "ไม่พบข้อมูล DRUG_OPD ในไฟล์ ZIP"
    );
    err.status = 400;
    throw err;
  }

  await repository.insertDispenseLog(dispenseLogs);
  await repository.insertStockMovement(stockMovements);

  return { count };
}

// =========================
// CRUD (เดิมใช้ได้เลย)
// =========================

async function getList() {
  return repository.getInventoryMovements();
}

async function getAvailableLots(code, context = {}) {
  return repository.getAvailableLots(code, context.branchId || "");
}

async function getByRefNo(refNo, context = {}) {
  return repository.getInventoryByRefNo(refNo, context.branchId || "");
}

async function createDispense(body, context) {
  return repository.createInventoryDispense(body, context);
}

async function updateDispense(refNo, body, context) {
  return repository.updateInventoryDispense(refNo, body, context);
}

async function deleteDispense(refNo, context) {
  return repository.deleteInventoryDispense(refNo, context);
}

module.exports = {
  uploadDrugOpd,
  getList,
  getAvailableLots,
  getByRefNo,
  createDispense,
  updateDispense,
  deleteDispense
};