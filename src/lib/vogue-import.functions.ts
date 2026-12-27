import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const importVoguePage = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ pageUrl: z.string().min(1).max(4096) }).parse(input))
  .handler(async ({ data }) => {
    const { fetchVogueHtml } = await import('./harvester/vogue.server');
    return fetchVogueHtml(data.pageUrl);
  });
