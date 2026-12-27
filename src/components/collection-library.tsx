import { useEffect, useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listPrivateCollections } from '@/lib/private-archive.functions';
import {
  assignCollectionReferences,
  listCollectionReferences,
  listCollectionSummaries,
  listImportedCollectionReferences,
  listImportedCollections,
  removeCollectionReference,
} from '@/lib/library.functions';
import { privateCollectionsKey } from '@/lib/private-archive';
import { ChevronLeft, ChevronRight, ExternalLink, Image as ImageIcon } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ReferenceCard } from '@/components/harvester-workspace';
import { documentedLook, groupDocumentedLooks, retainedPreview } from '@/lib/library';
import { webLink } from '@/lib/harvester/manual-runner';

type ReferenceRecord = Parameters<typeof ReferenceCard>[0]['record'];
type LookGroup = { look: number; records: ReferenceRecord[] };
export type ImportedCollectionSummary = Awaited<ReturnType<typeof listImportedCollections>>['summaries'][number];
type ManualCollectionRow = Awaited<ReturnType<typeof listPrivateCollections>>['rows'][number];

export function AssignReferences({ ids, userId, disabled, onAssigned }: { ids: string[]; userId: string; disabled: boolean; onAssigned: () => void }) {
  const [page, setPage] = useState(0);
  const [collection, setCollection] = useState('');
  const load = useServerFn(listPrivateCollections);
  const assign = useServerFn(assignCollectionReferences);
  const client = useQueryClient();
  const query = useQuery({ queryKey: privateCollectionsKey(userId, page), queryFn: () => load({ data: { page } }) });
  const mutation = useMutation({ mutationFn: assign, onSuccess: async () => {
    await client.invalidateQueries({ queryKey: ['collection-references', userId] });
    await client.invalidateQueries({ queryKey: ['imported-collection', userId] });
    await client.invalidateQueries({ queryKey: ['imported-collections', userId] });
    await client.invalidateQueries({ queryKey: ['collection-summaries', userId] });
    onAssigned();
  } });
  return <div className="harvester-actions">
    <label>Assign to collection<select aria-label="Assign to collection" value={collection} disabled={disabled || mutation.isPending} onChange={e => setCollection(e.target.value)}>
      <option value="">Choose collection</option>{query.data?.rows.map(row => <option key={row.id} value={row.id}>{row.title}</option>)}
    </select></label>
    <button type="button" className="primary-button" disabled={disabled || mutation.isPending || !ids.length || !collection} onClick={() => mutation.mutate({ data: { collection_id: collection, reference_ids: ids } })}>{mutation.isPending ? 'Assigning…' : 'Assign selected'}</button>
    <Link className="secondary-button" to="/archive" search={{ section: 'collections', page: 0 }}>Create collection</Link>
    {(page > 0 || (query.data?.count ?? 0) > 20) && <><button className="secondary-button" disabled={!page} onClick={() => { setPage(page - 1); setCollection(''); }}>Previous collections</button><button className="secondary-button" disabled={(page + 1) * 20 >= (query.data?.count ?? 0)} onClick={() => { setPage(page + 1); setCollection(''); }}>More collections</button></>}
    {query.isError && <p role="alert">Collections could not be loaded.</p>}
    {mutation.isError && <p role="alert">Assignment failed. Please retry.</p>}
    {mutation.isSuccess && <p role="status">References assigned. Original records are unchanged.</p>}
  </div>;
}

// ----- Library cards --------------------------------------------------------

function CollectionCard({ cover, eyebrow, title, detail, count, note, onOpen }: {
  cover: string | null;
  eyebrow: string;
  title: string;
  detail: string;
  count: number;
  note?: string;
  onOpen: () => void;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return <article className="harvester-reference">
    <button type="button" className="look-group-trigger" onClick={onOpen} aria-label={'Open ' + title}>
      <div className="harvester-preview">
        {cover && failedUrl !== cover
          ? <img src={cover} alt={title} loading="lazy" onError={() => setFailedUrl(cover)} />
          : <div className="image-pending"><ImageIcon size={26} /><span>{count > 0 ? 'Cover unavailable' : 'No images saved'}</span></div>}
      </div>
      <div className="harvester-reference-body">
        <div className="harvester-line"><span className="eyebrow">{eyebrow}</span><span className="harvester-status">{count} {count === 1 ? 'image' : 'images'}</span></div>
        <h3>{title}</h3>
        <p>{detail}</p>
        {note && <p>{note}</p>}
      </div>
    </button>
  </article>;
}

export function CollectionLibrary({ userId, collections, total, page, onPage, onOpen }: {
  userId: string;
  collections: ManualCollectionRow[];
  total: number;
  page: number;
  onPage: (next: number) => void;
  onOpen: (target: { kind: 'manual'; id: string } | { kind: 'imported'; summary: ImportedCollectionSummary }) => void;
}) {
  const loadSummaries = useServerFn(listCollectionSummaries);
  const loadImported = useServerFn(listImportedCollections);
  const ids = collections.map(row => row.id);
  const summaryQuery = useQuery({
    queryKey: ['collection-summaries', userId, ids],
    queryFn: () => loadSummaries({ data: { collection_ids: ids } }),
    enabled: ids.length > 0,
  });
  const importedQuery = useQuery({
    queryKey: ['imported-collections', userId],
    queryFn: () => loadImported({ data: {} }),
  });
  const summaryFor = (id: string) => summaryQuery.data?.summaries.find(item => item.collection_id === id);
  const importedSummaries = importedQuery.data?.summaries ?? [];

  return <>
    <div className="section-heading"><h2>Saved collections</h2><span>{total} total</span></div>
    {total === 0 && <p>No manually created collections yet.</p>}
    {summaryQuery.isError && <p role="alert">Saved collection previews could not be loaded.</p>}
    <div className="harvester-gallery">
      {collections.map(row => {
        const summary = summaryFor(row.id);
        return <CollectionCard key={row.id}
          cover={webLink(summary?.cover_preview_url ?? null)}
          eyebrow={row.house || 'HOUSE UNRECORDED'}
          title={row.title}
          detail={[row.season, row.year].filter(Boolean).join(' ')}
          count={summary?.count ?? 0}
          onOpen={() => onOpen({ kind: 'manual', id: row.id })} />;
      })}
    </div>
    {(page > 0 || total > 20) && <div className="private-pagination">
      <button className="secondary-button" disabled={page === 0} onClick={() => onPage(page - 1)}>Previous collections</button>
      <span>Page {page + 1}</span>
      <button className="secondary-button" disabled={(page + 1) * 20 >= total} onClick={() => onPage(page + 1)}>Next collections</button>
    </div>}

    <div className="section-heading"><h2>Imported collections</h2><span>{importedSummaries.length} not yet assigned</span></div>
    <p>References imported from a collection page that have not been added to a saved collection. They are grouped by their source URL, never by house and season alone.</p>
    {importedQuery.isPending && <p>Looking for imported collections…</p>}
    {importedQuery.isError && <p role="alert">Imported collections could not be loaded.</p>}
    {importedQuery.data?.truncated && <p className="harvester-notice">Only the most recent {importedQuery.data.scanned} imported references were scanned. Collections and counts may be incomplete.</p>}
    {!importedQuery.isPending && !importedQuery.isError && importedSummaries.length === 0 && <p>No unassigned Vogue collection imports were found.</p>}
    <div className="harvester-gallery">
      {importedSummaries.map(summary => <CollectionCard key={summary.key}
        cover={webLink(summary.coverPreviewUrl)}
        eyebrow={summary.house || 'HOUSE UNRECORDED'}
        title={summary.collection || summary.title || [summary.house, summary.season].filter(Boolean).join(' ') || 'Imported collection'}
        detail={[summary.season, summary.year].filter(Boolean).join(' ')}
        count={summary.imageCount}
        note="Not yet assigned"
        onOpen={() => onOpen({ kind: 'imported', summary })} />)}
    </div>
  </>;
}

// ----- References panel -----------------------------------------------------

function ReferencesPanel({ records, count, page, onPage, loading, error, onRetry, disabled, onRemove, heading, note, emptyText, children }: {
  records: ReferenceRecord[];
  count: number;
  page: number;
  onPage: (next: number) => void;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  disabled: boolean;
  onRemove?: (referenceId: string) => void;
  heading: string;
  note?: string;
  emptyText: string;
  children?: ReactNode;
}) {
  const [activeLook, setActiveLook] = useState<number | null>(null);
  useEffect(() => { setActiveLook(null); }, [page]);
  const groups = groupDocumentedLooks(records);
  const unnumbered = records.filter(record => documentedLook(record) === null);
  const activeIndex = activeLook === null ? -1 : groups.findIndex(group => group.look === activeLook);
  const activeGroup = activeIndex >= 0 ? groups[activeIndex] ?? null : null;

  return <section aria-label="Collection references">
    <div className="section-heading"><h2>{heading}</h2><span>{count} saved {count === 1 ? 'image' : 'images'}</span></div>
    {note && <p>{note}</p>}
    {children}
    {loading && <p>Loading references…</p>}
    {error && <p role="alert">References could not be loaded. <button type="button" onClick={onRetry}>Retry</button></p>}
    {!loading && !error && count === 0 && <p>{emptyText}</p>}
    <div className="harvester-gallery">
      {groups.map(group => <LookGroupCard key={group.look} group={group} disabled={disabled} onOpen={() => setActiveLook(group.look)} />)}
      {unnumbered.map(record => <ReferenceCard key={record.id} record={record}
        source={record.collection || 'Acquired reference'} disabled={disabled}
        {...(onRemove ? { onRemove: () => onRemove(record.id) } : {})} />)}
    </div>
    {(page > 0 || count > 50) && <div className="private-pagination">
      <button className="secondary-button" disabled={!page || loading} onClick={() => onPage(page - 1)}>Previous images</button>
      <span>Page {page + 1}</span>
      <button className="secondary-button" disabled={(page + 1) * 50 >= count || loading} onClick={() => onPage(page + 1)}>Next images</button>
    </div>}
    <LookViewer group={activeGroup} index={activeIndex} total={groups.length} disabled={disabled}
      onClose={() => setActiveLook(null)}
      onNavigate={index => { const next = groups[index]; if (next) setActiveLook(next.look); }}
      {...(onRemove ? { onRemove } : {})} />
  </section>;
}

function LookGroupCard({ group, disabled, onOpen }: { group: LookGroup; disabled: boolean; onOpen: () => void }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const record = group.records[0];
  if (!record) return null;
  const previewRecord = group.records.find(item => webLink(retainedPreview(item))) ?? record;
  const preview = webLink(retainedPreview(previewRecord));
  return <article className="harvester-reference look-group-card">
    <button type="button" className="look-group-trigger" disabled={disabled} onClick={onOpen} aria-label={'Open documented look ' + group.look}>
      <div className="harvester-preview">
        {preview && failedUrl !== preview ? <img src={preview} alt={previewRecord.title} loading="lazy" onError={() => setFailedUrl(preview)} /> : <div className="image-pending"><ImageIcon size={26} /><span>{record.asset_id ? 'Preview unavailable' : 'Link only'}</span>{record.asset_id && <small>Refresh to try again</small>}</div>}
      </div>
      <div className="harvester-reference-body">
        <div className="harvester-line"><span className="eyebrow">{record.collection || 'Acquired reference'}</span><span className="harvester-status">Look {group.look}</span></div>
        <h3>Look {group.look}</h3>
        <p>{group.records.length} {group.records.length === 1 ? 'photograph' : 'photographs'} · Open to study</p>
        <p>{[record.designer, record.fashion_house, record.season].filter(Boolean).join(' · ')}</p>
      </div>
    </button>
  </article>;
}

function LookViewer({ group, index, total, disabled, onClose, onNavigate, onRemove }: {
  group: LookGroup | null;
  index: number;
  total: number;
  disabled: boolean;
  onClose: () => void;
  onNavigate: (index: number) => void;
  onRemove?: (referenceId: string) => void;
}) {
  const enlargeRecord = group ? group.records.find(record => webLink(retainedPreview(record))) : undefined;
  const enlargeUrl = enlargeRecord ? webLink(retainedPreview(enlargeRecord)) : null;
  return <Dialog open={group !== null} onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="look-viewer-dialog">
      {group && <>
        <div className="look-viewer-heading">
          <div><div className="eyebrow">RUNWAY LOOK</div><DialogTitle>Look {group.look}</DialogTitle><DialogDescription>{group.records.length} {group.records.length === 1 ? 'photograph' : 'photographs'} · Source credits and original links stay with each photograph.</DialogDescription></div>
          <span className="harvester-status">{index + 1} of {total}</span>
        </div>
        <div className="look-viewer-nav" aria-label="Look navigation">
          <button type="button" className="secondary-button" disabled={disabled || index <= 0} onClick={() => onNavigate(index - 1)}><ChevronLeft size={15} />Previous look</button>
          <button type="button" className="secondary-button" disabled={disabled || index >= total - 1} onClick={() => onNavigate(index + 1)}>Next look<ChevronRight size={15} /></button>
        </div>
        {enlargeUrl && <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
          <img src={enlargeUrl} alt={'Look ' + group.look + ' enlarged'} style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain' }} />
        </div>}
        <div className="look-viewer-grid">{group.records.map(record => <ReferenceCard key={record.id} record={record} source={record.collection || 'Acquired reference'} disabled={disabled} {...(onRemove ? { onRemove: () => onRemove(record.id) } : {})} />)}</div>
      </>}
    </DialogContent>
  </Dialog>;
}

// ----- Galleries ------------------------------------------------------------

export function CollectionGallery({ collectionId, userId }: { collectionId: string; userId: string }) {
  const [page, setPage] = useState(0);
  const load = useServerFn(listCollectionReferences);
  const remove = useServerFn(removeCollectionReference);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['collection-references', userId, collectionId, page], queryFn: () => load({ data: { collection_id: collectionId, page } }) });
  const mutation = useMutation({ mutationFn: remove, onSuccess: async () => {
    await client.invalidateQueries({ queryKey: ['collection-references', userId, collectionId] });
    await client.invalidateQueries({ queryKey: ['collection-summaries', userId] });
    await client.invalidateQueries({ queryKey: ['imported-collections', userId] });
  } });
  const records = query.data?.records ?? [];
  return <ReferencesPanel
    heading="Collection references"
    note="Documented looks open a larger viewer. Unnumbered references stay below; removing an assignment keeps the original reference."
    records={records}
    count={query.data?.count ?? 0}
    page={page}
    onPage={setPage}
    loading={query.isPending}
    error={query.isError}
    onRetry={() => void query.refetch()}
    disabled={mutation.isPending}
    onRemove={referenceId => mutation.mutate({ data: { collection_id: collectionId, reference_id: referenceId } })}
    emptyText="No references assigned yet.">
    <Link className="secondary-button" to="/archive" search={{ section: 'references', page: 0 }}>Select acquired references</Link>
    {mutation.isError && <p role="alert">Removal failed. Please retry.</p>}
  </ReferencesPanel>;
}

export function ManualCollectionGallery({ collection, userId, onBack, onEdit }: {
  collection: ManualCollectionRow;
  userId: string;
  onBack: () => void;
  onEdit: () => void;
}) {
  const sourceUrl = webLink(collection.source_url);
  return <section aria-label="Saved collection">
    <div className="harvester-actions">
      <button type="button" className="secondary-button" onClick={onBack}><ChevronLeft size={15} />Back to library</button>
      <button type="button" className="secondary-button" onClick={onEdit}>Edit record & notes</button>
    </div>
    <div className="page-heading">
      <div>
        <div className="eyebrow">{collection.house || 'HOUSE UNRECORDED'} · {collection.rights}</div>
        <h1>{collection.title}</h1>
        <p>{[collection.season, collection.year, collection.category].filter(Boolean).join(' · ')}</p>
        {collection.attribution && <p><strong>Attribution:</strong> {collection.attribution}</p>}
      </div>
    </div>
    {sourceUrl && <a className="harvester-link" href={sourceUrl} target="_blank" rel="noopener noreferrer">Open source collection <ExternalLink size={12} /></a>}
    <CollectionGallery collectionId={collection.id} userId={userId} />
  </section>;
}

export function ImportedCollectionGallery({ collectionKey, summary, userId, onBack }: {
  collectionKey: string;
  summary: ImportedCollectionSummary;
  userId: string;
  onBack: () => void;
}) {
  const [page, setPage] = useState(0);
  const client = useQueryClient();
  const load = useServerFn(listImportedCollectionReferences);
  const query = useQuery({
    queryKey: ['imported-collection', userId, collectionKey, page],
    queryFn: () => load({ data: { key: collectionKey, page } }),
  });
  const records = (query.data?.records ?? []) as unknown as ReferenceRecord[];
  const count = query.data?.count ?? 0;
  const title = summary.collection || summary.title || [summary.house, summary.season].filter(Boolean).join(' ') || 'Imported collection';
  const sourceUrl = webLink(collectionKey);
  return <section aria-label="Imported collection">
    <div className="harvester-actions">
      <button type="button" className="secondary-button" onClick={onBack}><ChevronLeft size={15} />Back to library</button>
    </div>
    <div className="page-heading">
      <div>
        <div className="eyebrow">{summary.house || 'HOUSE UNRECORDED'} · IMPORTED, NOT YET ASSIGNED</div>
        <h1>{title}</h1>
        <p>{[summary.season, summary.year].filter(Boolean).join(' ')}</p>
        <p>These references were imported from one collection page. Assigning individual references moves them into a saved collection; anything unassigned stays here.</p>
      </div>
    </div>
    {sourceUrl && <a className="harvester-link" href={sourceUrl} target="_blank" rel="noopener noreferrer">Open source collection <ExternalLink size={12} /></a>}
    {query.data?.truncated && <p className="harvester-notice">Only the most recent imported references were scanned. Images and counts may be incomplete.</p>}
    <ReferencesPanel
      heading="Imported looks"
      records={records}
      count={count}
      page={page}
      onPage={setPage}
      loading={query.isPending}
      error={query.isError}
      onRetry={() => void query.refetch()}
      disabled={query.isFetching}
      emptyText="No unassigned references remain in this imported collection.">
      <AssignReferences ids={records.map(record => record.id)} userId={userId} disabled={query.isPending}
        onAssigned={() => {
          setPage(0);
          void client.invalidateQueries({ queryKey: ['imported-collections', userId] });
          void client.invalidateQueries({ queryKey: ['collection-summaries', userId] });
        }} />
    </ReferencesPanel>
  </section>;
}
