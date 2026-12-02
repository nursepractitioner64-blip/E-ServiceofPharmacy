const { getSheets, getSpreadsheetId } =
  require("../../config/google");

// Sticker สำหรับวัคซีนต้องอ่านจาก ledger เดียวกับ DISPENSE
// เพื่อให้ QR (MOVEMENT_ID), LOT และ EXP อ้างอิง VACCINE_MOVEMENT ได้ตรงกัน
exports.getMovement = async () => {

  const sheets = await getSheets();

  const response =
    await sheets.spreadsheets.values.get({
      spreadsheetId: getSpreadsheetId(),
      range: "VACCINE_MOVEMENT!A1:P"
    });

  const rows =
    response.data.values || [];

  if (rows.length <= 1) {
    return [];
  }

  const headers = rows[0];

  return rows
    .slice(1)
    .map(row => {

      const obj = {};

      headers.forEach((header, index) => {
        obj[header] = row[index] ?? "";
      });

      return obj;

    });
};