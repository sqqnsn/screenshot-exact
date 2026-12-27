type ActivityJob = {
  id: string;
  source_id: string;
  updated_at: string;
  status: string;
  acquired: number;
  name: string;
};

export type CollectionEntry = {
  id: string;
  title: string;
  at: string;
  sourceId?: string;
};

export function newestFirst<T extends { at: string }>(items: T[], limit: number) {
  return [...items].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, limit);
}

// A job records the latest state of a run. Do not infer an event for every
// photograph, or lose the collection when someone clears the job history.
export function recentActivity<T extends CollectionEntry>(collections: T[], jobs: ActivityJob[]) {
  const events = jobs.map((job) => ({
    kind: "job" as const,
    id: job.id,
    title: job.name,
    at: job.updated_at,
    detail: `Import · ${job.status} · ${job.acquired} ${job.acquired === 1 ? "reference" : "references"}`,
  }));
  const sources = new Set(jobs.map((job) => job.source_id));
  const additions = collections
    .filter((entry) => !entry.sourceId || !sources.has(entry.sourceId))
    .map((entry) => ({
      kind: "collection" as const,
      id: entry.id,
      title: entry.title,
      at: entry.at,
      detail: entry.sourceId ? "Collection imported" : "Collection added",
      entry,
    }));
  return newestFirst([...events, ...additions], 6);
}
