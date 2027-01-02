import { hasUrlCredentials } from './harvester/public-url';
const VOGUE_COLLECTION_PATH = /^\/fashion-shows\/[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9][A-Za-z0-9-]*\/?$/;
export function canonicalVogueCollectionUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0 || value.length > 4096) return null;
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  if (url.hostname.toLowerCase() !== 'www.vogue.com') return null;
  if (hasUrlCredentials(url) || url.port) return null;
  // Saved HTML may identify a particular slide. Keep the fragment on the
  // source record, but use the same show identity as the retrieval paths.
  if (url.search) return null;
  if (!VOGUE_COLLECTION_PATH.test(url.pathname)) return null;
  return ('https://www.vogue.com' + url.pathname.replace(/\/$/, '')).toLowerCase();
}

export function importedCollectionUrl(value: string) {
  const vogue = canonicalVogueCollectionUrl(value);
  if (vogue) return vogue;
  if (value.length > 4096) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.port || hasUrlCredentials(url)) return null;
    url.hash = '';
    return url.href;
  } catch { return null; }
}

export function importedCollectionKey(row: { source_url: string; raw_metadata: unknown }) {
  const vogue = canonicalVogueCollectionUrl(row.source_url);
  if (vogue) return vogue;
  const raw = row.raw_metadata;
  const review = raw && typeof raw === 'object' && 'show_review' in raw ? raw.show_review : null;
  return review && typeof review === 'object' && 'confirmed' in review && review.confirmed === true
    ? importedCollectionUrl(row.source_url) : null;
}

export function yearFromText(value: string): number | null {
  const match = value.match(/\b(1[89]\d{2}|20\d{2})\b/);
  return match ? Number(match[1]) : null;
}

type ShowRecord = {
  fashion_house: string | null; collection: string | null; season: string | null;
  title: string; raw_metadata: unknown;
};

// The library scan is newest first. A reviewed show is one decision, including
// its blanks. Only legacy summaries need the older per-field and URL fallbacks.
export function importedShowDetails(records: ShowRecord[], cover: ShowRecord, key: string) {
  const latest = records[0]!;
  const raw = latest.raw_metadata;
  const review = raw && typeof raw === 'object' && 'show_review' in raw ? raw.show_review : null;
  const reviewed = review && typeof review === 'object' && 'confirmed' in review && review.confirmed === true;
  const pick = (field: 'fashion_house' | 'collection' | 'season') =>
    (reviewed ? latest[field] : records.find(record => record[field])?.[field]) ?? '';
  const season = pick('season');
  const title = (reviewed ? latest : cover).title
    .replace(/\s*·\s*(?:Look|Image candidate)\s+\d+$/i, '')
    .replace(/\s*\|\s*Vogue\s*$/i, '').trim();
  return { house: pick('fashion_house'), collection: pick('collection'), season, title,
    year: yearFromText(season) ?? (reviewed ? null : yearFromText(key)) };
}

type OrderedRecord = { id: string; sequence_kind: string; look_number: number | null; created_at: string; raw_metadata: unknown };

function sourceOrder(record: OrderedRecord): number | null {
  const metadata = record.raw_metadata;
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null;
  const extraction = (metadata as Record<string, unknown>)['extraction'];
  if (!extraction || typeof extraction !== 'object' || Array.isArray(extraction)) return null;
  const value = (extraction as Record<string, unknown>)['sourceOrder'];
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

export function runwayCompare(a: OrderedRecord, b: OrderedRecord): number {
  const aDocumented = a.sequence_kind === 'documented' && typeof a.look_number === 'number';
  const bDocumented = b.sequence_kind === 'documented' && typeof b.look_number === 'number';
  if (aDocumented && bDocumented) {
    const difference = (a.look_number as number) - (b.look_number as number);
    if (difference !== 0) return difference;
  } else if (aDocumented !== bDocumented) {
    return aDocumented ? -1 : 1;
  }
  const bySourceOrder = (sourceOrder(a) ?? Number.MAX_SAFE_INTEGER) - (sourceOrder(b) ?? Number.MAX_SAFE_INTEGER);
  if (bySourceOrder !== 0) return bySourceOrder;
  const byCreated = a.created_at.localeCompare(b.created_at);
  return byCreated !== 0 ? byCreated : a.id.localeCompare(b.id);
}

