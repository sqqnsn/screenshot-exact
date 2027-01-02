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

test('a collection review opens every numbered photo beyond the first archive page', async () => {
  const grid = Array.from({ length: 59 }, (_, i) => ({
    src: photo(`photo-${i + 1}`, 1280), lookNumber: i + 1, galleryTotal: 59,
  }));
  const p = port([grid]);
  const opened = [];
  p.inspectLook = async (look, id) => {
    assert.equal(id, `photo-${look}/photo-${look}.jpg`);
    opened.push(look);
    return { sourceUrl: runwayGalleryUrl(page) + '#look-' + look,
      model: look === 1 ? 'First model' : null, credit: look === 1 ? 'First photographer' : null };
  };
  const r = await walkGallery(p, page, { pacingMs: 0, reviewSlides: true });
  assert.equal(r.stoppedBecause, 'gallery-complete');
  assert.deepEqual(opened, grid.map(image => image.lookNumber));
  assert.equal(r.photoDetails[0].credit, 'First photographer');
  assert.equal(r.photoDetails[1].credit, null);
  assert.equal(r.photoDetails[58].lookNumber, 59);
});

test('collection review reports reused photos and slides it could not verify', async () => {
  const p = port([[{ src: photo('reused', 1280), lookNumber: 1, galleryTotal: 3 },
    { src: photo('reused', 1280), lookNumber: 2, galleryTotal: 3 },
    { src: photo('last', 1280), lookNumber: 3, galleryTotal: 3 }]]);
  const opened = [];
  p.inspectLook = async look => { opened.push(look); return null; };
  const r = await walkGallery(p, page, { pacingMs: 0, reviewSlides: true });
  assert.deepEqual(opened, [3]);
  assert.deepEqual(r.photoDetails, []);
  assert.ok(r.warnings.some(warning => warning.includes('Checked 0 of 3')));
});

test('collection review stops at a subscriber gate and retains earlier slide evidence', async () => {
  const grid = [1, 2, 3].map(lookNumber => ({ src: photo('slide-' + lookNumber, 1280), lookNumber, galleryTotal: 3 }));
  const p = port([grid]);
  const opened = [];
  let restricted = false;
  p.accessRestricted = async () => restricted;
  p.inspectLook = async look => {
    opened.push(look);
    restricted = look === 2;
    return { sourceUrl: runwayGalleryUrl(page) + '#look-' + look, credit: 'Photographer' };
  };
  const r = await walkGallery(p, page, { reviewSlides: true });
  assert.deepEqual(opened, [1, 2]);
  assert.equal(r.stoppedBecause, 'access-restricted');
  assert.deepEqual(r.photoDetails.map(detail => detail.lookNumber), [1]);
  assert.ok(r.warnings.some(warning => warning.includes('subscription screen')));
  const blocked = await walkGallery(p, page, { reviewSlides: true });
  assert.equal(blocked.code, 'BROWSER_SOURCE_RESTRICTED');
});

test('a second photo on the same documented look keeps its own credit and role', async () => {
  const grid = [
    { src: photo('front', 1024), lookNumber: 1, galleryTotal: 1 },
    { src: photo('front', 2048), lookNumber: 1, galleryTotal: 1 },
    { src: photo('seam', 1024), lookNumber: 1, galleryTotal: 1, role: 'detail' },
    { src: photo('side', 1024), lookNumber: 1, galleryTotal: 1, role: 'runway' },
  ];
  const p = port([grid]);
  p.inspectLook = async (look, id) => ({
    sourceUrl: runwayGalleryUrl(page) + '#look-' + look,
    credit: id === 'seam/seam.jpg' ? 'Seam credit' : null, model: 'Model A',
  });
  const result = await walkGallery(p, page, { pacingMs: 0, reviewSlides: true });
  assert.deepEqual(result.photoDetails.map(item => item.credit), [null, 'Seam credit', null]);
  assert.deepEqual(result.angles, ['detail', 'runway'].map((role, i) => ({
    sourceUrl: runwayGalleryUrl(page) + '#look-1', lookNumber: 1, role, url: grid[i + 2].src,
  })));
  assert.equal((await walkGallery(port([grid]), page)).angles, undefined);
});

test('a counter can help match an image but cannot document its look or additional angle', async () => {
  const p = port([[{ src: photo('number', 1024), lookNumber: 1, lookDocumented: false, galleryTotal: 1, role: 'detail' }]]);
  p.inspectLook = async () => ({ sourceUrl: runwayGalleryUrl(page), credit: 'Photo credit', model: null });
  const result = await walkGallery(p, page, { reviewSlides: true });
  assert.equal(result.photoDetails[0].lookDocumented, false);
  assert.deepEqual(result.angles ?? [], []);
});

test('a conflicting active look and a different show are excluded from review', async () => {
  const p = port([[1, 2].map(lookNumber => ({ src: photo(String(lookNumber), 1000), lookNumber, galleryTotal: 2, role: 'detail' }))]);
  p.inspectLook = async look => ({
    sourceUrl: runwayGalleryUrl(look === 1 ? page : page.replace('/d-g', '/other')),
    lookNumber: 2, credit: 'Wrong', model: 'Wrong',
  });
  const result = await walkGallery(p, page, { reviewSlides: true });
  assert.deepEqual(result.photoDetails, []);
  assert.deepEqual(result.angles ?? [], []);
  assert.notEqual(result.stoppedBecause, 'gallery-complete');
});
