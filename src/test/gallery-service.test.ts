import { describe, expect, it, vi } from 'vitest';
import { retrieveVogueGallery, validCollectionUrl } from '../lib/harvester/gallery-service.server';

const page = 'https://www.vogue.com/fashion-shows/spring-2011-ready-to-wear/d-g';
const env = { VOGUE_GALLERY_SERVICE_URL: 'https://browser.example.test', VOGUE_GALLERY_SERVICE_TOKEN: 'test-secret' };

describe('Vogue browser bridge', () => {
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
    expect(script.code).toContain('function readShowFacts(');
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
