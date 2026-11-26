const express = require("express");
const router = express.Router();
const controller =
  require("./sticker.controller");
const { requireAuth } = require("../auth/auth.middleware");

// ข้อมูล Sticker (VACCINE_MOVEMENT) ต้องเข้าสู่ระบบก่อน
router.get(
  "/api/movement",
  requireAuth,
  controller.getMovement
);

module.exports = router;
