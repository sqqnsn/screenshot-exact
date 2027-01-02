import { z } from 'zod';
import type { Json } from '@/integrations/supabase/types';
import { canonicalVogueCollectionUrl } from './imported-collection-utils';
import { documentedLook } from './library';
import { webLink } from './harvester/manual-runner';
import { fillEvidenceKey } from './collection-fill';
import { firstViewLinksKey } from './firstview-links';

export const inventoryKey = 'the_eye_pieces_v1';
export const revisionKey = 'the_eye_metadata_revision';
export const categories = ['Dress', 'Footwear', 'Top', 'Skirt', 'Trousers', 'Shorts', 'Outerwear',
  'One-piece', 'Lingerie', 'Swimwear', 'Bag', 'Belt', 'Jewelry', 'Accessory', 'Other'] as const;
export const statuses = ['Unidentified', 'Observed', 'Inferred', 'Documented'] as const;

// Percentages of the uncropped original. A crop is a view, never a new asset.
const position = z.number().int().min(0).max(99);
const size = z.number().int().min(1).max(100);
const cropSchema = z.strictObject({ x: position, y: position, width: size, height: size })
  .refine(r => r.x + r.width <= 100 && r.y + r.height <= 100, 'Keep the crop inside the photograph.');
export type Crop = z.infer<typeof cropSchema>;
const photoSchema = z.strictObject({ referenceId: z.uuid(), crop: cropSchema.nullable() });
const fields = z.strictObject({
  name: z.string().trim().min(1, 'Give the piece a short name.').max(140),
  category: z.enum(categories),
  status: z.enum(statuses),
  identification: z.string().trim().max(240),
  material: z.string().trim().max(400),
  construction: z.string().trim().max(800),
  evidence: z.string().trim().max(1500),
  citation: z.string().trim().max(500),
  source: z.string().trim().max(2048).refine(s => !s || (/^https?:\/\//i.test(s) && !!webLink(s)), 'Use a public web link without credentials.'),
  notes: z.string().trim().max(3000),
  questions: z.string().trim().max(1000),
  terms: z.array(z.string().min(1).max(200)).max(40).refine(ids => new Set(ids).size === ids.length),
  views: z.array(photoSchema).min(1).max(40).refine(views => new Set(views.map(v => v.referenceId)).size === views.length),
});
type Fields = z.infer<typeof fields>;
const supported = (v: Fields) => v.status !== 'Documented' || !!(v.source || v.citation);
const citationNeeded = 'Add a source link or a citation for a documented identification.';
export const draftSchema = fields.refine(supported, citationNeeded);
const storedPiece = fields.extend({ id: z.uuid(), revision: z.uuid() }).refine(supported, citationNeeded);
const inventorySchema = z.array(storedPiece).max(60)
  .refine(items => new Set(items.map(p => p.id)).size === items.length);
export type Piece = z.infer<typeof storedPiece>;
export type Draft = z.infer<typeof draftSchema>;
export type View = Draft['views'][number];
export const writeSchema = z.strictObject({
  referenceId: z.uuid(), id: z.uuid(), expectedRevision: z.uuid().nullable(), draft: draftSchema.nullable(),
}).refine(v => v.expectedRevision !== null || v.draft !== null, 'Choose a saved piece to remove.');
export type Change = z.infer<typeof writeSchema>;

export function blankPiece(referenceId: string): Draft {
  return { name: '', category: 'Other', status: 'Unidentified', identification: '', material: '',
    construction: '', evidence: '', citation: '', source: '', notes: '', questions: '', terms: [],
    views: [{ referenceId, crop: null }] };
}

export function draftOf(piece: Piece): Draft {
  const { id: _id, revision: _revision, ...draft } = piece;
  return draft;
}

export type ReferenceIdentity = {
  id: string; source_url: string; sequence_kind: string; look_number: number | null;
};

export function knownLook(row: ReferenceIdentity) {
  const show = canonicalVogueCollectionUrl(row.source_url);
  const number = documentedLook(row);
  if (!show || number === null || !Number.isSafeInteger(number) || number < 1) return null;
  return { show, number, key: show + '#' + number };
}

export function sameLook(a: ReferenceIdentity, b: ReferenceIdentity) {
  if (a.id === b.id) return true;
  const look = knownLook(a);
  return look !== null && look.key === knownLook(b)?.key;
}

export function isMetadata(value: Json): value is { [key: string]: Json | undefined } {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// An unknown version or corrupted record must never be replaced by a blank inventory.
export function readPieces(raw: Json, referenceId: string): Piece[] | null {
  if (!isMetadata(raw)) return null;
  if (!Object.hasOwn(raw, inventoryKey)) return [];
  const parsed = inventorySchema.safeParse(raw[inventoryKey]);
  if (!parsed.success || parsed.data.some(p => p.views[0]?.referenceId !== referenceId)) return null;
  return parsed.data;
}

export function sourceMetadata(raw: Json): Json {
  if (!isMetadata(raw)) return raw;
  const { [inventoryKey]: _items, [revisionKey]: _revision, [fillEvidenceKey]: _fill, [firstViewLinksKey]: _links, ...source } = raw;
  return source;
}

export function applyPieceChange(items: Piece[], change: Change, revision: string) {
  const { id, expectedRevision, draft, referenceId } = change;
  const current = items.find(p => p.id === id);
  if ((current?.revision ?? null) !== expectedRevision) throw new Error('This piece changed. Reload it before editing.');
  if (!draft) return items.filter(p => p.id !== id);
  if (draft.views[0]?.referenceId !== referenceId) throw new Error('Keep the primary photograph attached.');
  const next = { ...draft, id, revision };
  if (current) return items.map(p => p.id === id ? next : p);
  if (items.length >= 60) throw new Error('This reference already has 60 pieces.');
  return [...items, next];
}

export type PiecePhoto = {
  id: string; title: string; preview: string | null; retained: boolean;
  attribution: string; rights: string; source: string | null; license: string; licenseUrl: string | null;
};
export type Entry = { referenceId: string; piece: Piece };
export type Study = {
  title: string; look: number | null; photos: PiecePhoto[]; entries: Entry[]; unreadable: string[];
};
export type IndexItem = Pick<Piece, 'id' | 'name' | 'category' | 'status' | 'terms' | 'identification' | 'material' | 'construction'> & {
  referenceId: string; show: string; look: number | null; lookKey: string | null; photos: number; crop: Crop | null;
};

const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const words = (value: string) => normalize(value).split(' ').filter(Boolean);
export function searchPieces(rows: IndexItem[], query: string, partner: string, category: string, status: string,
  termName: (id: string) => string) {
  const main = words(query);
  const withPiece = words(partner);
  const groups = new Map<string, IndexItem[]>();
  const text = new Map<IndexItem, string>();
  for (const item of rows) {
    text.set(item, normalize([item.category, item.name, item.identification, item.material, item.construction,
      ...item.terms.map(termName)].join(' ')));
    if (!item.lookKey) continue;
    const group = groups.get(item.lookKey) ?? [];
    group.push(item);
    groups.set(item.lookKey, group);
  }
  const matches = rows.filter(item => {
    if ((category && item.category !== category) || (status && item.status !== status)) return false;
    const subject = text.get(item) + ' ' + normalize(item.show);
    if (!main.every(word => subject.includes(word))) return false;
    if (!withPiece.length) return true;
    // A second term on a single item is not a pairing.
    return !!item.lookKey && groups.get(item.lookKey)?.some(other =>
      other !== item && withPiece.every(word => text.get(other)?.includes(word)));
  });
  const looks = new Set(matches.flatMap(item => item.lookKey ? [item.lookKey] : []));
  const counts = new Map<string, number>();
  for (const key of looks) {
    const kinds = [...new Set(groups.get(key)?.map(p => p.category))].sort();
    for (const [i, kind] of kinds.entries()) for (const other of kinds.slice(i + 1)) {
      const label = kind + ' + ' + other;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
  }
  return { matches, lookCount: looks.size, pairs: [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) };
}
