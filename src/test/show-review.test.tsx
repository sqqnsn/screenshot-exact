import { webcrypto } from 'node:crypto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { HarvesterHtmlImport } from '@/components/harvester-html-import';
import type { SourceInput } from '@/lib/harvester/contracts';

vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
const { loadPage } = vi.hoisted(() => ({ loadPage: vi.fn() }));
vi.mock('@/lib/vogue-import.functions', () => ({ importCollectionPage: loadPage }));
vi.mock('@/lib/vogue-gallery.functions', () => ({
  checkVogueSlides: vi.fn(),
  importVogueGallery: async ({ data }: { data: { pageUrl: string } }) => ({
    ok: true, pageUrl: data.pageUrl, warnings: [], slidesRead: 2, stoppedBecause: 'gallery-complete',
    diagnostics: { viewAllSelector: 'runway-view-all-button-then-link', nextSelector: null },
    html: '<title>Aster Spring 2028 Ready-to-Wear Fashion Show | Vogue</title>' +
      '<figure data-look-number="4"><img src="/one.jpg" alt="Caption"></figure>' +
      '<figure data-look-number="7"><img src="/two.jpg"></figure>',
  }),
}));

afterEach(() => { vi.unstubAllGlobals(); });

it('reviews one show, preserves edits and selection across text options, and saves only on confirmation', async () => {
  vi.stubGlobal('crypto', webcrypto);
  const onSave = vi.fn(async (_source: SourceInput) => {});
  render(<HarvesterHtmlImport onSave={onSave} disabled={false} />);
  fireEvent.change(screen.getByLabelText('Collection URL'), {
    target: { value: 'https://www.vogue.com/fashion-shows/spring-2028-ready-to-wear/aster' },
  });
  fireEvent.click(screen.getByText('Scan collection'));
  const house = await screen.findByRole('textbox', { name: 'Fashion house' });
  expect(house).toHaveValue('Aster');
  fireEvent.click(screen.getByText('Scan details'));
  expect(screen.getByText('Clicked View all, then opened the collection slideshow.')).toBeVisible();
  fireEvent.click(screen.getByText('Use documented only'));
  expect(house).toHaveValue('');
  fireEvent.click(screen.getByText('Reset details'));
  expect(house).toHaveValue('Aster');
  const designer = screen.getByRole('textbox', { name: 'Designer' });
  expect(designer).toHaveValue('');
  fireEvent.change(designer, { target: { value: 'M. River' } });
  fireEvent.click(screen.getByText('Review or change selected images'));
  fireEvent.click(screen.getByLabelText(/Look 7 · runway/));
  fireEvent.click(screen.getByText('Text options'));
  fireEvent.click(screen.getByLabelText('Include page captions and short excerpts'));
  expect(designer).toHaveValue('M. River');
  expect(onSave).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm details & import 1' }));
  await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
  expect(onSave.mock.calls[0]![0].rules.package_records).toMatchObject([
    { fashion_house: 'Aster', designer: 'M. River', season: 'Spring 2028', look_number: 4, extraction: { alt: 'Caption' } },
  ]);
  await waitFor(() => expect(screen.queryByText('Review show details')).toBeNull());
});

it('blocks confirmation until conflicting fields are chosen or explicitly cleared', async () => {
  vi.stubGlobal('crypto', webcrypto);
  const onSave = vi.fn(async (_source: SourceInput) => {});
  render(<HarvesterHtmlImport onSave={onSave} disabled={false} />);
  fireEvent.change(screen.getByLabelText('Collection URL'), {
    target: { value: 'https://www.vogue.com/fashion-shows/fall-2028-ready-to-wear/aster' },
  });
  fireEvent.click(screen.getByText('Scan collection'));
  const confirm = await screen.findByRole('button', { name: 'Confirm details & import 2' });
  expect(confirm).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Suggested from title “Spring 2028”' }));
  expect(confirm).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Leave collection blank' }));
  expect(confirm).toBeEnabled();
  fireEvent.click(confirm);
  await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
  expect(onSave.mock.calls[0]![0].rules.manual_html).toMatchObject({
    gallery_stop: 'gallery-complete', season: 'Spring 2028', collection: null,
    show_review: { season: 'title', collection: 'cleared', designer: 'unknown' },
  });
});

it('uses the same import review for a public collection page outside Vogue', async () => {
  vi.stubGlobal('crypto', webcrypto);
  const onSave = vi.fn(async (_source: SourceInput) => {});
  const pageUrl = 'https://www.firstview.com/collection_images.php?id=25486';
  loadPage.mockResolvedValueOnce({ ok: true, pageUrl, html: '<title>D&amp;G Spring 2011</title>' +
    '<figure class="runway"><img src="https://static.firstview.com/photo.jpg" data-credit="Photographer"></figure>' });
  render(<HarvesterHtmlImport onSave={onSave} disabled={false} />);
  fireEvent.change(screen.getByLabelText('Collection URL'), { target: { value: pageUrl } });
  fireEvent.click(screen.getByRole('button', { name: 'Scan collection' }));
  expect(await screen.findByRole('checkbox', { name: 'Save image files to private storage' })).toBeChecked();
  expect(loadPage).toHaveBeenCalledWith({ data: { pageUrl } });
  expect(onSave).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm details & import 1' }));
  await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
  const saved = onSave.mock.calls[0]![0];
  expect(saved.retain_images).toBe(true);
  expect(saved.rules.package_records).toMatchObject([{ source_url: pageUrl, attribution: 'Photographer' }]);
  expect(saved.rules.package_records?.[0]?.look_number).toBeUndefined();
});
