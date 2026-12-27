import { MAX_HTML_BYTES } from './html-limits';

// Offline extraction of user-supplied HTML. Never attach parsed nodes to the live DOM.
type Role = 'runway' | 'detail' | 'backstage' | 'editorial' | 'unknown';
type Variant = { url: string; width: number | null; density: number | null };
export type ExtractedImage = {
  url: string; alternativeUrls: string[]; width: number | null;
  displayWidth: number | null; displayHeight: number | null;
  sourceOrder: number; occurrences: number[]; role: Role; ambiguous: boolean;
  lookNumber: number | null; credit: string | null; caption: string | null; alt: string | null;
};
export type ExtractedPage = {
  pageUrl: string; title: string | null; description: string | null;
  house: string | null; designer: string | null; season: string | null;
  year: string | null; collection: string | null;
  metadata: Record<string, string>; headings: string[]; excerpts: string[];
  images: ExtractedImage[]; truncated: boolean;
};
const clean = (value: unknown, max = 500) =>
  typeof value === 'string' || typeof value === 'number'
    ? String(value).replace(/\s+/g, ' ').trim().slice(0, max) || null : null;
function safeUrl(value: string | null, base?: string) {
  if (!value || value.length > 4096) return null;
  try {
    const u = new URL(value, base);
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) return null;
    // Do not persist URLs carrying obvious authentication or signature secrets.
    if ([...u.searchParams.keys()].some(k => /^(?:token|access_token|auth|authorization|signature|sig|x-amz-.*|x-goog-.*)$/i.test(k))) return null;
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
function bestVariant(variants: Variant[]) {
  return variants.reduce((a, b) => (b.width ?? -1) > (a.width ?? -1) ||
    ((b.width ?? -1) === (a.width ?? -1) && (b.density ?? 0) > (a.density ?? 0)) ? b : a);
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
  const meta = new Map<string, string>();
  const factualKeys = ['designer', 'house', 'brand', 'fashion:designer', 'fashion:house', 'season',
    'fashion:season', 'year', 'fashion:year', 'collection', 'collection-name', 'collectionname',
    'fashion:collection', 'runwaylocation', 'location', 'photographer', 'credit', 'datepublished'];
  for (const el of root.querySelectorAll('meta[content]')) {
    const key = (el.getAttribute('name') || el.getAttribute('property') || el.getAttribute('itemprop') || '').toLowerCase();
    const value = clean(el.getAttribute('content'), 1000);
    if (key && value && !meta.has(key)) meta.set(key, value);
  }
  const metadata: Record<string, string> = {};
  for (const key of factualKeys) { const value = meta.get(key); if (value) metadata[key] = value; }
  const pick = (...keys: string[]) => keys.map(k => metadata[k] || meta.get(k)).find(Boolean) ?? null;
  let title = pick('og:title', 'twitter:title') || clean(root.querySelector('title')?.textContent);
  let description = allowTextRetention ? pick('description', 'og:description', 'twitter:description') : null;
  const inspect = (value: unknown, depth = 0): void => {
    if (depth > 3 || !value || typeof value !== 'object') return;
    if (Array.isArray(value)) { value.slice(0, 50).forEach(v => inspect(v, depth + 1)); return; }
    const item = value as Record<string, unknown>;
    const kind = Array.isArray(item['@type']) ? item['@type'].join(' ') : String(item['@type'] ?? '');
    if (!kind || /Collection|WebPage|FashionShow|Event|Article/i.test(kind)) {
      for (const [k, v] of Object.entries(item)) {
        const key = k.toLowerCase(), text = clean(v, 1000);
        if (factualKeys.includes(key) && text && !metadata[key]) metadata[key] = text;
      }
      title ||= clean(item['headline']);
      if (allowTextRetention) description ||= clean(item['description'], 1000);
    }
    if (Array.isArray(item['@graph'])) inspect(item['@graph'], depth + 1);
  };
  for (const script of Array.from(root.querySelectorAll('script[type="application/ld+json"]')).slice(0, 20)) {
    const raw = script.textContent ?? '';
    if (raw.length <= 200000) try { inspect(JSON.parse(raw)); } catch { /* malformed metadata */ }
  }
  const groups: { image: ExtractedImage; variants: Variant[] }[] = [];
  const tags = root.querySelectorAll('img');
  for (const [i, img] of Array.from(tags).slice(0, 500).entries()) {
    if (img.closest('nav, header, footer, aside, [role="navigation"], [data-ad]')) continue;
    let decorative = false;
    for (let el: Element | null = img; el; el = el.parentElement) {
      if (decoration.test((el.getAttribute('class') || '') + ' ' + el.id)) { decorative = true; break; }
    }
    if (decorative) continue;
    const figure = img.closest('figure, [data-look-number], [data-look]');
    const attr = (key: string) => img.getAttribute(key) || figure?.getAttribute(key) || null;
    const look = num(attr('data-look-number') || attr('data-look'));
    const role = contextualRole(img, look);
    const variants = [...srcset(img.getAttribute('srcset') || '', base), ...srcset(img.getAttribute('data-srcset') || '', base)];
    for (const key of ['data-src', 'data-original', 'src']) {
      const url = safeUrl(img.getAttribute(key), base);
      if (url && !/\/(?:spacer|placeholder|transparent|blank)(?:[._/-]|$)/i.test(new URL(url).pathname)) variants.push({ url, width: null, density: null });
    }
    if (!variants.length) continue;
    const chosen = bestVariant(variants);
    const urls = new Set(variants.map(v => v.url));
    const same = groups.find(g => g.variants.some(v => urls.has(v.url)) &&
      !(g.image.lookNumber && look && g.image.lookNumber !== look) &&
      !(g.image.role !== 'unknown' && role !== 'unknown' && g.image.role !== role));
    const credit = clean(attr('data-credit'), 1000);
    const caption = allowTextRetention ? clean(figure?.querySelector('figcaption')?.textContent, 1000) : null;
    const alt = allowTextRetention ? clean(img.getAttribute('alt')) : null;
    if (same) {
      same.variants.push(...variants);
      same.image.occurrences.push(i + 1);
      same.image.lookNumber ??= look;
      same.image.credit ??= credit; same.image.caption ??= caption; same.image.alt ??= alt;
      if (same.image.role === 'unknown') same.image.role = role;
      continue;
    }
    groups.push({ variants, image: {
      url: chosen.url, alternativeUrls: [], width: chosen.width,
      displayWidth: num(img.getAttribute('width')), displayHeight: num(img.getAttribute('height')),
      sourceOrder: i + 1, occurrences: [i + 1], role, ambiguous: role === 'unknown',
      lookNumber: look, credit, caption, alt,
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
    pageUrl: base, title, description,
    house: pick('house', 'fashion:house', 'brand'), designer: pick('designer', 'fashion:designer'),
    season: pick('season', 'fashion:season'), year: pick('year', 'fashion:year'),
    collection: pick('collection', 'collection-name', 'collectionname', 'fashion:collection'),
    metadata, headings: allowTextRetention ? textNodes('main h1, main h2, main h3, article h1, article h2, article h3', 15, 500) : [],
    excerpts: allowTextRetention ? textNodes('main p, article p', 3, 1000) : [],
    images, truncated: tags.length > 500 || groups.length > 100,
  };
}
