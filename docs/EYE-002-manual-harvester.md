# EYE-002 — Manual Harvester

## Workflow

1. Sign in, open Sources & imports, and save a Wikimedia Commons category source.
2. Choose 10 maximum files, a 3-second request interval and eligible image retention (defaults).
3. Start acquisition. The Jobs view runs the existing server steps serially, using the returned delay between steps.
4. Inspect status, processed candidates, new records, duplicates and rights skips. Pause, retry, or cancel from the queue. Continue a pending job after reopening.
5. Open Acquired references to view retained signed previews, title, original source, attribution, and license. Records without saved files appear as link-only.

Example for the first live trial: Wikimedia Commons category `GirlsAward 2024 SPRING/SUMMER` (20 direct files at time of source check). A maximum of 10 candidates does not guarantee 10 retained photographs: the existing adapter may exclude files or preserve only metadata under its current rules. Choose another direct-file category if results are not useful.

The private archive uses addressable /archive?section=sources, /archive?section=jobs and /archive?section=references views. /sources and /jobs redirect there. No generated route tree edits or database migrations are required.

## Limitations and verification

- This is a browser-driven manual runner, not a scheduled or background worker. Closing the workspace stops new requests; a server request already started can finish. Persisted jobs can be continued.
- Progress and gallery results are fetched from the existing server RPCs. The gallery shows the latest 50 records; filter/search operates within that window.
- The existing source adapter, license validation, retention rules, processor and managed database schema are unchanged. Existing issues documented in EYE-001 remain.
- The first live acceptance check is ten useful persisted references, then reload to verify persistence, start the same category again to check deduplication, and test pause/retry.
- Local Node assertions passed against the actual manual-runner module: category parsing, web-link safety, serialized discovery + ten simulated processing steps, delay handling, stopping during a request or wait, run limits and propagation of RPC errors. The Vitest regression tests are committed but the full suite has not run. No live data was inserted.
- No Lovable prompts or production changes were used. Install/build/lint/Vitest and live Supabase/Wikimedia verification require a working project environment; package registry access is blocked in the current workspace.

## Deferred request

- Add delete controls for saved sources, jobs and acquired references. Requested by the owner; note only, not implemented in this branch.
