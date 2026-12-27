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
