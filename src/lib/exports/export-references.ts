export type RefRow = {
  id: string;
  source_id: string;
  title: string;
  fashion_house: string | null;
  designer: string | null;
  collection: string | null;
  season: string | null;
  sequence_kind: string;
  look_number: number | null;
  attribution: string;
  license: string;
  rights: string;
};
export type Citation = { id: string; sourceUrl: string | null; licenseUrl: string | null };
export type ExportRow = RefRow & { sourceUrl: string | null; licenseUrl: string | null };
export type RefFile = { format: 'the-eye.references'; schemaVersion: 1; records: ExportRow[] };

export function citationUrl(value: string | null): string | null {
  if (!value || !/^https?:\/\/[^/\\?#]/i.test(value) || /[\s\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.hostname && !url.username && !url.password ? value : null;
  } catch {
    return null;
  }
}

export function exportReferences(rows: readonly RefRow[], approved: readonly Citation[]): RefFile {
  const links = new Map<string, Citation | null>();
  for (const item of approved) links.set(item.id, links.has(item.id) ? null : item);
  const records = rows.map((row): ExportRow => {
    const citation = links.get(row.id);
    return {
      id: row.id,
      source_id: row.source_id,
      title: row.title,
      fashion_house: row.fashion_house,
      designer: row.designer,
      collection: row.collection,
      season: row.season,
      sequence_kind: row.sequence_kind,
      look_number: row.sequence_kind === 'documented' ? row.look_number : null,
      attribution: row.attribution,
      license: row.license,
      rights: row.rights,
      sourceUrl: citationUrl(citation?.sourceUrl ?? null),
      licenseUrl: citationUrl(citation?.licenseUrl ?? null),
    };
  }).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return { format: 'the-eye.references', schemaVersion: 1, records };
}
