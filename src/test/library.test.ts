import { describe, expect, it } from 'vitest';
import { documentedLook, retainedPreview } from '@/lib/library';

describe('Collection library preservation', () => {
  it('only labels documented look numbers', () => {
    expect(documentedLook({ sequence_kind: 'documented', look_number: 3 })).toBe(3);
    expect(documentedLook({ sequence_kind: 'unknown', look_number: 3 })).toBeNull();
  });
  it('keeps restricted and unretained references link-only', () => {
    expect(retainedPreview({ rights: 'restricted', asset_id: 'asset', preview_url: 'image' })).toBeNull();
    expect(retainedPreview({ rights: 'authorized', asset_id: null, preview_url: 'image' })).toBeNull();
    expect(retainedPreview({ rights: 'authorized', asset_id: 'asset', preview_url: 'image' })).toBe('image');
  });
});