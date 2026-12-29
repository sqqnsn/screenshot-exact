import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { glossaryTermById } from './footwear-glossary';
import { webLink } from './harvester/manual-runner';
import { writeMetadata } from './research-metadata.server';
import { applyPieceChange, inventoryKey, isMetadata, knownLook, readPieces, sameLook,
  type Change, type IndexItem, type PiecePhoto, type Study } from './pieces';

type Client = SupabaseClient<Database>;
type Caption = {
  title: string; fashion_house: string | null; designer: string | null;
  collection: string | null; season: string | null;
};
function caption(row: Caption) {
  return [...new Set([row.fashion_house || row.designer, row.collection, row.season].filter(Boolean))].join(' · ') || row.title;
}
const columns = 'id,title,source_url,fashion_house,designer,collection,season,sequence_kind,look_number,attribution,license,license_url,rights,asset_id,raw_metadata,harvester_assets(storage_path)';

export async function loadStudy(client: Client, userId: string, id: string): Promise<Study> {
  const { data: main, error } = await client.from('harvester_records').select(columns)
    .eq('user_id', userId).eq('id', id).maybeSingle();
  if (!main || error) throw new Error('This reference is no longer available.');
  const look = knownLook(main);
  const records = [main];
  if (look) {
    // Gallery pages and assignment to a manual collection never determine identity.
    for (let from = 0; ; from += 50) {
      const result = await client.from('harvester_records').select(columns).eq('user_id', userId)
        .eq('sequence_kind', 'documented').eq('look_number', look.number).ilike('source_url', look.show + '%')
        .order('id').range(from, from + 49);
      if (result.error) throw new Error('Could not load all the photographs for this look.');
      for (const row of result.data) {
        if (sameLook(main, row) && !records.some(r => r.id === row.id)) records.push(row);
      }
      if (result.data.length < 50) break;
    }
  }
  const entries: Study['entries'] = [];
  const unreadable: string[] = [];
  for (const row of records) {
    const pieces = readPieces(row.raw_metadata, row.id);
    if (!pieces) unreadable.push(row.id);
    else for (const piece of pieces) entries.push({ referenceId: row.id, piece });
  }
  const photos = await Promise.all(records.map(async (row): Promise<PiecePhoto> => {
    const path = row.asset_id && row.harvester_assets?.storage_path;
    const signed = path && path.startsWith(userId + '/')
      ? await client.storage.from('archive-images').createSignedUrl(path, 300) : null;
    return { id: row.id, title: row.title, preview: signed?.data?.signedUrl ?? null,
      retained: !!row.asset_id, attribution: row.attribution, rights: row.rights,
      source: webLink(row.source_url), license: row.license, licenseUrl: webLink(row.license_url) };
  }));
  return { title: caption(main), look: look?.number ?? null, photos, entries, unreadable };
}

export async function savePiece(client: Client, userId: string, change: Change) {
  const { referenceId, draft } = change;
  const ids = draft?.views.map(v => v.referenceId) ?? [referenceId];
  if (ids[0] !== referenceId) throw new Error('Select a primary reference.');
  const { data, error } = await client.from('harvester_records')
    .select('id,asset_id,source_url,sequence_kind,look_number,raw_metadata')
    .eq('user_id', userId).in('id', ids);
  const anchor = data?.find(row => row.id === referenceId);
  if (error || !anchor || !isMetadata(anchor.raw_metadata)) throw new Error('The primary reference cannot be edited.');
  const current = readPieces(anchor.raw_metadata, referenceId);
  if (!current) throw new Error('This inventory has an unsupported format. No changes were made.');
  if (draft) {
    for (const view of draft.views) {
      const row = data?.find(r => r.id === view.referenceId);
      if (!row || !sameLook(anchor, row)) throw new Error('Each photograph must belong to the same documented look.');
      if (view.crop && !row.asset_id) throw new Error('A crop requires a retained image.');
    }
    const previous = current.find(p => p.id === change.id)?.terms ?? [];
    if (draft.terms.some(id => !glossaryTermById.has(id) && !previous.includes(id))) {
      throw new Error('An unfamiliar glossary term was selected. Refresh the vocabulary and retry.');
    }
  }
  const next = applyPieceChange(current, change, crypto.randomUUID());
  await writeMetadata(client, userId, referenceId, anchor.raw_metadata, inventoryKey, next.length ? next : undefined);
  return { id: change.id };
}

// Return a small search projection only. Private notes, sources, raw metadata
// and short-lived preview links stay out of the cross-collection index.
export async function loadPieceIndex(client: Client, userId: string, after: string | null) {
  let request = client.from('harvester_records')
    .select('id,title,source_url,fashion_house,designer,collection,season,sequence_kind,look_number,raw_metadata')
    .eq('user_id', userId).not('raw_metadata->' + inventoryKey, 'is', null).order('id').limit(101);
  if (after) request = request.gt('id', after);
  const { data, error } = await request;
  if (error) throw new Error('Could not load saved pieces.');
  const items: IndexItem[] = [];
  let unreadable = 0;
  for (const row of data.slice(0, 100)) {
    const pieces = readPieces(row.raw_metadata, row.id);
    if (!pieces) { unreadable++; continue; }
    const look = knownLook(row);
    for (const piece of pieces) {
      const { id, name, category, status, identification, material, construction, terms, views } = piece;
      items.push({ id, name, category, status, identification, material, construction, terms,
        referenceId: row.id, show: caption(row), look: look?.number ?? null,
        lookKey: look?.key ?? null, photos: views.length, crop: views[0]?.crop ?? null });
    }
  }
  return { items, unreadable, next: data.length > 100 ? data[99]!.id : null };
}

export async function loadPieceCovers(client: Client, userId: string, ids: string[]) {
  const { data, error } = await client.from('harvester_records')
    .select('id,asset_id,harvester_assets(storage_path)').eq('user_id', userId).in('id', ids);
  if (error) throw new Error('The previews could not be loaded.');
  const images = data.flatMap(r => {
    const path = r.asset_id && r.harvester_assets?.storage_path;
    return path && path.startsWith(userId + '/') ? [{ id: r.id, path }] : [];
  });
  if (!images.length) return [];
  const result = await client.storage.from('archive-images').createSignedUrls([...new Set(images.map(i => i.path))], 300);
  if (result.error) throw new Error('The previews could not be loaded.');
  const urls = new Map(result.data.map(row => [row.path, row.signedUrl]));
  return images.map(i => ({ id: i.id, url: urls.get(i.path) ?? null }));
}
