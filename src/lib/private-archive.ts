import { z } from 'zod';
export const collectionInput = z.object({
  title: z.string().trim().min(1).max(200), house: z.string().trim().max(200),
  season: z.string().trim().max(100), year: z.number().int().min(1800).max(2200),
  category: z.string().trim().max(100), looks: z.array(z.string().trim().min(1).max(500)).max(200),
  source_url: z.union([z.literal(''), z.url().refine(v => /^https?:\/\//.test(v), 'Use an http or https source link')]),
  attribution: z.string().trim().max(2000), rights: z.enum(['authorized','restricted','unconfirmed']),
  evidence: z.string().trim().max(10000), notes: z.string().max(20000),
});
export type CollectionInput = z.infer<typeof collectionInput>;
export const blankCollection: CollectionInput = { title: '', house: '', season: '', year: 2026, category: '', looks: [], source_url: '', attribution: '', rights: 'unconfirmed', evidence: '', notes: '' };
