'use strict';

const REQUIRED_HEADERS = [
  'MOVEMENT_ID', 'TYPE', 'CODE', 'NAME', 'QTY', 'UNIT',
  'LOT', 'EXP', 'USER', 'BRANCH_ID'
];

function clean(value) {
  return String(value ?? '').trim();
}

function normalizeHeaders(row = []) {
  return row.map(value => clean(value).replace(/^\uFEFF/, '').toUpperCase());
}

function rowsToStickerItems(values = [], branchId) {
  if (!Array.isArray(values) || values.length === 0) return [];

  const headers = normalizeHeaders(values[0]);
  const missing = REQUIRED_HEADERS.filter(name => !headers.includes(name));
  if (missing.length) {
    throw new Error(`INVENTORY_MOVEMENT ขาดคอลัมน์: ${missing.join(', ')}`);
  }

  const branch = clean(branchId);
  if (!branch) throw new Error('ไม่พบสาขาที่กำลังปฏิบัติงาน');

  return values.slice(1).map(row => {
    const item = {};
    headers.forEach((header, index) => {
      if (header) item[header] = row[index] ?? '';
    });
    return item;
  }).filter(item =>
    clean(item.BRANCH_ID) === branch &&
    clean(item.TYPE).toUpperCase() === 'IN' &&
    clean(item.MOVEMENT_ID)
  );
}

module.exports = { REQUIRED_HEADERS, clean, normalizeHeaders, rowsToStickerItems };
