import { singleLabel } from './photo-evidence';
import { validSlideSource } from './slide-source';
import { hasUrlCredentials } from './public-url';
import { showKeys } from '../../../services/vogue-browser/show-facts.mjs';
import { requestCloudflareGallery, slideRetryAfter, type CloudflareEnv } from './cloudflare-gallery.server';
import { slideBatchSize, slideTarget, validatedLabels, type SlideBatch, type SlideTarget } from './vogue-slides';

type Env = CloudflareEnv & { VOGUE_GALLERY_SERVICE_URL?: string | undefined; VOGUE_GALLERY_SERVICE_TOKEN?: string | undefined };
type GalleryImage = {
  model?: string | null; role?: string; landingLook?: boolean;
  lookDocumented?: boolean;
  url: string; alternativeUrls: string[]; width: number; lookNumber: number | null;
  credit: string | null; caption: string | null; alt: string | null; sourceOrder: number;
};
type GalleryAngle = { url: string; sourceUrl: string; lookNumber: number; role: 'runway' | 'detail' };
export type GalleryPhotoDetails = {
  lookDocumented?: boolean;
  url: string; lookNumber: number; sourceUrl: string; credit: string | null; model: string | null;
};
type GalleryMatch = Omit<GalleryPhotoDetails, 'lookNumber'> & { lookNumber: number | null };
export type GalleryReply = {
  slideLabels?: unknown; stop?: unknown; retryAfterSeconds?: number;
  fields?: [string, string][];
  ok?: boolean; pageUrl?: string; title?: string; images?: GalleryImage[]; warnings?: string[];
  stoppedBecause?: string; slidesRead?: number;
  diagnostics?: { viewAllSelector?: string | null; nextSelector?: string | null; stoppedBecause?: string; slidesRead?: number };
  code?: string; message?: string; error?: string;
  photoDetails?: GalleryPhotoDetails[];
  angles?: GalleryAngle[];
};
export type GalleryResult =
  | { ok: true; pageUrl: string; html: string; warnings: string[]; stoppedBecause: string; slidesRead: number;
      diagnostics: { viewAllSelector: string | null; nextSelector: string | null };
      review: { title: string; fields: [string, string][]; photos: GalleryMatch[]; angles?: GalleryAngle[]; total: number; checked: number } }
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
    if (u.protocol !== 'https:' || u.hostname !== 'assets.vogue.com' || u.port ||
      u.hash || !u.pathname.startsWith('/photos/') || hasUrlCredentials(u)) return null;
    return u.href;
  } catch { return null; }
}
const escapeHtml = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const fail = (code: string, message: string, warnings: string[] = []) => ({ ok: false as const, code, message, warnings });

export async function retrieveVogueGallery(input: string, env: Env, fetchImpl: typeof fetch = globalThis.fetch): Promise<GalleryResult> {
  if (typeof fetchImpl !== 'function' || typeof globalThis.AbortSignal?.timeout !== 'function') {
    return fail('BROWSER_UNAVAILABLE', 'Gallery retrieval requires server fetch and timeout support.');
  }
  const pageUrl = validCollectionUrl(input);
  if (!pageUrl) return fail('URL_INVALID', 'Enter a supported HTTPS Vogue collection URL.');
  return formatGallery(pageUrl, await requestBrowser(pageUrl, env, fetchImpl), true);
}

async function requestBrowser(pageUrl: string, env: Env, fetchImpl: typeof fetch, ids?: string[]): Promise<GalleryReply> {
  if (env.CLOUDFLARE_BROWSER_RUN_TOKEN || env.CLOUDFLARE_ACCOUNT_ID)
    return requestCloudflareGallery(pageUrl, env, fetchImpl, ids);
  const endpoint = env.VOGUE_GALLERY_SERVICE_URL;
  const token = env.VOGUE_GALLERY_SERVICE_TOKEN;
  if (!endpoint || !token) return fail('BROWSER_UNAVAILABLE',
    'Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_BROWSER_RUN_TOKEN or the self-hosted VOGUE_GALLERY_SERVICE_URL and VOGUE_GALLERY_SERVICE_TOKEN.');
  let base: URL;
  try {
    base = new URL(endpoint);
    if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash || base.port) throw new Error();
  } catch { return fail('BROWSER_CONFIG_INVALID', 'VOGUE_GALLERY_SERVICE_URL must be a trusted HTTPS service base URL.'); }
  const target = new URL(base.href.replace(/\/$/, '') + (ids ? '/slides' : '/collect'));
  let response: Response;
  try {
    response = await fetchImpl(target, { method: 'POST', redirect: 'error', credentials: 'omit',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
      body: JSON.stringify({ pageUrl, ids }), signal: AbortSignal.timeout(110000) });
  } catch { return fail('BROWSER_UNREACHABLE', 'The browser service could not be reached or timed out. Check its deployment and configuration.'); }
  if (ids && response.status === 429)
    return { ...fail('BROWSER_RATE_LIMITED', 'The browser service is busy.'), ...slideRetryAfter(response) };
  let data: GalleryReply;
  try { data = await response.json() as GalleryReply; }
  catch { return fail('BROWSER_RESPONSE_INVALID', 'The browser service returned an invalid response.'); }
  return response.ok ? data : { ...data, ok: false };
}

export async function retrieveSlideLabels(
  input: string, targets: SlideTarget[], env: Env, fetchImpl: typeof fetch = globalThis.fetch,
): Promise<SlideBatch> {
  const pageUrl = validCollectionUrl(input);
  const unavailable: SlideBatch = { labels: [], stop: 'unavailable' };
  if (!pageUrl || !targets.length || targets.length > slideBatchSize ||
      !targets.every(target => slideTarget.safeParse(target).success)) return unavailable;
  const ids = targets.map(target => target.id);
  if (new Set(ids).size !== ids.length) return unavailable;
  try {
    const reply = await requestBrowser(pageUrl, env, fetchImpl, ids);
    if (reply?.ok !== true) {
      // Keep provider failures distinct from a visible Vogue subscription screen.
      if (reply?.code === 'BROWSER_RATE_LIMITED') return { labels: [], stop: 'rate-limited',
        ...(reply.retryAfterSeconds ? { retryAfterSeconds: reply.retryAfterSeconds } : {}) };
      if (reply?.code === 'BROWSER_UNREACHABLE') return { labels: [], stop: 'connection-failed' };
      return { labels: [], stop: 'browser-error' };
    }
    if (reply.pageUrl !== pageUrl || !Array.isArray(reply.slideLabels)) return unavailable;
    const labels = validatedLabels(pageUrl, targets, reply.slideLabels);
    const stop = reply.stop;
    return { labels, stop: stop === 'deadline' || stop === 'access-restricted' || stop === 'unavailable'
      ? stop : labels.length < ids.length ? 'unverified' : null };
  } catch {
    return unavailable;
  }
}

const boundedLabel = (value: unknown) => typeof value === 'string' && value.length <= 500
  ? value.trim().replace(/\s+/g, ' ') || null : null;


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
  const grid = new Map<string, GalleryImage>();
  const counters = new Set<string>();
  let dropped = data.images.length > 100;
  for (const image of data.images.slice(0, 100)) {
    if (!image || typeof image !== 'object') { dropped = true; continue; }
    const url = validPhoto(image.url);
    if (!url) { dropped = true; continue; }
    const look = Number.isSafeInteger(image.lookNumber) && Number(image.lookNumber) > 0 && Number(image.lookNumber) <= 100000 ? image.lookNumber : null;
    const key = url + '|' + (look ?? '');
    if (image.lookDocumented === false) counters.add(key);
    if (!grid.has(key)) grid.set(key, { ...image, url, lookNumber: look });
  }
  if (!grid.size) return fail('NO_IMAGES_FOUND', 'No supported Vogue images were returned. Check the browser service selector diagnostics.', warnings);
  const title = typeof data.title === 'string' ? data.title.slice(0, 500) : 'Vogue collection';
  // Older services send only a title. Never insert returned markup or
  // arbitrary tag names into the inert gallery document.
  const claims = Array.isArray(data.fields) ? data.fields.slice(0, showKeys.length * 2).flatMap((pair): [string, string][] => {
    if (!Array.isArray(pair)) return [];
    const [key, value] = pair;
    return showKeys.includes(key) && typeof value === 'string' ? [[key, value.slice(0, 1000)]] : [];
  }) : [];
  const fields = claims.map(([key, value]) => '<meta name="' + key + '" content="' + escapeHtml(value) + '">').join('');
  let stoppedBecause = typeof data.stoppedBecause === 'string' && /^[a-z-]{1,80}$/.test(data.stoppedBecause)
    ? data.stoppedBecause : 'unknown';
  if (dropped && stoppedBecause === 'gallery-complete') {
    stoppedBecause = 'photos-omitted';
    warnings.push('Some photos were unsupported or exceeded the limit. Check the remaining selection.');
  }
  // Validate the exact slide and image pair before producing either the
  // import document or suggestions for a saved collection.
  const verified = new Map<string, GalleryPhotoDetails | null>();
  const details = Array.isArray(data.photoDetails) ? data.photoDetails : [];
  for (const photo of details.slice(0, 100)) {
    if (!photo || typeof photo !== 'object') continue;
    const url = validPhoto(photo.url);
    const sourceUrl = validSlideSource(photo.sourceUrl, pageUrl);
    const pair = url + '|' + photo.lookNumber;
    const image = grid.get(pair);
    if (!url || !sourceUrl || !image || !Number.isSafeInteger(photo.lookNumber) || photo.lookNumber <= 0) continue;
    const detail = { url, sourceUrl, lookNumber: photo.lookNumber,
      credit: singleLabel([boundedLabel(photo.credit), boundedLabel(image.credit)]),
      model: singleLabel([boundedLabel(photo.model), boundedLabel(image.model)]),
      ...(photo.lookDocumented === false || counters.has(pair) ? { lookDocumented: false } : {}) };
    const previous = verified.get(pair);
    verified.set(pair, previous !== undefined && JSON.stringify(previous) !== JSON.stringify(detail) ? null : detail);
  }
  const photos: GalleryMatch[] = [];
  let checked = 0;
  const angles = new Map<string, GalleryAngle | null>();
  if (Array.isArray(data.angles)) for (const angle of data.angles.slice(0, 100)) {
    if (!angle || !['detail', 'runway'].includes(angle.role)) continue;
    const url = validPhoto(angle.url);
    const detail = verified.get(url + '|' + angle.lookNumber);
    if (!url || !detail || detail.lookDocumented === false || angle.lookNumber !== detail.lookNumber ||
        validSlideSource(angle.sourceUrl, pageUrl) !== detail.sourceUrl) continue;
    const prior = angles.get(url);
    angles.set(url, prior !== undefined && prior?.role !== angle.role ? null :
      { url, sourceUrl: detail.sourceUrl, lookNumber: detail.lookNumber, role: angle.role });
  }
  // A complete grid is sufficient for both actions. A visible caption
  // can add evidence, but matching a saved image never requires a slide.
  const figures = Array.from(grid, ([key, image]) => {
    const photo = verified.get(key);
    const look = counters.has(key) || photo?.lookDocumented === false ? null : image.lookNumber;
    const disputed = photo === null;
    const credit = disputed ? null : photo ? photo.credit : singleLabel([boundedLabel(image.credit)]);
    const model = disputed ? null : photo ? photo.model : singleLabel([boundedLabel(image.model)]);
    if (photo) checked++;
    const sourceUrl = photo?.sourceUrl ?? pageUrl;
    photos.push(photo ?? { url: image.url, sourceUrl, lookNumber: look, credit, model,
      ...(!look ? { lookDocumented: false } : {}) });
    if (!data.angles && !disputed && look && (image.role === 'runway' || image.role === 'detail')) {
      const prior = angles.get(image.url);
      angles.set(image.url, prior === undefined ? { url: image.url, sourceUrl, lookNumber: look, role: image.role } : null);
    }
    const alt = typeof image.alt === 'string' ? image.alt.slice(0, 500) : '';
    const caption = typeof image.caption === 'string' ? image.caption.slice(0, 1000) : '';
    const role = image.role === 'detail' ? 'detail' : 'runway';
    return '<figure class="' + role + '"' + (look ? ' data-look-number="' + look + '"' : '') +
      (credit ? ' data-credit="' + escapeHtml(credit) + '"' : '') +
      (model ? ' data-model="' + escapeHtml(model) + '"' : '') +
      (photo ? ' data-slide-source="' + escapeHtml(photo.sourceUrl) + '"' : '') +
      '><img src="' + escapeHtml(image.url) + '" alt="' + escapeHtml(alt) + '">' +
      (caption ? '<figcaption>' + escapeHtml(caption) + '</figcaption>' : '') + '</figure>';
  });
  const review = { title, fields: claims, photos, checked, total: grid.size,
    angles: [...angles.values()].filter((a): a is GalleryAngle => a !== null) };
  const html = '<!doctype html><html><head><title>' + escapeHtml(title) + '</title>' + fields + '</head><body><main>' +
    figures.join('') + '</main></body></html>';
  return { ok: true, pageUrl, html, warnings, stoppedBecause, review,
    slidesRead: Number.isFinite(data.slidesRead) ? Number(data.slidesRead) : 0,
    diagnostics: { viewAllSelector: data.diagnostics?.viewAllSelector ?? null, nextSelector: data.diagnostics?.nextSelector ?? null } };
}
