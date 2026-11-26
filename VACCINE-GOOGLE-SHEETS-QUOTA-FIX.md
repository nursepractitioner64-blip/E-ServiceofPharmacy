# Vaccine Google Sheets quota fix

## Files changed
- `src/modules/vaccinemaster/vaccinemaster.repository.js`

## Changes
- Added a 15-second in-memory cache for `VACCINE_MASTER` and `VACCINE_MOVEMENT` reads.
- Coalesces concurrent reads to the same sheet into one Google Sheets API request.
- Keeps movement rows branch-isolated: cached rows are filtered by the authenticated `branchId` after retrieval; the cache is not branch-agnostic at the response layer.
- Invalidates the relevant cache after vaccine master create/update/delete and after a stock movement is written.
- Removed `ensureHeader()` from the movement GET path. Header creation remains on the stock write path, avoiding a header read/write on every page load.

## Deploy
1. Back up the current project and Google Sheet.
2. Replace `src/modules/vaccinemaster/vaccinemaster.repository.js` with the file in this patch, preserving the path.
3. Restart/redeploy the Node server.
4. Open Vaccine Management, switch branches, and confirm each branch shows only its own movements.
5. If quota errors persist, inspect other modules making repeated reads from the same spreadsheet and the Google Cloud project's per-user quota settings.

The cache is process-local and expires after 15 seconds. In multi-instance deployments each instance has its own cache. No Google Sheet rows are modified by this patch.
