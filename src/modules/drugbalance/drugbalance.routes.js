const router = require("express").Router();
const controller = require("./drugbalance.controller");
const { requireAuth } = require("../auth/auth.middleware");

// Drug Balance (Controlled Drug) แสดงข้อมูลผู้รับยา ต้องเข้าสู่ระบบก่อน
router.get("/stock/balance", requireAuth, controller.getStockBalance);
router.get("/master", requireAuth, controller.getDrugMaster);

module.exports = router;
