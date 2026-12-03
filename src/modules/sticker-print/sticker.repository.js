'use strict';

const { getSheets, getSpreadsheetId } = require('../../config/google');
const { rowsToStickerItems } = require('./sticker.logic');

// ใช้ Ledger เดียวกับ SESSION · ตรวจสอบรายการ เพื่อให้ QR อ้างอิง MOVEMENT_ID เดียวกัน
exports.getMovement = async (branchId) => {
  const sheets = await getSheets();
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: getSpreadsheetId(),
    range: 'INVENTORY_MOVEMENT!A:R'
  });

  return rowsToStickerItems(response.data.values || [], branchId);
};
