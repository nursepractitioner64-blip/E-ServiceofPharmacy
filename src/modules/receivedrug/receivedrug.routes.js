const router = require("express").Router();
const controller = require("./receivedrug.controller");
const { requireAuth } = require("../auth/auth.middleware");

// รับยา Controlled Drug เป็นข้อมูลควบคุม ต้องเข้าสู่ระบบก่อนทุกคำขอ
router.use(requireAuth);

router.get("/", controller.getList);
router.get("/running", controller.getRunningNo);
router.get("/drugs", controller.getDrugMaster);
router.post("/", controller.create);

module.exports = router;
