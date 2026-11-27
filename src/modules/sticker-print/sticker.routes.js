'use strict';

const express = require('express');
const router = express.Router();
const controller = require('./sticker.controller');
const { requireAuth, requireBranch } = require('../auth/auth.middleware');

// Sticker ต้องใช้ข้อมูล INVENTORY_MOVEMENT ของสาขาที่เลือกเท่านั้น
router.get('/api/movement', requireAuth, requireBranch, controller.getMovement);

module.exports = router;
