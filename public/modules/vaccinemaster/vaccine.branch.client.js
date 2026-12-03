/* =========================================================
   IMMUNIZATION — ACTIVE BRANCH (shared by all vaccine pages)
   File: public/modules/vaccinemaster/vaccine.branch.client.js

   - แสดงสาขาที่กำลังปฏิบัติงานบนหัวทุกหน้าในเมนู Immunization
   - ใช้ชื่อสาขาเป็นค่าเริ่มต้นของช่อง Location (แก้ไขได้)
   - หน้า Immunization หลักแสดงจำนวนรายการเดิมที่ระบุสาขาไม่ได้

   การแยกสาขาจริงทำที่ Server (BRANCH_ID จาก session)
   ไฟล์นี้มีไว้ให้ผู้ใช้เห็นว่ากำลังดูข้อมูลของสาขาใด
========================================================= */

const STYLE_ID = "vaccine-branch-style";
let branchPromise = null;
let loadedBranch = null;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .vaccine-branch-badge{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:8px;font-size:14px;line-height:1.4}
    .vaccine-branch-badge strong{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:#e6f4f1;color:#0b5d52;border:1px solid #b7e0d7}
    .vaccine-branch-badge span{color:inherit;opacity:.9}
    .vaccine-branch-badge.is-missing strong{background:#fff4e5;color:#8a4b00;border-color:#ffd59e}
    .vaccine-branch-audit{margin:12px 0;padding:10px 14px;border-radius:10px;border:1px solid #ffd59e;background:#fffaf0;color:#5c3b00;font-size:14px;line-height:1.5}
    .vaccine-branch-audit.is-info{border-color:#cfe3f7;background:#f4f9ff;color:#1d3f63}
    .vaccine-branch-audit[hidden]{display:none!important}
    .vaccine-branch-audit details{margin-top:6px}
    .vaccine-branch-audit table{width:100%;border-collapse:collapse;margin-top:6px;font-size:13px;background:#fff}
    .vaccine-branch-audit th,.vaccine-branch-audit td{border:1px solid #eadfcd;padding:4px 6px;text-align:left}
  `;
  document.head.appendChild(style);
}

/** { branchId, name } of the session's active branch, or null */
export async function getActiveBranch() {
  if (!branchPromise) {
    branchPromise = fetch("/api/branches/selection", { credentials: "same-origin", cache: "no-store" })
      .then(response => response.json().catch(() => ({})).then(data => ({ ok: response.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) return null;
        const branchId = String(data.currentBranchId || "").trim();
        if (!branchId || branchId === "ALL") return null;
        const found = (data.data || []).find(item => String(item.branchId) === branchId);
        return { branchId, name: String(found?.name || data.currentBranchName || branchId) };
      })
      .catch(() => null)
      .then(branch => {
        loadedBranch = branch;
        // เปลี่ยนสาขาแล้วหน้าเว็บ reload อยู่แล้ว แต่กันค่าค้างกรณีอื่นด้วยการล้างหลัง 30 วินาที
        setTimeout(() => { branchPromise = null; }, 30000);
        return branch;
      });
  }
  return branchPromise;
}

/** ชื่อสาขาที่โหลดแล้ว (ใช้เป็นค่า Location เริ่มต้น) */
export function getLoadedBranchName() {
  return loadedBranch?.name || "";
}

function setLocationDefault(input, name) {
  if (!input || !name) return;
  input.defaultValue = input.defaultValue || name;   // form.reset() กลับมาเป็นชื่อสาขา
  if (!String(input.value || "").trim()) input.value = name;
  if (!input.placeholder || input.placeholder === "สถานที่จ่าย") input.placeholder = name;
}

/**
 * แสดงสาขาที่ [data-vaccine-branch] ภายใน root
 * note: ข้อความอธิบายต่อท้าย
 * locationInputIds: id ของช่อง Location ที่จะเติมชื่อสาขาเป็นค่าเริ่มต้น
 */
export async function mountVaccineBranchBadge({ root = document, note = "", locationInputIds = [] } = {}) {
  ensureStyle();
  const branch = await getActiveBranch();
  const holders = root.querySelectorAll("[data-vaccine-branch]");
  holders.forEach(holder => {
    holder.classList.add("vaccine-branch-badge");
    holder.classList.toggle("is-missing", !branch);
    holder.innerHTML = branch
      ? `<strong>📍 สาขาปฏิบัติงาน: ${esc(branch.name)}</strong>${note ? `<span>${esc(note)}</span>` : ""}`
      : `<strong>⚠️ ยังไม่ได้เลือกสาขาปฏิบัติงาน</strong><span>กรุณากดเปลี่ยนสาขาที่แถบผู้ใช้ก่อนบันทึกข้อมูลวัคซีน</span>`;
  });
  if (branch) {
    locationInputIds.forEach(id => setLocationDefault(document.getElementById(id), branch.name));
  }
  return branch;
}

/**
 * กล่องแจ้งรายการเดิมใน VACCINE_MOVEMENT ที่ระบบนับสาขาจาก Location
 * หรือระบุสาขาไม่ได้ (แสดงในหน้า Immunization หลัก)
 */
export async function mountVaccineBranchAudit(container) {
  if (!container) return null;
  ensureStyle();
  let result = null;
  try {
    const response = await fetch("/api/vaccine-master/stock/branch-audit", { credentials: "same-origin", cache: "no-store" });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body.success) return null;
    result = body.data || null;
  } catch (_) {
    return null;
  }
  if (!container.isConnected || !result) return result;

  const current = result.currentBranch || {};
  const parts = [];
  if (Number(current.byLocation) > 0) {
    parts.push(`ยอดของสาขานี้รวมรายการเดิม <b>${Number(current.byLocation)}</b> รายการที่ไม่มี BRANCH_ID ระบบนับเป็นของสาขานี้จากช่อง Location ที่ตรงกับชื่อสาขา`);
  }
  if (Number(result.unassignedCount) > 0) {
    parts.push(`มีรายการวัคซีนเดิม <b>${Number(result.unassignedCount)}</b> รายการที่ระบุสาขาไม่ได้ (ไม่มี BRANCH_ID และ Location ไม่ตรงชื่อสาขา) จึง<u>ไม่ถูกนับ</u>ในสต็อกของสาขาใด — ${Array.isArray(result.unassignedSample) ? "ตรวจสอบรายการด้านล่างแล้วเติม BRANCH_ID ในชีต VACCINE_MOVEMENT" : "กรุณาแจ้งผู้ดูแลระบบ"}`);
  }
  if (!parts.length) {
    container.hidden = true;
    return result;
  }

  let detail = "";
  if (Array.isArray(result.unassignedSample) && result.unassignedSample.length) {
    const rows = result.unassignedSample.slice(0, 50).map(row => `<tr>
      <td>${esc(row.movementId)}</td><td>${esc(row.type)}</td><td>${esc(row.date)}</td>
      <td>${esc(row.code)}</td><td>${esc(row.lot)}</td><td>${esc(row.qty)}</td><td>${esc(row.location)}</td></tr>`).join("");
    detail = `<details><summary>ดูตัวอย่างรายการที่ระบุสาขาไม่ได้ (สูงสุด 50 รายการ)</summary>
      <table><thead><tr><th>MOVEMENT_ID</th><th>TYPE</th><th>DATE</th><th>CODE</th><th>LOT</th><th>QTY</th><th>Location</th></tr></thead>
      <tbody>${rows}</tbody></table></details>`;
  }

  container.classList.add("vaccine-branch-audit");
  container.classList.toggle("is-info", !(Number(result.unassignedCount) > 0));
  container.innerHTML = parts.map(text => `<div>${text}</div>`).join("") + detail;
  container.hidden = false;
  return result;
}
