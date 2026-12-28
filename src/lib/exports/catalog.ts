import footwearSources from '@/data/footwear/sources.json';
import { footwearTerms } from '../footwear-glossary';
import { dressChapters, dressTagId, sourceById } from '../dress-atlas';
import type { Catalog, Term } from './select-batch';

// Adapt the existing vocabulary for exchange only. Chapter groups are link
// targets, never new selectable tags or automatically added to a download.
export async function exportCatalog(): Promise<Catalog> {
  const terms: Term[] = footwearTerms.map(t => ({
    id: t.id, kind: 'term', name: t.name, category: t.category, definition: t.definition,
    aliases: t.aliases, parentId: null, relatedIds: t.related, sourceIds: t.sourceIds,
  }));
  const dressId = (id: string) => 'dress:' + id;
  for (const chapter of dressChapters) {
    const parentId = dressId(chapter.id);
    terms.push({
      id: parentId, kind: 'group', name: chapter.name, category: 'Dress',
      definition: chapter.lead, aliases: [], parentId: null,
      relatedIds: chapter.links.map(dressId), sourceIds: chapter.sources,
    });
    for (const entry of chapter.entries) {
      terms.push({
        id: dressTagId(entry), kind: 'term', name: entry.name, category: 'Dress · ' + chapter.name,
        definition: entry.definition, aliases: entry.aliases, parentId,
        relatedIds: entry.links.map(dressId), sourceIds: entry.sources,
      });
    }
  }
  terms.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const sourceIds = [...new Set([...footwearSources.map(s => s.id), ...sourceById.keys()])].sort();
  // Fingerprint only the public projection. A filter or a change to private
  // research must never change the revision of an otherwise identical catalog.
  const bytes = new TextEncoder().encode(JSON.stringify([terms, sourceIds]));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const revision = 'sha256:' + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  return { revision, terms, sourceIds };
}
