import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newSourceInput, sourceInput } from '@/lib/harvester/contracts';
import { extractPage } from '@/lib/harvester/extract-page';
import { retrieveVogueGallery } from '@/lib/harvester/gallery-service.server';
import { candidateForStep, packageAdapter } from '@/lib/harvester/package.server';
import { processJob } from '@/lib/harvester/processor.server';
import { buildReviewedImport } from '@/lib/harvester/reviewed-import';
import { documentedOnly, reviewShow } from '@/lib/harvester/show-metadata';
import { canonicalVogueCollectionUrl, importedCollectionKey, importedShowDetails } from '@/lib/imported-collection-utils';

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

  it('shows the documented alternative first without approving a disputed house or label', () => {
    const show = extractPage(title + '<meta name="fashion:house" content="Other">', url).suggestions;
    expect(show.house).toMatchObject({ value: '', origin: 'unknown' });
    expect(show.house.alternatives[0]).toEqual({ value: 'Other', origin: 'documented' });
    expect(show.house.alternatives.length).toBeGreaterThan(1);
    expect(show.collection.value).toBe('');
  });

  it('keeps partial evidence out of the confirmed season when discarding suggestions', () => {
    const show = extractPage(title + '<meta name="season" content="Spring">', url).suggestions;
    expect(show.season).toMatchObject({ value: 'Spring 2028', origin: 'title', partial: 'Spring' });
    expect(reviewShow(show, documentedOnly(show))).toMatchObject({
      house: { value: '' }, season: { value: '', origin: 'cleared' },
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
      expect(page.metadata['designer']).toBe(fields ? 'A & B"><img src="/oops.jpg">' : undefined);
      expect(page.suggestions.designer.value).toBe('');
    }
  });

  it('ignores a neighbouring show, placeholders, bylines and credits as designer evidence', () => {
    const page = extractPage(title + '<meta name="designer" content="N/A"><meta name="author" content="Editor">' +
      '<script type="application/ld+json">{"@graph":[{"@type":"FashionShow","url":"/fashion-shows/fall-2027/other",' +
      '"designer":"Someone else","season":"Fall 2027"},{"@type":"FashionShow","brand":"Aster"}]}</script>' + images, url);
    expect(page.suggestions.designer).toEqual({ value: '', origin: 'unknown', alternatives: [] });
    expect(page.suggestions.season.value).toBe('Spring 2028');
    expect(page.images[0]?.credit).toBe('Studio A');
  });

  it('retains distinct named seasons and requires a year for the show', () => {
    for (const value of ['Pre-Fall 2027', 'Resort 2027', 'Spring/Summer 2027', 'Autumn/Winter 2027']) {
      const page = extractPage('<meta name="season" content="' + value + '">', 'https://example.test/');
      expect(page.suggestions.season).toMatchObject({ value, origin: 'documented' });
    }
  });
});

describe('reviewed imports', () => {
  beforeEach(() => { vi.stubGlobal('crypto', webcrypto); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('retains incomplete or ambiguous seasons only as evidence', async () => {
    for (const value of ['2011', 'Spring', 'Fall 2010 / Spring 2011', 'Spring or Fall 2011']) {
      const page = extractPage('<meta name="season" content="' + value + '">' + images, 'https://example.test/');
      const source = await buildReviewedImport(page, {}, [1], false);
      expect(source.rules.manual_html).toMatchObject({ season: null, year: null });
      const [row] = await packageAdapter.discover(source);
      expect(row).toMatchObject({ season: null, raw_metadata: { show_evidence: { season: value } } });
      await expect(buildReviewedImport(page, { season: value }, [1], false)).rejects.toThrow(/season and year/);
    }
  });

  it('requires conflict decisions and preserves the chosen origin, rejected evidence and intentional clears', async () => {
    const page = extractPage(title + '<meta name="season" content="Fall 2028">' +
      '<meta name="designer" content="A"><meta name="designer" content="B">' + images, url);
    expect(page.suggestions.season.value).toBe('');
    await expect(buildReviewedImport(page, {}, [1], false)).rejects.toThrow(/conflicting/);
    const edits = { season: 'Spring 2028', designer: '', collection: '' };
    await expect(buildReviewedImport(page, { ...edits, season: 'Fall 2028', collection: 'Aster Spring 2028 Ready-to-Wear' },
      [1], false)).rejects.toThrow(/different house or season/);
    const source = await buildReviewedImport(page, edits, [1], false);
    const sourcePage = source.rules.manual_html!;
    expect(sourcePage.show_review).toMatchObject({ season: 'title', designer: 'cleared', collection: 'cleared' });
    const [row] = await packageAdapter.discover(sourceInput.parse(JSON.parse(JSON.stringify(source))));
    expect(row).toMatchObject({ designer: null, collection: null, season: 'Spring 2028', raw_metadata: {
      show_evidence: { season: 'Fall 2028', designer: 'A', 'designer[2]': 'B' }, show_review: sourcePage.show_review,
    } });
    expect(reviewShow(page.suggestions, { season: 'Fall 2028' }).season.origin).toBe('documented');
    sourcePage.show_review!.season = 'documented';
    expect(newSourceInput.safeParse(source).success).toBe(false);
    delete sourcePage.show_review;
    expect(newSourceInput.safeParse(source).success).toBe(false);
    expect(sourceInput.safeParse(source).success).toBe(true);
  });

  it('rejects stale selections and changed queue snapshots, keeping the original show and photo IDs', async () => {
    const page = extractPage(title + images, url);
    for (const selected of [[1, 99], [1, 1], []]) {
      await expect(buildReviewedImport(page, {}, selected, false)).rejects.toThrow(/selection/);
    }
    const source = await buildReviewedImport(page, {}, [1, 3], false);
    const queue = await packageAdapter.discover(source);
    expect(candidateForStep(source, queue, 1)).toEqual(queue[1]);
    expect(() => candidateForStep(source, queue.slice(1), 0)).toThrow(/confirmed source/);
    expect(() => candidateForStep(source, [...queue].reverse(), 0)).toThrow(/confirmed source/);
    queue[1]!.raw_metadata['show_review'] = { ...source.rules.manual_html?.show_review, house: 'manual' };
    expect(() => candidateForStep(source, queue, 1)).toThrow(/confirmed source/);
    queue[0]!.season = 'Fall 2027';
    expect(() => candidateForStep(source, queue, 0)).toThrow(/confirmed source/);
    source.rules.package_records![1]!.external_id = source.rules.package_records![0]!.external_id;
    expect(newSourceInput.safeParse(source).success).toBe(false);
  });

  it('groups slide fragments without restoring an older label or the URL year after a clear', async () => {
    const original = url + '#look-7';
    const page = extractPage(title + images, original);
    const source = await buildReviewedImport(page, { season: '' }, [1], false);
    const [latest] = await packageAdapter.discover(source);
    expect(latest?.source_url).toBe(original);
    expect(canonicalVogueCollectionUrl(original)).toBe(url);
    const old = { title: 'Older · Look 1', fashion_house: 'Older', season: 'Spring 2028', collection: 'Older', raw_metadata: {} };
    expect(importedShowDetails([latest!, old], old, url)).toEqual({
      title: 'Aster', house: 'Aster', season: '', collection: '', year: null,
    });
    expect(importedShowDetails([{ ...old, season: null }], old, url).year).toBe(2028);
  });

  it('groups reviewed imports from other sites without merging distinct galleries', async () => {
    const gallery = 'https://www.firstview.com/collection_images.php?id=25486';
    const page = extractPage(title + images, gallery + '#opening');
    const source = await buildReviewedImport(page, { house: 'D&G', collection: '', season: 'Spring 2011' }, [1], false);
    const [candidate] = await packageAdapter.discover(source);
    expect(importedCollectionKey(candidate!)).toBe(gallery);
    const detail = 'https://www.firstview.com/collection_images.php?id=26213';
    expect(importedCollectionKey({ ...candidate!, source_url: detail })).toBe(detail);
    expect(importedCollectionKey({ ...candidate!, raw_metadata: {} })).toBeNull();
  });

  it('counts a concurrent insert as a duplicate and warns about a different saved decision', async () => {
    const source = await buildReviewedImport(extractPage(title + images, url), {}, [1], false);
    const candidates = await packageAdapter.discover(source);
    const job = { id: 'job', source_id: 'source', user_id: 'owner', candidates, cursor: 0, acquired: 0, duplicates: 0, skipped: 0 };
    let token = '', reads = 0;
    const progress: Record<string, unknown>[] = [];
    const winner = { ...candidates[0]!, id: 'existing', season: 'Fall 2028' };
    const client = {
      rpc(name: string, args: { p_token: string }) {
        if (name === 'claim_harvester_source') return { data: true };
        token = args.p_token;
        return { data: [job] };
      },
      from(table: string) {
        return {
          select() { return this; }, eq() { return this; },
          single() { return { data: table === 'harvester_sources' ? source : { status: 'running', lease_token: token } }; },
          maybeSingle() { return { data: ++reads === 1 ? null : winner }; },
          upsert(row: unknown, options: unknown) {
            expect(row).toMatchObject({ season: 'Spring 2028', raw_metadata: { show_review: { season: 'title' } } });
            expect(options).toEqual({ onConflict: 'user_id,source_id,external_id', ignoreDuplicates: true });
            return { select: () => ({ data: [] }) };
          },
          update(values: Record<string, unknown>) {
            if (table === 'harvester_jobs') progress.push(values);
            if (table === 'harvester_records') throw new Error('Existing references must stay untouched');
            return this;
          },
        };
      },
    };
    await processJob(client as unknown as Parameters<typeof processJob>[0], job.id);
    expect(progress).toHaveLength(1);
    expect(progress[0]).toMatchObject({ status: 'completed', acquired: 0, duplicates: 1, cursor: 1 });
    expect(progress[0]?.['error']).toContain('values were kept');
  });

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
