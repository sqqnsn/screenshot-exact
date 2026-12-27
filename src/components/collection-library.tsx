import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listPrivateCollections } from '@/lib/private-archive.functions';
import { assignCollectionReferences, listCollectionReferences, removeCollectionReference } from '@/lib/library.functions';
import { privateCollectionsKey } from '@/lib/private-archive';
import { ReferenceCard } from '@/components/harvester-workspace';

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
  const load = useServerFn(listCollectionReferences);
  const remove = useServerFn(removeCollectionReference);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['collection-references', userId, collectionId, page], queryFn: () => load({ data: { collection_id: collectionId, page } }) });
  const mutation = useMutation({ mutationFn: remove, onSuccess: async () => {
    await client.invalidateQueries({ queryKey: ['collection-references', userId, collectionId] });
  } });
  return <section aria-label="Collection references">
    <div className="section-heading"><h2>Collection references</h2><span>{query.data?.count ?? 0} assigned</span></div>
    <p>Documented look numbers first. Removing an assignment keeps the original reference.</p>
    <Link className="secondary-button" to="/archive" search={{ section: 'references', page: 0 }}>Select acquired references</Link>
    {query.isPending && <p>Loading references…</p>}
    {query.isError && <p role="alert">References could not be loaded. <button type="button" onClick={() => void query.refetch()}>Retry</button></p>}
    {mutation.isError && <p role="alert">Removal failed. Please retry.</p>}
    {query.data?.count === 0 && <p>No references assigned yet.</p>}
    <div className="harvester-gallery">{query.data?.records.map(record => <ReferenceCard key={record.id} record={record} source={record.collection || 'Acquired reference'} disabled={mutation.isPending} onRemove={() => mutation.mutate({ data: { collection_id: collectionId, reference_id: record.id } })} />)}</div>
    {(page > 0 || (query.data?.count ?? 0) > 50) && <div className="private-pagination"><button className="secondary-button" disabled={!page} onClick={() => setPage(page - 1)}>Previous references</button><span>Page {page + 1}</span><button className="secondary-button" disabled={(page + 1) * 50 >= (query.data?.count ?? 0)} onClick={() => setPage(page + 1)}>Next references</button></div>}
  </section>;
}