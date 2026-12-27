import { describe, expect, it, vi } from "vitest";
import { newestFirst, recentActivity } from "@/lib/archive-overview";
import { normalizePrivateSection } from "@/lib/private-archive";
import { enterArchive } from "@/lib/archive-entry";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getSession } } }));

describe("Archive entry points", () => {
  it.each(["overview", "collections"] as const)(
    "routes signed-in visitors to private %s",
    async (section) => {
      getSession.mockResolvedValueOnce({ data: { session: {} }, error: null });
      await expect(enterArchive(section)).rejects.toMatchObject({
        options: { to: "/archive", search: { section, page: 0 }, replace: true },
      });
      expect(normalizePrivateSection(section)).toBe(section);
    },
  );

  it("only keeps guests on the public demo", async () => {
    getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    await expect(enterArchive("overview")).resolves.toBeUndefined();
    getSession.mockResolvedValueOnce({ data: { session: null }, error: new Error() });
    await expect(enterArchive("collections")).rejects.toThrow("session");
  });
});

describe("Private overview", () => {
  const manual = { id: "saved", title: "2026 study", at: "2026-12-18T00:00:00Z" };
  const runway = {
    id: "show",
    title: "D&G Spring 2011",
    at: "2026-12-27T00:00:00Z",
    sourceId: "source",
  };
  const job = {
    id: "job",
    source_id: "source",
    updated_at: "2026-12-27T00:01:00Z",
    status: "completed",
    acquired: 59,
    name: runway.title,
  };

  it("sorts by import date, keeps the library intact and combines manual and imported records", () => {
    const rows = [manual, runway];
    expect(newestFirst(rows, 1)).toEqual([runway]);
    expect(rows).toEqual([manual, runway]);
    expect(recentActivity(rows, [job]).map((event) => event.detail)).toEqual([
      "Import · completed · 59 references",
      "Collection added",
    ]);
  });

  it("retains the collection event when a job is deleted and never invents activity", () => {
    expect(recentActivity([runway], [])[0]).toMatchObject({ kind: "collection", entry: runway });
    expect(recentActivity([], [])).toEqual([]);
    expect(recentActivity([], [{ ...job, status: "paused", acquired: 1 }])[0]?.detail).toBe(
      "Import · paused · 1 reference",
    );
    expect(
      recentActivity(
        Array.from({ length: 9 }, (_, n) => ({ ...manual, id: String(n) })),
        [],
      ),
    ).toHaveLength(6);
  });
});
