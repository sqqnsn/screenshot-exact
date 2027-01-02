import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { chromium } from 'playwright';
import { collectionUrl, createPlaywrightPort, walkGallery } from './gallery.mjs';
import { reviewRunwaySlides } from './slide-review.mjs';

const token = process.env.VOGUE_GALLERY_SERVICE_TOKEN;
if (!token || token.length < 24) throw new Error('Set VOGUE_GALLERY_SERVICE_TOKEN to a long random secret.');
const secret = Buffer.from(token);
let busy = false;

function authorized(header) {
  const supplied = Buffer.from((header || '').replace(/^Bearer /, ''));
  return supplied.length === secret.length && timingSafeEqual(supplied, secret);
}
function reply(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
async function body(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > (req.url === '/slides' ? 65536 : 8192)) throw new Error('Request too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const server = createServer(async (req, res) => {
  if (!authorized(req.headers.authorization)) return reply(res, 401, { error: 'Unauthorized' });
  if (req.method === 'GET' && req.url === '/health') {
    let browser;
    try {
      browser = await chromium.launch({ headless: true, timeout: 15000 });
      return reply(res, 200, { available: true });
    } catch {
      return reply(res, 503, { available: false, error: 'Chromium could not launch.' });
    } finally { await browser?.close().catch(() => {}); }
  }
  const slides = req.url === '/slides';
  if (req.method !== 'POST' || (!slides && req.url !== '/collect')) return reply(res, 404, { error: 'Not found' });
  let input;
  try { input = await body(req); } catch { return reply(res, 400, { error: 'Invalid request body.' }); }
  const url = collectionUrl(input?.pageUrl);
  if (!url) return reply(res, 400, { error: 'Unsupported Vogue collection URL.' });
  if (slides && (!Array.isArray(input.ids) || !input.ids.length || input.ids.length > 25 ||
      new Set(input.ids).size !== input.ids.length || input.ids.some(id =>
        typeof id !== 'string' || id.length > 512 || !/^[^/]+\/[^/]+$/.test(id)))) {
    return reply(res, 400, { error: 'Invalid slide selection.' });
  }
  if (busy) {
    // The previous response may have arrived while Chromium is still closing.
    if (slides) res.setHeader('retry-after', '2');
    return reply(res, 429, { error: 'Browser is busy. Retry later.' });
  }
  busy = true;
  let browser, port;
  try {
    // An actual launch is the capability check. No page is opened if it fails.
    try { browser = await chromium.launch({ headless: true, timeout: 15000 }); }
    catch { return reply(res, 503, { error: 'Chromium could not launch. Check the Playwright image and browser dependencies.' }); }
    port = await createPlaywrightPort(browser);
    const result = slides ? await reviewRunwaySlides(port, url, input.ids)
      : await walkGallery(port, url, { reviewSlides: input.reviewSlides === true });
    return reply(res, result.ok ? 200 : 422, { ...result, pageUrl: url });
  } catch {
    return reply(res, 502, { error: 'Vogue navigation or gallery reading failed. Check service logs and source access.' });
  } finally {
    await port?.close().catch(() => {});
    await browser?.close().catch(() => {});
    busy = false;
  }
});
server.requestTimeout = 110000;
server.headersTimeout = 15000;
server.listen(Number(process.env.PORT || 8080), '0.0.0.0');
