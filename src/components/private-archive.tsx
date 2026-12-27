import { useState } from 'react';
import { Link, getRouteApi, useNavigate } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQueryClient, useSuspenseQuery, queryOptions } from '@tanstack/react-query';
import { LockKeyhole, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { listPrivateCollections, savePrivateCollection } from '@/lib/private-archive.functions';
import { blankCollection, collectionInput, privateCollectionsKey, type CollectionInput, type PrivateArchiveSection } from '@/lib/private-archive';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { HarvesterWorkspace } from '@/components/harvester-workspace';
import { CollectionGallery } from '@/components/collection-library';
const api = getRouteApi('/_authenticated/archive');
const sections: { value: PrivateArchiveSection; label: string }[] = [
 { value: 'collections', label: 'Collections' }, { value: 'sources', label: 'Sources & imports' },
 { value: 'jobs', label: 'Job queue' }, { value: 'references', label: 'Acquired references' },
];
export function PrivateArchive() {
 const { section = 'collections' } = api.useSearch();
 const { user } = api.useRouteContext();
 const client = useQueryClient();
 const navigate = useNavigate();
 const [signOutError, setSignOutError] = useState('');
 async function signOut() {
  await client.cancelQueries(); client.clear();
  const { error } = await supabase.auth.signOut();
  if (error) { setSignOutError('Sign-out failed. Please try again.'); return; }
  await navigate({ to: '/auth', replace: true });
 }
 return <main className="private-page">
  <header className="private-top"><Link to="/">THE EYE / VESPRÉ</Link><button className="secondary-button" onClick={() => void signOut()}>Sign out</button></header>
  {signOutError && <p role="alert">{signOutError}</p>}
  <nav className="private-nav" aria-label="Private archive">
   {sections.map(item => <Link key={item.value} to="/archive" search={{ section: item.value, page: 0 }} className={section === item.value ? 'current' : ''} aria-current={section === item.value ? 'page' : undefined}>{item.label}</Link>)}
  </nav>
  {section === 'collections' ? <PrivateCollections /> : <HarvesterWorkspace key={user.id} section={section} userId={user.id} />}
 </main>;
}
function PrivateCollections() {
 const { page = 0 } = api.useSearch();
 const { user } = api.useRouteContext();
 const client = useQueryClient(); const navigate = useNavigate();
 const fetchRows = useServerFn(listPrivateCollections);
 const { data } = useSuspenseQuery(queryOptions({ queryKey: privateCollectionsKey(user.id, page), queryFn: () => fetchRows({ data: { page } }) }));
 const [open, setOpen] = useState(false); const [id, setId] = useState<string>();
 const [record, setRecord] = useState<CollectionInput>(blankCollection); const [looks, setLooks] = useState(''); const [error, setError] = useState('');
 const save = useServerFn(savePrivateCollection);
 const mutation = useMutation({ mutationFn: save, onSuccess: async () => { await client.invalidateQueries({ queryKey: ['private-collections', user.id] }); setOpen(false); }, onError: () => setError('Your collection could not be saved. Please try again.') });
 const field = (key: keyof CollectionInput, value: string) => setRecord(prev => ({ ...prev, [key]: key === 'year' ? Number(value) : value }));
 return <>
 <div className="page-heading"><div><div className="eyebrow">YOUR PRIVATE RESEARCH SPACE</div><h1>My archive</h1><p>Manual collection records, provenance and personal notes.</p></div><button className="primary-button" onClick={() => { setId(undefined); setRecord({ ...blankCollection }); setLooks(''); setError(''); setOpen(true); }}><Plus size={16} />Add collection</button></div>
 <div className="configuration-note"><LockKeyhole size={16} /><div><strong>Private to your account.</strong> These records are saved in Lovable Cloud, separate from the fictional demo. No profile data is collected by The Eye. Use Sources & imports for manual image acquisition. Boards and automated worker features are not yet available.</div></div>
 {error && !open && <p role="alert">{error}</p>}
 <div className="section-heading"><h2>Saved collections</h2><span>{data.count} total</span></div>
 {!data.count && <div className="empty-state"><h2>No collections yet</h2><p>Add your first collection with its source, credits and evidence. Images can follow later.</p></div>}
 <div className="private-records">{data.rows.map(row => <button className="private-record" key={row.id} onClick={() => { setId(row.id); setRecord({ ...row, rights: collectionInput.shape.rights.parse(row.rights) }); setLooks(row.looks.join('\n')); setError(''); setOpen(true); }}><span className="eyebrow">{row.house || 'HOUSE UNRECORDED'} / {row.rights}</span><h2>{row.title}</h2><p>{row.season} {row.year} · {row.looks.length} looks</p><span>Edit record & notes →</span></button>)}</div>
 <div className="private-pagination"><button className="secondary-button" disabled={page === 0} onClick={() => void navigate({ to: '/archive', search: { page: page - 1 } })}>Previous</button><span>Page {page + 1}</span><button className="secondary-button" disabled={(page + 1) * 20 >= data.count} onClick={() => void navigate({ to: '/archive', search: { page: page + 1 } })}>Next</button></div>
 <Dialog open={open} onOpenChange={v => { if (!mutation.isPending) setOpen(v); }}><DialogContent className="archive-dialog"><DialogTitle>{id ? 'Edit collection' : 'Add collection'}</DialogTitle><DialogDescription>Record only what you can support. Unknown details may stay blank; no automated analysis is performed.</DialogDescription>
 {id && <CollectionGallery key={id} collectionId={id} userId={user.id} />}
 <form className="archive-form" onSubmit={e => { e.preventDefault(); const parsed = collectionInput.safeParse({ ...record, looks: looks.split('\n').map(v => v.trim()).filter(Boolean) }); if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check your record.'); return; } setError(''); mutation.mutate({ data: { ...(id ? { id } : {}), record: parsed.data } }); }}>
 {([['title','Collection title'],['house','House / designer'],['season','Season'],['year','Year'],['category','Category'],['source_url','Source URL'],['attribution','Attribution / credits']] as const).map(([key,label]) => <label key={key}>{label}<input required={key === 'title' || key === 'year'} type={key === 'year' ? 'number' : key === 'source_url' ? 'url' : 'text'} value={record[key]} onChange={e => field(key, e.target.value)} /></label>)}
 <label>Rights status<Select value={record.rights} onValueChange={v => setRecord(prev => ({ ...prev, rights: collectionInput.shape.rights.parse(v) }))}><SelectTrigger aria-label="Rights status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="unconfirmed">Unconfirmed</SelectItem><SelectItem value="restricted">Restricted — link only</SelectItem><SelectItem value="authorized">Authorized</SelectItem></SelectContent></Select></label>
 <label>Ordered looks — one per line<textarea value={looks} onChange={e => setLooks(e.target.value)} rows={3} /></label>
 <label>Evidence & uncertainty<textarea value={record.evidence} onChange={e => field('evidence', e.target.value)} rows={3} /></label>
 <label>Personal notes<textarea value={record.notes} onChange={e => field('notes', e.target.value)} rows={4} /></label>
 {error && <p role="alert">{error}</p>}<button className="primary-button" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Save collection'}</button>
 </form></DialogContent></Dialog></>;
}
