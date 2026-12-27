import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const importVogueGallery = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ pageUrl: z.string().min(1).max(4096) }).parse(input))
  .handler(async ({ data }) => {
    const { retrieveVogueGallery } = await import('./harvester/gallery-service.server');
    const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
    return retrieveVogueGallery(data.pageUrl, env);
  });
