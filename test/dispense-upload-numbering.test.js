// DRUG_OPD (43 แฟ้ม) upload must give every imported row its own REF_NO /
// MOVEMENT_ID, record the uploader's branch, and skip rows imported before.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const AdmZip = require('adm-zip');

const root = path.resolve(__dirname, '..');
const repository = require(path.join(root, 'src/modules/dispense/dispense.repository'));
const service = require(path.join(root, 'src/modules/dispense/dispense.service'));
const running = require(path.join(root, 'src/modules/dispense/dispense.running'));

function buildZip() {
  const zip = new AdmZip();
  zip.addFile('DRUG_OPD.txt', Buffer.from([
    'HOSPCODE|PID|SEQ|DATE_SERV|DIDSTD|DNAME|AMOUNT|CID',
    '00001|1|1|20261101|D001|Morphine|2|1111111111111',
    '00001|2|2|20261101|D001|Morphine|1|2222222222222',
    '00001|3|3|20261102|D001|Morphine|1|3333333333333'
  ].join('\n')));
  zip.addFile('PERSON.txt', Buffer.from([
    'CID|PRENAME|NAME|LNAME|BIRTH',
    '1111111111111|003|สมชาย|ใจดี|19800101'
  ].join('\n')));
  zip.addFile('ADDRESS.txt', Buffer.from('CID|HOUSENO|CHANGWAT|AMPUR|TAMBON\n'));
  return zip.toBuffer();
}

test('upload assigns unique sequential numbers, branch, and skips already-imported rows', async (t) => {
  const year = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric' }).format(new Date()));
  const captured = { logs: null, movements: null };

  t.mock.method(repository, 'getDrugMaster', async () => [{ CODE: 'D001', NAME: 'Morphine', UNIT: 'amp' }]);
  t.mock.method(repository, 'getLocationMaster', async () => []);
  // Row for CID 3333333333333 on 20261102 was imported earlier (TARGET ends with the CID).
  t.mock.method(repository, 'getStockMovements', async () => [
    { movementId: `MOVID${year}01-00007`, refNo: `RCOUT${year}01-00010`, date: '20261102', code: 'D001', target: 'นาย ทดสอบ ระบบ 01/01/1990 3333333333333' }
  ]);
  t.mock.method(repository, 'getDispenseLogs', async () => [{ refNo: `RCOUT${year}01-00012` }]);
  t.mock.method(repository, 'getInventoryMovements', async () => [{ REF_NO: `RCOUT${year}01-00003` }]);
  t.mock.method(repository, 'insertDispenseLog', async rows => { captured.logs = rows; });
  t.mock.method(repository, 'insertStockMovement', async rows => { captured.movements = rows; });

  const result = await service.uploadDrugOpd(buildZip(), { branchId: 'B01' });

  assert.equal(result.count, 2);
  const refs = captured.logs.map(row => row[0]);
  const movementIds = captured.movements.map(row => row[0]);
  assert.equal(new Set(refs).size, 2, 'REF_NO must be unique within a batch');
  assert.equal(new Set(movementIds).size, 2, 'MOVEMENT_ID must be unique within a batch');
  assert.match(refs[0], new RegExp(`^RCOUT${year}\\d{2}-00013$`));
  assert.match(refs[1], new RegExp(`^RCOUT${year}\\d{2}-00014$`));
  assert.match(movementIds[0], new RegExp(`^MOVID${year}\\d{2}-00008$`));
  assert.ok(captured.movements.every(row => row[13] === 'B01'), 'BRANCH_ID column is filled');
});

test('dispense movement id generator reads the same MOVID prefix it writes', async (t) => {
  const year = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric' }).format(new Date()));
  t.mock.method(repository, 'getInventoryMovements', async () => [
    { MOVEMENT_ID: `MOVID${year}05-00041` },
    { MOVEMENT_ID: `MOVID${year}06-00042` }
  ]);
  const id = await running.getMovementId();
  assert.match(id, new RegExp(`^MOVID${year}\\d{2}-00043$`));
});
