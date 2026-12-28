import type { Batch } from './select-batch';
import type { RefFile, ExportRow } from './export-references';
import { termsCsv, csvCell } from './terms-csv';
import { termsMarkdown, literal } from './terms-markdown';

export type Format = 'json' | 'csv' | 'md';
export type ExportFile = Batch | RefFile;

const columns = [
  ['id', 'ID'], ['source_id', 'Source ID'], ['title', 'Title'], ['fashion_house', 'House'],
  ['designer', 'Designer'], ['collection', 'Collection'], ['season', 'Season'],
  ['sequence_kind', 'Sequence'], ['look_number', 'Look'], ['attribution', 'Attribution'],
  ['license', 'License'], ['rights', 'Rights'], ['sourceUrl', 'Source URL'], ['licenseUrl', 'License URL'],
] as const satisfies ReadonlyArray<readonly [keyof ExportRow, string]>;

function referenceCsv(rows: ExportRow[]) {
  const lines = [columns.map(([key]) => key).join(',')];
  for (const row of rows) lines.push(columns.map(([key]) => csvCell(String(row[key] ?? ''))).join(','));
  return lines.join('\r\n') + '\r\n';
}

function referenceMarkdown(rows: ExportRow[]) {
  const blocks = ['# Reference index'];
  for (const row of rows) {
    blocks.push('## ' + literal(row.title), columns
      .filter(([key]) => key !== 'title')
      .map(([key, label]) => '- **' + label + '** ' + (literal(String(row[key] ?? '')) || '—'))
      .join('\n'));
  }
  return blocks.join('\n\n') + '\n';
}

// Accept only the results of selectBatch or exportReferences.
export function formatExport(file: ExportFile, format: Format): string {
  if (format === 'json') return JSON.stringify(file, null, 2) + '\n';
  if (file.format === 'the-eye.taxonomy') {
    return format === 'csv' ? termsCsv(file.terms) : termsMarkdown(file.terms);
  }
  return format === 'csv' ? referenceCsv(file.records) : referenceMarkdown(file.records);
}
