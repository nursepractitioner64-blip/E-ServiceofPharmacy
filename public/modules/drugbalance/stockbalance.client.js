const API_URL = "/api/stock/balance";

// Escape ข้อมูลจาก Google Sheets ก่อนแสดงผล ป้องกัน XSS
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

export async function init() {

  console.log("📊 STOCK BALANCE INIT");

  await loadDrugDropdown();

  // ❗ เปิดหน้า = ว่างเท่านั้น
  renderTable([]);
  renderSummary({
    in: 0,
    out: 0,
    balance: 0,
    count: 0
  });

}


// =========================
// FETCH FROM SHEET
// =========================
async function loadStockBalance(drugCode = "") {

  let url = API_URL;

  if (drugCode) {
    url = `${API_URL}?code=${encodeURIComponent(drugCode)}`;
  }

  console.log("CALL:", url);

  const res = await fetch(url);
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) {
    throw new Error(json.message || `HTTP ${res.status}`);
  }

  console.log("RESULT:", json);

  renderSummary(json.data.summary);
  renderTable(json.data.rows);
}


// =========================
// DROPDOWN
// =========================
async function loadDrugDropdown() {

  try {

    const res = await fetch("/api/master");
    const drugs = await res.json();

    const select = document.getElementById("drugSelect");

    select.innerHTML =
      `<option value="">-- กรุณาเลือกยา --</option>`;

    drugs.forEach(drug => {

      select.insertAdjacentHTML(
        "beforeend",
        `
        <option value="${esc(drug.code)}">
          ${esc(drug.code)} - ${esc(drug.name)}
        </option>
        `
      );

    });

    // ✅ ใช้ onchange (แทน addEventListener กันซ้ำ event)
    select.onchange = async (e) => {

      const code = e.target.value;

      console.log("SELECTED CODE:", code);

      // ❗ ไม่เลือก = clear table
      if (!code) {

        console.log("CLEAR DATA");

        renderTable([]);
        renderSummary({
          in: 0,
          out: 0,
          balance: 0,
          count: 0
        });

        return;
      }

      // ❗ เลือกยา = filter
      try {
        await loadStockBalance(code);
      } catch (err) {
        console.error(err);
        alert(`โหลดข้อมูลคงเหลือไม่สำเร็จ: ${err.message}`);
      }

    };

  } catch (err) {

    console.error(err);

  }

}


// =========================
// SUMMARY
// =========================
function renderSummary(summary = {}) {

  document.querySelector(".db-summary").innerHTML = `
    <div class="db-card">
      <span>รับเข้า</span>
      <strong>${esc(summary.in || 0)}</strong>
    </div>

    <div class="db-card">
      <span>จ่ายออก</span>
      <strong>${esc(summary.out || 0)}</strong>
    </div>

    <div class="db-card green">
      <span>คงเหลือ</span>
      <strong>${esc(summary.balance || 0)}</strong>
    </div>

    <div class="db-card blue">
      <span>รายการ</span>
      <strong>${esc(summary.count || 0)}</strong>
    </div>
  `;
}


// =========================
// TABLE
// =========================
function parseTarget(text = "") {

  const parts = text.trim().split(/\s+/);

  if (parts.length < 3) {
    return {
      name: text || "-",
      birth: "-",
      cid: "-"
    };
  }

  const cid = parts[parts.length - 1];
  const birth = parts[parts.length - 2];
  const name = parts.slice(0, parts.length - 2).join(" ");

  return {
    name,
    birth,
    cid
  };
}


function renderTable(rows = []) {

  const tbody = document.querySelector(".db-table tbody");

  if (!rows.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center;opacity:0.5;">
          ไม่มีข้อมูล
        </td>
      </tr>
    `;
    return;
  }

  // 🔥 FIX: safe date sort
  rows = [...rows].sort((a, b) => {
    const da = (a.date || "").replaceAll("-", "");
    const db = (b.date || "").replaceAll("-", "");
    return Number(db) - Number(da);
  });

  tbody.innerHTML = rows.map(r => {

    const isIn = r.type === "IN";
    const t = parseTarget(r.target);

    return `
      <tr>

        <td>${esc(r.date || "-")}</td>

        <td>
          <span class="badge ${isIn ? "in" : "out"}">
            ${isIn ? "รับเข้า" : "จ่ายออก"}
          </span>
        </td>

        <td style="white-space: normal; line-height: 1.4;">
          ${
            isIn
              ? `<div><b>Target :</b> ${esc(r.target || "-")}</div>`
              : `
                <div><b>Name :</b> ${esc(t.name || "-")}</div>
                <div><b>Birth :</b> ${esc(t.birth || "-")}</div>
                <div><b>CID :</b> ${esc(t.cid || "-")}</div>
              `
          }
        </td>

        <td>
          <div>${esc(r.name || "-")}</div>
          <div><b>LOT :</b> ${esc(r.lot || "-")}</div>
          <div><b>EXP :</b> ${esc(r.exp || "-")}</div>
        </td>

        <td>${esc(r.in || "-")}</td>
        <td>${esc(r.out || "-")}</td>
        <td>${esc(r.balance || 0)}</td>

        <td>
          ${
            (() => {
              const raw = r.user || "-";

              if (raw === "-") return "-";

              if (r.type === "IN") {
                return `<b>ผู้รับเข้า</b> : ${esc(raw)}`;
              }

              const [doctor, staff] = raw.split("/").map(s => s.trim());

              return `
                <b>แพทย์ผู้สั่ง</b> : ${esc(doctor || "-")}<br>
                <b>ผู้รับคำสั่ง</b> : ${esc(staff || "-")}
              `;
            })()
          }
        </td>

        <td class="db-action">
          <button class="db-icon-btn edit-btn" data-id="${esc(r.movementId)}">
            <i class="fa-solid fa-pen-to-square"></i>
          </button>

          <button class="db-icon-btn delete-btn" data-id="${esc(r.movementId)}">
            <i class="fa-solid fa-trash"></i>
          </button>
        </td>

      </tr>
    `;

  }).join("");
}