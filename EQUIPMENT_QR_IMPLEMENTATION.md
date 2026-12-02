# Equipment QR Inspection — Implementation Notes

## Scope
This module is added to Nurse Station Hub as an isolated feature. It does not replace or modify Emergency Checklist behavior.

## Access
- `ADMIN`: create/update Equipment Master and Checklist Master; register branch assets; inspect and view reports.
- `STAFF`: register/edit equipment only in the currently selected authorized branch; inspect and view that branch's report.
- All branch-scoped API requests use the existing `requireBranch` middleware. The server uses the active branch from the authenticated session and does not trust a client-supplied branch ID.

## Google Sheets
On first Equipment API use, the module creates these tabs if they do not exist and writes the expected header row:
1. `EQUIPMENT_MASTER`
2. `EQUIPMENT_CHECKLIST_MASTER`
3. `BRANCH_EQUIPMENT`
4. `EQUIPMENT_INSPECTION`
5. `EQUIPMENT_INSPECTION_DETAIL`

Existing tabs with different headers are not rewritten; the API returns a header mismatch error so existing data is not overwritten.

## QR
Each physical device receives an opaque random QR token (`EQ1:<token>`). The token is not the Master CODE and is resolved server-side against the currently selected branch. A QR from another branch cannot be used to inspect or read that device from the current branch.

The browser uses the existing `html5-qrcode` scanner and the `qrcodejs` library to render printable QR labels. Camera access requires HTTPS or localhost and user permission.

## Checklist result rules
- `PASS_FAIL`: user selects PASS or FAIL.
- `YES_NO`: YES passes by default; a Master can configure `passValues`.
- `NUMBER`: Master must configure a minimum and/or maximum acceptable value.
- `SELECT`: Master configures options and the values that count as passing.
- `TEXT` and `PHOTO`: supporting information only; they do not determine the overall result.
- The overall inspection is FAIL if any result-bearing item is FAIL; otherwise PASS when at least one result-bearing item was evaluated.
- Checklist changes append a new version. Inspection detail rows snapshot item labels, type, answer and result so historical inspections remain readable.

`PHOTO` currently stores an image URL (not a direct binary upload). For direct camera/photo uploads, a persistent file-storage destination must be selected before implementation.

## Monthly report
- One row per active Master CODE registered in the selected branch.
- `✓` means every active physical device for that Master CODE has a PASS inspection for that date.
- `✕` means at least one physical device has a FAIL inspection for that date.
- `◐` means some but not all physical devices have been inspected and none of the inspected devices failed.
- Blank means no device under that Master CODE has an inspection for that date.
- Clicking a day opens the per-device results. Clicking an inspection opens its checklist detail.
- The bottom recorder row shows the unique inspectors who recorded on each date.
- A `7d` marker appears when a physical device has FAIL as its latest result on each of the last seven consecutive calendar dates. A date with no inspection breaks the streak; PASS resets it. This is report-only; no LINE message or repair task is created.

## Validation performed
- `node --check` passed for the Equipment route, Equipment client, central API router and SPA router.
- The uploaded baseline has 99 existing tests: 86 pass and 13 fail. The modified project has those same 13 pre-existing failures, plus 7 new Equipment structural tests passing (106 total: 93 pass, 13 fail). The new Equipment test file passes independently (7/7).
- Live Google Sheets writes, real camera scanning, QR printing and browser UI interaction have not been tested in this environment. They require the user's configured Google credentials, branch session and a browser with camera permission.


## QR launch from another module (no scanner on Equipment menu)
Opening `#equipment` does not show a scanner and does not request camera permission. The Equipment page opens on the branch asset list. The QR scanner must be started by the calling module. After it decodes a QR value, invoke one of:

```js
window.openEquipmentInspectionByQr(decodedText);
```

or

```js
window.dispatchEvent(new CustomEvent("equipment:qr-scanned", {
  detail: { qrValue: decodedText }
}));
```

The Equipment module resolves the QR against the active branch and then displays the inspection checklist. On successful save, the success result is shown briefly and the page returns to the Equipment menu; no camera is started here. If saving fails, the checklist remains open for correction/retry.

## Review 2026-12-02 (V6.2)

Fixed:
- **Page crashed on load** — `loadContext()` wrote to `#eqCurrentBranch`, `#eqScanMessage`, `#eqStartScanner`, which were removed from the view on 15-11-2026. Master, asset list and report never loaded, the Admin "Equipment Master" tab stayed hidden and the Master dropdown was empty (no device could be registered).
- The success card ("บันทึกผลสำเร็จ ✓") was visible before saving because `.eq-result-card{display:flex}` overrode the `hidden` attribute.
- A `NUMBER` item marked "does not affect the result" without min/max made every inspection of that device fail with HTTP 500.
- Checklist editor validation: `SELECT` needs options and its pass values must be among them; `NUMBER` min/max must be numbers with min ≤ max.
- Required `PHOTO` items are enforced; photo links must be `http(s)` (asset and checklist).
- Validation errors return 400/409 instead of 500.
- Inspection save checks the checklist version the form was built from (409 `CHECKLIST_CHANGED` if an Admin published a new version meanwhile) and that the Master is still active.
- Detail rows are written before the inspection header, so a failed save never leaves a header without details.
- Master/asset `STATUS` must be `ACTIVE`/`INACTIVE`; `CYCLE_INTERVAL` 1–365; `CYCLE_UNIT` DAY/WEEK/MONTH; asset code cannot be blanked.
- Monthly report and day details count a device only from its registration date (`CREATED_AT`) and, for `INACTIVE` devices, until the deactivation date (approximated by `UPDATED_AT`). Previously adding a device changed past ✓ into ◐ and retiring a device erased its past results.
- UI: status selector when editing a Master or device, "แสดงที่ปิดใช้งาน" toggle, buttons disabled while saving, asset code (not the internal ID) in the inspection modal, photo answers shown as links.
- `destroy()` removes `window.openEquipmentInspectionByQr`, clears the success timer and closes the modal (the page scroll lock no longer sticks after navigating away with a modal open).

Still open (needs a decision): **no module calls `openEquipmentInspectionByQr` / `equipment:qr-scanned`**, so inspections cannot be started from the UI.

Tests: `test/equipment-review.test.js` (9 cases, including the real router run against fake Sheets).

## Editing checklist items (Admin) — 2026-12-02

1. Open **Equipment → Equipment Master** (tab visible to ADMIN only).
2. In "รายการ Master", the **รายการตรวจ** column shows the item count and version, or "ยังไม่มีรายการตรวจ" (devices of that type cannot be inspected yet).
3. Press **แก้ไขรายการตรวจ** on the row. Admins can also press **รายการตรวจ** on a device in the branch asset list.
4. Edit text, add (**เพิ่มข้อตรวจ**), delete (**ลบข้อนี้**) or reorder (↑ ↓). Only the settings of the chosen answer type are shown (choices for SELECT, min/max for NUMBER).
5. **บันทึกรายการตรวจ** saves a new version. Past inspections keep the old item labels; anyone filling in the old form must scan again.
