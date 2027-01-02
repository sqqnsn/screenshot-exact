# EYE-002 — Manual Harvester

## Review a runway import

1. Open Sources & imports, enter the collection URL and choose **Scan collection**. For Vogue, the first request reads the public gallery grid, show heading, preview cards and visible labels. Once the photos appear, the same action checks individual slides for missing labels. **Other Vogue options** lets you read the landing page only.
2. Under **Review show details**, check the fashion house, season and year, collection, and designer. Documented fields can come from page tags, structured data or the designer line directly under the Vogue show heading. Other suggestions come from a runway title or a recognized Vogue URL. The importer never treats a house, photographer or article author as a designer.
3. Resolve each conflict by choosing a listed value, typing a correction or selecting **Leave blank**. A season needs one recognized term and a year, such as **Pre-Fall 2027**. A partial label remains visible as evidence. Changing the house or season clears a dependent suggestion. If you selected a conflicting collection label, correct or clear it too. **Use documented only** drops guesses and manual edits. **Reset details** restores the original preview.
4. Check the **Extraction report** for all preview candidates. It counts photos with look numbers, credits and model names, plus distinct looks and recorded slide checks. Two angles can show the same look. A slide position cannot supply a missing number. Expand **Review or change selected images** to inspect labels and source links. **Confirm details & import** saves only your selection.
5. Reopen the references and compare the four fields, credit, look and rights. Restarting the same saved source skips existing references. A job warning reports different saved show values. Saving another source creates a separate import, even if an image file is reused.

The new checks apply to newly prepared imports. Previously saved packages retain their original values. A queued photo that no longer matches its reviewed source pauses before a write. No migration or backfill is involved.

Both **Scan collection** and **Fill missing info** match **View all** to the requested collection and skip Backstage and other shows. The first request ignores subscription wording. Expand **Scan details** to see how the gallery opened. If the gallery provides no photos, the scan keeps labeled previews from the collection page and flags the result as partial. A gallery counter can show how many photos are missing.

**Checking slide details** counts only photos that need more evidence. A verified slide can still lack a name or credit. If a subscription screen or connection problem interrupts the checks, the photos, your edits and earlier labels stay available. Choose **Resume slide checks** in place of **Scan collection** to retry unfinished photos. You can also confirm immediately with the labels already shown. Only confirmed selections are imported. The unfinished preview lives in the open page and disappears on reload.

If you can see the slides in your own browser, **Capture a gallery that loads as you click** can include labels from the active photo as you browse. Copy the current bookmark code if you saved an older version. This separate capture tool pauses at a visible subscription screen. Import the resulting HTML under the original collection URL. This creates a new import.

The public page scan reads a single HTML page and stops if the site requests sign-in, refuses it, redirects it, or rate-limits it. The browser capture records links to images you open, with up to 100 per file. To save image files, select **Save image files to private storage** and confirm the import. The job downloads selected public image URLs and reports files it could not save. Open the reviewed import under **Collections** or find individual records under **References**.

**Incomplete scans.** The review warns about next-page links, omitted photo URLs, preview limits and unconfirmed gallery stops. Confirming saves the primary stop reason with the source. Check later pages separately. A single page without a warning still may have dynamic content.

**Pausing and retrying.** Pause keeps any reference that already finished saving. A retry can wait while an in-flight request releases its claim. A temporary storage failure pauses the job so you can retry the photo. A missing or invalid image can leave a link with a reason. A repeated reviewed photo URL can reuse an attachment from this run. Two documented looks remain two references even if they share a file.

<a id="fill-missing-info-in-an-imported-vogue-collection"></a>

## Fill missing info in an imported collection

1. Open an imported collection under **Collections**. Its report counts saved references across pages, including private attachments. Viewing it uses saved evidence only. **Fill missing info** starts a fresh scan when you want one. Vogue uses the same public gallery grid as the first scan. Every unambiguous image can match an existing reference, even without a credit or a look number. Photos outside the available portion remain unchecked. Other reviewed HTTPS imports use the same photo label rules and follow verified next-page links for the same collection.
2. Check the page, photo and match counts. Expand unmatched references for reasons. A sign-in wall, a rate limit, ambiguous pagination or a scan limit can stop the scan early. A site that loads its gallery with JavaScript may return very little. You can still review evidence the scanner could verify.
3. Filter by show, credit, model, look number, private photo or extra link. Type a look number to narrow the list. Open the source beside a suggestion before approving it. Bulk selection covers new text details in that filter across the whole result. Each private file and additional angle needs its own check. Only choose photos you have permission to retain.
4. Leave an item unchecked to decide later. Use **Dismiss** to hide that exact suggestion after saving. A changed suggestion can still appear. To bring a dismissed suggestion back, turn on **Show dismissed**, check the item and save.
5. Choose **Save selected** once. Check the counts and any failures. The existing reference keeps its original image slot. Verified new links appear under **Additional photo links** and approved files appear in the private preview. A failed download stays a link. Reopen **Reviewed details and sources** to check individual claims.

For Vogue, each group of up to 25 photos needing slide checks uses a separate browser session. Cloudflare Browser Run usage applies to each session. Rebuild the self-hosted browser service if you use it. Closing an interrupted review and reopening **Fill missing info** on the same page resumes the unfinished slides within the original 30-minute review window. **Save selected** uses only the suggestions you chose. A new review prioritizes unchecked photos and can revisit a previous slide that still has missing fields.

The gallery reader distinguishes a slide counter from an explicit look number. Photo labels require the matching image. Extra runway or detail links require an explicit role and one unambiguous, documented look. The scanner never guesses which outfit a different site's photo depicts.

### Link firstVIEW photos to D&G Spring 2011

The same review offers a firstVIEW runway photo and close-up for Look 1, matched by the green tote and flower-trimmed wedges. Check both links before saving. To match another photo, open **Match more firstVIEW photos**, visit one of the galleries, and copy the photo page URL. In the text box, put the saved look number, a space, and the URL on one line per photo. Gallery order counts individual shots, so confirm the outfit or detail before choosing the look. Click **Save selected**, then open **firstVIEW photo links** on the look.

The Eye saves the links on the existing look. firstVIEW publishes separate terms for licensing image files. [Runway gallery](https://www.firstview.com/collection_images.php?id=25486), [close-up gallery](https://www.firstview.com/collection_images.php?id=26213), [firstVIEW photo licensing](https://firstview.com/services_photo_licensing.php).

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
- Local Node assertions passed against the actual manual-runner module: category parsing, web-link safety, serialized discovery + ten simulated processing steps, delay handling, stopping during a request or wait, run limits and propagation of RPC errors.
- [Local Supabase verification](DEVELOPMENT.md#local-import-and-recovery-checks) covered saved HTML and two public practice catalogs, including a private image and another account. A live Commons category, firstVIEW and the mobile review remain open.

## Delete controls

- Confirm Delete on an acquired reference to remove its record and, when no other reference uses it, its saved image. Storage cleanup errors appear separately. A later import can collect the item again.
- Use the gallery checkboxes or Select all visible and Delete selected for multiple references. One confirmation covers the selection; changing the search or source filter clears it.
- Cancel active jobs before deleting their queue entries. Deleting a job keeps its references. A canceled request may take up to two minutes to stop.
- Delete a saved source after removing its jobs and references. There is no cascading delete.
