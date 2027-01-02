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

export async function walkGallery(port, url, { maxSlides = 200, deadlineMs = 90000, pacingMs = 700, reviewSlides = false } = {}) {
  const warnings = [];
  const photos = new Map();
  const fingerprints = new Set();
  const deadline = Date.now() + deadlineMs;
  let slidesRead = 0, stoppedBecause = 'max-slides', viewAllSelector = null, nextSelector = null;
  const galleryTotals = new Set();
  await port.open(url);
  const restricted = () => ({ ok: false, code: 'BROWSER_SOURCE_RESTRICTED',
    message: 'Vogue showed a subscription screen in the browser used for this scan. You may still be able to see the gallery in your own browser.', warnings });
  if (reviewSlides && await port.accessRestricted?.()) return restricted();
  // The slideshow can replace the title and remove the show metadata.
  const facts = await port.metadata?.();
  viewAllSelector = await port.viewAll(reviewSlides);
  if (viewAllSelector) await port.wait(Math.min(pacingMs, 1500));
  if (!viewAllSelector) warnings.push('No verified runway slideshow link was found.');
  for (let n = 0; n < maxSlides; n++) {
    if (Date.now() >= deadline) { stoppedBecause = 'deadline'; break; }
    if (reviewSlides && await port.accessRestricted?.()) { stoppedBecause = 'access-restricted'; break; }
    const slide = await port.read();
    const valid = slide.flatMap(image => {
      const variants = [image.src, ...(image.alternatives || [])].map(variant).filter(Boolean);
      return variants.length ? [{ image, variants }] : [];
    });
    if (!valid.length) { stoppedBecause = 'no-slides'; break; }
    // A static grid can contain many photos; compare the visible set, not just new URLs.
    const fingerprint = [...new Set(valid.flatMap(v => v.variants.map(x => x.id + ':' + (v.image.lookNumber || ''))))].sort().join('|');
    slidesRead++;
    for (const { image, variants } of valid) {
      if (Number.isInteger(image.galleryTotal) && image.galleryTotal > 0) galleryTotals.add(image.galleryTotal);
      for (const v of variants) {
        // A CDN variant is a duplicate only within a compatible look.
        const first = photos.get(v.id);
        const key = first?.lookNumber && image.lookNumber && first.lookNumber !== image.lookNumber
          ? v.id + '|' + image.lookNumber : v.id;
        if (!photos.has(key) && photos.size >= 100) continue;
        let p = photos.get(key);
        if (!p) {
          p = { url: v.url, width: v.width, alternatives: new Set(), lookNumber: image.lookNumber || null,
            lookDocumented: image.lookDocumented !== false, role: image.role,
            credit: image.credit || null, caption: image.caption || null, alt: image.alt || null };
          photos.set(key, p);
        } else {
          if (v.width > p.width) { p.alternatives.add(p.url); p.url = v.url; p.width = v.width; }
          else if (v.url !== p.url) p.alternatives.add(v.url);
          p.lookNumber ||= image.lookNumber || null;
          if (image.lookDocumented === true) p.lookDocumented = true;
          if (p.role !== null && image.role) p.role = p.role && p.role !== image.role ? null : image.role;
          p.credit ||= image.credit || null;
        }
      }
    }
    // A complete numbered thumbnail grid needs no additional carousel clicks.
    if (galleryTotals.size === 1) {
      const total = [...galleryTotals][0];
      const looks = new Set([...photos.values()].map(photo => photo.lookNumber));
      if (total <= 100 && Array.from({ length: total }, (_, i) => i + 1).every(n => looks.has(n))) {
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
  const images = [...photos.values()].sort((a, b) => (a.lookNumber ?? Infinity) - (b.lookNumber ?? Infinity)).map((p, i) => ({
    url: p.url, width: p.width, alternativeUrls: [...p.alternatives].filter(u => u !== p.url).slice(0, 20),
    lookNumber: p.lookNumber, ...(!p.lookDocumented ? { lookDocumented: false } : {}),
    ...(p.role ? { role: p.role } : {}), credit: p.credit, caption: p.caption, alt: p.alt, sourceOrder: i + 1,
  }));
  if (images.some(i => !i.width)) warnings.push('Some image sizes could not be determined.');
  if (images.length && stoppedBecause === 'no-slides') warnings.push('The next view had no supported photos. The gallery may be incomplete.');
  if (galleryTotals.size > 1) warnings.push('The displayed gallery totals disagree. Confirm the selected looks.');
  if (galleryTotals.size === 1 && stoppedBecause !== 'gallery-complete') {
    const [total] = galleryTotals;
    const found = new Set(images.map(image => image.lookNumber).filter(n => n > 0 && n <= total));
    if (found.size < total) warnings.push(`Incomplete gallery. Found ${found.size} of ${total} numbered looks.`);
  }
  if (stoppedBecause === 'deadline' || stoppedBecause === 'max-slides' || stoppedBecause === 'image-limit') warnings.push('The walk hit a limit and may be incomplete.');
  if (stoppedBecause === 'repeat') warnings.push('A slide repeated; the gallery may have looped or failed to advance.');
  if (stoppedBecause === 'access-restricted' && !images.length) return restricted();
  if (!images.length) return { ok: false, code: 'NO_IMAGES_FOUND',
    message: 'No supported gallery images were found. Check the selector diagnostics.', warnings,
    diagnostics: { viewAllSelector, nextSelector, stoppedBecause, slidesRead } };
  const photoDetails = [], angles = [];
  if (reviewSlides) {
    // Distinct images may document one look. The reverse is ambiguous.
    const photoCounts = new Map();
    for (const image of images) {
      const id = variant(image.url).id;
      photoCounts.set(id, (photoCounts.get(id) ?? 0) + 1);
    }
    for (const image of images) {
      if (Date.now() >= deadline) break;
      if (await port.accessRestricted?.()) { stoppedBecause = 'access-restricted'; break; }
      const id = variant(image.url).id;
      if (!image.lookNumber || photoCounts.get(id) !== 1) continue;
      const detail = await port.inspectLook(image.lookNumber, id, deadline);
      if (await port.accessRestricted?.()) { stoppedBecause = 'access-restricted'; break; }
      if (detail && sameRunwayGallery(detail.sourceUrl, url) &&
          (detail.lookNumber == null || detail.lookNumber === image.lookNumber)) {
        const pair = { url: image.url, lookNumber: image.lookNumber, sourceUrl: detail.sourceUrl };
        const documented = image.lookDocumented !== false || detail.lookNumber === image.lookNumber;
        photoDetails.push({ ...pair, credit: detail.credit ?? null, model: detail.model ?? null,
          ...(!documented ? { lookDocumented: false } : {}) });
        if (documented && ['detail', 'runway'].includes(image.role)) angles.push({ ...pair, role: image.role });
      }
    }
    if (photoDetails.length < images.length) {
      if (stoppedBecause === 'gallery-complete') stoppedBecause = 'photos-omitted';
      warnings.push(`Checked ${photoDetails.length} of ${images.length} found photos for credits and models. Some slides could not be verified.`);
    }
    if (stoppedBecause === 'access-restricted') warnings.push('A Vogue subscription screen stopped this scan. You can review the details found before it appeared.');
  }
  return { ok: true, images, slidesRead, stoppedBecause, warnings,
    title: facts?.title ?? 'Vogue collection', fields: facts?.fields ?? [],
    ...(reviewSlides ? { photoDetails, angles } : {}),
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
export function readRunwayPhotos() {
  const scope = document.body;
  if (!scope) return [];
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
  for (const img of scope.querySelectorAll('img')) {
    if (img.closest('nav,header,footer,aside,[data-ad]')) continue;
    const src = img.currentSrc || img.getAttribute('src') || img.getAttribute('data-src') || '';
    const alternatives = [];
    for (const attr of ['srcset', 'data-srcset']) {
      const tokens = (img.getAttribute(attr) || '').match(/https?:\/\/\S+/g) || [];
      alternatives.push(...tokens.map(t => t.replace(/,+$/, '')));
    }
    for (const attr of ['src', 'data-src', 'data-original']) {
      const value = img.getAttribute(attr);
      if (value) alternatives.push(value);
    }
    const key = id(src) || alternatives.map(id).find(Boolean);
    if (!key) continue;
    const matching = alternatives.filter(url => id(url) === key);
    let position = null, credit = null, conflict = false;
    const roles = new Set();
    for (let element = img, depth = 0; element && element !== scope && depth < 8; element = element.parentElement, depth++) {
      if (element !== img && element.querySelectorAll('img').length !== 1) break;
      const matches = [lookIndex(element.textContent), lookIndex(element.getAttribute('data-look-number'), true),
        lookIndex(element.getAttribute('data-look'), true), lookIndex(element.getAttribute('aria-label'))];
      for (const match of matches.filter(Boolean)) {
        if (position && !position.total && !match.total && position.number !== match.number) conflict = true;
        if (!position || !match.total) position = match;
      }
      const label = ['data-angle', 'data-view', 'data-role', 'aria-label', 'class'].map(a => element.getAttribute(a)).join(' ').replace(/[_-]/g, ' ');
      if (/\b(detail|close ?up)\b/i.test(label)) roles.add('detail');
      else if (/\brunway\b/i.test(label) ||
          /^(front|side|back|rear|profile)$/i.test(element.getAttribute('data-angle') || element.getAttribute('data-view'))) roles.add('runway');
      credit ||= element.getAttribute('data-credit');
    }
    if (conflict) continue;
    entries.push({ lookDocumented: !!position && !position.total, ...(roles.size === 1 ? { role: [...roles][0] } : {}), src: id(src) === key ? src : matching[0], alternatives: matching, key,
      lookNumber: position?.number || null, galleryTotal: position?.total || null, credit, alt: img.getAttribute('alt') || null });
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
    if (!entry.lookDocumented && best.lookDocumented || !entry.lookNumber) {
      entry.lookNumber = best.lookNumber;
      entry.lookDocumented = best.lookDocumented;
    }
    return [entry];
  }).sort((a, b) => a.lookNumber - b.lookNumber);
}

// Runs inside the public slideshow. Vogue places the active photo and its
// caption in separate columns of the same grid, above the filmstrip.
export function readActiveRunwayPhoto() {
  const grids = Array.from(document.querySelectorAll('main [class*="RunwayGalleryGridWrapper"]'))
    .filter(grid => grid.getClientRects().length && !grid.closest('[hidden], [aria-hidden="true"]'));
  if (grids.length !== 1) return null;
  const grid = grids[0];
  const images = grid.querySelectorAll('[data-testid="ImageCollectionListItem"].active img');
  if (images.length !== 1) return null;
  const image = images[0];
  const active = image.closest('[data-testid="ImageCollectionListItem"]');
  if (image.closest('[hidden], [aria-hidden="true"], [data-testid="expanded-filmstrip"]')) return null;
  const label = (selector, prefix, attr) => {
    const labels = Array.from(grid.querySelectorAll(selector))
      .filter(node => node.getClientRects().length && !node.closest('[hidden], [aria-hidden="true"], [data-testid="expanded-filmstrip"], [data-testid="ImageCollectionListItem"]:not(.active)'))
      .map(node => node.textContent?.match(prefix)?.[1]);
    const values = new Set([...labels, image.getAttribute(attr), active.getAttribute(attr)]
      .map(value => value?.replace(/\s+/g, ' ').trim()).filter(value => value && value.length <= 500));
    return values.size === 1 ? [...values][0] : null;
  };
  const looks = new Set([image, active].flatMap(node => ['data-look-number', 'data-look'].map(name => node.getAttribute(name)))
    .filter(value => /^\d{1,3}$/.test(value)).map(Number));
  if (looks.size > 1) return null;
  return {
    src: image.currentSrc || image.getAttribute('src') || image.getAttribute('data-src'),
    ...(looks.size ? { lookNumber: [...looks][0] } : {}),
    credit: label('[class*="ImageInfoPhotoCredit"]', /^\s*(?:Photo|Photography|Photographer):\s*([\s\S]+)$/i, 'data-credit'),
    model: label('[class*="ImageInfoModel"]', /^\s*Models?:\s*([\s\S]+)$/i, 'data-model'),
  };
}

export function vogueSubscriberWallVisible() {
  // Vogue also uses this wording in ordinary subscriber promotions. Only
  // treat a visible subscription screen or modal as a block.
  const screens = document.querySelectorAll('[data-testid="expanded-canvas"], dialog[open], [aria-modal="true"]');
  return Array.from(screens).some(screen => {
    if (screen.closest('[hidden], [aria-hidden="true"], [inert]')) return false;
    return Array.from(screen.querySelectorAll('p, h1, h2, h3, [role="heading"]')).some(label => {
      if (!/^Vogue Runway is exclusive to subscribers$/i.test(label.textContent?.trim() ?? '')) return false;
      if (!label.getClientRects().length || !screen.getClientRects().length) return false;
      for (let element = label; element; element = element.parentElement) {
        if (element.matches('[hidden], [aria-hidden="true"], [inert]')) return false;
        const style = getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' || style.opacity === '0') return false;
      }
      return true;
    });
  });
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
    return {
      async open(url) {
        target = collectionUrl(url);
        if (!target) throw new Error('Unsupported Vogue collection URL.');
        const response = await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 20000 });
        if (!response || response.status() >= 400) throw new Error('Vogue refused or could not load the collection.');
        await page.waitForTimeout(1000);
      },
      async viewAll(reviewSlides = false) {
        if (reviewSlides && await accessRestricted()) return null;
        if (sameRunwayGallery(page.url(), target)) {
          await expandRunwayGrid();
          return 'runway-slideshow';
        }
        if (collectionUrl(page.url())?.replace(/\/$/, '') !== target.replace(/\/$/, '')) {
          throw new Error('The requested Vogue collection was not loaded.');
        }
        // A generic View all button may belong to Backstage or Latest from the
        // designer. Follow only a link proven to target this collection.
        const links = page.getByRole('link', { name: /^view all$/i });
        for (let i = 0; i < Math.min(await links.count(), 20); i++) {
          const link = links.nth(i);
          const href = await link.getAttribute('href');
          if (href && sameRunwayGallery(href, target) && await link.isVisible()) {
            await link.click({ timeout: 5000 });
            if (sameRunwayGallery(page.url(), target)) {
              if (!reviewSlides || !await accessRestricted()) await expandRunwayGrid();
              return 'runway-view-all-link';
            }
            if (collectionUrl(page.url())?.replace(/\/$/, '') !== target.replace(/\/$/, '')) {
              throw new Error('View all left the requested Vogue collection.');
            }
          }
        }
        const expected = runwayGalleryUrl(target);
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
        return 'runway-slideshow-link';
      },
      async read() {
        if (!sameRunwayGallery(page.url(), target)) return [];
        return page.evaluate(readRunwayPhotos);
      },
      accessRestricted,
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
      async metadata() {
        return page.evaluate(readShowFacts, showKeys).catch(async () => ({
          title: await page.title().catch(() => null), fields: [],
        }));
      },
      async close() { await context.close().catch(() => {}); },
    };
  } catch (error) { await context.close().catch(() => {}); throw error; }
}

