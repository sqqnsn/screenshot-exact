import { describe, expect, it } from 'vitest';
import { demoCollections, filterCollections } from '@/lib/archive';
describe('Archive metadata filtering', () => {
  it('finds collections by garment and material metadata', () => {
    expect(filterCollections(demoCollections, 'wool', '', '').map(item => item.id)).toEqual(['demo-c01']);
  });
  it('combines season and category filters', () => {
    expect(filterCollections(demoCollections, '', 'Couture', 'Autumn / Winter').map(item => item.id)).toEqual(['demo-c03']);
  });
  it('returns no results for unmatched metadata', () => {
    expect(filterCollections(demoCollections, 'no-matching-reference', '', '')).toEqual([]);
  });
});
