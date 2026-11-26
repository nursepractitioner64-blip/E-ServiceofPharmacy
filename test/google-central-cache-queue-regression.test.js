const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const googleConfig = fs.readFileSync(path.join(root, 'src/config/google.js'), 'utf8');
const inventoryMaster = fs.readFileSync(path.join(root, 'src/modules/inventorymaster/inventorymaster.routes.js'), 'utf8');

test('central Google Sheets controls wrap direct values reads and metadata reads', () => {
  assert.match(googleConfig, /wrapReadMethod\(api\.values, 'get'/);
  assert.match(googleConfig, /wrapReadMethod\(api, 'get'/);
  assert.match(googleConfig, /enqueueThrottled\('read'/);
  assert.match(googleConfig, /readInFlight/);
});

test('central Google Sheets controls queue writes and invalidate the spreadsheet cache', () => {
  assert.match(googleConfig, /wrapWriteMethod\(api\.values, 'append'/);
  assert.match(googleConfig, /wrapWriteMethod\(api\.values, 'update'/);
  assert.match(googleConfig, /wrapWriteMethod\(api, 'batchUpdate'/);
  assert.match(googleConfig, /invalidateSpreadsheetCache\(request\.spreadsheetId\)/);
});

test('Inventory Master no longer bypasses the central API through google-spreadsheet', () => {
  assert.doesNotMatch(inventoryMaster, /GoogleSpreadsheet|new JWT|\.getRows\(\)|\.addRow\(/);
  assert.match(inventoryMaster, /readRows\("INVENTORY_MASTER"\)/);
  assert.match(inventoryMaster, /appendRow\("INVENTORY_MASTER"/);
  assert.match(inventoryMaster, /updateRow\("INVENTORY_MASTER"/);
  assert.match(inventoryMaster, /deleteRow\("INVENTORY_MASTER"/);
});
