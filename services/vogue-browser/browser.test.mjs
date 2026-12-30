// Real Chromium with a local fixture. No requests leave the browser test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createPlaywrightPort, walkGallery } from './gallery.mjs';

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

test('Playwright follows only the requested runway slideshow and advances numbered looks', async () => {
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
            ? original.fulfill({ contentType: 'text/html', body: fixture })
            : original.request().url() === slideshow
              ? original.fulfill({ contentType: 'text/html', body: gallery })
              : original.fulfill({ contentType: 'image/png', body: png }),
        }));
        return context;
      },
    };
    const port = await createPlaywrightPort(fixtureBrowser);
    try {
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
      assert.ok(result.diagnostics.viewAllSelector);
      assert.ok(result.diagnostics.nextSelector);
    } finally { await port.close(); }
  } finally { await browser.close(); }
});

