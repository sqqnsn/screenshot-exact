import { GALLERY_CAPTURE_BOOKMARKLET } from "@/lib/harvester/vogue-capture";
import type { Json } from "@/integrations/supabase/types";
import { webcrypto } from "node:crypto";
import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExtractionReport } from "@/components/extraction-report";
import { extractPage } from "@/lib/harvester/extract-page";
import { retrieveVogueGallery } from "@/lib/harvester/gallery-service.server";
import { readPublicReview } from "@/lib/harvester/public-review.server";
import { candidateForStep, packageAdapter } from "@/lib/harvester/package.server";
import { buildReviewedImport } from "@/lib/harvester/reviewed-import";
import { savedExtractionReport } from "@/lib/harvester/extraction-report";
import { proposeCollectionFill } from "@/lib/collection-fill.server";
import { referenceModel, fillEvidenceKey } from "@/lib/collection-fill";
import { readLandingLooks } from "../../services/vogue-browser/gallery.mjs";

const url = "https://www.vogue.com/fashion-shows/spring-2012-ready-to-wear/d-g";
const gallery = url + "/slideshow/collection";
const asset = (n: number) => "https://assets.vogue.com/photos/id" + n + "/master/w_1080/file.jpg";
const env = {
  VOGUE_GALLERY_SERVICE_URL: "https://fixture.example.org",
  VOGUE_GALLERY_SERVICE_TOKEN: "fixture",
};
afterEach(() => vi.unstubAllGlobals());

describe("first scan and fill", () => {
  it("uses one browser call and carries only exact slide evidence through confirmation and resume", async () => {
    vi.stubGlobal("crypto", webcrypto);
    const images = Array.from({ length: 62 }, (_, i) => ({
      url: asset(i + 1),
      lookNumber: i + 1,
      lookDocumented: i === 0,
    }));
    const one = {
      url: asset(1),
      lookNumber: 1,
      sourceUrl: gallery + "#1",
      model: "A & B",
      credit: 'Test "studio"',
    };
    const request = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        ok: true,
        pageUrl: url,
        title: "D&G Spring 2012 Ready-to-Wear Fashion Show | Vogue",
        fields: [["designer", "Domenico Dolce & Stefano Gabbana"]],
        slidesRead: 1,
        images,
        stoppedBecause: "access-restricted",
        photoDetails: [
          one,
          { ...one, url: asset(2), lookNumber: 2, sourceUrl: gallery + "#2", model: null },
          { ...one, url: asset(3), lookNumber: 3, sourceUrl: gallery.replace("d-g", "other") },
          { ...one, url: asset(4), lookNumber: 5 },
          { ...one, url: asset(6), lookNumber: 6, sourceUrl: gallery + "?token=bad" },
        ],
      }),
    );
    const reply = await retrieveVogueGallery(url, env, request);
    expect(request).toHaveBeenCalledOnce();
    expect(JSON.parse(String(request.mock.calls[0]?.[1]?.body))).toEqual({
      pageUrl: url,
    });
    if (!reply.ok) throw Error(reply.message);
    expect(reply.review).toMatchObject({ total: 62, checked: 2 });
    const page = extractPage(reply.html, url);
    expect(page.images).toHaveLength(62);
    expect(page.images[0]).toMatchObject({
      model: one.model,
      credit: one.credit,
      slideSource: one.sourceUrl,
      lookNumber: 1,
    });
    expect(page.images[1]).toMatchObject({ lookNumber: null, credit: one.credit, model: null });
    expect(
      page.images.slice(2).every((p) => !p.model && !p.credit && !p.slideSource && !p.lookNumber),
    ).toBe(true);
    const reviewed = { ...page, gallery_stop: reply.stoppedBecause };
    const source = await buildReviewedImport(reviewed, {}, [1, 2, 62], false);
    const queue = await packageAdapter.discover(source);
    const first = candidateForStep(source, queue, 0)!;
    expect(first).toMatchObject({
      look_number: 1,
      rights: "unconfirmed",
      designer: "Domenico Dolce & Stefano Gabbana",
      attribution: one.credit,
      raw_metadata: {
        gallery_stop: "access-restricted",
        extraction: { model: one.model, slideSource: one.sourceUrl },
      },
    });
    expect(queue[1]?.look_number).toBeNull();
    expect(referenceModel(first.raw_metadata)).toBe(one.model);
    expect(
      referenceModel({
        ...first.raw_metadata,
        [fillEvidenceKey]: { model: { value: "Reviewed model" } },
      }),
    ).toBe("Reviewed model");
    const edited = structuredClone(source);
    edited.rules.package_records![0]!.extraction!.model = "Changed";
    expect(() => candidateForStep(edited, queue, 0)).toThrow(/no longer matches/i);
    const saved = queue.map((r, i) => ({
      ...r,
      raw_metadata: r.raw_metadata as NonNullable<Json>,
      id: String(i),
      sequence_kind: r.look_number ? "documented" : "unknown",
      asset_id: "a" + i,
    }));
    const report = savedExtractionReport(saved, url);
    expect(report).toMatchObject({
      total: 3,
      files: 3,
      looks: 1,
      numbered: 1,
      models: 1,
      credits: 2,
      designers: 3,
      checked: 2,
      restricted: true,
    });
    expect(
      proposeCollectionFill(saved, url, { ...reply.review!, accessRestricted: true }).rows,
    ).toEqual([]);
  });

  it("uses the original grid for all 62 preview images and all saved matches without a slide review", async () => {
    const images = Array.from({ length: 62 }, (_, i) => ({
      url: asset(i + 1),
      lookNumber: i + 1,
      lookDocumented: i === 0,
      credit: i === 61 ? "Grid photographer" : null,
      model: i === 61 ? "Grid model" : null,
    }));
    const request = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        ok: true,
        pageUrl: url,
        stoppedBecause: "gallery-complete",
        slidesRead: 1,
        images,
      }),
    );
    const result = await retrieveVogueGallery(url, env, request);
    expect(request).toHaveBeenCalledOnce();
    expect(JSON.parse(String(request.mock.calls[0]?.[1]?.body))).toEqual({ pageUrl: url });
    if (!result.ok) throw Error(result.message);
    expect(result.stoppedBecause).toBe("gallery-complete");
    expect(result.warnings).toEqual([]);
    expect(result.review.checked).toBe(0);
    const page = extractPage(result.html, url);
    expect(page.images).toHaveLength(62);
    expect(page.images[61]).toMatchObject({
      lookNumber: null,
      credit: "Grid photographer",
      model: "Grid model",
    });
    expect(page.images[61]?.slideSource).toBeUndefined();
    const saved = images.map((img, i) => ({
      id: String(i + 1),
      title: "Saved photo",
      source_url: url,
      image_url: img.url.replace("w_1080", "w_300"),
      look_number: null,
      sequence_kind: "unknown",
      asset_id: "saved",
      rights: "unconfirmed",
      raw_metadata: {},
      designer: null,
      collection: "D&G Spring 2012",
      fashion_house: "D&G",
      season: "Spring 2012",
      attribution: "Credit not documented",
    }));
    const fill = proposeCollectionFill(saved, url, result.review);
    expect(fill.matchedPhotos).toBe(62);
    expect(fill.unmatched).toHaveLength(0);
    expect(fill.rows.find((row) => row.id === "62")?.changes.map((change) => change.field)).toEqual(
      ["attribution", "model"],
    );
    expect(
      fill.rows
        .filter((row) => row.changes.some((change) => change.field === "look_number"))
        .map((row) => row.id),
    ).toEqual(["1"]);
  });

  it("keeps the show designer separate from the review author and reads explicit labels on the correct cards", () => {
    const html =
      '<main><header data-testid="BundleHeader"><div class="BundleHeaderHedDekBlock-x">' +
      '<h1 data-testid="bundle-header">D&amp;G</h1><p class="BundleHeaderDekText-x">By A &amp; B</p>' +
      '<p class="BylinesWrapper">By Writer</p></div></header><p class="BundleHeaderDekText-x">By Someone else</p>' +
      '<a href="' +
      gallery +
      '#4"><figure><img src="' +
      asset(1) +
      '"><span>04</span><figcaption>Look 3</figcaption></figure></a>' +
      '<a href="' +
      gallery +
      '#2"><img src="' +
      asset(2) +
      '" alt="Image may contain a model">02</a>' +
      '<a href="' +
      gallery.replace("d-g", "other") +
      '"><img src="' +
      asset(3) +
      '">Look 3</a></main>';
    const root = document.createElement("template");
    root.innerHTML = html;
    expect(readLandingLooks(gallery, root.content)).toEqual([{ src: asset(1), lookNumber: 3 }]);
    expect(extractPage(html, url).suggestions.designer).toEqual({
      origin: "documented",
      value: "A & B",
      alternatives: [],
    });
    expect(extractPage(html, "https://example.org").suggestions.designer.value).toBe("");
  });

  it("shares single-photo caption and attribute rules with a public rescan while leaving prose opt-in", async () => {
    const pageUrl = "https://archive.example.org/spring";
    const html =
      '<figure><img src="/a.jpg"><figcaption>Look 7<br>Photo: Studio | Model: Lee | Unrelated text</figcaption></figure>' +
      '<figure data-model-name="A" data-photographer="Studio B"><img src="/b.jpg" alt="unrelated"><figcaption>Model: B</figcaption></figure>' +
      '<figure><img src="/c.jpg"><img src="/d.jpg"><figcaption>Model: Neither</figcaption></figure>' +
      '<figure><img src="/e.jpg"><figcaption hidden>Model: Hidden</figcaption></figure>';
    const page = extractPage(html, pageUrl);
    const rescan = await readPublicReview(pageUrl, async () => ({ ok: true, pageUrl, html }));
    const labels = ({
      credit,
      model,
      lookNumber,
    }: (typeof page.images)[number] | (typeof rescan.photos)[number]) => ({
      credit,
      model,
      lookNumber,
    });
    expect(page.images.map(labels)).toEqual(rescan.photos.map(labels));
    expect(page.images[0]).toMatchObject({
      credit: "Studio",
      model: "Lee",
      lookNumber: 7,
      caption: null,
    });
    expect(page.images[1]?.credit).toBe("Studio B");
    expect(page.images.slice(1).every((p) => !p.model && !p.alt && !p.caption)).toBe(true);
    expect(extractPage(html, pageUrl, true).images[0]?.caption).toContain("Unrelated text");
  });

  it("does not attribute a completed grid to a slide check or count placeholders as evidence on legacy imports", () => {
    const rows = Array.from({ length: 62 }, (_, i) => ({
      source_url: url,
      raw_metadata: { gallery_stop: "gallery-complete" },
      asset_id: "id" + i,
      look_number: null,
      sequence_kind: "unknown",
      designer: null,
      attribution: "Credit not documented",
    }));
    const report = savedExtractionReport(rows, url);
    expect(report).toMatchObject({
      total: 62,
      files: 62,
      credits: 0,
      models: 0,
      numbered: 0,
      looks: 0,
      checked: 0,
      restricted: false,
    });
    render(<ExtractionReport report={report} />);
    const panel = within(screen.getByRole("region", { name: "Extraction report" }));
    expect(panel.getByText("62 saved references")).toBeInTheDocument();
    expect(panel.getByText("62 / 62")).toBeInTheDocument();
    expect(panel.getByText(/no individual slide checks/i)).toBeInTheDocument();
    expect(panel.queryByText(/subscription screen/i)).toBeNull();
  });

  it("captures the active label on the visible photo and pauses when a wall appears", async () => {
    const visible = vi
      .spyOn(Element.prototype, "getClientRects")
      .mockReturnValue({ length: 1 } as DOMRectList);
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const create = vi.fn(() => "blob:fixture");
    class CaptureUrl extends URL {
      static override createObjectURL = create;
      static override revokeObjectURL = vi.fn();
    }
    const main = document.createElement("main");
    main.innerHTML =
      '<div class="RunwayGalleryGridWrapper-test">' +
      '<div data-testid="ImageCollectionListItem" class="active"><img src="' +
      asset(1) +
      '"></div>' +
      '<div class="ImageInfoLook">Look 9</div><p class="ImageInfoModel">Model: Lee</p>' +
      '<p class="ImageInfoPhotoCredit">Photo: Studio</p>' +
      '<div data-testid="expanded-filmstrip"><span class="ImageInfoLook">Look 43</span></div></div>';
    document.body.append(main);
    try {
      const text = decodeURIComponent(GALLERY_CAPTURE_BOOKMARKLET.slice("javascript:".length));
      // Run only the repository bookmark in a synthetic document with a local download stub.
      const capture = new Function("location", "URL", text);
      capture(new URL(gallery + "#7"), CaptureUrl);
      const panel = document.getElementById("the-eye-capture")!;
      expect(panel.textContent).toContain("1 new photos");
      main.insertAdjacentHTML(
        "beforeend",
        '<dialog open><p>Vogue Runway is exclusive to subscribers</p></dialog><img src="' +
          asset(2) +
          '">',
      );
      panel.querySelector("button")!.click();
      expect(panel.textContent).toContain("Capture paused");
      expect(create).toHaveBeenCalledOnce();
      const file = vi.mocked(create).mock.calls[0] as unknown as [Blob];
      const html = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(file[0]);
      });
      const result = extractPage(html, url);
      expect(result.images).toHaveLength(1);
      expect(result.images[0]).toMatchObject({
        model: "Lee",
        credit: "Studio",
        lookNumber: 9,
        slideSource: gallery + "#7",
      });
    } finally {
      document.querySelector<HTMLButtonElement>("#the-eye-capture button:last-child")?.click();
      main.remove();
      visible.mockRestore();
      click.mockRestore();
    }
  });
});
