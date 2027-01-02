import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extractPage } from "@/lib/harvester/extract-page";
import { processJob } from "@/lib/harvester/processor.server";
import { buildReviewedImport } from "@/lib/harvester/reviewed-import";

const { download, retain, release } = vi.hoisted(() => ({
  download: vi.fn(),
  retain: vi.fn(),
  release: vi.fn(),
}));
vi.mock("@/lib/harvester/download-image.server", () => ({ downloadImage: download }));
vi.mock("@/lib/harvester/images.server", () => ({
  retainImage: retain,
  releaseUnreferencedImage: release,
}));

const page = "https://example.org/runway";
type Row = Record<string, unknown>;

// Persist the snapshots between steps, including the conditional lease token check.
// Storage and the database are fixtures. No external requests or archive writes.
async function fixture(count = 1, repeatedImage = false) {
  const html = Array.from(
    { length: count },
    (_, i) =>
      `<figure data-look-number="${i + 1}"><img src="/image-${repeatedImage ? 0 : i}.jpg"></figure>`,
  ).join("");
  const source = {
    id: "source",
    user_id: "owner",
    lease_until: null as string | null,
    ...(await buildReviewedImport(
      extractPage(html, page),
      { house: "Aster", collection: "" },
      count === 1 ? [1] : [1, 3],
      true,
    )),
  };
  const initial = {
    id: "job",
    user_id: "owner",
    source_id: "source",
    status: "pending",
    candidates: null,
    cursor: 0,
    acquired: 0,
    duplicates: 0,
    skipped: 0,
    lease_token: null as string | null,
    lease_until: null as string | null,
    error: null as string | null,
  };
  const job = { ...initial };
  const records: Row[] = [];
  const insert = vi.fn((row: Row) => {
    records.push({ ...row, id: "ref-" + records.length });
    return { data: [{ id: records.at(-1)!["id"] }] as Row[], error: null as Error | null };
  });
  const client = {
    rpc(name: string, args: { p_token: string }) {
      if (name === "claim_harvester_source") {
        if (source.lease_until) return { data: false };
        source.lease_until = "active";
        return { data: true };
      }
      if (job.status !== "pending" || job.lease_token) return { data: [] };
      Object.assign(job, { status: "running", lease_token: args.p_token, lease_until: "active" });
      return { data: [structuredClone(job)] };
    },
    from(table: string) {
      const filters: Row = {};
      const match = (row: Row) =>
        Object.entries(filters).every(([key, value]) => row[key] === value);
      return {
        eq(key: string, value: string) {
          filters[key] = value;
          return this;
        },
        select() {
          return this;
        },
        single() {
          return { data: table === "harvester_sources" ? source : job };
        },
        maybeSingle() {
          return { data: table === "harvester_jobs" ? job : (records.find(match) ?? null) };
        },
        upsert(row: Row) {
          return { select: () => insert(row) };
        },
        update(values: Row) {
          if (table === "harvester_records") throw new Error("Existing records cannot change");
          return {
            eq(key: string, value: string) {
              filters[key] = value;
              return this;
            },
            then(resolve: (result: { count: number }) => void) {
              const target: Row = table === "harvester_jobs" ? job : source;
              const matches = match(target);
              if (matches) Object.assign(target, values);
              resolve({ count: matches ? 1 : 0 });
            },
          };
        },
      };
    },
  };
  const step = () => processJob(client as unknown as Parameters<typeof processJob>[0], job.id);
  await step(); // Discover the two selected photos or the one-photo fixture.
  return { step, job, source, records, insert, replay: () => Object.assign(job, initial) };
}

describe("Harvester interruption and replay", () => {
  beforeEach(() => {
    vi.stubGlobal("crypto", webcrypto);
    download.mockReset().mockResolvedValue({ ok: true });
    retain.mockReset().mockResolvedValue({ id: "new", duplicate: false });
    release.mockReset().mockResolvedValue({ status: "removed" });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reopens the selected queue, skips saved records before downloading and preserves edited fields", async () => {
    const { step, job, records, replay } = await fixture(3);
    await step();
    job.status = "paused";
    expect((await step()).done).toBe(true);
    expect(job.cursor).toBe(1);
    job.status = "pending";
    await step();
    expect(records.map((record) => record["look_number"])).toEqual([1, 3]);
    expect(records[0]).toMatchObject({
      collection: null,
      designer: null,
      raw_metadata: { show_review: { collection: "cleared" } },
    });
    Object.assign(records[0]!, {
      fashion_house: "Reviewed house",
      attribution: "Confirmed credit",
    });
    const saved = structuredClone(records);
    replay();
    await step();
    await step();
    await step();
    expect(job).toMatchObject({ status: "completed", acquired: 0, duplicates: 2, skipped: 0 });
    expect(job.error).toContain("values were kept");
    expect(records).toEqual(saved);
    expect(download).toHaveBeenCalledTimes(2);
  });

  it.each([false, true])(
    "cleans up only new files after a mid-upload pause and releases the lease (reused %s)",
    async (duplicate) => {
      const { job, step, records } = await fixture();
      retain.mockImplementationOnce(() => {
        job.status = "paused";
        return { id: "pending", duplicate };
      });
      await step();
      expect(records).toHaveLength(0);
      expect(job).toMatchObject({
        status: "paused",
        lease_token: null,
        lease_until: null,
        cursor: 0,
      });
      if (duplicate) expect(release).not.toHaveBeenCalled();
      else expect(release).toHaveBeenCalledWith(expect.anything(), "owner", "pending");
      job.status = "pending";
      await step();
      expect(job).toMatchObject({ status: "completed", cursor: 1, acquired: 1 });
    },
  );

  it("waits for an in-flight step on retry without claiming completion", async () => {
    const { step, job } = await fixture();
    Object.assign(job, { status: "pending", lease_token: "other", lease_until: "active" });
    expect(await step()).toMatchObject({ done: false });
    expect(download).not.toHaveBeenCalled();
  });

  it("keeps the committed count if Pause arrives just after the last insert", async () => {
    const { step, job, records, insert } = await fixture();
    insert.mockImplementationOnce((row) => {
      records.push({ ...row, id: "saved" });
      job.status = "paused";
      return { data: [{ id: "saved" }], error: null };
    });
    await step();
    expect(job).toMatchObject({ status: "paused", cursor: 1, acquired: 1, lease_token: null });
    job.status = "pending";
    await step();
    expect(job).toMatchObject({ status: "completed", cursor: 1, acquired: 1, duplicates: 0 });
    expect(download).toHaveBeenCalledTimes(1);
    expect(release).not.toHaveBeenCalled();
  });

  it("does not count storage reuse as a duplicate reference", async () => {
    const { step, job, records } = await fixture();
    retain.mockResolvedValueOnce({ id: "shared", duplicate: true });
    await step();
    expect(job).toMatchObject({ acquired: 1, duplicates: 0, skipped: 0 });
    expect(records[0]?.["asset_id"]).toBe("shared");
  });

  it("downloads an identical URL only once for two documented looks in the same import", async () => {
    const { step, job, records } = await fixture(3, true);
    await step();
    await step();
    expect(job).toMatchObject({ acquired: 2, duplicates: 0, skipped: 0 });
    expect(records.map((record) => [record["look_number"], record["asset_id"]])).toEqual([
      [1, "new"],
      [3, "new"],
    ]);
    expect(download).toHaveBeenCalledTimes(1);
    expect(retain).toHaveBeenCalledTimes(1);
  });

  it("does not reuse an attachment from an earlier run with the same URL", async () => {
    const { step, records, replay } = await fixture(3, true);
    await step();
    replay();
    retain.mockResolvedValueOnce({ id: "fresh", duplicate: false });
    await step();
    await step();
    await step();
    expect(records.map((record) => record["asset_id"])).toEqual(["new", "fresh"]);
    expect(download).toHaveBeenCalledTimes(2);
  });

  it("releases an unused upload if a competing insert won the reference", async () => {
    const { step, job, records, insert } = await fixture();
    insert.mockImplementationOnce((row) => {
      records.push({ ...row, id: "winner", asset_id: "other" });
      return { data: [], error: null };
    });
    await step();
    expect(job).toMatchObject({ acquired: 0, duplicates: 1, skipped: 0 });
    expect(release).toHaveBeenCalledWith(expect.anything(), "owner", "new");
    expect(records[0]?.["asset_id"]).toBe("other");
  });

  it("never releases a replacement worker’s job or source lease", async () => {
    const { job, source, step, records } = await fixture();
    retain.mockImplementationOnce(() => {
      job.lease_token = "replacement";
      source.lease_until = "newer";
      return { id: "pending", duplicate: false };
    });
    await step();
    expect(job).toMatchObject({ status: "running", lease_token: "replacement", cursor: 0 });
    expect(source.lease_until).toBe("newer");
    expect(release).toHaveBeenCalledWith(expect.anything(), "owner", "pending");
    expect(records).toHaveLength(0);
  });

  it("preserves a mid-upload cancellation and flags uncertain cleanup", async () => {
    const { job, step, records } = await fixture();
    retain.mockImplementationOnce(() => {
      job.status = "canceled";
      return { id: "pending", duplicate: false };
    });
    release.mockResolvedValueOnce({ status: "unconfirmed" });
    await step();
    expect(job).toMatchObject({ status: "canceled", lease_token: null, cursor: 0 });
    expect(job.error).toContain("cleanup");
    expect(records).toHaveLength(0);
  });

  it("pauses on a storage outage without locking an image into a link-only record", async () => {
    const { job, step, records } = await fixture();
    retain.mockRejectedValueOnce(new Error("Transient failure"));
    await step();
    expect(job).toMatchObject({ status: "paused", cursor: 0, skipped: 0, lease_token: null });
    expect(job.error).toContain("Private storage");
    expect(records).toHaveLength(0);
    job.status = "pending";
    await step();
    expect(records[0]?.["asset_id"]).toBe("new");
  });

  it("cleans up after a write error and reports an unconfirmed cleanup", async () => {
    const { job, step, records, insert } = await fixture();
    insert.mockReturnValueOnce({ data: [], error: new Error("Write failed") });
    release.mockResolvedValueOnce({ status: "unconfirmed" });
    await step();
    expect(job).toMatchObject({ status: "paused", cursor: 0, lease_token: null });
    expect(job.error).toContain("cleanup");
    expect(records).toHaveLength(0);
    expect(release).toHaveBeenCalledWith(expect.anything(), "owner", "new");
  });

  it("keeps a 404 as a link, pauses on a rate limit, and resumes at the second image", async () => {
    const { step, job, records } = await fixture(3);
    download
      .mockResolvedValueOnce({ ok: false, code: "NOT_FOUND", message: "Not found" })
      .mockResolvedValueOnce({
        ok: false,
        code: "RATE_LIMITED",
        message: "Too many requests",
        retryAfter: "60",
      });
    await step();
    await step();
    expect(job).toMatchObject({ status: "paused", acquired: 1, skipped: 1, cursor: 1 });
    expect(job.error).toContain("Retry-After: 60");
    expect(records[0]).toMatchObject({
      asset_id: null,
      raw_metadata: { image_import: { status: "link_only", code: "NOT_FOUND" } },
    });
    job.status = "pending";
    const result = await step();
    expect(job).toMatchObject({ status: "completed", cursor: 2, acquired: 2, skipped: 1 });
    expect(result.note).toContain("1 image");
    expect(records[1]).toMatchObject({ asset_id: "new", look_number: 3 });
  });
});
