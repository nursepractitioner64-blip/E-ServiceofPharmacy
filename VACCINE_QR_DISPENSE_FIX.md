# Vaccine QR Sticker / DISPENSE Fix

## Root cause
The sticker-print repository was reading `INVENTORY_MOVEMENT`, while E-StockScan DISPENSE searched `VACCINE_MOVEMENT`. The QR on a vaccine sticker contains the vaccine movement ID, so the scanned ID could not reliably resolve to the vaccine LOT ledger.

The DISPENSE screen also only used OCR; it did not decode the QR image itself.

## Changes
1. Sticker printing now reads `VACCINE_MOVEMENT!A1:P`.
2. DISPENSE has a dedicated **สแกน QR Sticker** action using the browser `BarcodeDetector` API.
3. The decoded movement ID is resolved against an `IN` row in `VACCINE_MOVEMENT`, restricted to the currently selected branch.
4. Remaining stock is calculated from `IN - OUT` for the exact `CODE + LOT + EXP`.
5. The selected CODE, LOT and EXP are submitted together, and the server validates that exact combination before saving.
6. OCR remains available as a fallback for stickers without a readable QR.
7. After QR lookup, the operator enters the patient name and dose quantity before confirming.

## Files changed
- `src/modules/sticker-print/sticker.repository.js`
- `src/modules/sticker-print/sticker.js`
- `src/modules/estockscan/estockscan.routes.js`
- `public/modules/estockscan/dispense.client.js`
- `public/views/estockscan-dispense.html`
- `test/estockscan-vaccine-qr-lookup.test.js`

## Verification
- Node syntax check passed for all JavaScript files in the delivered project.
- Existing E-StockScan vaccine movement tests: 5/5 passed.
- New vaccine QR lookup tests: 5/5 passed.

## Deployment notes
- Deploy the updated project and clear/reload the browser cache.
- QR scanning requires HTTPS and a browser/device that supports `BarcodeDetector` (current Chrome is recommended). OCR remains as fallback.
- Verify the `VACCINE_MOVEMENT` header row includes `MOVEMENT_ID`, `TYPE`, `CODE`, `NAME`, `QTY`, `UNIT`, `LOT`, `EXP`, and `Location`.
- This ZIP intentionally excludes `.env`, `service-account.json`, and `.git`. Restore credentials securely from your own secret store; do not commit them.
