# EYE-002 — Manual Harvester

## Review a runway import

1. Open Sources & imports. Retrieve a full Vogue gallery, retrieve the static page, or read saved HTML. The gallery reader captures the collection page before opening its slideshow. Older gallery services can still provide a title and URL.
2. Under **Review show details**, check the fashion house, season and year, collection, and designer. A documented field comes from a page tag or structured data. Other suggestions come from a runway title or a recognized Vogue URL. The importer never treats a house, photographer or article author as a designer.
3. Resolve each conflict by choosing a listed value, typing a correction or selecting **Leave blank**. A season needs one recognized term and a year, such as **Pre-Fall 2027**. A partial label remains visible as evidence. Changing the house or season clears a dependent suggestion. If you selected a conflicting collection label, correct or clear it too. **Use documented only** drops guesses and manual edits. **Reset details** restores the original preview.
4. Check gallery warnings and numbered coverage before selecting photos. A partial gallery can still supply useful photos. A missing number stays unknown. **Confirm details & import** applies the reviewed fields only to the selected photos. Check **Saved sources → Extracted page metadata** for the decision, original claims and any incomplete walk.
5. Reopen the references and compare the four fields, credit, look and rights. Restarting the same saved source skips existing references. A job warning reports different saved show values. Saving another source creates a separate import, even if an image file is reused.

The new checks apply to newly prepared imports. Previously saved packages retain their original values. A queued photo that no longer matches its reviewed source pauses before a write. No migration or backfill is involved.

## Wikimedia Commons workflow

1. Sign in, open Sources & imports, and save a Wikimedia Commons category source.
2. Choose 10 maximum files, a 3-second request interval and eligible image retention (defaults).
3. Start acquisition. The Jobs view runs the existing server steps serially, using the returned delay between steps.
4. Inspect status, processed candidates, new records, duplicates and rights skips. Pause, retry, or cancel from the queue. Continue a pending job after reopening.
5. Open Acquired references to view retained signed previews, title, original source, attribution, and license. Records without saved files appear as link-only.

Runway examples: `Clothing designed by Monique Lhuillier for Fall-Winter 2014` and `Clothing designed by Diane von Fürstenberg for Spring-Summer 2014`. Browse the [New York Fashion Week 2014 subcategories](https://commons.wikimedia.org/wiki/Category:New_York_Fashion_Week_2014) for more designer-specific sources. Paste the category's URL or exact title. A maximum of 10 candidates does not guarantee 10 retained photographs: the adapter may exclude files or preserve only metadata under its current rules.

The private archive uses addressable /archive?section=sources, /archive?section=jobs and /archive?section=references views. /sources and /jobs redirect there. No generated route tree edits or database migrations are required.

## Limitations and verification

- This is a browser-driven manual runner, not a scheduled or background worker. Closing the workspace stops new requests; a server request already started can finish. Persisted jobs can be continued.
- Progress and gallery results are fetched from the existing server RPCs. The gallery shows the latest 50 records; filter/search operates within that window.
- Source adapters, license validation, retention rules and the managed database schema are unchanged. New image paths include the asset ID so a delayed deletion cannot remove a new import of the same image.
- The first live acceptance check is ten useful persisted references, then reload to verify persistence, start the same category again to check deduplication, and test pause/retry.
- Local Node assertions passed against the actual manual-runner module: category parsing, web-link safety, serialized discovery + ten simulated processing steps, delay handling, stopping during a request or wait, run limits and propagation of RPC errors. The Vitest regression tests are committed but the full suite has not run. No live data was inserted.
- No Lovable prompts or production changes were used. Install/build/lint/Vitest and live Supabase/Wikimedia verification require a working project environment; package registry access is blocked in the current workspace.

## Delete controls

- Confirm Delete on an acquired reference to remove its record and, when no other reference uses it, its saved image. Storage cleanup errors appear separately. A later import can collect the item again.
- Use the gallery checkboxes or Select all visible and Delete selected for multiple references. One confirmation covers the selection; changing the search or source filter clears it.
- Cancel active jobs before deleting their queue entries. Deleting a job keeps its references. A canceled request may take up to two minutes to stop.
- Delete a saved source after removing its jobs and references. There is no cascading delete.
