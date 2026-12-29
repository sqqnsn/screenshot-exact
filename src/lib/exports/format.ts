import type { Batch } from './select-batch';
import type { RefFile, ExportRow } from './export-references';
import { termsCsv, csvCell } from './terms-csv';
import { termsMarkdown, literal } from './terms-markdown';

export type Format = 'json' | 'csv' | 'md';
export type SummarySection = 'collections' | 'activity' | 'pieces' | 'sources' | 'jobs' | 'variations' | 'demo-collections';
export type SummaryRow = { title: string; group: string; detail: string; status: string };
type SummaryFile = { format: 'the-eye.selection'; schemaVersion: 1; section: SummarySection; records: SummaryRow[] };
export type ExportFile = Batch | RefFile | SummaryFile;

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

function summaryExport(file: SummaryFile, format: Format) {
  // Project the four display fields even when the caller passes a richer object.
  const records = file.records.map(({ title, group, detail, status }) => ({ title, group, detail, status }));
  if (format === 'json') {
    return JSON.stringify({ format: file.format, schemaVersion: 1, section: file.section, records }, null, 2) + '\n';
  }
  if (format === 'csv') {
    const rows = records.map(row => Object.values(row).map(value => csvCell(value)).join(','));
    return ['title,group,detail,status', ...rows].join('\r\n') + '\r\n';
  }
  return ['# Selected ' + file.section, ...records.map(row => [
    '## ' + literal(row.title), '- **Group** ' + (literal(row.group) || '—'),
    '- **Details** ' + (literal(row.detail) || '—'), '- **Status** ' + (literal(row.status) || '—'),
  ].join('\n'))].join('\n\n') + '\n';
}

export function formatExport(file: ExportFile, format: Format): string {
  if (file.format === 'the-eye.selection') return summaryExport(file, format);
  if (format === 'json') return JSON.stringify(file, null, 2) + '\n';
  if (file.format === 'the-eye.taxonomy') {
    return format === 'csv' ? termsCsv(file.terms) : termsMarkdown(file.terms);
  }
  return format === 'csv' ? referenceCsv(file.records) : referenceMarkdown(file.records);
}
