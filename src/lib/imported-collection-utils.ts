const VOGUE_COLLECTION_PATH = /^\/fashion-shows\/[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9][A-Za-z0-9-]*\/?$/;
export function canonicalVogueCollectionUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0 || value.length > 4096) return null;
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  if (url.hostname.toLowerCase() !== 'www.vogue.com') return null;
  if (url.username || url.password || url.port) return null;
  if (url.search || url.hash) return null;
  if (!VOGUE_COLLECTION_PATH.test(url.pathname)) return null;
  return ('https://www.vogue.com' + url.pathname.replace(/\/$/, '')).toLowerCase();
}

export function yearFromText(value: string): number | null {
  const match = value.match(/\b(1[89]\d{2}|20\d{2})\b/);
  return match ? Number(match[1]) : null;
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

