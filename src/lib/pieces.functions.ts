import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { writeSchema } from './pieces';

export const getPieceStudy = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator(value => z.strictObject({ referenceId: z.uuid() }).parse(value))
  .handler(async ({ data, context }) => {
    const { loadStudy } = await import('./pieces.server');
    return loadStudy(context.supabase, context.userId, data.referenceId);
  });

export const changePiece = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(value => writeSchema.parse(value))
  .handler(async ({ data, context }) => {
    const { savePiece } = await import('./pieces.server');
    return savePiece(context.supabase, context.userId, data);
  });

export const listPieces = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator(value => z.strictObject({ after: z.uuid().nullable() }).parse(value))
  .handler(async ({ data, context }) => {
    const { loadPieceIndex } = await import('./pieces.server');
    return loadPieceIndex(context.supabase, context.userId, data.after);
  });

export const getPieceCovers = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator(value => z.strictObject({ ids: z.array(z.uuid()).min(1).max(24) }).parse(value))
  .handler(async ({ data, context }) => {
    const { loadPieceCovers } = await import('./pieces.server');
    return loadPieceCovers(context.supabase, context.userId, data.ids);
  });
