import { describe, expect, it } from 'vitest';
import { archivePageSchema, normalizeArchivePage, privateCollectionsKey } from '@/lib/private-archive';

describe('Private archive boundaries', () => {
  it('uses different query keys for different accounts and pages', () => {
    expect(privateCollectionsKey('account-a', 0)).not.toEqual(privateCollectionsKey('account-b', 0));
    expect(privateCollectionsKey('account-a', 0)).not.toEqual(privateCollectionsKey('account-a', 1));
    expect(privateCollectionsKey('account-a', 0)).toEqual(['private-collections', 'account-a', 0]);
  });

  it('normalizes invalid, fractional and excessive page values', () => {
    for (const value of [NaN, Infinity, -1, 'Infinity', 'nope', {}, [], undefined]) {
      expect(normalizeArchivePage(value)).toBe(0);
    }
    expect(normalizeArchivePage('4.7')).toBe(4);
    expect(normalizeArchivePage(1e12)).toBe(100_000);
  });

  it('rejects invalid page values at the server boundary', () => {
    for (const value of [-1, 0.5, Infinity, 100_001]) {
      expect(archivePageSchema.safeParse(value).success).toBe(false);
    }
    expect(archivePageSchema.safeParse(0).success).toBe(true);
  });
});
