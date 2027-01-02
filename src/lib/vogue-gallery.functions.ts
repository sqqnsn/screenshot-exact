import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { fillApprovalSchema, fillCollectionKey, signedReviewSchema } from './collection-fill';
import { slideBatchSize, slideTarget } from './harvester/vogue-slides';
import { canonicalVogueCollectionUrl } from './imported-collection-utils';

const environment = () => (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};

export const importVogueGallery = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ pageUrl: z.string().min(1).max(4096) }).parse(input))
  .handler(async ({ data }) => {
    const { retrieveVogueGallery } = await import('./harvester/gallery-service.server');
    const result = await retrieveVogueGallery(data.pageUrl, environment());
    if (!result.ok) return result;
    // The import preview only needs the inert document and diagnostics.
    const { review: _review, ...preview } = result;
    return preview;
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
      const result = await retrieveVogueGallery(data.key, environment());
      if (!result.ok) return { sourceLabel: 'Vogue', total: 0, incomplete: true,
        warnings: [result.message, ...result.warnings] };
      return { review: { ...result.review, accessRestricted: result.stoppedBecause === 'access-restricted' },
        total: result.review.total, sourceLabel: 'Vogue', warnings: result.warnings,
        incomplete: result.stoppedBecause !== 'gallery-complete' };
    });
  });

// A separate read-only RPC. The preview and its original signed review
// have already been delivered before this browser session can start.
export const checkVogueSlides = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    pageUrl: z.string().max(4096).refine(url => !!canonicalVogueCollectionUrl(url)),
    targets: z.array(slideTarget).min(1).max(slideBatchSize),
    signed: signedReviewSchema.optional(),
  }))
  .handler(async ({ data, context }) => {
    const { retrieveSlideLabels } = await import('./harvester/gallery-service.server');
    const env = environment();
    const read = () => retrieveSlideLabels(data.pageUrl, data.targets, env);
    if (!data.signed) return { ...await read(), signed: null };
    const { reviewSavedSlides } = await import('./collection-review.server');
    return reviewSavedSlides(context.supabase, context.userId, env, data.signed, data.pageUrl, data.targets, read);
  });

export const saveVogueCollectionGaps = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator(input => fillApprovalSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { saveCollection } = await import('./collection-review.server');
    return saveCollection(context.supabase, context.userId, data, environment());
  });
