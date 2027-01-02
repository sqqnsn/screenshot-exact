# The Eye — development changelog

Milestones on the working development branch. Dates are Pacific time (UTC−08:00 in December). Linked revisions are historical code evidence. Deployment and end-to-end checks are tracked independently. See [roadmap](roadmap.md) for the current plan and [developer guide](docs/DEVELOPMENT.md) for test instructions.

## 2 January 2027

- Kept **Scan collection** and **Fill missing info** on the original Vogue grid request. The same click now starts independent, resumable slide checks once the photos appear. A missing label, network failure or subscription screen leaves the grid usable. The [D&G Spring 2012 check](docs/DEVELOPMENT.md#independent-vogue-slide-checks) kept 62 photo links, six explicit look numbers, one credit and one model. A Cloudflare cooldown resolved on retry. Vogue then restricted slide access. No live import or historical repair ran.

- Closed P165. [1642e2e](https://github.com/sqqnsn/screenshot-exact/commit/1642e2e63102a5fcae180fbd9be43607ba701e7c) scopes the Almond toe assertion to Starting terms. User-reported local checks passed 2/2 focused tests, 202/202 full tests across 28 files, typecheck and `git diff --check`. The whitespace check covered the local working-tree diff.


- Published the repository-native [Eye task register](docs/tasks/README.md): 71 recovered cards/scoped handoffs, 140 candidate/deferred/alias records, 99 detailed Markdown cards, and [model-routing](docs/tasks/MODEL-ROUTING.md) recommendations with standalone contracts. Linked it from AGENTS.md and project guides. Added a proposed [classification workflow](docs/tasks/CLASSIFICATION.md) with rulebook, review, isolated evaluation and cost controls. Existing statuses reflect prior evidence; no new app verification, code, schema changes, model calls or deployment.

- Made [regression debugging](docs/STANDARDS.md#debugging-regressions) part of the project instructions and handoff checklist. Compare changes, review known mistakes and test locally before using paid services to resolve a specific open question.
- Verified the restored Vogue **View all** click for D&G Spring 2012. Both scan actions use the requested Collection group and skip Backstage and unrelated shows. **Scan details** shows how the gallery opened. Four authorized Cloudflare checks returned all 62 photo links with six confirmed look numbers, one credit and one model. No imports or changes to saved records. [Verification](docs/DEVELOPMENT.md#first-scan-and-extraction-report)


## 1 January 2027

- Removed the subscription panel check from **Scan collection** and **Fill missing info**. A message beside a working gallery could stop both buttons early. Local Chrome fixtures verified a complete grid and a six-preview partial result. [Verification](docs/DEVELOPMENT.md#first-scan-and-extraction-report)
- Restored the original gallery request for **Scan collection** and **Fill missing info**. Both can use the full public grid without opening each slide. A partial result now reports the visible total when available. Fresh local Chrome and one approved Cloudflare scan of D&G Spring 2012 returned six public previews out of 62. No existing records changed. [Verification](docs/DEVELOPMENT.md#first-scan-and-extraction-report)
- Unified Vogue photo and label checks for **Scan collection** and **Fill missing info**. Added [extraction reports](docs/EYE-002-manual-harvester.md#review-a-runway-import) for previews and saved imports, retained model names and slide sources, and shared photo label rules across public HTML scans. Confirmed isolated local import and restart. Existing records were left untouched. [Checks and limits](docs/DEVELOPMENT.md#first-scan-and-extraction-report).

- Extended [Fill missing info](docs/EYE-002-manual-harvester.md#fill-missing-info-in-an-imported-collection) to reviewed public imports and multi-page scans. The same review now filters by look and field, remembers exact dismissals, saves individual extra angle links and explains skipped or failed updates. Slide positions measure coverage independently of documented look numbers.
- Verified private photo retention in the local UI using a temporary account and a public practice collection. A phone-width reload and rescan, owner isolation, stale approvals, file checksums and cleanup passed. [Verification details](docs/DEVELOPMENT.md#review-a-saved-collection-for-missing-information) include the known footwear test failure. No live D&G rescan or deployment.

- Restricted the existing Windows Supabase stack to five explicit loopback port mappings. Added persistent Vite file restrictions and [local backup, recovery and test commands](docs/LOCAL-ARCHIVE.md). Verified two isolated restores, a container restart, dummy sign-in, archive integrity and two-user isolation. The local Vector logger was restart-looping and was excluded during reprovisioning.
- Fixed interrupted import progress, unused upload cleanup, retry after storage failure and duplicate counts for shared photos. Reviewed pages now keep nested look numbers and credits, distinguish lazy images and warn about partial coverage. See [ERR-16 through ERR-18](docs/STANDARDS.md#mistake-register).
- [Local signed-in checks](docs/DEVELOPMENT.md#local-import-and-recovery-checks) passed across a fresh worker process and two public practice catalogs. Typecheck, production build, 129 focused Vitest cases and 11 gallery walker tests passed. The full Vitest run passed 171 of 172 with the existing duplicate “Almond toe” link assertion. No live fashion gallery, historical repair, cloud changes or deployment.

- Fixed image retention for reviewed public page imports. Selected public images can now be downloaded into private storage when the site serves the file. Typecheck and 55 focused tests passed. Live firstVIEW image retrieval and signed-in storage verification remain open. [ERR-15](docs/STANDARDS.md#mistake-register).
- Expanded [Harvester page scans](docs/EYE-002-manual-harvester.md#review-a-runway-import) to public HTTPS sources. The existing import review accepts public collection pages and captured gallery links. Reviewed imports group under **Collections** by source page. The built-in Vogue slideshow reader continues to handle recognized Vogue URLs. Typecheck, the build and 81 focused tests passed. Live retrieval and signed-in persistence for a public page import remain open.

## 31 December 2026

- Audited the local development setup at `b40203c`. Read-only Docker and SQL checks found a standard authenticated demo user, row-level security on all six archive tables and a private `archive-images` bucket. Docker published five Supabase service ports on all host interfaces. Vite returned HTTP 403 for `.env.local` and HTTP 200 with matching file sizes for ignored local notes, the blank provider token template and generated Supabase runtime configuration. No credential values were printed. See [ERR-10 and ERR-11](docs/STANDARDS.md#mistake-register). Binding changes and file-serving restrictions remain open.
- Verified the local Cloudflare credential against the read-only Browser Run session-list endpoint and restarted Vite on loopback. Startup checks confirmed the token was absent from Vite's browser environment, the login form loaded, and all four direct requests for credential files returned HTTP 403. The added file restrictions apply to this Vite process. Durable Vite settings, Supabase bindings and a live gallery retrieval remain open.
- Compared the first [D&G Spring 2011 Vogue slide](https://www.vogue.com/fashion-shows/spring-2011-ready-to-wear/d-g/slideshow/collection) with the gallery reader after a local metadata-only import surfaced missing credits. The slide displays an explicit photo byline. The reader checks `data-credit` and leaves visible photo bylines unread. The [mistake register](docs/STANDARDS.md#mistake-register) records the gap and a proposed fixture. Extraction and saved references remain unchanged.
- Added [Fill missing info](docs/EYE-002-manual-harvester.md#fill-missing-info-in-an-imported-vogue-collection) for imported Vogue collections. A second pass checks numbered slides for photo credits and model names, matches them to existing references, and previews supported show details. Approval updates selected blanks with separate evidence and checks for concurrent changes. Local verification passed typecheck, production build, 11 walker tests, 38 focused Vitest tests and 119 Vitest tests with the footwear navigation suite excluded. The full run hit a duplicate “Almond toe” link assertion in the unchanged footwear test. Public inspection confirmed D&G's slide markup and showed a subscriber screen during navigation. The scan stops at that screen and reports coverage. A live Browser Run scan and signed-in save remain open.
- Added private photo choices to the same [Fill missing info review](docs/EYE-002-manual-harvester.md#fill-missing-info-in-an-imported-vogue-collection). Checked photos use the saved image link and attach to the existing reference. The review reports details and files saved separately and leaves failed photos as links. Typecheck, the production build and 29 focused Vitest tests passed. A disposable local Supabase account saved a synthetic image and a credit on the same reference. The check verified matching owner-visible bytes, denied public access, kept the second reference intact, and replayed without a second download. All temporary test data was removed. A live D&G save remains open.
- Narrowed the [Vogue subscription screen check](docs/STANDARDS.md#mistake-register). In a fresh browser tab the D&G first slide and thumbnail grid remained visible after a subscription screen hid the slide controls. The scan now distinguishes that blocking screen from ordinary subscription copy and reports the restriction for its own browser session. Eleven walker tests and 20 focused Vitest tests passed. No live Browser Run request was made.
- Added [firstVIEW photo links](docs/EYE-002-manual-harvester.md#link-firstview-photos-to-dg-spring-2011) to the same D&G Spring 2011 review. Visually verified the Look 1 runway and detail pair. The review also accepts manual matches from the two approved galleries. Typecheck, the production build, and 29 focused Vitest tests passed. A full firstVIEW gallery scan and a signed-in archive save remain open.
- A read-only local Supabase check after a signed-in save found two firstVIEW links on Look 1 and 58 numbered D&G references with attached images. The confirmation now identifies these as source links. [ERR-14](docs/STANDARDS.md#mistake-register).

## 30 December 2026

- Added [Design and Engineering Standards](docs/STANDARDS.md), a [mistake register](docs/STANDARDS.md#mistake-register) and an AI handoff template. The project instructions now require a real-photo comparison on one prototype before expanding realistic illustrations. Rendered eight Markdown files and checked 50 internal links to and from the standards, including section targets. No application tests or archive writes. Visual judgment remains manual.

- Reworked the four worn views of F01–F09. The [anatomy study](docs/footwear-anatomy.md) records the real-foot references, two F02 outline comparisons and remaining review. Adjusted the F02 and F05 straps and beds, revealed the rear heel shaft and brought the flat three-quarter studies inside the frame. IDs, recipe data, layer order and glossary exports are unchanged.
- Checked the metadata workflow offline again. All 39 checks passed. A separate fixture replay retained decisions and evidence after reopening and added zero records on retry. No extractor changes, backfill, live acquisition or deployment. See the [verification notes](docs/DEVELOPMENT.md#december-30-offline-recheck).

## 29 December 2026

- **Show metadata reliability** · [`af3cd329`](https://github.com/sqqnsn/screenshot-exact/commit/af3cd329d1d5a6931609751cda73871ffd022a40) builds on `867cc38c`. Partial or ambiguous seasons, designer placeholders and facts from another identified Vogue show could enter a review. Conflicting evidence could pass without a choice. The review now holds those fields for correction or clearing and retains the original claims separately.
- Fixed missing partial-gallery warnings, loss of distinct numbered looks sharing a photo, stale queued selections, duplicate-insert counts and reloads that dropped fragment links or restored cleared fields from older imports. Existing references and IDs stay intact. The database schema is unchanged.
- [Offline verification](docs/DEVELOPMENT.md#metadata-reliability-check) passed for the walker, review, persistence simulation, reload and export. Native Vitest, typecheck, build, Chromium and signed-in Supabase checks remain open. No deployment, live acquisition or backfill.

- Integrated the four footwear deliverables into the atlas. Added F04–F09
  studies, seven guided comparisons, eight chapter guides and links to existing
  terms. Preserved the glossary, selection and export namespaces. Local checks
  covered 36 standalone tests, strict drawing-module compilation, all chapter
  mappings and 360 SVG variants. Full application checks and on-foot visual
  acceptance remain open. No deployment was made.

- Footwear drawing input repair (30 December UTC): pass validated, resolved plate parts to the required drawing contract; display resolution failures without fabricated defaults. Added focused drawing-input regression coverage. Broader footwear integration and visual acceptance remain open.

| Change | Evidence and limits | Revision |
| --- | --- | --- |
| Show metadata capture and review | Captures facts before slideshow navigation, offers documented/title/URL evidence and review for selected photos. Existing packages and records remain unchanged. Six offline walker tests passed after the change. Signed-in import and persistence remain open. | [`867cc38c`](https://github.com/sqqnsn/screenshot-exact/commit/867cc38c067eeb058be381bd69889c595786f483) |
| Jump to look | Adds numbered-look selector within imported runway viewing. Isolated jump/previous/persistence checks reported; narrow-screen signed-in check remains open. | [`5b626621`](https://github.com/sqqnsn/screenshot-exact/commit/5b626621336167b4eab6418f412f87d61ae28627) |
| Initial illustrated footwear studies | Three controlled studies with synchronized worn/product views and finishes. Visual validation and expansion remain open. | [`754c0b7d`](https://github.com/sqqnsn/screenshot-exact/commit/754c0b7da4b71ed8f59c147d781bac1698e6261c) |
| Archive navigation and selection | Organizes sections and checkbox selection using stable IDs, selection summaries and page/filter reset. | [`21b3b6ae`](https://github.com/sqqnsn/screenshot-exact/commit/21b3b6aec7edd4387c1fa175689c42db0996e69a) |
| EYE-008–012 piece research | Piece inventories, crop coordinates, linked views, evidence notes and outfit research. Isolated same-show pairing checks passed; signed-in save/reload needs verification. | [`0fa08605`](https://github.com/sqqnsn/screenshot-exact/commit/0fa08605e94dc091e242291ff1b1f2ff0a383eef) |
| EYE-007 research completeness | Read-only reference and gallery gap report for metadata, classification, numbering and credits. Report scope is explicit. Historical gaps remain visible. | [`727d8928`](https://github.com/sqqnsn/screenshot-exact/commit/727d89288300f1ae6fae3dcb931d54d975c81286), [`70c831c9`](https://github.com/sqqnsn/screenshot-exact/commit/70c831c994d7b4154688c8986b4c42baf5061481) |
| EYE-020 look comparison | Independent photo/look controls within an imported collection. Seven focused tests passed, with live mobile swap, exit and reopen previously recorded in the roadmap. | [`5b790d0a`](https://github.com/sqqnsn/screenshot-exact/commit/5b790d0a460556874d1ff72958aae3decebd5117) |
| Documentation | Revised README, roadmap, developer guide, changelog and project maintenance guidance. No application code, schema or archive data changed in the documentation pass. | This update |

An earlier direct Cloudflare browser check yielded 59 numbered looks from the D&G Spring 2011 gallery, with no documented photographer credit. This checked source traversal before the show-review change. No new archive import was performed in that check.

## 28 December 2026

| Change | Evidence and limits | Revision |
| --- | --- | --- |
| EXPORT-001 selected exports | Versioned JSON, CSV and Markdown for vocabulary and reference metadata. Private payloads and unchecked citation links are omitted. Return/import remains open. | [`3275fa8b`](https://github.com/sqqnsn/screenshot-exact/commit/3275fa8b9b5fd39eca507e8f6388ae79f59bec6e) |

## 27 December 2026

| Change | Evidence and limits | Revision |
| --- | --- | --- |
| Cross-page look viewer | Groups documented looks across reference pages; synthetic multi-page verification reported. Mixed manual collections still require show-aware grouping. | [`0542afc1`](https://github.com/sqqnsn/screenshot-exact/commit/0542afc1fb0f9084ca56b8a66f9814c989d72b01) |
| Overview and Collections | Signed-in imported collections and recent activity replace placeholder content in those views. | [`13cbf51f`](https://github.com/sqqnsn/screenshot-exact/commit/13cbf51f2e15045c7d0c5076a497bcb54ea6b024) |
| GLOSSARY-002 dress atlas | Independent illustrated vocabulary of 16 chapters, 209 studies and 641 variations with accessible study URLs and tags. Further source and taxonomy reconciliation remains open. | [`25fa6f6f`](https://github.com/sqqnsn/screenshot-exact/commit/25fa6f6f55f9f1f9378954194b5c5d52aef7461b) |
| GLOSSARY-001 footwear vocabulary | Versioned VESPRÉ shoe-reference snapshot and manual reference tags; stable terms and evidence notes. | [`594a39c7`](https://github.com/sqqnsn/screenshot-exact/commit/594a39c7c9f51bb4de627617857c6c4cf7f9da24) |
| LIB-001 collection browsing | Imported galleries and saved collections share private archive browsing and assignment controls. | [`2352a813`](https://github.com/sqqnsn/screenshot-exact/commit/2352a8134539eda1433e02674f92e0c2c0a88396), [`6e67f7f8`](https://github.com/sqqnsn/screenshot-exact/commit/6e67f7f8232e4f900150fcd70cd0c2625f1e276a) |
| SRC-004 Cloudflare Browser Run | Connects the shared browser walker to Cloudflare and restricts traversal to the requested runway gallery. | [`35b93c00`](https://github.com/sqqnsn/screenshot-exact/commit/35b93c0045ec30c9747da6311a913611eacfb90f), [`e916d7b3`](https://github.com/sqqnsn/screenshot-exact/commit/e916d7b39b77520ac81be6c73e19999d7a52462a) |

## 26 December 2026

| Change | Evidence and limits | Revision |
| --- | --- | --- |
| SRC-003 interactive gallery service | Shared Playwright gallery extraction, dynamic capture and reference pagination. Self-hosted/Pi setup documented. | [`19003f4f`](https://github.com/sqqnsn/screenshot-exact/commit/19003f4f97ddd647f561d07576496ebed1be291b), [`d93b4f67`](https://github.com/sqqnsn/screenshot-exact/commit/d93b4f678cae0715899e489ffe26c708f2127eb6), [`66fc2b37`](https://github.com/sqqnsn/screenshot-exact/commit/66fc2b37c87104d981266997f3a1f9bfac63b1a1) |
| Collection acquisition workflows | Improved previews, optional retention, 40 MB HTML limit, bounded image retrieval and acquisition start after source save. | [`056a8afb`](https://github.com/sqqnsn/screenshot-exact/commit/056a8afbf8e09e168536aead8ff9ca326606490e), [`65c5baec`](https://github.com/sqqnsn/screenshot-exact/commit/65c5baec76b3db10814803bdf3448dc0abf2982a), [`d6f53945`](https://github.com/sqqnsn/screenshot-exact/commit/d6f539450ab923acdd7e00b4bc0b634d65aa10b3), [`f0c9a905`](https://github.com/sqqnsn/screenshot-exact/commit/f0c9a90580848aa4424bfb51075fa693e240cc80) |
| SRC-001 and saved HTML | Vogue static retrieval and offline HTML extraction. Dynamic galleries may require the browser path. | [`148b6bcc`](https://github.com/sqqnsn/screenshot-exact/commit/148b6bcc6363592c72759027fef3a01303166181), [`e1de55c4`](https://github.com/sqqnsn/screenshot-exact/commit/e1de55c46fd2ffa268fc6d8e2e94aec8d61806ae) |
| Library v1 and look viewer | Private collection assignment/removal and first gallery viewer. Previous smoke checks covered creation, assignment, mobile link-only viewing and removal; retained-image previews remained open. | [`d535c8d0`](https://github.com/sqqnsn/screenshot-exact/commit/d535c8d0074b8bad042e1f31a0e68e61f4125cac), [`e90f0311`](https://github.com/sqqnsn/screenshot-exact/commit/e90f0311c8f1ff2107534fe2bf941bcac58a8e3e) |

## 25 December 2026

| Change | Evidence and limits | Revision |
| --- | --- | --- |
| Delete controls | Confirmed single/bulk reference deletion and controlled job/source removal. | [`cd3d060d`](https://github.com/sqqnsn/screenshot-exact/commit/cd3d060d4fe53dce68eec519221fa2fe5d2bc62e), [`ec3b38ac`](https://github.com/sqqnsn/screenshot-exact/commit/ec3b38ac635ba5735c0040cffc0d09e05346c706) |
| EYE-002 manual Harvester | Sources, jobs and private references connected to a browser-driven serial runner. Isolated runner assertions passed; unattended schedules remain deferred. | [`478133da`](https://github.com/sqqnsn/screenshot-exact/commit/478133da48afdacde3032315831ea71dbd3ccabf) |
| EYE-001 initial audit | Repository and owner-boundary hardening. See the [historical audit](docs/EYE-001-audit.md) for original checks and unresolved live verification. | [`bce311ee`](https://github.com/sqqnsn/screenshot-exact/commit/bce311eeb121de187f058e24a9eb4607b3fd4541) |
| Archive foundation | Fictional public interface, explicit setup and permission gates; Lovable Cloud enabled. Initial desktop/mobile demo verification recorded. | [`bab3f744`](https://github.com/sqqnsn/screenshot-exact/commit/bab3f744a58bc0e9a43b12e553246681ab4edad7), [`14a377ed`](https://github.com/sqqnsn/screenshot-exact/commit/14a377edf71e10afd3ebb9bf1cad864726fb3996) |
