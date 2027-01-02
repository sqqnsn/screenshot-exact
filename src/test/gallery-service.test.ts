import { describe, expect, it, vi } from 'vitest';
import { retrieveSlideLabels, retrieveVogueGallery, validCollectionUrl } from '../lib/harvester/gallery-service.server';
import { readActiveRunwayPhoto, readRunwayPhotos } from '../../services/vogue-browser/gallery.mjs';

const page = 'https://www.vogue.com/fashion-shows/spring-2011-ready-to-wear/d-g';
const env = { VOGUE_GALLERY_SERVICE_URL: 'https://browser.example.test', VOGUE_GALLERY_SERVICE_TOKEN: 'test-secret' };

describe('Vogue browser bridge', () => {
  it('respects a self-hosted browser that is still closing the grid session', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response('Busy', { status: 429, headers: { 'retry-after': '2' } }));
    const reply = await retrieveSlideLabels(page, [{ id: 'a/a.jpg', lookNumber: null }], env, fetcher);
    expect(reply).toEqual({ labels: [], stop: 'rate-limited', retryAfterSeconds: 2 });
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('sends only the show on the first call and only confirmed photo IDs to the separate slide endpoint', async () => {
    const targets = [{ id: 'a/a.jpg', lookNumber: 4 }, { id: 'b/b.jpg', lookNumber: null }];
    const item = { ...targets[0], sourceUrl: page + '/slideshow/collection#4', credit: 'Studio', model: null };
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ ok: true, pageUrl: page, images: [] }))
      .mockResolvedValueOnce(Response.json({ ok: true, pageUrl: page, slideLabels: [item], stop: 'access-restricted' }));
    await retrieveVogueGallery(page, env, fetcher);
    expect(await retrieveSlideLabels(page, targets, env, fetcher))
      .toEqual({ labels: [item], stop: 'access-restricted' });
    expect(fetcher.mock.calls.map(([url, init]) => [String(url), JSON.parse(String(init?.body))])).toEqual([
      [env.VOGUE_GALLERY_SERVICE_URL + '/collect', { pageUrl: page }],
      [env.VOGUE_GALLERY_SERVICE_URL + '/slides', { pageUrl: page, ids: ['a/a.jpg', 'b/b.jpg'] }],
    ]);
    await retrieveSlideLabels(page, [targets[0]!, targets[0]!], env, fetcher);
    await retrieveSlideLabels(page, Array(26).fill(targets[0]), env, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('validates URLs and reports missing configuration without making a request', async () => {
    const fetcher = vi.fn<typeof fetch>();
    expect(validCollectionUrl(page + '#gallery')).toBe(page);
    expect(validCollectionUrl('https://example.test/fashion-shows/a/b')).toBeNull();
    expect(await retrieveVogueGallery(page, {}, fetcher)).toMatchObject({ ok: false, code: 'BROWSER_UNAVAILABLE' });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('maps only supported photos into the existing parser format', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      ok: true, pageUrl: page, title: 'D&G <show>', slidesRead: 2, stoppedBecause: 'repeat',
      images: [
        { url: 'https://assets.vogue.com/photos/a/master/w_2560/a.jpg', lookNumber: 1, credit: 'A & B' },
        { url: 'https://example.test/a.jpg' },
      ],
      warnings: ['Repeated slide'], diagnostics: { viewAllSelector: 'view', nextSelector: 'next' },
    }));
    const result = await retrieveVogueGallery(page, env, fetcher);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.html).toContain('D&amp;G &lt;show&gt;');
    expect(result.html).toContain('data-look-number="1"');
    expect(result.html).toContain('A &amp; B');
    expect(result.html).not.toContain('example.test/a.jpg');
    expect(result.stoppedBecause).toBe('repeat');
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('surfaces no-image selector diagnostics', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      ok: false, code: 'NO_IMAGES_FOUND', message: 'No images',
      diagnostics: { stoppedBecause: 'no-slides' },
    }, { status: 422 }));
    const result = await retrieveVogueGallery(page, env, fetcher);
    expect(result).toMatchObject({ ok: false, code: 'NO_IMAGES_FOUND' });
    if (!result.ok) expect(result.message).toContain('no-slides');
  });
});

describe('Cloudflare Browser Run gallery bridge', () => {
  const cloudflare = { CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_BROWSER_RUN_TOKEN: 'mock-browser-token' };
  const base = 'https://api.cloudflare.com/client/v4/accounts/' + cloudflare.CLOUDFLARE_ACCOUNT_ID + '/browser-run';
  const headers = { 'cf-browser-session-id': 'session-1' };

  it('passes on a bounded Cloudflare Retry-After only for slides, without opening another session', async () => {
    const targets = [{ id: 'a/a.jpg', lookNumber: null }];
    for (const seconds of ['20', '0', '120', 'bad']) {
      const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(
        Response.json({}, { status: 429, headers: { 'retry-after': seconds } }));
      expect(await retrieveSlideLabels(page, targets, cloudflare, fetcher)).toEqual({
        labels: [], stop: 'rate-limited', ...(seconds === '20' ? { retryAfterSeconds: 20 } : {}),
      });
      expect(fetcher).toHaveBeenCalledOnce();
    }
  });

  it('distinguishes provider failures from a subscription screen without any automatic retry', async () => {
    const targets = [{ id: 'a/a.jpg', lookNumber: null }];
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ detail: 'private' }, { status: 429 }))
      .mockResolvedValueOnce(Response.json({ detail: 'private' }, { status: 400 }))
      .mockRejectedValueOnce(new Error('private'));
    for (const stop of ['rate-limited', 'browser-error', 'connection-failed']) {
      expect(await retrieveSlideLabels(page, targets, cloudflare, fetcher)).toEqual({ labels: [], stop });
    }
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('runs only the separate slide check and closes its Cloudflare session', async () => {
    const target = { id: 'a/a.jpg', lookNumber: null };
    const item = { ...target, sourceUrl: page + '/slideshow/collection#1', model: 'Example', credit: null };
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ success: true, result: { ok: true, pageUrl: page,
        slideLabels: [item], stop: null, images: [{ url: 'untrusted' }] } }, { headers }))
      .mockResolvedValueOnce(new Response());
    expect(await retrieveSlideLabels(page, [target], cloudflare, fetcher)).toEqual({ labels: [item], stop: null });
    const script = JSON.parse(String(fetcher.mock.calls[0]![1]?.body));
    expect(script.code).toContain('await reviewRunwaySlides(port, pageUrl, ["a/a.jpg"])');
    expect(script.code).not.toContain('await walkGallery(port, pageUrl)');
    expect(script.code).not.toContain(cloudflare.CLOUDFLARE_BROWSER_RUN_TOKEN);
    expect(() => new Function('return (' + script.code + ')')).not.toThrow();
    expect(fetcher).toHaveBeenLastCalledWith(base + '/devtools/browser/session-1', expect.objectContaining({ method: 'DELETE' }));
  });

  it('rejects incomplete credentials and other hosts before starting a session', async () => {
    const fetcher = vi.fn<typeof fetch>();
    expect(await retrieveVogueGallery(page, { CLOUDFLARE_ACCOUNT_ID: 'bad' }, fetcher))
      .toMatchObject({ ok: false, code: 'BROWSER_CONFIG_INVALID' });
    expect(await retrieveVogueGallery('https://example.test/fashion-shows/a/b', cloudflare, fetcher))
      .toMatchObject({ ok: false, code: 'URL_INVALID' });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('submits the restricted walker, preserves gallery metadata and closes the session', async () => {
    const result = { ok: true, pageUrl: page, slidesRead: 3, stoppedBecause: 'repeat',
      images: [{ url: 'https://assets.vogue.com/photos/a/master/w_1200/a.jpg', lookNumber: 4 },
        { url: 'https://example.test/b.jpg' }], warnings: ['Repeated slide'] };
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ success: true, result }, { headers }))
      .mockResolvedValueOnce(new Response());
    const reply = await retrieveVogueGallery(page, cloudflare, fetcher);
    const [url, request] = fetcher.mock.calls[0]!;
    expect(url).toBe(base + '/script?keep_alive=10000');
    expect(request?.method).toBe('POST');
    expect(new Headers(request?.headers).get('authorization')).toBe('Bearer ' + cloudflare.CLOUDFLARE_BROWSER_RUN_TOKEN);
    const script = JSON.parse(String(request?.body));
    expect(script.library).toBe('playwright');
    expect(script.code).toContain('function walkGallery(');
    expect(script.code).toContain('await walkGallery(port, pageUrl);');
    expect(script.code).not.toContain('await reviewRunwaySlides(');
    expect(script.code).toContain('function readShowFacts(');
    expect(script.code).toContain('function readActiveRunwayPhoto(');
    expect(script.code).toContain('function readLandingLooks(');
    expect(() => new Function('return (' + script.code + ')')).not.toThrow();
    expect(script.code).not.toMatch(/^\s*(import|export)\s/m);
    expect(script.code).not.toContain(cloudflare.CLOUDFLARE_BROWSER_RUN_TOKEN);
    expect(reply).toMatchObject({ ok: true, slidesRead: 3, warnings: ['Repeated slide'], stoppedBecause: 'repeat' });
    if (reply.ok) {
      expect(reply.html).toContain('data-look-number="4"');
      expect(reply.html).not.toContain('example.test');
    }
    expect(fetcher).toHaveBeenLastCalledWith(base + '/devtools/browser/session-1', expect.objectContaining({ method: 'DELETE' }));
  });

  it('reports rate limits without reflecting provider errors or starting another browser', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ errors: [{ message: 'private detail' }] }, { status: 429, headers }))
      .mockResolvedValueOnce(new Response());
    const reply = await retrieveVogueGallery(page, cloudflare, fetcher);
    expect(reply).toMatchObject({ ok: false, code: 'BROWSER_RATE_LIMITED' });
    expect(JSON.stringify(reply)).not.toContain('private detail');
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[1]?.[1]?.method).toBe('DELETE');
  });

  it('uses the original Cloudflare gallery walk and accepts available exact labels', async () => {
    const result = { ok: true, pageUrl: page, stoppedBecause: 'gallery-complete',
      images: [{ url: 'https://assets.vogue.com/photos/a/master/w_1200/a.jpg', lookNumber: 1 }],
      photoDetails: [{ url: 'https://assets.vogue.com/photos/a/master/w_1200/a.jpg', lookNumber: 1,
        sourceUrl: page + '/slideshow/collection', model: 'Example model', credit: 'Example credit' }],
    };
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ success: true, result }, { headers }))
      .mockResolvedValueOnce(new Response());
    const response = await retrieveVogueGallery(page, cloudflare, fetcher);
    const code = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body)).code;
    expect(code).toContain('await walkGallery(port, pageUrl);');
    expect(code).not.toContain('reviewSlides: true');
    expect(response.ok && response.review?.photos).toEqual(result.photoDetails);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

it('downgrades a complete reply when filtering removes photos, preserving distinct documented numbers', async () => {
  const url = 'https://assets.vogue.com/photos/test/master/w_1024/one.jpg';
  const reply = await retrieveVogueGallery(page, env, async () => Response.json({
    ok: true, pageUrl: page, stoppedBecause: 'gallery-complete', images: [
      { url, lookNumber: 1 }, { url, lookNumber: 1 }, { url, lookNumber: 2 }, { url: 'https://example.test/other.jpg' },
    ],
  }));
  if (!reply.ok) throw Error(reply.message);
  expect(reply.stoppedBecause).toBe('photos-omitted');
  expect(reply.warnings.join(' ')).toContain('unsupported');
  expect(reply.html.match(/<figure /g)).toHaveLength(2);
  expect(reply.html).toContain('data-look-number="2"');
});

describe('same-look gallery review', () => {
  const image = (id: string) => 'https://assets.vogue.com/photos/' + id + '/master/w_1200/' + id + '.jpg';
  const sourceUrl = page + '/slideshow/collection#look-7';
  const detail = { sourceUrl, lookNumber: 7, url: image('detail'), role: 'detail' };

  it('distinguishes documented numbers from position markers and includes only exact angle evidence', () => {
    const main = document.createElement('main');
    main.innerHTML = '<figure aria-posinset="5"><img src="' + image('position') + '"></figure>' +
      '<figure><img src="' + image('counter') + '">6 / 8</figure>' +
      '<figure data-look-number="7" data-angle="close-up"><img src="' + detail.url + '"></figure>' +
      '<figure aria-label="Look 7 – Runway"><img src="' + image('side') + '"></figure>';
    document.body.append(main);
    try {
      expect(readRunwayPhotos()).toMatchObject([
        { src: image('counter'), lookNumber: 6, lookDocumented: false },
        { src: detail.url, lookNumber: 7, lookDocumented: true, role: 'detail' },
        { src: image('side'), lookNumber: 7, lookDocumented: true, role: 'runway' },
      ]);
    } finally { main.remove(); }
  });

  it('reads the visible credit on the active image and ignores neighboring and hidden model labels', () => {
    const main = document.createElement('main');
    main.innerHTML = '<div class="RunwayGalleryGridWrapper-x">' +
      '<div class="active" data-testid="ImageCollectionListItem" data-look-number="7">' +
      '<img data-credit="Studio" src="' + detail.url + '"></div>' +
      '<div data-testid="ImageCollectionListItem"><span class="ImageInfoModel">Model: Neighbor</span></div>' +
      '<div data-testid="expanded-filmstrip"><span class="ImageInfoModel">Model: Filmstrip</span></div>' +
      '<span class="ImageInfoModel">Model: Sam</span><span hidden class="ImageInfoModel">Model: Hidden</span></div>';
    document.body.append(main);
    const visible = vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue({ length: 1 } as DOMRectList);
    try {
      expect(readActiveRunwayPhoto()).toMatchObject({ src: detail.url, lookNumber: 7, credit: 'Studio', model: 'Sam' });
    } finally { visible.mockRestore(); main.remove(); }
  });

  it('keeps verified same-show angle links and rejects incorrect pairs, credentials and counter-only evidence', async () => {
    const counter = { ...detail, url: image('counter'), lookDocumented: false };
    const reply = await retrieveVogueGallery(page, env, async () => Response.json({
      ok: true, pageUrl: page, stoppedBecause: 'gallery-complete',
      images: [detail, counter, { ...detail, url: image('unverified') }],
      photoDetails: [detail, detail, counter],
      angles: [detail, detail, counter, { ...detail, url: image('unverified') },
        { ...detail, sourceUrl: page.replace('/d-g', '/other') + '/slideshow/collection' },
        { ...detail, lookNumber: 8 }, { ...detail, url: image('a') + '?session=unsafe' }],
    }));
    if (!reply.ok) throw Error(reply.message);
    expect(reply.review?.angles).toEqual([detail]);
    expect(reply.review?.photos).toHaveLength(3);
    expect(reply.review.checked).toBe(2);
    expect(reply.review.photos[2]).toMatchObject({url: image('unverified'), sourceUrl: page, credit: null, model: null});
    expect(reply.review?.photos[1]?.lookDocumented).toBe(false);
    expect(reply.stoppedBecause).toBe('gallery-complete');
    expect(reply.html.match(/data-look-number=/g)).toHaveLength(2);
  });
});
