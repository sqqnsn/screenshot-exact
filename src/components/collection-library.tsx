import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listPrivateCollections } from '@/lib/private-archive.functions';
import { assignCollectionReferences, listCollectionReferences, removeCollectionReference } from '@/lib/library.functions';
import { privateCollectionsKey } from '@/lib/private-archive';
import { ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ReferenceCard } from '@/components/harvester-workspace';
import { documentedLook, groupDocumentedLooks, retainedPreview } from '@/lib/library';
import { webLink } from '@/lib/harvester/manual-runner';

type CollectionRecord = Awaited<ReturnType<typeof listCollectionReferences>>['records'][number];
type LookGroup = { look: number; records: CollectionRecord[] };

export function AssignReferences({ ids, userId, disabled, onAssigned }: { ids: string[]; userId: string; disabled: boolean; onAssigned: () => void }) {
  const [page, setPage] = useState(0);
  const [collection, setCollection] = useState('');
  const load = useServerFn(listPrivateCollections);
  const assign = useServerFn(assignCollectionReferences);
  const client = useQueryClient();
  const query = useQuery({ queryKey: privateCollectionsKey(userId, page), queryFn: () => load({ data: { page } }) });
  const mutation = useMutation({ mutationFn: assign, onSuccess: async () => {
    await client.invalidateQueries({ queryKey: ['collection-references', userId] });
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

export function CollectionGallery({ collectionId, userId }: { collectionId: string; userId: string }) {
  const [page, setPage] = useState(0);
  const [activeLook, setActiveLook] = useState<number | null>(null);
  const load = useServerFn(listCollectionReferences);
  const remove = useServerFn(removeCollectionReference);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['collection-references', userId, collectionId, page], queryFn: () => load({ data: { collection_id: collectionId, page } }) });
  const mutation = useMutation({ mutationFn: remove, onSuccess: async () => {
    await client.invalidateQueries({ queryKey: ['collection-references', userId, collectionId] });
  } });
  const records = query.data?.records ?? [];
  const groups = groupDocumentedLooks(records);
  const unnumbered = records.filter(record => documentedLook(record) === null);
  const activeIndex = activeLook === null ? -1 : groups.findIndex(group => group.look === activeLook);
  const activeGroup = activeIndex >= 0 ? groups[activeIndex] ?? null : null;
  const removeReference = (referenceId: string) => mutation.mutate({ data: { collection_id: collectionId, reference_id: referenceId } });
  const changePage = (next: number) => { setPage(next); setActiveLook(null); };
  return <section aria-label="Collection references">
    <div className="section-heading"><h2>Collection references</h2><span>{query.data?.count ?? 0} assigned</span></div>
    <p>Documented looks open a larger viewer. Unnumbered references stay below; removing an assignment keeps the original reference.</p>
    <Link className="secondary-button" to="/archive" search={{ section: 'references', page: 0 }}>Select acquired references</Link>
    {query.isPending && <p>Loading references…</p>}
    {query.isError && <p role="alert">References could not be loaded. <button type="button" onClick={() => void query.refetch()}>Retry</button></p>}
    {mutation.isError && <p role="alert">Removal failed. Please retry.</p>}
    {query.data?.count === 0 && <p>No references assigned yet.</p>}
    <div className="harvester-gallery">
      {groups.map(group => <LookGroupCard key={group.look} group={group} disabled={mutation.isPending} onOpen={() => setActiveLook(group.look)} />)}
      {unnumbered.map(record => <ReferenceCard key={record.id} record={record} source={record.collection || 'Acquired reference'} disabled={mutation.isPending} onRemove={() => removeReference(record.id)} />)}
    </div>
    {(page > 0 || (query.data?.count ?? 0) > 50) && <div className="private-pagination"><button className="secondary-button" disabled={!page} onClick={() => changePage(page - 1)}>Previous references</button><span>Page {page + 1}</span><button className="secondary-button" disabled={(page + 1) * 50 >= (query.data?.count ?? 0)} onClick={() => changePage(page + 1)}>Next references</button></div>}
    <LookViewer group={activeGroup} index={activeIndex} total={groups.length} disabled={mutation.isPending} onClose={() => setActiveLook(null)} onNavigate={index => { const next = groups[index]; if (next) setActiveLook(next.look); }} onRemove={removeReference} />
  </section>;
}

function LookGroupCard({ group, disabled, onOpen }: { group: LookGroup; disabled: boolean; onOpen: () => void }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const record = group.records[0];
  if (!record) return null;
  const preview = webLink(retainedPreview(record));
  return <article className="harvester-reference look-group-card">
    <button type="button" className="look-group-trigger" disabled={disabled} onClick={onOpen} aria-label={'Open documented look ' + group.look}>
      <div className="harvester-preview">
        {preview && failedUrl !== preview ? <img src={preview} alt={record.title} loading="lazy" onError={() => setFailedUrl(preview)} /> : <div className="image-pending"><ImageIcon size={26} /><span>{record.asset_id ? 'Preview unavailable' : 'Link only'}</span>{record.asset_id && <small>Refresh to try again</small>}</div>}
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
  onRemove: (referenceId: string) => void;
}) {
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
        <div className="look-viewer-grid">{group.records.map(record => <ReferenceCard key={record.id} record={record} source={record.collection || 'Acquired reference'} disabled={disabled} onRemove={() => onRemove(record.id)} />)}</div>
      </>}
    </DialogContent>
  </Dialog>;
}
