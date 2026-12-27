import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const importVoguePage = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ pageUrl: z.string().min(1).max(4096) }).parse(input))
  .handler(async ({ data }) => {
    const { fetchVogueHtml } = await import('./harvester/vogue.server');
    // Server-owned configuration. Add only collection URLs covered by permission.
    // Separate entries with newlines or commas. An unset value disables retrieval.
    const approved = (process.env.VOGUE_APPROVED_COLLECTION_URLS ?? '')
      .split(/[\n,]/).map(value => value.trim()).filter(Boolean);
    return fetchVogueHtml(data.pageUrl, approved);
  });
