const express = require("express");
const router = express.Router();
const { getBangkokDateParts } = require("../../utils/running/bangkok-date");
const { nextAnnualSheetNumber } = require("../../utils/running/annual-sheet-number");

const { getSheets } = require("../../config/google");
const { requireAuth, requireBranch } = require("../auth/auth.middleware");
const { getBranchInventoryList } = require("../branchinventorylist/branchinventorylist.service");

// Daily Check API requires a valid server-side session.
router.use(requireAuth);

const SHEET_ID = process.env.GOOGLE_SHEET_ID;


/* =====================================================
   HELPER
===================================================== */

async function generateSessionId() {
  return nextAnnualSheetNumber({ sheet: "COUNT_SESSION", column: "A", prefix: "DCS" });
}

async function generateMovementId() {
  return nextAnnualSheetNumber({ sheet: "COUNT_SESSION", column: "B", prefix: "DCM" });
}


function isValidNumber(value) {

  return (
    value !== null &&
    value !== undefined &&
    value !== "" &&
    Number.isFinite(Number(value))
  );

}


/* =====================================================
   PARSE DATE
===================================================== */

function parseDate(value) {

  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }


  // -----------------------------------------------
  // Date object
  // -----------------------------------------------

  if (value instanceof Date) {

    if (!isNaN(value.getTime())) {
      return value;
    }

    return null;
  }


  const text =
    String(value).trim();


  if (!text) {
    return null;
  }


  // -----------------------------------------------
  // ISO / Google date
  // -----------------------------------------------

  let date =
    new Date(text);


  if (
    !isNaN(date.getTime())
  ) {

    return date;

  }


  // -----------------------------------------------
  // DD/MM/YYYY HH:mm:ss
  // -----------------------------------------------

  const match =
    text.match(
      /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
    );


  if (match) {

    let day =
      Number(match[1]);

    let month =
      Number(match[2]);

    let year =
      Number(match[3]);

    const hour =
      Number(match[4] || 0);

    const minute =
      Number(match[5] || 0);

    const second =
      Number(match[6] || 0);


    /*
     * รองรับ พ.ศ.
     */

    if (year > 2400) {
      year -= 543;
    }


    date =
      new Date(
        year,
        month - 1,
        day,
        hour,
        minute,
        second
      );


    if (!isNaN(date.getTime())) {
      return date;
    }

  }


  return null;

}


/* =====================================================
   CALENDAR PARTS (Asia/Bangkok)
   - ค่าที่มี timezone ชัดเจน (ISO ...Z หรือ +07:00) → แปลงเป็นวันที่ไทย
   - ค่าแบบ wall-clock ไม่มี timezone (เช่น 26/11/2026 08:30) → ใช้ตามตัวเลขเดิม
===================================================== */

function calendarParts(rawValue, date) {
  const text = String(rawValue ?? "").trim();
  if (/\d{4}-\d{2}-\d{2}T.*(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(text)) {
    const parts = getBangkokDateParts(date);
    return { y: parts.year, m: parts.month, day: parts.day };
  }
  return { y: date.getFullYear(), m: date.getMonth() + 1, day: date.getDate() };
}


/* =====================================================
   GET DAILY CHECK
   GET /api/dailycheck?month=9&year=2026
===================================================== */

router.get("/", requireBranch, async (req, res) => {

  try {

    // =================================================
    // MONTH / YEAR
    // =================================================

    const now =
      new Date();


    const month =
      Number(
        req.query.month ||
        getBangkokDateParts(now).month
      );


    const year =
      Number(
        req.query.year ||
        getBangkokDateParts(now).year
      );


    if (
      !Number.isInteger(month) ||
      month < 1 ||
      month > 12
    ) {

      return res.status(400).json({

        ok: false,

        message:
          "เดือนไม่ถูกต้อง",

      });

    }


    if (
      !Number.isInteger(year) ||
      year < 2000 ||
      year > 2100
    ) {

      return res.status(400).json({

        ok: false,

        message:
          "ปีไม่ถูกต้อง",

      });

    }


    // =================================================
    // GOOGLE SHEETS
    // =================================================

    const sheets =
      await getSheets();


    // =================================================
    // INVENTORY MASTER
    //
    // A CODE
    // B NAME
    // C UNIT
    // D REQUIRED
    // =================================================

    const masterResult =
      await sheets.spreadsheets.values.get({

        spreadsheetId:
          SHEET_ID,

        range:
          "INVENTORY_MASTER!A:D",

      });


    const masterValues =
      masterResult.data.values || [];


    if (
      masterValues.length <= 1
    ) {

      return res.json({

        ok: true,

        month,

        year,

        data: [],

        recorders: {},
        branchId: req.authBranchId,

      });

    }


    const masterRowsRaw = masterValues.slice(1);
    const branchInventoryItems = await getBranchInventoryList(req.authBranchId);
    const branchInventoryByCode = new Map(
      branchInventoryItems.filter(item => item.enabled).map(item => [item.code, item])
    );
    // Daily Check only displays items enabled for the selected branch. Required
    // EMER001-EMER078 are enforced by the branch inventory service; EMER079 is optional.
    const masterRows = masterRowsRaw.filter(row => branchInventoryByCode.has(String(row[0] || "").trim().toUpperCase()));


    // =================================================
    // COUNT SESSION
    //
    // A SESSION_ID
    // B MOVEMENT_ID
    // C CODE
    // D NAME
    // E QTY
    // F USER
    // G TIME
    // =================================================

    const countResult =
      await sheets.spreadsheets.values.get({

        spreadsheetId:
          SHEET_ID,

        range:
          "COUNT_SESSION!A:H",

      });


    const countValues =
      countResult.data.values || [];


    const countRows =
      countValues.length > 1
        ? countValues.slice(1)
        : [];


    // =================================================
    // MAP
    // =================================================

    const stockMap = {};

    const recorderMap = {};

    const recorderTimeMap = {};


    // =================================================
    // READ COUNT SESSION
    // =================================================

    const currentBranchId = String(req.authBranchId || "").trim();

    countRows.forEach((row) => {

      // -----------------------------------------------
      // H = BRANCH_ID
      // รายการเก่าที่ไม่มี BRANCH_ID จะไม่ถูกนำไปแสดง
      // ในสาขาปัจจุบัน เพื่อไม่เดาสาขาของข้อมูลย้อนหลัง
      // -----------------------------------------------
      const rowBranchId = String(row[7] || "").trim();
      if (!currentBranchId || rowBranchId !== currentBranchId) {
        return;
      }

      // -----------------------------------------------
      // C = CODE
      // -----------------------------------------------

      const code =
        String(
          row[2] || ""
        ).trim();


      if (!code) {
        return;
      }


      // -----------------------------------------------
      // E = QTY
      // -----------------------------------------------

      const qty =
        Number(
          row[4] || 0
        );


      // -----------------------------------------------
      // F = USER
      // สำคัญ: ใช้ F โดยตรง
      // -----------------------------------------------

      const user =
        String(
          row[5] || ""
        ).trim();


      // -----------------------------------------------
      // G = TIME
      // -----------------------------------------------

      const timeValue =
        row[6];


      const d =
        parseDate(
          timeValue
        );


      if (!d) {

        console.warn(
          "⚠️ DAILY CHECK INVALID TIME:",
          {
            code,
            user,
            time: timeValue,
          }
        );

        return;

      }


      // วันที่ต้องอิงเวลาไทย (Asia/Bangkok) เสมอ
      // ค่าที่บันทึกใหม่เป็น ISO UTC (ลงท้าย Z) ถ้าใช้ getDate() ของ Server ที่เป็น UTC
      // (เช่นบน Render) การตรวจช่วง 00:00–06:59 น. จะถูกนับเป็นวันก่อนหน้า
      const { y, m, day } =
        calendarParts(
          timeValue,
          d
        );


      // =================================================
      // FILTER
      // =================================================

      if (
        y !== year
      ) {
        return;
      }


      if (
        m !== month
      ) {
        return;
      }


      const currentTime =
        d.getTime();


      // =================================================
      // STOCK MAP
      //
      // รวม QTY ของ CODE เดียวกัน
      // ในวันเดียวกัน
      //
      // ตัวอย่าง:
      //
      // EMER037
      // 1 + 4 = 5
      //
      // EMER038
      // 3 + 1 + 3 = 7
      // =================================================

      const key =
        `${code}_${y}_${m}_${day}`;


      if (!stockMap[key]) {

        stockMap[key] = {

          qty: 0,

        };

      }


      stockMap[key].qty += qty;


      // =================================================
      // RECORDER MAP
      //
      // F = USER
      //
      // ผู้ตรวจล่าสุดของวัน
      // =================================================

      if (user) {

        const previousTime =
          recorderTimeMap[day] || 0;


        if (
          currentTime >=
          previousTime
        ) {

          recorderMap[day] =
            user;


          recorderTimeMap[day] =
            currentTime;

        }

      }

    });


    // =================================================
    // MERGE MASTER
    // =================================================

    const output = [];


    masterRows.forEach((row) => {

      const code =
        String(
          row[0] || ""
        ).trim();


      if (!code) {
        return;
      }


      const name =
        String(
          row[1] || ""
        );


      const unit =
        String(
          row[2] || ""
        );


      const branchItem = branchInventoryByCode.get(code.toUpperCase());
      const required = branchItem ? Number(branchItem.required) : Number(row[3] || 0);


      const obj = {

        CODE:
          code,

        NAME:
          name,

        UNIT:
          unit,

        REQUIRED:
          required,

      };


      // =================================================
      // DAYS 1 - 31
      // =================================================

      for (
        let day = 1;
        day <= 31;
        day++
      ) {

        const key =
          `${code}_${year}_${month}_${day}`;


        if (
          stockMap[key] &&
          stockMap[key].qty !== undefined
        ) {

          obj[day] =
            stockMap[key].qty;

        } else {

          obj[day] =
            "";

        }

      }


      output.push(
        obj
      );

    });


    // =================================================
    // DEBUG
    // =================================================

    console.log(
      "👤 DAILY CHECK RECORDERS:",
      recorderMap
    );


    console.log(
      "📊 DAILY CHECK DATA:",
      {
        month,
        year,
        branchId: currentBranchId,
        rows:
          output.length,
        recorders:
          recorderMap,
      }
    );


    // =================================================
    // RESPONSE
    // =================================================

    return res.json({

      ok:
        true,

      month:
        month,

      year:
        year,

      branchId: currentBranchId,

      data:
        output,

      recorders:
        recorderMap,

    });


  } catch (err) {

    console.error(
      "DAILY CHECK ERROR:",
      err
    );


    return res.status(500).json({

      ok:
        false,

      message:
        err.message ||
        "ไม่สามารถโหลด Daily Check ได้",

    });

  }

});


/* =====================================================
   POST DAILY CHECK
   POST /api/dailycheck/check

   BODY:

   {
     code: "EMER001",
     balance: 10,
     user: "สมชาย"
   }

===================================================== */

router.post(
  "/check",
  requireBranch,
  async (req, res) => {

    try {

      const {
        code,
        balance,
      } =
        req.body || {};


      // =================================================
      // CODE
      // =================================================

      const cleanCode =
        String(
          code || ""
        ).trim();


      if (!cleanCode) {

        return res.status(400).json({

          ok:
            false,

          message:
            "ไม่พบรหัสยา/เวชภัณฑ์",

        });

      }

      const branchInventoryItems = await getBranchInventoryList(req.authBranchId);
      const branchItem = branchInventoryItems.find(item => item.code === cleanCode.toUpperCase() && item.enabled);
      if (!branchItem) {
        return res.status(403).json({ ok: false, message: `รายการ ${cleanCode} ไม่ได้อยู่ใน Inventory List ของสาขาที่เลือก` });
      }

      // =================================================
      // BALANCE
      // =================================================

      if (
        !isValidNumber(
          balance
        )
      ) {

        return res.status(400).json({

          ok:
            false,

          message:
            "จำนวนที่ตรวจนับต้องเป็นตัวเลข",

        });

      }


      const qty =
        Number(balance);


      if (
        qty < 0
      ) {

        return res.status(400).json({

          ok:
            false,

          message:
            "จำนวนต้องไม่ติดลบ",

        });

      }


      // =================================================
      // USER
      // =================================================

      // ใช้ตัวตนจาก Session ที่ Server ตรวจสอบแล้วเท่านั้น
      const cleanUser = String(
        req.authUser?.fullName || req.authUser?.username || ""
      ).trim();

      if (!cleanUser) {
        return res.status(401).json({ ok: false, message: "ไม่พบตัวตนผู้ใช้งาน กรุณาเข้าสู่ระบบใหม่" });
      }


      // =================================================
      // GOOGLE SHEETS
      // =================================================

      const sheets =
        await getSheets();


      // =================================================
      // CHECK MASTER
      // =================================================

      const masterResult =
        await sheets.spreadsheets.values.get({

          spreadsheetId:
            SHEET_ID,

          range:
            "INVENTORY_MASTER!A:D",

        });


      const masterValues =
        masterResult.data.values || [];


      let item =
        null;


      for (
        let i = 1;
        i < masterValues.length;
        i++
      ) {

        const row =
          masterValues[i] || [];


        const rowCode =
          String(
            row[0] || ""
          ).trim();


        if (
          rowCode ===
          cleanCode
        ) {

          item = {

            CODE:
              rowCode,

            NAME:
              String(
                row[1] || ""
              ),

            UNIT:
              String(
                row[2] || ""
              ),

            REQUIRED:
              Number(branchItem.required),

          };


          break;

        }

      }


      if (!item) {

        return res.status(404).json({

          ok:
            false,

          message:
            `ไม่พบรหัส ${cleanCode} ใน INVENTORY_MASTER`,

        });

      }


      // =================================================
      // TIME
      // =================================================

      const now =
        new Date();


      const isoTime =
        now.toISOString();


      // =================================================
      // IDS
      // =================================================

      const sessionId =
        await generateSessionId();


      const movementId =
        await generateMovementId();


      // =================================================
      // COUNT_SESSION
      //
      // A SESSION_ID
      // B MOVEMENT_ID
      // C CODE
      // D NAME
      // E QTY
      // F USER
      // G TIME
      // =================================================

      // Keep historical rows unchanged; new records carry BRANCH_ID in column H.
      const branchHeader = await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: "COUNT_SESSION!H1" });
      if (!branchHeader.data.values?.[0]?.[0]) {
        await sheets.spreadsheets.values.update({ spreadsheetId: SHEET_ID, range: "COUNT_SESSION!H1", valueInputOption: "RAW", requestBody: { values: [["BRANCH_ID"]] } });
      }
      const newRow = [sessionId, movementId, item.CODE, item.NAME, qty, cleanUser, isoTime, req.authBranchId];


      // =================================================
      // APPEND
      // =================================================

      await sheets.spreadsheets.values.append({

        spreadsheetId:
          SHEET_ID,

        range:
          "COUNT_SESSION!A:H",

        valueInputOption:
          "USER_ENTERED",

        insertDataOption:
          "INSERT_ROWS",

        requestBody: {

          values: [
            newRow
          ],

        },

      });


      // =================================================
      // LOG
      // =================================================

      console.log(
        "✅ DAILY CHECK SAVED:",
        {
          sessionId,
          movementId,
          code:
            item.CODE,
          qty,
          user:
            cleanUser,
          branchId:
            req.authBranchId,
          time:
            isoTime,
        }
      );


      // =================================================
      // RESPONSE
      // =================================================

      return res.json({

        ok:
          true,

        success:
          true,

        message:
          "บันทึกผลตรวจสำเร็จ",

        data: {

          SESSION_ID:
            sessionId,

          MOVEMENT_ID:
            movementId,

          CODE:
            item.CODE,

          NAME:
            item.NAME,

          QTY:
            qty,

          USER:
            cleanUser,

          TIME:
            isoTime,

        },

      });


    } catch (err) {

      console.error(
        "DAILY CHECK SAVE ERROR:",
        err
      );


      return res.status(500).json({

        ok:
          false,

        success:
          false,

        message:
          err.message ||
          "ไม่สามารถบันทึกผลตรวจได้",

      });

    }

  }
);


module.exports = router;
// Exposed for unit tests (Bangkok calendar bucketing).
module.exports.calendarParts = calendarParts;
