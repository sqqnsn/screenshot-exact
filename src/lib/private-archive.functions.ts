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
