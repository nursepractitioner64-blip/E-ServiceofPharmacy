const repo = require("./receivedrug.repository");
const { withSequenceLock } = require("../../utils/running/sequence-lock");
const { getBangkokDateParts } = require("../../utils/running/bangkok-date");
const { maxAnnualSequence, formatAnnualNumber } = require("../../utils/running/annual-number-format");

exports.getDrugMaster = async () => repo.getDrugMaster();
exports.getList = async () => repo.getReceiveList();

function dateParts(now = new Date()) {
  const { yyyy, dateKey } = getBangkokDateParts(now);
  return { yyyy, dateKey };
}

function maxSequenceFromRows(rows, field, prefix, year) {
  const values = (rows || []).map(row => {
    if (field === "MOVEMENT_ID") return row?.MOVEMENT_ID ?? row?.movementId;
    if (field === "RECEIVE_NO") return row?.RECEIVE_NO ?? row?.receiveNo;
    return row?.[field];
  });
  return maxAnnualSequence(values, prefix, year);
}

async function buildNextReceiveNo(now = new Date()) {
  const { yyyy, dateKey } = dateParts(now);
  const rows = await repo.getReceiveList();
  const max = maxSequenceFromRows(rows, "RECEIVE_NO", "RCIC", yyyy);
  return formatAnnualNumber("RCIC", max + 1, now);
}

async function buildNextMovementNo(now = new Date()) {
  const { yyyy, dateKey } = dateParts(now);
  const rows = await repo.getStockMovements();
  const max = maxSequenceFromRows(rows, "MOVEMENT_ID", "MV", yyyy);
  return formatAnnualNumber("MV", max + 1, now);
}

// Preview endpoints: actual create() recalculates under a lock before writing.
exports.getRunningNo = async () => buildNextReceiveNo();
exports.getMovementRunningNo = async () => buildNextMovementNo();

function validationError(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function cleanText(value) {
  return value === undefined || value === null ? "" : String(value).trim();
}

// ตรวจสอบข้อมูลรับยา Controlled Drug ก่อนเขียนลง DRUG_RECEIVE + STOCK_MOVEMENT
// (เดิมไม่มีการตรวจ ทำให้บันทึกแถวที่ไม่มี CODE หรือจำนวนติดลบได้)
async function normalizeReceiveInput(data = {}) {
  const record = {
    dateIn: cleanText(data.dateIn),
    code: cleanText(data.code).toUpperCase(),
    name: cleanText(data.name),
    qty: Number(data.qty),
    unit: cleanText(data.unit),
    lot: cleanText(data.lot),
    exp: cleanText(data.exp),
    supplier: cleanText(data.supplier),
    user: cleanText(data.user)
  };

  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.dateIn)) throw validationError("กรุณาระบุวันที่รับยาให้ถูกต้อง");
  if (!record.code) throw validationError("กรุณาเลือกรายการยา");
  if (!Number.isFinite(record.qty) || record.qty <= 0) throw validationError("จำนวนรับเข้าต้องมากกว่า 0");
  if (!record.lot) throw validationError("กรุณาระบุ LOT");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.exp)) throw validationError("กรุณาระบุวันหมดอายุให้ถูกต้อง");
  if (!record.user) throw validationError("ไม่พบตัวตนผู้บันทึก กรุณาเข้าสู่ระบบใหม่");

  // ใช้ชื่อ/หน่วยจาก DRUG_MASTER เป็นหลัก เพื่อให้ยอดคงเหลือรวมตาม CODE ได้ถูกต้อง
  const master = await repo.getDrugMaster();
  const drug = (master || []).find(row => cleanText(row.CODE).toUpperCase() === record.code);
  if (!drug) throw validationError(`ไม่พบรหัสยา ${record.code} ใน DRUG_MASTER`);
  record.name = cleanText(drug.NAME) || record.name;
  record.unit = cleanText(drug.UNIT) || record.unit;

  return record;
}

exports.create = async (data = {}) => withSequenceLock("DRUG_RECEIVE:annual-running", async () => {
  const input = await normalizeReceiveInput(data);
  const receiveNo = await buildNextReceiveNo();
  const record = { ...input, receiveNo };
  await repo.insertReceiveDrug(record);

  const movementId = await buildNextMovementNo();
  record.movementId = movementId;
  await repo.insertStockMovement(record);

  return { receiveNo, movementId };
});
