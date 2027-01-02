import { describe, expect, it, vi } from 'vitest';
import { readActiveRunwayPhoto, vogueSubscriberWallVisible } from '../../services/vogue-browser/gallery.mjs';
import { fillEvidenceKey, fillSaveBatches, reviewedModel, type FillField } from '@/lib/collection-fill';
import { addApprovedFirstViewMatches, addFirstViewReview, applyCollectionFill, prepareFillWrite, proposeCollectionFill } from '@/lib/collection-fill.server';
import { dgLookOneLinks, firstViewLinksKey, parseFirstViewMatches, readFirstViewLinks } from '@/lib/firstview-links';
import { retrieveVogueGallery } from '@/lib/harvester/gallery-service.server';
import { sourceMetadata } from '@/lib/pieces';

const { download, retain, release } = vi.hoisted(() => ({ download: vi.fn(), retain: vi.fn(), release: vi.fn() }));
vi.mock('@/lib/harvester/download-image.server', () => ({ downloadImage: download }));
vi.mock('@/lib/harvester/images.server', () => ({ retainImage: retain, releaseUnreferencedImage: release }));

const key = 'https://www.vogue.com/fashion-shows/spring-2011-ready-to-wear/d-g';
const slide = key + '/slideshow/collection#look-1';
const image = 'https://assets.vogue.com/photos/abc/master/w_1920/a.jpg';
const row = {
  id: '00000000-0000-4000-8000-000000000001', title: 'Look 1', source_url: key,
  image_url: image.replace('w_1920', 'w_600'), look_number: 1, sequence_kind: 'documented',
  fashion_house: 'D&G', designer: null, collection: null, season: 'Spring 2011',
  attribution: 'Credit not documented', raw_metadata: {
    show_review: { confirmed: true, collection: 'cleared' }, the_eye_pieces_v1: { pieces: ['saved'] },
  },
  asset_id: null as string | null, rights: 'unconfirmed',
};
const review = {
  title: 'D&G Spring 2011 Ready-to-Wear Collection', fields: [['designer', 'Documented designer']] as [string, string][],
  photos: [{ url: image, sourceUrl: slide, lookNumber: 1, credit: 'First photographer', model: 'First model' }],
};

describe('collection fill', () => {
  it('stops for a visible subscriber screen and ignores the same words in a promotion', () => {
    const node = document.createElement('section');
    node.innerHTML = '<aside><p>Vogue Runway is exclusive to subscribers</p></aside>' +
      '<div data-testid="expanded-canvas" aria-hidden="true"><p>Vogue Runway is exclusive to subscribers</p></div>';
    document.body.appendChild(node);
    const visible = vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue({ length: 1 } as DOMRectList);
    try {
      expect(vogueSubscriberWallVisible()).toBe(false);
      const screen = node.querySelector<HTMLElement>('[data-testid="expanded-canvas"]')!;
      screen.removeAttribute('aria-hidden');
      screen.style.opacity = '0';
      expect(vogueSubscriberWallVisible()).toBe(false);
      screen.style.opacity = '1';
      expect(vogueSubscriberWallVisible()).toBe(true);
    } finally { visible.mockRestore(); node.remove(); }
  });

  it('reads visible labels within the active photo grid, even when a filmstrip has other credits', () => {
    const host = document.createElement('main');
    host.innerHTML = `<div class="RunwayGalleryGridWrapper-example">
      <ul><li class="active" data-testid="ImageCollectionListItem"><img src="${image}"></li></ul>
      <p class="ImageInfoModel-example">Model: First model</p>
      <p class="ImageInfoPhotoCredit-example">Photo: First photographer</p>
      <p hidden class="ImageInfoPhotoCredit-example">Photo: Hidden credit</p>
    </div><div data-testid="expanded-filmstrip"><p class="ImageInfoPhotoCredit-example">Photo: Neighbor</p></div>`;
    document.body.appendChild(host);
    const visible = vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue({ length: 1 } as DOMRectList);
    try {
      expect(readActiveRunwayPhoto()).toEqual({ src: image, model: 'First model', credit: 'First photographer' });
      host.querySelector('.ImageInfoPhotoCredit-example')?.remove();
      expect(readActiveRunwayPhoto()?.credit).toBeNull();
    } finally { visible.mockRestore(); host.remove(); }
  });

  it('matches CDN variants, keeps intentional blanks and preserves piece evidence on save', () => {
    const result = proposeCollectionFill([row], key, review);
    expect(result.matchedPhotos).toBe(1);
    const proposal = result.rows[0]!;
    expect(proposal.changes.map(change => change.field)).toEqual(['designer', 'attribution', 'model', 'image_file']);
    const write = prepareFillWrite(row, proposal, new Set<FillField>(['attribution', 'model']));
    expect(write?.update).toMatchObject({ attribution: 'First photographer', raw_metadata: {
      the_eye_pieces_v1: { pieces: ['saved'] },
      [fillEvidenceKey]: { attribution: { value: 'First photographer', sourceUrl: slide } },
    } });
    expect(write?.update.designer).toBeUndefined();
    expect(reviewedModel(write?.update.raw_metadata)).toBe('First model');
    expect(prepareFillWrite({ ...row, attribution: 'Already saved' }, proposal, new Set(['attribution']))).toBeNull();
  });

  it('does not move a photo label to a different look, source, or image', () => {
    const result = proposeCollectionFill([row,
      { ...row, id: 'different-look', look_number: 2 },
      { ...row, id: 'different-photo', image_url: image.replace('/abc/', '/xyz/') },
      { ...row, id: 'different-show', source_url: key + '-other' },
    ], key, { ...review, fields: [], accessRestricted: true });
    expect(result.rows.map(proposal => proposal.id)).toEqual([row.id]);
    expect(result.matchedPhotos).toBe(1);
    expect(result.unmatched.find(item => item.id === 'different-photo')?.reason).toContain('limited access');
  });

  it('keeps labels from an exact counter-only photo without turning the counter into a look number', () => {
    const unnumbered = { ...row, look_number: null, sequence_kind: 'unknown' };
    const check = (lookDocumented: boolean) => proposeCollectionFill([unnumbered], key, {
      ...review, photos: [{ ...review.photos[0]!, lookDocumented, model: 'Unknown' }],
    }).rows[0]!.changes.map(change => change.field);
    expect(check(false)).toEqual(['designer', 'attribution', 'image_file']);
    expect(check(true)).toContain('look_number');
  });

  it('uses the original gallery request and keeps only evidence for photos in the requested gallery', async () => {
    const env = { VOGUE_GALLERY_SERVICE_URL: 'https://browser.example.test', VOGUE_GALLERY_SERVICE_TOKEN: 'fixture' };
    const detail = review.photos[0]!;
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      ok: true, pageUrl: key, title: review.title,
      images: [{ url: image, lookNumber: 1 }],
      photoDetails: [detail, { ...detail, lookNumber: 2 }, { ...detail, sourceUrl: 'https://other.example.test/' }],
      stoppedBecause: 'gallery-complete',
    })));
    const result = await retrieveVogueGallery(key, env, request);
    expect(JSON.parse(String(request.mock.calls[0]?.[1]?.body))).toEqual({ pageUrl: key });
    expect(result.ok && result.review?.photos).toEqual([detail]);
  });

  it('offers the exact saved link, excludes retained and restricted photos, and does not fetch during review', () => {
    const items = [row,
      { ...row, id: 'retained', asset_id: 'existing' },
      { ...row, id: 'restricted', rights: 'restricted' },
      { ...row, id: 'unsigned', image_url: image + '?access_token=something' },
      { ...row, id: 'unapproved-host', image_url: image.replace('assets.vogue.com', 'images.example.test') },
    ];
    const result = proposeCollectionFill(items, key, { ...review, photos: [], fields: [] });
    expect(result.rows).toMatchObject([{ id: row.id, changes: [{ field: 'image_file', value: row.image_url }] }]);
    expect(download).not.toHaveBeenCalled();
    expect(retain).not.toHaveBeenCalled();
  });
});

describe('save photos with details', () => {
  const imageBytes = { bytes: new Uint8Array([1]), ok: true, mime: 'image/jpeg', hash: 'a'.repeat(64), size: 1 };
  const owner = 'current-owner';
  const row2 = { ...row, id: '00000000-0000-4000-8000-000000000002' };
  const receipt = { key, expiresAt: 1, rows: proposeCollectionFill([row, row2], key, review).rows };

  function database(snapshots = [row, row2], result = { data: { id: row.id }, error: null } as { data: { id: string } | null; error: null }) {
    const updates: Array<{ data: unknown; query: { eq: ReturnType<typeof vi.fn>; is: ReturnType<typeof vi.fn> } }> = [];
    const readIds = vi.fn().mockResolvedValue({ data: snapshots, error: null });
    const readOwner = vi.fn(() => ({ in: readIds, ilike: () => ({ order: () => ({
      range: vi.fn().mockResolvedValue({ data: snapshots, error: null }),
    }) }) }));
    const client = { from: vi.fn(() => ({
      select: () => ({ eq: readOwner }),
      update: (data: unknown) => {
        const query = { eq: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(),
          select: () => ({ maybeSingle: vi.fn().mockResolvedValue(result) }) };
        updates.push({ data, query });
        return query;
      },
    })) } as unknown as Parameters<typeof applyCollectionFill>[0];
    return { client, updates, readOwner, readIds };
  }

  it('keeps a photo and its details together in each small save batch', () => {
    const choices = Array.from({ length: 6 }, (_, i) => [
      { id: String(i), field: 'attribution' as const }, { id: String(i), field: 'image_file' as const },
    ]).flat();
    expect(fillSaveBatches(choices).map(batch => batch.length)).toEqual([8, 4]);
  });

  it('attaches an approved photo and credit to the existing owner-scoped row', async () => {
    vi.clearAllMocks();
    download.mockResolvedValueOnce(imageBytes);
    retain.mockResolvedValueOnce({ id: 'asset-new', duplicate: false });
    const db = database();
    const report = await applyCollectionFill(db.client, owner, receipt, new Map([[row.id, new Set<FillField>(['attribution', 'image_file'])]]));
    expect(report).toMatchObject({ savedFields: 1, savedPhotos: 1, savedReferences: 1, skippedPhotos: 0 });
    expect(db.readOwner).toHaveBeenCalledWith('user_id', owner);
    expect(db.readIds).toHaveBeenCalledWith('id', [row.id]);
    expect(download).toHaveBeenCalledExactlyOnceWith(row.image_url, { allowedHosts: ['assets.vogue.com'] });
    expect(retain).toHaveBeenCalledWith(db.client, owner, row.image_url, imageBytes);
    expect(db.updates[0]?.data).toMatchObject({ asset_id: 'asset-new', attribution: 'First photographer', raw_metadata: {
      the_eye_pieces_v1: { pieces: ['saved'] }, [fillEvidenceKey]: { image_file: { value: row.image_url } },
    } });
    expect(db.updates[0]?.query.is).toHaveBeenCalledWith('asset_id', null);
    expect(db.updates[0]?.query.eq).toHaveBeenCalledWith('user_id', owner);
    expect(release).not.toHaveBeenCalled();
  });

  it('links the opening runway photo and close-up to Look 1 without acquiring files', async () => {
    vi.clearAllMocks();
    const later = { ...row2, look_number: 4 };
    const proposal = addFirstViewReview([later, row], key, []);
    expect(proposal.rows).toMatchObject([{ id: row.id, changes: [
      { field: 'firstview_runway', value: dgLookOneLinks[0], origin: 'visual' },
      { field: 'firstview_detail', value: dgLookOneLinks[1], origin: 'visual' },
    ] }]);
    const db = database([later, row]);
    const approval = new Map([[row.id, new Set<FillField>(['firstview_runway', 'firstview_detail'])]]);
    const report = await applyCollectionFill(db.client, owner, { key, expiresAt: 1, ...proposal }, approval);
    expect(report).toMatchObject({ savedFirstViewLinks: 2, savedPhotos: 0, savedReferences: 1 });
    expect(db.readOwner).toHaveBeenCalledWith('user_id', owner);
    expect(db.updates[0]?.query.eq).toHaveBeenCalledWith('id', row.id);
    expect(download).not.toHaveBeenCalled();
    expect(retain).not.toHaveBeenCalled();
    const update = prepareFillWrite(row, proposal.rows[0]!, approval.get(row.id)!)?.update;
    expect(Object.keys(update ?? {})).toEqual(['raw_metadata']);
    expect(readFirstViewLinks(update?.raw_metadata).map(photo => photo.url)).toEqual(dgLookOneLinks);
    expect(sourceMetadata(update?.raw_metadata ?? null)).not.toHaveProperty(firstViewLinksKey);
  });

  it('confines manual firstVIEW matching to saved looks and the two approved albums', async () => {
    const later = { ...row2, look_number: 4 };
    const link = dgLookOneLinks[0];
    expect(parseFirstViewMatches(`4 ${link}\n1 ${link}\n4 ${link.replace('25486', '1')}\n2 ${link}`, new Set([1, 4])))
      .toEqual({ matches: [{ look: 4, url: link }], badLines: [2, 3, 4] });
    const proposal = { key, expiresAt: 1, ...addFirstViewReview([row, later], key, []) };
    const approvals = new Map<string, Set<FillField>>();
    expect(() => addApprovedFirstViewMatches(proposal, approvals, [{ look: 2, url: link }])).toThrow('needs a look');
    const manual = addApprovedFirstViewMatches(proposal, approvals, [{ look: 4, url: link }]);
    expect(manual.rows).toMatchObject([{ id: later.id, changes: [{ value: link, origin: 'manual' }] }]);
    const savedOpening = { ...row, raw_metadata: { ...row.raw_metadata, [firstViewLinksKey]: [{ url: link, match: 'visual' }] } };
    const db = database([savedOpening, later]);
    await expect(applyCollectionFill(db.client, owner, manual, approvals)).rejects.toThrow('already linked to a different look');
    expect(db.updates).toHaveLength(0);
    expect(addFirstViewReview([savedOpening, later], key, []).rows[0]?.changes.map(change => change.value)).toEqual([dgLookOneLinks[1]]);
  });

  it('skips a photo replaced after review before downloading it', async () => {
    vi.clearAllMocks();
    const db = database([{ ...row, asset_id: 'added-elsewhere' }]);
    const report = await applyCollectionFill(db.client, owner, receipt, new Map([[row.id, new Set<FillField>(['image_file'])]]));
    expect(report).toMatchObject({ savedPhotos: 0, skippedPhotos: 1, skippedReferences: 1 });
    expect(download).not.toHaveBeenCalled();
  });

  it('stops photo requests after refusal and still saves checked details', async () => {
    vi.clearAllMocks();
    download.mockResolvedValueOnce({ ok: false, code: 'ACCESS_FORBIDDEN' });
    const db = database();
    const report = await applyCollectionFill(db.client, owner, receipt, new Map([
      [row.id, new Set<FillField>(['attribution', 'image_file'])], [row2.id, new Set<FillField>(['attribution', 'image_file'])],
    ]));
    expect(report).toMatchObject({ savedFields: 2, savedPhotos: 0, skippedPhotos: 2, skippedReferences: 0 });
    expect(report.photoStop).toContain('refused access');
    expect(download).toHaveBeenCalledTimes(1);
    expect(retain).not.toHaveBeenCalled();
  });

  it.each([false, true])('checks cleanup after a stale attach, with existing asset %s', async duplicate => {
    vi.clearAllMocks();
    download.mockResolvedValueOnce(imageBytes);
    retain.mockResolvedValueOnce({ id: 'asset-pending', duplicate });
    release.mockResolvedValueOnce({ status: 'removed' });
    const db = database([row], { data: null, error: null });
    const report = await applyCollectionFill(db.client, owner, receipt, new Map([[row.id, new Set<FillField>(['image_file'])]]));
    expect(report).toMatchObject({ savedPhotos: 0, skippedPhotos: 1, skippedReferences: 1 });
    if (duplicate) expect(release).not.toHaveBeenCalled();
    else expect(release).toHaveBeenCalledExactlyOnceWith(db.client, owner, 'asset-pending');
  });
});
