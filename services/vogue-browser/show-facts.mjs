// Shared by saved HTML, the bookmarklet and the browser service. Playwright
// serializes the function by itself, so pass the allowlist as an argument.
export const showKeys = [
  'designer', 'house', 'brand', 'fashion:designer', 'fashion:house', 'season',
  'fashion:season', 'year', 'fashion:year', 'collection', 'collection-name',
  'collectionname', 'fashion:collection', 'runwaylocation', 'location',
  'photographer', 'credit', 'datepublished',
];

export function readShowFacts(keys, root = document, retainText = false, pageUrl = root.URL) {
  const clean = value => typeof value === 'string' || typeof value === 'number'
    ? String(value).replace(/\s+/g, ' ').trim().slice(0, 1000) || null : null;
  const fields = [];
  const meta = new Map();
  function add(key, value) {
    if (!keys.includes(key)) return;
    const text = clean(value);
    // Keep competing values for review, with bounded space per field.
    if (text && !fields.some(([k, v]) => k === key && v === text) &&
        fields.filter(([k]) => k === key).length < 2) fields.push([key, text]);
  }
  for (const el of root.querySelectorAll('meta[content]')) {
    if (el.closest('aside, nav, footer, [data-ad], [itemtype$="/Product"]')) continue;
    const key = (el.getAttribute('name') || el.getAttribute('property') || el.getAttribute('itemprop') || '').toLowerCase();
    const value = clean(el.getAttribute('content'));
    if (!value) continue;
    if (!meta.has(key)) meta.set(key, value);
    add(key, value);
  }
  let title = meta.get('og:title') || meta.get('twitter:title') || clean(root.querySelector('title')?.textContent);
  let description = retainText ? meta.get('description') || meta.get('og:description') || meta.get('twitter:description') || null : null;
  // A JSON-LD graph can include neighbouring runway shows. Only compare
  // explicit collection routes, never an author URL or a photo identifier.
  function runwayPath(value) {
    if (typeof value !== 'string' || !value) return null;
    try {
      const url = new URL(value, pageUrl);
      if (url.origin !== 'https://www.vogue.com') return null;
      return url.pathname.match(/^\/fashion-shows\/[\w-]+\/[\w-]+(?=\/|$)/i)?.[0].toLowerCase() ?? null;
    } catch { return null; }
  }
  const showPath = runwayPath(pageUrl);
  // The runway heading's own deck names the designers. The review and
  // article bylines are separate, even though both start with "By".
  if (showPath && new URL(pageUrl).pathname.replace(/\/$/, '') === showPath) {
    const heading = root.querySelector('main header[data-testid="BundleHeader"] [class*="BundleHeaderHedDekBlock"] > h1[data-testid="bundle-header"]');
    const deck = heading?.parentElement;
    if (deck && !deck.closest('[hidden], [aria-hidden="true"], aside, nav, [data-ad]')) {
      for (const line of deck.querySelectorAll(':scope > p[class*="BundleHeaderDekText"]:not([hidden]):not([aria-hidden="true"])')) {
        if (line.matches('[class*="Byline"], [itemprop="author"]') || line.querySelector('[rel="author"], [itemprop="author"]')) continue;
        const value = clean(line.textContent)?.match(/^By\s+(.{1,200})$/i)?.[1];
        if (value) add('designer', value);
      }
    }
  }
  function inspect(node, depth = 0) {
    if (depth > 3 || !node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.slice(0, 50).forEach(child => inspect(child, depth + 1));
      return;
    }
    const kind = [node['@type']].flat().filter(v => typeof v === 'string');
    if (showPath && [node.url, node['@id']].some(value => {
      const path = runwayPath(value);
      return path && path !== showPath;
    })) return;
    if (!kind.length || kind.some(v => /^(?:https?:\/\/schema\.org\/)?(?:Collection(?:Page)?|WebPage|FashionShow|Event|Article|NewsArticle)$/i.test(v))) {
      for (const [k, v] of Object.entries(node)) {
        const key = k.toLowerCase();
        if (!keys.includes(key)) continue;
        // Only explicitly named fields. Page authors, publishers and image
        // credits are never designers. Do not follow links or nested products.
        for (const item of (Array.isArray(v) ? v.slice(0, 2) : [v])) add(key, item?.name ?? item);
      }
      title ||= clean(node.headline) || (kind.some(k => /(?:FashionShow|Event|CollectionPage)$/i.test(k)) && clean(node.name)) || null;
      if (retainText) description ||= clean(node.description);
    }
    if (Array.isArray(node['@graph'])) inspect(node['@graph'], depth + 1);
  }
  for (const el of Array.from(root.querySelectorAll('script[type="application/ld+json"]')).slice(0, 20)) {
    if (el.closest('aside, nav, footer, [data-ad], [itemtype$="/Product"]')) continue;
    const json = el.textContent || '';
    if (json.length <= 200000) try { inspect(JSON.parse(json)); } catch { /* Ignore malformed structured data. */ }
  }
  return { title, fields, description };
}
