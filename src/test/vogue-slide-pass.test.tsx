import { webcrypto } from "node:crypto";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { HarvesterHtmlImport } from "@/components/harvester-html-import";
import { FillCollectionInfo } from "@/components/fill-collection-info";
import type { SlideTarget } from "@/lib/harvester/vogue-slides";

const { grid, scan, check, save } = vi.hoisted(() => ({
  grid: vi.fn(),
  scan: vi.fn(),
  check: vi.fn(),
  save: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/vogue-import.functions", () => ({ importCollectionPage: vi.fn() }));
vi.mock("@/lib/vogue-gallery.functions", () => ({
  importVogueGallery: grid,
  scanVogueCollectionGaps: scan,
  checkVogueSlides: check,
  saveVogueCollectionGaps: save,
}));

const page = "https://www.vogue.com/fashion-shows/spring-2012-ready-to-wear/d-g";
const sourceUrl = page + "/slideshow/collection";
const ids = Array.from({ length: 62 }, (_, i) => String(i + 1));
const targets = ids.map((id) => ({
  id: id + "/photo.jpg",
  lookNumber: Number(id) <= 6 ? Number(id) : null,
}));
const label = (target: SlideTarget) => {
  const n = Number(target.id.split("/")[0]);
  return {
    ...target,
    sourceUrl: sourceUrl + "#" + n,
    model: "Model " + n,
    credit: "Photo " + n,
    lookNumber: n,
  };
};
const complete = ({ data }: { data: { targets: SlideTarget[] } }) =>
  Promise.resolve({ labels: data.targets.map(label), stop: null, signed: null });

function delayed() {
  let finish!: (value: unknown) => void;
  const promise = new Promise((resolve) => {
    finish = resolve;
  });
  check.mockReturnValueOnce(promise);
  return finish;
}
async function preview(stop = "gallery-complete", firstModel = false) {
  vi.stubGlobal("crypto", webcrypto);
  grid.mockResolvedValue({
    ok: true,
    pageUrl: page,
    slidesRead: 1,
    stoppedBecause: stop,
    warnings: [],
    diagnostics: { viewAllSelector: "runway-view-all-button", nextSelector: null },
    html:
      "<title>D&amp;G Spring 2012 Ready-to-Wear Fashion Show | Vogue</title>" +
      ids
        .map(
          (id) =>
            '<figure class="runway"' +
            (Number(id) <= 6 ? ' data-look-number="' + id + '"' : "") +
            (id === "1" ? ' data-credit="Original"' : "") +
            (firstModel && id === "1"
              ? ' data-model="Grid model" data-slide-source="' + sourceUrl + '#1"'
              : "") +
            '><img src="https://assets.vogue.com/photos/' +
            id +
            '/w_900/photo.jpg"></figure>',
        )
        .join(""),
  });
  render(<HarvesterHtmlImport onSave={save} disabled={false} />);
  fireEvent.change(screen.getByLabelText("Collection URL"), { target: { value: page } });
  fireEvent.click(screen.getByText("Scan collection"));
  await screen.findByText("62 candidates found · 62 selected");
}
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

const busy = { labels: [], stop: "rate-limited", retryAfterSeconds: 20, signed: null };
it("keeps the 62-photo preview distinct from the 61 missing labels after a cooldown and a subscriber screen", async () => {
  const finish = delayed();
  check.mockResolvedValueOnce({ labels: [], stop: "access-restricted", signed: null });
  await preview("gallery-complete", true);
  vi.useFakeTimers();
  await act(async () => finish(busy));
  await act(() => vi.advanceTimersByTimeAsync(21000));
  await act(() => vi.advanceTimersByTimeAsync(60000));
  expect(
    screen.getByText(
      /62 photos in preview. Slides checked · 0 of 61 with missing info. Vogue limited access/,
    ),
  ).toBeInTheDocument();
  expect(screen.getByText("6 / 62")).toBeInTheDocument();
  expect(screen.getByText("Model · Grid model")).toBeInTheDocument();
  expect(screen.getByText("Photo · Original")).toBeInTheDocument();
  expect(screen.getByText("Confirm details & import 62")).toBeEnabled();
  expect(check).toHaveBeenCalledTimes(2);
  expect(grid).toHaveBeenCalledOnce();
});

it("waits out one explicit provider cooldown per batch without replaying the grid", async () => {
  const finish = delayed();
  check.mockImplementationOnce(complete).mockResolvedValue(busy);
  await preview();
  vi.useFakeTimers();
  await act(async () => finish(busy));
  expect(screen.getByText(/Retrying automatically/)).toBeInTheDocument();
  expect(screen.getByText("Confirm details & import 62")).toBeEnabled();
  await act(() => vi.advanceTimersByTimeAsync(20000));
  expect(check).toHaveBeenCalledOnce();
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(check.mock.calls[1]![0].data.targets).toEqual(targets.slice(0, 25));
  expect(check.mock.calls[2]![0].data.targets).toEqual(targets.slice(25, 50));
  await act(() => vi.advanceTimersByTimeAsync(21000));
  await act(() => vi.advanceTimersByTimeAsync(60000));
  expect(check).toHaveBeenCalledTimes(4);
  expect(grid).toHaveBeenCalledOnce();
  expect(screen.getByText(/Slides checked · 25 of 62/)).toBeInTheDocument();
  expect(screen.getByText("Resume slide checks")).toBeEnabled();
});

it("cancels a scheduled retry when the URL changes", async () => {
  const finish = delayed();
  await preview();
  vi.useFakeTimers();
  await act(async () => finish(busy));
  fireEvent.change(screen.getByLabelText("Collection URL"), {
    target: { value: page.replace("2012", "2011") },
  });
  await act(() => vi.advanceTimersByTimeAsync(60000));
  expect(check).toHaveBeenCalledOnce();
  expect(screen.queryByText(/Retrying automatically/)).toBeNull();
  expect(screen.queryByText(/candidates found/)).toBeNull();
});

it("keeps the grid, edits and choices at a wall, then resumes at 14 without another grid request", async () => {
  const finish = delayed();
  check.mockImplementation(complete);
  await preview();
  expect(check.mock.calls[0]![0].data).toEqual({ pageUrl: page, targets: targets.slice(0, 25) });
  expect(screen.getByText("6 / 62")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Designer"), { target: { value: "M. River" } });
  fireEvent.click(screen.getByText("Review or change selected images"));
  fireEvent.click(screen.getByLabelText(/Look 6 · runway/));
  finish({ labels: targets.slice(0, 13).map(label), stop: "access-restricted", signed: null });
  await screen.findByText(/Slides checked · 13 of 62/);
  expect(check).toHaveBeenCalledTimes(1);
  expect(screen.getByText("62 candidates found · 61 selected")).toBeInTheDocument();
  expect(screen.getByText("Photo · Original")).toBeInTheDocument();
  expect(screen.getByText("Model · Model 13")).toBeInTheDocument();
  expect(screen.getByText("Confirm details & import 61")).toBeEnabled();
  fireEvent.click(screen.getByText("Text options"));
  fireEvent.click(screen.getByLabelText("Include page captions and short excerpts"));
  expect(screen.getByText("Model · Model 13")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Resume slide checks"));
  await screen.findByText(/Slides checked · 62 of 62 with missing info/);
  expect(check.mock.calls.slice(1).flatMap(([call]) => call.data.targets)).toEqual(
    targets.slice(13),
  );
  expect(grid).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText("Designer")).toHaveValue("M. River");
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Confirm details & import 61"));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  const { package_records: records, manual_html: show } = save.mock.calls[0]![0].rules;
  expect(show.gallery_stop).toBe("gallery-complete");
  expect(
    records.map((r: { extraction: { sourceOrder: number } }) => r.extraction.sourceOrder),
  ).toEqual(ids.map(Number).filter((n) => n !== 6));
  expect(records[0].attribution).toBe("Original");
  expect(records.at(-1)).toMatchObject({
    designer: "M. River",
    look_number: 62,
    attribution: "Photo 62",
    extraction: { model: "Model 62", slideSource: sourceUrl + "#62" },
  });
});

it("can import all photos with earlier labels after a later batch fails", async () => {
  check.mockImplementationOnce(complete).mockRejectedValueOnce(new Error("connection lost"));
  await preview();
  await screen.findByText(/Slides checked · 25 of 62/);
  fireEvent.click(screen.getByText("Confirm details & import 62"));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  const { package_records: records, manual_html: show } = save.mock.calls[0]![0].rules;
  expect(records).toHaveLength(62);
  expect(show.gallery_stop).toBe("gallery-complete");
  expect(records[24].extraction.model).toBe("Model 25");
  expect(records[25].look_number).toBeUndefined();
  expect(records[25].extraction.model).toBeUndefined();
});

it("can import immediately and ignores late evidence", async () => {
  const finish = delayed();
  await preview();
  fireEvent.click(screen.getByText("Confirm details & import 62"));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(check.mock.calls[0]![0].signal.aborted).toBe(true);
  await act(async () => finish({ labels: [label(targets[0]!)], stop: "deadline" }));
  expect(save.mock.calls[0]![0].rules.package_records[0].extraction.model).toBeUndefined();
  expect(screen.queryByText(/Slides checked/)).toBeNull();
  expect(check).toHaveBeenCalledOnce();
});

it("does not start a slide request after a restricted first scan", async () => {
  await preview("access-restricted");
  expect(check).not.toHaveBeenCalled();
});

it("keeps signed grid choices, resumes only missing photos on reopen and saves only checked fields", async () => {
  const credit = { field: "attribution", value: "Studio A", sourceUrl: page, origin: "documented" };
  const model = { field: "model", value: "Model 1", sourceUrl, origin: "documented" };
  const row = { id: "ref", title: "Photo", stamp: "unchanged", look: null, changes: [credit] };
  const receipt = {
    key: page,
    rows: [row],
    expiresAt: Date.now() + 60000,
    pendingSlides: targets.slice(0, 2),
  };
  const first = { receipt, signature: "first" };
  const second = {
    receipt: {
      ...receipt,
      rows: [{ ...row, changes: [credit, model] }],
      pendingSlides: targets.slice(1, 2),
    },
    signature: "second",
  };
  const last = { receipt: { ...second.receipt, pendingSlides: [] }, signature: "last" };
  scan.mockResolvedValue({
    ok: true,
    count: 2,
    matchedPhotos: 2,
    photosFound: 2,
    photosChecked: 2,
    sourceLabel: "Vogue",
    warnings: [],
    ...first,
  });
  const finish = delayed();
  check.mockResolvedValueOnce({ labels: [label(targets[1]!)], signed: last, stop: null });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FillCollectionInfo collectionKey={page} userId="reader" disabled={false} />
    </QueryClientProvider>,
  );
  const open = () => fireEvent.click(screen.getByRole("button", { name: "Fill missing info" }));
  open();
  fireEvent.click(await screen.findByRole("checkbox", { name: "Photo credit Studio A" }));
  expect(check.mock.calls[0]![0].data.signed).toEqual(first);
  finish({ labels: [label(targets[0]!)], signed: second, stop: "deadline" });
  await screen.findByText(/Slides checked · 1 of 2/);
  fireEvent.keyDown(document, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  open();
  await screen.findByText(/Slides checked · 2 of 2 with missing info/);
  expect(scan).toHaveBeenCalledOnce();
  expect(check.mock.calls[1]![0].data).toEqual({
    signed: second,
    pageUrl: page,
    targets: targets.slice(1, 2),
  });
  expect(screen.getByRole("checkbox", { name: "Photo credit Studio A" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Model Model 1" })).not.toBeChecked();
  expect(save).not.toHaveBeenCalled();
  save.mockResolvedValue({ issues: [], savedReferences: 1, savedFields: 1 });
  fireEvent.click(screen.getByText("Save selected"));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith({
      data: { ...last, approved: [{ id: "ref", field: "attribution" }] },
    }),
  );
});
