import type { Term } from './select-batch';

export function csvCell(value: string): string {
  const prefix = /^[\t\r\n]|^\s*[=+@-]/.test(value) ? "'" : '';
  return '"' + prefix + value.replaceAll('"', '""') + '"';
}

export function termsCsv(terms: readonly Term[]): string {
  const header = 'id,kind,name,category,definition,aliases,parentId,relatedIds,sourceIds';
  const rows = terms.map(t => [
    t.id, t.kind, t.name, t.category, t.definition, JSON.stringify(t.aliases),
    t.parentId ?? '', JSON.stringify(t.relatedIds), JSON.stringify(t.sourceIds),
  ].map(csvCell).join(','));
  return [header, ...rows].join('\r\n') + '\r\n';
}
