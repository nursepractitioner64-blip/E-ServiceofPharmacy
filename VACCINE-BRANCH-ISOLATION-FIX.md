# Vaccine Branch Isolation Fix — V6.1

> **อัปเดต 2026-12-03:** ดู `IMMUNIZATION_MULTIBRANCH.md` — แถวเดิมที่ไม่มี `BRANCH_ID` ตอนนี้ถูกนับตาม `Location` (กติกาเดียวกับ E-StockScan) และแถวที่ระบุสาขาไม่ได้จะแสดงจำนวนในหน้า Immunization แทนการหายไปเฉยๆ ข้อความในหัวข้อ "Important: existing movement rows" ด้านล่างจึงไม่ตรงกับพฤติกรรมปัจจุบันแล้ว

## What changed
- Vaccine stock receive/dispense writes now take `BRANCH_ID` from the authenticated server session (`req.authBranchId`). A branch value sent by the browser is not trusted.
- Vaccine stock balance (`/:code/stock`) and movement history (`/stock/movements`) are filtered to the active branch.
- The stock-out quantity validation uses only the selected branch's balance.
- The stock read/write/history routes require `requireBranch`.
- The `VACCINE_MOVEMENT` sheet gets a `BRANCH_ID` header automatically if it does not already exist.

## Important: existing movement rows
Rows already in `VACCINE_MOVEMENT` do not contain a reliable branch value unless their `BRANCH_ID` cell is populated. The code intentionally does **not** guess or assign a branch to historical rows. After deploying this fix, those legacy rows will not appear in any branch until an administrator maps each row to its correct branch and fills `BRANCH_ID`.

Before backfilling, make a copy of the Google Sheet. Use reliable records (e.g. branch-specific source documents, timestamps, operators, or audit records) to identify the correct branch. Do not bulk-assign all historical rows to the currently selected branch unless that is verified.

## Shared vs branch-specific data
`VACCINE_MASTER` remains a shared catalogue of vaccine codes/names. Stock quantities, lots, expiry dates, receipts, dispenses, and movement history are branch-specific.

## Verification
- `node --check` passed for all changed server files.
- Vaccine branch isolation tests and vaccine modal regression tests passed (5/5).
- Full test suite: 157/158 passed. The one failure is the existing unrelated `router-structure.test.js` test ("there is only one active SPA router implementation"); it does not involve the vaccine changes.

## Deploy
Replace the project source with this package, install dependencies if needed, and deploy/restart the server. Then switch between two branches and verify that each branch shows only its own vaccine movement/stock. Test with a small non-clinical test item/lot if possible before operational use.
