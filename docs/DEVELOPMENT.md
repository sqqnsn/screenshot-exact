# The Eye — developer guide

Updated 2 January 2027 for `dev/eye-002-manual-harvester`. Read the [roadmap](../roadmap.md) for status and the [changelog](../CHANGELOG.md) for history. See [Windows startup and backup instructions](LOCAL-ARCHIVE.md) for the local archive.

## Application boundaries

The Eye is a research archive for VESPRÉ. TanStack Start supplies file-based routing and server functions. React and Tailwind supply the interface. Supabase provides authentication, owner-scoped data, row-level security (RLS) and private object storage through Lovable Cloud. External galleries and image services are accessed through controlled retrieval paths.

| Layer | Entry points | Responsibility |
| --- | --- | --- |
| Routes | [src/routes](../src/routes), [authenticated archive](../src/routes/_authenticated/archive.tsx) | Addressable workspaces, authenticated layout and demo boundaries |
| Archive UI | [archive-workspace](../src/components/archive-workspace.tsx), [private-archive](../src/components/private-archive.tsx) | Navigation, management and private records |
| Library | [collection-library](../src/components/collection-library.tsx), [library functions](../src/lib/library.functions.ts), [library helpers](../src/lib/library.ts) | Saved and imported galleries, assignments, pages, looks and comparison |
| Harvester | [harvester-workspace](../src/components/harvester-workspace.tsx), [harvester functions](../src/lib/harvester.functions.ts), [adapters](../src/lib/harvester) | Source configuration, import review, bounded acquisition and jobs |
| Research | [research-completeness](../src/lib/research-completeness.ts), [pieces functions](../src/lib/pieces.functions.ts), [pieces](../src/lib/pieces.ts) | Missing-data reports, individual piece research, linked views and evidence |
| Vocabulary | [footwear-glossary](../src/lib/footwear-glossary.ts), [dress-atlas](../src/lib/dress-atlas.ts), [footwear-plates](../src/lib/footwear-plates.ts) | Bundled terms, stable IDs, atlas and illustrations |
| Exchange | [exports](../src/lib/exports), [export-dialog](../src/components/export-dialog.tsx) | Versioned file export and sharing review |

The main signed-in workspace is `/archive?section=...`. Sections include overview, collections, references, pieces, sources, jobs, dresses, footwear and glossary. Public routes such as `/boards` still contain demo content. Do not use browser-local storage as the durable research database or leak signed-in state into a public SSR response.

## Acquisition lifecycle

~~~mermaid
flowchart TD
  A["Authorized source"] --> B["Acquire page or references"]
  B --> C["Extract facts and photos"]
  C --> D["Review one show and select images"]
  D --> E["Save source and start manual job"]
  E --> F["Adapter and validation"]
  F --> G["Record and optional private media"]
  G --> H["Private research library"]
~~~

### Retrieval paths

- **Commons** uses the allowlisted category adapter in [commons.server.ts](../src/lib/harvester/commons.server.ts). The adapter checks attribution and supported rights conditions.
- **Public page and saved HTML retrieval** use [public-page.server.ts](../src/lib/harvester/public-page.server.ts), [vogue.server.ts](../src/lib/harvester/vogue.server.ts), [browser capture](../src/lib/harvester/vogue-capture.ts), and [extract-page.ts](../src/lib/harvester/extract-page.ts). Public page scans connect directly to a DNS address checked by the server. The scan uses HTTPS with no cookies, custom ports, or redirects. The importer parses supported markup without executing document scripts. HTML is capped at 40,000,000 bytes with up to 100 photo candidates. When image retention is selected, reviewed imports download public image URLs using the same checked connection and the bounded image validator before private storage.
- **Interactive Vogue gallery** uses [gallery-service.server.ts](../src/lib/harvester/gallery-service.server.ts) and [cloudflare-gallery.server.ts](../src/lib/harvester/cloudflare-gallery.server.ts). The shared [gallery walker](../services/vogue-browser/gallery.mjs) limits the gallery to the supplied show and validates image URLs. It collects documented numbers when present and stops with warnings where traversal is partial.
- The browser service supports either managed Cloudflare Browser Run or the self-hosted [Playwright service](../services/vogue-browser/README.md), with a Raspberry Pi deployment option in [PI-SETUP.md](../services/vogue-browser/PI-SETUP.md). A partial or empty result needs review. Access failures must not trigger a bypass.

Cloudflare takes precedence when either server-side Cloudflare configuration variable is present. Provide both `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_BROWSER_RUN_TOKEN` for that path. Otherwise use a trusted HTTPS self-hosted endpoint with `VOGUE_GALLERY_SERVICE_URL` and `VOGUE_GALLERY_SERVICE_TOKEN`. Configuration presence does not prove provider access. Confirm current service limits and costs before doing live retrieval. Static and saved HTML flows can operate without the browser service.

On January 1, `bun run typecheck`, `bun run build`, and `bun run test -- src/lib/harvester/public-page.server.test.ts src/lib/harvester/vogue.server.test.ts src/test/show-review.test.tsx src/test/show-metadata.test.ts src/test/harvester-extractor.test.ts src/test/harvester-image-hosts.test.ts src/test/collection-library.test.tsx src/test/collection-fill.test.ts` passed. The eight suites ran 81 tests. Fixtures cover public URL handling, checked DNS addresses, access failures, review, and source grouping. The [later local integration pass](#local-import-and-recovery-checks) exercised two public demo catalogs with signed-in test users.

### Show facts and import review

The workflow first landed in [`867cc38c`](https://github.com/sqqnsn/screenshot-exact/commit/867cc38c067eeb058be381bd69889c595786f483). [show-facts.mjs](../services/vogue-browser/show-facts.mjs) shares the bounded extraction of explicit fields from page metadata and supported structured data. It captures the original collection page before opening the slideshow. The gallery result transports these facts to the HTML extraction path.

[show-metadata.ts](../src/lib/harvester/show-metadata.ts) distinguishes documented fields, title/URL suggestions and conflicts. Only a recognized show format can supply suggestions. A house, author or credit cannot establish a designer. Compatible season and year evidence can be combined, while unresolved contradictions leave the value blank. Reviewers can change or clear fields, keep documented values only or reset the proposals. Changing house or season clears a dependent suggested collection label.

[harvester-html-import.tsx](../src/components/harvester-html-import.tsx) provides the review and photo selection. [reviewed-import.ts](../src/lib/harvester/reviewed-import.ts) creates a manual package only on confirmation. Reviewed values flow to the selected photos' structured fields. The package preserves the original title and structured metadata, per-field review origins, photo source, look number, credit and rights status. Photographer credits are independent of designer evidence.

[Reliability follow-up](https://github.com/sqqnsn/screenshot-exact/commit/af3cd329d1d5a6931609751cda73871ffd022a40) extends the existing path. A partial or ambiguous season stays in evidence. Conflicts require a selection, correction or explicit clear. Selecting a listed value keeps its original provenance. A page may name a collection independently of the generated runway label. The existing `collection` field remains a display name.

- `newSourceInput` checks new submissions against the supplied title, URL, structured claims, approved fields and distinct selected photo IDs. This is a consistency check. It cannot independently authenticate saved HTML. Existing packages still load through `sourceInput`.
- Source rules preserve the original claims in `manual_html.metadata`. The adapter copies allowlisted claims into `raw_metadata.show_evidence` alongside `show_review`, `page_title`, per-photo extraction, the gallery stop reason when available and any preview truncation flag. Page excerpts stay out of this evidence. JSON reference exports keep the four fields and continue to exclude private raw metadata.
- The processor checks each reviewed queue entry against its source before writing. Reference deduplication uses the owner, source ID and external ID. A duplicate keeps its saved fields and evidence. The job warns on a field mismatch and counts an insert lost to a concurrent writer as a duplicate. File deduplication by owner and hash remains separate. Saving a fresh source is a new import.
- Imported collection keys ignore slide fragments while source records keep the supplied saved-HTML link. Reviewed imports from other sites group by the page URL including its query. If the latest record has a confirmed review, its fields stay together, including blanks. Older unreviewed Vogue groups keep their fallback behavior.

See [EYE-002](EYE-002-manual-harvester.md#review-a-runway-import) for the review steps. No migration or historical backfill is involved.

### First scan and extraction report

Both Vogue actions use [the same gallery request](../src/lib/harvester/gallery-service.server.ts) with just the collection URL. The browser can read an explicit designer line within the runway heading and same-show preview cards before it opens the gallery. The reader matches photo ID and filename across CDN sizes. It can use an already visible caption but never clicks each thumbnail. The automatic scan ignores subscription wording and reports the photos it finds. A displayed total can explain partial coverage but cannot supply a look number.

The [gallery walker](../services/vogue-browser/gallery.mjs) matches **View all** to the requested show's exact `/slideshow/collection` path. A button without a destination needs a group of cards pointing to that gallery. Backstage, other shows and mixed or empty groups do not qualify. The scanner also accepts a verified **View all** link. If the button expands the page in place, the walker reads the newly available labels before following a verified slideshow link. The first scan shows which path succeeded under **Scan details**.

The first preview and public HTML rescans use [the same rules for photo attributes and labeled captions](../src/lib/harvester/photo-evidence.ts). Caption prose and alternative text remain opt-in. The gallery capture bookmark and service share the [active-slide reader](../services/vogue-browser/slide-labels.mjs). On confirmation the manual package carries optional `extraction.model` and `extraction.slideSource` into the reference's raw metadata. Review evidence takes precedence over the original extracted model. The queue checks both new fields on resume. Existing packages need neither field.

The [extraction report](../src/lib/harvester/extraction-report.ts) covers all preview candidates before selection. On reopening an imported collection the report uses its unassigned owner records before the 50-row page slice, subject to the existing scan limit. A recorded slide link counts a check even when its labels are blank. Old records with no such evidence remain unknown. Opening the report starts no external acquisition and writes nothing. A requested Vogue rescan uses the same grid. Matching an image in the grid does not require an active slide or a credit. A complete grid with missing labels is still a complete photo scan.

The following checks ran locally on the development branch on 1–2 January 2027. The disposable import check preceded the navigation fix.

~~~powershell
bun run typecheck
bun run build
bun run test src/test/first-scan.test.tsx src/test/harvester-page-coverage.test.tsx src/test/collection-fill.test.ts src/test/gallery-service.test.ts src/test/show-review.test.tsx src/test/show-metadata.test.ts src/test/harvester-reliability.test.ts src/lib/harvester/public-review.server.test.ts src/test/collection-library.test.tsx src/test/fill-collection-info.test.tsx
$env:CHROMIUM_EXECUTABLE_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node --test services/vogue-browser/browser.test.mjs services/vogue-browser/gallery.test.mjs
& .\scripts\local-supabase.ps1 -Action TestImports
bun run test
git diff --check
~~~

Typecheck, build, 97 focused Vitest cases, 28 Node tests and the whitespace check passed. The [walker](../services/vogue-browser/gallery.test.mjs) and [Chrome fixtures](../services/vogue-browser/browser.test.mjs) cover zero panel checks on the default path, buttons alongside Backstage and other shows, in-place expansion, a full 62-photo grid, partial previews and opt-in slide review. The [earlier local import check](LOCAL-ARCHIVE.md#repeat-the-import-checks) used two disposable accounts and verified model, credit and source slide through a fresh worker process. It verified the original archive fingerprint, image bytes and user count after cleanup. The full Vitest run passed 201 of 202. At that revision, the ambiguous “Almond toe” link assertion failed at `src/test/footwear-learning-view.test.tsx:33`. P165 follow-up: Test-only patch [1642e2e](https://github.com/sqqnsn/screenshot-exact/commit/1642e2e63102a5fcae180fbd9be43607ba701e7c) scopes the Almond toe query to Starting terms. Source inspection confirms separate starting and unit-list navigation paths. User-supplied local results show 2/2 focused tests under Node and 202/202 full tests across 28 files passed. The user subsequently confirmed `bun run typecheck` and `git diff --check` passed in Windows Command Prompt. P165 is closed. The whitespace check covered the local working-tree diff. ESLint on changed TypeScript files reported only Prettier formatting issues, including Windows line endings.

Before the fix, an authorized Cloudflare scan of [D&G Spring 2012](https://www.vogue.com/fashion-shows/spring-2012-ready-to-wear/d-g) stopped at six preview cards when the subscription message appeared. The public HTML had three **View all** buttons and no link with that label. Six slideshow links belonged to Collection, another six to Backstage and the third group had no slideshow links.

After the fix, four authorized Cloudflare Browser Run sessions exercised the local app's `retrieveVogueGallery` with temporary navigation and count diagnostics. Each scan returned 62 photos in the import preview HTML and 62 review candidates. The final trace showed one Collection button click, followed by the verified slideshow link. Only the supplied show and its runway gallery were visited. The scan matched six explicit look labels, one credit and one model. Checking the Collection section after the click and scrolling yielded no additional labels. All four sessions closed. These checks covered the shared request. They did not exercise a signed-in save or verify downloaded files. No real import, historical repair or deployment ran.

### Independent Vogue slide checks

On 2 January 2027 the two actions began using [one shared UI sequence](../src/components/use-vogue-slides.ts). Keep the first request above intact. Render its preview or signed suggestions before calling `checkVogueSlides`. Only photos missing evidence are eligible. The second request matches the exact show, asset ID and filename in [an independent browser session](../services/vogue-browser/slide-review.mjs). Groups of at most 25 run sequentially. Both providers use the same checks. An explicit HTTP 429 Retry-After of 1–60 seconds allows one delayed retry per batch with a one-second margin. A visible subscription screen stops further requests.

Keep the grid, order, show edits, selected photos and grid stop reason separate from slide progress. The preview fills blanks only. Saved reviews verify the owner, signature and requested IDs before starting a lookup. They append suggestions without extending the original 30-minute expiry. Only confirmation or **Save selected** starts a write. Unfinished work stays in memory. Changing the URL or leaving the page discards it. A later review can revisit incomplete evidence even if a slide link was saved.

The authorized D&G Spring 2012 check used the local server adapters and preview parser. Three grid requests each returned 62 photos. The first slide attempt reported only “unavailable”. The diagnostic repeat captured HTTP 429 with Retry-After 20 and no browser session. The final check waited 21 seconds after the same response. The next request opened a browser, detected the Vogue subscription screen and stopped before verifying any of the 61 remaining photos. Both sessions in that final check closed. The preview retained the same 62 URLs in order, six explicit look numbers, one photographer credit and one model name. No signed-in D&G import, image download, historical repair or deployment was performed.

The following local checks passed on Windows. `bun run test` covered 217 tests in 30 files. The Node command covered 32 tests including Chromium fixtures. The local Supabase check used two disposable accounts, verified the partial import after fresh sign-in, rejected an unrelated owner and an unrequested photo before lookup, resumed a signed review and saved only the four approved fields. The original credit survived and the completed photos left the queue. Cleanup verified the archive fingerprint, image bytes and account count. Desktop and mobile signed-in saves against a real show, downloaded files for that show and a deployed self-hosted browser remain unverified.

~~~powershell
bun run typecheck
bun run build
bun run test
$env:CHROMIUM_EXECUTABLE_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node --test services/vogue-browser/browser.test.mjs services/vogue-browser/gallery.test.mjs services/vogue-browser/slide-review.test.mjs
node --check services/vogue-browser/server.mjs
node --check scripts/check-local-imports.mjs
.\scripts\local-supabase.ps1 -Action TestImports
git diff --check
~~~

### Review a saved collection for missing information

The imported collection view calls [scanVogueCollectionGaps](../src/lib/vogue-gallery.functions.ts) for both Vogue and reviewed public imports. The server loads unassigned owner records in batches of 200, up to 3,000. The review dialog renders 50 matches at a time, independently of scan coverage. Vogue checks the grid and matches a caption already on screen to its exact photo. A counter can help locate an image but cannot establish a look number. Each additional angle requires a verified photo, role and unique documented look. Vogue retains the 100-image limit and reports missed slides.

The [public page reader](../src/lib/harvester/public-review.server.ts) parses inert HTML using parse5. The reader follows only explicit, sequential same-origin next links with the same gallery path and non-page parameters. The page budget is 20 pages, 500 candidate images per page, 3,000 usable photos, 40 MB total HTML and a 75-second traversal deadline checked before each request. Missing or ambiguous pagination, unsupported images and access stops can leave a partial scan. Public image matching uses exact reviewed URLs or variants on the same image. The downloader checks the approved host and resolves public addresses on the connection. Public galleries that need JavaScript or authentication may provide no useful labels.

[Collection fill](../src/lib/collection-fill.server.ts) proposes four show fields, photographer credit, model name and a documented look number when the photo can be identified. Present fields and explicit clears are excluded. The preview is signed for the current owner and expires in 30 minutes. Approval checks the owner, saved collection membership, photo and metadata revision again. Changes update existing references and add evidence under `the_eye_collection_review_v1`. The approval can report partial success and preserves other metadata namespaces.

[Review signing and approval](../src/lib/collection-review.server.ts) bind choices to the user and preview. A server-only `COLLECTION_REVIEW_SECRET` can be supplied for stable multi-process signing. The existing provider token or a temporary process secret covers local use. If the temporary key changes, scan again. Each extra link requires its exact URL. A dismissal records the field, value, source and origin under the same evidence key. Reapproval removes that dismissal. Unchecked suggestions remain open. The UI separates links, photo files, field updates, dismissed suggestions and per-reference failures.

The same approval can keep a private copy of a photo for a link-only reference. The server rechecks the original allowlisted URL, stored rights, empty asset slot, and metadata revision, then uses the normal bounded image downloader and owner-scoped private storage. The client sends at most four photos per request from the same confirmation. Refusals and rate limits stop further photo requests. Selected details can still be saved. Attachment failures trigger cleanup of newly created, unused assets. Existing assets remain protected by the reference foreign key.

For D&G Spring 2011, the review also offers a visually matched firstVIEW runway and detail pair for Look 1. Signed review targets cover the owner's documented looks. Additional matches require a look number and an exact photo page link from one of the two approved galleries. The server checks the current collection for conflicting links and stores the selected links under `the_eye_firstview_links_v1`. The look and comparison viewers expose these links as reviewed research. A catalog-wide firstVIEW scan and automated look matching remain open. Fixtures cover the signed-in review UI, owner-scoped writes, duplicate and conflicting links, and preservation of the existing image slot.

On 1 January 2027 the Phase 3 checks ran on Windows with local Docker Desktop, Chrome and the development branch at `f0b80b2` plus the browser coverage changes. The signed-in [local checks](LOCAL-ARCHIVE.md#repeat-the-import-checks) passed both with `-PracticeSites` and with `-PracticeSites -BrowserReview`. The latter exercised a real button click, a private practice image save, a reload and a second scan at 390 pixels wide. The synthetic two-page test verified a signed model and credit change, exact link selection, dismissal, reapproval and stale and cross-user rejection. The checks removed the temporary accounts and confirmed the starting archive fingerprint, file hashes and user count after each run.

~~~powershell
bun run typecheck
bun run build
bun run test src/lib/harvester/public-review.server.test.ts src/test/collection-fill.test.ts src/test/collection-library.test.tsx src/test/gallery-service.test.ts src/test/fill-collection-info.test.tsx src/lib/harvester/public-page.server.test.ts src/test/look-comparison.test.tsx
node --test services/vogue-browser/browser.test.mjs services/vogue-browser/gallery.test.mjs
~~~

Typecheck, build, 68 focused Vitest cases and 16 Node tests passed with Chrome selected through `CHROMIUM_EXECUTABLE_PATH`. The full `bun run test` had 194 passes and the existing duplicate “Almond toe” assertion at `src/test/footwear-learning-view.test.tsx:33`. The browser fixtures use synthetic slideshow markup. Live D&G and firstVIEW coverage still require separate checks.

Verification on December 31 used `bun run typecheck`, `bun run build`, and `bun run test -- src/test/collection-fill.test.ts src/test/collection-library.test.tsx src/test/gallery-service.test.ts src/test/look-comparison.test.tsx`. The four suites passed 29 tests. After a signed-in local save, a read-only SQL check found both firstVIEW links on documented Look 1 and 58 numbered references with an attached image in the imported D&G collection. Link display in the live viewer and firstVIEW pairs beyond Look 1 remain to be checked.

The [workflow guide](EYE-002-manual-harvester.md#fill-missing-info-in-an-imported-collection) covers the controls. For signed-in acceptance, use D&G Spring 2011 in the local test archive. Check that the report includes references beyond the first page. Compare the first slide's credit and model with Vogue, save a selected credit and eligible photo, reopen the look, and check the source link and private preview. Verify that the second field, the reference count and other collections stay unchanged. Repeat the review after a concurrent edit to verify that it leaves the newer record in place.

### Jobs, image storage and rights

The package and Commons adapters share the [processor](../src/lib/harvester/processor.server.ts) and [manual runner](../src/lib/harvester/manual-runner.ts). The open workspace invokes server steps serially at the configured interval, with a bounded run. Closing it stops requests from that client after a pending call. Resume, pause, retry and cancellation use persisted job state. There is currently no unattended background or scheduled runner.

The image downloader validates allowed hosts, bounds reads and applies retention choices. Confirm that access and storage are authorized. When a photo cannot be retained, the source reference may remain link-only. Keep license, attribution, source URL and rights status independent of download success. A private preview does not grant public reuse rights.

The [delete operations](../src/lib/harvester/delete.server.ts) keep job deletion separate from reference deletion, protect in-use assets and require jobs/references to be removed before their source. Confirm destructive operations and use temporary test fixtures for verification.

## Data and identity

| Entity | Storage or mechanism | Invariant |
| --- | --- | --- |
| Manual collection | `archive_collections` | Owner-scoped |
| Collection assignment | `collection_references` | Removing an assignment preserves the acquired record |
| Source and job | `harvester_sources` and `harvester_jobs` | Rules, package metadata and acquisition state are owner-scoped |
| Acquired record | `harvester_records` | Source identifiers, documented facts, provenance and research |
| Retained asset | `harvester_assets` and private `archive-images` bucket | Owner boundary and controlled signed preview |
| Reference tags | `raw_metadata.the_eye_glossary_v1` | Stable term IDs and reference-level evidence |
| Piece inventory | `raw_metadata.the_eye_pieces_v1` | Piece IDs, crops, linked photo evidence and identification notes |
| Metadata revision | `raw_metadata.the_eye_metadata_revision` | Shared optimistic write check |

Use authenticated server functions and database RLS for durable operations. [research-metadata.server.ts](../src/lib/research-metadata.server.ts) conditionally writes metadata revisions. Preserve unrelated keys when editing one namespace, and surface conflicts instead of silently replacing newer research.

### Collection, look and piece identity

Saved manual collections are assignments. Imported runway collections are derived from acquisition records, canonical collection identity and show metadata. Their current index is bounded to the latest 3,000 eligible records. Reference pages contain up to 50 records. The viewer can gather photos for a documented look across pages. Treat filter and page scope explicitly when counting, selecting or exporting.

Keep documented look numbers distinct from source sequence and unknown numbering. Comparison and jump-to-look operate within imported collections. Mixed manually assigned collections can currently group the same numeric look from different shows. Resolve that grouping issue before treating mixed collections as a single show.

A reference describes a photograph. A piece describes an individual observed garment or accessory. [pieces.ts](../src/lib/pieces.ts) validates identification/evidence state, term selections, normalized crop coordinates and photo relationships. Additional views must represent the same documented look in the same show; numeric equality alone is insufficient. Worn with research uses recorded relationships, rather than automated garment identification.

### Research vocabulary and exchange

- [Footwear data](GLOSSARY-001-footwear.md) preserves the source repository's term IDs and snapshot.
- [Dress data](GLOSSARY-002-dresses.md) uses stable chapters and study IDs (for example `dress:D05.06`). A variation picture is a controlled illustration; the 641 illustrations are separate from the term count.
- Initial footwear plates have synchronized worn and product views. Preserve visual geometry for independent comparisons and verify rendered designs before expanding the atlas.
- Atlas drawings resolve the plate ID against the validated bundled recipes and pass the resulting shared parts into the drawing contract. Resolution failures display unavailable artwork instead of invented defaults. The drawing-input regression check covers current plates across all four views, finishes and worn states. Visual quality needs a separate [photo comparison](STANDARDS.md#illustrations).
- Reference tags and piece-level terms are distinct. A research gap is an invitation to review evidence, rather than an automatic classification.
- [Research completeness](../src/lib/research-completeness.ts) reports missing fields, credits and numbering issues for the displayed scope. **Fill missing info** rescans reviewed public imports and Vogue collections and offers reviewed updates.
- [EXPORT-001](EXPORT-001.md) produces `the-eye.taxonomy` and `the-eye.references` JSON v1 plus CSV and Markdown. JSON retains stable IDs and vocabulary base revision. No media, private notes, signed previews or raw metadata are included. Citation links need explicit review. The export is an outgoing exchange format, with return/import and backup/restore still open.

## Verification

For a previously working feature, start with [Debugging regressions](STANDARDS.md#debugging-regressions). Compare the failing case with the last working result and use the relevant local checks below before deciding whether a paid run adds evidence.

From the repository root with Bun and configured dependencies, run

~~~sh
bun install --frozen-lockfile
bun run typecheck
bun run lint
bun run test
bun run build
bun audit
~~~

For the lightweight shared gallery tests, use Node 20 or later from the repository root.

~~~sh
node --test services/vogue-browser/gallery.test.mjs
~~~

For the local Chromium fixture see [browser service checks](../services/vogue-browser/README.md#checks). It uses an installed matching browser and is separate from an external Cloudflare retrieval.

| Check | Acceptance evidence |
| --- | --- |
| Authentication and privacy | Two isolated users cannot view or alter one another's sources, references, pieces, collections or private previews. Public routes do not expose session data. Reload restores only the current user's data. |
| Source acquisition | Authorized fixture with documented numbers, missing fields and a partial gallery. Check host allowlists, warnings, request bounds, retained/link-only result and retry. |
| Show review | Landing-page evidence survives navigation. Title/URL suggestions are distinguishable from documented evidence; conflicts and unknown designers are correctable. Confirmed fields persist across job execution and reload. Other records are unchanged. |
| Queue and deletions | Duplicate acquisition, pause/retry, cancellation and reload. Temporary references and assets are cleaned up without damaging other data. |
| Collection and look viewer | More than one page, multi-photo looks, unknown numbers, mixed shows, swap, jump, exit/reopen, mobile and selection changes. |
| Research | Save representative piece, crop, linked view and evidence. Reject different shows and stale writes. Reload and check independent namespaces remain intact. |
| Taxonomy and export | IDs and source links resolve. Test selected and paged exports, output schemas, unsupported data omission and unsafe CSV/link guards. |
| Offline quality | Relevant unit checks, typecheck, lint, build. Distinguish these from signed-in/end-to-end acceptance. |

Existing test files live in [src/test](../src/test), including `show-metadata.test.ts`, `show-review.test.tsx`, `gallery-service.test.ts`, `look-comparison.test.tsx`, `library.test.ts`, `collection-library.test.tsx` and `private-archive.test.ts`. The service has its own tests. Tests committed to the repo may await execution. A later change can invalidate an earlier live check.

When recording work, include revision, environment, command or steps, pass/fail outcome and remaining gaps. The six offline walker tests passed at [`867cc38c`](https://github.com/sqqnsn/screenshot-exact/commit/867cc38c067eeb058be381bd69889c595786f483) during this documentation pass. No application build, live acquisition or new data write was made by this pass.

### Local import and recovery checks

On 1 January 2027 the [local PowerShell helper](LOCAL-ARCHIVE.md) verified backup and restart on Docker Desktop. Both snapshots booted in disposable containers without networking. The archive table fingerprint, user count, private bucket and original image checksums matched. The five explicit port mappings and Windows listeners remained on IPv4 loopback. A separate Vite launch returned the sign-in form and denied the local notes, environment files and generated runtime file. The original dummy account signed in with normal permissions.

`TestImports -PracticeSites` used two temporary owners on the local Supabase stack. The real processor paused after the first insert, resumed in a fresh Node process, selected only photos 1 and 3, retained the conflicting season as evidence, kept the designer unknown and collection explicitly blank, then passed search and JSON export checks. Replaying the same saved source twice created zero references and preserved a manual correction. A stale metadata write failed. Books to Scrape supplied a paginated sample with a private photo. Web Scraper supplied a link-only sample. The second owner could not see the test rows or access the photo. The original archive fingerprint and file checksums matched after cleanup.

This covers the module and local API portions of M16. A browser hard reload, mobile experience, live fashion gallery and Commons import remain separate checks. The earlier verification records below describe their own revisions.

### Metadata reliability check

On 29 December 2026 the review started at `b24b3570` and tested the code in [`af3cd329`](https://github.com/sqqnsn/screenshot-exact/commit/af3cd329d1d5a6931609751cda73871ffd022a40) against the *Metadata Extraction & Validation* specification in The Eye — Engineering Lab. All inputs were synthetic. No live gallery request, archive mutation or deployment was made.

| Check | Result and scope |
| --- | --- |
| `node --test services/vogue-browser/gallery.test.mjs` | 8 passed, including pre-navigation capture, a missing next view and distinct documented numbers sharing an image. |
| `show-metadata`, `harvester-extractor`, `gallery-service` and `library` test files | 31 passed in a temporary Node 24 harness using Node test hooks, Playwright assertions, Zod 4.4.3 and LinkeDOM. The project dependency versions and Vitest runner were unavailable. |
| React review form | Two local React 19.2.7 and LinkeDOM scenarios passed with a fixture gallery response. Changing caption permission retained the edited designer and one-photo selection. A title/URL conflict disabled confirmation until an alternative and explicit blank were chosen. |
| Source, job and library handlers | Five temporary SQLite scenarios passed with simulated Supabase queries, authentication context and leases. Checked equivalent static/saved/gallery evidence, two of three selected photos through interrupted replay and database reopen, JSON export, an existing conflicting record, a changed queue and a second show sharing a look/photo with a simulated insert race. |
| Local syntax and patch | Babel transpiled the 15 changed TS/TSX modules. `git diff --check` passed. Neither check establishes type safety. |

**Still open.** Package registry access returned HTTP 403, Bun was unavailable and the installed Chromium launcher lacked its executable. In the project environment with dependencies and a matching browser, run

~~~sh
bun run test -- src/test/show-metadata.test.ts src/test/show-review.test.tsx src/test/harvester-extractor.test.ts src/test/gallery-service.test.ts src/test/library.test.ts
node --test services/vogue-browser/gallery.test.mjs services/vogue-browser/browser.test.mjs
bun run typecheck
bun run build
~~~

**M16 signed-in acceptance.** Use a separate test account and isolated Supabase project. See the local API results above for the completed subset.

1. Import an authorized three-photo saved HTML fixture with a Vogue collection URL, a title and structured season that disagree, an explicit credit and no designer. Choose the title season, clear the conflicting generated collection and select only photos 1 and 3. Keep image retention off for this pass.
2. Pause after the first write, resume, then hard-reload. Compare the saved source and both owner-scoped `harvester_records` rows. Verify house, season, null designer, null collection, `show_review` origins, rejected evidence, source and image URLs, documented look numbers, credits and unconfirmed rights. Photo 2 must be absent.
3. Search the loaded references page by house and season. Reopen the imported group, check the intentional blanks and export both rows to JSON. Restart the **same saved source**. Require zero new records, two skipped duplicates, the same IDs and unchanged metadata.
4. Separately check a small authorized incomplete gallery, a populated collection name, retained preview access, mobile review and second-owner isolation. Confirm the stop warning, search by collection and verify the source and evidence after reload. Keep the 131 historical references untouched.

## Change and handoff workflow

1. Read [AGENTS.md](../AGENTS.md) and the relevant [Design and Engineering Standards](STANDARDS.md). Check the [mistake register](STANDARDS.md#mistake-register), verify branch and head, then inspect the existing implementation.
2. Pick a narrow roadmap item. Specify entry points, desired behavior, evidence and acceptance criteria.
3. Respect Lovable-managed migrations, generated files and secrets. Avoid concurrent edits to the same files and preserve public Git history.
4. Run proportionate checks. Use authorized isolated fixtures for changes that touch external sources or private data.
5. Update the related feature documentation, roadmap and dated changelog. Record observed evidence and open work. A synced commit and a published deployment are distinct events.

Use the [handoff template](STANDARDS.md#handoff) for task cards and context packs. Include the actual rules and prevention checks if the recipient cannot read this repository.

Do not put user archive images, signed links, credentials, personal annotations, live database extracts or raw private research in handoff artifacts.

## Footwear atlas integration

- `src/lib/footwear-contract.ts` defines the shared recipe and layer types.
  `footwear-recipes.ts` validates bundled data and `resolve-footwear.ts`
  resolves inheritance. A failed resolution remains visible to the reader.
- `plan-footwear-layers.ts` controls pass order, visibility and material.
  The camera modules under `src/lib/shoe-art` share the body in `foot.ts`. The drawing
  wrapper scopes SVG definitions to each drawing and each definition.
- `footwear-plates.ts` contains the illustrated studies. The learning module
  joins the reviewed chapter and comparison copy to stable glossary IDs.
  Unit codes and plate IDs are navigation identifiers only.
- `footwear-atlas.tsx` contains the existing free comparison and the guided
  studies. The archive route validates chapter, lesson and term links.
  Exports continue to receive glossary IDs only.

Run the focused checks with
`bun run test -- src/test/footwear-anatomy.test.ts src/test/footwear-drawing-input.test.ts src/test/footwear-learning.test.ts src/test/footwear-recipe-layers.test.ts src/test/footwear-learning-view.test.tsx`,
then `bun run typecheck` and `bun run build`.

The integration was checked locally with TypeScript 5.9.3 for the pure drawing,
resolver and layer modules, the 36 standalone resolver/layer tests, chapter
mapping validation, and generation of 360 SVG variants with unique and
resolved IDs. A rendered contact sheet was inspected. The UI also passed an
isolated TypeScript check with dependency stubs. Full application typechecking,
Vitest and the production build were not run in the local environment because
package installation was blocked. Run them in the project environment.
See the [on-foot study](footwear-anatomy.md) for the later visual checks.

### December 30 offline recheck

The source snapshot was `68b743a4`. All inputs to the metadata check were local fixtures.

- The native `node --test services/vogue-browser/gallery.test.mjs` run passed 8 tests. The four non-React metadata suites listed above passed 31 tests in a temporary Node 24 adapter with Playwright assertions, bundled Zod and an lxml-backed DOM substitute. This run did not use Vitest or exercise the review form.
- A disposable SQLite database with simulated Supabase operations and job claims exercised gallery retrieval, extraction, review, job processing, reopening, library retrieval and export. A source mismatch was blocked. A partial gallery stayed flagged. Edits and rejected claims survived. An identical retry reported two duplicates and zero inserts. A changed retry warned and kept both originals. On the saved HTML path, a conflict required a decision, only selected looks 1 and 3 persisted and intentional blanks and unknown designer remained null. No new defect reproduced.
- Rerun the isolated signed-in procedure above to check actual storage, access controls and browser behavior. No live acquisition, schema change, reference repair or deployment occurred.

For the footwear revision, strict TypeScript 5.9.3 compilation of the pure drawing, resolver and planner modules passed. The standalone resolver and planner tests passed 36 cases with Node 24. The anatomy, recipe/layer, learning and drawing-input suites passed 18 cases in the temporary adapter. All 360 combinations of nine plates, four views, five finishes and two visibility states generated valid local paint references and unique IDs. Pass order and materials matched the baseline. Inkscape rendered the worn contact sheet and both sandals with the foot hidden. Full application typecheck, native Vitest, build and signed-in visual review are still open.


## Task register and handoff

Before selecting work, consult the [Eye task register](tasks/README.md), [model routing](tasks/MODEL-ROUTING.md), and [standards](STANDARDS.md#handoff). Use the unambiguous audit key alongside the historical ID. A card marked implemented needs only the outstanding checks; a covered alias must not be commissioned again. Candidate drafts are not dispatch authority. Update the card and index with the exact revision, tests actually run, remaining criteria and public evidence whenever completing authorized work. No private research sources, actual archive records, secret values or conversation URLs belong in this public repository. A standalone model contract is a draft until its result is reviewed and verified locally.

The [classification plan](tasks/CLASSIFICATION.md) separates deterministic metadata/search, vision-generated suggestions, and reviewed tags. It is proposed research and architecture only; preserve Lovable-managed gateway/secrets/schema rules and obtain explicit approval before model calls, external image transfer or implementation.
