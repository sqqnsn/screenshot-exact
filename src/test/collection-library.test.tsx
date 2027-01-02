import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CollectionLibrary, ImportedCollectionGallery } from "@/components/collection-library";
import { dgLookOneLinks } from "@/lib/firstview-links";

const { activity, imports, references, scan, save } = vi.hoisted(() => ({
  activity: vi.fn(), imports: vi.fn(), references: vi.fn(), scan: vi.fn(), save: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({ Link: "a" }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/private-archive.functions", () => ({
  getArchiveActivity: activity,
  listPrivateCollections: vi.fn(),
}));
vi.mock("@/lib/library.functions", () => ({
  listImportedCollections: imports,
  listCollectionSummaries: vi.fn(),
  listImportedCollectionReferences: references,
}));
vi.mock("@/lib/vogue-gallery.functions", () => ({ scanVogueCollectionGaps: scan, saveVogueCollectionGaps: save, checkVogueSlides: vi.fn() }));
vi.mock("@/components/harvester-workspace", () => ({ ReferenceCard: vi.fn() }));

function show(overview: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const open = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <CollectionLibrary
        overview={overview}
        userId="reader"
        collections={[]}
        total={0}
        page={0}
        onPage={vi.fn()}
        onOpen={open}
      />
    </QueryClientProvider>,
  );
  return open;
}

const showSummary = {
  key: "https://www.vogue.com/fashion-shows/spring-2011-ready-to-wear/d-g",
  collection: "D&G Spring 2011",
  title: "D&G Spring 2011 Ready-to-Wear",
  house: "D&G",
  season: "Spring 2011",
  year: 2011,
  referenceCount: 59,
  imageCount: 58,
  latestSourceId: "vogue",
  importedAt: "2026-12-27T00:00:00Z",
  coverPreviewUrl: "https://example.com/signed-cover",
};
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Signed-in archive views", () => {
  it.each([true, false])(
    "opens unassigned imports with no manual rows (overview=%s)",
    async (overview) => {
      imports.mockResolvedValue({ summaries: [showSummary], truncated: false });
      activity.mockResolvedValue({ references: 59, withImages: 58, jobs: [] });
      const open = show(overview);
      await screen.findByRole("button", { name: "Open D&G Spring 2011" });
      expect(screen.getByText("58 saved as images · 1 link only")).toBeInTheDocument();
      expect(screen.getByRole("img")).toHaveAttribute("src", showSummary.coverPreviewUrl);
      expect(screen.queryByText("No collections yet")).toBeNull();
      if (overview) {
        expect(await screen.findByText("Collection imported")).toBeInTheDocument();
        expect(screen.getByText("58")).toBeInTheDocument();
      } else {
        expect(activity).not.toHaveBeenCalled();
        const search = screen.getByRole("searchbox");
        fireEvent.change(search, { target: { value: "couture" } });
        expect(screen.getByText("No matches")).toBeInTheDocument();
        fireEvent.change(search, { target: { value: "d&g" } });
      }
      fireEvent.click(screen.getByRole("button", { name: "Open D&G Spring 2011" }));
      expect(open).toHaveBeenCalledWith({ kind: "imported", summary: showSummary });
    },
  );

  it("distinguishes unavailable data from an empty account", async () => {
    imports.mockRejectedValueOnce(new Error("Unavailable"));
    show(false);
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be refreshed");
    expect(screen.queryByText("No collections yet")).toBeNull();
    imports.mockResolvedValueOnce({ summaries: [], truncated: false });
    fireEvent.click(screen.getByText("Retry"));
    expect(await screen.findByText("No collections yet")).toBeInTheDocument();
  });

  it('saves selected details, photos and firstVIEW links from the same collection review', async () => {
    references.mockResolvedValue({ records: [], count: 58, truncated: false,
      report: {total:58, files:54, looks:58, numbered:58, credits:0, models:0, designers:0, checked:0, vogue:true} });
    const receipt = { key: showSummary.key, expiresAt: Date.now() + 60_000,
      firstViewLooks: [{ id: 'saved-look', look: 1, title: 'Look 1', stamp: 'fixture' }], rows: [{
      id: 'saved-look', title: 'Look 1', stamp: 'fixture', changes: [
        { field: 'attribution', value: 'First photographer', sourceUrl: showSummary.key, origin: 'documented' },
        { field: 'model', value: 'First model', sourceUrl: showSummary.key, origin: 'documented' },
        { field: 'image_file', value: 'https://assets.vogue.com/photos/a/master/a.jpg',
          sourceUrl: 'https://assets.vogue.com/photos/a/master/a.jpg', origin: 'documented' },
      ],
    }] };
    scan.mockResolvedValue({ ok: true, count: 58, matchedPhotos: 57, photosFound: 59, photosChecked: 58,
      incomplete: true, warnings: [], receipt, signature: 'fixture' });
    save.mockResolvedValue({ savedFields: 1, savedPhotos: 1, savedFirstViewLinks: 1, savedReferences: 1, skippedReferences: 0,
      skippedPhotos: 0, photoStop: null, cleanupUnconfirmed: false });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}>
      <ImportedCollectionGallery collectionKey={showSummary.key} summary={showSummary}
        userId="reader" backLabel="Back" onBack={vi.fn()} />
    </QueryClientProvider>);
    await screen.findByText('58 references');
    expect(screen.getByRole('region', { name: 'Extraction report' })).toHaveTextContent('54 / 58');
    expect(scan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Fill missing info' }));
    const credit = await screen.findByRole('checkbox', { name: 'Photo credit First photographer' });
    const photo = screen.getByRole('checkbox', { name: 'Save photo to private storage' });
    expect(scan).toHaveBeenCalledTimes(1);
    expect(scan.mock.calls[0]?.[0]).toEqual({ data: { key: showSummary.key } });
    expect(save).not.toHaveBeenCalled();
    expect(credit).not.toBeChecked();
    expect(photo).not.toBeChecked();
    fireEvent.click(credit);
    fireEvent.click(photo);
    fireEvent.click(screen.getByText('Match more firstVIEW photos'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Look numbers and firstVIEW links' }), {
      target: { value: `1 ${dgLookOneLinks[1]}` },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save selected' }));
    expect(await screen.findByText('Saved 1 detail and 1 photo.')).toBeInTheDocument();
    expect(screen.getByText(/Saved 1 firstVIEW source link/)).toBeInTheDocument();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]?.[0]).toEqual({ data: {
      receipt, signature: 'fixture', approved: [{ id: 'saved-look', field: 'attribution' }, { id: 'saved-look', field: 'image_file' }],
      firstViewMatches: [{ look: 1, url: dgLookOneLinks[1] }],
    } });
  });
});
