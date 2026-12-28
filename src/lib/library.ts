export const REFERENCE_PAGE_SIZE = 50;

export async function loadAllReferencePages<T>(
  count: number,
  loadPage: (page: number) => Promise<{ records: T[] }>,
) {
  const records: T[] = [];
  for (let page = 0; page * REFERENCE_PAGE_SIZE < count; page += 1) {
    const result = await loadPage(page);
    records.push(...result.records);
    if (result.records.length === 0) break;
  }
  return records;
}

export function documentedLook(record: { sequence_kind: string; look_number: number | null }) {
  return record.sequence_kind === 'documented' ? record.look_number : null;
}
export function retainedPreview(record: { rights: string; asset_id: string | null; preview_url: string | null }) {
  return record.asset_id ? record.preview_url : null;
}

export function groupDocumentedLooks<T extends { id: string; sequence_kind: string; look_number: number | null }>(records: T[]) {
  const groups = new Map<number, T[]>();
  for (const record of records) {
    const look = documentedLook(record);
    if (look === null) continue;
    groups.set(look, [...(groups.get(look) ?? []), record]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([look, records]) => ({ look, records }));
}
