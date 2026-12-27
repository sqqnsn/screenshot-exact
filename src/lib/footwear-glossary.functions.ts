import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { glossaryTagKey, glossaryTagsInput, readGlossaryTags } from './footwear-glossary';

// Preserve all source metadata. Reject concurrent edits instead of overwriting them.
export const saveReferenceGlossaryTags = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(v => z.object({ referenceId: z.uuid(), tags: glossaryTagsInput, expectedTags: glossaryTagsInput }).parse(v))
  .handler(async ({ data, context }) => {
    const { data: row, error: readError } = await context.supabase.from('harvester_records')
      .select('raw_metadata').eq('id', data.referenceId).eq('user_id', context.userId).maybeSingle();
    if (readError || !row) throw new Error('This reference could not be loaded.');
    const raw = row.raw_metadata;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('This reference has an unsupported metadata format.');
    }
    if (JSON.stringify(readGlossaryTags(raw)) !== JSON.stringify(data.expectedTags)) {
      throw new Error('Tags changed while you were editing. Refresh and try again.');
    }
    const next = { ...raw, [glossaryTagKey]: { version: 1, tags: data.tags } };
    const { data: updated, error } = await context.supabase.from('harvester_records')
      .update({ raw_metadata: next }).eq('id', data.referenceId).eq('user_id', context.userId)
      .eq('raw_metadata', JSON.stringify(raw)).select('id').maybeSingle();
    if (error) throw new Error('Tags could not be saved. Please try again.');
    if (!updated) throw new Error('This reference changed while saving. Refresh and try again.');
    return { ok: true };
  });
