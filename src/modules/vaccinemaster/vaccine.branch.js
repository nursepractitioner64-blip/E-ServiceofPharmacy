"use strict";

/* =========================================================
   VACCINE MOVEMENT — BRANCH RULE (shared)
   File: src/modules/vaccinemaster/vaccine.branch.js

   ใช้กฎเดียวกันทุกจุดที่อ่าน/เขียน VACCINE_MOVEMENT
   (หน้าสต็อกวัคซีน, Immunization Services, E-StockScan จ่ายวัคซีน)
   เพื่อให้ยอดคงเหลือของแต่ละสาขาตรงกันทุกหน้า

   แถวหนึ่งเป็นของสาขาใด:
   1) มี BRANCH_ID  → ใช้ BRANCH_ID (รายการใหม่ทุกรายการถูกบันทึกแบบนี้)
   2) ไม่มี BRANCH_ID (รายการเดิมก่อนรองรับหลายสาขา)
      → ใช้คอลัมน์ Location ตามกติกาเดิมของ E-StockScan:
        Location ตรงกับชื่อสาขา หรือมีชื่อสาขาอยู่ในข้อความ
        (ตรงกับ BRANCH_ID / BRANCH_CODE ได้เฉพาะแบบตรงทั้งคำ)
        ถ้าเข้าได้หลายสาขาเท่ากัน → ถือว่า "ระบุสาขาไม่ได้"
   3) ระบุไม่ได้ → ไม่ถูกนับในสาขาใดเลย (Admin ดูรายการได้จาก branch-audit)

   ระบบไม่เขียนค่า BRANCH_ID ย้อนหลังให้แถวเดิมโดยอัตโนมัติ
========================================================= */

const clean = value => String(value ?? "").trim();

function normalizeBranchText(value) {
  return clean(value)
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\s\-_.(),/\\:;|]+/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

function branchFields(branch = {}) {
  return {
    id: clean(branch.BRANCH_ID ?? branch.branchId ?? branch.id),
    code: clean(branch.BRANCH_CODE ?? branch.branchCode ?? branch.code),
    name: clean(branch.BRANCH_NAME ?? branch.branchName ?? branch.name)
  };
}

/**
 * Build a function location -> BRANCH_ID ("" when unknown or ambiguous).
 * `branches` should include inactive branches so old rows of a closed branch
 * are never attributed to another branch whose name happens to be contained.
 */
function createLocationMatcher(branches = []) {
  const entries = (branches || [])
    .map(branchFields)
    .filter(item => item.id)
    .map(item => ({
      id: item.id,
      nameKey: normalizeBranchText(item.name),
      exactKeys: [item.id, item.code, item.name].map(normalizeBranchText).filter(Boolean)
    }));

  return function locationToBranchId(location) {
    const key = normalizeBranchText(location);
    if (!key) return "";

    const exact = [...new Set(entries.filter(item => item.exactKeys.includes(key)).map(item => item.id))];
    if (exact.length === 1) return exact[0];
    if (exact.length > 1) return "";

    const contained = entries.filter(item => item.nameKey && key.includes(item.nameKey));
    if (!contained.length) return "";
    const longest = Math.max(...contained.map(item => item.nameKey.length));
    const best = [...new Set(contained.filter(item => item.nameKey.length === longest).map(item => item.id))];
    return best.length === 1 ? best[0] : "";
  };
}

/**
 * row: object with branchId/BRANCH_ID and location/Location/LOCATION
 * returns { branchId, source } where source is "BRANCH_ID" | "LOCATION" | ""
 */
function resolveMovementBranch(row = {}, locationToBranchId = null) {
  const explicit = clean(row.branchId ?? row.BRANCH_ID);
  if (explicit) return { branchId: explicit, source: "BRANCH_ID" };
  const location = clean(row.location ?? row.Location ?? row.LOCATION);
  const legacy = typeof locationToBranchId === "function" ? locationToBranchId(location) : "";
  return legacy ? { branchId: legacy, source: "LOCATION" } : { branchId: "", source: "" };
}

function belongsToBranch(row, branchId, locationToBranchId) {
  const wanted = clean(branchId);
  if (!wanted) return false;
  return resolveMovementBranch(row, locationToBranchId).branchId === wanted;
}

/**
 * Summary for administrators. `rows` are normalized movement rows.
 */
function summarizeBranchAssignment(rows = [], locationToBranchId = null, { sampleLimit = 200 } = {}) {
  const byBranch = {};
  const unassigned = [];
  for (const row of rows || []) {
    if (!clean(row.movementId) && !clean(row.code)) continue;
    const { branchId, source } = resolveMovementBranch(row, locationToBranchId);
    if (!branchId) {
      unassigned.push(row);
      continue;
    }
    const bucket = byBranch[branchId] || (byBranch[branchId] = { branchId, byBranchId: 0, byLocation: 0 });
    if (source === "BRANCH_ID") bucket.byBranchId += 1;
    else bucket.byLocation += 1;
  }
  return {
    byBranch,
    unassignedCount: unassigned.length,
    unassignedSample: unassigned.slice(0, sampleLimit).map(row => ({
      movementId: clean(row.movementId),
      type: clean(row.type),
      date: clean(row.date),
      code: clean(row.code),
      name: clean(row.name),
      lot: clean(row.lot),
      qty: Number(row.qty || 0),
      location: clean(row.location),
      user: clean(row.user)
    }))
  };
}

module.exports = {
  clean,
  normalizeBranchText,
  createLocationMatcher,
  resolveMovementBranch,
  belongsToBranch,
  summarizeBranchAssignment
};
