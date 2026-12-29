import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { categories, statuses, searchPieces, type IndexItem, type Crop } from '@/lib/pieces';
import { glossaryTermById } from '@/lib/footwear-glossary';
import { getPieceCovers, listPieces } from '@/lib/pieces.functions';
import { GroupPick, SelectionBar, SummaryExport, useSelection } from './selection';
import { PieceButton } from './piece-button';

const nameOf = (id: string) => glossaryTermById.get(id)?.name ?? id;
const pageSize = 20;

export default function PieceLibrary({ userId }: { userId: string }) {
  const load = useServerFn(listPieces);
  const index = useQuery({
    queryKey: ['piece-library', userId],
    queryFn: async ({ signal }) => {
      const items: IndexItem[] = [];
      let after: string | null = null;
      let unreadable = 0;
      do {
        signal.throwIfAborted();
        const result: Awaited<ReturnType<typeof listPieces>> = await load({ data: { after } });
        if (result.next && after && result.next <= after) throw new Error('The inventory changed during loading.');
        items.push(...result.items);
        unreadable += result.unreadable;
        after = result.next;
      } while (after);
      return { items, unreadable };
    },
    retry: false, refetchOnWindowFocus: false,
  });
  return <section aria-label="Piece library">
    <div className="page-heading">
      <div><div className="eyebrow">PRIVATE ARCHIVE</div><h1>Pieces</h1>
        <p>Find individual items across collections. Search “worn with” for a different piece in the same documented look.</p>
      </div>
      <Link to="/archive" search={{ section: 'references', page: 0 }} className="secondary-button">Browse references</Link>
    </div>
    {index.isPending ? <p role="status" className="piece-hint">Reading saved pieces…</p>
      : index.isError ? <div role="alert">Could not load the full inventory. <button className="secondary-button" type="button" onClick={() => void index.refetch()}>Retry</button></div>
      : <>
        {index.data.unreadable > 0 && <p role="alert">{index.data.unreadable} unsupported inventories omitted. Totals cover readable entries only.</p>}
        {index.data.items.length ? <Catalogue userId={userId} items={index.data.items} />
          : <div className="empty-state harvester-panel">
            <h2>Start with a photograph</h2>
            <p>Open a look or an acquired reference. Choose Study pieces, then Add piece. A short name is enough to start.</p>
            <Link className="primary-button" to="/archive" search={{ section: 'collections', page: 0 }}>Open collections</Link>
          </div>}
      </>}
  </section>;
}

function Catalogue({ items, userId }: { items: IndexItem[]; userId: string }) {
  const [filters, set] = useState({ query: '', partner: '', category: '', status: '' });
  const [page, setPage] = useState(0);
  function filter(next: Partial<typeof filters>) {
    set(prev => ({ ...prev, ...next })); setPage(0);
  }
  const { matches, lookCount, pairs } = useMemo(() =>
    searchPieces(items, filters.query, filters.partner, filters.category, filters.status, nameOf), [items, filters]);
  const last = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
  const current = Math.min(last, page);
  const visible = matches.slice(current * pageSize, (current + 1) * pageSize);
  const keyOf = (item: IndexItem) => item.referenceId + '/' + item.id;
  const selection = useSelection(visible.map(keyOf), JSON.stringify([userId, current, filters]));
  const ids = [...new Set(visible.map(p => p.referenceId))];
  const load = useServerFn(getPieceCovers);
  const covers = useQuery({
    queryKey: ['piece-covers', userId, ids],
    queryFn: () => load({ data: { ids } }), enabled: ids.length > 0, staleTime: 120_000,
    gcTime: 180_000, retry: false,
  });
  return <>
    <div className="harvester-filters piece-filters">
      <label>Piece or collection<input type="search" value={filters.query} placeholder="Fitted midi, house, season…"
        onChange={e => filter({ query: e.target.value })} /></label>
      <label>Worn with<input type="search" value={filters.partner} placeholder="Slingback sandal…"
        onChange={e => filter({ partner: e.target.value })} /></label>
      <label>Category<select value={filters.category} onChange={e => filter({ category: e.target.value })}>
        <option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}
      </select></label>
      <label>Identification<select value={filters.status} onChange={e => filter({ status: e.target.value })}>
        <option value="">All statuses</option>{statuses.map(s => <option key={s}>{s}</option>)}
      </select></label>
    </div>
    <div className="piece-result-line">
      <p role="status">{matches.length} of {items.length} pieces · {lookCount} documented {lookCount === 1 ? 'look' : 'looks'}</p>
      <button type="button" className="secondary-button" onClick={() => filter({ query: '', partner: '', category: '', status: '' })}>Clear filters</button>
    </div>
    {!!pairs.length && <details className="piece-pairings">
      <summary>Pairings in matching looks · {pairs[0]?.[0]} ({pairs[0]?.[1]})</summary>
      <p>Each category pair counts once per documented look. These counts include all recorded items in matching looks. Standalone photographs are excluded.</p>
      {pairs.map(([label, count]) => <div key={label}><span>{label}</span>
        <meter aria-label={label} min={0} max={lookCount} value={count} /><strong>{count} / {lookCount}</strong>
      </div>)}
    </details>}
    {covers.isError && <p role="alert">Previews unavailable. You can still open a study. <button type="button"
      className="secondary-button" onClick={() => void covers.refetch()}>Retry previews</button></p>}
    <SelectionBar selection={selection} noun="pieces">
      <SummaryExport section="pieces" rows={visible.filter(item => selection.has(keyOf(item))).map(item => ({
        title: item.name, group: item.category, status: item.status,
        detail: [item.show, item.look ? 'Look ' + item.look : 'Single reference', ...item.terms.map(nameOf)].join(' · '),
      }))} />
    </SelectionBar>
    {!matches.length ? <div className="empty-state"><h2>No matching pieces</h2><p>Try a shorter term or clear a filter.</p></div>
      : <div className="piece-grid">{visible.filter(item => selection.shows(keyOf(item))).map(item => {
        const url = covers.data?.find(i => i.id === item.referenceId)?.url;
        return <div className="eye-selectable" key={keyOf(item)} data-selected={selection.has(keyOf(item))}>
          <GroupPick selection={selection} ids={[keyOf(item)]} label={'Select ' + item.name + ' in ' + item.show} overlay />
          <PieceButton referenceId={item.referenceId} pieceId={item.id} className="piece-tile">
            <Cover key={url ?? 'empty'} url={url ?? null} crop={item.crop} pending={covers.isPending} />
            <span className="piece-tile-copy">
              <small>{item.category} · {item.status}</small>
              <strong>{item.name}</strong>
              <span>{item.show}</span>
              <span>{item.look ? 'Look ' + item.look : 'Single reference'} · {item.photos} {item.photos === 1 ? 'photo' : 'photos'}</span>
            </span>
          </PieceButton>
        </div>;
      })}</div>}
    {last > 0 && <div className="private-pagination">
      <button className="secondary-button" type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
      <span>Page {current + 1} of {last + 1}</span>
      <button className="secondary-button" type="button" disabled={current === last} onClick={() => setPage(current + 1)}>Next</button>
    </div>}
  </>;
}

function Cover({ url, crop, pending }: { url: string | null; crop: Crop | null; pending: boolean }) {
  const [ratio, setRatio] = useState(0);
  const [failed, setFailed] = useState(false);
  const rect = crop ?? { x: 0, y: 0, width: 100, height: 100 };
  const aspect = ratio * rect.width / rect.height;
  return <span className="piece-cover">{url && !failed
    ? <span style={aspect ? { aspectRatio: String(aspect), width: 'min(100%, ' + (aspect * 240) + 'px)' } : undefined}>
        <img src={url} alt="" loading="lazy" onError={() => setFailed(true)}
          onLoad={e => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
          style={aspect ? { position: 'absolute', width: (10000 / rect.width) + '%',
            left: (-100 * rect.x / rect.width) + '%', top: (-100 * rect.y / rect.height) + '%' } : undefined} />
      </span>
    : <small>{pending ? 'Loading…' : 'No preview'}</small>}</span>;
}
