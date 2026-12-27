import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { archivePageSchema } from './private-archive';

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
  .inputValidator(v => z.object({ collection_id: z.uuid(), reference_id: z.uuid() }).parse(v))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from('collection_references').delete()
      .eq('collection_id', data.collection_id).eq('reference_id', data.reference_id).eq('user_id', context.userId);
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
      .order('sequence_kind').order('look_number', { nullsFirst: false }).order('id')
      .range(data.page * 50, data.page * 50 + 49);
    if (error) throw new Error('Collection references could not be loaded.');
    const records = await Promise.all((rows ?? []).map(async row => {
      const path = row.rights === 'authorized' && row.asset_id ? row.harvester_assets?.storage_path : null;
      const signed = path ? await context.supabase.storage.from('archive-images').createSignedUrl(path, 300) : null;
      return { ...row, preview_url: signed?.data?.signedUrl ?? null };
    }));
    return { records, count: count ?? 0 };
  });