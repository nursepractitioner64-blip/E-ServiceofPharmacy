const express = require("express");
const router = express.Router();

const {
  readRows,
  appendRow,
  updateRow,
  deleteRow,
  sanitizeCellValue
} = require("../../config/google");
const { requireAuth, requireAdmin } = require("../auth/auth.middleware");

/* =====================================================
   AUTH
   Inventory Master เป็นข้อมูลหลักที่ใช้ร่วมทุกสาขา
   ต้องเข้าสู่ระบบก่อนทุกคำขอ และการลบต้องเป็น Admin
===================================================== */

router.use(requireAuth);

/* =====================================================
   INVENTORY MASTER DATA ACCESS
   ใช้ Central Google Sheets Cache + Queue ร่วมกับทุก Module
===================================================== */

async function getInventoryRows() {
  return readRows("INVENTORY_MASTER");
}

function toInventoryResult(row) {
  return {
    CODE: row.CODE || "",
    NAME: row.NAME || "",
    UNIT: row.UNIT || "",
    REQUIRED: Number(row.REQUIRED || 0)
  };
}

/* =====================================================
   GET INVENTORY MASTER
   GET /api/inventory-master
===================================================== */

router.get("/", async (req, res) => {

  try {

    console.log("📦 LOAD INVENTORY MASTER");

    const rows = await getInventoryRows();

    console.log("ROWS =", rows.length);

    const result = rows.map(toInventoryResult);

    res.json(result);

  } catch (err) {

    console.error(
      "❌ INVENTORY MASTER ERROR:",
      err
    );

    res.status(500).json({
      ok: false,
      message: err.message
    });
  }
});

/* =====================================================
   GET SINGLE INVENTORY
   GET /api/inventory-master/:code
===================================================== */

router.get("/:code", async (req, res) => {

  try {

    const code = String(req.params.code || "").trim();

    console.log(
      "🔎 LOAD INVENTORY:",
      code
    );

    if (!code) {

      return res.status(400).json({
        ok: false,
        message: "CODE is required"
      });
    }

    const rows = await getInventoryRows();

    const row = rows.find(r => {

      const rowCode = String(
        r.CODE || ""
      ).trim();

      return rowCode === code;
    });

    if (!row) {

      return res.status(404).json({
        ok: false,
        message: `ไม่พบรหัส ${code}`
      });
    }

    const result = toInventoryResult(row);

    console.log(
      "✅ INVENTORY FOUND:",
      result
    );

    res.json({
      ok: true,
      data: result
    });

  } catch (err) {

    console.error(
      "❌ GET INVENTORY ERROR:",
      err
    );

    res.status(500).json({
      ok: false,
      message: err.message
    });
  }
});

/* =====================================================
   CREATE INVENTORY
   POST /api/inventory-master
===================================================== */

router.post("/", async (req, res) => {

  try {

    const {
      CODE,
      NAME,
      UNIT,
      REQUIRED
    } = req.body || {};

    const code = String(CODE || "").trim();
    const name = String(NAME || "").trim();
    const unit = String(UNIT || "").trim();
    const required = Number(REQUIRED || 0);

    if (!code) {

      return res.status(400).json({
        ok: false,
        message: "กรุณาระบุ CODE"
      });
    }

    if (!name) {

      return res.status(400).json({
        ok: false,
        message: "กรุณาระบุ NAME"
      });
    }

    const rows = await getInventoryRows();

    const exists = rows.some(row =>
      String(row.CODE || "")
        .trim()
        .toUpperCase() === code.toUpperCase()
    );

    if (exists) {

      return res.status(409).json({
        ok: false,
        message: `มี CODE ${code} อยู่แล้ว`
      });
    }

    if (!Number.isFinite(required) || required < 0) {
      return res.status(400).json({
        ok: false,
        message: "REQUIRED ต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป"
      });
    }

    await appendRow("INVENTORY_MASTER", {
      CODE: sanitizeCellValue(code),
      NAME: sanitizeCellValue(name),
      UNIT: sanitizeCellValue(unit),
      REQUIRED: required
    });

    console.log(
      "✅ INVENTORY CREATED:",
      code
    );

    res.status(201).json({
      ok: true,
      message: "เพิ่มข้อมูลสำเร็จ",
      data: {
        CODE: code,
        NAME: name,
        UNIT: unit,
        REQUIRED: required
      }
    });

  } catch (err) {

    console.error(
      "❌ CREATE INVENTORY ERROR:",
      err
    );

    res.status(500).json({
      ok: false,
      message: err.message
    });
  }
});

/* =====================================================
   UPDATE INVENTORY
   PUT /api/inventory-master/:code
===================================================== */

router.put("/:code", async (req, res) => {

  try {

    const code = String(
      req.params.code || ""
    ).trim();

    const {
      NAME,
      UNIT,
      REQUIRED
    } = req.body || {};

    if (!code) {

      return res.status(400).json({
        ok: false,
        message: "CODE is required"
      });
    }

    const rows = await getInventoryRows();

    const row = rows.find(r =>
      String(r.CODE || "")
        .trim() === code
    );

    if (!row) {

      return res.status(404).json({
        ok: false,
        message: `ไม่พบรหัส ${code}`
      });
    }

    if (
      REQUIRED !== undefined &&
      (!Number.isFinite(Number(REQUIRED || 0)) || Number(REQUIRED || 0) < 0)
    ) {
      return res.status(400).json({
        ok: false,
        message: "REQUIRED ต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป"
      });
    }

    const changes = {};
    if (NAME !== undefined) changes.NAME = sanitizeCellValue(String(NAME).trim());
    if (UNIT !== undefined) changes.UNIT = sanitizeCellValue(String(UNIT).trim());
    if (REQUIRED !== undefined) changes.REQUIRED = Number(REQUIRED || 0);

    await updateRow("INVENTORY_MASTER", "CODE", code, changes);
    const updatedRow = { ...row, ...changes };

    console.log(
      "✅ INVENTORY UPDATED:",
      code
    );

    res.json({
      ok: true,
      message: "แก้ไขข้อมูลสำเร็จ",
      data: {
        CODE: updatedRow.CODE || "",
        NAME: updatedRow.NAME || "",
        UNIT: updatedRow.UNIT || "",
        REQUIRED: Number(updatedRow.REQUIRED || 0)
      }
    });

  } catch (err) {

    console.error(
      "❌ UPDATE INVENTORY ERROR:",
      err
    );

    res.status(500).json({
      ok: false,
      message: err.message
    });
  }
});

/* =====================================================
   DELETE INVENTORY
   DELETE /api/inventory-master/:code
===================================================== */

router.delete("/:code", requireAdmin, async (req, res) => {

  try {

    const code = String(
      req.params.code || ""
    ).trim();

    if (!code) {

      return res.status(400).json({
        ok: false,
        message: "CODE is required"
      });
    }

    const rows = await getInventoryRows();

    const row = rows.find(r =>
      String(r.CODE || "")
        .trim() === code
    );

    if (!row) {

      return res.status(404).json({
        ok: false,
        message: `ไม่พบรหัส ${code}`
      });
    }

    await deleteRow("INVENTORY_MASTER", "CODE", code);

    console.log(
      "🗑️ INVENTORY DELETED:",
      code
    );

    res.json({
      ok: true,
      message: "ลบข้อมูลสำเร็จ",
      CODE: code
    });

  } catch (err) {

    console.error(
      "❌ DELETE INVENTORY ERROR:",
      err
    );

    res.status(500).json({
      ok: false,
      message: err.message
    });
  }
});

/* =====================================================
   EXPORT
===================================================== */

module.exports = router;