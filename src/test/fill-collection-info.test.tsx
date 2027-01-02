import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FillCollectionInfo } from "@/components/fill-collection-info";

const { scan, save } = vi.hoisted(() => ({ scan: vi.fn(), save: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/vogue-gallery.functions", () => ({
  checkVogueSlides: vi.fn(),
  scanVogueCollectionGaps: scan,
  saveVogueCollectionGaps: save,
}));

const key = "https://example.org/spring";
const proposal = (field: string, value: string, dismissed = false) => ({
  field,
  value,
  sourceUrl: key,
  origin: "documented",
  dismissed,
});
const row = (look: number, ...changes: ReturnType<typeof proposal>[]) => ({
  id: "ref-" + look,
  title: "Look " + look,
  look,
  stamp: "fixture",
  changes,
});
const success = {
  savedFields: 0,
  savedPhotos: 0,
  savedAngleLinks: 0,
  savedFirstViewLinks: 0,
  dismissed: 0,
  savedReferences: 1,
  skippedReferences: 0,
  skippedPhotos: 0,
  issues: [],
  photoStop: null,
  cleanupUnconfirmed: false,
};

async function open(rows: ReturnType<typeof row>[], coverage = {}) {
  const receipt = { key, expiresAt: Date.now() + 60_000, rows };
  scan.mockResolvedValue({
    ok: true,
    count: 58,
    matchedPhotos: 57,
    photosFound: 60,
    photosChecked: 60,
    unmatched: [{ id: "ref-12", title: "Look 12", reason: "No matching photo found." }],
    sourceLabel: "example.org",
    pagesChecked: 3,
    warnings: [],
    receipt,
    signature: "fixture",
    ...coverage,
  });
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <FillCollectionInfo collectionKey={key} userId="reader" disabled={false} />
    </QueryClientProvider>,
  );
  expect(scan).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Fill missing info" }));
  await screen.findByText(/example\.org/);
  expect(scan).toHaveBeenCalledTimes(1);
  return receipt;
}
const check = (name: string | RegExp) => screen.getByRole("checkbox", { name });
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Save selected" }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("Whole-collection review", () => {
  it("scopes selection to the current filters, keeps other decisions and leaves photos opt-in", async () => {
    const receipt = await open([
      row(
        1,
        proposal("attribution", "Studio A"),
        proposal("model", "Model A"),
        proposal("image_file", key + "/a.jpg"),
      ),
      row(
        58,
        proposal("attribution", "Studio B"),
        proposal("model", "Model B"),
        proposal("image_file", key + "/b.jpg"),
      ),
    ]);
    expect(screen.getByText(/3 pages/)).toBeInTheDocument();
    expect(screen.getByText(/57 of 58/)).toBeInTheDocument();
    expect(screen.queryByText(/Vogue/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Credits/ }));
    fireEvent.click(check(/Select 2 details/));
    fireEvent.click(screen.getByRole("button", { name: /All/ }));
    expect(check("Photo credit Studio A")).toBeChecked();
    expect(check("Model Model A")).not.toBeChecked();
    fireEvent.change(screen.getByLabelText("Filter by look"), { target: { value: "58" } });
    expect(screen.queryByText("Studio A")).toBeNull();
    expect(check("Save photo to private storage")).not.toBeChecked();
    fireEvent.click(check("Model Model B"));
    expect(save).not.toHaveBeenCalled();
    save.mockResolvedValue({ ...success, savedFields: 3, savedReferences: 2 });
    submit();
    await screen.findByText("Saved 3 details and 0 photos.");
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]?.[0]).toEqual({
      data: {
        receipt,
        signature: "fixture",
        approved: [
          { id: "ref-1", field: "attribution" },
          { id: "ref-58", field: "attribution" },
          { id: "ref-58", field: "model" },
        ],
      },
    });
  });

  it("distinguishes two close-ups, a dismissal, a prior dismissed item and unchecked suggestions", async () => {
    const receipt = await open([
      row(
        8,
        proposal("model", "Earlier", true),
        proposal("designer", "Unselected"),
        proposal("detail_link", key + "/one.jpg"),
        proposal("detail_link", key + "/two.jpg"),
      ),
    ]);
    expect(screen.queryByRole("checkbox", { name: "Model Earlier" })).toBeNull();
    fireEvent.click(check(/Show dismissed/));
    fireEvent.click(check("Model Earlier"));
    const details = screen.getAllByRole("link", { name: /Open photo/ });
    expect(details.map((el) => el.getAttribute("href"))).toEqual([
      key + "/one.jpg",
      key + "/two.jpg",
    ]);
    const dismiss = screen.getAllByRole("button", { name: /Dismiss/ });
    fireEvent.click(dismiss.at(-2)!);
    fireEvent.click(screen.getByRole("button", { name: /Undo/ }));
    fireEvent.click(dismiss.at(-2)!);
    fireEvent.click(screen.getAllByRole("checkbox", { name: /close-up/i }).at(-1)!);
    expect(save).not.toHaveBeenCalled();
    save.mockResolvedValue({ ...success, savedFields: 1, savedAngleLinks: 1, dismissed: 1 });
    submit();
    await screen.findByText(/Saved 1 additional photo link/);
    expect(screen.getByText(/Dismissed 1 suggestion/)).toBeInTheDocument();
    expect(save.mock.calls[0]?.[0]).toEqual({
      data: {
        receipt,
        signature: "fixture",
        approved: [
          { id: "ref-8", field: "model" },
          { id: "ref-8", field: "detail_link", value: key + "/one.jpg", dismiss: true },
          { id: "ref-8", field: "detail_link", value: key + "/two.jpg" },
        ],
      },
    });
  });

  it("allows only dismissals and reports conflicts without claiming a save", async () => {
    await open([row(3, proposal("attribution", "Studio C"))]);
    fireEvent.click(screen.getByRole("button", { name: /Dismiss/ }));
    save.mockResolvedValue({
      ...success,
      savedReferences: 0,
      skippedReferences: 1,
      issues: [
        { id: "ref-3", title: "Look 3", kind: "skipped", reason: "Changed since the scan." },
      ],
    });
    submit();
    expect(await screen.findByText(/Changed since the scan/)).toBeInTheDocument();
    expect(save.mock.calls[0]?.[0].data.approved).toEqual([
      { id: "ref-3", field: "attribution", dismiss: true },
    ]);
    expect(screen.queryByText(/Dismissed 1 suggestion/)).toBeNull();
  });

  it("reports incomplete coverage even with no suggestions", async () => {
    await open([], { incomplete: true, warnings: ["A page requested sign-in."] });
    expect(screen.getByText(/scan is incomplete/i)).toBeInTheDocument();
    expect(screen.getByText(/requested sign-in/)).toBeInTheDocument();
    expect(screen.getByText(/no new suggestions/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save selected" })).toBeNull();
  });

  it("stops photo batches after a refusal and still submits the last selected credit", async () => {
    await open(
      Array.from({ length: 5 }, (_, i) =>
        row(
          i + 1,
          proposal("image_file", key + "/" + i + ".jpg"),
          proposal("attribution", "Credit " + i),
        ),
      ),
    );
    fireEvent.click(check(/Select 5 details/));
    for (const box of screen.getAllByRole("checkbox", { name: "Save photo to private storage" }))
      fireEvent.click(box);
    save
      .mockResolvedValueOnce({
        ...success,
        savedFields: 4,
        savedReferences: 4,
        skippedPhotos: 4,
        photoStop: "The site refused access.",
        issues: [{ title: "Look 1", kind: "failed", reason: "Sign in required." }],
      })
      .mockResolvedValueOnce({ ...success, savedFields: 1 });
    submit();
    await screen.findByText("Saved 5 details and 0 photos.");
    expect(screen.getByText(/5 photos stayed as links/)).toBeInTheDocument();
    expect(screen.getByText(/Look 5 · Photo requests stopped earlier/)).toBeInTheDocument();
    expect(save.mock.calls[1]?.[0].data.approved).toEqual([{ id: "ref-5", field: "attribution" }]);
  });
});
