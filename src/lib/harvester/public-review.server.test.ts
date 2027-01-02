import { describe, expect, it, vi } from "vitest";
import { readPublicReview } from "./public-review.server";
import { proposeCollectionFill, loadFillReferences } from "../collection-fill.server";

const key = "https://archive.example.org/gallery?show=42";
const next = key + "&page=2";
const domain = new URL(key).origin;
const row = {
  id: "1",
  title: "Look 58",
  source_url: key,
  image_url: domain + "/small.jpg",
  look_number: 58,
  sequence_kind: "documented",
  attribution: "Credit not documented",
  asset_id: null,
  rights: "unconfirmed",
  designer: null,
  collection: null,
  season: null,
  fashion_house: "Aster",
  raw_metadata: { show_review: { confirmed: true, collection: "cleared" } },
};
const response = (pageUrl: string, html: string) => ({ ok: true as const, pageUrl, html });
const front =
  '<figure data-look-number="58"><img src="/small.jpg" srcset="/large.jpg 1200w">' +
  "<figcaption>Photo: Studio A | Model: Sam</figcaption></figure>";

describe("public collection review", () => {
  it("checks every page of one show, matches responsive variants, and keeps angles separate", async () => {
    const fetchPage = vi.fn(async (url: string) =>
      response(
        url,
        url === key
          ? '<meta name="designer" content="Test designer"><meta name="collection" content="Aster">' +
              '<aside><img src="/ad.jpg"></aside><img hidden src="/hidden.jpg">' +
              '<link rel="next" href="?show=42&amp;page=2">' +
              front
          : '<figure data-look-number="58" data-angle="close-up"><img src="/close.jpg"></figure>' +
              '<figure data-look-number="58" data-view="side"><img src="/side.jpg"></figure>' +
              '<figure data-look-number="57" class="detail"><img src="/other.jpg"></figure>',
      ),
    );
    const report = await readPublicReview(key, fetchPage);
    expect(fetchPage.mock.calls.map((c) => c[0])).toEqual([key, next]);
    expect(report).toMatchObject({ pages: 2, total: 4, incomplete: false });
    const result = proposeCollectionFill(
      [row, { ...row, id: "unreviewed", raw_metadata: {} }],
      key,
      report,
    );
    expect(result.matchedPhotos).toBe(1);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.changes.map((c) => [c.field, c.value, c.sourceUrl])).toEqual([
      ["designer", "Test designer", key],
      ["attribution", "Studio A", key],
      ["model", "Sam", key],
      ["image_file", row.image_url, row.image_url],
      ["detail_link", domain + "/close.jpg", next],
      ["angle_link", domain + "/side.jpg", next],
    ]);
  });

  it("cites a designer found on the second page and withholds a disputed show field", async () => {
    const report = await readPublicReview(key, async (url) =>
      response(
        url,
        url === key
          ? '<meta name="season" content="Fall 2028"><a rel="next" href="?show=42&amp;page=2">Next</a>' +
              front
          : '<meta name="season" content="Spring 2028"><meta name="designer" content="Example Designer">',
      ),
    );
    const [proposal] = proposeCollectionFill([row], key, report).rows;
    expect(proposal?.changes).toContainEqual({
      field: "designer",
      value: "Example Designer",
      origin: "documented",
      sourceUrl: next,
    });
    expect(proposal?.changes.some((c) => c.field === "season")).toBe(false);
  });

  it.each([
    "https://other.example.org/gallery?show=42&page=2",
    "?show=43&page=2",
    "?show=42&page=4",
    "?show=42&page=1",
    "?show=42&page=2&session=x",
    "http://127.0.0.1/",
  ])("stops at a questionable next link %s", async (href) => {
    const fetchPage = vi.fn(async (url: string) =>
      response(url, front + '<a rel="next" href="' + href + '">Next</a>'),
    );
    const report = await readPublicReview(key, fetchPage);
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(report).toMatchObject({ incomplete: true, pages: 1, total: 1 });
    expect(report.warnings.join(" ")).toContain("outside this collection");
  });

  it("reports an access stop without retrying it, preserving only earlier matched photos", async () => {
    const fetchPage = vi.fn(async (url: string) =>
      url === key
        ? response(
            url,
            front +
              '<ul class="pager"><li class="next"><a href="?show=42&amp;page=2">Next</a></li></ul>',
          )
        : { ok: false as const, code: "ACCESS_FORBIDDEN", message: "Sign in required." },
    );
    const report = await readPublicReview(key, fetchPage);
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(report).toMatchObject({ pages: 1, incomplete: true, accessRestricted: true });
    const other = { ...row, id: "2", image_url: domain + "/second.jpg" };
    const result = proposeCollectionFill([row, other], key, report);
    expect(result.rows.map((p) => p.id)).toEqual(["1"]);
    expect(result.unmatched[0]?.id).toBe("2");
  });

  it("never uses counters, conflicting labels, shared captions, private links or credentials as evidence", async () => {
    const report = await readPublicReview(key, async (url) =>
      response(
        url,
        '<figure aria-posinset="58"><img src="/small.jpg"><figcaption>58/58</figcaption></figure>' +
          '<figure data-look-number="2"><img data-look="3" data-model="A" src="/clash.jpg"><figcaption>Model: B</figcaption></figure>' +
          '<figure data-look-number="4"><img src="/a.jpg"><img src="/b.jpg"><figcaption>Model: Neighbor</figcaption></figure>' +
          '<img src="https://127.0.0.1/secret"><img src="/private.jpg?api_key=secret">',
      ),
    );
    expect(report.photos).toHaveLength(4);
    expect(report.photos.every((p) => p.model === null && p.lookNumber === null)).toBe(true);
    expect(report.incomplete).toBe(true);
  });

  it("skips a reused photo and ambiguous look targets", async () => {
    const report = await readPublicReview(key, async (url) =>
      response(
        url,
        front +
          front.replace("Sam", "Another") +
          '<figure data-look="58" class="detail"><img src="/detail.jpg"></figure>',
      ),
    );
    const result = proposeCollectionFill([row, { ...row, id: "2", image_url: null }], key, report);
    expect(result.rows).toHaveLength(0);
    expect(result.unmatched).toHaveLength(2);
  });

  it("loads past 200 records, leaving assigned and unconfirmed records out of the scan", async () => {
    const records = Array.from({ length: 258 }, (_, i) => ({ ...row, id: String(i) }));
    const data = [
      ...records,
      { ...row, collection_references: [{ reference_id: row.id }] },
      { ...row, raw_metadata: {} },
    ];
    const range = vi.fn(async (start: number, end: number) => ({
      data: data.slice(start, end + 1),
    }));
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      ilike: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range,
    };
    const db = { from: () => query } as unknown as Parameters<typeof loadFillReferences>[0];
    const saved = await loadFillReferences(db, "reader", key);
    expect(saved).toHaveLength(258);
    expect(range.mock.calls).toEqual([
      [0, 199],
      [200, 399],
    ]);
    expect(query.eq).toHaveBeenCalledWith("user_id", "reader");
  });
});
