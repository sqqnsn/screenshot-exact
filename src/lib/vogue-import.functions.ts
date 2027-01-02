import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { canonicalVogueCollectionUrl } from './imported-collection-utils';

export const importCollectionPage = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ pageUrl: z.string().min(1).max(4096) }).parse(input))
  .handler(async ({ data }) => {
    if (canonicalVogueCollectionUrl(data.pageUrl)) {
      const { fetchVogueHtml } = await import('./harvester/vogue.server');
      return fetchVogueHtml(data.pageUrl);
    }
    const { fetchPublicCollectionHtml } = await import('./harvester/public-page.server');
    return fetchPublicCollectionHtml(data.pageUrl);
  });
