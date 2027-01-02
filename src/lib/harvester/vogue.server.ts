/**
 * SRC-001 — Vogue Runway collection HTML retrieval.
 *
 * Transports a Vogue collection page's HTML to the existing browser parser.
 * It does not parse, extract, download images, or persist anything.
 */

import { MAX_HTML_BYTES } from './html-limits';

export type CollectionHtmlResult =
  | { ok: true; pageUrl: string; html: string }
  | { ok: false; code: string; message: string; retryAfter?: string };

const MAX_INPUT_CHARS = 4096;
const MAX_BODY_BYTES = MAX_HTML_BYTES;
const TIMEOUT_MS = 15_000;
const APPROVED_HOST = 'www.vogue.com';

// Collection pages only: /fashion-shows/<season-slug>/<designer-slug>
// Shape taken from real vogue.com links, not from a guessed parser.
const COLLECTION_PATH =
  /^\/fashion-shows\/[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9][A-Za-z0-9-]*\/?$/;

const HTML_MEDIA_TYPES: readonly string[] = ['text/html', 'application/xhtml+xml'];

const USER_AGENT = 'TheEyeHarvester/1.0 (collection HTML retrieval)';

function failure(code: string, message: string, retryAfter?: string): CollectionHtmlResult {
  return retryAfter === undefined
    ? { ok: false, code, message }
    : { ok: false, code, message, retryAfter };
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function headerValue(response: Response, name: string): string {
  const value = response.headers?.get(name);
  return value === null || value === undefined ? '' : value;
}

async function discard(response: Response): Promise<void> {
  try {
    await response.body?.cancel();
  } catch {
    /* nothing to release */
  }
}

export async function fetchVogueHtml(
  pageUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<CollectionHtmlResult> {
  // --- 1. Input validation, before any network access ---------------------
  if (typeof pageUrl !== 'string' || pageUrl.length === 0) {
    return failure('URL_INVALID', 'A collection URL is required.');
  }
  if (pageUrl.length > MAX_INPUT_CHARS) {
    return failure('URL_TOO_LONG', `URL exceeds ${MAX_INPUT_CHARS} characters.`);
  }

  const parsed = parseUrl(pageUrl);
  if (parsed === null) {
    return failure('URL_INVALID', 'URL could not be parsed.');
  }
  if (parsed.username !== '' || parsed.password !== '') {
    return failure('URL_HAS_CREDENTIALS', 'Embedded credentials are not allowed in the URL.');
  }
  if (parsed.protocol !== 'https:') {
    return failure('URL_NOT_HTTPS', 'Only https URLs are allowed.');
  }
  if (parsed.hostname !== APPROVED_HOST) {
    return failure('URL_HOST_NOT_ALLOWED', `Only https://${APPROVED_HOST} is allowed.`);
  }
  if (parsed.port !== '') {
    return failure('URL_PORT_NOT_ALLOWED', 'Explicit ports are not allowed.');
  }
  if (parsed.search !== '' || pageUrl.split('#', 1)[0]?.includes('?')) {
    return failure('URL_HAS_QUERY', 'Query strings are not allowed.');
  }
  // Fragments identify a position in the browser and are not sent in HTTP requests.
  parsed.hash = '';
  if (!COLLECTION_PATH.test(parsed.pathname)) {
    return failure(
      'URL_NOT_COLLECTION_PAGE',
      'Only /fashion-shows/<season>/<designer> collection pages are allowed.',
    );
  }

  return readCollectionHtml(parsed.href, 'Vogue', fetchImpl);
}

export async function readCollectionHtml(target: string, source: string, fetchImpl: typeof fetch): Promise<CollectionHtmlResult> {
  // --- Single GET: no redirects, no cookies, one 15s deadline ----------
  const controller = new AbortController();
  let timedOut = false;
  let responseReceived = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, TIMEOUT_MS);

  try {
    const response = await fetchImpl(target, {
      method: 'GET',
      redirect: 'manual',
      credentials: 'omit',
      headers: {
        accept: 'text/html,application/xhtml+xml;q=0.9',
        'user-agent': USER_AGENT,
      },
      signal: controller.signal,
    });
    responseReceived = true;

    const status = response.status;

    // Redirect (browser opaqueredirect -> status 0; server runtimes -> 3xx).
    if (response.type === 'opaqueredirect' || status === 0 || (status >= 300 && status < 400)) {
      await discard(response);
      return failure(
        'REDIRECT_NOT_FOLLOWED',
        `${source} answered with a redirect. Use the final URL shown in your browser.`,
      );
    }

    if (status === 401) {
      await discard(response);
      return failure(
        'ACCESS_UNAUTHORIZED',
        `${source} requires sign-in for this page (401).`,
      );
    }
    if (status === 403) {
      await discard(response);
      return failure(
        'ACCESS_FORBIDDEN',
        `${source} refused the request (403).`,
      );
    }
    if (status === 429) {
      const retryAfter = headerValue(response, 'retry-after');
      await discard(response);
      return failure(
        'RATE_LIMITED',
        `${source} rate-limited the request (429). Do not retry before the supplied delay.`,
        retryAfter === '' ? undefined : retryAfter, // passed through verbatim
      );
    }
    if (status === 404) {
      await discard(response);
      return failure('NOT_FOUND', `${source} returned 404 for this URL.`);
    }
    if (status < 200 || status >= 300) {
      await discard(response);
      return failure('UNEXPECTED_STATUS', `${source} returned HTTP ${status}.`);
    }

    // --- HTML only -----------------------------------------------------
    const contentType = headerValue(response, 'content-type');
    const mediaType = (contentType.split(';')[0] ?? '').trim().toLowerCase();
    if (!HTML_MEDIA_TYPES.includes(mediaType)) {
      await discard(response);
      return failure(
        'UNEXPECTED_CONTENT_TYPE',
        `Expected an HTML response but received "${mediaType || 'no content-type header'}".`,
      );
    }

    const declared = Number(headerValue(response, 'content-length'));
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      await discard(response);
      return failure(
        'RESPONSE_TOO_LARGE',
        `Response declared ${declared} bytes, above the ${MAX_BODY_BYTES} byte limit.`,
      );
    }

    // --- Bounded streaming decode -------------------------------------
    let html = '';
    let bytes = 0;
    const body = response.body;

    if (!body) {
      return failure('EMPTY_RESPONSE', `${source} returned no readable response body.`);
    } else {
      const reader = body.getReader();
      const decoder = new TextDecoder('utf-8');
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value || value.byteLength === 0) continue;

          bytes += value.byteLength;
          if (bytes > MAX_BODY_BYTES) {
            await reader.cancel().catch(() => undefined);
            controller.abort();
            return failure(
              'RESPONSE_TOO_LARGE',
              `Response body exceeded the ${MAX_BODY_BYTES} byte limit and reading was cancelled.`,
            );
          }
          html += decoder.decode(value, { stream: true });
        }
        html += decoder.decode();
      } finally {
        try {
          reader.releaseLock();
        } catch {
          /* already released */
        }
      }
    }

    if (bytes === 0 || html.trim() === '') {
      return failure('EMPTY_RESPONSE', `${source} returned an empty body; nothing to parse.`);
    }

    return { ok: true, pageUrl: target, html };
  } catch {
    if (timedOut) {
      return failure(
        'TIMEOUT',
        `No complete response within ${TIMEOUT_MS / 1000} seconds (headers and body).`,
      );
    }
    return failure(
      'NETWORK_ERROR',
      responseReceived
        ? 'The response stream failed before it completed.'
        : 'The request failed before a response was received.',
    );
  } finally {
    clearTimeout(timer);
  }
}
