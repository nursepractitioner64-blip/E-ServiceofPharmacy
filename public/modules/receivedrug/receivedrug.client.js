import { getCurrentUser } from "../../assets/js/auth.client.js";

/* =========================================================
   RECEIVE DRUG (Controlled Drug)
   - ส่ง CODE ของยาที่เลือกไปบันทึก (เดิม hidden field "code" ไม่ถูกเติมค่า)
   - ผู้บันทึกใช้ชื่อจาก Session (Server จะยืนยันซ้ำอีกครั้ง)
   - Escape ข้อมูลจาก Google Sheets ก่อนแสดงผล ป้องกัน XSS
========================================================= */

let receiveRows = [];

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

async function readJson(res) {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message || `HTTP ${res.status}`);
  return json;
}

export async function init() {
  console.log(
    "💊 Receive Drug Module Loaded"
  );

  document
    .getElementById("receiveForm")
    ?.addEventListener(
      "submit",
      saveReceive
    );

  window.showDetail =
    showDetail;

  window.closeDetailModal =
    closeDetailModal;

  window.openReceiveModal =
    openReceiveModal;

  window.closeReceiveModal =
    closeReceiveModal;

  await loadDrugMaster();

  bindDrugSelect();

  await loadReceiveList();
}

function fillCurrentUser() {
  const user = getCurrentUser();
  const input = document.getElementById("receiveUser");
  if (input) input.value = user?.fullName || user?.username || "";
}

function openReceiveModal() {
  document
    .getElementById("receiveModal")
    ?.classList.add("show");

  fillCurrentUser();
  loadRunningNo();
}

function closeReceiveModal() {
  document
    .getElementById("receiveModal")
    ?.classList.remove("show");
}

export async function destroy() {
  delete window.openReceiveModal;
  delete window.closeReceiveModal;
  delete window.showDetail;
  delete window.closeDetailModal;
  receiveRows = [];
}

async function loadDrugMaster() {
  const select =
    document.getElementById("drugSelect");

  if (!select) return;

  select.innerHTML =
    `<option value="">-- เลือกยา --</option>`;

  try {
    const drugs = await readJson(
      await fetch("/api/receivedrug/drugs")
    );

    (Array.isArray(drugs) ? drugs : []).forEach(drug => {
      if (!drug.CODE) return;
      const opt = document.createElement("option");
      opt.value = drug.CODE;
      opt.textContent = `${drug.CODE} - ${drug.NAME || ""}`;
      opt.dataset.name = drug.NAME || "";
      opt.dataset.unit = drug.UNIT || "";
      select.appendChild(opt);
    });
  } catch (err) {
    console.error("❌ LOAD DRUG MASTER:", err);
    alert(`โหลดรายการยาไม่สำเร็จ: ${err.message}`);
  }
}

function bindDrugSelect() {
  document
    .getElementById("drugSelect")
    ?.addEventListener("change", function () {
      const opt = this.selectedOptions[0];

      // สำคัญ: ต้องเติม CODE เพื่อให้ DRUG_RECEIVE / STOCK_MOVEMENT มีรหัสยา
      document.getElementById("code").value =
        opt?.value || "";

      document.getElementById("name").value =
        opt?.dataset?.name || "";

      document.getElementById("unit").value =
        opt?.dataset?.unit || "";
    });
}

async function loadRunningNo() {
  try {
    const data = await readJson(
      await fetch("/api/receivedrug/running")
    );

    document.getElementById("receiveNo").value =
      data.runningNo || "";
  } catch (err) {
    console.error("❌ RUNNING NO:", err);
  }
}

async function loadReceiveList() {
  const tbody =
    document.getElementById("receiveTable");

  if (!tbody) return;

  try {
    const rows = await readJson(
      await fetch("/api/receivedrug")
    );

    receiveRows = Array.isArray(rows) ? rows : [];

    if (!receiveRows.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;opacity:.6">ไม่มีข้อมูล</td></tr>`;
      return;
    }

    tbody.innerHTML = receiveRows.map((row, index) => `
      <tr>
        <td>${esc(row.DATE)}</td>
        <td>${esc(row.RECEIVE_NO)}</td>
        <td>${esc(row.NAME)}</td>
        <td>${esc(row.QTY)}</td>
        <td>${esc(row.UNIT)}</td>
        <td>${esc(row.LOT)}</td>
        <td>${esc(row.EXP)}</td>
        <td>
          <button
            type="button"
            class="psc-btn psc-btn-light"
            onclick="showDetail(${index})">
            ดู
          </button>
        </td>
      </tr>
    `).join("");
  } catch (err) {
    console.error("❌ LOAD RECEIVE LIST:", err);
    tbody.innerHTML = `<tr><td colspan="8">โหลดข้อมูลไม่สำเร็จ: ${esc(err.message)}</td></tr>`;
  }
}

let saving = false;

async function saveReceive(e) {
  e.preventDefault();
  if (saving) return;

  const form =
    document.getElementById("receiveForm");

  const formData =
    new FormData(form);

  const payload =
    Object.fromEntries(
      formData.entries()
    );

  if (!payload.code) {
    alert("กรุณาเลือกรายการยา");
    return;
  }

  const submit = form.querySelector('[type="submit"]');
  saving = true;
  if (submit) submit.disabled = true;

  try {
    const result = await readJson(
      await fetch(
        "/api/receivedrug",
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json"
          },
          body:
            JSON.stringify(payload)
        }
      )
    );

    if (!result.ok) {
      throw new Error(result.message || "บันทึกไม่สำเร็จ");
    }

    alert("บันทึกสำเร็จ");
    closeReceiveModal();
    form.reset();
    await loadReceiveList();
  } catch (err) {
    alert(err.message || "บันทึกไม่สำเร็จ");
  } finally {
    saving = false;
    if (submit) submit.disabled = false;
  }
}

function showDetail(index) {
  const row = receiveRows[Number(index)];
  if (!row) return;

  document
    .getElementById("detailContent")
    .innerHTML = `
      <div><b>เลขที่รับเข้า:</b> ${esc(row.RECEIVE_NO)}</div>
      <div><b>รหัสยา:</b> ${esc(row.CODE)}</div>
      <div><b>ชื่อยา:</b> ${esc(row.NAME)}</div>
      <div><b>จำนวน:</b> ${esc(row.QTY)}</div>
      <div><b>หน่วย:</b> ${esc(row.UNIT)}</div>
      <div><b>LOT:</b> ${esc(row.LOT)}</div>
      <div><b>EXP:</b> ${esc(row.EXP)}</div>
      <div><b>Supplier:</b> ${esc(row.SUPPLIER)}</div>
      <div><b>User:</b> ${esc(row.USER)}</div>
    `;

  document
    .getElementById("detailModal")
    .classList.add("show");
}

function closeDetailModal() {
  document
    .getElementById("detailModal")
    .classList.remove("show");
}
