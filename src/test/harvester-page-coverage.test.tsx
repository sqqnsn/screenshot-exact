import { webcrypto } from "node:crypto";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HarvesterHtmlImport } from "@/components/harvester-html-import";
import { extractPage } from "@/lib/harvester/extract-page";
import { packageAdapter } from "@/lib/harvester/package.server";
import type { SourceInput } from "@/lib/harvester/contracts";

vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
const { scan, walk } = vi.hoisted(() => ({ scan: vi.fn(), walk: vi.fn() }));
vi.mock("@/lib/vogue-import.functions", () => ({ importCollectionPage: scan }));
vi.mock("@/lib/vogue-gallery.functions", () => ({ importVogueGallery: walk, checkVogueSlides: vi.fn() }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

// Synthetic HTML only. These labels identify the source patterns under test.
const firstView = "https://www.firstview.com/collection_images.php?id=25486";
const editorial = "https://editorial.example.org/runway/";
const vogue = "https://www.vogue.com/fashion-shows/spring-2028-ready-to-wear/aster";

describe("gallery extraction across public and saved pages", () => {
  it("keeps distinct unnumbered photos with a shared lazy loading fallback", () => {
    const { images } = extractPage(
      `
      <img src="/loading.gif" data-src="/a.jpg" data-credit="Studio A">
      <img src="/loading.gif" data-src="/b.jpg" data-credit="Studio B">
      <img src="/loading.gif" data-src="/a.jpg">
    `,
      firstView,
    );
    expect(images).toMatchObject([
      {
        url: "https://www.firstview.com/a.jpg",
        credit: "Studio A",
        occurrences: [1, 3],
        lookNumber: null,
      },
      {
        url: "https://www.firstview.com/b.jpg",
        credit: "Studio B",
        occurrences: [2],
        lookNumber: null,
      },
    ]);
  });

  it("keeps documented look identities outside nested figures even when the same photo repeats", () => {
    const { images } = extractPage(
      `
      <article data-look="12" data-credit="Studio"><figure><img src="runway.jpg"></figure></article>
      <article data-look-number="24"><figure data-credit="Archive"><img src="runway.jpg"></figure></article>
    `,
      editorial,
    );
    expect(images).toMatchObject([
      { url: editorial + "runway.jpg", lookNumber: 12, credit: "Studio" },
      { url: editorial + "runway.jpg", lookNumber: 24, credit: "Archive" },
    ]);
  });

  it("still combines a thumbnail and its ordinary responsive image without lazy placeholders", () => {
    const page = extractPage(
      '<img src="thumb.jpg"><img src="thumb.jpg" srcset="full.jpg 1024w">',
      editorial,
    );
    expect(page.images).toMatchObject([
      { url: editorial + "full.jpg", occurrences: [1, 2], width: 1024 },
    ]);
    expect(page).toMatchObject({ hasNextPage: false, skippedImages: 0, truncated: false });
  });

  it("rejects credentialed saved page and photo links without discarding safe image variants", () => {
    expect(() => extractPage('<img src="/a.jpg">', editorial + "?session=fixture")).toThrow(
      /public HTTPS/,
    );
    const page = extractPage(
      `<img src="preview.jpg" srcset="full.jpg?password=fixture 900w">
      <img data-src="/b.jpg?session=fixture"><img src="/c.jpg#access_token=fixture">`,
      editorial,
    );
    expect(page.images).toMatchObject([{ url: editorial + "preview.jpg" }]);
    expect(JSON.stringify(page)).not.toContain("fixture");
  });
});

describe("import review coverage", () => {
  it("recognizes a page list even when the next link has no rel attribute", () => {
    const pager = (state: string) =>
      '<ul class="pager"><li class="next ' + state + '"><a href="page-2.html">next</a></li></ul>';
    expect(extractPage(pager(""), "https://books.toscrape.com/").hasNextPage).toBe(true);
    expect(extractPage(pager("disabled"), "https://books.toscrape.com/").hasNextPage).toBe(false);
  });

  it("reports a next page and missing URLs, saves the reviewed subset and never follows the next link", async () => {
    vi.stubGlobal("crypto", webcrypto);
    const save = vi.fn(async (_source: SourceInput) => {});
    scan.mockResolvedValueOnce({
      ok: true,
      pageUrl: editorial,
      html: `
      <link rel="next" href="?page=2"><nav><img src="/logo.png"></nav>
      <figure data-look="4"><img src="a.jpg"></figure>
      <figure data-look="5"><img src="/placeholder.jpg"></figure>
      <figure data-look="6"><img src="b.jpg"></figure>`,
    });
    render(<HarvesterHtmlImport disabled={false} onSave={save} />);
    fireEvent.change(screen.getByLabelText("Collection URL"), { target: { value: editorial } });
    fireEvent.click(screen.getByRole("button", { name: "Scan collection" }));
    const notice = await screen.findByRole("status");
    expect(notice).toHaveTextContent(/next page/i);
    expect(notice).toHaveTextContent(/skipped 1 image/i);
    fireEvent.click(screen.getByText("Review or change selected images"));
    fireEvent.click(screen.getByLabelText(/Look 6 · runway/));
    fireEvent.change(screen.getByLabelText("Designer"), { target: { value: "A. Green" } });
    fireEvent.click(screen.getByText("Text options"));
    fireEvent.click(screen.getByLabelText("Include page captions and short excerpts"));
    fireEvent.click(screen.getByRole("button", { name: "Confirm details & import 1" }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(scan).toHaveBeenCalledExactlyOnceWith({ data: { pageUrl: editorial } });
    expect(walk).not.toHaveBeenCalled();
    const source = save.mock.calls[0]![0];
    expect(source.rules.manual_html?.gallery_stop).toBe("next-page-not-scanned");
    expect(await packageAdapter.discover(source)).toMatchObject([
      {
        source_url: editorial,
        look_number: 4,
        designer: "A. Green",
        rights: "unconfirmed",
        raw_metadata: { gallery_stop: "next-page-not-scanned" },
      },
    ]);
  });

  it("explains a partial Vogue result even when the walker supplied no warnings", async () => {
    walk.mockResolvedValueOnce({
      ok: true,
      pageUrl: vogue,
      html: '<figure data-look="2"><img src="/image.jpg"></figure>',
      stoppedBecause: "navigation-ended",
      slidesRead: 1,
      warnings: [],
      diagnostics: {},
    });
    render(<HarvesterHtmlImport disabled={false} onSave={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Collection URL"), { target: { value: vogue } });
    fireEvent.click(screen.getByRole("button", { name: "Scan collection" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/may be incomplete/i);
    expect(screen.getByRole("button", { name: "Confirm details & import 1" })).toBeEnabled();
  });

  it("downgrades a complete walk when local extraction has to omit a photo", async () => {
    vi.stubGlobal("crypto", webcrypto);
    const save = vi.fn(async (_source: SourceInput) => {});
    walk.mockResolvedValueOnce({
      ok: true,
      pageUrl: vogue,
      html: '<img src="/visible.jpg"><img src="/other.jpg?session=fixture">',
      stoppedBecause: "gallery-complete",
      slidesRead: 2,
      warnings: [],
      diagnostics: {},
    });
    render(<HarvesterHtmlImport disabled={false} onSave={save} />);
    fireEvent.change(screen.getByLabelText("Collection URL"), { target: { value: vogue } });
    fireEvent.click(screen.getByRole("button", { name: "Scan collection" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/skipped 1 image/i);
    fireEvent.click(screen.getByRole("button", { name: "Confirm details & import 1" }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(save.mock.calls[0]![0].rules.manual_html?.gallery_stop).toBe("photos-omitted");
    expect(JSON.stringify(save.mock.calls[0]![0])).not.toContain("fixture");
  });

  it("shows a partial label report and keeps confirmation separate from one scan", async () => {
    const save = vi.fn();
    const slide = vogue + "/slideshow/collection#1";
    walk.mockResolvedValueOnce({
      ok: true,
      pageUrl: vogue,
      slidesRead: 1,
      warnings: [],
      diagnostics: {},
      stoppedBecause: "access-restricted",
      html:
        '<figure class="runway" data-slide-source="' +
        slide +
        '" data-credit="Studio A" data-model="Lee">' +
        '<img src="https://assets.vogue.com/photos/fixture/a.jpg"></figure>' +
        '<figure class="runway"><img src="https://assets.vogue.com/photos/fixture/b.jpg"></figure>',
    });
    render(<HarvesterHtmlImport disabled={false} onSave={save} />);
    fireEvent.change(screen.getByLabelText("Collection URL"), { target: { value: vogue } });
    fireEvent.click(screen.getByRole("button", { name: "Scan collection" }));
    const report = await screen.findByRole("region", { name: "Extraction report" });
    expect(report).toHaveTextContent("2 photos in preview");
    expect(report).toHaveTextContent("Source slides linked for 1 of 2");
    expect(report).toHaveTextContent("subscription screen");
    expect(report).toHaveTextContent(/Look numbers\s*0 \/ 2/);
    expect(report).toHaveTextContent(/Photo credits\s*1 \/ 2/);
    expect(report).toHaveTextContent(/Model names\s*1 \/ 2/);
    fireEvent.click(screen.getByText("Review or change selected images"));
    expect(screen.getByText("Model · Lee")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Source slide" })).toHaveAttribute("href", slide);
    expect(walk).toHaveBeenCalledOnce();
    expect(scan).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
});
