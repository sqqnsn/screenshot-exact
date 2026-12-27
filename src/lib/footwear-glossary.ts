import { z } from 'zod';
import { dressTerms } from './dress-atlas';
import terms from '@/data/footwear/terms.json';
import type { Json } from '@/integrations/supabase/types';

export const footwearTerms = terms;
export const footwearTermById = new Map(terms.map(term => [term.id, term]));
// One owner-scoped envelope keeps both vocabularies intact during a single edit.
export const glossaryTermById = new Map<string, { name: string; category: string }>();
for (const term of [...terms, ...dressTerms]) glossaryTermById.set(term.id, term);
export const glossaryTagKey = 'the_eye_glossary_v1';
export const glossaryTag = z.object({
  termId: z.string().max(200).refine(id => glossaryTermById.has(id), 'Unknown glossary term'),
  status: z.enum(['documented', 'observed', 'inferred']),
  evidence: z.string().trim().max(500),
});
export const glossaryTagsInput = z.array(glossaryTag).max(40).refine(
  tags => new Set(tags.map(tag => tag.termId)).size === tags.length, 'Duplicate glossary terms',
);
export type GlossaryTag = z.infer<typeof glossaryTag>;
export function readGlossaryTags(metadata: Json): GlossaryTag[] {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return [];
  const value = metadata[glossaryTagKey];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const result = glossaryTagsInput.safeParse(value['tags']);
  return result.success ? result.data : [];
}
export function searchFootwearTerms(query: string, category = '') {
  const q = query.trim().toLocaleLowerCase();
  return footwearTerms.filter(term => (!category || term.category === category) &&
    (!q || [term.name, term.category, ...term.aliases, term.definition].join(' ').toLocaleLowerCase().includes(q)));
}
