/* =========================================================
   GLOBAL MODAL HELPERS
   - ปิด Receive Modal เมื่อคลิกพื้นหลัง/กด Esc เฉพาะเมื่อหน้านั้นเปิดอยู่
     (เดิมเรียก window.closeReceiveModal() ทุกครั้งที่กด Esc ทำให้เกิด
     TypeError ในหน้าที่ไม่มีฟังก์ชันนี้)
========================================================= */

function closeReceiveModalIfAvailable() {
  if (typeof window.closeReceiveModal === "function") {
    window.closeReceiveModal();
  }
}

window.addEventListener("click", (e) => {
  const modal = document.getElementById("receiveModal");

  if (modal && e.target === modal) {
    closeReceiveModalIfAvailable();
  }
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.getElementById("receiveModal")) {
    closeReceiveModalIfAvailable();
  }
});

/* ค่าเริ่มต้นของ Dispense Upload Modal; dispense.client.js จะแทนที่ด้วยเวอร์ชันของโมดูลเมื่อโหลดหน้า */
window.openDispenseUploadModal = function () {
  const modal = document.getElementById("dispenseUploadModal");

  if (!modal) {
    console.error("ไม่พบ dispenseUploadModal");
    return;
  }

  modal.classList.remove("hidden");
};

window.closeDispenseUploadModal = function () {
  document
    .getElementById("dispenseUploadModal")
    ?.classList.add("hidden");
};
