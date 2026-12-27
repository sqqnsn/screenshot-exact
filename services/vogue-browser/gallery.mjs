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
    if ([...u.searchParams.keys()].some(k => /^(?:token|access_token|auth|authorization|signature|sig|x-amz-.*|x-goog-.*)$/i.test(k))) return null;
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

export async function walkGallery(port, url, { maxSlides = 200, deadlineMs = 90000, pacingMs = 700 } = {}) {
  const warnings = [];
  const photos = new Map();
  const fingerprints = new Set();
  const deadline = Date.now() + deadlineMs;
  let slidesRead = 0, stoppedBecause = 'max-slides', viewAllSelector = null, nextSelector = null;
  await port.open(url);
  viewAllSelector = await port.viewAll();
  if (viewAllSelector) await port.wait(Math.min(pacingMs, 1500));
  if (!viewAllSelector) warnings.push('View all was not found; checking the current gallery.');
  for (let n = 0; n < maxSlides; n++) {
    if (Date.now() >= deadline) { stoppedBecause = 'deadline'; break; }
    const slide = await port.read();
    const valid = slide.flatMap(image => {
      const variants = [image.src, ...(image.alternatives || [])].map(variant).filter(Boolean);
      return variants.length ? [{ image, variants }] : [];
    });
    if (!valid.length) { stoppedBecause = 'no-slides'; break; }
    // A static grid can contain many photos; compare the visible set, not just new URLs.
    const fingerprint = [...new Set(valid.flatMap(v => v.variants.map(x => x.id)))].sort().join('|');
    slidesRead++;
    for (const { image, variants } of valid) {
      for (const v of variants) {
        if (!photos.has(v.id) && photos.size >= 100) continue;
        let p = photos.get(v.id);
        if (!p) {
          p = { url: v.url, width: v.width, alternatives: new Set(), lookNumber: image.lookNumber || null,
            credit: image.credit || null, caption: image.caption || null, alt: image.alt || null };
          photos.set(v.id, p);
        } else {
          if (v.width > p.width) { p.alternatives.add(p.url); p.url = v.url; p.width = v.width; }
          else if (v.url !== p.url) p.alternatives.add(v.url);
          p.lookNumber ||= image.lookNumber || null;
          p.credit ||= image.credit || null;
        }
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
  const images = [...photos.values()].map((p, i) => ({
    url: p.url, width: p.width, alternativeUrls: [...p.alternatives].filter(u => u !== p.url).slice(0, 20),
    lookNumber: p.lookNumber, credit: p.credit, caption: p.caption, alt: p.alt, sourceOrder: i + 1,
  }));
  if (images.some(i => !i.width)) warnings.push('Some image sizes could not be determined.');
  if (stoppedBecause === 'deadline' || stoppedBecause === 'max-slides' || stoppedBecause === 'image-limit') warnings.push('The walk hit a limit and may be incomplete.');
  if (stoppedBecause === 'repeat') warnings.push('A slide repeated; the gallery may have looped or failed to advance.');
  if (!images.length) return { ok: false, code: 'NO_IMAGES_FOUND',
    message: 'No supported gallery images were found. Check the selector diagnostics.', warnings,
    diagnostics: { viewAllSelector, nextSelector, stoppedBecause, slidesRead } };
  return { ok: true, images, slidesRead, stoppedBecause, warnings,
    diagnostics: { viewAllSelector, nextSelector } };
}

// The browser port only navigates to the validated collection. Other document
// navigations and non-Vogue requests are blocked, including redirects.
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
      if (req.isNavigationRequest() && collectionUrl(u.href) !== target) return route.abort();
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
    return {
      async open(url) {
        target = collectionUrl(url);
        if (!target) throw new Error('Unsupported Vogue collection URL.');
        const response = await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 20000 });
        if (!response || response.status() >= 400) throw new Error('Vogue refused or could not load the collection.');
        await page.waitForTimeout(1000);
      },
      async viewAll() {
        return visibleClick(['button:text-is("View all")', 'button:text-is("View All")',
          '[role="button"]:text-is("View all")', '[role="button"]:text-is("View All")',
          'a:text-is("View all")', 'a:text-is("View All")']);
      },
      async read() {
        return page.evaluate(() => {
          const dialogs = [...document.querySelectorAll('dialog[open], [role="dialog"]')].filter(e => e.getClientRects().length);
          const scope = dialogs.at(-1) || document.querySelector('main, [role="main"]') || document;
          const out = [];
          for (const img of scope.querySelectorAll('img')) {
            if (!img.getClientRects().length || img.closest('nav,header,footer,aside,[data-ad]')) continue;
            const src = img.currentSrc || img.getAttribute('src') || img.getAttribute('data-src') || '';
            const alternatives = [];
            for (const attr of ['srcset', 'data-srcset']) {
              // URLs can contain commas in CDN transformations.
              const tokens = (img.getAttribute(attr) || '').match(/https?:\/\/\S+/g) || [];
              alternatives.push(...tokens.map(t => t.replace(/,+$/, '')));
            }
            for (const attr of ['src', 'data-src', 'data-original']) {
              const value = img.getAttribute(attr);
              if (value) alternatives.push(value);
            }
            const figure = img.closest('figure, [data-look-number], [data-look]');
            const look = img.getAttribute('data-look-number') || figure?.getAttribute('data-look-number') ||
              img.getAttribute('data-look') || figure?.getAttribute('data-look') || '';
            out.push({ src, alternatives, lookNumber: /^\d{1,3}$/.test(look) ? Number(look) : null,
              credit: img.getAttribute('data-credit') || figure?.getAttribute('data-credit') || null,
              alt: img.getAttribute('alt') || null });
          }
          return out;
        });
      },
      async next() {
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
      async metadata() { return page.title().catch(() => 'Vogue collection'); },
      async close() { await context.close().catch(() => {}); },
    };
  } catch (error) { await context.close().catch(() => {}); throw error; }
}
