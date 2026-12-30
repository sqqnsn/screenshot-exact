import test from 'node:test';
import assert from 'node:assert/strict';
import { collectionUrl, photoUrl, runwayGalleryUrl, sameRunwayGallery, walkGallery } from './gallery.mjs';

const page = 'https://www.vogue.com/fashion-shows/spring-2011-ready-to-wear/d-g';
const photo = (id, width) => 'https://assets.vogue.com/photos/' + id + '/master/w_' + width + '/' + id + '.jpg';
function port(batches) {
  let i = 0, advances = 0;
  return {
    async open(url) { assert.equal(url, page); },
    async viewAll() { return 'view-all'; },
    async read() { return batches[Math.min(i, batches.length - 1)] || []; },
    async next() { advances++; i++; return i >= batches.length ? null : 'next'; },
    async wait() {},
    get advances() { return advances; },
  };
}
test('validates collection and photo URLs', () => {
  assert.equal(collectionUrl(page + '#gallery'), page);
  assert.equal(collectionUrl('https://example.com/fashion-shows/a/b'), null);
  assert.equal(collectionUrl(page + '?token=secret'), null);
  assert.equal(photoUrl('https://localhost/photos/a.jpg'), null);
  assert.equal(runwayGalleryUrl(page + '/'), page + '/slideshow/collection');
  assert.ok(sameRunwayGallery(page + '/slideshow/collection#look-1', page));
  assert.ok(!sameRunwayGallery(page + '/slideshow/backstage', page));
  assert.ok(!sameRunwayGallery(page.replace('/d-g', '/other') + '/slideshow/collection', page));
});
test('walks, deduplicates variants and stops on repeat', async () => {
  const p = port([
    [{ src: photo('a', 1280), lookNumber: 1, credit: 'Example' }],
    [{ src: photo('a', 2560), lookNumber: 1 }, { src: photo('b', 1280), lookNumber: 2 }],
    [{ src: photo('a', 2560), lookNumber: 1 }, { src: photo('b', 1280), lookNumber: 2 }],
  ]);
  const r = await walkGallery(p, page, { pacingMs: 0 });
  assert.equal(r.ok, true);
  assert.equal(r.stoppedBecause, 'repeat');
  assert.equal(r.images.length, 2);
  assert.equal(r.images[0].url, photo('a', 2560));
  assert.equal(r.images[0].lookNumber, 1);
  assert.equal(r.images[0].credit, 'Example');
  assert.equal(r.images[0].sourceOrder, 1);
  assert.ok(r.images[0].alternativeUrls.includes(photo('a', 1280)));
});
test('static gallery ends and empty gallery fails loudly', async () => {
  const r = await walkGallery(port([[{ src: photo('a', 1280) }, { src: photo('b', 1280) }]]), page);
  assert.equal(r.stoppedBecause, 'navigation-ended');
  assert.equal(r.images.length, 2);
  const empty = await walkGallery(port([[]]), page);
  assert.equal(empty.code, 'NO_IMAGES_FOUND');
});
test('limits warn about partial results', async () => {
  const r = await walkGallery(port([[{ src: photo('a', 1280) }]]), page, { maxSlides: 1, pacingMs: 0 });
  assert.equal(r.stoppedBecause, 'max-slides');
  assert.ok(r.warnings.some(w => w.includes('incomplete')));
});

test('complete numbered grid stops without opening more slides', async () => {
  const p = port([[{ src: photo('a', 1280), lookNumber: 1, galleryTotal: 2 },
    { src: photo('b', 1280), lookNumber: 2, galleryTotal: 2 }]]);
  const r = await walkGallery(p, page, { pacingMs: 0 });
  assert.equal(r.stoppedBecause, 'gallery-complete');
  assert.equal(p.advances, 0);
});


test('reads the landing page before navigation replaces its show details', async () => {
  const client = port([[{ src: photo('one', 1024), lookNumber: 1, galleryTotal: 1 }]]);
  let slideshow = false;
  client.metadata = async () => slideshow
    ? { title: 'Slide 1', fields: [] }
    : { title: 'Example Resort 2028', fields: [['designer', 'A. Example']] };
  client.viewAll = async () => { slideshow = true; return 'view-all'; };
  const result = await walkGallery(client, page, { pacingMs: 0 });
  assert.equal(result.title, 'Example Resort 2028');
  assert.deepEqual(result.fields, [['designer', 'A. Example']]);
});

test('a missing next view reports incomplete numbered coverage without inventing a look', async () => {
  const p = port([[{ src: photo('one', 1200), lookNumber: 1, galleryTotal: 3 }], []]);
  const result = await walkGallery(p, page, { pacingMs: 0 });
  assert.equal(result.stoppedBecause, 'no-slides');
  assert.deepEqual(result.images.map(i => i.lookNumber), [1]);
  assert.ok(result.warnings.some(w => w.includes('1 of 3')));
});

test('same photo on distinct documented looks survives variant deduplication', async () => {
  const p = port([[1, 2].map(lookNumber => ({ src: photo('shared', 1200), lookNumber, galleryTotal: 2 }))]);
  const result = await walkGallery(p, page, { pacingMs: 0 });
  assert.equal(result.stoppedBecause, 'gallery-complete');
  assert.deepEqual(result.images.map(i => i.lookNumber), [1, 2]);
});
