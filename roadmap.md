# The Eye — development roadmap

**Private alpha · 2 January 2027**

Working branch `dev/eye-002-manual-harvester`. This is the current planning document for the private archive. Feature claims describe that branch. The [changelog](CHANGELOG.md) links to the corresponding code changes. Deployment and live verification are tracked separately.

Use the [Eye task register](docs/tasks/README.md) for individual cards, status, dependencies and proposed model choices. The register is not an execution queue; open and candidate scopes require authorization. Use the [Design and Engineering Standards](docs/STANDARDS.md) and [mistake register](docs/STANDARDS.md#mistake-register) when planning a task. Follow the [handoff template](docs/STANDARDS.md#handoff) for work passed to another model.

## Status

| Status | Meaning |
| --- | --- |
| Implemented | Code exists on the working branch. |
| Verified | A named check has passed within its stated scope. |
| Open | Work or acceptance criteria remain outstanding. |
| Later | Deferred until the core research workflow is reliable. |

## Phase I — Core research workflow

| Area | Current state | Remaining work |
| --- | --- | --- |
| Foundation and access (EYE-001) | Implemented. Owner-scoped records, authenticated routes and a fictional public demo. Local two-owner checks, loopback bindings and backup recovery passed. | Repeat browser session and privacy checks as features change. |
| Acquisition (EYE-002, SRC-001–004) | **Scan collection** checks public HTML or the Vogue runway grid. Both Vogue actions match **View all** to the requested show and check missing slide labels separately. Interrupted checks preserve the photo list. Saved HTML, browser capture, Commons and bounded import jobs remain available. | [D&G Spring 2012 on Cloudflare](docs/DEVELOPMENT.md#independent-vogue-slide-checks) retained 62 photo links, six look numbers, one credit and one model after a subscription stop. More labels, signed-in verification of this show and dynamic firstVIEW capture coverage remain open. |
| Show metadata review | Implemented first pass in [`867cc38c`](https://github.com/sqqnsn/screenshot-exact/commit/867cc38c067eeb058be381bd69889c595786f483). Follow-up in [`af3cd329`](https://github.com/sqqnsn/screenshot-exact/commit/af3cd329d1d5a6931609751cda73871ffd022a40) requires explicit conflict decisions, retains supporting evidence, checks resumed selections and preserves reviewed blanks on reload. Offline verification below. | [Local M16 API checks](docs/DEVELOPMENT.md#local-import-and-recovery-checks) passed. Browser, mobile and real fashion gallery validation remain open. Existing data repair is deferred. |
| Library (LIB-001) | Implemented. Private collections, assignment/removal, imported collection grouping, live overview and paginated references. Manual collection creation, assignment, mobile link-only gallery and removal previously passed. | Signed-in retained-image checks, same-number collision across shows in mixed manual collections, imported index/paging limits. |
| Look viewer and comparison (EYE-020) | Implemented. Cross-page grouping, photo controls, side-by-side imported comparison and jump-to-look. Seven focused comparison tests and prior mobile swap/exit/reopen passed; jump selector has isolated verification. | Integrated signed-in validation including incomplete/unnumbered records and narrow screens. |
| Research review (EYE-007) | **Fill missing info** covers imported Vogue and reviewed public collections. A single review offers missing show and photo details, opt-in private files and labeled extra angles. Dismissals persist. D&G Spring 2011 also accepts manual firstVIEW links. | Local two-account checks passed for a two-page fixture and a private practice photo saved in the browser, including a mobile-width rescan. Verify a live D&G scan and the selected results in the browser when authorized. Catalog-wide firstVIEW outfit matching remains open. |
| Piece inventory (EYE-008–012) | Implemented. Per-reference piece records, normalized crops, linked photos, identity evidence and Worn with research. Isolated same-show matching checks passed. | Exercise real signed-in saves, concurrent edits, reload, deleted media and same-number/different-show rejection. |
| Vocabulary and plates (GLOSSARY-001/002) | Implemented. Versioned footwear terms, dress atlas of 16 chapters and 209 studies with 641 illustrated variants. Nine footwear studies share four poses. | Reconcile external research and visual feedback. Verify rendered footwear plates and maintain stable IDs. Expand coverage incrementally. |
| Exchange (EXPORT-001) | Implemented first version of selected vocabulary and reference metadata exports in JSON, CSV and Markdown. | Signed-in export smoke check, validated return/import workflow with conflict review, and backup/restore design. |
| Navigation and usability | Implemented. Archive sections, recent activity, selection summaries and page/filter clearing. | Regression checks for mobile and cross-view selection as features grow. |

## Next priorities

### P0 — Make acquisition trustworthy

1. Repeat the [local import checks](docs/LOCAL-ARCHIVE.md#repeat-the-import-checks) after acquisition changes. Finish browser validation with a hard reload, search, review of conflicts and blanks, and mobile preview.
2. Verify the current authorized gallery service separately. Check partial coverage warnings, photo credits, private storage and same-source replay. Keep the original 131 references outside this exercise.
3. Investigate further failures with small reproducible fixtures. Different saved sources retain separate reference identities even if they share an asset.

**Acceptance gate:** a selected show can be reviewed, imported into an isolated archive, reopened and found by its confirmed metadata. Unknown fields remain unknown. Unselected images and unrelated shows are excluded. No existing collection is rewritten as part of the extraction work.

### P1 — Verify the complete research loop

1. Extend the local two-account API checks to browser sessions, including switching users and checking previews after a hard reload.
2. Test the path from a saved collection to look comparison, piece creation, photo linking, tagging, research review and selected export.
3. Address mixed-show look grouping ([REF-001](docs/tasks/cards/r101-ref-001.md)) and collection/index limits. Confirm no cross-show or cross-owner associations are introduced. The REF-001 draft is not dispatched.
4. Establish the [PERF-001](docs/tasks/cards/r100-perf-001-audit.md) cold/warm performance baseline from measured isolated-browser evidence before changing caching or query patterns.
5. Make real gaps visible when review or acquisition is incomplete and preserve the source evidence.

### P2 — Expand useful research capabilities

- Design versioned, reviewable exchange imports for externally prepared taxonomy work. Validate stable IDs, source links, changes, conflicts and deletions before saving.
- Prepare the evidence-aware classification rulebook and synthetic tests (D02/D06), audit existing taxonomy criteria (A08), then define schema (A09), evaluate vision models (A10), and design review (A11) before testing a small authorized sample (A12). Prefer capped Venice API evaluation as a proposal; keep deterministic search/filing and human review separate. See [classification plan](docs/tasks/CLASSIFICATION.md). No model calls, provider integration, schema changes or paid pilot are authorized by this plan.
- Reconcile the dress and footwear vocabularies with approved research, one coherent study at a time. Extend footwear plates and develop other garment taxonomies after review.
- Evaluate image rights, source coverage, acquisition reliability and operating costs before adding additional adapters.
- Consider saved crops, research notes, favorites and persistent boards according to actual use. Piece crops and evidence notes already exist. The public demo and future durable boards are separate.

## Later

- Unattended or scheduled acquisition, background workers and production-scale queues. The current runner is browser-driven.
- Broader automatic image interpretation and classification, only after vocabulary and evidence rules are mature.
- Portable disaster recovery, historical data repair and wider indexing once the new-record workflow is dependable. Local Windows backup and isolated restore are available now.
- Public distribution or a licensed public-media catalog. Resolve access, rights, retention, attribution and privacy separately.

## Verification record

- **2 January 2027** · P165 scoped the footwear navigation assertion in [1642e2e](https://github.com/sqqnsn/screenshot-exact/commit/1642e2e63102a5fcae180fbd9be43607ba701e7c). User-supplied local results show 2/2 focused tests and 202/202 full tests across 28 files passing. The user subsequently confirmed typecheck and `git diff --check` passed in Windows Command Prompt. P165 is closed. The whitespace check covered the local working-tree diff.

- **1 January 2027** · [Local verification](docs/DEVELOPMENT.md#local-import-and-recovery-checks) passed for isolated restore, restart, two-account separation, interrupted imports, fresh-process reopen, search, replay, corrections, JSON export and two public practice pages. Test users and files were removed. Typecheck and build passed. The prior full run had one footwear navigation assertion failure.

- [`af3cd329`](https://github.com/sqqnsn/screenshot-exact/commit/af3cd329d1d5a6931609751cda73871ffd022a40) passed eight Node gallery tests. A temporary Node harness passed 31 focused TypeScript cases, two React form scenarios and five SQLite checks using a simulated Supabase client. The checks covered conflicting and missing fields, incomplete galleries, two selected photos out of three, replay, a competing insert, reload and JSON export. [Scope and gaps](docs/DEVELOPMENT.md#metadata-reliability-check). No live import or archive changes.

- Earlier live library smoke check covered assignments, removal and mobile link-only viewing. It did not exercise retained-image previews.
- Earlier EYE-020 checks covered seven focused comparison tests and live look 12 to 45, swap, mobile, exit and reopening.
- Earlier direct Cloudflare browser retrieval returned 59 numbered looks from the D&G Spring 2011 gallery; photographer credits were absent. This was a source retrieval check before the latest metadata review commit, without acquiring or modifying archive records.
- Six offline gallery tests passed on [`867cc38c`](https://github.com/sqqnsn/screenshot-exact/commit/867cc38c067eeb058be381bd69889c595786f483), including capture of show facts before slideshow navigation. This docs pass did not run an application build, live reimport or database tests.

See [developer guide](docs/DEVELOPMENT.md#verification) for the repeatable check matrix. Update this roadmap when a feature lands, a check changes the evidence, or the user changes priorities. Keep dated changes in [CHANGELOG.md](CHANGELOG.md).

## Reviewed footwear integration · 30 December 2026

- Implemented: shared validated recipes and resolution, drawing layers and F04–F09 geometry, seven lessons, eight chapter guides, focused tests and documentation. Full application checks and on-foot visual acceptance remain open.
- Preserve the 233 terms, 145 legacy studies, 37 legacy plates, dress taxonomy, existing selection and export behavior. No data writes or deployment.
- An earlier platform build passed after the drawing-input repair for F01–F03. The later additions still need a full application build.
- [On-foot study](docs/footwear-anatomy.md) covers the four poses and cameras. F02 side and three-quarter outlines were compared with photographs. Independent references for the other families and signed-in visual acceptance remain open.
- [Offline checks](docs/DEVELOPMENT.md#december-30-offline-recheck) passed for 360 drawing combinations, 36 standalone cases, 18 focused footwear cases and 39 metadata cases. The local import replay preserved confirmed fields and intentional clears on reload. Signed-in M16, native Vitest, full typecheck and build remain open.
