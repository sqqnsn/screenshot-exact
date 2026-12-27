import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { archivePageSchema, collectionInput } from './private-archive';
export const listPrivateCollections = createServerFn({ method: 'GET' })
 .middleware([requireSupabaseAuth])
 .inputValidator((v) => z.object({ page: archivePageSchema }).parse(v))
 .handler(async ({ data, context }) => {
  const { data: rows, error, count } = await context.supabase.from('archive_collections').select('*', { count: 'exact' }).eq('user_id', context.userId).order('created_at', { ascending: false }).order('id').range(data.page * 20, data.page * 20 + 19);
  if (error) { console.error(error); throw new Error('Your archive could not be loaded. Please try again.'); }
  return { rows: rows ?? [], count: count ?? 0 };
 });
export const savePrivateCollection = createServerFn({ method: 'POST' })
 .middleware([requireSupabaseAuth])
 .inputValidator((v) => z.object({ id: z.uuid().optional(), record: collectionInput }).parse(v))
 .handler(async ({ data, context }) => {
  const query = data.id ? context.supabase.from('archive_collections').update(data.record).eq('id', data.id).eq('user_id', context.userId) : context.supabase.from('archive_collections').insert({ ...data.record, user_id: context.userId });
  const { data: row, error } = await query.select('id').single();
  if (error) { console.error(error); throw new Error('Your collection could not be saved. Please try again.'); }
  return row;
 });

// Counts span the account, independent of gallery pagination and signed previews.
export const getArchiveActivity = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context: { supabase, userId } }) => {
    const [references, withImages, jobs] = await Promise.all([
      supabase
        .from("harvester_records")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId),
      supabase
        .from("harvester_records")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .not("asset_id", "is", null),
      supabase
        .from("harvester_jobs")
        .select("id,source_id,status,acquired,updated_at,harvester_sources(name)")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .order("id")
        .limit(6),
    ]);
    if (
      references.error ||
      withImages.error ||
      jobs.error ||
      references.count === null ||
      withImages.count === null
    ) {
      throw new Error("Archive activity could not be loaded.");
    }
    return {
      references: references.count,
      withImages: withImages.count,
      jobs: (jobs.data ?? []).map(({ harvester_sources, ...job }) => ({
        ...job,
        name: harvester_sources?.name || "Collection import",
      })),
    };
  });
