import { showKeys } from '../../../services/vogue-browser/show-facts.mjs';
import { requestCloudflareGallery, type CloudflareEnv } from './cloudflare-gallery.server';

type Env = CloudflareEnv & { VOGUE_GALLERY_SERVICE_URL?: string | undefined; VOGUE_GALLERY_SERVICE_TOKEN?: string | undefined };
type GalleryImage = {
  url: string; alternativeUrls: string[]; width: number; lookNumber: number | null;
  credit: string | null; caption: string | null; alt: string | null; sourceOrder: number;
};
export type GalleryReply = {
  fields?: [string, string][];
  ok?: boolean; pageUrl?: string; title?: string; images?: GalleryImage[]; warnings?: string[];
  stoppedBecause?: string; slidesRead?: number;
  diagnostics?: { viewAllSelector?: string | null; nextSelector?: string | null; stoppedBecause?: string; slidesRead?: number };
  code?: string; message?: string; error?: string;
};
export type GalleryResult =
  | { ok: true; pageUrl: string; html: string; warnings: string[]; stoppedBecause: string; slidesRead: number;
      diagnostics: { viewAllSelector: string | null; nextSelector: string | null } }
  | { ok: false; code: string; message: string; warnings: string[] };

export function validCollectionUrl(input: string): string | null {
  try {
    if (input.length > 4096) return null;
    const u = new URL(input);
    if (u.protocol !== 'https:' || u.hostname !== 'www.vogue.com' || u.username || u.password || u.port || u.search ||
      !/^\/fashion-shows\/[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9][A-Za-z0-9-]*\/?$/.test(u.pathname)) return null;
    u.hash = '';
    return u.href;
  } catch { return null; }
}
function validPhoto(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 4096) return null;
  try {
    const u = new URL(input);
    if (u.protocol !== 'https:' || u.hostname !== 'assets.vogue.com' || u.username || u.password || u.port ||
      !u.pathname.startsWith('/photos/') ||
      [...u.searchParams.keys()].some(k => /^(?:token|access_token|auth|authorization|signature|sig|x-amz-.*|x-goog-.*)$/i.test(k))) return null;
    return u.href;
  } catch { return null; }
}
const escapeHtml = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const fail = (code: string, message: string, warnings: string[] = []): GalleryResult => ({ ok: false, code, message, warnings });

export async function retrieveVogueGallery(input: string, env: Env, fetchImpl: typeof fetch = globalThis.fetch): Promise<GalleryResult> {
  if (typeof fetchImpl !== 'function' || typeof globalThis.AbortSignal?.timeout !== 'function') {
    return fail('BROWSER_UNAVAILABLE', 'Gallery retrieval requires server fetch and timeout support.');
  }
  const pageUrl = validCollectionUrl(input);
  if (!pageUrl) return fail('URL_INVALID', 'Enter a supported HTTPS Vogue collection URL.');
  if (env.CLOUDFLARE_BROWSER_RUN_TOKEN || env.CLOUDFLARE_ACCOUNT_ID) {
    const reply = await requestCloudflareGallery(pageUrl, env, fetchImpl);
    return formatGallery(pageUrl, reply, true);
  }
  const endpoint = env.VOGUE_GALLERY_SERVICE_URL;
  const token = env.VOGUE_GALLERY_SERVICE_TOKEN;
  if (!endpoint || !token) return fail('BROWSER_UNAVAILABLE',
    'Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_BROWSER_RUN_TOKEN or the self-hosted VOGUE_GALLERY_SERVICE_URL and VOGUE_GALLERY_SERVICE_TOKEN.');
  let base: URL;
  try {
    base = new URL(endpoint);
    if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash || base.port) throw new Error();
  } catch { return fail('BROWSER_CONFIG_INVALID', 'VOGUE_GALLERY_SERVICE_URL must be a trusted HTTPS service base URL.'); }
  const target = new URL(base.href.replace(/\/$/, '') + '/collect');
  let response: Response;
  try {
    response = await fetchImpl(target, { method: 'POST', redirect: 'error', credentials: 'omit',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
      body: JSON.stringify({ pageUrl }), signal: AbortSignal.timeout(110000) });
  } catch { return fail('BROWSER_UNREACHABLE', 'The browser service could not be reached or timed out. Check its deployment and configuration.'); }
  let data: GalleryReply;
  try { data = await response.json() as GalleryReply; }
  catch { return fail('BROWSER_RESPONSE_INVALID', 'The browser service returned an invalid response.'); }
  return formatGallery(pageUrl, data, response.ok);
}

function formatGallery(pageUrl: string, data: GalleryReply, httpOk: boolean): GalleryResult {
  if (!data || typeof data !== 'object') return fail('BROWSER_RESPONSE_INVALID', 'The browser service returned an invalid response.');
  const warnings = Array.isArray(data.warnings) ? data.warnings.filter(w => typeof w === 'string').slice(0, 30).map(w => w.slice(0, 500)) : [];
  if (!httpOk || data.ok !== true) {
    const message = typeof data.message === 'string' ? data.message :
      typeof data.error === 'string' ? data.error : 'Browser retrieval failed.';
    const details = data.code === 'NO_IMAGES_FOUND'
      ? ' View all selector: ' + (data.diagnostics?.viewAllSelector || 'none') +
        '; next selector: ' + (data.diagnostics?.nextSelector || 'none') +
        '; stop: ' + (data.diagnostics?.stoppedBecause || 'unknown') + '.'
      : '';
    return fail(data.code || 'BROWSER_ERROR', message.slice(0, 500) + details, warnings);
  }
  if (data.pageUrl !== pageUrl || !Array.isArray(data.images)) return fail('BROWSER_RESPONSE_INVALID', 'The browser service returned an invalid collection.');
  const figures: string[] = [];
  const seen = new Set<string>();
  let dropped = data.images.length > 100;
  for (const image of data.images.slice(0, 100)) {
    if (!image || typeof image !== 'object') { dropped = true; continue; }
    const url = validPhoto(image.url);
    if (!url) { dropped = true; continue; }
    const look = Number.isInteger(image.lookNumber) && Number(image.lookNumber) > 0 ? String(image.lookNumber) : '';
    const key = url + '|' + look;
    if (seen.has(key)) continue;
    seen.add(key);
    const credit = typeof image.credit === 'string' ? image.credit.slice(0, 1000) : '';
    const alt = typeof image.alt === 'string' ? image.alt.slice(0, 500) : '';
    const caption = typeof image.caption === 'string' ? image.caption.slice(0, 1000) : '';
    figures.push('<figure class="runway"' + (look ? ' data-look-number="' + look + '"' : '') +
      (credit ? ' data-credit="' + escapeHtml(credit) + '"' : '') + '><img src="' + escapeHtml(url) +
      '" alt="' + escapeHtml(alt) + '">' + (caption ? '<figcaption>' + escapeHtml(caption) + '</figcaption>' : '') + '</figure>');
  }
  if (!figures.length) return fail('NO_IMAGES_FOUND', 'No supported Vogue images were returned. Check the browser service selector diagnostics.', warnings);
  const title = typeof data.title === 'string' ? data.title.slice(0, 500) : 'Vogue collection';
  // Older services send only a title. Never insert returned markup or
  // arbitrary tag names into the inert gallery document.
  const fields = Array.isArray(data.fields) ? data.fields.slice(0, showKeys.length * 2).map(pair => {
    if (!Array.isArray(pair)) return '';
    const [key, value] = pair;
    if (!showKeys.includes(key) || typeof value !== 'string') return '';
    return '<meta name="' + key + '" content="' + escapeHtml(value.slice(0, 1000)) + '">';
  }).join('') : '';
  const html = '<!doctype html><html><head><title>' + escapeHtml(title) + '</title>' + fields + '</head><body><main>' +
    figures.join('') + '</main></body></html>';
  let stoppedBecause = typeof data.stoppedBecause === 'string' && /^[a-z-]{1,80}$/.test(data.stoppedBecause)
    ? data.stoppedBecause : 'unknown';
  if (dropped && stoppedBecause === 'gallery-complete') {
    stoppedBecause = 'photos-omitted';
    warnings.push('Some photos were unsupported or exceeded the limit. Check the remaining selection.');
  }
  return { ok: true, pageUrl, html, warnings, stoppedBecause,
    slidesRead: Number.isFinite(data.slidesRead) ? Number(data.slidesRead) : 0,
    diagnostics: { viewAllSelector: data.diagnostics?.viewAllSelector ?? null, nextSelector: data.diagnostics?.nextSelector ?? null } };
}
