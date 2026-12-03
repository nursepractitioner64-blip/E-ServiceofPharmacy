const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const routes = fs.readFileSync(path.join(root, "src/modules/vaccinemaster/vaccinemaster.routes.js"), "utf8");
const controller = fs.readFileSync(path.join(root, "src/modules/vaccinemaster/vaccinemaster.controller.js"), "utf8");
const repository = fs.readFileSync(path.join(root, "src/modules/vaccinemaster/vaccinemaster.repository.js"), "utf8");

test("vaccine stock read/write/history routes require the selected branch", () => {
  assert.match(routes, /"\/stock\/movements",\s*requireBranch/);
  assert.match(routes, /"\/stock",\s*requireBranch/);
  assert.match(routes, /"\/:code\/stock",\s*requireBranch/);
});

test("vaccine controller uses the authenticated branch, never a client-supplied branch", () => {
  assert.match(controller, /service\.getVaccineStock\(\s*code,\s*req\.authBranchId\s*\)/);
  assert.match(controller, /branchId:\s*req\.authBranchId/);
  assert.match(controller, /service\.getVaccineDispenseHistory\(req\.authBranchId\)/);
});

test("vaccine movements persist BRANCH_ID and stock/history are filtered by branch", () => {
  assert.match(repository, /BRANCH_ID:\s*branchId/);
  // one shared rule (vaccine.branch.js): BRANCH_ID first, legacy rows by Location
  assert.match(repository, /branchId && !belongsToBranch\(row, branchId, locationToBranchId\)/);
  assert.match(repository, /filter\(row => belongsToBranch\(row, selectedBranch, locationToBranchId\)\)/);
  assert.match(repository, /ensureHeader\(MOVEMENT_SHEET,\s*"BRANCH_ID"\)/);
  // GET paths no longer write the header row
  const getStock = repository.slice(repository.indexOf("async function getVaccineStock"), repository.indexOf("async function createVaccineStockUnlocked"));
  assert.doesNotMatch(getStock, /ensureHeader/);
});
