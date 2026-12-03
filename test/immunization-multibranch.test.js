// Immunization (vaccine) multi-branch behaviour — 2026-12-03
// Runs the real vaccine repository/controller and the real E-StockScan
// router against an in-memory VACCINE_MOVEMENT sheet with several branches.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://user:pass@127.0.0.1:1/test';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

/* ---------------- in-memory sheets ---------------- */
const MOVEMENT_HEADERS_NO_BRANCH = [
  'MOVEMENT_ID', 'TYPE', 'REF_NO', 'DATE', 'CODE', 'NAME', 'QTY', 'UNIT',
  'LOT', 'EXP', 'TARGET', 'USER', 'TIME', 'REMARK', 'Location', 'QRCODE'
];
const sheetData = {};
const appendedCells = [];

function movement(id, type, code, lot, qty, branchId, location, refNo = '') {
  return [id, type, refNo || `REF-${id}`, '2026-12-01', code, 'Verorab', String(qty), 'dose',
    lot, '2027-12-31', '', 'staff', '2026-12-01T00:00:00Z', '', location, '', branchId];
}

function resetSheets() {
  sheetData.VACCINE_MASTER = [['CODE', 'NAME', 'THNAME', 'UNIT'], ['V1', 'Verorab', 'วัคซีนพิษสุนัขบ้า', 'dose']];
  sheetData.VACCINE_MOVEMENT = [
    [...MOVEMENT_HEADERS_NO_BRANCH, 'BRANCH_ID'],
    movement('VMI202612-00001', 'IN', 'V1', 'L1', 10, 'B01', 'ตู้เย็น 1'),
    // BRANCH_ID wins over a Location that names another branch
    movement('VMI202612-00002', 'IN', 'V1', 'L1', 5, 'B10', 'สาขา 1'),
    // legacy rows (no BRANCH_ID) -> Location rule; "สาขา 10" is the longest match
    movement('VMI202612-00003', 'IN', 'V1', 'L1', 7, '', 'สาขา 10 ห้องยา'),
    movement('VMI202612-00004', 'OUT', 'V1', 'L1', 2, '', 'สาขา 1'),
    // legacy row that cannot be attributed to any branch
    movement('VMI202612-00005', 'IN', 'V1', 'L2', 4, '', 'ห้องวัคซีน'),
    // B10 dispense recorded by E-StockScan, linked to an INVENTORY_DISPENSE detail
    movement('VMI202612-00006', 'OUT', 'V1', 'L1', 3, 'B10', 'สาขา 10', 'RCOUT202612-00009')
  ];
  sheetData.INVENTORY_DISPENSE = [
    ['DISPENSE_ID', 'REF_NO', 'PATIENT_NAME', 'HN', 'MEDICINE_NAME', 'DOSE_COUNT', 'LOT', 'EXP', 'CODE', 'USER', 'TIME', 'QR_RAW'],
    ['DO-1', 'RCOUT202612-00009', 'ผู้รับบริการ', 'HN1', 'Verorab', '3', 'L1', '2027-12-31', 'V1', 'staff', 't', '']
  ];
  appendedCells.length = 0;
}

function rowsAsObjects(name) {
  const [headers, ...rows] = sheetData[name] || [[]];
  return rows.map(row => Object.fromEntries(headers.map((h, i) => [h, row[i] ?? ''])));
}

const fakeSheets = {
  spreadsheets: {
    get: async () => ({
      data: { sheets: Object.keys(sheetData).map((title, i) => ({ properties: { title, sheetId: i + 1 } })) }
    }),
    batchUpdate: async ({ requestBody }) => {
      for (const request of requestBody.requests || []) {
        if (!request.appendCells) continue;
        const title = Object.keys(sheetData)[request.appendCells.sheetId - 1];
        const values = request.appendCells.rows[0].values.map(cell =>
          cell.userEnteredValue.numberValue ?? cell.userEnteredValue.stringValue);
        appendedCells.push({ title, values });
        sheetData[title].push(values.map(v => String(v)));
      }
      return {};
    },
    values: {
      get: async ({ range }) => {
        const [name, cells] = range.split('!');
        const rows = sheetData[name] || [];
        return { data: { values: (cells === '1:1' || cells === 'A1:Z1') ? rows.slice(0, 1) : rows } };
      },
      update: async () => ({}),
      append: async () => ({})
    }
  }
};

const google = require(path.join(root, 'src/config/google'));
google.getSheets = async () => fakeSheets;
google.getSpreadsheetId = () => 'test-sheet';
google.readRows = async name => rowsAsObjects(name);
google.appendRow = async (name, data) => {
  const headers = sheetData[name][0];
  const upper = Object.fromEntries(Object.entries(data).map(([k, v]) => [k.toUpperCase(), v]));
  sheetData[name].push(headers.map(h => String(upper[h.toUpperCase()] ?? '')));
};
google.ensureHeader = async (name, header) => {
  const headers = sheetData[name][0];
  if (headers.some(h => h.toUpperCase() === header)) return false;
  headers.push(header);
  return true;
};

const branchService = require(path.join(root, 'src/modules/branches/branches.service'));
const BRANCHES = [
  { BRANCH_ID: 'B01', BRANCH_CODE: 'S1', BRANCH_NAME: 'สาขา 1', STATUS: 'ACTIVE' },
  { BRANCH_ID: 'B10', BRANCH_CODE: 'S10', BRANCH_NAME: 'สาขา 10', STATUS: 'ACTIVE' },
  { BRANCH_ID: 'B02', BRANCH_CODE: 'BM', BRANCH_NAME: 'โรงพยาบาลบ้านใหม่', STATUS: 'ACTIVE' },
  { BRANCH_ID: 'B99', BRANCH_CODE: 'OLD', BRANCH_NAME: 'สาขาเก่า', STATUS: 'INACTIVE' }
];
branchService.listBranches = async ({ includeInactive = true } = {}) =>
  BRANCHES.filter(b => includeInactive || b.STATUS === 'ACTIVE');

const branchRule = require(path.join(root, 'src/modules/vaccinemaster/vaccine.branch'));
const repository = require(path.join(root, 'src/modules/vaccinemaster/vaccinemaster.repository'));
const controller = require(path.join(root, 'src/modules/vaccinemaster/vaccinemaster.controller'));
const estockscan = require(path.join(root, 'src/modules/estockscan/estockscan.routes'));

function fakeRes() {
  return {
    statusCode: 200, body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; }
  };
}
function estockscanHandler(method, routePath) {
  const layer = estockscan.stack.find(l => l.route && l.route.path === routePath && l.route.methods[method]);
  assert.ok(layer, `${method} ${routePath} exists`);
  return layer.route.stack[layer.route.stack.length - 1].handle;
}
async function callEStockScan(method, routePath, req) {
  const res = fakeRes();
  await estockscanHandler(method, routePath)({ query: {}, params: {}, body: {}, ...req }, res);
  return res;
}
const lotQty = (stock, lot) => stock.filter(s => s.lot === lot).reduce((t, s) => t + s.quantity, 0);

/* ---------------- branch rule ---------------- */
test('location rule: exact/contained branch name, longest name wins, ambiguous or unknown -> none', () => {
  const match = branchRule.createLocationMatcher(BRANCHES);
  assert.equal(match('สาขา 1'), 'B01');
  assert.equal(match('สาขา 10 ห้องยา'), 'B10');          // not B01 although "สาขา 1" is contained
  assert.equal(match('รพ.โรงพยาบาลบ้านใหม่ ตู้เย็น'), 'B02');
  assert.equal(match('S10'), 'B10');                       // code: exact only
  assert.equal(match('ห้อง S10'), '');                     // code is never matched as a substring
  assert.equal(match('ห้องวัคซีน'), '');
  assert.equal(match(''), '');
  assert.equal(match('สาขาเก่า'), 'B99');                  // inactive branch still owns its old rows
  const ambiguous = branchRule.createLocationMatcher([
    { BRANCH_ID: 'X1', BRANCH_NAME: 'ศูนย์ A' }, { BRANCH_ID: 'X2', BRANCH_NAME: 'ศูนย์ A' }
  ]);
  assert.equal(ambiguous('ศูนย์ A'), '');
});

test('BRANCH_ID always wins over Location', () => {
  const match = branchRule.createLocationMatcher(BRANCHES);
  assert.deepEqual(branchRule.resolveMovementBranch({ branchId: 'B10', location: 'สาขา 1' }, match), { branchId: 'B10', source: 'BRANCH_ID' });
  assert.deepEqual(branchRule.resolveMovementBranch({ branchId: '', location: 'สาขา 1' }, match), { branchId: 'B01', source: 'LOCATION' });
});

/* ---------------- vaccine stock page / Immunization records ---------------- */
test('stock and history are separated by branch, legacy rows follow Location', async () => {
  resetSheets();
  assert.equal(lotQty(await repository.getVaccineStock('V1', 'B01'), 'L1'), 8);   // 10 - 2
  assert.equal(lotQty(await repository.getVaccineStock('V1', 'B10'), 'L1'), 9);   // 5 + 7 - 3
  assert.deepEqual(await repository.getVaccineStock('V1', 'B02'), []);
  // L2 (Location "ห้องวัคซีน") belongs to nobody
  for (const branch of ['B01', 'B10', 'B02']) {
    assert.equal(lotQty(await repository.getVaccineStock('V1', branch), 'L2'), 0);
  }

  const historyB01 = (await repository.getVaccineDispenseHistory('B01')).map(r => r.movementId);
  const historyB10 = (await repository.getVaccineDispenseHistory('B10')).map(r => r.movementId);
  assert.deepEqual(historyB01, ['VMI202612-00001', 'VMI202612-00004']);
  assert.deepEqual(historyB10, ['VMI202612-00002', 'VMI202612-00003', 'VMI202612-00006']);
  await assert.rejects(repository.getVaccineDispenseHistory(''), /เลือกสาขา/);
});

test('stock-out is checked against the active branch only; BRANCH_ID comes from the session', async () => {
  resetSheets();
  const base = { type: 'OUT', date: '2026-12-03', code: 'V1', name: 'Verorab', unit: 'dose', lot: 'L1', exp: '2027-12-31', user: 'staff' };

  // B01 has 8 (B10 has 9): 9 doses at B01 must be refused although the sheet total is larger
  await assert.rejects(repository.createVaccineStock({ ...base, qty: 9, branchId: 'B01' }), /ไม่เพียงพอ.*คงเหลือ 8/);

  // client sends another branch in the body; the controller uses req.authBranchId
  const res = fakeRes();
  await controller.createVaccineStock({
    authBranchId: 'B10', authUser: { role: 'STAFF' },
    body: { ...base, qty: 9, location: '', branchId: 'B01', BRANCH_ID: 'B01' }
  }, res);
  assert.equal(res.statusCode, 201, JSON.stringify(res.body));
  const saved = rowsAsObjects('VACCINE_MOVEMENT').at(-1);
  assert.equal(saved.BRANCH_ID, 'B10');
  assert.equal(saved.Location, 'สาขา 10');               // blank Location defaults to the branch name
  assert.equal(lotQty(await repository.getVaccineStock('V1', 'B10'), 'L1'), 0);
  assert.equal(lotQty(await repository.getVaccineStock('V1', 'B01'), 'L1'), 8);
});

test('branch audit: staff see their own counts, admin also sees unassigned rows', async () => {
  resetSheets();
  const staff = await repository.getVaccineBranchAudit({ branchId: 'B01', isAdmin: false });
  assert.equal(staff.headerHasBranchId, true);
  assert.deepEqual(staff.currentBranch, { branchId: 'B01', byBranchId: 1, byLocation: 1, branchName: 'สาขา 1' });
  assert.equal(staff.unassignedCount, 1);
  assert.equal(staff.unassignedSample, undefined);
  assert.equal(staff.branches, undefined);

  const admin = await repository.getVaccineBranchAudit({ branchId: 'B01', isAdmin: true });
  assert.deepEqual(admin.unassignedSample.map(r => r.movementId), ['VMI202612-00005']);
  assert.ok(admin.branches.some(b => b.branchId === 'B10' && b.byLocation === 1 && b.byBranchId === 2));
});

/* ---------------- E-StockScan vaccine dispense ---------------- */
test('E-StockScan lots use the same branch rule; another branch dispense of the same lot is not deducted', async () => {
  resetSheets();
  const b01 = await callEStockScan('get', '/dispense/lots', { authBranchId: 'B01', query: { medicine_name: 'Verorab' } });
  const b10 = await callEStockScan('get', '/dispense/lots', { authBranchId: 'B10', query: { medicine_name: 'Verorab' } });
  assert.equal(b01.statusCode, 200, JSON.stringify(b01.body));
  assert.deepEqual(b01.body.data.map(l => [l.lot, l.balance]), [['L1', 8]]);   // B10's RCOUT-00009 detail is not taken from B01
  assert.deepEqual(b10.body.data.map(l => [l.lot, l.balance]), [['L1', 9]]);
});

test('E-StockScan dispense accepts the real "Location" header and writes BRANCH_ID by header position', async () => {
  resetSheets();
  // sheet as it was before multi-branch: no BRANCH_ID column, mixed-case "Location"
  sheetData.VACCINE_MOVEMENT = [
    MOVEMENT_HEADERS_NO_BRANCH.slice(),
    movement('VMI202611-00001', 'IN', 'V1', 'L1', 10, '', 'สาขา 10').slice(0, 16),
    movement('VMI202611-00002', 'IN', 'V1', 'L1', 6, '', 'สาขา 1').slice(0, 16)
  ];
  sheetData.INVENTORY_DISPENSE = sheetData.INVENTORY_DISPENSE.slice(0, 1);

  const res = await callEStockScan('post', '/dispense', {
    authBranchId: 'B10',
    authUser: { fullName: 'พยาบาล ทดสอบ' },
    body: { patient_name: 'ผู้รับบริการ', hn: 'HN2', medicine_name: 'Verorab', dose_count: 2, lot: 'L1', request_id: 'DO-T1' }
  });
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(res.body.success, true);

  const headers = sheetData.VACCINE_MOVEMENT[0].map(h => h.toUpperCase());
  assert.equal(headers.at(-1), 'BRANCH_ID');
  const written = appendedCells.find(item => item.title === 'VACCINE_MOVEMENT').values;
  assert.equal(written.length, headers.length);
  assert.equal(written[headers.indexOf('BRANCH_ID')], 'B10');
  assert.equal(written[headers.indexOf('LOCATION')], 'สาขา 10');
  assert.equal(written[headers.indexOf('TYPE')], 'OUT');
  assert.match(String(written[headers.indexOf('MOVEMENT_ID')]), /^VMI\d{6}-\d{5}$/);

  // the new OUT row belongs to B10 only (history of the vaccine pages and E-StockScan balances)
  const newId = String(written[headers.indexOf('MOVEMENT_ID')]);
  assert.ok((await repository.getVaccineDispenseHistory('B10')).some(r => r.movementId === newId));
  assert.ok(!(await repository.getVaccineDispenseHistory('B01')).some(r => r.movementId === newId));
  const b10 = await callEStockScan('get', '/dispense/lots', { authBranchId: 'B10', query: { medicine_name: 'Verorab' } });
  const b01 = await callEStockScan('get', '/dispense/lots', { authBranchId: 'B01', query: { medicine_name: 'Verorab' } });
  assert.deepEqual(b10.body.data.map(l => [l.lot, l.balance]), [['L1', 8]]);
  assert.deepEqual(b01.body.data.map(l => [l.lot, l.balance]), [['L1', 6]]);
});
