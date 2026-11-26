/*********************************************************
FILE:
modules/emergencycheck/emergencycheck.client.js

หน้า Emergency Checklist
- แสดงสรุปสถานะของสาขาที่กำลังปฏิบัติงาน (/api/dashboard/system → emergency)
- ฝังตาราง Daily Emergency Report จาก dailycheck module
- เมนูทั้งหมดใช้ data-route ของ Router กลาง (app.js) ไม่ผูก event เอง
*********************************************************/

let dailyModule = null;

export async function init() {
  console.log("🚨 Emergency Checklist Module Loaded");

  // โหลดสรุปและตาราง Daily Check พร้อมกัน ไม่ให้ส่วนหนึ่งล้มแล้วอีกส่วนไม่แสดง
  await Promise.all([
    loadSystemSummary(),
    loadDailyReport()
  ]);
}

export async function destroy() {
  try {
    if (typeof dailyModule?.destroy === "function") {
      await dailyModule.destroy();
    }
  } finally {
    dailyModule = null;
  }
}

async function loadDailyReport() {
  try {
    dailyModule = await import(
      "/modules/dailycheck/dailycheck.client.js?t=" + Date.now()
    );
    await dailyModule.init();
  } catch (error) {
    console.error("❌ Daily Emergency Report load failed:", error);
  }
}

/* =========================================================
   LIVE SYSTEM SUMMARY (สาขาปัจจุบัน)
========================================================= */

async function loadSystemSummary() {
  try {
    const response = await fetch(`/api/dashboard/system?t=${Date.now()}`, {
      credentials: "same-origin",
      cache: "no-store"
    });

    const json = await response.json().catch(() => ({}));

    if (!response.ok || json.success === false) {
      throw new Error(json.message || `HTTP ${response.status}`);
    }

    const summary = json?.data?.emergency || {};

    const set = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = Number.isFinite(Number(value)) ? String(value) : "—";
    };

    set("totalItems", summary.totalItems);
    set("readyItems", summary.readyItems);
    set("missingItems", summary.missingItems);
    set("expireItems", summary.expiringItems);
  } catch (error) {
    console.error("❌ Emergency dashboard load failed:", error);
  }
}
