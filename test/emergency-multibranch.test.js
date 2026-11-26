const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Emergency Checklist is scoped per branch through the authenticated session
// (req.authBranchId) and the Branch Inventory List (BRANCH_INVENTORY_LIST).
// The earlier EMERGENCY_CART / BRANCH_EMERGENCY_ITEM design was superseded by
// branch-inventory-list; see BRANCH_INVENTORY_LIST_SETUP.md and
// DAILY_CHECK_BRANCH_ISOLATION.md.

const root = path.resolve(__dirname, '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');

test('Emergency Checklist API is branch-scoped by the server session and has no cart APIs', () => {
  const routes = read('src/modules/emergencycheck/emergencycheck.routes.js');
  const index = read('src/routes/index.js');
  assert.match(routes, /router\.use\(requireAuth\)/);
  assert.match(routes, /router\.get\("\/summary", requireBranch/);
  assert.match(routes, /router\.post\("\/check", requireBranch/);
  assert.match(routes, /getBranchInventoryList\(branchId\)/);
  assert.match(routes, /BRANCH_ID/);
  assert.doesNotMatch(routes, /router\.(?:get|post)\("\/(?:carts|cart-items)"/);
  assert.match(index, /"\/emergencycheck"[\s\S]*?emergencycheck\.routes/);
  assert.match(index, /'\/branch-inventory-list'/);
});

test('Emergency Checklist UI uses central routes for branch item setup and has no cart controls', () => {
  const view = read('public/views/emergencycheck.html');
  const client = read('public/modules/emergencycheck/emergencycheck.client.js');
  assert.match(view, /data-route="branch-inventory-list"/);
  assert.doesNotMatch(view, /emergencyCartSelect|emergencyCreateCartForm|emergencyCartCode/);
  assert.doesNotMatch(client, /\/api\/emergencycheck\/(?:carts|cart-items|save)/);
  assert.match(client, /\/api\/dashboard\/system/);
});

test('Daily Check scopes items and history by the session branch, never by a client-supplied branch', () => {
  const routes = read('src/modules/dailycheck/dailycheck.routes.js');
  assert.match(routes, /req\.authBranchId/);
  assert.match(routes, /getBranchInventoryList\(req\.authBranchId\)/);
  assert.match(routes, /row\[7\]/);
  assert.doesNotMatch(routes, /req\.query\.branchId/);
  assert.doesNotMatch(routes, /EMERGENCY_CART_ITEM|EMERGENCY_CART!|cleanCartId/);
});
