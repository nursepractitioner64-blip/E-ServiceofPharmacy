const router = require("express").Router();
const controller = require("./dispense.controller");
const multer = require("multer");

const { requireAuth, requireBranch } = require("../auth/auth.middleware");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
});

router.get("/", requireAuth, requireBranch, controller.getList);

router.get("/stock-movement", requireAuth, requireBranch, controller.getStockMovement);

router.get("/next-refno", requireAuth, controller.getNextRefNo);

router.get("/available-lots/:code", requireAuth, requireBranch, controller.getAvailableLots);

router.get("/:refNo", requireAuth, requireBranch, controller.getByRefNo);

// อัปโหลด ZIP 43 แฟ้ม (มีข้อมูลผู้ป่วย) ต้องเข้าสู่ระบบและเลือกสาขาก่อน
// ตรวจสิทธิ์ก่อน multer เพื่อไม่ให้รับไฟล์จากผู้ที่ไม่ได้ล็อกอิน
router.post(
  "/upload",
  requireAuth,
  requireBranch,
  upload.single("file"),
  controller.uploadDispenseZip
);

router.post("/", requireAuth, requireBranch, controller.createDispense);

router.put(
  "/:refNo",
  requireAuth,
  requireBranch,
  controller.updateDispense
);

router.delete(
  "/:refNo",
  requireAuth,
  requireBranch,
  controller.deleteDispense
);

module.exports = router;