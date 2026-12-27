import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  downloadAuthorizedImage,
  type ImageDownloadPolicy,
} from './download-image.server';

// Synthetic host only. No Vogue media host is asserted or assumed here.
const IMAGE_URL = 'https://images.example-approved.test/collection/look-01.png';
const POLICY: ImageDownloadPolicy = {
  rights: 'authorized',
  allowedHosts: ['images.example-approved.test'],
};

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const totalBytes = parts.reduce((n, p) => n + p.byteLength, 0);
  const out = new Uint8Array(totalBytes);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
}

function samplePng(): Uint8Array<ArrayBuffer> {
  return concat(
    new Uint8Array(PNG_SIGNATURE),
    new TextEncoder().encode('synthetic-ihdr-body'),
  );
}

function sampleJpeg(): Uint8Array<ArrayBuffer> {
  return concat(
    new Uint8Array([0xff, 0xd8, 0xff, 0xe0]),
    new TextEncoder().encode('synthetic-jpeg-body'),
  );
}

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

type Call = { input: RequestInfo | URL; init: RequestInit | undefined };

function mockFetch(respond: () => Response) {
  const calls: Call[] = [];
  const impl: typeof fetch = async (input, init) => {
    calls.push({ input, init });
    return respond();
  };
  return { impl, calls };
}

describe('downloadAuthorizedImage', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns bytes, mime, lowercase sha-256 hash and size for an authorized PNG', async () => {
    const png = samplePng();
    const { impl, calls } = mockFetch(
      () => new Response(png, { status: 200, headers: { 'content-type': 'image/png' } }),
    );

    const result = await downloadAuthorizedImage(IMAGE_URL, POLICY, impl);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.mime).toBe('image/png');
    expect(result.size).toBe(png.byteLength);
    expect(result.hash).toBe(await sha256Hex(png));
    expect(result.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(Array.from(result.bytes)).toEqual(Array.from(png));
    expect(calls).toHaveLength(1);
    expect(calls[0]!.input).toBe(IMAGE_URL);
    expect(calls[0]!.init).toMatchObject({
      method: 'GET',
      redirect: 'manual',
      credentials: 'omit',
    });
  });

  const rejections: Array<[string, ImageDownloadPolicy, string]> = [
    [IMAGE_URL, { rights: 'unconfirmed', allowedHosts: POLICY.allowedHosts }, 'RIGHTS_NOT_AUTHORIZED'],
    [IMAGE_URL, { rights: 'restricted', allowedHosts: POLICY.allowedHosts }, 'RIGHTS_NOT_AUTHORIZED'],
    [IMAGE_URL, { rights: 'authorized', allowedHosts: [] }, 'NO_ALLOWED_HOSTS'],
    ['https://cdn.vogue.com/photos/one.jpg', POLICY, 'HOST_NOT_ALLOWED'],
    ['https://images.example-approved.test.evil.test/look-01.png', POLICY, 'HOST_NOT_ALLOWED'],
    ['http://images.example-approved.test/look-01.png', POLICY, 'URL_NOT_HTTPS'],
    ['https://user:secret@images.example-approved.test/look-01.png', POLICY, 'URL_HAS_CREDENTIALS'],
    ['https://images.example-approved.test:8443/look-01.png', POLICY, 'URL_PORT_NOT_ALLOWED'],
    ['not-a-url', POLICY, 'URL_INVALID'],
    [`https://images.example-approved.test/${'a'.repeat(4096)}.png`, POLICY, 'URL_TOO_LONG'],
  ];

  it.each(rejections)('rejects before any request: %s -> %s', async (url, policy, code) => {
    const { impl, calls } = mockFetch(
      () => new Response(samplePng(), { status: 200, headers: { 'content-type': 'image/png' } }),
    );

    const result = await downloadAuthorizedImage(url, policy, impl);

    expect(result).toMatchObject({ ok: false, code });
    expect(calls).toHaveLength(0);
  });

  it('reports a redirect and never follows it', async () => {
    const { impl, calls } = mockFetch(
      () =>
        new Response(null, {
          status: 302,
          headers: { location: 'https://other.test/moved.png', 'content-type': 'image/png' },
        }),
    );

    const result = await downloadAuthorizedImage(IMAGE_URL, POLICY, impl);

    expect(result).toMatchObject({ ok: false, code: 'REDIRECT_NOT_FOLLOWED' });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.init?.redirect).toBe('manual');
  });

  it('maps 401, 403 and 429 and preserves Retry-After', async () => {
    const unauthorised = mockFetch(
      () => new Response('nope', { status: 401, headers: { 'content-type': 'text/plain' } }),
    );
    expect(await downloadAuthorizedImage(IMAGE_URL, POLICY, unauthorised.impl)).toMatchObject({
      ok: false,
      code: 'ACCESS_UNAUTHORIZED',
    });

    const forbidden = mockFetch(
      () => new Response('nope', { status: 403, headers: { 'content-type': 'text/plain' } }),
    );
    expect(await downloadAuthorizedImage(IMAGE_URL, POLICY, forbidden.impl)).toMatchObject({
      ok: false,
      code: 'ACCESS_FORBIDDEN',
    });

    const limited = mockFetch(
      () =>
        new Response('slow down', {
          status: 429,
          headers: { 'content-type': 'text/plain', 'retry-after': '90' },
        }),
    );
    expect(await downloadAuthorizedImage(IMAGE_URL, POLICY, limited.impl)).toMatchObject({
      ok: false,
      code: 'RATE_LIMITED',
      retryAfter: '90',
    });
  });

  it('rejects a declared PNG whose signature is JPEG, and a bogus WebP header', async () => {
    const jpegAsPng = mockFetch(
      () => new Response(sampleJpeg(), { status: 200, headers: { 'content-type': 'image/png' } }),
    );
    expect(await downloadAuthorizedImage(IMAGE_URL, POLICY, jpegAsPng.impl)).toMatchObject({
      ok: false,
      code: 'SIGNATURE_MISMATCH',
    });

    const fakeWebp = concat(new Uint8Array(4), new TextEncoder().encode('not-a-webp-body'));
    const webp = mockFetch(
      () => new Response(fakeWebp, { status: 200, headers: { 'content-type': 'image/webp' } }),
    );
    expect(await downloadAuthorizedImage(IMAGE_URL, POLICY, webp.impl)).toMatchObject({
      ok: false,
      code: 'SIGNATURE_MISMATCH',
    });
  });

  it('rejects unsupported media types and empty bodies', async () => {
    const gif = mockFetch(
      () =>
        new Response(new Uint8Array([0x47, 0x49, 0x46, 0x38]), {
          status: 200,
          headers: { 'content-type': 'image/gif' },
        }),
    );
    expect(await downloadAuthorizedImage(IMAGE_URL, POLICY, gif.impl)).toMatchObject({
      ok: false,
      code: 'UNSUPPORTED_MEDIA_TYPE',
    });

    const empty = mockFetch(
      () => new Response(new Uint8Array(0), { status: 200, headers: { 'content-type': 'image/png' } }),
    );
    expect(await downloadAuthorizedImage(IMAGE_URL, POLICY, empty.impl)).toMatchObject({
      ok: false,
      code: 'EMPTY_RESPONSE',
    });
  });

  it('cancels the stream once the 20 MiB limit is exceeded', async () => {
    const chunk = new Uint8Array(1024 * 1024).fill(0x62);
    chunk.set(PNG_SIGNATURE, 0); // keep the signature check satisfied

    let pulled = 0;
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(chunk);
      },
      cancel() {
        cancelled = true;
      },
    });

    const { impl } = mockFetch(
      () => new Response(stream, { status: 200, headers: { 'content-type': 'image/png' } }),
    );

    const result = await downloadAuthorizedImage(IMAGE_URL, POLICY, impl);

    // 20 chunks fill the limit exactly; the 21st pushes past it.
    expect(result).toMatchObject({ ok: false, code: 'IMAGE_TOO_LARGE' });
    expect(cancelled).toBe(true);
    expect(pulled).toBeGreaterThanOrEqual(21);
    expect(pulled).toBeLessThanOrEqual(22);
  });

  it('times out after 15 seconds while waiting for headers', async () => {
    vi.useFakeTimers();
    const calls: Call[] = [];
    const hanging: typeof fetch = (input, init) => {
      calls.push({ input, init });
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
        });
      });
    };

    const pending = downloadAuthorizedImage(IMAGE_URL, POLICY, hanging);
    await vi.advanceTimersByTimeAsync(15_000);

    expect(await pending).toMatchObject({ ok: false, code: 'TIMEOUT' });
    expect(calls).toHaveLength(1);
  });

  it('applies the same deadline while the body is still streaming', async () => {
    vi.useFakeTimers();
    const impl: typeof fetch = async (_input, init) => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array([...PNG_SIGNATURE, 1, 2, 3, 4]));
          init?.signal?.addEventListener('abort', () => {
            controller.error(Object.assign(new Error('aborted'), { name: 'AbortError' }));
          });
        },
      });
      return new Response(stream, { status: 200, headers: { 'content-type': 'image/png' } });
    };

    const pending = downloadAuthorizedImage(IMAGE_URL, POLICY, impl);
    await vi.advanceTimersByTimeAsync(15_000);

    expect(await pending).toMatchObject({ ok: false, code: 'TIMEOUT' });
  });
});
