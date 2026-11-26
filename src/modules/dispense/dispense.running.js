const repository = require("./dispense.repository");
const { withSequenceLock } = require("../../utils/running/sequence-lock");
const { getBangkokDateParts } = require("../../utils/running/bangkok-date");
const { maxAnnualSequence, formatAnnualNumber } = require("../../utils/running/annual-number-format");

async function getMovementId() {
  return withSequenceLock("STOCK_MOVEMENT:MOVEMENT_ID", async () => {
    const now = new Date();
    const { yyyy: year } = getBangkokDateParts(now);
    const rows = await repository.getInventoryMovements();
    const values = (rows || []).map(row => row.MOVEMENT_ID || row.movementId);
    // ต้องใช้ prefix เดียวกับที่บันทึก (MOVID) มิฉะนั้นเลขจะไม่ขยับและได้ -00001 ซ้ำทุกครั้ง
    const next = maxAnnualSequence(values, "MOVID", year) + 1;
    return formatAnnualNumber("MOVID", next, now);
  });
}

async function getRefNo() {
  return withSequenceLock("STOCK_MOVEMENT:RCOUT", async () => {
    const now = new Date();
    const { yyyy: year } = getBangkokDateParts(now);
    const rows = await repository.getInventoryMovements();
    const values = (rows || []).map(row => row.REF_NO || row.refNo);
    const next = maxAnnualSequence(values, "RCOUT", year) + 1;
    return formatAnnualNumber("RCOUT", next, now);
  });
}

module.exports = { getMovementId, getRefNo };
