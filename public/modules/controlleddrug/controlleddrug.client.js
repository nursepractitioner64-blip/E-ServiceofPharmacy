/*********************************************************
FILE:
modules/controlleddrug/controlleddrug.client.js

หน้า Smart Controlled Drug System
ใช้ /api/dashboard/system → controlled ซึ่งมีโครงสร้างตรงกับการ์ดและตาราง
(totalItems / readyItems / missingItems / expiringItems / balances)
เดิมเรียก /api/controlleddrug/summary ที่คืนข้อมูลคนละรูปแบบ ทำให้การ์ดเป็น 0 และตารางว่าง
*********************************************************/

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

function render(d) {
  const values = {
    totalItems: d.totalItems,
    readyItems: d.readyItems,
    missingItems: d.missingItems,
    expireItems: d.expiringItems
  };

  Object.entries(values).forEach(([id, value]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(value ?? 0);
  });

  const host = document.querySelector("#systemSummaryV5");
  if (!host) return;

  const rows = (d.balances || []).map(x => `
    <tr>
      <td>${esc(x.code)}</td>
      <td>${esc(x.name)}</td>
      <td>${esc(x.balance)} ${esc(x.unit)}</td>
      <td>${esc(x.required)}</td>
      <td><span class="badge text-bg-${x.status === "READY" ? "success" : "danger"}">${esc(x.status)}</span></td>
    </tr>
  `).join("");

  host.innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h5>Controlled Drug — Stock จริง</h5>
      <span class="small text-muted">รับ ${esc(d.totalIn || 0)} / จ่าย ${esc(d.totalOut || 0)}</span>
    </div>
    <div class="table-responsive">
      <table class="table table-hover align-middle">
        <thead><tr><th>CODE</th><th>รายการ</th><th>คงเหลือ</th><th>REQ</th><th>สถานะ</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="5" class="text-center text-muted">ยังไม่มีข้อมูลยา</td></tr>`}</tbody>
      </table>
    </div>
  `;
}

function renderError(message) {
  const host = document.querySelector("#systemSummaryV5");
  if (host) {
    host.innerHTML = `<div class="text-danger">โหลดข้อมูลไม่สำเร็จ: ${esc(message)}</div>`;
  }
}

export async function init() {
  console.log("💊 Controlled Drug Loaded");

  try {
    const response = await fetch(`/api/dashboard/system?t=${Date.now()}`, {
      credentials: "same-origin",
      cache: "no-store"
    });

    const json = await response.json().catch(() => ({}));

    if (!response.ok || !json.success) {
      throw new Error(json.message || `HTTP ${response.status}`);
    }

    render(json.data?.controlled || {});
  } catch (error) {
    console.error("❌ Controlled Drug dashboard load failed:", error);
    renderError(error.message);
  }
}

export function destroy() {}
