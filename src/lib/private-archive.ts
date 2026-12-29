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

/** Keep private query data isolated by account, even during a session switch. */
export const privateCollectionsKey = (userId: string, page: number) =>
  ['private-collections', userId, page] as const;

export const archivePageSchema = z.number().int().min(0).max(100_000);
export function normalizeArchivePage(value: unknown): number {
  if (typeof value !== 'number' && typeof value !== 'string') return 0;
  if (typeof value === 'string' && !value.trim()) return 0;
  const page = Number(value);
  if (!Number.isFinite(page)) return 0;
  return Math.min(100_000, Math.max(0, Math.floor(page)));
}

export type PrivateArchiveSection =
  "overview" | "collections" | "sources" | "jobs" | "references" | "pieces" | "glossary" | "footwear" | "dresses";
export function normalizePrivateSection(value: unknown): PrivateArchiveSection {
  return value === "overview" ||
    value === "sources" ||
    value === "jobs" ||
    value === "references" ||
    value === "pieces" ||
    value === "glossary" ||
    value === "footwear" ||
    value === "dresses"
    ? value
    : "collections";
}
