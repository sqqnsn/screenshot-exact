import { photoEvidence, singleLabel } from './photo-evidence';
import { validSlideSource } from './slide-source';
import { hasUrlCredentials } from './public-url';
import { readShowFacts, showKeys } from '../../../services/vogue-browser/show-facts.mjs';
import { suggestShow, type Suggestions } from './show-metadata';
import { MAX_HTML_BYTES } from './html-limits';

// Offline extraction of user-supplied HTML. Never attach parsed nodes to the live DOM.
type Role = 'runway' | 'detail' | 'backstage' | 'editorial' | 'unknown';
type Variant = { url: string; width: number | null; density: number | null; fallback?: boolean };
export type ExtractedImage = {
  url: string; alternativeUrls: string[]; width: number | null;
  displayWidth: number | null; displayHeight: number | null;
  sourceOrder: number; occurrences: number[]; role: Role; ambiguous: boolean;
  model?: string | null; slideSource?: string;
  lookNumber: number | null; credit: string | null; caption: string | null; alt: string | null;
};
export type ExtractedPage = {
  pageUrl: string; title: string | null; description: string | null;
  house: string | null; designer: string | null; season: string | null;
  year: string | null; collection: string | null;
  metadata: Record<string, string>; headings: string[]; excerpts: string[];
  images: ExtractedImage[]; truncated: boolean; skippedImages: number; hasNextPage: boolean;
  // Keep source fields intact until the user confirms the review.
  suggestions: Suggestions;
};
const clean = (value: unknown, max = 500) =>
  typeof value === 'string' || typeof value === 'number'
    ? String(value).replace(/\s+/g, ' ').trim().slice(0, max) || null : null;
function safeUrl(value: string | null, base?: string) {
  if (!value?.trim() || value.length > 4096 || value.trimStart().startsWith('#')) return null;
  try {
    const u = new URL(value, base);
    if (!['https:', 'http:'].includes(u.protocol) || hasUrlCredentials(u)) return null;
    return u.href;
  } catch { return null; }
}
const num = (v: string | null) => v && /^\d+$/.test(v) && Number(v) > 0 && Number(v) <= 100000 ? Number(v) : null;
function srcset(raw: string, base: string): Variant[] {
  // URL tokens may contain commas. Trailing commas separate descriptorless candidates.
  const out: Variant[] = [];
  let rest = raw.slice(0, 50000);
  while (rest && out.length < 50) {
    rest = rest.replace(/^[\s,]+/, '');
    const token = rest.match(/^\S+/)?.[0];
    if (!token) break;
    rest = rest.slice(token.length);
    let descriptor = '';
    if (!token.endsWith(',')) {
      const end = rest.indexOf(',');
      descriptor = (end < 0 ? rest : rest.slice(0, end)).trim();
      rest = end < 0 ? '' : rest.slice(end + 1);
    }
    const url = safeUrl(token.replace(/,+$/, ''), base);
    if (!url) continue;
    const w = descriptor.match(/^(\d+)w$/), x = descriptor.match(/^(\d*\.?\d+)x$/);
    if (descriptor && !w && !x) continue;
    const width = w ? num(w[1] ?? null) : null, density = x ? Number(x[1]) : w ? null : 1;
    if ((w && !width) || (density !== null && (!Number.isFinite(density) || density <= 0))) continue;
    out.push({ url, width, density });
  }
  return out;
}
export function bestVariant(variants: Variant[]) {
  return variants.reduce((a, b) => (b.width ?? -1) > (a.width ?? -1) ||
    ((b.width ?? -1) === (a.width ?? -1) && (b.density ?? 0) > (a.density ?? 0)) ? b : a);
}
// Keep the server rescan and the browser's original image selection in sync.
export function imageVariants(img: Pick<Element, 'getAttribute'>, base: string) {
  const variants = srcset(img.getAttribute('srcset') || '', base);
  const responsiveCount = variants.length;
  variants.push(...srcset(img.getAttribute('data-srcset') || '', base));
  for (const key of ['data-src', 'data-original', 'src']) {
    const url = safeUrl(img.getAttribute(key), base);
    if (url && !/\/(?:spacer|placeholder|transparent|blank)(?:[._/-]|$)/i.test(new URL(url).pathname)) {
      // Lazy galleries often reuse one loading graphic as every photo's src.
      variants.push({ url, width: null, density: null, fallback: key === 'src' && variants.length > responsiveCount });
    }
  }
  return variants;
}
const decoration = /(?:^|[\s_-])(?:logo|icon|avatar|ads?|advert|advertisement|sponsored|spacer|placeholder)(?:$|[\s_-])/i;
function contextualRole(img: Element, look: number | null): Role {
  let context = '';
  for (let node: Element | null = img; node && node.tagName !== 'HTML'; node = node.parentElement) {
    context += ' ' + [node.getAttribute('data-role'), node.getAttribute('class'), node.id].filter(Boolean).join(' ');
  }
  context = context.replace(/[_-]/g, ' ');
  if (/\bbackstage\b/i.test(context)) return 'backstage';
  if (/\b(detail|close[-_ ]?up)\b/i.test(context)) return 'detail';
  if (/\b(editorial|campaign)\b/i.test(context)) return 'editorial';
  if (look !== null || /\b(runway|catwalk)\b/i.test(context)) return 'runway';
  return 'unknown';
}
export function extractPage(html: string, pageUrl: string, allowTextRetention = false): ExtractedPage {
  const base = safeUrl(pageUrl);
  if (!base || !base.startsWith('https://')) throw new Error('Enter a public HTTPS source URL without access tokens.');
  if (html.length > MAX_HTML_BYTES || new TextEncoder().encode(html).byteLength > MAX_HTML_BYTES) throw new Error('HTML exceeds the 40 MB limit.');
  if (!html.trim()) throw new Error('Paste the saved page HTML first.');
  // Template contents are inert, including image, frame and script nodes.
  const template = document.createElement('template');
  template.innerHTML = html;
  const root = template.content;
  const { title, description, fields } = readShowFacts(showKeys, root, allowTextRetention, base);
  const metadata: Record<string, string> = {};
  for (const [key, value] of fields) {
    // The reader keeps up to two distinct claims per key. Preserve both
    // in the existing string map when a source disagrees with itself.
    metadata[key in metadata ? key + '[2]' : key] = value;
  }
  const pick = (...keys: string[]) => keys.map(k => metadata[k]).find(Boolean) ?? null;
  const suggestions = suggestShow({ fields, title }, base);
  const groups: { image: ExtractedImage; variants: Variant[] }[] = [];
  const conflicts = new Map<ExtractedImage, Set<'credit' | 'model'>>();
  const tags = root.querySelectorAll('img');
  let skippedImages = 0;
  for (const [i, img] of Array.from(tags).slice(0, 500).entries()) {
    if (img.closest('[hidden], [aria-hidden="true"], nav, header, footer, aside, [role="navigation"], [data-ad]')) continue;
    let decorative = false;
    for (let el: Element | null = img; el; el = el.parentElement) {
      if (decoration.test((el.getAttribute('class') || '') + ' ' + el.id)) { decorative = true; break; }
    }
    if (decorative) continue;
    const scope: Element[] = [img];
    const figure = img.closest('figure');
    for (let el = img.parentElement; el; el = el.parentElement) {
      if (el !== figure && !el.matches('[data-look-number], [data-look]')) continue;
      if (el.querySelectorAll('img').length !== 1) break;
      scope.push(el);
    }
    const captions = figure && scope.includes(figure) ? Array.from(figure.children)
      .filter(el => el.matches('figcaption:not([hidden]):not([aria-hidden="true"])'))
      .map(el => {
        const copy = el.cloneNode(true) as Element;
        copy.querySelectorAll('br').forEach(n => n.replaceWith('\n'));
        copy.querySelectorAll('[hidden], [aria-hidden="true"], script, style, template').forEach(n => n.remove());
        return copy.textContent || '';
      }) : [];
    const attributes = (...keys: string[]) => scope.flatMap(el => keys.map(key => el.getAttribute(key)));
    const evidence = photoEvidence(attributes, captions);
    const { lookNumber: look, model, credit } = evidence;
    const slideSource = validSlideSource(attributes('data-slide-source').find(Boolean), base);
    const role = evidence.role ?? contextualRole(img, look);
    const variants = imageVariants(img, base);
    if (!variants.length) { skippedImages++; continue; }
    const chosen = bestVariant(variants);
    const urls = new Set(variants.filter(v => !v.fallback).map(v => v.url));
    const same = groups.find(g => g.variants.some(v => !v.fallback && urls.has(v.url)) &&
      !(g.image.lookNumber && look && g.image.lookNumber !== look) &&
      !(g.image.role !== 'unknown' && role !== 'unknown' && g.image.role !== role));
    const caption = allowTextRetention ? clean(captions[0], 1000) : null;
    const alt = allowTextRetention ? clean(img.getAttribute('alt')) : null;
    if (same) {
      same.variants.push(...variants);
      same.image.occurrences.push(i + 1);
      same.image.lookNumber ??= look;
      for (const field of ['credit', 'model'] as const) {
        if (conflicts.get(same.image)?.has(field)) continue;
        const previous = same.image[field];
        same.image[field] = singleLabel([previous, evidence[field]]);
        if (previous && !same.image[field]) {
          const disputed = conflicts.get(same.image) ?? new Set();
          disputed.add(field);
          conflicts.set(same.image, disputed);
        }
      }
      if (slideSource) same.image.slideSource ??= slideSource;
      same.image.caption ??= caption; same.image.alt ??= alt;
      if (same.image.role === 'unknown') same.image.role = role;
      continue;
    }
    groups.push({ variants, image: {
      url: chosen.url, alternativeUrls: [], width: chosen.width,
      displayWidth: num(img.getAttribute('width')), displayHeight: num(img.getAttribute('height')),
      sourceOrder: i + 1, occurrences: [i + 1], role, ambiguous: role === 'unknown',
      lookNumber: look, credit, model, ...(slideSource ? { slideSource } : {}), caption, alt,
    } });
  }
  const images = groups.slice(0, 100).map(({image, variants}) => {
    const selected = bestVariant(variants);
    const alternatives = [...new Set(variants.map(v => v.url))].filter(u => u !== selected.url).slice(0, 20);
    return { ...image, url: selected.url, alternativeUrls: alternatives,
      width: selected.width, ambiguous: image.role === 'unknown' || (alternatives.length > 0 && selected.width === null) };
  });
  const textNodes = (selector: string, limit: number, max: number) => [...new Set(
    Array.from(root.querySelectorAll(selector)).filter(el => !el.closest('nav, header, footer, aside, [data-ad]'))
      .map(el => clean(el.textContent, max)).filter((s): s is string => !!s)
  )].slice(0, limit);
  return {
    pageUrl: base, title, description, suggestions,
    house: pick('house', 'fashion:house', 'brand'), designer: pick('designer', 'fashion:designer'),
    season: pick('season', 'fashion:season'), year: pick('year', 'fashion:year'),
    collection: pick('collection', 'collection-name', 'collectionname', 'fashion:collection'),
    metadata, headings: allowTextRetention ? textNodes('main h1, main h2, main h3, article h1, article h2, article h3', 15, 500) : [],
    excerpts: allowTextRetention ? textNodes('main p, article p', 3, 1000) : [],
    images, truncated: tags.length > 500 || groups.length > 100, skippedImages,
    hasNextPage: !!root.querySelector(
      'link[rel~="next" i][href], a[rel~="next" i][href], ' +
      ':is(.pager,.pagination) .next:not(.disabled) a[href]:not([aria-disabled="true"])',
    ),
  };
}
