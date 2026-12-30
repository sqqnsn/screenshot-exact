import { reusableLicense, type SourceAdapter, type Candidate } from './contracts';
export const packageAdapter: SourceAdapter = { async discover(source) {
  return (source.rules.package_records ?? []).slice(0, source.rules.max_items).map((item): Candidate => {
    const { extraction, ...record } = item;
    const manual = source.rules.manual_html;
    return { ...record, image_url: record.image_url ?? null, description: record.description ?? '',
      fashion_house: record.fashion_house ?? null, designer: record.designer ?? null,
      collection: record.collection ?? null, season: record.season ?? null, look_number: record.look_number ?? null,
      rights: !manual && reusableLicense(record.license, record.license_url, record.attribution) ? 'authorized' : 'unconfirmed',
      raw_metadata: { ...record, ...(extraction ? { extraction } : {}),
        ...(manual?.show_review ? { show_review: manual.show_review, page_title: manual.title } : {}),
        sequence_note: record.look_number ? 'Look number explicitly supplied by package' : 'Sequence unavailable' },
    };
  });
} };
