// Real Chromium with a local fixture. No requests leave the browser test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createPlaywrightPort, walkGallery } from './gallery.mjs';
import { reviewRunwaySlides } from './slide-review.mjs';

const pageUrl = 'https://www.vogue.com/fashion-shows/spring-2011-ready-to-wear/d-g';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=', 'base64');
const slideshow = pageUrl + '/slideshow/collection';
const photo = (id, width) => 'https://assets.vogue.com/photos/' + id + '/master/w_' + width + '/' + id + '.jpg';
const fixture = '<!doctype html><title>Fixture</title><meta name="house" content="A &amp; B">' +
  '<script type="application/ld+json">{"@type":"FashionShow","designer":{"name":"Test designer"}}</script><main>' +
  '<a href="' + pageUrl + '/slideshow/backstage">View all</a>' +
  '<figure data-look-number="1"><img src="' + photo('wrong', 2560) + '"></figure>' +
  '<a href="' + slideshow + '">View all</a></main>';
const gallery = '<!doctype html><title>Fixture runway</title><main>' +
  '<img src="' + photo('a', 2560) + '">' +
  '<img src="' + photo('related', 2560) + '">' +
  '<div aria-roledescription="carousel"><figure data-credit="Example"><img src="' + photo('a', 1280) + '"><span>1 / 2</span></figure>' +
  '<button aria-label="Next slide" onclick="this.previousElementSibling.querySelector(\'span\').textContent=\'2 / 2\';this.previousElementSibling.querySelector(\'img\').src=\'' + photo('b', 2560) + '\';this.disabled=true">Next</button></div></main>';

async function withFixture(slides, check, landing = fixture) {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH } : {}),
  });
  try {
    const fixtureBrowser = {
      async newContext(options) {
        const context = await browser.newContext(options);
        const route = context.route.bind(context);
        context.route = (pattern, handler) => route(pattern, original => handler({
          request: () => original.request(),
          abort: () => original.abort(),
          continue: () => original.request().url() === pageUrl
            ? original.fulfill({ contentType: 'text/html', body: landing })
            : original.request().url() === slideshow
              ? original.fulfill({ contentType: 'text/html', body: slides })
              : original.fulfill({ contentType: 'image/png', body: png }),
        }));
        return context;
      },
    };
    const port = await createPlaywrightPort(fixtureBrowser);
    try { await check(port); }
    finally { await port.close(); }
  } finally { await browser.close(); }
}

test('Playwright follows only the requested runway slideshow and advances numbered looks', async () => {
  await withFixture(gallery, async port => {
      const result = await walkGallery(port, pageUrl, { pacingMs: 100, deadlineMs: 30000 });
      assert.equal(result.ok, true);
      assert.equal(result.title, 'Fixture');
      assert.deepEqual(result.fields, [['house', 'A & B'], ['designer', 'Test designer']]);
      assert.equal(result.images.length, 2);
      assert.equal(result.images[0].lookNumber, 1);
      assert.equal(result.images[1].lookNumber, 2);
      assert.equal(result.stoppedBecause, 'gallery-complete');
      assert.equal(result.images[0].url, photo('a', 2560));
      assert.equal(result.images[1].url, photo('b', 2560));
      assert.equal(result.diagnostics.viewAllSelector, 'runway-view-all-link');
      assert.ok(result.diagnostics.nextSelector);
  });
});

test('review clicks the exact thumbnail for each angle even when all three share one look', async () => {
  const shots = ['front', 'seam', 'side'];
  const slides = '<!doctype html><main><div class="RunwayGalleryGridWrapper-test">' +
    '<div data-testid="ImageCollectionListItem" class="active" data-look-number="7">' +
    '<img id="hero" src="' + photo('front', 1280) + '"></div>' +
    '<p id="credit" class="ImageInfoPhotoCredit">Photo: front</p>' +
    '<div data-testid="expanded-filmstrip">' +
    '<p class="ImageInfoPhotoCredit">Photo: Wrong neighbor</p>' +
    shots.map((id, i) => '<button data-testid="ImageCollectionListItem" data-look-number="7" data-angle="' +
      (i === 1 ? 'detail' : 'runway') + '" data-photo="' + id + '">' +
      '<img src="' + photo(id, 1024) + '">' + (i + 1) + ' / 3</button>').join('') +
    '</div></div></main><script>' +
    'for (const item of document.querySelectorAll("button")) item.onclick = () => {' +
    'document.querySelector("#hero").src = item.querySelector("img").src;' +
    'document.querySelector("#credit").textContent = "Photo: " + item.dataset.photo;' +
    'location.hash = item.dataset.photo; };</script>';
  await withFixture(slides, async port => {
    const result = await walkGallery(port, pageUrl, { pacingMs: 50, reviewSlides: true, deadlineMs: 30000 });
    assert.equal(result.ok, true);
    assert.deepEqual(result.photoDetails.map(p => p.credit), shots);
    assert.deepEqual(result.angles.map(p => [p.lookNumber, p.role]), [[7, 'runway'], [7, 'detail'], [7, 'runway']]);
    assert.equal(result.stoppedBecause, 'gallery-complete');
  });
});

test('independent slide review matches requested photos out of order and stops at a visible wall', async () => {
  const shots = ['front', 'side', 'last'];
  const slides = '<!doctype html><main><div class="RunwayGalleryGridWrapper-test">' +
    '<div data-testid="ImageCollectionListItem" class="active" data-look-number="7">' +
    '<img id="hero" src="' + photo('front', 1280) + '"></div>' +
    '<p id="credit" class="ImageInfoPhotoCredit">Photo: front</p>' +
    '<div data-testid="expanded-filmstrip">' +
    shots.map(id => '<button data-testid="ImageCollectionListItem" data-photo="' + id + '">' +
      '<img src="' + photo(id, 1024) + '"></button>').join('') +
    '</div></div><dialog><p>Vogue Runway is exclusive to subscribers</p></dialog></main><script>' +
    'for (const item of document.querySelectorAll("button")) item.onclick = () => {' +
    'document.querySelector("#hero").src = item.querySelector("img").src;' +
    'document.querySelector("#credit").textContent = "Photo: " + item.dataset.photo;' +
    'location.hash = item.dataset.photo;' +
    'if (item.dataset.photo === "last") document.querySelector("dialog").showModal(); };</script>';
  await withFixture(slides, async port => {
    const ids = ['side/side.jpg', 'front/front.jpg', 'last/last.jpg'];
    const result = await reviewRunwaySlides(port, pageUrl, ids, 20000);
    assert.equal(result.stop, 'access-restricted');
    assert.deepEqual(result.slideLabels.map(item => [item.id, item.credit]), [[ids[0], 'side'], [ids[1], 'front']]);
    assert.equal('images' in result, false);
  });
});

test('opt-in slide review preserves the public heading and card at a subscriber screen', async () => {
  const landing = '<title>D&amp;G Spring 2012 Ready-to-Wear | Vogue</title><main>' +
    '<header data-testid="BundleHeader"><div class="BundleHeaderHedDekBlock-x">' +
    '<h1 data-testid="bundle-header">D&amp;G</h1><p class="BundleHeaderSubHed-x">Spring 2012</p>' +
    '<p class="BundleHeaderDekText-x">By Designer A &amp; Designer B</p></div></header>' +
    '<p class="RunwayShowReviewAttribution">By Author</p>' +
    '<a href="' + slideshow + '#77"><figure><img src="' + photo('front', 900) +
    '"><span>01</span><figcaption>Look 1</figcaption></figure></a>' +
    '<a href="' + slideshow + '#2"><img src="' + photo('missing', 900) + '" alt="Image may contain Model">02</a>' +
    '<a href="' + slideshow.replace('/d-g/', '/other/') + '#3"><img src="' + photo('other', 900) + '">Look 3</a>' +
    '<a href="' + slideshow + '">View all</a></main>';
  const wall = '<dialog open><p>Vogue Runway is exclusive to subscribers</p></dialog>' + gallery;
  await withFixture(wall, async port => {
    const result = await walkGallery(port, pageUrl, { pacingMs: 20, reviewSlides: true });
    assert.equal(result.stoppedBecause, 'access-restricted');
    assert.deepEqual(result.fields, [['designer', 'Designer A & Designer B']]);
    assert.deepEqual(result.images.map(image => [image.url, image.lookNumber]), [[photo('front', 900), 1]]);
    assert.equal(result.slidesRead, 0);
  }, landing);
});

test('View all clicks the requested collection button after Backstage and another show, then reads only its 62 photos', async () => {
  const backstage = pageUrl + '/slideshow/backstage';
  const other = slideshow.replace('/d-g/', '/other/');
  const group = (href, id) => '<div class="RunwayShowGalleryItemsCollection-test"><div data-testid="ContentWithCTA">' +
    Array.from({ length: 6 }, (_, i) =>
      '<a href="' + href + '#' + (i+1) + '"><figure><img src="' + photo(id + (i+1), 360) +
      '"><figcaption>Look ' + (i+1) + '</figcaption></figure></a>').join('') +
    '<div><button onclick="setTimeout(() => location.href=\'' + href + '#clicked\', 100)">View all</button></div></div></div>';
  const landing = '<main>' + group(backstage, 'backstage') + group(other, 'other') +
    '<div data-testid="ContentWithCTA"><a href="' + pageUrl + '/more">Other shows</a>' +
    '<button onclick="document.body.replaceChildren()">View all</button></div>' +
    group(slideshow, '') + '</main>';
  const slides = '<main><div class="RunwayGalleryGridWrapper-test">' +
    '<div class="active" data-testid="ImageCollectionListItem"><img src="' + photo('1', 1920) + '"></div>' +
    '<p class="ImageInfoPhotoCredit">Photo: First credit</p>' +
    '<div data-testid="expanded-filmstrip">' +
    Array.from({ length: 62 }, (_, i) => '<button data-testid="ImageCollectionListItem" onclick="document.querySelector(\'dialog\').showModal()">' +
      '<img src="' + photo(String(i+1), 1080) + '">' + (i+1) + ' / 62</button>').join('') +
    '<a href="' + backstage + '"><img src="' + photo('backstage', 1080) + '">1 / 62</a>' +
    '<a href="' + other + '"><img src="' + photo('other', 1080) + '">2 / 62</a>' +
    '</div></div><figure data-look-number="4"><img src="' + photo('recommendation', 1080) + '"></figure>' +
    '<dialog><p>Vogue Runway is exclusive to subscribers</p></dialog></main>';
  await withFixture(slides, async port => {
    const result = await walkGallery(port, pageUrl);
    assert.equal(result.diagnostics.viewAllSelector, 'runway-view-all-button');
    assert.equal(result.photoDetails[0].sourceUrl, slideshow + '#clicked');
    assert.equal(result.stoppedBecause, 'gallery-complete');
    assert.deepEqual(result.images.map(image => image.url),
      Array.from({ length: 62 }, (_, i) => photo(String(i+1), i === 0 ? 1920 : 1080)));
    assert.equal(result.images[61].url, photo('62', 1080));
    assert.equal(result.images.filter(img => img.lookDocumented !== false).length, 6);
    assert.deepEqual(result.photoDetails.map(photo => photo.credit), ['First credit']);
    assert.equal(await port.accessRestricted(), false);
  }, landing);
});

test('View all can expand Collection in place before the verified slideshow opens', async () => {
  const card = (id, look) => '<a href="' + slideshow + '#' + id + '"><img src="' + photo(id, 360) + '">Look ' + look + '</a>';
  const landing = '<main><div data-testid="ContentWithCTA">' + card('a', 7) +
    '<div hidden>' + card('b', 12) + '</div>' +
    '<button onclick="this.previousElementSibling.hidden=false;this.remove()">View all</button></div>' +
    '<div data-testid="ContentWithCTA"><a href="' + pageUrl + '/slideshow/backstage#1">' +
    '<img src="' + photo('b', 360) + '">Look 3</a><button onclick="document.body.replaceChildren()">View all</button></div></main>';
  await withFixture(gallery, async port => {
    const result = await walkGallery(port, pageUrl, { pacingMs: 20 });
    assert.equal(result.stoppedBecause, 'gallery-complete');
    assert.equal(result.diagnostics.viewAllSelector, 'runway-view-all-button-then-link');
    assert.deepEqual(result.images.map(img => [img.url, img.lookNumber, img.landingLook]),
      [[photo('a', 2560), 7, true], [photo('b', 2560), 12, true]]);
  }, landing);
});

test('a section with mixed destinations never gets a View all click', async () => {
  const landing = '<main><div data-testid="ContentWithCTA">' +
    '<a href="' + slideshow + '#1">Look 1</a><a href="' + pageUrl + '/slideshow/backstage">Backstage</a>' +
    '<button onclick="document.body.replaceChildren()">View all</button></div></main>';
  await withFixture(gallery, async port => {
    const result = await walkGallery(port, pageUrl, { pacingMs: 20 });
    assert.equal(result.diagnostics.viewAllSelector, 'runway-slideshow-link');
    assert.equal(result.stoppedBecause, 'gallery-complete');
  }, landing);
});

test('Backstage, details and related shows alone cannot supply a runway gallery or preview', async () => {
  const destinations = [pageUrl + '/slideshow/backstage', pageUrl + '/slideshow/details', slideshow.replace('/d-g/', '/other/')];
  const landing = '<main>' + destinations.map((href, i) => '<div data-testid="ContentWithCTA">' +
    '<a href="' + href + '"><img src="' + photo('wrong-' + i, 1200) + '">Look 1</a>' +
    '<button onclick="document.body.replaceChildren()">View all</button></div>').join('') + '</main>';
  await withFixture(gallery, async port => {
    const result = await walkGallery(port, pageUrl, { pacingMs: 20 });
    assert.equal(result.code, 'NO_IMAGES_FOUND');
    assert.equal(result.diagnostics.viewAllSelector, null);
  }, landing);
});

test('the default walk follows View all and Show Collection despite subscriber wording beside the public grid', async () => {
  const message = '<div data-testid="expanded-canvas"><p>Vogue Runway is exclusive to subscribers</p></div>';
  const slides = '<main>' + message +
    '<button onclick="this.nextElementSibling.hidden=false">Show Collection</button>' +
    '<div hidden class="RunwayGalleryGridWrapper-test">' +
    '<div data-testid="ImageCollectionListItem" class="active"><img src="' + photo('a', 1280) + '"></div>' +
    '<p class="ImageInfoPhotoCredit">Photo: Visible credit</p>' +
    '<div data-testid="expanded-filmstrip">' +
    '<button><img src="' + photo('a', 320) + '">1 / 2</button>' +
    '<button><img src="' + photo('b', 320) + '">2 / 2</button>' +
    '<button hidden><img src="' + photo('hidden', 320) + '">3 / 3</button></div></div></main>';
  await withFixture(slides, async port => {
    const result = await walkGallery(port, pageUrl, { pacingMs: 20 });
    assert.equal(result.stoppedBecause, 'gallery-complete');
    assert.deepEqual(result.images.map(img => img.url), [photo('a', 1280), photo('b', 320)]);
    assert.deepEqual(result.photoDetails.map(detail => detail.credit), ['Visible credit']);
    assert.equal(result.warnings.length, 0);
  }, fixture + message);
});

test('the default walk reports a preview count when the slideshow supplies no photos', async () => {
  const landing = '<main>' + Array.from({ length: 6 }, (_, i) =>
    '<a href="' + slideshow + '#' + (i + 1) + '"><img src="' + photo(String(i + 1), 360) + '">Look ' + (i + 1) + '</a>').join('') +
    '<a href="' + slideshow + '">View all</a></main>';
  const slides = '<main><p>Look 1 / 62</p><div data-testid="expanded-canvas"><p>Vogue Runway is exclusive to subscribers</p></div></main>';
  await withFixture(slides, async port => {
    const result = await walkGallery(port, pageUrl, { pacingMs: 20 });
    assert.equal(result.stoppedBecause, 'no-slides');
    assert.equal(result.images.length, 6);
    assert.equal(result.slidesRead, 0);
    assert.ok(result.warnings.some(warning => warning.includes('6 of 62')));
    assert.ok(!result.warnings.some(warning => /subscri/i.test(warning)));
  }, landing);
});

test('opt-in slide review keeps only independently visible public thumbnails on a restricted canvas', async () => {
  const slides = '<main><p>Look 1 / 3</p><div data-testid="expanded-canvas"><p>Vogue Runway is exclusive to subscribers</p>' +
    '<figure data-look-number="1"><img src="' + photo('canvas', 1200) + '"></figure></div>' +
    '<div data-testid="expanded-filmstrip">' +
    '<button><img width="32" height="32" src="' + photo('public', 140) + '" data-original="' + photo('public', 1280) + '">1 / 3</button>' +
    '<button hidden><img src="' + photo('hidden', 140) + '">2 / 3</button>' +
    '<button style="position:absolute;left:-300px"><img src="' + photo('offscreen', 140) + '">3 / 3</button></div></main>';
  await withFixture(slides, async port => {
    const result = await walkGallery(port, pageUrl, { pacingMs: 20, reviewSlides: true });
    assert.equal(result.stoppedBecause, 'access-restricted');
    assert.deepEqual(result.images.map(img => img.url), [photo('public',140)]);
    assert.ok(result.warnings.some(warning => warning.includes('Found 1 of 3 public photos')));
    assert.ok(!result.photoDetails?.length);
  });
});

