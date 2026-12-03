/* =========================================================
   VACCINE MASTER ROUTES
   src/modules/vaccinemaster/vaccinemaster.routes.js
========================================================= */

const express = require("express");

const router =
  express.Router();

const { requireAuth, requireAdmin, requireBranch } =
  require("../auth/auth.middleware");


/* =========================================================
   CONTROLLER
========================================================= */

const controller =
  require(
    "./vaccinemaster.controller"
  );


/* =========================================================
   AUTH
   ข้อมูลวัคซีน/การจ่ายวัคซีนต้องเข้าสู่ระบบก่อนทุกคำขอ
   (เดิมเปิดให้เรียกได้โดยไม่ล็อกอิน รวมถึง DELETE)
========================================================= */

router.use(requireAuth);


/* =========================================================
   GET VACCINE MASTER
   GET /api/vaccine-master
========================================================= */

router.get(
  "/",
  controller.getVaccineMaster
);


/* =========================================================
   CREATE VACCINE MASTER
   POST /api/vaccine-master
========================================================= */

router.post(
  "/",
  controller.createVaccineMaster
);


/* =========================================================
   NEXT STOCK REF NO
   GET /api/vaccine-master/stock/next-ref-no
   ต้องวางก่อน /:code
   เพื่อไม่ให้ "stock" ถูกตีความเป็น code
========================================================= */

router.get(
  "/stock/next-ref-no",
  controller.getNextStockRefNo
);


/* =========================================================
   GET VACCINE DISPENSE HISTORY
   GET /api/vaccine-master/stock/movements
========================================================= */

router.get(
  "/stock/movements",
  requireBranch,
  controller.getVaccineDispenseHistory
);


/* =========================================================
   BRANCH AUDIT (สรุปการแยกสาขาของ VACCINE_MOVEMENT)
   GET /api/vaccine-master/stock/branch-audit
   ต้องวางก่อน /:code
========================================================= */
router.get(
  "/stock/branch-audit",
  requireBranch,
  controller.getVaccineBranchAudit
);
/* =========================================================
   CREATE STOCK MOVEMENT
   POST /api/vaccine-master/stock
========================================================= */

router.post(
  "/stock",
  requireBranch,
  controller.createVaccineStock
);


/* =========================================================
   GET STOCK BY VACCINE CODE
   GET /api/vaccine-master/:code/stock
========================================================= */

router.get(
  "/:code/stock",
  requireBranch,
  controller.getVaccineStock
);


/* =========================================================
   GET SINGLE VACCINE MASTER
   GET /api/vaccine-master/:code
========================================================= */

router.get(
  "/:code",
  controller.getVaccineMasterByCode
);


/* =========================================================
   UPDATE VACCINE MASTER
   PUT /api/vaccine-master/:code
========================================================= */

router.put(
  "/:code",
  controller.updateVaccineMaster
);


/* =========================================================
   DELETE VACCINE MASTER
   DELETE /api/vaccine-master/:code
   ลบข้อมูลหลักได้เฉพาะ Admin
========================================================= */

router.delete(
  "/:code",
  requireAdmin,
  controller.deleteVaccineMaster
);


/* =========================================================
   EXPORT
========================================================= */

module.exports =
  router;
