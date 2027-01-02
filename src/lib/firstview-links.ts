import { z } from 'zod';

export const firstViewDgShow = 'https://www.vogue.com/fashion-shows/spring-2011-ready-to-wear/d-g';
export const firstViewLinksKey = 'the_eye_firstview_links_v1';
const host = 'www.firstview.com';
export const firstViewAlbums = [
  { id: '25486', kind: 'runway', label: 'firstVIEW runway photos' },
  { id: '26213', kind: 'detail', label: 'firstVIEW close-ups' },
] as const;
export const firstViewMatchLimit = 120;

export function firstViewPhoto(value: string) {
  if (value.length > 512) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || ![host, 'firstview.com'].includes(url.hostname) ||
        url.username || url.password || url.port || url.hash || url.pathname !== '/collection_image_closeup.php') return null;
    if ([...url.searchParams.keys()].some(key => !['of', 'collection', 'image', 'p'].includes(key) ||
        url.searchParams.getAll(key).length !== 1)) return null;
    const album = firstViewAlbums.find(item => item.id === url.searchParams.get('collection'));
    const image = url.searchParams.get('image');
    const index = url.searchParams.get('of');
    if (!album || !image || !/^[1-9]\d{0,11}$/.test(image) || !index || !/^(?:0|[1-9]\d{0,3})$/.test(index)) return null;
    const link = `https://${host}/collection_image_closeup.php?of=${index}&collection=${album.id}&image=${image}`;
    return { id: `${album.id}:${image}`, url: link, kind: album.kind };
  } catch { return null; }
}

export const firstViewPhotoSchema = z.string().max(512).refine(value => firstViewPhoto(value) !== null);
const storedLink = z.object({ url: firstViewPhotoSchema, match: z.enum(['visual', 'manual']) });
export type FirstViewLink = z.infer<typeof storedLink>;

export function readFirstViewLinks(metadata: unknown) {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return [];
  const entries = (metadata as Record<string, unknown>)[firstViewLinksKey];
  if (!Array.isArray(entries)) return [];
  return entries.flatMap(entry => {
    const result = storedLink.safeParse(entry);
    const photo = result.success ? firstViewPhoto(result.data.url) : null;
    return result.success && photo ? [{ ...photo, match: result.data.match }] : [];
  });
}

export const dgLookOneLinks = [
  'https://www.firstview.com/collection_image_closeup.php?of=3&collection=25486&image=3530354',
  'https://www.firstview.com/collection_image_closeup.php?of=0&collection=26213&image=3639367',
] as const;

export function parseFirstViewMatches(text: string, looks: ReadonlySet<number>) {
  const matches: { look: number; url: string }[] = [];
  const badLines: number[] = [];
  const assigned = new Map<string, number>();
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line) continue;
    const parsed = line.match(/^(?:look\s+)?(\d+)\s+(\S+)$/i);
    const look = Number(parsed?.[1]);
    const photo = parsed ? firstViewPhoto(parsed[2]!) : null;
    const prior = photo && assigned.get(photo.id);
    if (!photo || !looks.has(look) || (prior !== undefined && prior !== look) || matches.length >= firstViewMatchLimit) {
      badLines.push(index + 1);
    } else if (prior === undefined) {
      assigned.set(photo.id, look);
      matches.push({ look, url: photo.url });
    }
  }
  return { matches, badLines };
}
