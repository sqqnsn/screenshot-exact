/**
 * SRC-002 — authorized image download.
 *
 * Downloads one explicitly authorized image into bounded bytes for the existing
 * private storage flow (retainImage). It does not upload, persist, deduplicate,
 * retry, crawl or follow redirects.
 *
 * `policy` MUST come from trusted server-side configuration together with rights
 * verified for this specific image — never from browser input.
 */

export type ImageRights = 'authorized' | 'restricted' | 'unconfirmed';

export type ImageDownloadPolicy = {
  readonly rights: ImageRights;
  readonly allowedHosts: readonly string[];
};

export type AuthorizedImageResult =
  | { ok: true; bytes: Uint8Array; mime: string; hash: string; size: number }
  | { ok: false; code: string; message: string; retryAfter?: string };

const MAX_URL_CHARS = 4096;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MiB
const TIMEOUT_MS = 15_000;
const SIGNATURE_HEAD = 12;

const USER_AGENT = 'TheEyeHarvester/1.0 (permission-respecting fashion research)';

type AcceptedMime = 'image/jpeg' | 'image/png' | 'image/webp';

type SignatureRule = {
  /** Bytes needed before the signature can be judged. */
  readonly required: number;
  readonly matches: (head: Uint8Array) => boolean;
};

const SIGNATURES: Record<AcceptedMime, SignatureRule> = {
  'image/jpeg': {
    required: 3,
    matches: (h) => h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff,
  },
  'image/png': {
    required: 8,
    matches: (h) =>
      h[0] === 0x89 &&
      h[1] === 0x50 &&
      h[2] === 0x4e &&
      h[3] === 0x47 &&
      h[4] === 0x0d &&
      h[5] === 0x0a &&
      h[6] === 0x1a &&
      h[7] === 0x0a,
  },
  'image/webp': {
    required: 12,
    matches: (h) =>
      h[0] === 0x52 && // R
      h[1] === 0x49 && // I
      h[2] === 0x46 && // F
      h[3] === 0x46 && // F
      h[8] === 0x57 && // W
      h[9] === 0x45 && // E
      h[10] === 0x42 && // B
      h[11] === 0x50, // P
  },
};

function isAcceptedMime(value: string): value is AcceptedMime {
  return value === 'image/jpeg' || value === 'image/png' || value === 'image/webp';
}

function failure(code: string, message: string, retryAfter?: string): AuthorizedImageResult {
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

async function release(response: Response): Promise<void> {
  try {
    await response.body?.cancel();
  } catch {
    /* nothing left to release */
  }
}

function toHex(buffer: ArrayBuffer): string {
  let hex = '';
  for (const byte of new Uint8Array(buffer)) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

export async function downloadAuthorizedImage(
  url: string,
  policy: ImageDownloadPolicy,
  fetchImpl: typeof fetch = fetch,
): Promise<AuthorizedImageResult> {
  // --- 1. Policy gate, before anything else ------------------------------
  if (policy === null || policy === undefined || policy.rights !== 'authorized') {
    return failure(
      'RIGHTS_NOT_AUTHORIZED',
      'Rights for this image are not verified as authorized; nothing was requested.',
    );
  }

  const allowedHosts = Array.isArray(policy.allowedHosts) ? policy.allowedHosts : [];
  if (allowedHosts.length === 0) {
    return failure(
      'NO_ALLOWED_HOSTS',
      'No image hosts are approved in server configuration; nothing was requested.',
    );
  }

  // --- 2. URL validation, still before any network access -----------------
  if (typeof url !== 'string' || url.length === 0) {
    return failure('URL_INVALID', 'An image URL is required.');
  }
  if (url.length > MAX_URL_CHARS) {
    return failure('URL_TOO_LONG', `URL exceeds ${MAX_URL_CHARS} characters.`);
  }

  const parsed = parseUrl(url);
  if (parsed === null) {
    return failure('URL_INVALID', 'URL could not be parsed.');
  }
  if (parsed.username !== '' || parsed.password !== '') {
    return failure('URL_HAS_CREDENTIALS', 'Embedded credentials are not allowed in the URL.');
  }
  if (parsed.protocol !== 'https:') {
    return failure('URL_NOT_HTTPS', 'Only https URLs are allowed.');
  }
  // URL normalises the default https port away, so any remaining port is nonstandard.
  if (parsed.port !== '') {
    return failure('URL_PORT_NOT_ALLOWED', 'Explicit ports are not allowed.');
  }

  const hostname = parsed.hostname.toLowerCase();
  const hostApproved = allowedHosts.some(
    (entry) => typeof entry === 'string' && entry.trim().toLowerCase() === hostname,
  );
  if (!hostApproved) {
    return failure(
      'HOST_NOT_ALLOWED',
      `Host "${hostname}" is not on the approved image host list.`,
    );
  }

  const target = parsed.href;

  // --- 3. One GET: no redirects, no cookies, single 15s deadline ----------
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
        accept: 'image/jpeg,image/png,image/webp;q=0.9',
        'user-agent': USER_AGENT,
      },
      signal: controller.signal,
    });
    responseReceived = true;

    const status = response.status;

    if (response.type === 'opaqueredirect' || status === 0 || (status >= 300 && status < 400)) {
      await release(response);
      return failure(
        'REDIRECT_NOT_FOLLOWED',
        'The host answered with a redirect; redirect targets are never fetched.',
      );
    }
    if (status === 401) {
      await release(response);
      return failure(
        'ACCESS_UNAUTHORIZED',
        'The host requires authentication (401). No login or subscription was bypassed.',
      );
    }
    if (status === 403) {
      await release(response);
      return failure(
        'ACCESS_FORBIDDEN',
        'The host refused the request (403). Access controls were not bypassed.',
      );
    }
    if (status === 429) {
      const retryAfter = headerValue(response, 'retry-after');
      await release(response);
      return failure(
        'RATE_LIMITED',
        'The host rate-limited the request (429). Do not retry before the supplied delay.',
        retryAfter === '' ? undefined : retryAfter, // passed through verbatim
      );
    }
    if (status === 404) {
      await release(response);
      return failure('NOT_FOUND', 'The host returned 404 for this image URL.');
    }
    if (status < 200 || status >= 300) {
      await release(response);
      return failure('UNEXPECTED_STATUS', `The host returned HTTP ${status}.`);
    }

    // --- 4. Declared media type must be one of the three accepted types ---
    const rawContentType = headerValue(response, 'content-type');
    const mediaType = (rawContentType.split(';')[0] ?? '').trim().toLowerCase();
    if (!isAcceptedMime(mediaType)) {
      await release(response);
      return failure(
        'UNSUPPORTED_MEDIA_TYPE',
        `Expected JPEG, PNG or WebP but the response declared "${
          mediaType === '' ? 'no content-type header' : mediaType
        }".`,
      );
    }

    const declared = Number(headerValue(response, 'content-length'));
    if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) {
      await release(response);
      return failure(
        'IMAGE_TOO_LARGE',
        `Response declared ${declared} bytes, above the ${MAX_IMAGE_BYTES} byte limit.`,
      );
    }

    // --- 5. Bounded streaming read with early signature verification ------
    const body = response.body;
    if (!body) {
      return failure('EMPTY_RESPONSE', 'The response had no readable body.');
    }

    const signature = SIGNATURES[mediaType];
    const head = new Uint8Array(SIGNATURE_HEAD);
    let headLength = 0;
    let signatureChecked = false;

    const parts: Uint8Array[] = [];
    let total = 0;

    const reader = body.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value === undefined || value.byteLength === 0) continue;

        if (headLength < SIGNATURE_HEAD) {
          const take = Math.min(SIGNATURE_HEAD - headLength, value.byteLength);
          head.set(value.subarray(0, take), headLength);
          headLength += take;
        }

        if (!signatureChecked && headLength >= signature.required) {
          if (!signature.matches(head)) {
            await reader.cancel().catch(() => undefined);
            controller.abort();
            return failure(
              'SIGNATURE_MISMATCH',
              `Declared ${mediaType} but the file signature does not match; the body was rejected.`,
            );
          }
          signatureChecked = true;
        }

        total += value.byteLength;
        if (total > MAX_IMAGE_BYTES) {
          await reader.cancel().catch(() => undefined);
          controller.abort();
          return failure(
            'IMAGE_TOO_LARGE',
            `Image exceeded the ${MAX_IMAGE_BYTES} byte limit and reading was cancelled.`,
          );
        }

        parts.push(value);
      }
    } finally {
      try {
        reader.releaseLock();
      } catch {
        /* already released */
      }
    }

    if (total === 0) {
      return failure('EMPTY_RESPONSE', 'The response body was empty.');
    }
    if (!signatureChecked && !signature.matches(head.subarray(0, headLength))) {
      return failure(
        'SIGNATURE_MISMATCH',
        `Declared ${mediaType} but the file signature does not match; the body was rejected.`,
      );
    }

    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const part of parts) {
      bytes.set(part, offset);
      offset += part.byteLength;
    }

    let hash: string;
    try {
      hash = toHex(await crypto.subtle.digest('SHA-256', bytes));
    } catch {
      return failure('HASH_FAILED', 'Image bytes were retrieved but could not be hashed.');
    }

    return { ok: true, bytes, mime: mediaType, hash, size: total };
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
