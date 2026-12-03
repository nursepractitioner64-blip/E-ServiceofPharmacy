const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

test("Vaccine sticker QR resolves the VACCINE_MOVEMENT receipt by MOVEMENT_ID", () => {
  const routes = read("src/modules/estockscan/estockscan.routes.js");
  const resolver = routes.slice(
    routes.indexOf("async function resolveVaccineSticker"),
    routes.indexOf('router.get("/dispense/lookup/:id"')
  );
  assert.match(resolver, /row\.type === "IN"/);
  assert.match(resolver, /row\.movementId\.toUpperCase\(\) === raw\.toUpperCase\(\)/);
  assert.match(resolver, /VACCINE_STOCK/);
  assert.match(resolver, /balance/);
});

test("QR lookup is branch-scoped and calculates remaining stock from VACCINE_MOVEMENT", () => {
  const routes = read("src/modules/estockscan/estockscan.routes.js");
  const lookup = routes.slice(
    routes.indexOf('router.get("/dispense/lookup/:id"'),
    routes.indexOf('router.get("/dispense/lots"')
  );
  assert.match(lookup, /resolveVaccineSticker\(raw, req\.authBranchId\)/);
  assert.match(lookup, /LOT_EMPTY/);
  assert.match(lookup, /VACCINE_MOVEMENT/);
});

test("DISPENSE submits the exact CODE + LOT + EXP resolved from the QR", () => {
  const client = read("public/modules/estockscan/dispense.client.js");
  const routes = read("src/modules/estockscan/estockscan.routes.js");
  assert.match(client, /import \{ getDispenseItem, getDispenseLots, submitDispense \}/);
  assert.match(client, /getDispenseItem\(value\)/);
  assert.match(client, /code: selectedLot\.code/);
  assert.match(client, /exp: selectedLot\.exp/);
  assert.match(routes, /requestedCode/);
  assert.match(routes, /requestedExp/);
  assert.match(routes, /row\.code\.toUpperCase\(\) === requestedCode/);
});

test("E-StockScan retains OCR as a fallback when native QR scanning is unavailable", () => {
  const client = read("public/modules/estockscan/dispense.client.js");
  const view = read("public/views/estockscan-dispense.html");
  assert.match(client, /BarcodeDetector/);
  assert.match(client, /parseStickerText/);
  assert.match(view, /scanQrSticker/);
  assert.match(view, /captureSticker/);
});


test("Inventory sticker printing reads INVENTORY_MOVEMENT and emits SESSION-compatible MOVEMENT_ID QR", () => {
  const repository = read("src/modules/sticker-print/sticker.repository.js");
  const stickerClient = read("src/modules/sticker-print/sticker.js");
  assert.match(repository, /INVENTORY_MOVEMENT!A:R/);
  assert.match(stickerClient, /QR payload: MOVEMENT_ID/);
  assert.match(stickerClient, /item\.MOVEMENT_ID/);
  assert.doesNotMatch(stickerClient, /item\.CODE \|\| \"\",\s*item\.LOT/);
});
