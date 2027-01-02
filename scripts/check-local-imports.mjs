// Bundle with Bun for Node, then run only against The Eye on Docker Desktop.
// The local admin key is used solely to create and clean up randomized users.
// No live archive owner's credentials or records are needed.
import { createRequire } from "node:module";
import { createClient } from "@supabase/supabase-js";
import { JSDOM } from "jsdom";
import { randomUUID, createHash } from "node:crypto";
import { isDeepStrictEqual, parseEnv } from "node:util";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { extractPage } from "../src/lib/harvester/extract-page";
import { savedExtractionReport } from "../src/lib/harvester/extraction-report";
import { buildReviewedImport } from "../src/lib/harvester/reviewed-import";
import { addSlideLabels, slideTargets } from "../src/lib/harvester/vogue-slides";
import { processJob } from "../src/lib/harvester/processor.server";
import { exportReferences } from "../src/lib/exports/export-references";
import { writeMetadata } from "../src/lib/research-metadata.server";
import { importedCollectionKey, importedShowDetails } from "../src/lib/imported-collection-utils";
import { fetchPublicCollectionHtml } from "../src/lib/harvester/public-page.server";
import { readPublicReview } from "../src/lib/harvester/public-review.server";
import { reviewSavedSlides, scanCollection, saveCollection } from "../src/lib/collection-review.server";
import { fillApprovalSchema, readFillList, reviewedModel, signedReviewSchema } from "../src/lib/collection-fill";

const base = "http://127.0.0.1:54321";
const env = parseEnv(readFileSync(".env.local", "utf8"));
const bucket = "archive-images";
const pageUrl = "https://www.vogue.com/fashion-shows/spring-2028-ready-to-wear/aster#slide";
const mark = (ok, label) => {
  if (!ok) throw new Error(label);
};
const value = async (request, label) => {
  const { data, error } = await request;
  mark(!error, label + " failed (" + (error?.code ?? error?.status ?? "unknown") + ")");
  return data;
};
mark(env.SUPABASE_URL === base && env.VITE_SUPABASE_URL === base, "Expected local overrides");
const api = (key = env.VITE_SUPABASE_PUBLISHABLE_KEY, callback) =>
  createClient(base, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async (url, init) => {
        mark(new URL(url).origin === base, "Nonlocal Supabase URL");
        const result = await fetch(url, { ...init, redirect: "error" });
        if (callback && result.ok) await callback(new URL(url), init);
        return result;
      },
    },
  });
async function signIn({ email, password, id }, callback) {
  const c = api(undefined, callback);
  const login = await value(c.auth.signInWithPassword({ email, password }), "test sign-in");
  mark(login.user.id === id && login.user.role === "authenticated", "test identity");
  return c;
}
const one = (c, table, id) =>
  value(c.from(table).select("*").eq("id", id).single(), "read " + table);
const insert = (c, table, row) =>
  value(c.from(table).insert(row).select("id").single(), "create " + table);
const rows = (c, id) =>
  value(c.from("harvester_records").select("*").eq("source_id", id).order("look_number"), "reopen");
const control = (c, id, status) =>
  value(c.from("harvester_jobs").update({ status }).eq("id", id).select("id").single(), status);
const job = (c, source_id) => insert(c, "harvester_jobs", { source_id });
async function finish(c, id) {
  for (let i = 0; i < 8; ++i) {
    const step = await processJob(c, id);
    if (step.done) break;
    await wait((step.delay ?? 2000) + 100);
  }
  const result = await one(c, "harvester_jobs", id);
  mark(result.status === "completed", "Job did not complete (" + result.status + ")");
  return result;
}

async function checkReopen({ owner, source, task, first }) {
  const c = await signIn(owner);
  const paused = await one(c, "harvester_jobs", task);
  mark(
    paused.status === "paused" && paused.cursor === 1 && !paused.lease_token,
    "persisted pause and released lease",
  );
  await control(c, task, "pending");
  const result = await finish(c, task);
  mark(result.acquired === 2 && result.duplicates === 0, "committed progress after resume");
  const list = await rows(c, source);
  const saved = (await one(c, "harvester_sources", source)).rules.manual_html;
  mark(
    list.length === 2 &&
      list[0].id === first &&
      list[0].look_number === 1 &&
      list[1].look_number === 3,
    "selection and stable IDs",
  );
  mark(
    list.every(
      (r) =>
        r.fashion_house === "Aster" &&
        r.season === "Spring 2028" &&
        r.collection === null &&
        r.designer === null &&
        r.asset_id === null &&
        r.source_url === pageUrl &&
        r.rights === "unconfirmed" &&
        r.image_url.endsWith("/" + r.look_number + ".jpg") &&
        r.attribution === "Studio A" &&
        r.raw_metadata.extraction.model === "Model " + r.look_number &&
        r.raw_metadata.extraction.slideSource === pageUrl.split("#")[0] + "/slideshow/collection#" + r.look_number &&
        !r.raw_metadata.extraction.caption &&
        r.raw_metadata.show_evidence.season === "Fall 2028" &&
        isDeepStrictEqual(r.raw_metadata.show_review, saved.show_review),
    ),
    "fields, slide sources, model evidence, credits, rights",
  );
  const report = savedExtractionReport(list, pageUrl);
  mark(report.total === 2 && report.models === 2 && report.checked === 2 && report.credits === 2 &&
    report.looks === 2 && report.files === 0, "coverage after restart");
  console.log("PASS first import preserved model, credit and slide source after restart");
  mark(
    saved.show_review.season === "title" &&
      saved.show_review.collection === "cleared" &&
      saved.show_review.designer === "unknown",
    "decision provenance",
  );
  const key = importedCollectionKey(list[0]);
  mark(
    key === pageUrl.split("#")[0] && importedShowDetails(list, list[0], key).collection === "",
    "group identity and blank",
  );
  const found = await value(
    c
      .from("harvester_records")
      .select("*")
      .ilike("fashion_house", "Aster")
      .eq("season", "Spring 2028"),
    "search",
  );
  const exported = JSON.parse(JSON.stringify(exportReferences(found, [])));
  mark(
    exported.records.length === 2 &&
      exported.records.every(
        (r) =>
          r.collection === null &&
          r.designer === null &&
          r.fashion_house === "Aster" &&
          r.season === "Spring 2028" &&
          !r.raw_metadata,
      ),
    "JSON export",
  );
  const replay = await finish(c, (await job(c, source)).id);
  mark(
    replay.acquired === 0 &&
      replay.duplicates === 2 &&
      isDeepStrictEqual(await rows(c, source), list),
    "unchanged replay",
  );
  await writeMetadata(c, owner.id, first, list[0].raw_metadata, "fixture_note", "keep me");
  let rejected = false;
  try {
    await writeMetadata(c, owner.id, first, list[0].raw_metadata, "fixture_note", "stale");
  } catch (e) {
    rejected = e.message.includes("changed");
  }
  mark(rejected, "reject stale metadata edit");
  await value(
    c
      .from("harvester_records")
      .update({ designer: "Human correction" })
      .eq("id", first)
      .select()
      .single(),
    "manual edit",
  );
  const edited = await rows(c, source);
  const again = await finish(c, (await job(c, source)).id);
  mark(
    again.error?.includes("different show details") &&
      again.duplicates === 2 &&
      again.acquired === 0 &&
      edited[0].raw_metadata.fixture_note === "keep me" &&
      isDeepStrictEqual(await rows(c, source), edited),
    "manual corrections preserved",
  );
  console.log(
    "PASS fresh process, resume, search, export, two replays, manual edits and stale-write protection",
  );
}

async function checkAccess(c, other, owner, source, first, task) {
  const collection = await insert(c, "archive_collections", { title: "Isolated test", year: 2028 });
  await value(
    c.from("collection_references").insert({ collection_id: collection.id, reference_id: first }),
    "assignment",
  );
  for (const [table, id, field] of [
    ["archive_collections", collection.id, "id"],
    ["collection_references", first, "reference_id"],
    ["harvester_records", first, "id"],
    ["harvester_sources", source, "id"],
    ["harvester_jobs", task, "id"],
  ]) {
    const query = other.from(table);
    const label = "other account " + table;
    mark((await value(query.select(field).eq(field, id), label)).length === 0, label + " read");
    mark(
      (await value(query.delete().eq(field, id).select(field), label)).length === 0,
      label + " delete",
    );
  }
  mark(
    (
      await value(
        other.from("harvester_records").update({ title: "blocked" }).eq("id", first).select(),
        "other account edit",
      )
    ).length === 0,
    "cross-account update",
  );
  mark((await one(c, "harvester_records", first)).user_id === owner.id, "owner still has the row");
  console.log("PASS two-user isolation for collections, assignments, references, jobs and sources");
}

// Synthetic gallery, no external fetch. Confirm that a partly labeled import
// survives a fresh sign-in and can be completed only with explicit approval.
async function checkSlides(c, other, owner, observer) {
  const key = "https://www.vogue.com/fashion-shows/spring-2028-ready-to-wear/fixture";
  const grid = extractPage([1, 2].map(n =>
    '<figure class="runway"><img src="https://assets.vogue.com/photos/fixture' + n +
    '/master/w_900/photo.jpg"></figure>').join(""), key);
  const [first, second] = slideTargets(key, grid.images);
  const evidence = (target, n) => ({
    ...target, sourceUrl: key + "/slideshow/collection#" + n,
    lookNumber: n, credit: "Studio " + n, model: "Model " + n,
  });
  const partial = addSlideLabels(grid, [{ ...evidence(first, 1), model: null }]);
  const source = await insert(c, "harvester_sources",
    await buildReviewedImport({ ...partial, gallery_stop: "gallery-complete" }, {}, [1, 2], false));
  await finish(c, (await job(c, source.id)).id);
  const reopened = await signIn(owner);
  const saved = await rows(reopened, source.id);
  const report = savedExtractionReport(saved, key);
  mark(report.total === 2 && report.credits === 1 && report.models === 0 && report.checked === 1 &&
    !report.incomplete && !report.restricted, "partial slide evidence after reopening");
  const scan = () => scanCollection(reopened, owner.id, key, {}, async () => ({
    sourceLabel: "Vogue", total: 2, incomplete: false, warnings: [],
    review: { title: "", fields: [], photos: grid.images.map(photo => ({ ...photo, sourceUrl: key })) },
  }));
  const start = signedReviewSchema.parse(await scan());
  const pending = start.receipt.pendingSlides;
  mark(pending?.length === 2 && pending[0].id === second.id && pending[1].lookNumber === 1,
    "unchecked photo first, incomplete slide still eligible");
  let calls = 0;
  const read = async () => {
    calls++;
    return { labels: [evidence(second, 2)], stop: "deadline" };
  };
  for (const request of [
    () => reviewSavedSlides(other, observer.id, {}, start, key, pending, read),
    () => reviewSavedSlides(reopened, owner.id, {}, start, key, [{ ...second, id: "outside/photo.jpg" }], read),
  ]) {
    mark(await request().then(() => false, () => true), "invalid slide request must be rejected");
  }
  mark(calls === 0, "authorization before slide lookup");
  const paused = await reviewSavedSlides(reopened, owner.id, {}, start, key, pending, read);
  const next = signedReviewSchema.parse(paused.signed);
  mark(next.receipt.pendingSlides.length === 1 && next.receipt.pendingSlides[0].id === first.id,
    "partial checkpoint retains unfinished photo");
  const done = await reviewSavedSlides(reopened, owner.id, {}, next, key, next.receipt.pendingSlides,
    async () => ({ labels: [{ ...evidence(first, 1), credit: "Other studio" }], stop: null }));
  mark(isDeepStrictEqual(saved, await rows(c, source.id)), "slide review never writes");
  const approved = done.signed.receipt.rows.flatMap(row => row.changes
    .filter(({ field }) => field === "model" || field === "look_number" || field === "attribution")
    .map(({ field }) => ({ id: row.id, field })));
  mark(approved.length === 4, "only four missing fields offered");
  const result = await saveCollection(reopened, owner.id,
    fillApprovalSchema.parse({ ...done.signed, approved }), {});
  const final = await rows(await signIn(owner), source.id);
  mark(result.savedFields === 4 && final.length === 2 && final.every((row, i) =>
    row.look_number === i + 1 && row.attribution === "Studio " + (i + 1) &&
    reviewedModel(row.raw_metadata) === "Model " + (i + 1) && !row.asset_id),
    "only approved fields persisted and existing credit survived");
  mark(!(await scan()).receipt.pendingSlides?.length, "completed slides skipped");
  console.log("Verified partial slide import, signed resume, owner checks, approval and fresh sign-in");
}

async function checkFill(c, other, owner, observer) {
  const key = "https://archive.example.org/gallery?show=aster";
  const original =
    '<title>Aster collection</title><figure data-look-number="58"><img src="/front.jpg"></figure>';
  const source = await insert(
    c,
    "harvester_sources",
    await buildReviewedImport(
      extractPage(original, key),
      { house: "Aster", season: "Spring 2028" },
      [1],
      false,
    ),
  );
  await finish(c, (await job(c, source.id)).id);
  const [row] = await rows(c, source.id);
  mark(row?.look_number === 58 && row.sequence_kind === "documented", "documented test look");
  const read = async () => {
    const review = await readPublicReview(key, async (pageUrl) => ({
      ok: true,
      pageUrl,
      html:
        pageUrl === key
          ? '<meta name="designer" content="Test designer"><a rel="next" href="?show=aster&amp;page=2">Next</a>'
          : '<figure data-look-number="58" data-model="Test model" data-credit="Test photographer"><img src="/front.jpg"></figure>' +
            '<figure data-look-number="58" data-angle="detail"><img src="/seam.jpg"></figure>' +
            '<figure data-look-number="58" data-angle="detail"><img src="/button.jpg"></figure>',
    }));
    return {
      review,
      total: review.total,
      pagesChecked: review.pages,
      sourceLabel: "Fixture",
      warnings: review.warnings,
      incomplete: review.incomplete,
    };
  };
  const scan = () => scanCollection(c, owner.id, key, {}, read);
  const result = await scan();
  mark(
    result.ok && result.pagesChecked === 2 && result.matchedPhotos === 1 && !result.incomplete,
    "full collection scan",
  );
  const { receipt, signature } = result;
  const approved = [
    { id: row.id, field: "designer", dismiss: true },
    { id: row.id, field: "model" },
    { id: row.id, field: "attribution" },
    { id: row.id, field: "detail_link", value: "https://archive.example.org/seam.jpg" },
  ];
  const approval = fillApprovalSchema.parse({ receipt, signature, approved });
  const rejected = async (request) => {
    try {
      await request;
    } catch {
      return true;
    }
    return false;
  };
  mark(await rejected(saveCollection(other, observer.id, approval, {})), "owner-bound approval");
  const altered = structuredClone(approval);
  altered.receipt.rows[0].changes[0].value = "Not reviewed";
  mark(await rejected(saveCollection(c, owner.id, altered, {})), "altered receipt rejected");
  mark(
    await rejected(
      saveCollection(
        c,
        owner.id,
        {
          ...approval,
          approved: [
            {
              id: row.id,
              field: "detail_link",
              value: "https://archive.example.org/unreviewed.jpg",
            },
          ],
        },
        {},
      ),
    ),
    "unreviewed URL rejected",
  );
  const saved = await saveCollection(c, owner.id, approval, {});
  mark(
    saved.savedFields === 2 &&
      saved.savedAngleLinks === 1 &&
      saved.dismissed === 1 &&
      !saved.savedPhotos,
    "approved details and one angle only",
  );
  const savedRow = await one(c, "harvester_records", row.id);
  mark(
    savedRow.attribution === "Test photographer" &&
      reviewedModel(savedRow.raw_metadata) === "Test model" &&
      readFillList(savedRow.raw_metadata, "angles")[0]?.value === approved[3].value &&
      !savedRow.designer &&
      !savedRow.asset_id,
    "persisted review",
  );
  const stale = await saveCollection(c, owner.id, approval, {});
  mark(!stale.savedReferences && stale.issues[0]?.kind === "skipped", "stale approval skipped");
  const again = await scan();
  const fields = again.receipt.rows[0].changes;
  mark(
    fields.length === 3 &&
      fields.some((f) => f.field === "designer" && f.dismissed) &&
      fields.some((f) => f.value.endsWith("/button.jpg")) &&
      fields.some((f) => f.field === "image_file"),
    "remember review",
  );
  await saveCollection(
    c,
    owner.id,
    {
      receipt: again.receipt,
      signature: again.signature,
      approved: [{ id: row.id, field: "designer" }],
    },
    {},
  );
  const final = await one(c, "harvester_records", row.id);
  mark(
    final.designer === "Test designer" && !readFillList(final.raw_metadata, "dismissed").length,
    "reapprove hidden field",
  );
  console.log(
    "PASS two-page fixture, signed review, one of two angles, dismissal, rescan, undo and stale/other-user rejection",
  );
}

// Exercise the same UI and authenticated server functions a researcher uses.
// Only the local app and loopback Supabase are available to this empty profile.
async function checkBrowserReview(owner) {
  const { chromium } = createRequire(
    new URL("../services/vogue-browser/package.json", import.meta.url),
  )("playwright");
  const app = "http://127.0.0.1:5173";
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH }
      : {}),
  });
  let stage = "local login";
  try {
    const context = await browser.newContext({ serviceWorkers: "block", acceptDownloads: false });
    await context.route("**/*", (route) =>
      [app, base].includes(new URL(route.request().url()).origin)
        ? route.continue()
        : route.abort(),
    );
    await context.routeWebSocket("**/*", (socket) => socket.close());
    const page = await context.newPage();
    page.setDefaultTimeout(25000);
    await page.goto(app + "/auth", { waitUntil: "domcontentloaded" });
    await page.getByTestId("auth-ready").waitFor({ state: "attached" });
    await page.getByLabel("Email", { exact: true }).fill(owner.email);
    await page.getByLabel("Password", { exact: true }).fill(owner.password);
    const button = (name) => page.getByRole("button", { name, exact: true });
    await button("Sign in").click();
    await page.waitForURL(app + "/archive**");
    const open = async () => {
      stage = "opening the practice collection";
      await button("Open Local sample gallery").click();
      stage = "scanning the public practice collection";
      await button("Fill missing info").click();
      await page.getByText(/Matched 2 of 2 saved references/).waitFor();
    };
    await open();
    const photo = page.getByRole("checkbox", { name: "Save photo to private storage" });
    stage = "choosing one public practice photo";
    mark((await photo.count()) === 1 && !(await photo.isChecked()), stage);
    await photo.check();
    await button("Save selected").click();
    stage = "confirming the first save";
    await page.getByText("Saved 0 details and 1 photo.").waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload({ waitUntil: "domcontentloaded" });
    await open();
    stage = "checking mobile review after reload";
    const dialog = page.getByRole("dialog");
    mark(
      (await photo.count()) === 0 &&
        (await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)),
      stage,
    );
    console.log(
      "PASS browser sign-in, practice collection scan, private save, mobile reload and rescan",
    );
  } catch {
    // Keep client logs, generated credentials and URL parameters out of the report.
    throw new Error("Local browser review failed while " + stage);
  } finally {
    await browser.close();
  }
}

async function checkSites(c, other, owner) {
  for (const url of [
    "https://books.toscrape.com/",
    "https://webscraper.io/test-sites/e-commerce/static",
  ]) {
    const response = await fetchPublicCollectionHtml(url);
    mark(response.ok, "practice page " + response.code);
    const page = extractPage(response.html, url);
    const retain = url.includes("books.toscrape.com");
    mark(page.images.length > 0 && (!retain || page.hasNextPage), "candidates + pagination");
    const image = page.images[0];
    if (retain) mark(new URL(image.url).origin === new URL(url).origin, "sample image host");
    const review = await buildReviewedImport(
      page,
      { collection: "Local sample gallery" },
      [image.sourceOrder],
      retain,
    );
    if (page.hasNextPage) review.rules.manual_html.gallery_stop = "next-page-not-scanned";
    const source = await insert(c, "harvester_sources", review);
    const complete = await finish(c, (await job(c, source.id)).id);
    const [row] = await rows(c, source.id);
    mark(
      complete.acquired === 1 &&
        row.collection === "Local sample gallery" &&
        row.source_url === url &&
        importedCollectionKey(row) === url,
      "public import",
    );
    if (retain) {
      mark(
        row.asset_id && row.raw_metadata.gallery_stop === "next-page-not-scanned",
        "photo retained and partial scan recorded",
      );
      const asset = await one(c, "harvester_assets", row.asset_id);
      const path = asset.storage_path;
      const mine = c.storage.from(bucket),
        theirs = other.storage.from(bucket);
      const signed = await value(mine.createSignedUrl(path, 60), "sign preview");
      mark(new URL(signed.signedUrl).origin === base, "local preview");
      const preview = await fetch(signed.signedUrl, { redirect: "error" });
      mark(
        preview.ok &&
          createHash("sha256")
            .update(new Uint8Array(await preview.arrayBuffer()))
            .digest("hex") === asset.sha256,
        "signed preview bytes",
      );
      const foreign = other.from("harvester_assets");
      mark(
        !(await value(foreign.select("id").eq("id", row.asset_id), "other asset lookup")).length &&
          !(await value(foreign.delete().eq("id", row.asset_id).select("id"), "other asset delete"))
            .length,
        "asset isolation",
      );
      mark(
        (await theirs.download(path)).error && (await theirs.createSignedUrl(path, 60)).error,
        "foreign download or signing",
      );
      const removal = await theirs.remove([path]);
      mark(removal.error || removal.data?.length === 0, "foreign removal");
      mark(
        !(await fetch(mine.getPublicUrl(path).data.publicUrl, { redirect: "error" })).ok,
        "public access denied",
      );
      const replay = await finish(c, (await job(c, source.id)).id);
      mark(
        replay.duplicates === 1 &&
          replay.acquired === 0 &&
          (await mine.download(path)).data?.size === asset.byte_size,
        "private image survives replay",
      );
      console.log(
        "PASS private storage, preview checksum, replay, other account and public denials",
      );
      // Use a second book so this checks a new attachment to a link-only
      // reference. Reuse the practice page already read by this test.
      const second = page.images[1];
      mark(second && new URL(second.url).origin === new URL(url).origin, "second practice image");
      const linkOnly = await insert(
        c,
        "harvester_sources",
        await buildReviewedImport(
          page,
          { collection: "Local sample gallery" },
          [second.sourceOrder],
          false,
        ),
      );
      await finish(c, (await job(c, linkOnly.id)).id);
      const [link] = await rows(c, linkOnly.id);
      mark(!link.asset_id, "practice link before review");
      if (process.argv.includes("--browser-review")) {
        await checkBrowserReview(owner);
      } else {
        const scan = await scanCollection(c, row.user_id, url, {}, async () => {
          const review = await readPublicReview(url, async (pageUrl) => {
            mark(pageUrl === url, "only the practice page fixture");
            return response;
          });
          return {
            review,
            total: review.total,
            sourceLabel: "Practice",
            incomplete: review.incomplete,
            warnings: review.warnings,
          };
        });
        mark(
          scan.ok &&
            scan.receipt.rows.some(
              (r) =>
                r.id === link.id &&
                r.changes.some(
                  (change) => change.field === "image_file" && change.value === second.url,
                ),
            ),
          "verified public photo",
        );
        const saved = await saveCollection(
          c,
          row.user_id,
          {
            receipt: scan.receipt,
            signature: scan.signature,
            approved: [{ id: link.id, field: "image_file" }],
          },
          {},
        );
        mark(
          saved.savedPhotos === 1 && !saved.savedFields && !saved.issues.length,
          "save approved public photo",
        );
      }
      const updated = await one(c, "harvester_records", link.id);
      const replacement = await one(c, "harvester_assets", updated.asset_id);
      const bytes = await value(mine.download(replacement.storage_path), "reviewed photo");
      mark(
        createHash("sha256")
          .update(new Uint8Array(await bytes.arrayBuffer()))
          .digest("hex") === replacement.sha256 &&
          (await theirs.download(replacement.storage_path)).error,
        "reviewed photo private checksum",
      );
      console.log(
        "PASS reviewed link-only practice photo attached privately and checksum verified",
      );
    } else mark(!row.asset_id, "link-only import");
    console.log(
      "PASS",
      new URL(url).hostname,
      page.images.length,
      "candidates, one saved, retained:",
      retain,
    );
  }
}

async function main() {
  let input;
  try {
    input = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    throw new Error("Missing local test settings. Use the PowerShell TestImports action.");
  }
  if (process.argv[2] === "--reopen") return checkReopen(input);
  mark(
    input.API_URL === base &&
      input.SERVICE_ROLE_KEY &&
      [input.ANON_KEY, input.PUBLISHABLE_KEY].includes(env.VITE_SUPABASE_PUBLISHABLE_KEY),
    "CLI and local environment mismatch",
  );
  const admin = api(input.SERVICE_ROLE_KEY);
  globalThis.document = new JSDOM("").window.document;
  const users = [];
  try {
    for (let i = 0; i < 2; i++) {
      const email = "phase-test-" + randomUUID() + "@example.invalid";
      const password = randomUUID() + "a1!";
      const { user } = await value(
        admin.auth.admin.createUser({ email, password, email_confirm: true }),
        "create disposable user",
      );
      users.push({ id: user.id, email, password });
    }
    const [owner, observer] = users;
    const c = await signIn(owner);
    const other = await signIn(observer);
    const html =
      '<title>Aster Spring 2028 Ready-to-Wear Fashion Show | Vogue</title><meta name="season" content="Fall 2028">' +
      [1, 2, 3]
        .map(
          (n) =>
            '<figure data-slide-source="' + pageUrl.split("#")[0] + '/slideshow/collection#' + n +
            '" data-credit="Studio A" data-look-number="' +
            n +
            '"><img src="https://assets.vogue.com/photos/fixture/master/w_900/' +
            n +
            '.jpg"><figcaption>Model: Model ' + n + '</figcaption></figure>',
        )
        .join("");
    const sourceData = await buildReviewedImport(
      extractPage(html, pageUrl),
      { season: "Spring 2028", collection: "" },
      [1, 3],
      false,
    );
    const { id: source } = await insert(c, "harvester_sources", sourceData);
    const { id: task } = await job(c, source);
    await processJob(c, task);
    await wait(2150);
    // Deliver Pause through a second authenticated client after the real INSERT
    // commits but before the worker receives the HTTP response.
    const worker = await signIn(owner, async (url, init) => {
      if (url.pathname === "/rest/v1/harvester_records" && init?.method === "POST")
        await control(c, task, "paused");
    });
    await processJob(worker, task);
    const [record] = await rows(c, source);
    mark(record && record.look_number === 1, "first write");
    const first = record.id;
    const restart = spawnSync(process.execPath, [process.argv[1], "--reopen"], {
      windowsHide: true,
      stdio: ["pipe", "inherit", "inherit"],
      input: JSON.stringify({ owner, source, task, first }),
      timeout: 90000,
    });
    mark(restart.status === 0, "restart verification");
    await checkAccess(c, other, owner, source, first, task);
    await checkFill(c, other, owner, observer);
    await checkSlides(c, other, owner, observer);
    if (process.argv.includes("--practice-sites")) await checkSites(c, other, owner);
  } finally {
    for (const { id } of users) {
      const files = await value(admin.storage.from(bucket).list(id), "test file inventory");
      if (files.length)
        await value(
          admin.storage.from(bucket).remove(files.map((f) => id + "/" + f.name)),
          "test files cleanup",
        );
      for (const table of [
        "collection_references",
        "archive_collections",
        "harvester_jobs",
        "harvester_records",
        "harvester_assets",
        "harvester_sources",
      ]) {
        await value(admin.from(table).delete().eq("user_id", id), "test cleanup " + table);
      }
      await value(admin.auth.admin.deleteUser(id), "test user cleanup");
    }
    console.log("Removed", users.length, "temporary test accounts and fixtures");
  }
}
main().catch((e) => {
  console.error("Local import check failed:", e.message?.slice(0, 180));
  process.exitCode = 1;
});
