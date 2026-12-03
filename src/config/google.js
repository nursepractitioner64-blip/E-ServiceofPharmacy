const path = require("path");
const dns = require("dns");
const dotenv = require("dotenv");
const { google } = require("googleapis");

/* =====================================================
   GOOGLE SHEETS CONFIG
   ===================================================== */

try {
  dns.setDefaultResultOrder("ipv4first");
} catch (err) {
  console.warn(
    "⚠️ ไม่สามารถตั้ง DNS result order:",
    err.message
  );
}

dotenv.config({
  path: path.join(__dirname, "../../.env")
});

/* =====================================================
   SPREADSHEET ID
   ===================================================== */

function getSpreadsheetId() {
  const id = String(
    process.env.GOOGLE_SHEET_ID || ""
  ).trim();

  if (!id) {
    throw new Error(
      "GOOGLE_SHEET_ID ยังไม่ได้ตั้งค่าใน .env"
    );
  }

  return id;
}

/* =====================================================
   ENV HELPERS
   ===================================================== */

function normalizePrivateKey(value) {
  return String(value || "")
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n")
    .trim();
}

/* =====================================================
   CELL SANITIZER
   ป้องกัน Formula Injection: ข้อความที่ผู้ใช้กรอกและขึ้นต้นด้วย "="
   จะถูกตีความเป็นสูตรเมื่อใช้ valueInputOption = USER_ENTERED
   (เช่น =IMPORTXML(...) ส่งข้อมูลออกนอกระบบ) จึงเติม ' นำหน้าให้เป็นข้อความ
   ===================================================== */

function sanitizeCellValue(value) {
  if (typeof value !== "string") return value;
  return /^\s*=/.test(value) ? `'${value}` : value;
}

/* =====================================================
   GOOGLE AUTH CONFIG
   ===================================================== */

function getAuthConfig() {
  const scopes = [
    "https://www.googleapis.com/auth/spreadsheets"
  ];

  /* ===================================================
     RENDER / PRODUCTION
     GOOGLE_SERVICE_ACCOUNT = JSON
  =================================================== */

  if (process.env.GOOGLE_SERVICE_ACCOUNT) {
    let raw = String(
      process.env.GOOGLE_SERVICE_ACCOUNT
    ).trim();

    raw = raw
      .replace(/\r\n/g, "")
      .replace(/\\n/g, "\n");

    let credentials;

    try {
      credentials = JSON.parse(raw);
    } catch (err) {
      throw new Error(
        `GOOGLE_SERVICE_ACCOUNT ไม่ใช่ JSON ที่ถูกต้อง: ${err.message}`
      );
    }

    if (
      !credentials.client_email ||
      !credentials.private_key
    ) {
      throw new Error(
        "GOOGLE_SERVICE_ACCOUNT ไม่มี client_email หรือ private_key"
      );
    }

    credentials.private_key =
      normalizePrivateKey(
        credentials.private_key
      );

    return {
      scopes,
      credentials
    };
  }

  /* ===================================================
     RENDER / PRODUCTION
     EMAIL + PRIVATE KEY
  =================================================== */

  if (
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
    process.env.GOOGLE_PRIVATE_KEY
  ) {
    const clientEmail = String(
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
    ).trim();

    const privateKey =
      normalizePrivateKey(
        process.env.GOOGLE_PRIVATE_KEY
      );

    if (
      !clientEmail ||
      !privateKey
    ) {
      throw new Error(
        "GOOGLE_SERVICE_ACCOUNT_EMAIL หรือ GOOGLE_PRIVATE_KEY ว่าง"
      );
    }

    return {
      scopes,

      credentials: {
        client_email: clientEmail,
        private_key: privateKey
      }
    };
  }

  /* ===================================================
     LOCAL
     =================================================== */

  return {
    scopes,

    keyFile: path.join(
      __dirname,
      "../../service-account.json"
    )
  };
}

/* =====================================================
   SERVICE ACCOUNT CREDENTIALS (shared)
   ให้โมดูลที่ใช้ไลบรารีอื่น (เช่น google-spreadsheet + JWT)
   ใช้ข้อมูลรับรองชุดเดียวกับ getSheets() ทั้ง 3 รูปแบบ:
   GOOGLE_SERVICE_ACCOUNT (JSON), EMAIL + PRIVATE_KEY, หรือ service-account.json
   ===================================================== */

function getServiceAccountCredentials() {
  const config = getAuthConfig();

  if (config.credentials) {
    return {
      client_email: config.credentials.client_email,
      private_key: config.credentials.private_key,
      scopes: config.scopes
    };
  }

  let json;

  try {
    json = JSON.parse(
      require("fs").readFileSync(config.keyFile, "utf8")
    );
  } catch (err) {
    throw new Error(
      `ไม่พบข้อมูลรับรอง Google Service Account (ตั้งค่า GOOGLE_SERVICE_ACCOUNT หรือ GOOGLE_SERVICE_ACCOUNT_EMAIL/GOOGLE_PRIVATE_KEY หรือวางไฟล์ service-account.json): ${err.message}`
    );
  }

  return {
    client_email: json.client_email,
    private_key: normalizePrivateKey(json.private_key),
    scopes: config.scopes
  };
}

/* =====================================================
   AUTH CACHE
   ===================================================== */

let authPromise = null;
let sheetsPromise = null;

/* =====================================================
   CREATE GOOGLE AUTH
   ===================================================== */

async function createAuth() {
  const authConfig =
    getAuthConfig();

  console.log(
    "🔐 GOOGLE AUTH:",
    authConfig.credentials
      ? "ENV"
      : `KEYFILE: ${authConfig.keyFile}`
  );

  const auth =
    new google.auth.GoogleAuth(
      authConfig
    );

  /*
   * Google Auth อาจต้องเรียก OAuth token
   * จึง retry กรณี network / DNS สะดุด
   */

  const maxAttempts = 3;

  let lastError = null;

  for (
    let attempt = 1;
    attempt <= maxAttempts;
    attempt++
  ) {
    try {
      const client =
        await auth.getClient();

      console.log(
        `✅ GOOGLE AUTH CLIENT READY (attempt ${attempt})`
      );

      return client;

    } catch (err) {

      lastError = err;

      console.error(
        `❌ GOOGLE AUTH CLIENT FAILED (${attempt}/${maxAttempts}):`,
        err.code ||
          err.message
      );

      if (
        attempt < maxAttempts
      ) {

        const delay =
          attempt * 1000;

        console.log(
          `⏳ Retry Google Auth ใน ${delay} ms...`
        );

        await new Promise(
          resolve =>
            setTimeout(
              resolve,
              delay
            )
        );
      }
    }
  }

  throw lastError;
}

/* =====================================================
   GOOGLE SHEETS CLIENT
   ===================================================== */

async function getSheets() {

  /*
   * สร้าง Auth เพียงครั้งเดียว
   * ต่อ Node process
   */

  if (!authPromise) {

    authPromise =
      createAuth()
        .catch(err => {

          /*
           * ถ้า Auth ครั้งแรกพัง
           * อนุญาตให้ request ถัดไปลองใหม่
           */

          authPromise = null;

          throw err;
        });
  }

  const client =
    await authPromise;

  /*
   * สร้าง Sheets API object เพียงครั้งเดียว
   */

  if (!sheetsPromise) {

    sheetsPromise =
      Promise.resolve(
        google.sheets({
          version: "v4",
          auth: client
        })
      );
  }

  const rawSheets = await sheetsPromise;

  // Install the shared request governor once on the API client. Every module
  // receives this same wrapped client, including modules that call
  // sheets.spreadsheets.values.get() directly instead of readRows().
  installCentralGoogleSheetsControls(rawSheets);

  return rawSheets;
}

/* =====================================================
   CENTRAL GOOGLE SHEETS CACHE + REQUEST QUEUE
   ===================================================== */

const READ_CACHE_TTL_MS = Math.max(1000, Number(process.env.GSHEETS_READ_CACHE_TTL_MS || 10000));
const READ_CACHE_MAX_ENTRIES = Math.max(50, Number(process.env.GSHEETS_READ_CACHE_MAX_ENTRIES || 800));
const READ_REQUEST_INTERVAL_MS = Math.max(1000, Number(process.env.GSHEETS_READ_INTERVAL_MS || 1250)); // <= 48 starts/minute
const WRITE_REQUEST_INTERVAL_MS = Math.max(1000, Number(process.env.GSHEETS_WRITE_INTERVAL_MS || 1250));
const readCache = new Map();
const readInFlight = new Map();
const cacheEpochs = new Map();
let readQueue = Promise.resolve();
let writeQueue = Promise.resolve();
let nextReadAt = 0;
let nextWriteAt = 0;
let controlsInstalled = false;
let readRequestCount = 0;
let writeRequestCount = 0;
let cacheHitCount = 0;

function stableRequestKey(args) {
  try { return JSON.stringify(args || {}); } catch (_) { return String(args); }
}

function isQuotaError(err) {
  const message = String(err?.message || '').toLowerCase();
  const status = Number(err?.code || err?.response?.status || err?.status || 0);
  const reasons = (err?.errors || err?.response?.data?.error?.errors || [])
    .map(item => String(item?.reason || '').toLowerCase()).join(' ');
  return status === 429 || (status === 403 && /quota|rate.?limit|user.?rate/i.test(`${message} ${reasons}`)) || /quota exceeded|rate limit exceeded|user rate limit exceeded/.test(message);
}

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

function enqueueThrottled(kind, operation) {
  const isRead = kind === 'read';
  const interval = isRead ? READ_REQUEST_INTERVAL_MS : WRITE_REQUEST_INTERVAL_MS;
  const run = async () => {
    const now = Date.now();
    const nextAt = isRead ? nextReadAt : nextWriteAt;
    const wait = Math.max(0, nextAt - now);
    if (wait) await sleep(wait);
    const startedAt = Date.now();
    if (isRead) { nextReadAt = startedAt + interval; readRequestCount += 1; }
    else { nextWriteAt = startedAt + interval; writeRequestCount += 1; }
    let lastError;
    for (let attempt = 0; attempt < 4; attempt++) {
      try { return await operation(); }
      catch (err) {
        lastError = err;
        if (!isQuotaError(err) || attempt === 3) throw err;
        const delay = Math.min(15000, 1500 * (2 ** attempt));
        console.warn(`⚠️ Google Sheets quota/rate limit; retry ${attempt + 1}/3 after ${delay}ms`);
        await sleep(delay);
        const retryNow = Date.now();
        if (isRead) nextReadAt = Math.max(nextReadAt, retryNow + interval);
        else nextWriteAt = Math.max(nextWriteAt, retryNow + interval);
        if (isRead) readRequestCount += 1; else writeRequestCount += 1;
      }
    }
    throw lastError;
  };

  if (isRead) {
    const task = readQueue.then(run, run);
    readQueue = task.catch(() => {});
    return task;
  }
  const task = writeQueue.then(run, run);
  writeQueue = task.catch(() => {});
  return task;
}

function pruneReadCache() {
  const now = Date.now();
  for (const [key, item] of readCache) {
    if (item.expiresAt <= now) readCache.delete(key);
  }
  while (readCache.size > READ_CACHE_MAX_ENTRIES) {
    const oldestKey = readCache.keys().next().value;
    readCache.delete(oldestKey);
  }
}

function invalidateSpreadsheetCache(spreadsheetId) {
  const id = String(spreadsheetId || '');
  if (id) cacheEpochs.set(id, (cacheEpochs.get(id) || 0) + 1);
  // Header metadata is also refreshed after writes/schema changes.
  if (typeof headerCache !== 'undefined') headerCache.clear();
  for (const key of readCache.keys()) {
    if (!id || key.includes(`\"spreadsheetId\":\"${id}\"`)) readCache.delete(key);
  }
  for (const key of readInFlight.keys()) {
    if (!id || key.includes(`\"spreadsheetId\":\"${id}\"`)) readInFlight.delete(key);
  }
}

function wrapReadMethod(target, methodName, ttlMs = READ_CACHE_TTL_MS) {
  if (!target || typeof target[methodName] !== 'function' || target[methodName].__centralSheetsWrapped) return;
  const original = target[methodName].bind(target);
  const wrapped = function (...args) {
    const request = args[0] || {};
    const key = `${methodName}:${stableRequestKey(request)}`;
    const spreadsheetId = String(request.spreadsheetId || '');
    const requestEpoch = cacheEpochs.get(spreadsheetId) || 0;
    const cached = readCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      cacheHitCount += 1;
      return Promise.resolve(cached.value);
    }
    if (readInFlight.has(key)) { cacheHitCount += 1; return readInFlight.get(key); }
    let pending;
    pending = enqueueThrottled('read', () => original(...args))
      .then(result => {
        // Do not repopulate the cache with a read that began before a write.
        if (spreadsheetId && (cacheEpochs.get(spreadsheetId) || 0) === requestEpoch) {
          readCache.set(key, { value: result, expiresAt: Date.now() + ttlMs, spreadsheetId });
          pruneReadCache();
        }
        return result;
      })
      .finally(() => {
        if (readInFlight.get(key) === pending) readInFlight.delete(key);
      });
    readInFlight.set(key, pending);
    return pending;
  };
  wrapped.__centralSheetsWrapped = true;
  target[methodName] = wrapped;
}

function wrapWriteMethod(target, methodName) {
  if (!target || typeof target[methodName] !== 'function' || target[methodName].__centralSheetsWrapped) return;
  const original = target[methodName].bind(target);
  const wrapped = function (...args) {
    const request = args[0] || {};
    return enqueueThrottled('write', () => original(...args)).then(result => {
      invalidateSpreadsheetCache(request.spreadsheetId);
      return result;
    });
  };
  wrapped.__centralSheetsWrapped = true;
  target[methodName] = wrapped;
}

function installCentralGoogleSheetsControls(sheets) {
  if (controlsInstalled || !sheets?.spreadsheets) return;
  const api = sheets.spreadsheets;
  // Read endpoints used throughout the existing codebase.
  wrapReadMethod(api, 'get', 30000);
  wrapReadMethod(api, 'getByDataFilter', 30000);
  if (api.values) {
    wrapReadMethod(api.values, 'get');
    wrapReadMethod(api.values, 'batchGet');
    wrapReadMethod(api.values, 'batchGetByDataFilter');
    wrapWriteMethod(api.values, 'append');
    wrapWriteMethod(api.values, 'update');
    wrapWriteMethod(api.values, 'batchUpdate');
    wrapWriteMethod(api.values, 'clear');
    wrapWriteMethod(api.values, 'batchClear');
  }
  // Structural changes (add/delete rows, formatting, sheet creation) also
  // invalidate all cached reads for the spreadsheet.
  wrapWriteMethod(api, 'batchUpdate');
  controlsInstalled = true;
  console.log('🧠 CENTRAL GOOGLE SHEETS CACHE + QUEUE ENABLED');
}

function getGoogleSheetsMetrics() {
  pruneReadCache();
  return {
    cacheEntries: readCache.size,
    cacheHits: cacheHitCount,
    readRequestsStarted: readRequestCount,
    writeRequestsStarted: writeRequestCount,
    pendingReadRequests: readInFlight.size
  };
}

/* =====================================================
   HEADER CACHE
   ===================================================== */

const headerCache =
  new Map();

/* =====================================================
   GET HEADERS
   ===================================================== */

async function getHeaders(
  sheetName
) {

  if (
    headerCache.has(
      sheetName
    )
  ) {

    return headerCache.get(
      sheetName
    );
  }

  const sheets =
    await getSheets();

  const res =
    await sheets.spreadsheets.values.get({

      spreadsheetId:
        getSpreadsheetId(),

      range:
        `${sheetName}!A1:Z1`
    });

  const headers =
    (res.data.values || [])[0] ||
    [];

  console.log(
    `📋 ${sheetName} HEADERS =`,
    headers
  );

  if (
    !headers.length
  ) {

    throw new Error(
      `ไม่พบ Header ใน Sheet ${sheetName}`
    );
  }

  headerCache.set(
    sheetName,
    headers
  );

  return headers;
}

/* =====================================================
   ENSURE HEADER
   เพิ่มคอลัมน์ใหม่ท้าย Header โดยไม่กระทบข้อมูลเดิม
   ===================================================== */
async function ensureHeader(sheetName, headerName) {
  const sheets = await getSheets();
  const range = `${sheetName}!A1:Z1`;
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: getSpreadsheetId(),
    range
  });
  const headers = (response.data.values || [])[0] || [];
  const wanted = String(headerName || "").trim().toUpperCase();
  if (!wanted) throw new Error("Header name is required");
  if (headers.some(value => String(value || "").trim().toUpperCase() === wanted)) {
    headerCache.set(sheetName, headers);
    return false;
  }
  if (headers.length >= 26) {
    throw new Error(`ไม่สามารถเพิ่มคอลัมน์ ${wanted} ใน ${sheetName}: เกินช่วง A:Z`);
  }
  const columnNumber = headers.length + 1;
  const column = columnNumberToLetter(columnNumber);
  await sheets.spreadsheets.values.update({
    spreadsheetId: getSpreadsheetId(),
    range: `${sheetName}!${column}1`,
    valueInputOption: "RAW",
    requestBody: { values: [[wanted]] }
  });
  headerCache.set(sheetName, [...headers, wanted]);
  console.log(`[Google Sheets] Added header ${wanted} to ${sheetName}`);
  return true;
}

/* =====================================================
   READ ROWS
   ===================================================== */

async function readRows(
  sheetName
) {

  const sheets =
    await getSheets();

  const res =
    await sheets.spreadsheets.values.get({

      spreadsheetId:
        getSpreadsheetId(),

      range:
        `${sheetName}!A:Z`
    });

  const values =
    res.data.values || [];

  if (
    !values.length
  ) {

    return [];
  }

  const headers =
    values[0];

  return values
    .slice(1)
    .map(row => {

      const obj = {};

      headers.forEach(
        (h, i) => {

          obj[h] =
            row[i] ?? "";

        }
      );

      return obj;
    });
}

/* =====================================================
   APPEND ROW
   ===================================================== */

async function appendRow(
  sheetName,
  data = {}
) {

  const sheets =
    await getSheets();

  const headers =
    await getHeaders(
      sheetName
    );

  /* ===================================================
     NORMALIZE DATA
     =================================================== */

  const normalizedData = {};

  Object.keys(
    data || {}
  ).forEach(
    key => {

      normalizedData[
        String(key)
          .trim()
          .toUpperCase()
      ] = data[key];

    }
  );

  /* ===================================================
     BUILD ROW
     =================================================== */

  const row =
    headers.map(
      header => {

        const normalizedHeader =
          String(header)
            .trim()
            .toUpperCase();

        return sanitizeCellValue(
          normalizedData[
            normalizedHeader
          ] ?? ""
        );

      }
    );

  // ไม่ log ค่าข้อมูลทั้งแถว (อาจมีข้อมูลผู้ป่วย/ผู้ใช้) เก็บเฉพาะชื่อชีตและจำนวนคอลัมน์
  console.log(
    `💾 APPEND ${sheetName}: ${row.length} columns`
  );

  /* ===================================================
     VALIDATE
     =================================================== */

  const hasData =
    row.some(
      value =>
        String(
          value ?? ""
        ).trim() !== ""
    );

  if (!hasData) {

    throw new Error(
      `ไม่สามารถสร้างข้อมูลสำหรับ Sheet ${sheetName}`
    );
  }

  /* ===================================================
     GOOGLE SHEETS APPEND
     =================================================== */

  const result =
    await sheets.spreadsheets.values.append({

      spreadsheetId:
        getSpreadsheetId(),

      range:
        `${sheetName}!A:Z`,

      valueInputOption:
        "USER_ENTERED",

      insertDataOption:
        "INSERT_ROWS",

      requestBody: {

        values: [
          row
        ]
      }
    });

  const updatedRange =
    result.data
      ?.updates
      ?.updatedRange;

  console.log(
    "✅ GOOGLE SHEETS APPEND:",
    updatedRange
  );

  if (
    !updatedRange
  ) {

    throw new Error(
      `Google Sheets ไม่สามารถเพิ่มข้อมูลใน ${sheetName} ได้`
    );
  }

  return true;
}

/* =====================================================
   FIND ROW NUMBER
   ===================================================== */

async function findRowNumber(
  sheetName,
  keyHeader,
  keyValue
) {

  const sheets =
    await getSheets();

  const headers =
    await getHeaders(
      sheetName
    );

  const keyIndex =
    headers.findIndex(
      h =>
        String(h)
          .trim()
          .toUpperCase() ===
        String(keyHeader)
          .trim()
          .toUpperCase()
    );

  if (
    keyIndex === -1
  ) {

    throw new Error(
      `ไม่พบ Column ${keyHeader} ใน Sheet ${sheetName}`
    );
  }

  const columnLetter =
    columnNumberToLetter(
      keyIndex + 1
    );

  const res =
    await sheets.spreadsheets.values.get({

      spreadsheetId:
        getSpreadsheetId(),

      range:
        `${sheetName}!${columnLetter}:${columnLetter}`
    });

  const values =
    res.data.values || [];

  const wanted =
    String(
      keyValue ?? ""
    ).trim();

  /*
   * values[0] = Header
   * ข้อมูลจริงเริ่มแถว 2
   */

  for (
    let i = 1;
    i < values.length;
    i++
  ) {

    const current =
      String(
        values[i]?.[0] ?? ""
      ).trim();

    if (
      current === wanted
    ) {

      return i + 1;
    }
  }

  return null;
}

/* =====================================================
   COLUMN NUMBER → LETTER
   ===================================================== */

function columnNumberToLetter(
  number
) {

  let result = "";

  let n =
    Number(number);

  while (
    n > 0
  ) {

    const remainder =
      (n - 1) % 26;

    result =
      String.fromCharCode(
        65 + remainder
      ) +
      result;

    n =
      Math.floor(
        (n - 1) / 26
      );
  }

  return result;
}

/* =====================================================
   UPDATE ROW
   ===================================================== */

async function updateRow(
  sheetName,
  keyHeader,
  keyValue,
  data
) {

  const sheets =
    await getSheets();

  const headers =
    await getHeaders(
      sheetName
    );

  const rowNumber =
    await findRowNumber(
      sheetName,
      keyHeader,
      keyValue
    );

  if (
    !rowNumber
  ) {

    throw new Error(
      `ไม่พบข้อมูล ${keyHeader}=${keyValue} ใน Sheet ${sheetName}`
    );
  }

  const normalizedData = {};

  Object.keys(
    data || {}
  ).forEach(
    key => {

      normalizedData[
        String(key)
          .trim()
          .toUpperCase()
      ] = data[key];

    }
  );

  /*
   * อ่านค่าปัจจุบันของแถวก่อน เพื่อให้การอัปเดตเป็นแบบบางส่วน
   * (คอลัมน์ที่ไม่ได้ส่งมาใน data จะคงค่าเดิม ไม่ถูกเขียนทับเป็นค่าว่าง)
   * ใช้ FORMULA เพื่อให้สูตรเดิมและค่าวันที่ (serial number) ถูกเขียนกลับได้ตรงตามเดิม
   */
  const existingResult =
    await sheets.spreadsheets.values.get({
      spreadsheetId:
        getSpreadsheetId(),
      range:
        `${sheetName}!A${rowNumber}:Z${rowNumber}`,
      valueRenderOption:
        "FORMULA"
    });

  const existingRow =
    (existingResult.data.values || [])[0] || [];

  const row =
    headers.map(
      (header, index) => {

        const normalizedHeader =
          String(header)
            .trim()
            .toUpperCase();

        if (
          Object.prototype.hasOwnProperty.call(
            normalizedData,
            normalizedHeader
          )
        ) {
          return sanitizeCellValue(
            normalizedData[normalizedHeader] ?? ""
          );
        }

        return existingRow[index] ?? "";

      }
    );

  console.log(
    `✏️ UPDATE ${sheetName} ROW ${rowNumber}`
  );

  const result =
    await sheets.spreadsheets.values.update({

      spreadsheetId:
        getSpreadsheetId(),

      range:
        `${sheetName}!A${rowNumber}:Z${rowNumber}`,

      valueInputOption:
        "USER_ENTERED",

      requestBody: {

        values: [
          row
        ]
      }
    });

  console.log(
    "✅ GOOGLE SHEETS UPDATE:",
    result.data.updatedRange
  );

  return true;
}

/* =====================================================
   DELETE ROW
   ===================================================== */

async function deleteRow(
  sheetName,
  keyHeader,
  keyValue
) {

  const sheets =
    await getSheets();

  const rowNumber =
    await findRowNumber(
      sheetName,
      keyHeader,
      keyValue
    );

  if (
    !rowNumber
  ) {

    throw new Error(
      `ไม่พบข้อมูล ${keyHeader}=${keyValue} ใน Sheet ${sheetName}`
    );
  }

  const spreadsheet =
    await sheets.spreadsheets.get({

      spreadsheetId:
        getSpreadsheetId(),

      fields:
        "sheets.properties"
    });

  const targetSheet =
    (
      spreadsheet.data.sheets ||
      []
    ).find(
      sheet =>
        sheet.properties &&
        sheet.properties.title ===
        sheetName
    );

  if (
    !targetSheet
  ) {

    throw new Error(
      `ไม่พบ Sheet ${sheetName}`
    );
  }

  const sheetId =
    targetSheet.properties.sheetId;

  console.log(
    `🗑️ DELETE ${sheetName} ROW ${rowNumber}`
  );

  await sheets.spreadsheets.batchUpdate({

    spreadsheetId:
      getSpreadsheetId(),

    requestBody: {

      requests: [

        {

          deleteDimension: {

            range: {

              sheetId,

              dimension:
                "ROWS",

              startIndex:
                rowNumber - 1,

              endIndex:
                rowNumber
            }
          }
        }
      ]
    }
  });

  console.log(
    `✅ GOOGLE SHEETS DELETE: ${sheetName} ROW ${rowNumber}`
  );

  return true;
}

/* =====================================================
   RESET GOOGLE AUTH CACHE
   ===================================================== */

function resetGoogleAuth() {

  authPromise = null;

  sheetsPromise = null;
  controlsInstalled = false;
  readCache.clear();
  readInFlight.clear();
  cacheEpochs.clear();

  console.log(
    "🔄 GOOGLE AUTH CACHE RESET"
  );
}

/* =====================================================
   EXPORT
   ===================================================== */

module.exports = {

  getSheets,

  ensureHeader,

  readRows,

  appendRow,

  updateRow,

  deleteRow,

  findRowNumber,

  getSpreadsheetId,

  resetGoogleAuth,

  getServiceAccountCredentials,

  getGoogleSheetsMetrics,

  invalidateSpreadsheetCache,

  sanitizeCellValue

};