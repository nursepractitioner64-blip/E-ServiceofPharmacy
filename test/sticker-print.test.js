'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const { rowsToStickerItems } = require('../src/modules/sticker-print/sticker.logic');

const headers = [
  'MOVEMENT_ID', 'TYPE', 'REF_NO', 'DATE', 'CODE', 'NAME', 'QTY', 'UNIT',
  'LOT', 'EXP', 'TARGET', 'USER', 'TIME', 'BRANCH_ID', 'LOCATION', 'QRCODE',
  'CONTAINER_ID', 'CONTAINER_QR'
];

function row(id, type, branch, code = 'MED001') {
  const values = [id, type, 'REF1', '2026-11-27', code, 'Medicine', '10', 'box',
    'LOT-A', '2027-12-31', 'Supplier', 'Nurse', '10:00', branch, 'Shelf A',
    `https://api.qrserver.com/?data=${id}`, 'CONTAINER1', id];
  return values;
}

test('Sticker Print reads only IN movements from INVENTORY_MOVEMENT for the active branch', () => {
  const items = rowsToStickerItems([
    headers,
    row('MV-IN-A', 'IN', 'BR-A'),
    row('MV-OUT-A', 'OUT', 'BR-A'),
    row('MV-IN-B', 'IN', 'BR-B')
  ], 'BR-A');

  assert.equal(items.length, 1);
  assert.equal(items[0].MOVEMENT_ID, 'MV-IN-A');
  assert.equal(items[0].BRANCH_ID, 'BR-A');
});

test('Sticker Print rejects missing branch and missing required ledger headers', () => {
  assert.throws(() => rowsToStickerItems([headers, row('MV1', 'IN', 'BR-A')], ''), /ไม่พบสาขา/);
  assert.throws(() => rowsToStickerItems([['CODE', 'NAME']], 'BR-A'), /ขาดคอลัมน์/);
});

test('Sticker API requires authentication and branch authorization and reads A:R', () => {
  const routes = read('src/modules/sticker-print/sticker.routes.js');
  const repository = read('src/modules/sticker-print/sticker.repository.js');
  const controller = read('src/modules/sticker-print/sticker.controller.js');
  assert.match(routes, /requireAuth,\s*requireBranch,\s*controller\.getMovement/);
  assert.match(repository, /INVENTORY_MOVEMENT!A:R/);
  assert.match(controller, /req\.authBranchId/);
});

test('Printed QR payload is MOVEMENT_ID, not CODE|LOT|EXP', () => {
  const client = read('src/modules/sticker-print/sticker.js');
  assert.match(client, /const payload = String\(item\.MOVEMENT_ID \|\| ""\)\.trim\(\)/);
  assert.doesNotMatch(client, /const payload = \[\s*item\.CODE/);
});
