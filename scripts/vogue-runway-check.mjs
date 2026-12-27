import { readFile } from 'node:fs/promises';
const source = (await readFile('services/vogue-browser/gallery.mjs', 'utf8')).replace(/^export (?=(?:async )?function )/gm, '');
const pageUrl = 'https://www.vogue.com/fashion-shows/spring-2011-ready-to-wear/d-g';
const code = `async ({ browser }) => {
  ${source}
  let port, phase = 'create-port';
  try {
    port = await createPlaywrightPort(browser);
    phase = 'collect';
    const result = await walkGallery(port, ${JSON.stringify(pageUrl)}, { maxSlides: 4, deadlineMs: 18000, pacingMs: 700 });
    return { ...result, title: await port.metadata() };
  } catch(error) { return { ok: false, phase, errorType: error?.name || 'Error' }; }
  finally { await port?.close(); }
}`;
const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_BROWSER_RUN_TOKEN: token } = process.env;
if (!account || !token) throw new Error('Missing Browser Run credentials.');
const base = 'https://api.cloudflare.com/client/v4/accounts/' + account + '/browser-run';
const headers = { authorization: 'Bearer ' + token };
let session;
try {
  const response = await fetch(base + '/script?keep_alive=10000', {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ library: 'playwright', code, timeout: 25000 }),
    redirect: 'error', signal: AbortSignal.timeout(30000),
  });
  session = response.headers.get('cf-browser-session-id');
  console.log('Browser Run HTTP', response.status);
  if (!response.ok) { process.exitCode = 1; }
  else {
    const data = await response.json();
    const result = data.result || {};
    const numbers = new Set((result.images || []).map(image => image.lookNumber));
    const count = result.images?.length || 0;
    const complete = count === 59 && Array.from({length: 59}, (_, i) => i + 1).every(n => numbers.has(n));
    const titleMatch = /D&G.*Spring 2011 Ready-to-Wear/i.test(result.title || '');
    console.log(JSON.stringify({ success: data.success, ok: result.ok, code: result.code, phase: result.phase,
      errorType: result.errorType, titleMatch, count, distinctLooks: numbers.size, complete,
      stoppedBecause: result.stoppedBecause, diagnostics: result.diagnostics }));
    if (data.success !== true || !result.ok || !complete || !titleMatch) process.exitCode = 1;
  }
} catch { console.log('Browser Run request failed or timed out.'); process.exitCode = 1; }
finally {
  if (session && /^[a-zA-Z0-9-]{1,100}$/.test(session)) {
    await fetch(base + '/devtools/browser/' + session, {method: 'DELETE', headers, redirect: 'error', signal: AbortSignal.timeout(5000)}).catch(() => {});
  }
}
