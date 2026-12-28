export type Term = {
  id: string;
  kind: 'group' | 'term';
  name: string;
  category: string;
  definition: string;
  aliases: string[];
  parentId: string | null;
  relatedIds: string[];
  sourceIds: string[];
};
export type Catalog = { revision: string; terms: Term[]; sourceIds: string[] };
export type Batch = {
  format: 'the-eye.taxonomy';
  schemaVersion: 1;
  baseRevision: string;
  terms: Term[];
};
export type Selection =
  | { ok: true; file: Batch }
  | { ok: false; code: 'EMPTY' | 'MISSING'; ids: string[] };

// Keep this allowlist explicit. Actual glossary rows can carry full studies and notes.
function copyTerm(term: Term): Term {
  return {
    id: term.id,
    kind: term.kind,
    name: term.name,
    category: term.category,
    definition: term.definition,
    aliases: [...term.aliases],
    parentId: term.parentId,
    relatedIds: [...term.relatedIds],
    sourceIds: [...term.sourceIds],
  };
}

export function selectBatch(catalog: Catalog, ids: readonly string[]): Selection {
  if (!ids.length) return { ok: false, code: 'EMPTY', ids: [] };
  const byId = new Map(catalog.terms.map(term => [term.id, term]));
  const missing: string[] = [];
  const terms: Term[] = [];
  for (const id of [...new Set(ids)].sort()) {
    const term = byId.get(id);
    if (term) terms.push(copyTerm(term));
    else missing.push(id);
  }
  if (missing.length) return { ok: false, code: 'MISSING', ids: missing };
  return {
    ok: true,
    file: { format: 'the-eye.taxonomy', schemaVersion: 1, baseRevision: catalog.revision, terms },
  };
}
