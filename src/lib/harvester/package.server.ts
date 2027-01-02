import { showKeys } from '../../../services/vogue-browser/show-facts.mjs';
import { reusableLicense, type SourceAdapter, type Candidate, type SourceInput } from './contracts';
import { showFields } from './show-metadata';

type PackageRecord = NonNullable<SourceInput['rules']['package_records']>[number];

function packageCandidate(source: SourceInput, item: PackageRecord): Candidate {
  const { extraction, ...record } = item;
  const manual = source.rules.manual_html;
  // Keep original claims (including rejected ones) alongside each decision.
  // Do not copy page prose, headings or excerpts to every reference.
  const evidence = manual?.show_review ? {
    show_review: manual.show_review, page_title: manual.title,
    show_evidence: Object.fromEntries(Object.entries(manual.metadata)
      .filter(([key]) => showKeys.includes(key.replace(/\[2\]$/, '')))),
    ...(manual.gallery_stop ? { gallery_stop: manual.gallery_stop } : {}),
    ...(manual.truncated ? { preview_truncated: true } : {}),
  } : {};
  return { ...record, image_url: record.image_url ?? null, description: record.description ?? '',
    fashion_house: record.fashion_house ?? null, designer: record.designer ?? null,
    collection: record.collection ?? null, season: record.season ?? null, look_number: record.look_number ?? null,
    rights: !manual && reusableLicense(record.license, record.license_url, record.attribution) ? 'authorized' : 'unconfirmed',
    raw_metadata: { ...record, ...(extraction ? { extraction } : {}), ...evidence,
      sequence_note: record.look_number ? 'Look number explicitly supplied by package' : 'Sequence unavailable' },
  };
}

export const packageAdapter: SourceAdapter = { async discover(source) {
  return (source.rules.package_records ?? []).slice(0, source.rules.max_items).map(item => packageCandidate(source, item));
} };

// The job queue and the source are separate JSON snapshots. Before a resumed
// write, bind the cursor to the approved photo and use only the validated package.
export function candidateForStep(source: SourceInput, queue: Candidate[], cursor: number) {
  const cached = queue[cursor];
  const manual = source.rules.manual_html;
  if (!manual?.show_review) return cached;
  const review = manual.show_review;
  const records = source.rules.package_records ?? [];
  // A pause can follow the final insert but precede the status update.
  if (Array.isArray(queue) && cursor === queue.length && records.length === queue.length) return;
  const record = records[cursor];
  const extraction = cached?.raw_metadata?.['extraction'] as Record<string, unknown> | undefined;
  const saved = cached?.raw_metadata?.['show_review'] as Record<string, unknown> | undefined;
  if (!Array.isArray(queue) || records.length !== queue.length || !record || !cached ||
    saved?.['confirmed'] !== true || showFields.some(key => saved[key] !== review[key]) ||
    cached.raw_metadata['page_title'] !== manual.title || cached.attribution !== record.attribution ||
    (extraction?.['model'] ?? null) !== (record.extraction?.model ?? null) ||
    extraction?.['slideSource'] !== record.extraction?.slideSource ||
    record.external_id !== cached.external_id || record.source_url !== cached.source_url ||
    (record.image_url ?? null) !== cached.image_url || (record.look_number ?? null) !== cached.look_number ||
    (record.fashion_house ?? null) !== cached.fashion_house || (record.designer ?? null) !== cached.designer ||
    (record.season ?? null) !== cached.season || (record.collection ?? null) !== cached.collection) {
    throw new Error('The queued photo or show no longer matches the confirmed source. Review the source before retrying.');
  }
  return packageCandidate(source, record);
}
