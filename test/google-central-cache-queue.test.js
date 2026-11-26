const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

function loadGoogleConfigWithFakeApi() {
  const originalLoad = Module._load;
  let readCalls = 0;
  let writeCalls = 0;
  let value = 'initial';
  let failNextRead = false;

  class FakeGoogleAuth {
    async getClient() { return {}; }
  }

  const fakeSheets = {
    spreadsheets: {
      values: {
        async get(request) {
          readCalls += 1;
          if (failNextRead) {
            failNextRead = false;
            const error = new Error('Quota exceeded for quota metric Read requests');
            error.code = 429;
            throw error;
          }
          return { data: { values: [[request.range], [value]] } };
        },
        async append() {
          writeCalls += 1;
          value = 'updated';
          return { data: { updates: { updatedRange: 'INVENTORY_MASTER!A2:D2' } } };
        },
        async update() {
          writeCalls += 1;
          value = 'updated';
          return { data: { updatedRange: 'INVENTORY_MASTER!A2:D2' } };
        }
      },
      async get() { return { data: { sheets: [] } }; },
      async batchUpdate() { writeCalls += 1; return { data: {} }; }
    }
  };

  const fakeGoogle = {
    auth: { GoogleAuth: FakeGoogleAuth },
    sheets: () => fakeSheets
  };

  Module._load = function (request, parent, isMain) {
    if (request === 'dotenv') return { config() {} };
    if (request === 'googleapis') return { google: fakeGoogle };
    return originalLoad.call(this, request, parent, isMain);
  };

  process.env.GOOGLE_SHEET_ID = 'test-spreadsheet';
  process.env.GSHEETS_READ_CACHE_TTL_MS = '5000';
  process.env.GSHEETS_READ_INTERVAL_MS = '1000';
  process.env.GSHEETS_WRITE_INTERVAL_MS = '1000';

  const configPath = path.resolve(__dirname, '../src/config/google.js');
  delete require.cache[configPath];
  const config = require(configPath);
  Module._load = originalLoad;

  return {
    config,
    counts: () => ({ readCalls, writeCalls }),
    setValue(next) { value = next; },
    failOneRead() { failNextRead = true; }
  };
}

test('central cache deduplicates simultaneous identical reads and serves cache hits', async () => {
  const fake = loadGoogleConfigWithFakeApi();
  const sheets = await fake.config.getSheets();
  const request = { spreadsheetId: 'test-spreadsheet', range: 'INVENTORY_MASTER!A:Z' };

  const [first, second] = await Promise.all([
    sheets.spreadsheets.values.get(request),
    sheets.spreadsheets.values.get(request)
  ]);
  const third = await sheets.spreadsheets.values.get(request);

  assert.deepEqual(first.data, second.data);
  assert.deepEqual(first.data, third.data);
  assert.equal(fake.counts().readCalls, 1);
  assert.ok(fake.config.getGoogleSheetsMetrics().cacheHits >= 2);
});

test('successful writes invalidate cached reads for the spreadsheet', async () => {
  const fake = loadGoogleConfigWithFakeApi();
  const sheets = await fake.config.getSheets();
  const request = { spreadsheetId: 'test-spreadsheet', range: 'INVENTORY_MASTER!A:Z' };

  await sheets.spreadsheets.values.get(request);
  await sheets.spreadsheets.values.append({
    spreadsheetId: 'test-spreadsheet',
    range: 'INVENTORY_MASTER!A:Z',
    requestBody: { values: [['A']] }
  });
  const refreshed = await sheets.spreadsheets.values.get(request);

  assert.equal(fake.counts().readCalls, 2);
  assert.equal(fake.counts().writeCalls, 1);
  assert.equal(refreshed.data.values[1][0], 'updated');
});

test('different spreadsheet IDs do not share cached read results', async () => {
  const fake = loadGoogleConfigWithFakeApi();
  const sheets = await fake.config.getSheets();
  await sheets.spreadsheets.values.get({ spreadsheetId: 'sheet-a', range: 'A:A' });
  await sheets.spreadsheets.values.get({ spreadsheetId: 'sheet-b', range: 'A:A' });
  assert.equal(fake.counts().readCalls, 2);
});

test('quota errors are retried with backoff instead of immediately failing the module request', async () => {
  const fake = loadGoogleConfigWithFakeApi();
  const sheets = await fake.config.getSheets();
  fake.failOneRead();
  const result = await sheets.spreadsheets.values.get({
    spreadsheetId: 'retry-sheet',
    range: 'A:A'
  });
  assert.equal(fake.counts().readCalls, 2);
  assert.equal(result.data.values[1][0], 'initial');
});
