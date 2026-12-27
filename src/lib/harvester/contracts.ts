import { z } from 'zod';
const nullableText = z.string().max(1000).nullable();
const extraction = z.object({
  sourceOrder: z.number().int().min(1), occurrences: z.array(z.number().int().min(1)).max(500),
  role: z.enum(['runway','detail','backstage','editorial','unknown']), ambiguous: z.boolean(),
  width: z.number().int().positive().nullable(), displayWidth: z.number().int().positive().nullable(),
  displayHeight: z.number().int().positive().nullable(),
  alternativeUrls: z.array(z.url().max(4096)).max(20), alt: nullableText, caption: nullableText,
});
const manualHtml = z.object({
  pageUrl: z.url().max(4096).refine(v => v.startsWith('https://')),
  title: nullableText, description: nullableText, house: nullableText, designer: nullableText,
  season: nullableText, year: nullableText, collection: nullableText,
  metadata: z.record(z.string().max(100), z.string().max(1000)),
  headings: z.array(z.string().max(500)).max(15), excerpts: z.array(z.string().max(1000)).max(3),
  truncated: z.boolean(),
});
export const sourceInput = z.object({ name: z.string().trim().min(1).max(160), adapter: z.enum(['commons','package']), query: z.string().trim().min(1).max(160), interval_seconds: z.number().int().min(2).max(60), schedule: z.enum(['manual','daily','weekly']), retain_images: z.boolean(), require_attribution: z.literal(true), enabled: z.boolean(), rules: z.object({ max_items: z.number().int().min(1).max(100), manual_html: manualHtml.optional(), package_records: z.array(z.object({ external_id: z.string().min(1).max(200), title: z.string().min(1).max(500), source_url: z.url().refine(v => /^https:\/\//.test(v)), image_url: z.url().optional(), description: z.string().max(10000).optional(), fashion_house: z.string().max(200).optional(), designer: z.string().max(200).optional(), collection: z.string().max(200).optional(), season: z.string().max(100).optional(), look_number: z.number().int().min(1).optional(), attribution: z.string().min(1).max(2000), license: z.string().max(100), license_url: z.union([z.url(), z.literal('')]), extraction: extraction.optional(), })).max(100).optional() }) }).refine(v => v.rules.manual_html ? v.adapter === 'package' && v.schedule === 'manual' && (v.rules.package_records ?? []).every(r => r.license_url === '' && r.license === 'Unconfirmed' && !!r.extraction) : (v.rules.package_records ?? []).every(r => !!r.license_url), { message: 'Manual HTML packages must use the manual schedule and preserve extraction metadata.' });
export type SourceInput = z.infer<typeof sourceInput>;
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
