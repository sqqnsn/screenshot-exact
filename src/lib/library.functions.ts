import { createServerFn } from '@tanstack/react-start';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database, Json } from '@/integrations/supabase/types';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { archivePageSchema } from './private-archive';
import { canonicalVogueCollectionUrl, runwayCompare, yearFromText } from './imported-collection-utils';

export const assignCollectionReferences = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(v => z.object({ collection_id: z.uuid(), reference_ids: z.array(z.uuid()).min(1).max(50) }).parse(v))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from('collection_references').upsert(
      [...new Set(data.reference_ids)].map(reference_id => ({ collection_id: data.collection_id, reference_id, user_id: context.userId })),
      { onConflict: 'collection_id,reference_id', ignoreDuplicates: true },
    );
    if (error) throw new Error('References could not be assigned. Choose one of your collections and retry.');
    return { ok: true };
  });

export const removeCollectionReference = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(v => z.object({ collection_id: z.uuid(), reference_id: z.union([z.uuid(), z.array(z.uuid()).min(1).max(50)]) }).parse(v))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from('collection_references').delete()
      .eq('collection_id', data.collection_id).eq('user_id', context.userId)
      .in('reference_id', Array.isArray(data.reference_id) ? data.reference_id : [data.reference_id]);
    if (error) throw new Error('The assignment could not be removed. Please retry.');
    return { ok: true };
  });

export const listCollectionReferences = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator(v => z.object({ collection_id: z.uuid(), page: archivePageSchema }).parse(v))
  .handler(async ({ data, context }) => {
    const { data: rows, error, count } = await context.supabase.from('harvester_records')
      .select('*,harvester_assets(storage_path),collection_references!inner(collection_id)', { count: 'exact' })
      .eq('user_id', context.userId).eq('collection_references.collection_id', data.collection_id)
      .order('sequence_kind').order('look_number', { nullsFirst: false }).order('created_at', { ascending: true }).order('id')
      .range(data.page * 50, data.page * 50 + 49);
    if (error) throw new Error('Collection references could not be loaded.');
    const records = await Promise.all((rows ?? []).map(async row => {
      const path = row.asset_id ? row.harvester_assets?.storage_path : null;
      const signed = path ? await context.supabase.storage.from('archive-images').createSignedUrl(path, 300) : null;
      return { ...row, preview_url: signed?.data?.signedUrl ?? null };
    }));
    return { records, count: count ?? 0 };
  });

// ----- LIB-001: collection library support ---------------------------------

const VOGUE_COLLECTION_PREFIX = 'https://www.vogue.com/fashion-shows/%';
const SCAN_CHUNK = 1000;
const SCAN_MAX_CHUNKS = 3;

type ScannedRecord = {
  id: string;
  source_id: string;
  source_url: string;
  title: string;
  description: string;
  fashion_house: string | null;
  designer: string | null;
  collection: string | null;
  season: string | null;
  look_number: number | null;
  sequence_kind: string;
  attribution: string;
  license: string;
  license_url: string;
  image_url: string | null;
  rights: string;
  asset_id: string | null;
  raw_metadata: NonNullable<Json>;
  created_at: string;
  harvester_assets: { storage_path: string | null } | null;
  collection_references: { reference_id: string | null }[] | null;
};

const SCAN_COLUMNS =
  "id,source_id,source_url,title,description,fashion_house,designer,collection,season,look_number,sequence_kind,attribution,license,license_url,image_url,rights,asset_id,raw_metadata,created_at,harvester_assets(storage_path),collection_references(reference_id)";

/** Bounded, read-only scan of unassigned Vogue collection records. Never mutates anything. */
async function scanUnassignedVogueRecords(client: SupabaseClient<Database>, userId: string) {
  const rows: ScannedRecord[] = [];
  let truncated = false;
  for (let chunk = 0; chunk < SCAN_MAX_CHUNKS; chunk += 1) {
    const from = chunk * SCAN_CHUNK;
    const { data, error } = await client.from('harvester_records')
      .select(SCAN_COLUMNS)
      .eq('user_id', userId)
      .ilike('source_url', VOGUE_COLLECTION_PREFIX)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + SCAN_CHUNK - 1);
    if (error) throw new Error('Imported collections could not be loaded.');
    const batch = (data ?? []) as unknown as ScannedRecord[];
    rows.push(...batch);
    if (batch.length < SCAN_CHUNK) break;
    if (chunk === SCAN_MAX_CHUNKS - 1) truncated = true;
  }
  return { rows, truncated };
}

function isAssigned(record: ScannedRecord): boolean {
  return Array.isArray(record.collection_references) && record.collection_references.length > 0;
}

export const listCollectionSummaries = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator(v => z.object({ collection_ids: z.array(z.uuid()).max(20) }).parse(v))
  .handler(async ({ data, context }) => {
    const ids = [...new Set(data.collection_ids)];
    if (ids.length === 0) {
      return { summaries: [] as { collection_id: string; count: number; cover_preview_url: string | null }[] };
    }
    const summaries = await Promise.all(ids.map(async collectionId => {
      const { data: rows, error, count } = await context.supabase.from('harvester_records')
        .select('id,asset_id,harvester_assets(storage_path),collection_references!inner(collection_id)', { count: 'exact' })
        .eq('user_id', context.userId).eq('collection_references.collection_id', collectionId)
        .order('sequence_kind').order('look_number', { nullsFirst: false })
        .order('created_at', { ascending: true }).order('id')
        .limit(1);
      if (error) throw new Error('Collection previews could not be loaded.');

      type Row = { id: string; asset_id: string | null; harvester_assets: { storage_path: string | null } | null };
      const first = ((rows ?? [])[0] as unknown as Row | undefined) ?? undefined;
      let storagePath = first?.asset_id ? first.harvester_assets?.storage_path ?? null : null;

      if (!storagePath) {
        const { data: fallback } = await context.supabase.from('harvester_records')
          .select('id,asset_id,harvester_assets(storage_path),collection_references!inner(collection_id)')
          .eq('user_id', context.userId).eq('collection_references.collection_id', collectionId)
          .not('asset_id', 'is', null)
          .order('sequence_kind').order('look_number', { nullsFirst: false })
          .order('created_at', { ascending: true }).order('id')
          .limit(1);
        const fallbackRow = ((fallback ?? [])[0] as unknown as Row | undefined) ?? undefined;
        storagePath = fallbackRow?.harvester_assets?.storage_path ?? null;
      }

      let coverPreviewUrl: string | null = null;
      if (storagePath) {
        const signed = await context.supabase.storage.from('archive-images').createSignedUrl(storagePath, 300);
        coverPreviewUrl = signed?.data?.signedUrl ?? null;
      }
      return { collection_id: collectionId, count: count ?? 0, cover_preview_url: coverPreviewUrl };
    }));
    return { summaries };
  });

export const listImportedCollections = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v) => z.object({}).parse(v ?? {}))
  .handler(async ({ context }) => {
    const { rows, truncated } = await scanUnassignedVogueRecords(context.supabase, context.userId);
    const groups = new Map<string, ScannedRecord[]>();
    for (const row of rows) {
      if (isAssigned(row)) continue;
      const key = canonicalVogueCollectionUrl(row.source_url);
      if (!key) continue;
      const existing = groups.get(key);
      if (existing) existing.push(row);
      else groups.set(key, [row]);
    }

    const pick = (values: (string | null)[]) =>
      values.find((value) => typeof value === "string" && value.length > 0) ?? "";

    const summaries = await Promise.all(
      [...groups.entries()].map(async ([key, records]) => {
        const ordered = [...records].sort(runwayCompare);
        const coverRecord = ordered.find(
          (record) => record.asset_id && record.harvester_assets?.storage_path,
        );
        let coverPreviewUrl: string | null = null;
        const storagePath = coverRecord?.harvester_assets?.storage_path ?? null;
        if (storagePath) {
          const signed = await context.supabase.storage
            .from("archive-images")
            .createSignedUrl(storagePath, 300);
          coverPreviewUrl = signed?.data?.signedUrl ?? null;
        }
        const house = pick(records.map((record) => record.fashion_house));
        const collection = pick(records.map((record) => record.collection));
        const season = pick(records.map((record) => record.season));
        const title = (ordered[0]?.title ?? "")
          .replace(/\s*·\s*(?:Look|Image candidate)\s+\d+$/i, "")
          .replace(/\s*\|\s*Vogue\s*$/i, "")
          .trim();
        return {
          key,
          house,
          collection,
          season,
          title,
          year: yearFromText(season) ?? yearFromText(key),
          // The scan is newest-first. Runway order is only for the cover and gallery.
          importedAt: records[0]!.created_at,
          latestSourceId: records[0]!.source_id,
          imageCount: records.filter((record) => record.asset_id !== null).length,
          referenceCount: records.length,
          coverPreviewUrl,
        };
      }),
    );

    summaries.sort(
      (a, b) =>
        Date.parse(b.importedAt) - Date.parse(a.importedAt) ||
        a.season.localeCompare(b.season) ||
        a.house.localeCompare(b.house) ||
        a.key.localeCompare(b.key),
    );

    return { summaries, truncated, scanned: rows.length };
  });

export const listImportedCollectionReferences = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator(v => z.object({ key: z.string().max(4096), page: archivePageSchema }).parse(v))
  .handler(async ({ data, context }) => {
    const key = canonicalVogueCollectionUrl(data.key);
    if (!key) throw new Error('This imported collection link is not a recognised Vogue collection URL.');
    const { rows, truncated } = await scanUnassignedVogueRecords(context.supabase, context.userId);
    const group = rows
      .filter(row => !isAssigned(row) && canonicalVogueCollectionUrl(row.source_url) === key)
      .sort(runwayCompare);

    const slice = group.slice(data.page * 50, data.page * 50 + 50);
    const records = await Promise.all(slice.map(async row => {
      const path = row.asset_id ? row.harvester_assets?.storage_path ?? null : null;
      const signed = path ? await context.supabase.storage.from('archive-images').createSignedUrl(path, 300) : null;
      return { ...row, preview_url: signed?.data?.signedUrl ?? null };
    }));

    return { records, count: group.length, truncated };
  });
