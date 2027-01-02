import { validSlideSource } from './slide-source';
import { z } from 'zod';
import { fieldLimits, matchesShowLabel, origins, showFields, showYear, suggestShow, usableShowValue } from './show-metadata';
const nullableText = z.string().max(1000).nullable();
const extraction = z.object({
  sourceOrder: z.number().int().min(1), occurrences: z.array(z.number().int().min(1)).max(500),
  role: z.enum(['runway','detail','backstage','editorial','unknown']), ambiguous: z.boolean(),
  width: z.number().int().positive().nullable(), displayWidth: z.number().int().positive().nullable(),
  displayHeight: z.number().int().positive().nullable(),
  model: z.string().trim().min(1).max(500).nullable().optional(), slideSource: z.url().max(4096).optional(),
  alternativeUrls: z.array(z.url().max(4096)).max(20), alt: nullableText, caption: nullableText,
});
const origin = z.enum(origins);
const manualHtml = z.object({
  // Absent on sources saved before the review step.
  show_review: z.object({
    confirmed: z.literal(true), house: origin, season: origin, collection: origin, designer: origin,
  }).optional(),
  pageUrl: z.url().max(4096).refine(v => v.startsWith('https://')),
  title: nullableText, description: nullableText, house: nullableText, designer: nullableText,
  season: nullableText, year: nullableText, collection: nullableText,
  metadata: z.record(z.string().max(100), z.string().max(1000)),
  headings: z.array(z.string().max(500)).max(15), excerpts: z.array(z.string().max(1000)).max(3),
  truncated: z.boolean(),
  gallery_stop: z.string().max(80).optional(),
});
const packageRecord = z.object({
  external_id: z.string().min(1).max(200), title: z.string().min(1).max(500),
  source_url: z.url().refine(url => url.startsWith('https://')), image_url: z.url().optional(),
  description: z.string().max(10000).optional(),
  fashion_house: z.string().max(fieldLimits.house).optional(),
  designer: z.string().max(fieldLimits.designer).optional(),
  collection: z.string().max(fieldLimits.collection).optional(),
  season: z.string().max(fieldLimits.season).optional(),
  look_number: z.number().int().min(1).optional(), attribution: z.string().min(1).max(2000),
  license: z.string().max(100), license_url: z.union([z.url(), z.literal('')]),
  extraction: extraction.optional(),
}).refine(r => !r.extraction?.slideSource || (r.image_url && allowedVogueMediaUrl(r.image_url, r.source_url) &&
  validSlideSource(r.extraction.slideSource, r.source_url) === r.extraction.slideSource),
  { message: 'The slide must belong to this collection.' });

export const sourceInput = z.object({
  name: z.string().trim().min(1).max(160), adapter: z.enum(['commons', 'package']),
  query: z.string().trim().min(1).max(160), interval_seconds: z.number().int().min(2).max(60),
  schedule: z.enum(['manual', 'daily', 'weekly']), retain_images: z.boolean(),
  require_attribution: z.literal(true), enabled: z.boolean(),
  rules: z.object({
    max_items: z.number().int().min(1).max(100), manual_html: manualHtml.optional(),
    package_records: z.array(packageRecord).max(100).optional(),
  }),
}).refine(source => {
  const records = source.rules.package_records ?? [];
  if (!source.rules.manual_html) return records.every(r => !!r.license_url);
  return source.adapter === 'package' && source.schedule === 'manual' &&
    records.every(r => r.license_url === '' && r.license === 'Unconfirmed' && !!r.extraction);
}, { message: 'Manual HTML packages must use the manual schedule and preserve extraction metadata.' })
  .refine(source => {
    const page = source.rules.manual_html;
    if (!page?.show_review) return true;
    const records = source.rules.package_records ?? [];
    return records.length === source.rules.max_items && records.every(record =>
      record.source_url === page.pageUrl && (record.fashion_house ?? null) === page.house &&
      (record.designer ?? null) === page.designer && (record.season ?? null) === page.season &&
      (record.collection ?? null) === page.collection);
  }, { message: 'Selected photographs must use the confirmed details for this show.' });
export type SourceInput = z.infer<typeof sourceInput>;

// Keep sourceInput compatible with stored packages and paused jobs. Apply the
// stricter review contract only when accepting a new source from the browser.
export const newSourceInput = sourceInput.refine(({ rules }) => {
  const page = rules.manual_html;
  if (!page) return true;
  const review = page.show_review;
  if (!review || page.year !== showYear(page.season ?? '')) return false;
  if (['title', 'url'].includes(review.collection) && !matchesShowLabel(page.collection ?? '', page.house, page.season)) return false;
  const records = rules.package_records ?? [];
  if (new Set(records.map(r => r.external_id)).size !== records.length ||
    new Set(records.map(r => r.extraction?.sourceOrder)).size !== records.length) return false;
  const fields: [string, string][] = Object.entries(page.metadata).map(([key, value]) => [key.replace(/\[2\]$/, ''), value]);
  const suggestions = suggestShow({ title: page.title, fields }, page.pageUrl);
  return showFields.every(key => {
    const value = page[key], origin = review[key], proposed = suggestions[key];
    if (origin === 'cleared') return value === null;
    if (origin === 'unknown') return value === null && !proposed.value && !proposed.alternatives.length;
    if (!value || !usableShowValue(key, value)) return false;
    return origin === 'manual' || [proposed, ...proposed.alternatives].some(e => e.origin === origin && e.value === value);
  });
}, { message: 'Check the reviewed fields, their evidence and the selected photos before saving.' });
export interface Candidate { external_id: string; title: string; source_url: string; image_url: string | null; description: string; fashion_house: string | null; designer: string | null; collection: string | null; season: string | null; look_number: number | null; attribution: string; license: string; license_url: string; rights: 'authorized' | 'restricted' | 'unconfirmed'; raw_metadata: Record<string, unknown>; }
export interface SourceAdapter { discover(source: SourceInput): Promise<Candidate[]>; }
export const plainText = (value: string) => value.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
export function reusableLicense(license: string, url: string, attribution: string, restrictions = '') {
 if (restrictions.trim() || !attribution.trim()) return false;
 try { const u = new URL(url); if (u.hostname !== 'creativecommons.org' || !['https:','http:'].includes(u.protocol)) return false;
  return (/^CC0$/i.test(license) && /^\/publicdomain\/zero\/1\.0\//.test(u.pathname)) || (/^CC BY(?:-SA)? (?:2\.0|2\.5|3\.0|4\.0)$/i.test(license) && /^\/licenses\/by(?:-sa)?\/(?:2\.0|2\.5|3\.0|4\.0)\/?$/.test(u.pathname));
 } catch { return false; }
}
export function allowedMediaUrl(value: string) { try { const u = new URL(value); return u.protocol === 'https:' && u.hostname === 'upload.wikimedia.org' && !u.username && !u.password && !u.port && u.pathname.startsWith('/wikipedia/commons/'); } catch { return false; } }
export function documentedTitleFields(title: string) { return { season: title.match(/\b(SS|AW|FW)\s?(20\d{2})\b/i)?.[0] ?? null, look_number: Number(title.match(/\blook\s+(\d+)\b/i)?.[1]) || null, designer: title.match(/^Dress by (.+?)(?:\.jpg|\.png|$)/i)?.[1] ?? null }; }

// Vogue image URLs are fetched only from its image host and for a Vogue collection source.
export function allowedVogueMediaUrl(value: string, sourceUrl: string) {
  try {
    const image = new URL(value), source = new URL(sourceUrl);
    return image.protocol === 'https:' && image.hostname === 'assets.vogue.com' &&
      !image.username && !image.password && !image.port && image.pathname.startsWith('/photos/') &&
      source.protocol === 'https:' && source.hostname === 'www.vogue.com' &&
      !source.username && !source.password && !source.port &&
      /^\/fashion-shows\/[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9][A-Za-z0-9-]*\/?$/.test(source.pathname);
  } catch { return false; }
}
