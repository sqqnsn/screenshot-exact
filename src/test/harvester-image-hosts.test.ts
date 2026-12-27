import { describe, expect, it } from 'vitest';
import { allowedMediaUrl, allowedVogueMediaUrl } from '@/lib/harvester/contracts';

describe('image host validation', () => {
  const page = 'https://www.vogue.com/fashion-shows/spring-1999-ready-to-wear/romeo-gigli';
  const image = 'https://assets.vogue.com/photos/example/master/look.jpg';
  it('accepts Vogue image URLs for collection sources', () => {
    expect(allowedVogueMediaUrl(image, page)).toBe(true);
  });
  it('rejects lookalikes, unrelated sources and credentials', () => {
    expect(allowedVogueMediaUrl('https://assets.vogue.com.evil.test/photos/a.jpg', page)).toBe(false);
    expect(allowedVogueMediaUrl('https://user@assets.vogue.com/photos/a.jpg', page)).toBe(false);
    expect(allowedVogueMediaUrl(image, 'https://example.test/fashion-shows/a/b')).toBe(false);
    expect(allowedMediaUrl('https://upload.wikimedia.org/wikipedia/commons/a/a1/example.jpg')).toBe(true);
  });
});
