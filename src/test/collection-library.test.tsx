import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CollectionLibrary } from "@/components/collection-library";

const { activity, imports } = vi.hoisted(() => ({ activity: vi.fn(), imports: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ Link: "a" }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/private-archive.functions", () => ({
  getArchiveActivity: activity,
  listPrivateCollections: vi.fn(),
}));
vi.mock("@/lib/library.functions", () => ({
  listImportedCollections: imports,
  listCollectionSummaries: vi.fn(),
}));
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
});
