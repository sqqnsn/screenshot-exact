import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { fillApprovalSchema, fillCollectionKey } from './collection-fill';
import { canonicalVogueCollectionUrl } from './imported-collection-utils';

const environment = () => (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};

export const importVogueGallery = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ pageUrl: z.string().min(1).max(4096) }).parse(input))
  .handler(async ({ data }) => {
    const { retrieveVogueGallery } = await import('./harvester/gallery-service.server');
    return retrieveVogueGallery(data.pageUrl, environment());
  });

export const scanVogueCollectionGaps = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator(input => z.object({ key: fillCollectionKey }).parse(input))
  .handler(async ({ data, context }) => {
    const { scanCollection } = await import('./collection-review.server');
    return scanCollection(context.supabase, context.userId, data.key, environment(), async () => {
      if (!canonicalVogueCollectionUrl(data.key)) {
        const { readPublicReview } = await import('./harvester/public-review.server');
        const review = await readPublicReview(data.key);
        return { ...(review.pages ? { review } : {}), total: review.total, pagesChecked: review.pages,
          sourceLabel: new URL(data.key).hostname, warnings: review.warnings, incomplete: review.incomplete };
      }
      const { retrieveVogueGallery } = await import('./harvester/gallery-service.server');
      const result = await retrieveVogueGallery(data.key, environment(), undefined, true);
      if (!result.ok || !result.review) return { sourceLabel: 'Vogue', total: 0, incomplete: true,
        warnings: [result.ok ? 'Vogue did not provide slide details.' : result.message, ...result.warnings] };
      return { review: { ...result.review, accessRestricted: result.stoppedBecause === 'access-restricted' },
        total: result.review.total, sourceLabel: 'Vogue', warnings: result.warnings,
        incomplete: result.stoppedBecause !== 'gallery-complete' || result.review.photos.length < result.review.total };
    });
  });

export const saveVogueCollectionGaps = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator(input => fillApprovalSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { saveCollection } = await import('./collection-review.server');
    return saveCollection(context.supabase, context.userId, data, environment());
  });
