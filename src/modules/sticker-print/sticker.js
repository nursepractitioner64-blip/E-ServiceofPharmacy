/*
 * Sticker Print
 * Sticker source: INVENTORY_MOVEMENT (same ledger as SESSION count)
 * QR payload: MOVEMENT_ID
 */

const STICKER_API = "/sticker-print/api/movement";

let stickerData = [];
let filteredData = [];

// Physical sheet sizes supported by the working sticker layout.
// Each sheet contains two labels stacked vertically.
const STICKER_SIZES = {
  "88x58": { width: 88, height: 58, labelHeight: 29 },
  "80x50": { width: 80, height: 50, labelHeight: 25 }
};

function selectedStickerSize() {
  const selector = $("stickerSize");
  return STICKER_SIZES[selector?.value] || STICKER_SIZES["88x58"];
}

function applyPrintPageSize(size) {
  const pageStyleId = "stickerDynamicPageSize";
  let pageStyle = $(pageStyleId);
  if (!pageStyle) {
    pageStyle = document.createElement("style");
    pageStyle.id = pageStyleId;
    document.head.appendChild(pageStyle);
  }

  pageStyle.textContent =
    `@page { size: ${size.width}mm ${size.height}mm; margin: 0; }`;

  document.documentElement.style.setProperty(
    "--sticker-width",
    `${size.width}mm`
  );
  document.documentElement.style.setProperty(
    "--sticker-height",
    `${size.labelHeight}mm`
  );
  document.documentElement.style.setProperty(
    "--sticker-sheet-height",
    `${size.height}mm`
  );
}


function $(id) {
  return document.getElementById(id);
}


function text(value) {
  return value == null || value === "" ? "-" : String(value);
}


function escapeHtml(value) {
  return text(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}


function makeQrUrl(item) {
  // SESSION ค้นหารายการด้วย MOVEMENT_ID; ห้ามใช้ CODE|LOT|EXP เป็น QR payload
  const payload = String(item.MOVEMENT_ID || "").trim();
  if (!payload) {
    throw new Error("รายการนี้ไม่มี MOVEMENT_ID จึงไม่สามารถสร้าง QR สำหรับ SESSION ได้");
  }

  return (
    "https://api.qrserver.com/v1/create-qr-code/" +
    "?size=500x500&data=" +
    encodeURIComponent(payload)
  );
}


async function loadStickerData() {

  const res =
    await fetch(
      STICKER_API,
      {
        headers: {
          "Accept": "application/json"
        }
      }
    );

  const contentType =
    res.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    const body = await res.text();

    throw new Error(
      `Sticker API ไม่ได้ส่ง JSON ` +
      `(HTTP ${res.status}) ` +
      `ตอบกลับ: ${body.slice(0, 120)}`
    );
  }

  const json = await res.json();

  if (!res.ok || json?.ok === false) {
    throw new Error(
      json?.message ||
      `โหลดข้อมูลไม่สำเร็จ (${res.status})`
    );
  }

  stickerData =
    Array.isArray(json?.data)
      ? json.data.filter(item => String(item.MOVEMENT_ID || "").trim())
      : [];

  filteredData = [...stickerData];

  renderTable();
}


function renderTable() {

  const tbody = $("drugTable");

  if (!tbody) return;

  tbody.innerHTML = "";

  if (!filteredData.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="empty">
          ไม่พบรายการยา
        </td>
      </tr>
    `;

    return;
  }

  filteredData.forEach(item => {

    const index =
      stickerData.indexOf(item);

    const tr =
      document.createElement("tr");

    tr.innerHTML = `
      <td class="check-cell">
        <input
          type="checkbox"
          class="chk"
          value="${index}"
        >
      </td>

      <td>${escapeHtml(item.MOVEMENT_ID)}</td>
      <td>${escapeHtml(item.CODE)}</td>
      <td>${escapeHtml(item.NAME)}</td>
      <td>${escapeHtml(item.LOT)}</td>
      <td>${escapeHtml(item.EXP)}</td>
    `;

    tbody.appendChild(tr);
  });

  updateMasterCheck();
}


function updateMasterCheck() {

  const master = $("masterCheck");

  if (!master) return;

  const checks =
    Array.from(
      document.querySelectorAll(".chk")
    );

  const checked =
    checks.filter(
      checkbox => checkbox.checked
    ).length;

  master.checked =
    checks.length > 0 &&
    checked === checks.length;

  master.indeterminate =
    checked > 0 &&
    checked < checks.length;
}


function selectedItems() {

  return Array.from(
    document.querySelectorAll(".chk:checked")
  )
    .map(
      checkbox =>
        stickerData[
          Number(checkbox.value)
        ]
    )
    .filter(Boolean);
}


function buildSticker(item) {

  const label =
    document.createElement("div");

  label.className = "label";

  label.innerHTML = `
    <div class="left">
      <div class="code">
        ${escapeHtml(item.CODE)}
      </div>

      <div class="name">
        ${escapeHtml(item.NAME)}
      </div>

      <div class="lot">
        ID: ${escapeHtml(item.MOVEMENT_ID)}
      </div>

      <div class="lot">
        LOT: ${escapeHtml(item.LOT)}
      </div>

      <div class="exp">
        EXP: ${escapeHtml(item.EXP)}
      </div>
    </div>

    <div class="right">
      <img
        class="qr"
        src="${escapeHtml(makeQrUrl(item))}"
        alt="QR"
      >

      <div class="user">
        ${escapeHtml(item.USER)}
      </div>
    </div>
  `;

  return label;
}


function buildPrintArea(items) {

  const printArea = $("printArea");

  if (!printArea) return;

  printArea.innerHTML = "";

  const size = selectedStickerSize();
  const sheetHeight = size.height;
  printArea.style.width = `${size.width}mm`;
  printArea.dataset.stickerSize = `${size.width}x${size.height}`;
  applyPrintPageSize(size);

  for (
    let i = 0;
    i < items.length;
    i += 2
  ) {

    const sheet =
      document.createElement("div");

    sheet.className = "sheet";
    sheet.style.width = `${size.width}mm`;
    sheet.style.height = `${sheetHeight}mm`;

    items
      .slice(i, i + 2)
      .forEach(item => {
        const label = buildSticker(item);
        label.style.width = `${size.width}mm`;
        label.style.height = `${size.labelHeight}mm`;
        label.style.flexBasis = `${size.labelHeight}mm`;
        sheet.appendChild(label);
      });

    printArea.appendChild(sheet);
  }
}


function printSelected() {

  const items =
    selectedItems();

  if (!items.length) {
    alert(
      "กรุณาเลือกรายการยาที่ต้องการพิมพ์"
    );

    return;
  }

  buildPrintArea(items);

  /*
   * รอ QR image โหลดก่อนสั่งพิมพ์
   * เพื่อป้องกันหน้าพิมพ์ออกมาเป็นช่องว่าง
   */
  const images =
    Array.from(
      document.querySelectorAll(
        "#printArea img.qr"
      )
    );

  const pending =
    images
      .filter(img => !img.complete)
      .map(
        img =>
          new Promise(resolve => {
            img.addEventListener(
              "load",
              resolve,
              { once: true }
            );

            img.addEventListener(
              "error",
              resolve,
              { once: true }
            );
          })
      );

  Promise
    .all(pending)
    .then(() => window.print());
}


function bindStickerEvents() {

  const searchBox = $("searchBox");

  if (searchBox) {
    searchBox.addEventListener(
      "input",
      event => {

        const keyword =
          event.target.value
            .trim()
            .toLowerCase();

        filteredData =
          stickerData.filter(item =>
            [
              item.MOVEMENT_ID,
              item.CODE,
              item.NAME,
              item.LOT,
              item.EXP
            ]
              .map(value =>
                String(value || "")
                  .toLowerCase()
              )
              .some(value =>
                value.includes(keyword)
              )
          );

        renderTable();
      }
    );
  }


  const masterCheck =
    $("masterCheck");

  if (masterCheck) {
    masterCheck.addEventListener(
      "change",
      event => {

        document
          .querySelectorAll(".chk")
          .forEach(
            checkbox => {
              checkbox.checked =
                event.target.checked;
            }
          );

        updateMasterCheck();
      }
    );
  }


  const drugTable =
    $("drugTable");

  if (drugTable) {
    drugTable.addEventListener(
      "change",
      event => {

        if (
          event.target.classList.contains("chk")
        ) {
          updateMasterCheck();
        }

      }
    );
  }


  const printBtn =
    $("printBtn");

  if (printBtn) {
    printBtn.addEventListener(
      "click",
      printSelected
    );
  }
}


async function initStickerPrint() {

  bindStickerEvents();

  try {
    await loadStickerData();
  } catch (err) {

    console.error(
      "Sticker Print Error:",
      err
    );

    const tbody =
      $("drugTable");

    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="error">
            ${escapeHtml(err.message)}
          </td>
        </tr>
      `;
    }

  }
}


if (
  document.readyState === "loading"
) {
  document.addEventListener(
    "DOMContentLoaded",
    initStickerPrint,
    { once: true }
  );
} else {
  initStickerPrint();
}


window.initStickerPrint =
  initStickerPrint;
