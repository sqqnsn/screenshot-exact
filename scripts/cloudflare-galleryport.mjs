class BrowserRunError extends Error {}
// Server-side only. Run with a narrowly scoped Browser Run API token.
export async function galleryPort({ page }, options) {
  // Check the remote runtime before navigation or any other work.
  if (!page || typeof page.goto !== 'function' || typeof page.locator !== 'function' ||
      typeof page.getByRole !== 'function') {
    return { images: [], diagnostics: { capability: false }, warnings: ['Playwright page is unavailable.'] };
  }
  const warnings = [];
  const diagnostics = { capability: true, viewAllClicked: false, slides: 0, repeated: false, ended: false };
  if (options.fixture) {
    if (typeof page.setContent !== 'function') throw new Error('Fixture requires page.setContent.');
    await page.setContent(options.fixture);
  } else {
    const url = new URL(options.url);
    if (url.protocol !== 'https:' || url.username || url.password ||
        !Array.isArray(options.allowedHosts) || !options.allowedHosts.includes(url.host)) {
      throw new Error('Source host is not approved.');
    }
    if (typeof page.route !== 'function' || typeof page.mainFrame !== 'function') {
      throw new Error('Navigation controls are unavailable.');
    }
    await page.route('**/*', async route => {
      const request = route.request();
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
        let target;
        try { target = new URL(request.url()); } catch { return route.abort(); }
        if (target.protocol !== 'https:' || target.host !== url.host) return route.abort();
      }
      return route.continue();
    });
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 20000 });
  }
  const viewAll = page.getByRole('button', { name: /^view all$/i }).first();
  if (await viewAll.isVisible()) {
    await viewAll.click({ timeout: 5000 });
    diagnostics.viewAllClicked = true;
  }
  const images = new Map();
  const seen = new Set();
  const maxSlides = Math.max(1, Math.min(100, options.maxSlides ?? 50));
  const selector = options.imageSelector ?? 'img';
  for (let index = 0; index < maxSlides; index++) {
    const entries = await page.locator(selector).evaluateAll(nodes => {
      const result = [];
      for (const node of nodes) {
        const variants = [];
        const add = (value, rank = 0) => {
          if (!value) return;
          try {
            const url = new URL(value, node.ownerDocument.baseURI);
            if (url.protocol !== 'https:' || url.username || url.password) return;
            const width = Number(url.searchParams.get('w') || url.searchParams.get('width')) || 0;
            variants.push({ url: url.href, rank: Math.max(rank, width) });
          } catch { /* ignore invalid image URL */ }
        };
        add(node.getAttribute('src'));
        add(node.currentSrc);
        add(node.getAttribute('data-src'));
        for (const attr of ['srcset', 'data-srcset']) {
          for (const part of (node.getAttribute(attr) || '').split(',')) {
            const [url, descriptor] = part.trim().split(/\s+/);
            const rank = descriptor?.endsWith('w') ? parseFloat(descriptor) :
              descriptor?.endsWith('x') ? parseFloat(descriptor) * 1000 : 0;
            add(url, Number.isFinite(rank) ? rank : 0);
          }
        }
        add(node.getAttribute('data-original'), 100000);
        if (variants.length) result.push(variants);
      }
      return result;
    });
    const best = entries.map(variants => {
      const variant = variants.reduce((a, b) => b.rank > a.rank ? b : a);
      const canonical = new URL(variant.url);
      for (const key of ['w','width','h','height','q','quality','fit','dpr']) canonical.searchParams.delete(key);
      canonical.hash = '';
      canonical.searchParams.sort();
      return { ...variant, key: canonical.href };
    });
    const signature = JSON.stringify(best.map(item => item.key).sort());
    if (seen.has(signature)) { diagnostics.repeated = true; break; }
    seen.add(signature);
    diagnostics.slides++;
    for (const item of best) {
      const previous = images.get(item.key);
      if (!previous || item.rank > previous.rank) images.set(item.key, item);
    }
    const next = page.getByRole('button', { name: /^(next|next slide)$/i }).first();
    if (!(await next.isVisible()) || await next.isDisabled()) { diagnostics.ended = true; break; }
    await next.click({ timeout: 5000 });
    if (typeof page.waitForTimeout === 'function') await page.waitForTimeout(250);
  }
  if (!diagnostics.ended && !diagnostics.repeated) warnings.push('Slide limit reached.');
  if (!images.size) warnings.push('No supported HTTPS image variants found.');
  return { images: [...images.values()].map(({url, rank}) => ({url, rank})), diagnostics, warnings };
}

export async function runBrowserGallery(options, env = process.env, fetcher = fetch) {
  const account = env.CLOUDFLARE_ACCOUNT_ID;
  const token = env.CLOUDFLARE_BROWSER_RUN_TOKEN;
  if (!account || !/^[a-f0-9]{32}$/i.test(account) || !token) {
    throw new Error('Cloudflare account ID or Browser Run token is missing or invalid.');
  }
  const base = 'https://api.cloudflare.com/client/v4/accounts/' + account + '/browser-run';
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  const code = 'async ({ page }) => (' + galleryPort.toString() + ')({ page }, ' + JSON.stringify(options) + ')';
  let session;
  try {
    const response = await fetcher(base + '/script?keep_alive=10000', {
      method: 'POST', headers, body: JSON.stringify({code, library:'playwright', timeout:60000}),
      signal: AbortSignal.timeout(75000)
    });
    session = response.headers.get('cf-browser-session-id');
    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      const errors = Array.isArray(payload?.errors) ? payload.errors : [];
      const codes = errors.map(e => e?.code).filter(n => Number.isSafeInteger(n)).slice(0, 5);
      const details = errors.map(e => typeof e?.message === 'string' ? e.message : '').join(' ');
      const category = /daily|time limit|quota|usage limit/i.test(details) ? 'quota' :
        /concurren|too many browsers/i.test(details) ? 'concurrency' :
        /rate limit|too many requests/i.test(details) ? 'rate-limit' : 'unspecified';
      throw new BrowserRunError('Browser Run returned HTTP ' + response.status + ' (category: ' + category +
        ', codes: ' + (codes.join(',') || 'none') + ').');
    }
    const body = await response.json();
    if (!body.success || !body.result) throw new Error('Browser Run did not return a successful result.');
    return body.result;
  } catch (error) {
    // Never include HTTP response bodies, headers, or credentials in logs.
    if (error instanceof BrowserRunError) throw error;
    if (error instanceof Error && /^Browser Run (returned HTTP \d+ \(category: [a-z-]+, codes: [\d,]+|none\)\.|did not return a successful result\.)$/.test(error.message)) throw error;
    throw new Error('Browser Run request failed or returned an invalid response.');
  } finally {
    if (session && /^[a-z0-9-]{1,100}$/i.test(session)) {
      await fetcher(base + '/devtools/browser/' + session, {
        method:'DELETE', headers, signal:AbortSignal.timeout(10000)
      }).catch(() => {});
    }
  }
}
