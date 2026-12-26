// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { extractPage } from '@/lib/harvester/extract-page';
import { packageAdapter } from '@/lib/harvester/package.server';
import { sourceInput } from '@/lib/harvester/contracts';

const html = `<html><head><title>Example show</title>
<meta name="designer" content="Example designer"><meta name="year" content="2026">
<meta name="description" content="Permitted prose">
<script type="application/ld+json">{"@type":"CollectionPage","season":"Spring","description":"Other prose"}</script></head>
<body><nav><img src="/logo.png"></nav><main>
  <figure data-look-number="7" data-credit="Photographer"><img src="/thumb.jpg" srcset="/small.jpg 320w, /large.jpg 1280w" width="640" height="800" alt="Look seven"><figcaption>Look seven caption</figcaption></figure>
  <img src="/small.jpg" srcset="/small.jpg 320w, /huge.jpg 2000w">
  <img class="ad" src="/ad.png"><img src="javascript:alert(1)">
  <figure><img src="/unknown.jpg"></figure><p>Source excerpt</p>
</main></body></html>`;
const url = 'https://example.test/collection';
describe('saved HTML extractor', () => {
  it('merges overlapping image variants, keeps source order and separates display width', () => {
    const page = extractPage(html, url);
    expect(page.images).toHaveLength(2);
    expect(page.images[0]).toMatchObject({ url: 'https://example.test/huge.jpg', width: 2000, displayWidth: 640, lookNumber: 7, role: 'runway' });
    expect(page.images[0]!.alternativeUrls).toContain('https://example.test/large.jpg');
    expect(page.images[1]).toMatchObject({ role: 'unknown', ambiguous: true });
  });
  it('retains factual metadata while excluding prose without permission', () => {
    const off = extractPage(html, url), on = extractPage(html, url, true);
    expect(off).toMatchObject({ title: 'Example show', designer: 'Example designer', season: 'Spring', year: '2026', description: null, excerpts: [] });
    expect(off.images[0]!.caption).toBeNull();
    expect(on.description).toBe('Permitted prose');
    expect(on.images[0]!.caption).toBe('Look seven caption');
    expect(on.excerpts).toEqual(['Source excerpt']);
  });
  it('keeps a saved HTML package link-only and stores candidate metadata outside the DB row', async () => {
    const { images, ...page } = extractPage(html, url);
    const img = images[0]!;
    const source = sourceInput.parse({ name:'Example', adapter:'package', query:'Example', schedule:'manual', interval_seconds:2,
      retain_images:false, require_attribution:true, enabled:true, rules:{ max_items:1, manual_html:page, package_records:[{
        external_id:'ref-1', title:'Look seven', source_url:url, image_url:img.url, attribution:'Photographer', license:'Unconfirmed', license_url:'',
        extraction:{ sourceOrder:img.sourceOrder, occurrences:img.occurrences, role:img.role, ambiguous:img.ambiguous, width:img.width,
          displayWidth:img.displayWidth, displayHeight:img.displayHeight, alternativeUrls:img.alternativeUrls, alt:null, caption:null },
      }] } });
    const [candidate] = await packageAdapter.discover(source);
    expect(candidate!.rights).toBe('unconfirmed');
    expect(candidate!.raw_metadata['extraction']).toMatchObject({ width: 2000 });
    expect(candidate).not.toHaveProperty('extraction');
    expect(sourceInput.safeParse({ ...source, retain_images:true }).success).toBe(false);
  });
});
