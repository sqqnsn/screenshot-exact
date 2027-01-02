import { EventEmitter } from 'node:events';
import type { IncomingMessage, RequestOptions } from 'node:http';
import { Readable } from 'node:stream';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPublicCollectionHtml, publicResourceUrl, requestPublicResource } from './public-page.server';
import { downloadImage } from './download-image.server';
import { webcrypto } from 'node:crypto';

const { lookup, request } = vi.hoisted(() => ({ lookup: vi.fn(), request: vi.fn() }));
vi.mock('node:dns', () => ({ default: { lookup }, lookup }));
vi.mock('node:https', () => ({ default: { request }, request }));

const gallery = 'https://www.firstview.com/collection_images.php?id=25486';
const html = '<title>D&amp;G runway</title><img src="/preview.jpg">';
const publicAddress = { address: '93.184.216.34', family: 4 };

function reply(status: number, headers: Record<string, string> = { 'content-type': 'text/html' }, bytes = Buffer.from(html)) {
  request.mockImplementation((_target: string, options: RequestOptions, receive: (message: IncomingMessage) => void) => {
    const connection = new EventEmitter();
    return Object.assign(connection, { end() {
      options.lookup!('www.firstview.com', { all: false }, (error, address) => {
        if (error) { connection.emit('error', error); return; }
        expect(address).toBe(publicAddress.address);
        const incoming = Object.assign(Readable.from([bytes]), { statusCode: status, headers });
        receive(incoming as unknown as IncomingMessage);
      });
    } });
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  lookup.mockImplementation((_host, _options, done) => done(null, [publicAddress]));
  reply(200);
});

describe('public collection page retrieval', () => {
  it('uses the checked DNS address, preserves gallery query parameters and drops fragments', async () => {
    expect(await fetchPublicCollectionHtml(gallery + '#photo')).toEqual({ ok: true, pageUrl: gallery, html });
    expect(lookup).toHaveBeenCalledExactlyOnceWith('www.firstview.com', { all: true }, expect.any(Function));
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0]?.[0]).toBe(gallery);
    expect(request.mock.calls[0]?.[1]).toMatchObject({ agent: false, method: 'GET' });
    expect(request.mock.calls[0]?.[1].headers).not.toHaveProperty('cookie');
    expect(request.mock.calls[0]?.[1].headers).not.toHaveProperty('authorization');
  });

  it.each(['https://127.0.0.1', 'https://[::1]', 'https://local.internal', 'https://photos.example.org:9000',
    'http://www.firstview.com', 'https://login:secret@www.firstview.com', gallery + '&token=fixture',
    gallery + '#/slide?access_token=fixture', gallery + '&api_key=fixture'])(
    'blocks a private or credentialed URL before requesting it (%s)', async url => {
      expect(await fetchPublicCollectionHtml(url)).toMatchObject({ ok: false, code: 'URL_INVALID' });
      expect(request).not.toHaveBeenCalled();
    },
  );

  it.each([{ address: '10.0.0.1', family: 4 }, { address: '169.254.169.254', family: 4 },
    { address: '::ffff:127.0.0.1', family: 6 }, { address: 'fd00::1', family: 6 }])(
    'blocks a private DNS answer even alongside a public one (%j)', async privateAddress => {
      lookup.mockImplementationOnce((_host, _options, done) => done(null, [publicAddress, privateAddress]));
      expect(await fetchPublicCollectionHtml(gallery)).toMatchObject({ ok: false, code: 'NETWORK_ERROR' });
    },
  );

  it.each([[302, 'REDIRECT_NOT_FOLLOWED'], [403, 'ACCESS_FORBIDDEN'], [429, 'RATE_LIMITED']] as const)(
    'stops after HTTP %s', async (status, code) => {
      reply(status, { location: 'https://127.0.0.1', 'retry-after': '60' });
      expect(await fetchPublicCollectionHtml(gallery)).toMatchObject({ ok: false, code });
      expect(request).toHaveBeenCalledTimes(1);
    },
  );

  it('downloads an image through the checked public address and validates its bytes', async () => {
    vi.stubGlobal('crypto', webcrypto);
    const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
    reply(200, { 'content-type': 'image/jpeg' }, bytes);
    const url = 'https://www.firstview.com/photo.jpg';
    const parsed = publicResourceUrl(url)!;
    const result = await downloadImage(url, { allowedHosts: [parsed.hostname] },
      (target, init) => requestPublicResource(String(target), init ?? {}));
    expect(result).toMatchObject({ ok: true, mime: 'image/jpeg', size: bytes.length, bytes: new Uint8Array(bytes) });
    vi.unstubAllGlobals();
  });
});
