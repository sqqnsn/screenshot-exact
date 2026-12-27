// Real Chromium with a local fixture. No requests leave the browser test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createPlaywrightPort, walkGallery } from './gallery.mjs';

const pageUrl = 'https://www.vogue.com/fashion-shows/spring-2011-ready-to-wear/d-g';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=', 'base64');
const fixture = '<!doctype html><title>Fixture</title><main><button onclick="document.querySelector(\'dialog\').showModal()">View all</button>' +
  '<dialog><figure data-look-number="1" data-credit="Example"><img src="https://assets.vogue.com/photos/a/master/w_1280/a.jpg"></figure>' +
  '<button aria-label="Next slide" onclick="this.previousElementSibling.dataset.lookNumber=2;this.previousElementSibling.querySelector(\'img\').src=\'https://assets.vogue.com/photos/b/master/w_2560/b.jpg\';this.disabled=true">Next</button></dialog></main>';

test('Playwright opens View all and advances the rendered gallery', async () => {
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
            : original.fulfill({ contentType: 'image/png', body: png }),
        }));
        return context;
      },
    };
    const port = await createPlaywrightPort(fixtureBrowser);
    try {
      const result = await walkGallery(port, pageUrl, { pacingMs: 100, deadlineMs: 30000 });
      assert.equal(result.ok, true);
      assert.equal(result.images.length, 2);
      assert.equal(result.images[0].lookNumber, 1);
      assert.equal(result.images[1].lookNumber, 2);
      assert.equal(result.stoppedBecause, 'navigation-ended');
      assert.ok(result.diagnostics.viewAllSelector);
      assert.ok(result.diagnostics.nextSelector);
    } finally { await port.close(); }
  } finally { await browser.close(); }
});
