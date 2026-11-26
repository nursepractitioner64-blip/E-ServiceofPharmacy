// Regression tests for issues found in the 2026-11 code review.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://user:pass@127.0.0.1:1/test';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('sheet writes neutralise formula injection but keep ordinary values', () => {
  const { sanitizeCellValue } = require(path.join(root, 'src/config/google'));
  assert.equal(sanitizeCellValue('=IMPORTXML("http://x")'), `'=IMPORTXML("http://x")`);
  assert.equal(sanitizeCellValue('  =1+1'), `'  =1+1`);
  assert.equal(sanitizeCellValue('LOT-001'), 'LOT-001');
  assert.equal(sanitizeCellValue('-5'), '-5');
  assert.equal(sanitizeCellValue(12), 12);
});

test('generic updateRow keeps columns that were not supplied', () => {
  const google = read('src/config/google.js');
  const block = google.slice(google.indexOf('async function updateRow('), google.indexOf('async function deleteRow('));
  assert.match(block, /existingRow\[index\]/);
  assert.match(block, /hasOwnProperty\.call/);
});

test('daily check buckets UTC timestamps by the Bangkok calendar day', () => {
  const { calendarParts } = require(path.join(root, 'src/modules/dailycheck/dailycheck.routes'));
  // 2026-11-30 23:30 UTC is 2026-12-01 06:30 in Bangkok.
  const iso = '2026-11-30T23:30:00.000Z';
  assert.deepEqual(calendarParts(iso, new Date(iso)), { y: 2026, m: 12, day: 1 });
  // Wall-clock values without a timezone are taken as written.
  const local = new Date(2026, 10, 30, 8, 0, 0);
  assert.deepEqual(calendarParts('30/11/2026 08:00:00', local), { y: 2026, m: 11, day: 30 });
});

test('receive drug validates input, uses DRUG_MASTER and the session user', async (t) => {
  const repo = require(path.join(root, 'src/modules/receivedrug/receivedrug.repository'));
  const service = require(path.join(root, 'src/modules/receivedrug/receivedrug.service'));
  const written = [];
  t.mock.method(repo, 'getDrugMaster', async () => [{ CODE: 'CD01', NAME: 'Pethidine 50 mg', UNIT: 'amp' }]);
  t.mock.method(repo, 'getReceiveList', async () => []);
  t.mock.method(repo, 'getStockMovements', async () => []);
  t.mock.method(repo, 'insertReceiveDrug', async data => { written.push(['receive', data]); });
  t.mock.method(repo, 'insertStockMovement', async data => { written.push(['movement', data]); });

  const base = { dateIn: '2026-11-26', code: 'cd01', qty: '5', lot: 'L1', exp: '2027-12-31', supplier: 'คลัง', user: 'พยาบาล ก' };

  await assert.rejects(service.create({ ...base, code: '' }), /กรุณาเลือกรายการยา/);
  await assert.rejects(service.create({ ...base, qty: '-1' }), /มากกว่า 0/);
  await assert.rejects(service.create({ ...base, code: 'XX' }), /ไม่พบรหัสยา/);
  assert.equal(written.length, 0, 'invalid input must not write to Google Sheets');

  const result = await service.create(base);
  assert.match(result.receiveNo, /^RCIC\d{6}-00001$/);
  const [, record] = written[0];
  assert.equal(record.code, 'CD01');
  assert.equal(record.name, 'Pethidine 50 mg');
  assert.equal(record.qty, 5);

  const controller = read('src/modules/receivedrug/receivedrug.controller.js');
  assert.match(controller, /req\.authUser\?\.fullName/);
  const client = read('public/modules/receivedrug/receivedrug.client.js');
  assert.match(client, /getElementById\("code"\)\.value/);
});

test('admin branch selection never offers or stores the unsupported ALL context', () => {
  const client = read('public/assets/js/auth.client.js');
  const routes = read('src/modules/branches/branches.routes.js');
  assert.doesNotMatch(client, /data-branch-id="ALL"/);
  assert.doesNotMatch(client, /setItem\(branchStorageKey\(user\), 'ALL'\)/);
  assert.match(routes, /branchId\.toUpperCase\(\) === 'ALL'/);
});

test('global Escape handler does not call missing page functions', () => {
  const modal = read('public/assets/js/modal.js');
  assert.match(modal, /typeof window\.closeReceiveModal === "function"/);
});

test('index.html does not reference stylesheets that do not exist', () => {
  const html = read('public/index.html');
  const links = [...html.matchAll(/<link[^>]+href="(\/[^"?]+\.css)"/g)].map(m => m[1]);
  assert.ok(links.length > 5);
  for (const href of links) {
    assert.ok(fs.existsSync(path.join(root, 'public', href)), `${href} exists`);
  }
});

test('every SPA route points to existing view and module files', () => {
  const app = read('public/assets/js/app.js');
  const files = [...app.matchAll(/"(\/(?:views|modules)\/[^"]+)"/g)].map(m => m[1]);
  assert.ok(files.length > 20);
  for (const file of files) {
    assert.ok(fs.existsSync(path.join(root, 'public', file)), `${file} exists`);
  }
});

test('SPA router ignores stale navigations and binds the click handler once', () => {
  const app = read('public/assets/js/app.js');
  assert.match(app, /let navigationToken = 0/);
  assert.match(app, /if \(navigationBound\)/);
  assert.ok((app.match(/isStaleNavigation\(token\)/g) || []).length >= 6);
});

test('controlled drug entry page reads the controlled section of the system dashboard', () => {
  const client = read('public/modules/controlleddrug/controlleddrug.client.js');
  assert.match(client, /json\.data\?\.controlled/);
  assert.match(client, /function esc\(/);
});

test('rendering of sheet data is HTML-escaped in modules that previously were not', () => {
  for (const file of [
    'public/modules/receivedrug/receivedrug.client.js',
    'public/modules/drugbalance/stockbalance.client.js',
    'public/modules/dispense/dispense.client.js',
    'public/modules/receivestock/receivestock.client.js',
    'public/modules/controlleddrug/controlleddrug.client.js'
  ]) {
    assert.match(read(file), /function esc\(value\)/, file);
  }
  assert.doesNotMatch(read('public/modules/receivedrug/receivedrug.client.js'), /JSON\.stringify\(row\)/);
});

test('upload parser does not log patient rows', () => {
  const mapper = read('src/modules/dispense/dispense.mapper.js');
  assert.doesNotMatch(mapper, /console\.log\(\s*"SAMPLE:"/);
});

test('.env.example documents every required setting without real values', () => {
  const example = read('.env.example');
  for (const key of ['GOOGLE_SHEET_ID', 'DATABASE_URL', 'SESSION_SECRET', 'AUTH_BOOTSTRAP_ADMIN_USERNAME', 'AUTH_BOOTSTRAP_ADMIN_PASSWORD', 'LINE_CHANNEL_ID', 'LINE_CHANNEL_SECRET']) {
    assert.match(example, new RegExp(`^${key}=`, 'm'), key);
  }
  assert.doesNotMatch(example, /BEGIN PRIVATE KEY/);
});
