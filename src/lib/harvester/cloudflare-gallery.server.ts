// Vite bundles the trusted SRC-003 module as text. This keeps its selectors, host
// restrictions and deduplication identical to the self-hosted Playwright service.
import gallerySource from '../../../services/vogue-browser/gallery.mjs?raw';
import slideReviewSource from '../../../services/vogue-browser/slide-review.mjs?raw';
import labelsSource from '../../../services/vogue-browser/slide-labels.mjs?raw';
import factsSource from '../../../services/vogue-browser/show-facts.mjs?raw';
import type { GalleryReply } from './gallery-service.server';

export type CloudflareEnv = {
  CLOUDFLARE_ACCOUNT_ID?: string | undefined;
  CLOUDFLARE_BROWSER_RUN_TOKEN?: string | undefined;
};

// Browser Run accepts one function expression, so make the module's exports local.
// The regular gallery script only receives the validated collection URL.
const walker = gallerySource
  .replace(/^import .* from ['"]\.\/slide-labels\.mjs['"];?$/m, () => labelsSource)
  .replace(/^export \{ readActiveRunwayPhoto, vogueSubscriberWallVisible \};?$/m, '')
  .replace(/^import .* from ['"]\.\/show-facts\.mjs['"];?$/m, () => factsSource)
  .replace(/^export (?=(?:async )?function |const )/gm, '');
function galleryScript(pageUrl: string, ids?: readonly string[]) {
  const action = ids
    ? slideReviewSource.replace(/^import .+$/m, '').replace('export async function', 'async function') +
      '\nconst result = await reviewRunwaySlides(port, pageUrl, ' + JSON.stringify(ids) + ');'
    : 'const result = await walkGallery(port, pageUrl);';
  return `async ({ browser }) => {
    if (typeof browser?.newContext !== 'function') {
      return { ok: false, code: 'BROWSER_UNAVAILABLE' };
    }
    ${walker}
    const pageUrl = collectionUrl(${JSON.stringify(pageUrl)});
    if (!pageUrl) return { ok: false, code: 'URL_INVALID' };
    let port;
    try {
      port = await createPlaywrightPort(browser);
      ${action}
      return { ...result, pageUrl };
    } catch {
      return { ok: false, code: port ? 'GALLERY_READ_FAILED' : 'BROWSER_UNAVAILABLE' };
    } finally {
      await port?.close();
    }
  }`;
}

export function slideRetryAfter(response: Response) {
  const seconds = Number(response.headers.get('retry-after'));
  return Number.isInteger(seconds) && seconds > 0 && seconds <= 60 ? { retryAfterSeconds: seconds } : {};
}

export async function requestCloudflareGallery(
  pageUrl: string, env: CloudflareEnv, fetchImpl: typeof fetch, ids?: readonly string[],
): Promise<GalleryReply> {
  const account = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const token = env.CLOUDFLARE_BROWSER_RUN_TOKEN?.trim();
  if (!account || !/^[a-f0-9]{32}$/i.test(account) || !token || /\s/.test(token)) {
    return { ok: false, code: 'BROWSER_CONFIG_INVALID', message: 'Check the Cloudflare account ID and Browser Run token in server secrets.' };
  }

  const base = `https://api.cloudflare.com/client/v4/accounts/${account}/browser-run`;
  const auth = { authorization: 'Bearer ' + token };
  let session: string | null = null;
  try {
    // Allow the walker's 90s deadline to return partial results. A short idle
    // timeout limits usage if the session ID never reaches this server.
    const response = await fetchImpl(base + '/script?keep_alive=10000', {
      method: 'POST', redirect: 'error', credentials: 'omit',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify({ library: 'playwright', code: galleryScript(pageUrl, ids), timeout: 100000 }),
      signal: AbortSignal.timeout(110000),
    });
    session = response.headers.get('cf-browser-session-id');
    // Provider error bodies may contain request details. Only expose fixed messages.
    if (response.status === 401 || response.status === 403) {
      return { ok: false, code: 'BROWSER_AUTH_FAILED', message: 'Check the Cloudflare account, token expiry and Browser Run Edit permission.' };
    }
    if (response.status === 429) {
      return { ok: false, code: 'BROWSER_RATE_LIMITED',
        ...(ids ? slideRetryAfter(response) : {}),
        message: 'Cloudflare Browser Run reached a limit. Wait before retrying or check browser usage.' };
    }
    if (!response.ok) {
      return { ok: false, code: 'BROWSER_ERROR', message: `Cloudflare Browser Run returned HTTP ${response.status}.` };
    }

    const body = await response.json().catch(() => null) as { success?: boolean; result?: GalleryReply } | null;
    const result = body?.result;
    if (body?.success !== true || typeof result?.ok !== 'boolean') {
      return { ok: false, code: 'BROWSER_RESPONSE_INVALID', message: 'Cloudflare returned an invalid gallery response.' };
    }
    if (result.ok) return result;
    if (result.code === 'NO_IMAGES_FOUND') {
      return { ...result, message: 'No supported gallery images were found.' };
    }
    if (result.code === 'BROWSER_UNAVAILABLE') {
      return { ok: false, code: 'BROWSER_UNAVAILABLE', message: 'Browser Run could not open the required Playwright context.' };
    }
    if (result.code === 'BROWSER_SOURCE_RESTRICTED') {
      return { ok: false, code: 'BROWSER_SOURCE_RESTRICTED',
        message: 'Vogue showed a subscription screen in the browser used for this scan. You may still be able to see the gallery in your own browser.' };
    }
    return { ok: false, code: 'GALLERY_READ_FAILED', message: 'Vogue navigation or gallery reading failed. Check source access.' };
  } catch {
    return { ok: false, code: 'BROWSER_UNREACHABLE', message: 'Cloudflare Browser Run could not be reached or timed out.' };
  } finally {
    if (session && /^[a-zA-Z0-9-]{1,100}$/.test(session)) {
      try {
        await fetchImpl(base + '/devtools/browser/' + session, {
          method: 'DELETE', redirect: 'error', credentials: 'omit', headers: auth, signal: AbortSignal.timeout(5000),
        });
      } catch { /* The short session idle timeout is the fallback. */ }
    }
  }
}
