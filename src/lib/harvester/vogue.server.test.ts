import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchVogueHtml } from './vogue.server';

const COLLECTION_URL =
  'https://www.vogue.com/fashion-shows/spring-1999-ready-to-wear/romeo-gigli';

const SAMPLE_HTML =
  '<!doctype html><html lang="en"><head><title>Romeo Gigli Spring 1999 Ready-to-Wear</title></head>' +
  '<body><main><h1>Romeo Gigli</h1><figure><img src="https://assets.vogue.com/photos/x/master/w_1280/romeo.jpg" ' +
  'alt="Look 1"></figure></main></body></html>';

type Call = { input: RequestInfo | URL; init: RequestInit | undefined };

function mockFetch(respond: () => Response) {
  const calls: Call[] = [];
  const impl: typeof fetch = async (input, init) => {
    calls.push({ input, init });
    return respond();
  };
  return { impl, calls };
}

describe('fetchVogueHtml', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns collection HTML unchanged after one manual GET', async () => {
    const { impl, calls } = mockFetch(
      () =>
        new Response(SAMPLE_HTML, {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        }),
    );

    const result = await fetchVogueHtml(COLLECTION_URL, impl);

    expect(result).toEqual({ ok: true, pageUrl: COLLECTION_URL, html: SAMPLE_HTML });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.input).toBe(COLLECTION_URL);
    expect(calls[0]!.init).toMatchObject({
      method: 'GET',
      redirect: 'manual',
      credentials: 'omit',
    });
    expect(calls[0]!.init?.headers).toMatchObject({
      accept: expect.stringContaining('text/html'),
    });
  });

  const rejections: Array<[string, string]> = [
    ['http://www.vogue.com/fashion-shows/spring-1999-ready-to-wear/romeo-gigli', 'URL_NOT_HTTPS'],
    ['https://vogue.com/fashion-shows/spring-1999-ready-to-wear/romeo-gigli', 'URL_HOST_NOT_ALLOWED'],
    ['https://www.vogue.com.evil.example/fashion-shows/spring-1999-ready-to-wear/romeo-gigli', 'URL_HOST_NOT_ALLOWED'],
    ['https://user:secret@www.vogue.com/fashion-shows/spring-1999-ready-to-wear/romeo-gigli', 'URL_HAS_CREDENTIALS'],
    ['https://www.vogue.com:8443/fashion-shows/spring-1999-ready-to-wear/romeo-gigli', 'URL_PORT_NOT_ALLOWED'],
    [`${COLLECTION_URL}?page=2`, 'URL_HAS_QUERY'],
    ['https://www.vogue.com/fashion-shows/spring-1999-ready-to-wear', 'URL_NOT_COLLECTION_PAGE'],
    ['https://www.vogue.com/article/vogue-runway', 'URL_NOT_COLLECTION_PAGE'],
    [`${COLLECTION_URL}/extra`, 'URL_NOT_COLLECTION_PAGE'],
    ['not-a-url', 'URL_INVALID'],
    [`https://www.vogue.com/fashion-shows/${'a'.repeat(4090)}/b`, 'URL_TOO_LONG'],
  ];

  it.each(rejections)('rejects before any network call: %s', async (url, code) => {
    const { impl, calls } = mockFetch(() =>
      new Response(SAMPLE_HTML, { status: 200, headers: { 'content-type': 'text/html' } }),
    );
    expect(await fetchVogueHtml(url, impl)).toMatchObject({ ok: false, code });
    expect(calls).toHaveLength(0);
  });

  it('removes a browser fragment before fetching the collection', async () => {
    const { impl, calls } = mockFetch(() =>
      new Response(SAMPLE_HTML, { status: 200, headers: { 'content-type': 'text/html' } }),
    );
    expect(await fetchVogueHtml(COLLECTION_URL + '#gallery?slide=2', impl)).toEqual({
      ok: true, pageUrl: COLLECTION_URL, html: SAMPLE_HTML,
    });
    expect(calls[0]!.input).toBe(COLLECTION_URL);
  });

  it('accepts another collection URL without a configured list', async () => {
    const url = 'https://www.vogue.com/fashion-shows/spring-2001-ready-to-wear/example';
    const { impl, calls } = mockFetch(() =>
      new Response(SAMPLE_HTML, { status: 200, headers: { 'content-type': 'text/html' } }),
    );
    expect(await fetchVogueHtml(url, impl)).toEqual({ ok: true, pageUrl: url, html: SAMPLE_HTML });
    expect(calls).toHaveLength(1);
  });

  it('reports a redirect without following it', async () => {
    const { impl, calls } = mockFetch(
      () =>
        new Response('', {
          status: 302,
          headers: { location: 'https://www.vogue.com/fashion-shows/other/page', 'content-type': 'text/html' },
        }),
    );

    const result = await fetchVogueHtml(COLLECTION_URL, impl);

    expect(result).toMatchObject({ ok: false, code: 'REDIRECT_NOT_FOLLOWED' });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.init?.redirect).toBe('manual');
  });

  const accessCases: Array<[number, string]> = [
    [401, 'ACCESS_UNAUTHORIZED'],
    [403, 'ACCESS_FORBIDDEN'],
  ];

  it.each(accessCases)('maps HTTP %i to %s', async (status, code) => {
    const { impl, calls } = mockFetch(
      () => new Response('denied', { status, headers: { 'content-type': 'text/plain' } }),
    );

    const result = await fetchVogueHtml(COLLECTION_URL, impl);

    expect(result).toMatchObject({ ok: false, code });
    expect(calls).toHaveLength(1);
  });

  it('preserves Retry-After on 429', async () => {
    const { impl } = mockFetch(
      () =>
        new Response('slow down', {
          status: 429,
          headers: { 'content-type': 'text/plain', 'retry-after': '120' },
        }),
    );

    const result = await fetchVogueHtml(COLLECTION_URL, impl);

    expect(result).toMatchObject({ ok: false, code: 'RATE_LIMITED', retryAfter: '120' });
  });

  it('rejects non-HTML content types and empty bodies', async () => {
    const json = mockFetch(
      () => new Response('{"a":1}', { status: 200, headers: { 'content-type': 'application/json' } }),
    );
    expect(await fetchVogueHtml(COLLECTION_URL, json.impl)).toMatchObject({
      ok: false,
      code: 'UNEXPECTED_CONTENT_TYPE',
    });

    const empty = mockFetch(
      () => new Response('', { status: 200, headers: { 'content-type': 'text/html' } }),
    );
    expect(await fetchVogueHtml(COLLECTION_URL, empty.impl)).toMatchObject({
      ok: false,
      code: 'EMPTY_RESPONSE',
    });
  });

  it('cancels a stream that exceeds the 40,000,000 byte limit', async () => {
    const chunk = new Uint8Array(500_000).fill(0x61);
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
      () => new Response(stream, { status: 200, headers: { 'content-type': 'text/html' } }),
    );

    const result = await fetchVogueHtml(COLLECTION_URL, impl);

    expect(result).toMatchObject({ ok: false, code: 'RESPONSE_TOO_LARGE' });
    expect(cancelled).toBe(true);
    expect(pulled).toBeGreaterThanOrEqual(81);
    expect(pulled).toBeLessThanOrEqual(82);
  });

  it('times out after 15 seconds while waiting for headers', async () => {
    vi.useFakeTimers();
    const calls: Call[] = [];
    const hangingFetch: typeof fetch = (input, init) => {
      calls.push({ input, init });
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
        });
      });
    };

    const pending = fetchVogueHtml(COLLECTION_URL, hangingFetch);
    await vi.advanceTimersByTimeAsync(15_000);

    expect(await pending).toMatchObject({ ok: false, code: 'TIMEOUT' });
    expect(calls).toHaveLength(1);
  });

  it('applies the same deadline while streaming the body', async () => {
    vi.useFakeTimers();
    const impl: typeof fetch = async (_input, init) => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('<!doctype html><html><body><p>partial'));
          init?.signal?.addEventListener('abort', () => {
            controller.error(Object.assign(new Error('aborted'), { name: 'AbortError' }));
          });
        },
      });
      return new Response(stream, { status: 200, headers: { 'content-type': 'text/html' } });
    };

    const pending = fetchVogueHtml(COLLECTION_URL, impl);
    await vi.advanceTimersByTimeAsync(15_000);

    expect(await pending).toMatchObject({ ok: false, code: 'TIMEOUT' });
  });
});
