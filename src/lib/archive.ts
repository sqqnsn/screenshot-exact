export type RightsStatus = 'authorized' | 'restricted' | 'unconfirmed';
export type ObservationStatus = 'documented' | 'observed' | 'inferred' | 'unknown';
export type JobStatus = 'pending' | 'unavailable' | 'completed' | 'failed' | 'canceled';
export interface Provenance { sourceId: string; evidence: string; status: ObservationStatus; confidence: number | null; reviewed: boolean; authorType: 'human' | 'worker'; }
export interface ImageRecord { id: string; sourceId: string; assetId: string | null; storagePointer: string | null; originalPointer: string | null; mimeType: string; rights: RightsStatus; }
export interface CropRegion { x: number; y: number; width: number; height: number; }
export interface GarmentInstance { id: string; garmentId: string; lookId: string; imageId: string; crop: CropRegion | null; category: string; }
export interface ArchiveJob { id: string; type: 'collection-retrieval' | 'analysis'; status: JobStatus; createdAt: string; error: string | null; }
export interface DemoCollection { id: string; house: string; title: string; season: string; year: number; category: string; looks: string[]; tags: string[]; }
export const demoCollections: DemoCollection[] = [
  { id: 'demo-c01', house: 'Atelier No. 01', title: 'Studies in structure', season: 'Autumn / Winter', year: 2026, category: 'Ready-to-wear', looks: ['Sculpted wool coat', 'Soft-shouldered tailoring', 'Column dress'], tags: ['Tailoring', 'Volume', 'Wool'] },
  { id: 'demo-c02', house: 'Maison Forme', title: 'The quiet silhouette', season: 'Spring / Summer', year: 2026, category: 'Ready-to-wear', looks: ['Draped silk dress', 'Fluid trouser'], tags: ['Draping', 'Silk', 'Minimalism'] },
  { id: 'demo-c03', house: 'Studio Élan', title: 'Material conversations', season: 'Autumn / Winter', year: 2025, category: 'Couture', looks: ['Pleated evening dress', 'Textured cape'], tags: ['Pleating', 'Texture', 'Volume'] },
  { id: 'demo-c04', house: 'Atelier No. 01', title: 'A line in motion', season: 'Spring / Summer', year: 2025, category: 'Ready-to-wear', looks: ['Asymmetric skirt'], tags: ['Asymmetry', 'Movement'] },
];
export function filterCollections(items: DemoCollection[], q: string, category: string, season: string) {
  const query = q.toLocaleLowerCase().trim();
  return items.filter(item => (!query || [item.house, item.title, ...item.tags, ...item.looks].join(' ').toLocaleLowerCase().includes(query)) && (!category || item.category === category) && (!season || item.season === season));
}

// Public contracts for read-only exports from the private archive.
export type { Batch as TaxonomyExport, Term as ExportTerm } from './exports/select-batch';
export type { RefFile as ReferenceExport, ExportRow as ExportReference } from './exports/export-references';
