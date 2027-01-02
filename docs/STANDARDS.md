# The Eye — Design and Engineering Standards

Use this page when starting work, reviewing a change or preparing a task for another person or AI. Read the relevant section and [mistake register](#mistake-register) before editing. [AGENTS.md](../AGENTS.md) covers repository and platform rules. The [roadmap](../roadmap.md) tracks current priorities and open work.

[Illustrations](#illustrations) · [Taxonomy](#taxonomy) · [Imports](#imports) · [Engineering](#engineering) · [Debugging regressions](#debugging-regressions) · [Mistake register](#mistake-register) · [Handoff](#handoff)

## Before starting

1. Check the working branch, revision and any concurrent changes. Find the existing implementation and relevant tests.
2. State the intended change, what must stay the same and what evidence would show success. Start with the smallest example that could expose the mistake.
3. Use existing evidence first. Avoid spending credits, repeating an import or generating a whole family of variants to answer a question one example can settle.

## Illustrations

**Prove one representative drawing before expanding the family.** Apply the [F02 method](footwear-anatomy.md#repeating-the-f02-comparison-ill-001) to new or substantially revised realistic illustrations, including garments. Existing plates retain their recorded review status.

1. **Find the reference.** Use a real photograph showing the relevant angle, posture and load. Record its source and what it establishes. Choose a separate example for an independent check. Use the previous drawing only as a baseline for changes.
2. **Match the view.** Align the subject at a common scale using visible landmarks. Compare the whole silhouette before detailing a local feature. Mark hidden edges as uncertain. Keep proportions in image space unless a reliable scale is available.
3. **Show the evidence.** Overlay the actual rendered contour on the photo. When revising, place both outlines on the same photo with the same alignment. Show the reference, overlay and revised drawing together in the private review. Keep third-party photographs out of the repository and app.
4. **Check the prototype.** Correct visible mismatches in posture, contact, overlap and proportion before polishing. Compare with the independent example and explain legitimate differences. If a relevant reference is missing, label the unresolved feature and keep the prototype provisional. Avoid propagating an unverified correction.
5. **Expand and recheck.** Hold the body, scale, camera and finish constant for like-for-like comparisons. Vary the feature being taught. Inspect the smallest and largest variants, affected views and controls. Record visual findings separately from render tests.

| Study | Check on the real subject |
| --- | --- |
| Footwear | Follow shin, ankle, heel pad, arch, ball and toe overlap. Match heel elevation. Check where straps cross and the foot contacts the bed. Leave room beyond the toes in pointed shoes. |
| Tops and dresses | Locate shoulder, bust, armhole, waist and hip. Follow seams, tension and unsupported folds. |
| Skirts | Locate waistband and hip, then compare the fall of the fabric, hem and visible leg position. |
| Movement | Match the phase of the step. Compare the supporting foot, lifted heel, joint angles and direction of fabric movement. |

**Current evidence.** F02 has side and three-quarter overlays against the two photos used to shape it. Independent review on another model and review of the other families remain open. [Anatomy tests](../src/test/footwear-anatomy.test.ts) check selected geometry and visibility relationships. They cannot establish realism, fit or comfort.

## Taxonomy

- Give independently observable features separate terms when useful together. A halter can also have a cowl. Prefer a variation or search alias for a narrow difference.
- Preserve saved IDs, source keys, evidence notes and unrelated metadata. Check links, search, selection and export after changes. Plan migration before retiring an ID.
- Keep the [footwear](GLOSSARY-001-footwear.md) and [dress](GLOSSARY-002-dresses.md) conventions distinct. Footwear plate and unit codes navigate studies. Saved shoe tags use `shoe:` IDs. A dress study such as D05.06 maps to `dress:D05.06`.
- Separate shape, material and construction. Record what is visible, cite documented claims and label interpretation. Leave unknown fibers, hidden support and unobserved details unfilled.

## Imports

- Preserve source claims, credits, rights, URLs and field origins through capture and review. Keep suggestions distinct from documented facts. A byline cannot establish the designer. Require a choice or explicit clear for conflicts.
- Confirm only selected photos. Retain rejected evidence and intentional blanks through retry and reload. Flag missing coverage. Never infer a look number from sequence position.
- For persistence changes, follow the [isolated import check](DEVELOPMENT.md#metadata-reliability-check). Compare selected IDs, decisions and provenance after reopen. Repeat the same saved source and check for zero extra records. Verify exported fields against the [export contract](EXPORT-001.md).
- Keep historical repair separate. Leave the original 131 references out of workflow tests.

## Engineering

- Preserve owner isolation, authenticated routes and private storage. Keep demo records separate. Follow the managed-file boundaries in [AGENTS.md](../AGENTS.md). Preserve published history and concurrent edits.
- Keep changes small and reviewable. For a defect, reproduce it with a targeted example, fix the cause and add a repeatable check where practical. Use the [verification matrix](DEVELOPMENT.md#verification) to select checks.
- Keep Lovable chat, paid acquisition, production changes and publishing outside routine verification. Use them only when authorized for the task. A branch sync is separate from a deployment.
- Report what changed, what ran, the environment and what remains open. Distinguish local fixtures from signed-in persistence. Update feature notes, the roadmap and [changelog](../CHANGELOG.md) when their scope changes.

## Debugging regressions

When something that worked in VESPRÉ or The Eye breaks, check our own changes first. Follow these steps before attributing the failure to an external service.

1. **Find the last working result.** Compare the same input, action and expected output. Identify the working revision or a verified earlier run. If the baseline is uncertain, say what evidence is missing.
2. **Trace what changed.** Compare the old and current paths from the user action to the result. Use `git diff <working-revision> -- <paths>` when available. Include relevant uncommitted work, new files and configuration changes. Leave the working tree intact.
3. **Check the [mistake register](#mistake-register).** Match the symptoms to prior incidents and select the relevant local prevention checks.
4. **Read the evidence already available.** Use prior test results, logs and diagnostics to find the first step where behavior diverges. Check what each count measures. Keep possible causes separate from confirmed ones.
5. **Test locally.** Run the selected checks and reproduce the failure with the smallest useful example. After a fix, run that example again and check the previously working behavior. Keep a regression test where practical. If local testing cannot settle the issue, record why.
6. **Justify any paid check.** State the unanswered question and which result would change the next decision. Use the smallest authorized check that can answer it. Record the result and stop once the question is answered. Repeat only when new evidence or a changed condition warrants it.

## Mistake register

Use the ERR numbers to cite incidents in task briefs. [Footwear review](footwear-anatomy.md) and the [metadata reliability record](DEVELOPMENT.md#metadata-reliability-check) explain the evidence and remaining gaps.

| ID | What went wrong and why | Correction | How to catch a repeat |
| --- | --- | --- | --- |
| ERR-01 | The foot still looked flat after toe edits. The inherited shin and instep had never been aligned to the whole foot. | Rebuilt the profile and oblique contour against real feet. | **Visual.** Repeat the [F02 overlay](footwear-anatomy.md) before expanding. Check the full contour and a separate subject. |
| ERR-02 | The rear sole covered the heel shaft because a later drawing pass painted over it. | Cut the heel silhouette out of distant surfaces while preserving pass order. | **Test and visual.** Check the [rear cutout](../src/test/footwear-anatomy.test.ts) and inspect worn and empty shoes from behind. |
| ERR-03 | The flat three-quarter forefoot extended below the frame after the stance change. | Raised the full view equally for worn and empty states. | **Visual.** Toggle F08 and F09 at the same scale. Inspect the sole, toe edge and shadow for clipping or jumps. |
| ERR-04 | The illustrator received incomplete inputs because the atlas omitted resolved shoe parts. | Pass the resolved recipe and surface failures explicitly. | **Test.** Exercise [drawing inputs](../src/test/footwear-drawing-input.test.ts) and [invalid ancestry](../src/test/footwear-recipe-layers.test.ts). |
| ERR-05 | Gallery navigation could lose collection-page evidence before extraction. | Capture supported facts before opening slides and carry them into review. | **Test.** Check the [walker](../services/vogue-browser/gallery.test.mjs) and [gallery adapter](../src/test/gallery-service.test.ts) with a generic slideshow title. |
| ERR-06 | Partial seasons, neighboring shows and disputed claims could influence confirmed fields. | Keep ambiguous evidence separate and require an explicit decision. | **Test.** Exercise [conflicts and unknowns](../src/test/show-metadata.test.ts) and [confirmation controls](../src/test/show-review.test.tsx). |
| ERR-07 | Filtering could leave a gallery marked complete or merge distinct numbered looks sharing a photo. | Downgrade incomplete coverage and preserve documented look identities. | **Test.** Remove one unsupported asset and retain two numbered looks using the same image in the [gallery checks](../src/test/gallery-service.test.ts). |
| ERR-08 | Reload could restore cleared guesses from legacy fallbacks. | Retain the explicit review decision and suppress stale derived labels. | **Test and live check.** Check [intentional clears](../src/test/show-metadata.test.ts), then reopen and export the same two photos in [M16](DEVELOPMENT.md#metadata-reliability-check). Signed-in verification remains open. |
| ERR-09 | A queued selection could differ from its reviewed source. A concurrent insert could also distort import counts. | Validate each queued entry before writing. Count a competing insert as a duplicate and preserve its saved evidence. | **Test.** Run the [stale queue and competing insert cases](../src/test/show-metadata.test.ts). On identical replay expect zero inserts and unchanged IDs. |
| ERR-10 | Vite served ignored local account notes, a provider token template and generated Supabase runtime configuration. Git ignore rules did not restrict HTTP file serving. | [Persistent Vite rules](../scripts/local-vite.ts) protect local files, runtime settings and backup paths. Keep sensitive material outside public directories. | **Local HTTP.** [Exercise the deny list](../src/test/local-vite.test.ts) and check the real sign-in form after a fresh start. Record statuses only. |
| ERR-11 | Local Supabase published five ports on all interfaces. Docker Desktop ignored a loopback bridge default. The app's project ID override selected a blank stack on CLI restart. | Explicitly bind each published port to 127.0.0.1. [Reuse the original containers](LOCAL-ARCHIVE.md) and refuse missing or changed bindings. | **Docker.** Check the five mappings, Windows listeners, original volumes, archive fingerprint, image bytes and sign-in across restart. |
| ERR-12 | The first D&G Spring 2011 slide displays a photographer credit that was missing in the import. The regular gallery walk reads credit attributes and can finish from thumbnails. | Match an already visible label to the exact photo. Leave other photos uncredited until their own evidence is available. See ERR-20 before changing gallery traversal. | **Test.** Check the visible credit, model, neighboring caption and unmatched photo in [collection fill](../src/test/collection-fill.test.ts) and the 59-slide [walker fixture](../services/vogue-browser/gallery.test.mjs). Live D&G acceptance remains open. |
| ERR-13 | A subscription message stopped the automatic Vogue scan before it tried a working gallery. This recurred when both buttons adopted the slide review check. | Keep the panel check out of the automatic gallery scan. Measure coverage from the photos the gallery returns. Manual capture and explicit slide review have separate controls. | **Test.** Assert zero panel checks in the [walker](../services/vogue-browser/gallery.test.mjs). Test the same message beside a working grid and an empty slideshow in [Chromium](../services/vogue-browser/browser.test.mjs). Keep the [capture checks](../src/test/collection-fill.test.ts) separate. |
| ERR-14 | The firstVIEW save message said it linked photos. The local Look 1 row contained two source URLs, while its photo viewer still showed the existing private image. | Name source links explicitly in the save result and point to where they appear on the look. | **Test.** Check the distinct messages for a saved image and a firstVIEW source link in [collection library](../src/test/collection-library.test.tsx). |
| ERR-15 | Public page imports offered source links only because image retention was restricted to the earlier supported hosts. | Offer image retention for reviewed public imports and fetch through a connection checked against private addresses. | **Test.** Exercise the import setting and public image download in [show review](../src/test/show-review.test.tsx) and [public page](../src/lib/harvester/public-page.server.test.ts). |
| ERR-16 | A pause during upload could leave an unused image and an active lease. A late pause lost committed progress. A temporary storage error could leave a permanent link-only record. | Release only the current claim, protect committed counters, clean up unused new uploads and pause on storage failures. | **[Import tests](../src/test/harvester-reliability.test.ts)** and [local replay](LOCAL-ARCHIVE.md). Interrupt before and after insert, then retry. |
| ERR-17 | Sharing a file could count a new reference as a duplicate. Repeated URLs could cause unnecessary downloads. | Count reference identity separately from file reuse. Verify a prior attachment in the same reviewed run before reusing an exact URL. | **[Import tests](../src/test/harvester-reliability.test.ts)**. Check two documented looks, one download, two records, zero duplicate references, then replay. |
| ERR-18 | Repeated loading placeholders merged distinct photos, nested figures hid look numbers and a paginated gallery appeared complete. | Preserve enclosing evidence, remove lazy fallbacks from identity checks and warn about skipped photos and further pages. | **[Coverage tests](../src/test/harvester-page-coverage.test.tsx)**. Check lazy images, nested markup and both next-link and pager markup. Confirm the primary stop reason survives saving. |
| ERR-19 | A slide counter or position marker could become a documented look number. Multiple shots of one look could be skipped together or counted as incomplete. | Count coverage by slide position and keep look labels separate. Check the active image identity and its own caption. Require a documented look and explicit role for extra angle links. | **Test.** [Gallery reader](../src/test/gallery-service.test.ts), [walker](../services/vogue-browser/gallery.test.mjs), [three-angle Chromium fixture](../services/vogue-browser/browser.test.mjs) and [public scan](../src/lib/harvester/public-review.server.test.ts) cover counters, different shots of one look, reused photos, and conflicting labels. |
| ERR-20 | A complete grid could lack labels, model names were dropped and a photo with a slide link could be skipped despite missing fields. | Keep the original grid request independent. A slide link records a visit. Check which fields still lack evidence. Pass two can fill blanks or add review choices only. | **Test.** Check [both actions](../src/test/vogue-slide-pass.test.tsx), the [62-position grid](../services/vogue-browser/gallery.test.mjs) and [local restart](LOCAL-ARCHIVE.md#repeat-the-import-checks). The grid clicks no thumbnails. Stop at slide 14, retain all 62 photos and 13 matches, then resume without repeating the grid. Reopen a saved photo with a source link but no model. |
| ERR-21 | A generic **View all** click could open Backstage or another show. Restricting the scanner to links skipped the real Collection button. | Match a button using the slideshow destinations in its own card group. Require the exact requested runway gallery. Capture newly displayed labels before following its verified link. Exclude thumbnails linked to other galleries. | **Test.** In [Chromium](../services/vogue-browser/browser.test.mjs), put Backstage and another designer first. Check the click, every resulting photo URL, an in-place expansion, an ambiguous group and a page without the requested collection. |
| ERR-22 | We investigated Vogue access before comparing our scanner with its last working behavior. That delayed finding the early stop and missed **View all** click. | Follow [Debugging regressions](#debugging-regressions) before spending credits. See ERR-13, ERR-20 and ERR-21. | **Local check.** Read **Scan details** and compare the button click and destination in the [Chromium fixture](../services/vogue-browser/browser.test.mjs). For [D&G Spring 2012](DEVELOPMENT.md#first-scan-and-extraction-report), distinguish 62 photo links from six explicit look labels. |
| ERR-23 | A slide request immediately after a successful grid returned only “unavailable”. Cloudflare returned HTTP 429 with a 20-second Retry-After before opening a browser. | Distinguish provider limits, connection failures and a visible source screen. Respect a bounded Retry-After once per batch. Never automatically retry a subscription stop. | **Test.** [Provider responses](../src/test/gallery-service.test.ts) and [timer checks](../src/test/vogue-slide-pass.test.tsx) cover a 20-second wait, cancellation on URL change, a second 429 and preservation of earlier labels. See the [live check](DEVELOPMENT.md#independent-vogue-slide-checks). |

**Maintain this register.** When a recurring mistake or meaningful defect is confirmed, append a stable ID with the symptom, cause, correction and smallest useful prevention check. Mark uncertain causes or pending fixes explicitly. Link the evidence in the relevant feature notes or dated changelog. Update an existing entry when the same issue recurs.

## Handoff

For an AI without repository access, include the applicable rules and register entries in the brief. A private link alone may be inaccessible. Exclude private media, signed URLs, credentials, personal notes and raw archive data.

- **Task and revision** — What should change, where, and from which branch and commit?
- **Preserve** — Which IDs, controls, data and behaviors must stay intact?
- **Prior mistakes** — Which entries apply and how will you prevent a repeat?
- **Regressions** — What last worked, what changed, what did local checks show and which question is still open? Include any paid checks already run and their results.
- **First example** — Which single prototype or fixture will expose the issue?
- **Evidence** — What passed, what was inspected visually and what remains open?
