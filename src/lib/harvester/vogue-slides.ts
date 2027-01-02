import { z } from "zod";
import type { ExtractedPage } from "./extract-page";
import { singleLabel } from "./photo-evidence";
import { hasUrlCredentials } from "./public-url";
import { validSlideSource } from "./slide-source";

export const slideBatchSize = 25;
export const slideId = z.string().max(512).regex(/^[^/]+\/[^/]+$/);
export const slideTarget = z.object({
  id: slideId,
  lookNumber: z.number().int().min(1).max(100000).nullable(),
});
export type SlideTarget = z.infer<typeof slideTarget>;
export type SlideLabel = SlideTarget & {
  sourceUrl: string;
  credit: string | null;
  model: string | null;
};
export type SlideStop =
  | "access-restricted" | "deadline" | "unavailable" | "unverified"
  | "rate-limited" | "browser-error" | "connection-failed";
export type SlideBatch = { labels: SlideLabel[]; stop: SlideStop | null; retryAfterSeconds?: number };

// Match different CDN sizes of the same file. Neither position nor look number
// uniquely identifies a runway photograph.
export function voguePhotoIdentity(value: string | null) {
  if (!value || value.length > 4096) return null;
  try {
    const url = new URL(value);
    if (url.origin !== "https://assets.vogue.com" || url.hash || hasUrlCredentials(url))
      return null;
    const [, bucket, id, ...parts] = decodeURIComponent(url.pathname).split("/");
    const name = parts.at(-1);
    return bucket === "photos" && id && name ? id + "/" + name : null;
  } catch {
    return null;
  }
}

type GridPhoto = {
  url: string;
  sourceUrl?: string;
  slideSource?: string;
  ambiguous?: boolean;
  credit: string | null;
  model?: string | null;
  lookNumber: number | null;
  lookDocumented?: boolean;
};

export function slideTargets(pageUrl: string, photos: GridPhoto[]) {
  const seen = new Map<string, SlideTarget | null>();
  const visited = new Set<string>();
  for (const photo of photos) {
    const id = voguePhotoIdentity(photo.url);
    if (!id || !slideId.safeParse(id).success) continue;
    const lookNumber = photo.lookDocumented === false ? null : photo.lookNumber;
    // A slide link records a visit, not whether every field was present.
    if (validSlideSource(photo.slideSource ?? photo.sourceUrl, pageUrl)) visited.add(id);
    const skip = seen.has(id) || photo.ambiguous ||
      (lookNumber && photo.credit && photo.model);
    seen.set(id, skip ? null : { id, lookNumber });
  }
  return [...seen.values()].filter((entry): entry is SlideTarget => entry !== null)
    .sort((a, b) => Number(visited.has(a.id)) - Number(visited.has(b.id))).slice(0, 100);
}

// Reject an ambiguous response, a different show, or a conflicting look.
// Only the four fields below can cross into the original preview.
export function validatedLabels(
  pageUrl: string, targets: SlideTarget[], input: unknown,
): SlideLabel[] {
  if (!Array.isArray(input) || input.length > targets.length) return [];
  const requested = new Map(targets.map(t => [t.id, t]));
  const byId = new Map<string, SlideLabel | null>();
  for (const item of input) {
    const target = requested.get(item?.id);
    if (!target) continue;
    const id = target.id;
    const duplicate = byId.has(id);
    byId.set(id, null);
    const sourceUrl = validSlideSource(item.sourceUrl, pageUrl);
    const look = item.lookDocumented === false ? null : item.lookNumber ?? null;
    if (duplicate || !sourceUrl || (look !== null && (!Number.isInteger(look) || look < 1 ||
        look > 100000 || (target.lookNumber !== null && look !== target.lookNumber)))) continue;
    byId.set(id, {
      id, sourceUrl, lookNumber: look,
      credit: singleLabel([typeof item.credit === "string" ? item.credit : null]),
      model: singleLabel([typeof item.model === "string" ? item.model : null]),
    });
  }
  return [...byId.values()].filter((entry): entry is SlideLabel => entry !== null);
}

export function addSlideLabels(page: ExtractedPage, labels: SlideLabel[]): ExtractedPage {
  if (!labels.length) return page;
  const allowed = validatedLabels(page.pageUrl, slideTargets(page.pageUrl, page.images), labels);
  const byId = new Map(allowed.map(label => [label.id, label]));
  const images = page.images.map(image => {
    const label = byId.get(voguePhotoIdentity(image.url) ?? "");
    if (!label) return image;
    return {
      ...image,
      lookNumber: image.lookNumber ?? label.lookNumber,
      credit: image.credit ?? label.credit,
      model: image.model ?? label.model,
      slideSource: image.slideSource ?? label.sourceUrl,
    };
  });
  return { ...page, images };
}
