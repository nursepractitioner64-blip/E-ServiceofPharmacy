const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

// In this Hub, Emergency "Inventory Stock" is the receive-stock / inventory
// movement ledger (INVENTORY_MOVEMENT), while the Controlled Drug "Drug Balance"
// page (route "stockout") reads STOCK_MOVEMENT.

test('Inventory movement API reads INVENTORY_MOVEMENT and filters by the session branch', () => {
  const routes = read('src/routes/index.js');
  assert.match(routes, /"\/inventory-movement",\s*requireAuth,\s*requireBranch/);
  assert.match(routes, /INVENTORY_MOVEMENT!A:R/);
  assert.match(routes, /row\.BRANCH_ID[\s\S]*?req\.authBranchId/);
});

test('Receive stock writes and history are scoped to the authenticated branch', () => {
  const routes = read('src/modules/receivestock/receivestock.routes.js');
  assert.match(routes, /router\.get\("\/", requireAuth, requireBranch/);
  assert.match(routes, /router\.post\("\/", requireAuth, requireBranch/);
});

test('Controlled Drug balance reads STOCK_MOVEMENT and requires login', () => {
  const routes = read('src/modules/drugbalance/drugbalance.routes.js');
  const controller = read('src/modules/drugbalance/drugbalance.controller.js');
  assert.match(routes, /"\/stock\/balance", requireAuth/);
  assert.match(routes, /"\/master", requireAuth/);
  assert.match(controller, /STOCK_MOVEMENT!A:O/);
});
