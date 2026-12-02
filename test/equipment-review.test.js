// Regression tests for the Equipment module review (2026-12-02).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://user:pass@127.0.0.1:1/test';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

/* ---------- fake Google Sheets so the real router can run ---------- */
const sheetData = {};
const appended = [];
const fakeSheets = {
  spreadsheets: {
    get: async () => ({ data: { sheets: Object.keys(sheetData).map(title => ({ properties: { title } })) } }),
    batchUpdate: async () => ({}),
    values: {
      get: async ({ range }) => {
        const [name, cells] = range.split('!');
        const rows = sheetData[name] || [];
        return { data: { values: cells === 'A1:Z1' ? rows.slice(0, 1) : rows } };
      },
      update: async () => ({}),
      append: async ({ range, requestBody }) => { appended.push({ sheet: range.split('!')[0], rows: requestBody.values }); return {}; }
    }
  }
};
const google = require(path.join(root, 'src/config/google'));
google.getSheets = async () => fakeSheets;
google.getSpreadsheetId = () => 'test-sheet';

const router = require(path.join(root, 'src/modules/equipment/equipment.routes'));
const { evaluateAnswer, normalizeChecklistItems, assetAppliesOn, checklistSummary } = router;

const HEADERS = {
  EQUIPMENT_MASTER: ['MASTER_CODE','EQUIPMENT_NAME','CATEGORY','DESCRIPTION','INSPECTION_CYCLE','CYCLE_INTERVAL','CYCLE_UNIT','STATUS','CREATED_AT','CREATED_BY','UPDATED_AT','UPDATED_BY'],
  EQUIPMENT_CHECKLIST_MASTER: ['CHECKLIST_ITEM_ID','MASTER_CODE','VERSION','SORT_ORDER','ITEM_LABEL','INPUT_TYPE','REQUIRED','OPTIONS_JSON','PASS_CONDITION_JSON','AFFECTS_RESULT','STATUS','CREATED_AT','CREATED_BY'],
  BRANCH_EQUIPMENT: ['EQUIPMENT_ID','BRANCH_ID','MASTER_CODE','ASSET_CODE','BRAND','MODEL','SERIAL_NUMBER','LOCATION','INSTALL_DATE','PHOTO_URL','QR_TOKEN','STATUS','CREATED_AT','CREATED_BY','UPDATED_AT','UPDATED_BY'],
  EQUIPMENT_INSPECTION: ['INSPECTION_ID','EQUIPMENT_ID','BRANCH_ID','MASTER_CODE','INSPECTION_DATE','INSPECTION_TIME','CHECKLIST_VERSION','OVERALL_STATUS','INSPECTOR_USER_ID','INSPECTOR_NAME','REMARK','CREATED_AT'],
  EQUIPMENT_INSPECTION_DETAIL: ['DETAIL_ID','INSPECTION_ID','EQUIPMENT_ID','BRANCH_ID','MASTER_CODE','CHECKLIST_ITEM_ID','CHECKLIST_VERSION','ITEM_LABEL','INPUT_TYPE','ANSWER_VALUE','RESULT_STATUS','REMARK','PHOTO_URL','CREATED_AT']
};
function setSheets(rows) {
  for (const [name, headers] of Object.entries(HEADERS)) sheetData[name] = [headers, ...(rows[name] || [])];
}
function handler(method, routePath) {
  const layer = router.stack.find(l => l.route && l.route.path === routePath && l.route.methods[method]);
  assert.ok(layer, `${method.toUpperCase()} ${routePath} exists`);
  return layer.route.stack[layer.route.stack.length - 1].handle;
}
async function call(method, routePath, req) {
  let statusCode = 200; let body;
  const res = { status(code) { statusCode = code; return this; }, json(data) { body = data; return this; } };
  await handler(method, routePath)({ authBranchId: 'B01', authUser: { userId: 'U1', fullName: 'ผู้ตรวจ' }, query: {}, params: {}, body: {}, ...req }, res);
  return { statusCode, body };
}

/* ---------- checklist answer rules ---------- */
test('a NUMBER item that does not affect the result is recorded without criteria', () => {
  const result = evaluateAnswer({ ITEM_LABEL: 'อุณหภูมิ', INPUT_TYPE: 'NUMBER', REQUIRED: 'TRUE', PASS_CONDITION_JSON: '{}', AFFECTS_RESULT: 'FALSE' }, { value: '36.5' });
  assert.deepEqual([result.value, result.result], ['36.5', 'NA']);
});

test('answer validation errors are client errors (400), photo links must be http(s)', () => {
  const photo = { ITEM_LABEL: 'รูป', INPUT_TYPE: 'PHOTO', REQUIRED: 'TRUE', AFFECTS_RESULT: 'FALSE' };
  assert.throws(() => evaluateAnswer(photo, {}), err => err.status === 400 && /แนบลิงก์รูปภาพ/.test(err.message));
  assert.throws(() => evaluateAnswer(photo, { value: 'javascript:alert(1)' }), err => err.status === 400);
  assert.equal(evaluateAnswer(photo, { value: 'https://example.com/a.jpg' }).photoUrl, 'https://example.com/a.jpg');
  assert.throws(() => evaluateAnswer({ ITEM_LABEL: 'X', INPUT_TYPE: 'SELECT', REQUIRED: 'TRUE', OPTIONS_JSON: '["ปกติ"]', AFFECTS_RESULT: 'TRUE' }, { value: 'อื่น' }), err => err.status === 400);
  assert.equal(evaluateAnswer({ ITEM_LABEL: 'Y', INPUT_TYPE: 'PASS_FAIL', REQUIRED: 'TRUE', AFFECTS_RESULT: 'FALSE' }, { value: 'FAIL' }).result, 'NA');
});

test('checklist editor input is validated before a new version is saved', () => {
  const bad = (items, pattern) => assert.throws(() => normalizeChecklistItems(items), err => err.status === 400 && pattern.test(err.message));
  bad([{ itemLabel: 'สภาพ', inputType: 'SELECT', options: [], passCondition: { passValues: ['ปกติ'] } }], /กำหนดตัวเลือกของ/);
  bad([{ itemLabel: 'สภาพ', inputType: 'SELECT', options: ['ปกติ', 'ชำรุด'], passCondition: { passValues: ['ดี'] } }], /ต้องอยู่ในตัวเลือก/);
  bad([{ itemLabel: 'แรงดัน', inputType: 'NUMBER', passCondition: { min: 10, max: 5 } }], /ค่าต่ำสุดต้องไม่มากกว่า/);
  bad([{ itemLabel: 'แรงดัน', inputType: 'NUMBER', passCondition: { min: 'abc' } }], /ไม่ถูกต้อง/);
  bad([{ itemLabel: 'บันทึก', inputType: 'TEXT' }], /อย่างน้อย 1 ข้อ/);
  const [item] = normalizeChecklistItems([{ itemLabel: 'แรงดัน', inputType: 'NUMBER', passCondition: { min: '1', max: '' } }]);
  assert.deepEqual(item.condition, { min: 1 });
});

/* ---------- report lifecycle ---------- */
test('a device counts on a report date only between registration and deactivation', () => {
  const asset = { EQUIPMENT_ID: 'E1', STATUS: 'ACTIVE', CREATED_AT: '2026-12-10T02:00:00.000Z' };
  assert.equal(assetAppliesOn(asset, '2026-12-09'), false);
  assert.equal(assetAppliesOn(asset, '2026-12-10'), true);
  const retired = { EQUIPMENT_ID: 'E2', STATUS: 'INACTIVE', CREATED_AT: '2026-11-01T02:00:00.000Z', UPDATED_AT: '2026-12-15T02:00:00.000Z' };
  assert.equal(assetAppliesOn(retired, '2026-12-14'), true);
  assert.equal(assetAppliesOn(retired, '2026-12-15'), false);
  assert.equal(assetAppliesOn(retired, '2026-12-20', new Set(['E2|2026-12-20'])), true);
});

test('monthly report keeps past results stable when devices are added or retired', async () => {
  setSheets({
    EQUIPMENT_MASTER: [['MON', 'Monitor', '', '', 'DAILY', 1, 'DAY', 'ACTIVE', '', '', '', '']],
    BRANCH_EQUIPMENT: [
      ['E1', 'B01', 'MON', 'M-1', '', '', '', '', '', '', 'a'.repeat(48), 'ACTIVE', '2026-11-01T01:00:00.000Z', 'x', '2026-11-01T01:00:00.000Z', 'x'],
      ['E2', 'B01', 'MON', 'M-2', '', '', '', '', '', '', 'b'.repeat(48), 'ACTIVE', '2026-12-10T01:00:00.000Z', 'x', '2026-12-10T01:00:00.000Z', 'x'],
      ['E3', 'B01', 'MON', 'M-3', '', '', '', '', '', '', 'c'.repeat(48), 'INACTIVE', '2026-11-01T01:00:00.000Z', 'x', '2026-12-05T01:00:00.000Z', 'x']
    ],
    EQUIPMENT_INSPECTION: [
      ['I1', 'E1', 'B01', 'MON', '2026-12-03', '08:00:00', 1, 'PASS', 'U1', 'A', '', ''],
      ['I2', 'E3', 'B01', 'MON', '2026-12-03', '08:05:00', 1, 'FAIL', 'U1', 'A', '', ''],
      ['I3', 'E1', 'B01', 'MON', '2026-12-08', '08:00:00', 1, 'PASS', 'U1', 'A', '', ''],
      ['I4', 'E1', 'B01', 'MON', '2026-12-11', '08:00:00', 1, 'PASS', 'U1', 'A', '', '']
    ]
  });
  const { statusCode, body } = await call('get', '/reports/monthly', { query: { month: '12', year: '2026' } });
  assert.equal(statusCode, 200);
  const days = body.data[0].days;
  assert.equal(days[3].status, 'FAIL', 'retired device E3 still shows its past FAIL');
  assert.equal(days[8].status, 'PASS', 'E2 registered on the 10th does not make the 8th partial');
  assert.equal(days[11].status, 'PARTIAL', 'after registration E2 is expected too');
  assert.equal(body.data[0].assetCount, 2);
});

test('inspection save rejects a stale checklist version and writes details before the header', async () => {
  setSheets({
    EQUIPMENT_MASTER: [['MON', 'Monitor', '', '', 'DAILY', 1, 'DAY', 'ACTIVE', '', '', '', '']],
    EQUIPMENT_CHECKLIST_MASTER: [['ECI-1', 'MON', 2, 1, 'เปิดเครื่องได้', 'PASS_FAIL', 'TRUE', '[]', '{}', 'TRUE', 'ACTIVE', '', '']],
    BRANCH_EQUIPMENT: [['E1', 'B01', 'MON', 'M-1', '', '', '', '', '', '', 'a'.repeat(48), 'ACTIVE', '2026-11-01T01:00:00.000Z', 'x', '', 'x']]
  });
  const stale = await call('post', '/inspections', { body: { equipmentId: 'E1', checklistVersion: 1, answers: [{ checklistItemId: 'ECI-1', value: 'PASS' }] } });
  assert.equal(stale.statusCode, 409);
  assert.equal(stale.body.code, 'CHECKLIST_CHANGED');

  appended.length = 0;
  const ok = await call('post', '/inspections', { body: { equipmentId: 'E1', checklistVersion: 2, answers: [{ checklistItemId: 'ECI-1', value: 'PASS' }] } });
  assert.equal(ok.statusCode, 201);
  assert.deepEqual(appended.map(a => a.sheet), ['EQUIPMENT_INSPECTION_DETAIL', 'EQUIPMENT_INSPECTION']);

  const missing = await call('post', '/inspections', { body: { equipmentId: 'E1', answers: [] } });
  assert.equal(missing.statusCode, 400);
});

test('asset and master writes reject invalid status, interval and photo links', async () => {
  setSheets({
    EQUIPMENT_MASTER: [['MON', 'Monitor', '', '', 'DAILY', 1, 'DAY', 'ACTIVE', '', '', '', '']],
    BRANCH_EQUIPMENT: [['E1', 'B01', 'MON', 'M-1', '', '', '', '', '', '', 'a'.repeat(48), 'ACTIVE', '', 'x', '', 'x']]
  });
  assert.equal((await call('put', '/branch-assets/:id', { params: { id: 'E1' }, body: { status: 'BROKEN' } })).statusCode, 400);
  assert.equal((await call('put', '/branch-assets/:id', { params: { id: 'E1' }, body: { assetCode: '' } })).statusCode, 400);
  assert.equal((await call('post', '/branch-assets', { body: { masterCode: 'MON', assetCode: 'M-9', photoUrl: 'javascript:x' } })).statusCode, 400);
  assert.equal((await call('put', '/master/:code', { params: { code: 'MON' }, body: { cycleInterval: 0 } })).statusCode, 400);
  assert.equal((await call('put', '/master/:code', { params: { code: 'MON' }, body: { status: 'DELETED' } })).statusCode, 400);
});

/* ---------- client ---------- */
test('every element the Equipment client requires exists in the view', () => {
  const client = read('public/modules/equipment/equipment.client.js');
  const view = read('public/views/equipment.html');
  const viewIds = new Set([...view.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
  const dynamic = new Set(['eqPrintQr', 'eqQrCanvas']); // created inside the QR modal
  const optional = new Set([...client.matchAll(/setText\("([^"]+)"/g)].map(m => m[1]));
  const required = [...client.matchAll(/\$\("([^"]+)"\)(?!\?)/g)].map(m => m[1])
    .filter(id => !dynamic.has(id) && !optional.has(id) && !new RegExp(`if\\s*\\(\\s*\\$\\("${id}"\\)`).test(client));
  const missing = [...new Set(required)].filter(id => !viewIds.has(id));
  assert.deepEqual(missing, []);
});

test('hidden result/checklist cards stay hidden and the QR hook is removed on destroy', () => {
  const css = read('public/modules/equipment/equipment.style.css');
  assert.match(css, /\.eq-result-card\[hidden\][^{]*\{display:none!important\}/);
  const client = read('public/modules/equipment/equipment.client.js');
  assert.match(client, /delete window\.openEquipmentInspectionByQr/);
  assert.match(client, /checklistVersion:activeDevice\.checklist\.version/);
  assert.match(client, /withBusy\("eqSaveAsset"/);
});

test('Master list reports the active checklist version and item count per equipment type', async () => {
  setSheets({
    EQUIPMENT_MASTER: [
      ['MON', 'Monitor', '', '', 'DAILY', 1, 'DAY', 'ACTIVE', '', '', '', ''],
      ['DEF', 'Defibrillator', '', '', 'DAILY', 1, 'DAY', 'ACTIVE', '', '', '', '']
    ],
    EQUIPMENT_CHECKLIST_MASTER: [
      ['A', 'MON', 1, 1, 'old', 'PASS_FAIL', 'TRUE', '[]', '{}', 'TRUE', 'ACTIVE', '', ''],
      ['B', 'MON', 2, 1, 'new 1', 'PASS_FAIL', 'TRUE', '[]', '{}', 'TRUE', 'ACTIVE', '', ''],
      ['C', 'MON', 2, 2, 'new 2', 'TEXT', 'FALSE', '[]', '{}', 'FALSE', 'ACTIVE', '', '']
    ]
  });
  const { body } = await call('get', '/master', {});
  const byCode = Object.fromEntries(body.data.map(m => [m.masterCode, m]));
  assert.deepEqual([byCode.MON.checklistVersion, byCode.MON.checklistItemCount], [2, 2]);
  assert.deepEqual([byCode.DEF.checklistVersion, byCode.DEF.checklistItemCount], [0, 0]);
  assert.equal(checklistSummary([]).size, 0);
});

test('checklist editing is discoverable: labelled button, how-to, admin shortcut and type-aware fields', () => {
  const client = read('public/modules/equipment/equipment.client.js');
  const view = read('public/views/equipment.html');
  assert.match(client, /data-edit-checklist="[^"]*"><i class="fa-solid fa-list-check"><\/i> แก้ไขรายการตรวจ/);
  assert.match(client, /data-asset-checklist=/);
  assert.match(client, /data-ci-for="NUMBER"/);
  assert.match(client, /data-ci-for="SELECT"/);
  assert.match(view, /class="eq-howto"/);
  assert.match(view, /<th>รายการตรวจ<\/th>/);
  assert.match(view, /id="eqCloseChecklist"/);
});
