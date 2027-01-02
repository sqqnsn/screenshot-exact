import { readActiveRunwayPhoto, vogueSubscriberWallVisible } from './slide-labels.mjs';
export { readActiveRunwayPhoto, vogueSubscriberWallVisible };
import { readShowFacts, showKeys } from './show-facts.mjs';

// Browser-independent traversal. The port owns navigation and DOM access.
export function collectionUrl(input) {
  try {
    const u = new URL(input);
    if (u.protocol !== 'https:' || u.hostname !== 'www.vogue.com' ||
        u.username || u.password || u.port || u.search ||
        !/^\/fashion-shows\/[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9][A-Za-z0-9-]*\/?$/.test(u.pathname)) return null;
    u.hash = '';
    return u.href;
  } catch { return null; }
}

export function photoUrl(input) {
  try {
    const u = new URL(input);
    if (u.protocol !== 'https:' || u.hostname !== 'assets.vogue.com' ||
        u.username || u.password || u.port || !u.pathname.startsWith('/photos/')) return null;
    if ([...u.searchParams.keys()].some(k => /^(?:token|access_token|auth|authorization|signature|sig|password|session|sessionid|key|api[-_]?key|jwt|secret|x-amz-.*|x-goog-.*)$/i.test(k))) return null;
    u.hash = '';
    return u.href;
  } catch { return null; }
}

function variant(raw) {
  const url = photoUrl(raw);
  if (!url) return null;
  const u = new URL(url);
  let path = u.pathname;
  try { path = decodeURIComponent(path); } catch {}
  const width = Number(path.match(/(?:^|[\/,])w_(\d+)/i)?.[1] ||
    u.searchParams.get('w') || u.searchParams.get('width') || 0);
  // Vogue photo IDs remain stable across CDN resize paths.
  const id = path.split('/')[2] + '/' + path.split('/').pop();
  return { url, id, width: Number.isFinite(width) && width > 0 ? width : 0 };
}

// Runs on the landing page before navigation. A numbered link or an image
// description alone cannot supply a look. Read its own explicit label.
export function readLandingLooks(expected, root = document) {
  const links = [];
  for (const link of root.querySelectorAll('main a[href*="/slideshow/collection"]')) {
    if (links.length >= 100) break;
    if (link.closest('aside, nav, footer, [data-ad], [hidden], [aria-hidden="true"]')) continue;
    try {
      const target = new URL(link.getAttribute('href'), expected);
      if (target.username || target.password || target.search || (target.origin + target.pathname).replace(/\/$/, '') !== expected) continue;
      const images = link.querySelectorAll('img');
      if (images.length !== 1) continue;
      const labels = new Set();
      for (const el of [link, ...link.querySelectorAll('figcaption, span, div, p, strong, small')]) {
        if (el.closest('[hidden], [aria-hidden="true"]')) continue;
        for (const value of [el.textContent, el.getAttribute('aria-label')]) {
          const look = value?.trim().match(/^Look\s*#?\s*(\d{1,3})$/i);
          if (look && +look[1] > 0) labels.add(+look[1]);
        }
      }
      if (labels.size !== 1) continue;
      const img = images[0];
      const src = img.currentSrc || img.getAttribute('src') || img.getAttribute('data-src');
      links.push({ src, lookNumber: [...labels][0] });
    } catch { /* Ignore malformed or unrelated links. */ }
  }
  return links;
}

export async function walkGallery(port, url, { maxSlides = 200, deadlineMs = 90000, pacingMs = 700, reviewSlides = false } = {}) {
  const warnings = [];
  const photos = new Map();
  const fingerprints = new Set();
  const deadline = Date.now() + deadlineMs;
  let slidesRead = 0, stoppedBecause = 'max-slides', viewAllSelector = null, nextSelector = null;
  const galleryTotals = new Set();
  const positions = new Set();
  await port.open(url);
  const restricted = () => ({ ok: false, code: 'BROWSER_SOURCE_RESTRICTED',
    message: 'Vogue showed a subscription screen in the browser used for this scan. You may still be able to see the gallery in your own browser.', warnings });
  // The two Harvester buttons use the grid. Subscription copy beside a
  // working grid only matters for the separate opt-in slide review.
  if (reviewSlides && await port.accessRestricted?.()) return restricted();
  // The slideshow can replace the title and remove the show metadata.
  const facts = await port.metadata?.();
  const cards = [...(await port.landingLooks?.() ?? [])];
  viewAllSelector = await port.viewAll(reviewSlides, expanded => cards.push(...expanded));
  const landing = new Map();
  for (const card of cards) {
    const v = variant(card.src);
    if (!v || !Number.isSafeInteger(card.lookNumber) || card.lookNumber < 1) continue;
    const prior = landing.get(v.id);
    landing.set(v.id, prior === undefined || prior?.lookNumber === card.lookNumber ? { ...v, lookNumber: card.lookNumber } : null);
  }
  if (viewAllSelector) await port.wait(Math.min(pacingMs, 1500));
  if (!viewAllSelector) warnings.push('No verified runway slideshow link was found.');
  for (let n = 0; n < maxSlides; n++) {
    if (Date.now() >= deadline) { stoppedBecause = 'deadline'; break; }
    const restrictedView = reviewSlides && await port.accessRestricted?.();
    // A subscriber-only full-size canvas can sit beside a public thumbnail
    // strip. Never read the canvas, navigate it, or interact with a modal.
    const slide = restrictedView ? await port.visibleThumbnails?.() ?? [] : await port.read();
    if (restrictedView && !slide.length) { stoppedBecause = 'access-restricted'; break; }
    const valid = slide.flatMap(image => {
      const variants = [image.src, ...(image.alternatives || [])].map(variant).filter(Boolean);
      return variants.length ? [{ image, variants }] : [];
    });
    if (!valid.length) { stoppedBecause = 'no-slides'; break; }
    // A static grid can contain many photos; compare the visible set, not just new URLs.
    const fingerprint = [...new Set(valid.flatMap(v => v.variants.map(x => x.id + ':' + (v.image.lookNumber || ''))))].sort().join('|');
    slidesRead++;
    for (const { image, variants } of valid) {
      if (Number.isInteger(image.galleryTotal) && image.galleryTotal > 0) {
        galleryTotals.add(image.galleryTotal);
        // One look can occupy several positions in the slideshow. Older
        // ports expose only the counter as lookNumber.
        const position = image.galleryPosition ?? image.lookNumber;
        if (Number.isInteger(position) && position > 0 && position <= image.galleryTotal) positions.add(position);
      }
      for (const v of variants) {
        // A CDN variant is a duplicate only within a compatible look.
        const first = photos.get(v.id);
        const key = first?.lookNumber && image.lookNumber && first.lookNumber !== image.lookNumber
          ? v.id + '|' + image.lookNumber : v.id;
        if (!photos.has(key) && photos.size >= 100) continue;
        let p = photos.get(key);
        if (!p) {
          p = { url: v.url, width: v.width, alternatives: new Set(), lookNumber: image.lookNumber || null,
            galleryPosition: image.galleryPosition, lookDocumented: image.lookDocumented !== false, role: image.role,
            model: image.model || null,
            credit: image.credit || null, caption: image.caption || null, alt: image.alt || null };
          photos.set(key, p);
        } else {
          if (v.width > p.width) { p.alternatives.add(p.url); p.url = v.url; p.width = v.width; }
          else if (v.url !== p.url) p.alternatives.add(v.url);
          p.lookNumber ||= image.lookNumber || null;
          p.galleryPosition ??= image.galleryPosition;
          if (image.lookDocumented === true) p.lookDocumented = true;
          if (p.role !== null && image.role) p.role = p.role && p.role !== image.role ? null : image.role;
          p.credit ||= image.credit || null;
          p.model ||= image.model || null;
        }
      }
    }
    if (restrictedView) { stoppedBecause = 'access-restricted'; break; }
    // A complete numbered thumbnail grid needs no additional carousel clicks.
    if (galleryTotals.size === 1) {
      const total = [...galleryTotals][0];
      if (total <= 100 && positions.size === total && photos.size >= total) {
        stoppedBecause = 'gallery-complete'; break;
      }
    }
    if (photos.size >= 100) { stoppedBecause = 'image-limit'; break; }
    if (fingerprints.has(fingerprint)) { stoppedBecause = 'repeat'; break; }
    fingerprints.add(fingerprint);
    if (n === maxSlides - 1) break;
    nextSelector = await port.next();
    if (!nextSelector) {
      stoppedBecause = 'navigation-ended';
      warnings.push('No enabled next control matched. Confirm the gallery is complete.');
      break;
    }
    await port.wait(pacingMs);
  }
  // Keep public cards if no slideshow was accessible. Never use the
  // position of a card to label a different photo.
  if (!photos.size || stoppedBecause === 'access-restricted') {
    for (const [id, card] of landing) {
      if (!card || photos.has(id) || photos.size >= 100) continue;
      photos.set(id, { ...card, alternatives: new Set(), lookDocumented: true, credit: null, alt: null, caption: null });
    }
  }
  const images = [...photos.values()].sort((a, b) =>
    (a.galleryPosition ?? a.lookNumber ?? Infinity) - (b.galleryPosition ?? b.lookNumber ?? Infinity)).map((p, i) => ({
    url: p.url, width: p.width, alternativeUrls: [...p.alternatives].filter(u => u !== p.url).slice(0, 20),
    lookNumber: p.lookNumber, ...(!p.lookDocumented ? { lookDocumented: false } : {}),
    ...(p.model ? { model: p.model } : {}), ...(p.role ? { role: p.role } : {}), credit: p.credit, caption: p.caption, alt: p.alt, sourceOrder: i + 1,
  }));
  if (images.some(i => !i.width)) warnings.push('Some image sizes could not be determined.');
  if (slidesRead && stoppedBecause === 'no-slides') warnings.push('The next view had no supported photos. The gallery may be incomplete.');
  if (galleryTotals.size > 1) warnings.push('The displayed gallery totals disagree. Confirm the selected looks.');
  if (galleryTotals.size === 1 && stoppedBecause !== 'gallery-complete') {
    const [total] = galleryTotals;
    if (positions.size < total) warnings.push(`Incomplete gallery. Found ${positions.size} of ${total} slide positions.`);
  }
  if (stoppedBecause === 'deadline' || stoppedBecause === 'max-slides' || stoppedBecause === 'image-limit') warnings.push('The walk hit a limit and may be incomplete.');
  if (stoppedBecause === 'repeat') warnings.push('A slide repeated; the gallery may have looped or failed to advance.');
  if (stoppedBecause === 'access-restricted' && !images.length) return restricted();
  if (!images.length) return { ok: false, code: 'NO_IMAGES_FOUND',
    message: 'No supported gallery images were found. Check the selector diagnostics.', warnings,
    diagnostics: { viewAllSelector, nextSelector, stoppedBecause, slidesRead } };
  const photoDetails = [], angles = [];
  // Distinct images may document one look. The reverse is ambiguous.
  const photoCounts = new Map();
  for (const image of images) {
    const id = variant(image.url).id;
    photoCounts.set(id, (photoCounts.get(id) ?? 0) + 1);
  }
  for (const image of images) {
    const id = variant(image.url).id;
    const card = landing.get(id);
    if (photoCounts.get(id) !== 1 || !card) continue;
    if (image.lookDocumented !== false && image.lookNumber !== card.lookNumber) {
      image.lookDocumented = false;
      image.disputedLook = true;
      continue;
    }
    image.landingLook = true;
    image.lookNumber = card.lookNumber;
    delete image.lookDocumented;
  }
  // Both Harvester actions use the original grid walk. Preserve a label
  // already on screen only for the matching image. No thumbnail clicks.
  if (!reviewSlides && slidesRead && port.visiblePhoto) {
    const active = await port.visiblePhoto().catch(() => null);
    const id = variant(active?.src)?.id;
    const image = id && photoCounts.get(id) === 1 && images.find(p => variant(p.url).id === id);
    if (image && !image.disputedLook && sameRunwayGallery(active.sourceUrl, url) &&
        (active.lookNumber == null || image.lookDocumented === false || active.lookNumber === image.lookNumber)) {
      if (active.lookNumber) {
        image.lookNumber = active.lookNumber;
        delete image.lookDocumented;
      }
      if (image.lookNumber && (active.credit || active.model || active.lookNumber)) {
        photoDetails.push({ url: image.url, sourceUrl: active.sourceUrl, lookNumber: image.lookNumber,
          credit: active.credit, model: active.model, ...(image.lookDocumented === false ? { lookDocumented: false } : {}) });
      }
    }
  }
  // Compatibility for older direct service callers that explicitly request
  // a per-slide review. The Eye never requests this mode.
  if (reviewSlides) {
    for (const image of images) {
      if (stoppedBecause === 'access-restricted') break;
      if (Date.now() >= deadline) { stoppedBecause = 'deadline'; break; }
      const id = variant(image.url).id;
      if (!image.lookNumber || image.disputedLook || photoCounts.get(id) !== 1) continue;
      let detail;
      try {
        if (await port.accessRestricted?.()) { stoppedBecause = 'access-restricted'; break; }
        detail = await port.inspectLook(image.lookNumber, id, deadline);
        if (await port.accessRestricted?.()) { stoppedBecause = 'access-restricted'; break; }
      } catch {
        stoppedBecause = 'labels-incomplete';
        break;
      }
      if (!detail || !sameRunwayGallery(detail.sourceUrl, url)) continue;
      if (detail.lookNumber != null) {
        if (!Number.isInteger(detail.lookNumber) || detail.lookNumber <= 0 ||
            (image.lookDocumented !== false && detail.lookNumber !== image.lookNumber)) {
          image.lookDocumented = false;
          delete image.landingLook;
          continue;
        }
        image.lookNumber = detail.lookNumber;
        delete image.lookDocumented;
      }
      const pair = { url: image.url, lookNumber: image.lookNumber, sourceUrl: detail.sourceUrl };
      const documented = image.lookDocumented !== false;
      photoDetails.push({ ...pair, credit: detail.credit ?? null, model: detail.model ?? null,
        ...(!documented ? { lookDocumented: false } : {}) });
      if (documented && ['detail', 'runway'].includes(image.role)) angles.push({ ...pair, role: image.role });
    }
    if (photoDetails.length < images.length) {
      if (stoppedBecause === 'gallery-complete') stoppedBecause = 'labels-incomplete';
      warnings.push(`Checked ${photoDetails.length} of ${images.length} found photos for credits and models. Some slides could not be verified.`);
    }
  }
  if (stoppedBecause === 'access-restricted' || (!slidesRead && stoppedBecause === 'no-slides')) {
    const total = await port.visibleTotal?.();
    const count = total > images.length ? images.length + ' of ' + total : String(images.length);
    const reason = stoppedBecause === 'access-restricted' ? 'Vogue showed a subscription screen. ' : '';
    warnings.push(reason + 'Found ' + count + ' public photos' +
      (slidesRead ? '.' : ' on the collection page only.'));
  }
  return { ok: true, images, slidesRead, stoppedBecause, warnings,
    title: facts?.title ?? 'Vogue collection', fields: facts?.fields ?? [],
    ...(reviewSlides ? { photoDetails, angles } : photoDetails.length ? { photoDetails } : {}),
    diagnostics: { viewAllSelector, nextSelector } };
}

// Only the requested collection and its dedicated runway slideshow can be opened.
export function runwayGalleryUrl(input) {
  const url = collectionUrl(input);
  return url ? url.replace(/\/$/, '') + '/slideshow/collection' : null;
}

export function sameRunwayGallery(input, collection) {
  if (typeof input !== 'string' || !input || typeof collection !== 'string') return false;
  try {
    const u = new URL(input, collection);
    const expected = runwayGalleryUrl(collection);
    if (!expected || u.protocol !== 'https:' || u.username || u.password || u.port || u.search) return false;
    u.hash = '';
    return u.href.replace(/\/$/, '') === expected;
  } catch { return false; }
}

// Runs in the slideshow document. Require a documented look number, or an image
// variant of an already-numbered look. Never sweep the main collection page.
export function readRunwayPhotos(visibleStripOnly = false) {
  const scope = visibleStripOnly ? document.querySelector('[data-testid="expanded-filmstrip"]') :
    document.querySelector('main') || document.body;
  if (!scope) return [];
  if (visibleStripOnly && (scope.closest('[data-testid="expanded-canvas"], [inert]') ||
      Array.from(document.querySelectorAll('dialog[open], [aria-modal="true"]')).some(el => el.getClientRects().length))) return [];
  const entries = [];
  const lookIndex = (value, bare = false) => {
    const text = (value || '').trim().replace(/\s+/g, ' ');
    const match = text.match(/^Look\s*#?\s*(\d{1,3})(?:\s*[-–—:]\s*(?:runway|detail|close[- ]?up))?$/i) ||
      text.match(/^(\d{1,3})\s*\/\s*(\d{1,3})$/) ||
      (bare ? text.match(/^(\d{1,3})$/) : null);
    const position = Number(match?.[1]);
    return position > 0 && (!match?.[2] || position <= Number(match[2])) ?
      { number: position, total: match[2] ? Number(match[2]) : null } : null;
  };
  const id = value => {
    try {
      const u = new URL(value, document.baseURI);
      if (u.protocol !== 'https:' || u.hostname !== 'assets.vogue.com' || !u.pathname.startsWith('/photos/')) return null;
      const parts = decodeURIComponent(u.pathname).split('/');
      return parts[2] + '/' + parts.at(-1);
    } catch { return null; }
  };
  const gallery = location.href.split('#')[0].replace(/\/$/, '');
  // Prefer the runway grid and its filmstrip over other numbered cards.
  const grid = scope.querySelectorAll('[class*="RunwayGalleryGridWrapper"] img, [data-testid="expanded-filmstrip"] img');
  for (const img of grid.length ? grid : scope.querySelectorAll('img')) {
    if (img.closest('nav,header,footer,aside,[data-ad],[hidden],[inert],[aria-hidden="true"]')) continue;
    // Related galleries can also have numbered thumbnails inside the page.
    const link = img.closest('a[href]');
    if (link && link.href.split('#')[0].replace(/\/$/, '') !== gallery) continue;
    if (visibleStripOnly) {
      // Only accept already displayed thumbnails at unobstructed points.
      const rect = img.getBoundingClientRect();
      const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
      if (!rect.width || !rect.height || !img.complete || !img.naturalWidth ||
          !img.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ||
          document.elementFromPoint(x, y) !== img) continue;
    }
    const src = img.currentSrc || img.getAttribute('src') || img.getAttribute('data-src') || '';
    const alternatives = [];
    for (const attr of visibleStripOnly ? [] : ['srcset', 'data-srcset']) {
      const tokens = (img.getAttribute(attr) || '').match(/https?:\/\/\S+/g) || [];
      alternatives.push(...tokens.map(t => t.replace(/,+$/, '')));
    }
    for (const attr of visibleStripOnly ? [] : ['src', 'data-src', 'data-original']) {
      const value = img.getAttribute(attr);
      if (value) alternatives.push(value);
    }
    const key = id(src) || alternatives.map(id).find(Boolean);
    if (!key) continue;
    const matching = alternatives.filter(url => id(url) === key);
    let look = null, counter = null, conflict = false;
    const roles = new Set(), credits = new Set(), models = new Set();
    for (let element = img, depth = 0; element && element !== scope && depth < 8; element = element.parentElement, depth++) {
      if (element !== img && element.querySelectorAll('img').length !== 1) break;
      const matches = [lookIndex(element.textContent), lookIndex(element.getAttribute('data-look-number'), true),
        lookIndex(element.getAttribute('data-look'), true), lookIndex(element.getAttribute('aria-label'))];
      for (const match of matches.filter(Boolean)) {
        if (match.total) {
          if (counter && (counter.number !== match.number || counter.total !== match.total)) conflict = true;
          counter = match;
        } else {
          if (look && look !== match.number) conflict = true;
          look = match.number;
        }
      }
      const label = ['data-angle', 'data-view', 'data-role', 'aria-label', 'class'].map(a => element.getAttribute(a)).join(' ').replace(/[_-]/g, ' ');
      if (/\b(detail|close ?up)\b/i.test(label)) roles.add('detail');
      else if (/\brunway\b/i.test(label) ||
          /^(front|side|back|rear|profile)$/i.test(element.getAttribute('data-angle') || element.getAttribute('data-view'))) roles.add('runway');
      for (const attr of ['data-credit', 'data-photographer']) {
        const value = element.getAttribute(attr)?.trim();
        if (value) credits.add(value);
      }
      for (const attr of ['data-model', 'data-model-name']) {
        const value = element.getAttribute(attr)?.trim();
        if (value) models.add(value);
      }
    }
    if (conflict) continue;
    entries.push({ lookDocumented: !!look, ...(roles.size === 1 ? { role: [...roles][0] } : {}),
      src: id(src) === key ? src : matching[0], alternatives: matching, key,
      lookNumber: look ?? counter?.number ?? null, galleryPosition: counter?.number ?? null,
      galleryTotal: counter?.total ?? null,
      credit: credits.size === 1 ? [...credits][0] : null,
      model: models.size === 1 ? [...models][0] : null, alt: img.getAttribute('alt') || null });
  }
  const known = new Map();
  for (const entry of entries) {
    if (!entry.lookNumber) continue;
    const previous = known.get(entry.key);
    if (!previous || entry.lookDocumented) known.set(entry.key, entry);
  }
  return entries.flatMap(({ key, ...entry }) => {
    const best = known.get(key);
    if (!best) return [];
    if ((!entry.lookDocumented && best.lookDocumented) || !entry.lookNumber) {
      entry.lookNumber = best.lookNumber;
      entry.lookDocumented = best.lookDocumented;
    }
    return [entry];
  }).sort((a, b) => a.lookNumber - b.lookNumber);
}

// The browser port only navigates to the validated collection or its runway
// slideshow. Other document navigations and non-Vogue requests are blocked.
export async function createPlaywrightPort(browser) {
  const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: false });
  let target = null;
  try {
    await context.route('**/*', async route => {
      const req = route.request();
      let u;
      try { u = new URL(req.url()); } catch { return route.abort(); }
      if (u.protocol !== 'https:' || u.username || u.password || u.port ||
          !(u.hostname === 'vogue.com' || u.hostname.endsWith('.vogue.com'))) return route.abort();
      if (req.isNavigationRequest() && (!target ||
          (collectionUrl(u.href)?.replace(/\/$/, '') !== target.replace(/\/$/, '') && !sameRunwayGallery(u.href, target)))) return route.abort();
      return route.continue();
    });
    await context.routeWebSocket('**/*', socket => socket.close());
    const page = await context.newPage();
    const visibleClick = async selectors => {
      for (const selector of selectors) {
        const loc = page.locator(selector);
        const count = Math.min(await loc.count(), 20);
        for (let i = 0; i < count; i++) {
          const el = loc.nth(i);
          if (!await el.isVisible() || !await el.isEnabled()) continue;
          try { await el.click({ timeout: 3000 }); return selector; } catch {}
        }
      }
      return null;
    };
    const expandRunwayGrid = async () => {
      if (sameRunwayGallery(page.url(), target)) {
        await visibleClick(['button:text-is("Show Collection")', '[role="button"]:text-is("Show Collection")']);
      }
    };
    const accessRestricted = () => page.evaluate(vogueSubscriberWallVisible);
    // Collection, Backstage and related shows have identical button text.
    // A button without an href belongs only to its own group of cards.
    const findViewAll = async () => {
      for (const role of ['button', 'link']) {
        const controls = page.getByRole(role, { name: /^view all$/i });
        const count = Math.min(await controls.count(), 20);
        for (let i = 0; i < count; i++) {
          const control = controls.nth(i);
          if (!await control.isVisible() || !await control.isEnabled()) continue;
          const destinations = await control.evaluate(el => {
            const link = el.closest('a[href]');
            if (link) return [link.href];
            const group = el.closest('[data-testid="ContentWithCTA"], [class*="ContentWithCTAWrapper"], [class*="RunwayShowGalleryItemsCollection"]');
            if (!group) return [];
            return Array.from(group.querySelectorAll('a[href*="/fashion-shows/"], a[href*="/slideshow/"]'), a => a.href);
          });
          if (!destinations.length || !destinations.every(href => sameRunwayGallery(href, target))) continue;
          return { control, role };
        }
      }
      return null;
    };
    return {
      async open(url) {
        target = collectionUrl(url);
        if (!target) throw new Error('Unsupported Vogue collection URL.');
        const response = await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 20000 });
        if (!response || response.status() >= 400) throw new Error('Vogue refused or could not load the collection.');
        await page.waitForTimeout(1000);
      },
      async viewAll(reviewSlides = false, onExpanded) {
        if (reviewSlides && await accessRestricted()) return null;
        if (sameRunwayGallery(page.url(), target)) {
          await expandRunwayGrid();
          return 'runway-slideshow';
        }
        if (collectionUrl(page.url())?.replace(/\/$/, '') !== target.replace(/\/$/, '')) {
          throw new Error('The requested Vogue collection was not loaded.');
        }
        const expected = runwayGalleryUrl(target);
        const trigger = await findViewAll();
        if (trigger) {
          const { control, role } = trigger;
          await control.click({ timeout: 5000 });
          // A JS button can update the URL just after the click resolves.
          if (!sameRunwayGallery(page.url(), target)) {
            await page.waitForURL(url => sameRunwayGallery(url.href, target),
              { waitUntil: 'domcontentloaded', timeout: 3000 }).catch(error => {
                if (error.name !== 'TimeoutError') throw error;
              });
          }
          if (sameRunwayGallery(page.url(), target)) {
            if (!reviewSlides || !await accessRestricted()) await expandRunwayGrid();
            return 'runway-view-all-' + role;
          }
          if (collectionUrl(page.url())?.replace(/\/$/, '') !== target.replace(/\/$/, '')) {
            throw new Error('View all left the requested Vogue collection.');
          }
          // Some shows expand the cards in place. Keep their explicit labels
          // before opening the slideshow. Never try a second View all button.
          onExpanded?.(await page.evaluate(readLandingLooks, expected));
        }
        // The slideshow is Vogue's public, collection-specific runway page.
        // Require an actual matching link on the page before following it.
        const verifiedLink = await page.locator('a[href]').evaluateAll((anchors, url) =>
          anchors.some(anchor => {
            try {
              const href = new URL(anchor.href);
              if (href.search || href.username || href.password || href.port) return false;
              href.hash = '';
              return href.href.replace(/\/$/, '') === url;
            } catch { return false; }
          }), expected);
        if (!verifiedLink) return null;
        const response = await page.goto(expected, { waitUntil: 'domcontentloaded', timeout: 20000 });
        if (!response || response.status() >= 400 || !sameRunwayGallery(page.url(), target)) {
          throw new Error('Runway slideshow did not load.');
        }
        await page.waitForTimeout(1000);
        // Some slideshow layouts hide the collection thumbnails until expanded.
        if (!reviewSlides || !await accessRestricted()) await expandRunwayGrid();
        return trigger ? 'runway-view-all-' + trigger.role + '-then-link' : 'runway-slideshow-link';
      },
      async read() {
        if (!sameRunwayGallery(page.url(), target)) return [];
        return page.evaluate(readRunwayPhotos);
      },
      accessRestricted,
      // The public "Look 1 / 62" indicator can explain a partial result.
      // It never supplies a look number or an image URL.
      async visibleTotal() {
        if (!sameRunwayGallery(page.url(), target)) return null;
        return page.evaluate(() => {
          const totals = new Set();
          for (const node of document.querySelectorAll('main :is(p, span, div, h2, h3, h4, h5, h6)')) {
            if (node.childElementCount > 6 || node.closest('[hidden], [inert], [aria-hidden="true"], [data-testid="expanded-canvas"]')) continue;
            const parts = node.textContent?.trim().match(/^look\s+(\d+)\s*\/\s*(\d{1,4})$/i);
            if (!parts || +parts[1] < 1 || +parts[1] > +parts[2]) continue;
            const box = node.getBoundingClientRect();
            if (box.width && box.height && node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))) {
              totals.add(+parts[2]);
            }
          }
          return totals.size === 1 ? [...totals][0] : null;
        }).catch(() => null);
      },
      async visibleThumbnails() {
        if (!sameRunwayGallery(page.url(), target)) return [];
        return page.evaluate(readRunwayPhotos, true);
      },
      async visiblePhoto() {
        const sourceUrl = page.url();
        if (!sameRunwayGallery(sourceUrl, target)) return null;
        const active = await page.evaluate(readActiveRunwayPhoto);
        return active && page.url() === sourceUrl ? { ...active, sourceUrl } : null;
      },
      async inspectLook(look, imageId, deadline) {
        if (!sameRunwayGallery(page.url(), target)) return null;
        let active = await page.evaluate(readActiveRunwayPhoto);
        if (variant(active?.src)?.id !== imageId) {
          const thumbnails = page.locator('[data-testid="expanded-filmstrip"] [data-testid="ImageCollectionListItem"]');
          const indices = await thumbnails.evaluateAll((items, targetId) => items.flatMap((item, index) => {
            const img = item.querySelector('img');
            try {
              const src = new URL(img?.currentSrc || img?.src || img?.getAttribute('data-src'));
              const parts = decodeURIComponent(src.pathname).split('/');
              return src.origin === 'https://assets.vogue.com' && parts[1] === 'photos' &&
                parts[2] + '/' + parts.at(-1) === targetId ? [index] : [];
            } catch { return []; }
          }), imageId);
          if (indices.length !== 1) return null;
          const thumbnail = thumbnails.nth(indices[0]);
          if (!await thumbnail.isVisible()) return null;
          const timeout = Math.min(1500, deadline - Date.now());
          if (timeout <= 0) return null;
          try { await thumbnail.click({ timeout }); } catch { return null; }
          // Wait briefly for the photo and caption to change together.
          await page.waitForTimeout(Math.max(0, Math.min(350, deadline - Date.now())));
          active = await page.evaluate(readActiveRunwayPhoto);
        }
        const sourceUrl = page.url();
        if (!sameRunwayGallery(sourceUrl, target) || variant(active?.src)?.id !== imageId) return null;
        return { sourceUrl, credit: active.credit, model: active.model, lookNumber: active.lookNumber };
      },
      async next() {
        if (!sameRunwayGallery(page.url(), target)) return null;
        // Scope navigation to an open gallery or dialog to avoid advancing unrelated carousels.
        const scopes = ['dialog[open]', '[role="dialog"]', '[aria-roledescription="carousel"]', '[class*="gallery" i]'];
        for (const scope of scopes) {
          const root = page.locator(scope).filter({ visible: true });
          if (await root.count() !== 1) continue;
          const selectors = ['button[aria-label="Next slide" i]', 'button[aria-label="Next image" i]',
            'button[aria-label="Next photo" i]', 'button[aria-label="Next look" i]', 'button[aria-label="Next" i]',
            '[role="button"][aria-label="Next slide" i]', 'button[data-testid="gallery-next"]'];
          for (const selector of selectors) {
            const loc = root.locator(selector);
            if (await loc.count() !== 1 || !await loc.isVisible() || !await loc.isEnabled()) continue;
            try { await loc.click({ timeout: 3000 }); return scope + ' ' + selector; } catch {}
          }
        }
        return null;
      },
      async wait(ms) { await page.waitForTimeout(ms); },
      async landingLooks() {
        if (collectionUrl(page.url())?.replace(/\/$/, '') !== target.replace(/\/$/, '')) return [];
        return page.evaluate(readLandingLooks, runwayGalleryUrl(target));
      },
      async metadata() {
        return page.evaluate(readShowFacts, showKeys).catch(async () => ({
          title: await page.title().catch(() => null), fields: [],
        }));
      },
      async close() { await context.close().catch(() => {}); },
    };
  } catch (error) { await context.close().catch(() => {}); throw error; }
}

