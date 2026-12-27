import { describe, expect, it } from 'vitest';
import { documentedLook, groupDocumentedLooks, retainedPreview } from '@/lib/library';

describe('Collection library preservation', () => {
  it('only labels documented look numbers', () => {
    expect(documentedLook({ sequence_kind: 'documented', look_number: 3 })).toBe(3);
    expect(documentedLook({ sequence_kind: 'unknown', look_number: 3 })).toBeNull();
  });
  it('groups documented photographs by look without mixing in unnumbered references', () => {
    const records = [
      { id: 'two-a', sequence_kind: 'documented', look_number: 2 },
      { id: 'one', sequence_kind: 'documented', look_number: 1 },
      { id: 'two-b', sequence_kind: 'documented', look_number: 2 },
      { id: 'unknown', sequence_kind: 'unknown', look_number: 4 },
      { id: 'unnumbered', sequence_kind: 'documented', look_number: null },
    ];
    expect(groupDocumentedLooks(records).map(group => ({ look: group.look, ids: group.records.map(record => record.id) }))).toEqual([
      { look: 1, ids: ['one'] },
      { look: 2, ids: ['two-a', 'two-b'] },
    ]);
  });
  it('shows retained previews regardless of the rights label', () => {
    for (const rights of ['authorized', 'unconfirmed', 'restricted']) {
      expect(retainedPreview({ rights, asset_id: 'asset', preview_url: 'image' })).toBe('image');
    }
    expect(retainedPreview({ rights: 'authorized', asset_id: null, preview_url: 'image' })).toBeNull();
    expect(retainedPreview({ rights: 'unconfirmed', asset_id: 'asset', preview_url: null })).toBeNull();
  });
});