# Central Google Sheets Cache + Queue (V6.1)

## Scope

All application modules that obtain the Sheets API through `src/config/google.js#getSheets()` now share one process-wide request governor:

- `spreadsheets.values.get`, `batchGet`, and `batchGetByDataFilter` are cached and deduplicated while in flight.
- `spreadsheets.get` and `getByDataFilter` metadata reads are cached for 30 seconds.
- Reads are queued at a default 1,250 ms interval (approximately 48 request starts/minute per Node process).
- Writes are queued separately at a default 1,250 ms interval.
- Successful write methods invalidate cached reads for the affected spreadsheet.
- Quota/rate-limit responses are retried with exponential backoff (up to three retries).
- Cache epochs prevent an older in-flight read from repopulating the cache after a successful write.

The Inventory Master module previously used `google-spreadsheet` directly, bypassing the shared Sheets API client. It now uses `readRows`, `appendRow`, `updateRow`, and `deleteRow` from `src/config/google.js`, so it follows the same cache, queue, and invalidation rules. The V6.1 vaccine branch-isolation changes are also retained: vaccine stock/history reads and movement writes use the authenticated active branch, and the `BRANCH_ID` header is ensured without overwriting existing data.

## Environment settings

Optional settings in `.env` / Render Environment:

```env
GSHEETS_READ_CACHE_TTL_MS=10000
GSHEETS_READ_CACHE_MAX_ENTRIES=800
GSHEETS_READ_INTERVAL_MS=1250
GSHEETS_WRITE_INTERVAL_MS=1250
```

The defaults are intentionally conservative. Do not set either interval below 1,000 ms without checking the Google Cloud quota and actual request volume.

## Important deployment limitation

The cache and queue are in-memory and shared by all modules/branches within one Node.js process. They are not distributed across multiple Render instances. If the service is scaled horizontally to multiple instances, each instance will have its own queue and cache; a shared Redis/PostgreSQL-backed limiter/cache is required to coordinate a single service-account quota across instances.

Google Sheets edits made outside the application may remain in cache until the configured TTL expires. Writes made through the wrapped application API invalidate the relevant spreadsheet cache immediately after success.

## Validation

Run:

```bash
node --check src/config/google.js
node --check src/modules/inventorymaster/inventorymaster.routes.js
node --test test/google-central-cache-queue*.test.js test/vaccine-branch-isolation.test.js
node --test
```

The integration test with the live Google spreadsheet must still be completed after deployment because this development environment does not have access to the user's Google Cloud project or live spreadsheet quota.
