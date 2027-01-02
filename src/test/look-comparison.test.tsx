import { useState, type ComponentProps } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LookViewer } from '@/components/collection-library';

vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/library.functions', () => ({}));
vi.mock('@/lib/private-archive.functions', () => ({}));
vi.mock('@/lib/vogue-gallery.functions', () => ({}));
vi.mock('@/components/harvester-workspace', () => ({ ReferenceCard: () => null }));
vi.mock('@/components/reference-export', () => ({ ReferenceExport: () => null }));

type Props = ComponentProps<typeof LookViewer>;
const groups = [12, 13, 45].map(look => ({ look, records: [0, 1].map(photo => ({
  id: `${look}-${photo}`, title: `Photo ${look}-${photo}`, collection: 'Existing collection',
  designer: 'Existing designer', season: 'Existing season', fashion_house: '',
  attribution: `Credit ${look}-${photo}`, license: '', license_url: null,
  source_url: `https://example.com/look/${look}`, image_url: 'https://example.com/original',
  asset_id: look === 45 ? null : 'retained', preview_url: `https://example.com/${look}-${photo}.jpg`,
  rights: 'authorized', description: '', raw_metadata: { photographer: 'Existing photographer' },
})) })) as unknown as Props['groups'];

function Show({ start = 0, loading = false, looks = groups, allowComparison = true }: {
  start?: number; loading?: boolean; looks?: Props['groups']; allowComparison?: boolean;
}) {
  const [index, setIndex] = useState(start);
  const [open, setOpen] = useState(true);
  return <><button onClick={() => setOpen(true)}>Reopen</button><LookViewer
    group={open ? looks[index] ?? null : null} groups={looks} index={index} total={looks.length}
    allowComparison={allowComparison} disabled={false} loading={loading} error={false}
    onRetry={vi.fn()} onClose={() => setOpen(false)} onNavigate={setIndex} /></>;
}
afterEach(cleanup);

describe('Imported runway comparison', () => {
  it('keeps panels independent across distant looks and photos, swaps, and exits at Look A', () => {
    render(<Show />);
    fireEvent.click(screen.getByRole('button', { name: 'Compare' }));
    const a = within(screen.getByRole('region', { name: 'Look A' }));
    const b = within(screen.getByRole('region', { name: 'Look B' }));
    expect(a.getByRole('heading')).toHaveTextContent('A · Look 12');
    expect(b.getByRole('heading')).toHaveTextContent('B · Look 13');
    expect(b.queryByRole('option', { name: 'Look 12' })).toBeNull();
    fireEvent.click(b.getByRole('button', { name: 'Next photograph B' }));
    expect(b.getByText('2 / 2')).toBeInTheDocument();
    expect(a.getByText('1 / 2')).toBeInTheDocument();
    fireEvent.change(b.getByRole('combobox'), { target: { value: '45' } });
    expect(a.getByRole('heading')).toHaveTextContent('12');
    expect(b.getByText('Link only')).toBeInTheDocument();
    expect(b.queryByRole('img')).toBeNull();
    expect(b.getByRole('link', { name: 'Original source' })).toHaveAttribute('href', 'https://example.com/look/45');
    fireEvent.click(screen.getByRole('button', { name: 'Swap sides' }));
    expect(a.getByRole('heading')).toHaveTextContent('45');
    expect(b.getByRole('heading')).toHaveTextContent('12');
    fireEvent.click(screen.getByRole('button', { name: 'Exit comparison' }));
    expect(screen.getByRole('heading', { name: 'Look 45' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next look' })).toBeDisabled();
  });
  it('uses the previous distinct look at the end and clears comparison on close', () => {
    render(<Show start={2} />);
    fireEvent.click(screen.getByRole('button', { name: 'Compare' }));
    expect(within(screen.getByRole('region', { name: 'Look B' })).getByRole('heading')).toHaveTextContent('13');
    fireEvent.click(screen.getByRole('button', { name: 'Close viewer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reopen' }));
    expect(screen.getByRole('heading', { name: 'Look 45' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Look A' })).toBeNull();
  });
  it('waits for full collection data, requires two looks, and excludes manual collections', () => {
    const view = render(<Show loading />);
    expect(screen.getByRole('button', { name: 'Compare' })).toBeDisabled();
    view.rerender(<Show looks={groups.slice(0, 1)} />);
    expect(screen.getByRole('button', { name: 'Compare' })).toBeDisabled();
    view.rerender(<Show allowComparison={false} />);
    expect(screen.queryByRole('button', { name: 'Compare' })).toBeNull();
  });
});
