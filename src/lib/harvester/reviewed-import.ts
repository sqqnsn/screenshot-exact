import { sourceInput, type SourceInput } from './contracts';
import type { ExtractedPage } from './extract-page';
import { reviewShow, showYear, type Edits } from './show-metadata';

async function stableId(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

// Called only on confirmation. Keep the source title and original structured
// metadata alongside the reviewed values on the new source.
export async function buildReviewedImport(
  result: ExtractedPage, edits: Edits, selected: number[], retainImages: boolean,
): Promise<SourceInput> {
  const { images, suggestions, ...original } = result;
  const { house, season, collection, designer } = reviewShow(suggestions, edits);
  const page = {
    ...original, house: house.value || null, designer: designer.value || null,
    season: season.value || null, collection: collection.value || null,
    year: showYear(season.value) ?? (season.origin === 'unknown' && !suggestions.season.alternatives.length
      ? original.year : null),
    show_review: {
      confirmed: true, house: house.origin, designer: designer.origin,
      season: season.origin, collection: collection.origin,
    },
  };
  const reviewedLabel = [page.house, page.season].filter(Boolean).join(' ');
  const label = (page.collection || reviewedLabel || page.title || 'Collection references').slice(0, 160);
  const records = await Promise.all(images.filter(img => selected.includes(img.sourceOrder)).map(async img => ({
    external_id: await stableId(img.url + '|' + (img.lookNumber ?? 'unknown') + '|' + img.role),
    title: (label + (img.lookNumber ? ' · Look ' + img.lookNumber : ' · Image candidate ' + img.sourceOrder)).slice(0, 500),
    source_url: page.pageUrl, image_url: img.url,
    description: img.caption || undefined,
    fashion_house: page.house ?? undefined, designer: page.designer ?? undefined,
    collection: page.collection ?? undefined, season: page.season ?? undefined,
    look_number: img.lookNumber ?? undefined, attribution: img.credit || 'Credit not documented',
    license: 'Unconfirmed', license_url: '',
    extraction: { sourceOrder: img.sourceOrder, occurrences: img.occurrences, role: img.role,
      ambiguous: img.ambiguous, width: img.width, displayWidth: img.displayWidth,
      displayHeight: img.displayHeight, alternativeUrls: img.alternativeUrls, alt: img.alt, caption: img.caption },
  })));
  return sourceInput.parse({
    name: label, adapter: 'package', query: label, schedule: 'manual', interval_seconds: 2,
    retain_images: retainImages, require_attribution: true, enabled: true,
    rules: { max_items: records.length, manual_html: page, package_records: records },
  });
}
