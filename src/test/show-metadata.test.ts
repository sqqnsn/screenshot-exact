import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sourceInput } from '@/lib/harvester/contracts';
import { extractPage } from '@/lib/harvester/extract-page';
import { retrieveVogueGallery } from '@/lib/harvester/gallery-service.server';
import { packageAdapter } from '@/lib/harvester/package.server';
import { buildReviewedImport } from '@/lib/harvester/reviewed-import';
import { documentedOnly, reviewShow } from '@/lib/harvester/show-metadata';

const url = 'https://www.vogue.com/fashion-shows/spring-2028-ready-to-wear/aster';
const title = '<title>Aster Spring 2028 Ready-to-Wear Fashion Show | Vogue</title>';
const photo = 'https://assets.vogue.com/photos/abc/master/w_1200/one.jpg';
const images = '<figure data-look-number="7" data-credit="Studio A"><img src="' + photo + '" alt="Private caption"></figure>' +
  '<figure data-look-number="8"><img src="/two.jpg"></figure><figure class="runway"><img src="/three.jpg"></figure>';
const env = { VOGUE_GALLERY_SERVICE_URL: 'https://browser.example.test', VOGUE_GALLERY_SERVICE_TOKEN: 'fixture' };

describe('collection evidence', () => {
  it('suggests names from an exact show title without promoting them to documented data', () => {
    const page = extractPage('<title>D&amp;G Spring 2011 Ready-to-Wear Fashion Show | Vogue</title>',
      'https://www.vogue.com/fashion-shows/spring-2011-ready-to-wear/d-g');
    expect(page.house).toBeNull();
    expect(page.suggestions).toMatchObject({
      house: { value: 'D&G', origin: 'title', alternatives: [] },
      season: { value: 'Spring 2011', origin: 'title' },
      collection: { value: 'D&G Spring 2011 Ready-to-Wear', origin: 'title' },
      designer: { value: '', origin: 'unknown' },
    });
  });

  it('uses the URL for a generic slideshow title, without expanding ambiguous initials', () => {
    const path = 'https://www.vogue.com/fashion-shows/pre-fall-2027/';
    const show = extractPage('<title>Slide 8</title>', path + 'maison-aster/#look-8').suggestions;
    expect(show.house).toMatchObject({ value: 'Maison Aster', origin: 'url' });
    expect(show.collection.value).toBe('Maison Aster Pre-Fall 2027');
    expect(show.designer.value).toBe('');
    expect(extractPage('<title>Slide</title>', path + 'a-b').suggestions.house.value).toBe('');
  });

  it('handles runway variants without matching editorials or unrelated URLs', () => {
    const url = 'https://example.test/shows';
    const names = ['Maison Étoile Fall 2026 Couture', 'Aster Resort 2027 Womenswear', 'Aster SS2025 RTW'];
    for (const name of names) expect(extractPage('<title>' + name + '</title>', url).suggestions.house.origin).toBe('title');
    const other = extractPage('<title>Best looks from Aster Spring 2026 Ready-to-Wear</title>' +
      '<meta name="datepublished" content="2025"><meta name="author" content="Editor">',
      'https://example.test/fashion-shows/spring-2026-ready-to-wear/aster').suggestions;
    for (const field of Object.values(other)) expect(field.value).toBe('');
  });

  it('respects structured facts, separates designer from author and keeps prose opt-in', () => {
    const html = '<meta name="year" content="2028"><meta name="season" content="Spring">' +
      '<script type="application/ld+json">{"@graph":[{"@type":"Product","brand":"Ad"},' +
      '{"@type":"FashionShow","brand":{"name":"Aster"},"designer":{"name":"M. River"},' +
      '"collection":"Folio","author":"Editor","description":"Private"}]}</script>' +
      '<script type="application/ld+json">{invalid</script>' + title;
    const page = extractPage(html, url);
    expect(page.suggestions).toMatchObject({
      house: { value: 'Aster', origin: 'documented' }, season: { value: 'Spring 2028', origin: 'documented' },
      designer: { value: 'M. River', origin: 'documented' }, collection: { value: 'Folio', origin: 'documented' },
    });
    expect(JSON.stringify(page)).not.toContain('Private');
    expect(extractPage(html, url, true).description).toBe('Private');
  });

  it('does not merge conflicting years, houses, or multiple designer claims', () => {
    const page = extractPage(title + '<meta name="designer" content="A"><meta name="designer" content="B">',
      'https://www.vogue.com/fashion-shows/fall-2027-ready-to-wear/other');
    expect(page.metadata).toMatchObject({ designer: 'A', 'designer[2]': 'B' });
    for (const field of Object.values(page.suggestions)) {
      expect(field.value).toBe('');
      expect(field.alternatives.length).toBeGreaterThan(1);
    }
    const mixed = extractPage('<meta name="year" content="2027"><meta name="season" content="Fall 2028">', url);
    expect(mixed.suggestions.season.value).toBe('');
    expect(mixed.suggestions.season.alternatives.map(item => item.value)).not.toContain('Fall 2027');
  });

  it('keeps a documented value above a conflicting clue and drops dependent guesses', () => {
    const show = extractPage(title + '<meta name="fashion:house" content="Other">', url).suggestions;
    expect(show.house).toMatchObject({ value: 'Other', origin: 'documented' });
    expect(show.house.alternatives.length).toBeGreaterThan(1);
    expect(show.collection.value).toBe('');
  });

  it('can discard all suggestions, retaining a documented partial season', () => {
    const show = extractPage(title + '<meta name="season" content="Spring">', url).suggestions;
    expect(show.season).toMatchObject({ value: 'Spring 2028', origin: 'title' });
    expect(reviewShow(show, documentedOnly(show))).toMatchObject({
      house: { value: '' }, season: { value: 'Spring', origin: 'documented' },
      collection: { value: '' }, designer: { value: '' },
    });
  });

  it('escapes the gallery response, ignores unrelated fields and works with old title-only services', async () => {
    for (const fields of [undefined, [['designer', 'A & B"><img src="/oops.jpg">'], ['description', 'Excluded'], ['brand', 4]]]) {
      const reply = await retrieveVogueGallery(url, env, async () => Response.json({
        ok: true, pageUrl: url, title: 'Aster Spring 2028 Ready-to-Wear | Vogue', fields,
        images: [{ url: photo, lookNumber: 7, credit: 'Studio A' }],
      }));
      if (!reply.ok) throw Error(reply.message);
      const page = extractPage(reply.html, reply.pageUrl, true);
      expect(page.images).toHaveLength(1);
      expect(page.description).toBeNull();
      expect(page.suggestions.house.value).toBe('Aster');
      expect(page.suggestions.designer.value).toBe(fields ? 'A & B"><img src="/oops.jpg">' : '');
    }
  });
});

describe('reviewed imports', () => {
  beforeEach(() => { vi.stubGlobal('crypto', webcrypto); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('applies one decision to the selected records through serialization and discovery', async () => {
    const page = extractPage(title + images, url);
    const source = await buildReviewedImport(page, { designer: '  M.  River  ' }, [1, 3], false);
    const saved = sourceInput.parse(JSON.parse(JSON.stringify(source)));
    const candidates = await packageAdapter.discover(saved);
    expect(candidates).toHaveLength(2);
    expect(candidates.map(c => c.look_number)).toEqual([7, null]);
    expect(candidates[0]?.attribution).toBe('Studio A');
    for (const item of candidates) {
      expect(item).toMatchObject({ fashion_house: 'Aster', designer: 'M. River', season: 'Spring 2028',
        collection: 'Aster Spring 2028 Ready-to-Wear', rights: 'unconfirmed', source_url: url });
      expect(item.raw_metadata).toMatchObject({ page_title: page.title, extraction: { alt: null },
        show_review: { confirmed: true, house: 'title', season: 'title', designer: 'manual' } });
    }
    expect(saved.rules.manual_html?.year).toBe('2028');
    expect(saved.retain_images).toBe(false);
    saved.rules.package_records![0]!.season = 'Other';
    expect(sourceInput.safeParse(saved).success).toBe(false);
  });

  it('does not restore cleared guesses or an outdated derived name when a show is corrected', async () => {
    const page = extractPage(title + images + '<meta name="designer" content="Initial">', url);
    const initial = await buildReviewedImport(page, {}, [1], true);
    const source = await buildReviewedImport(page, { house: 'Revised', season: '', designer: '' }, [1], true);
    const [candidate] = await packageAdapter.discover(source);
    expect(candidate).toMatchObject({ fashion_house: 'Revised', season: null, collection: null, designer: null });
    expect(candidate?.external_id).toBe(initial.rules.package_records?.[0]?.external_id);
    expect(source.rules.manual_html).toMatchObject({ title: page.title, year: null,
      metadata: { designer: 'Initial' }, show_review: { house: 'manual', collection: 'cleared', designer: 'cleared' } });
  });
});
