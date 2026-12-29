import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/integrations/supabase/types';
import { revisionKey } from './pieces';

// Both editors use the same revision. Compare a token, never research notes or
// full source metadata in a PostgREST filter URL. No revision means a legacy row.
export async function writeMetadata(client: SupabaseClient<Database>, userId: string, id: string,
  raw: { [key: string]: Json | undefined }, key: string, value: Json | undefined) {
  const revision = raw[revisionKey];
  if (revision !== undefined && (typeof revision !== 'string' || !/^[a-f0-9-]{36}$/i.test(revision))) {
    throw new Error('This reference has an unsupported revision. Nothing was saved.');
  }
  const next: { [key: string]: Json | undefined } = { ...raw, [revisionKey]: crypto.randomUUID() };
  if (value === undefined) delete next[key];
  else next[key] = value;

  const update = client.from('harvester_records').update({ raw_metadata: next })
    .eq('user_id', userId).eq('id', id);
  const field = 'raw_metadata->>' + revisionKey;
  const guarded = revision === undefined ? update.is(field, null) : update.filter(field, 'eq', revision);
  const { data, error } = await guarded.select('id').maybeSingle();
  if (error) throw new Error('Could not save this reference. Please retry.');
  if (!data) throw new Error('The reference changed while saving. Reload it and try again.');
}
