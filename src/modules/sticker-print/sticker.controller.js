'use strict';

const service = require('./sticker.service');

exports.getMovement = async (req, res) => {
  try {
    const data = await service.getMovement(req.authBranchId);
    return res.json({ ok: true, data });
  } catch (err) {
    console.error('STICKER MOVEMENT ERROR:', err);
    return res.status(500).json({
      ok: false,
      message: err.message || 'ไม่สามารถโหลด INVENTORY_MOVEMENT ได้'
    });
  }
};
