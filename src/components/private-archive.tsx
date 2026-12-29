import { lazy, Suspense, useState } from "react";
import { Link, getRouteApi, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient, useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { ArrowDownToLine, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { listPrivateCollections, savePrivateCollection } from "@/lib/private-archive.functions";
import {
  blankCollection,
  collectionInput,
  privateCollectionsKey,
  type CollectionInput,
  type PrivateArchiveSection,
} from "@/lib/private-archive";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { HarvesterWorkspace } from "@/components/harvester-workspace";
import {
  CollectionLibrary,
  ImportedCollectionGallery,
  ManualCollectionGallery,
  type ImportedCollectionSummary,
} from "@/components/collection-library";
import { FootwearGlossary } from "@/components/footwear-glossary";

const FootwearAtlas = lazy(() => import("@/components/footwear-atlas"));
const DressAtlas = lazy(() => import("@/components/dress-atlas"));
const PieceLibrary = lazy(() => import("@/components/piece-library"));
const api = getRouteApi("/_authenticated/archive");
const navigation: { title: string; items: { value: PrivateArchiveSection; label: string }[] }[] = [
  { title: "Archive", items: [
    { value: "overview", label: "Overview" },
    { value: "collections", label: "Collections" },
    { value: "references", label: "Acquired references" },
    { value: "pieces", label: "Pieces" },
  ] },
  { title: "Study", items: [
    { value: "dresses", label: "Dress plates" },
    { value: "footwear", label: "Footwear plates" },
    { value: "glossary", label: "Footwear glossary" },
  ] },
  { title: "Harvester", items: [
    { value: "sources", label: "Sources & imports" },
    { value: "jobs", label: "Job queue" },
  ] },
];

type LibraryView =
  | { kind: "library" }
  | { kind: "manual"; id: string }
  | { kind: "imported"; summary: ImportedCollectionSummary };

export function PrivateArchive() {
  const { section = "collections", plate: apiPlate = "index" } = api.useSearch();
  const { user } = api.useRouteContext();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [signOutError, setSignOutError] = useState("");
  async function signOut() {
    await client.cancelQueries();
    client.clear();
    const { error } = await supabase.auth.signOut();
    if (error) {
      setSignOutError("Sign-out failed. Please try again.");
      return;
    }
    await navigate({ to: "/auth", replace: true });
  }
  return (
    <main className="private-page">
      <header className="private-top">
        <Link to="/archive" search={{ section: "overview", page: 0 }}>
          THE EYE / VESPRÉ
        </Link>
        <button className="secondary-button" onClick={() => void signOut()}>
          Sign out
        </button>
      </header>
      {signOutError && <p role="alert">{signOutError}</p>}
      <nav className="private-nav" aria-label="Private archive">
        {navigation.map(group => (
          <div className="eye-nav-group" key={group.title} role="group" aria-label={group.title}>
            <span className="eyebrow">{group.title}</span>
            {group.items.map(item => (
              <Link key={item.value} to="/archive" search={{ section: item.value, page: 0 }}
                className={section === item.value ? "current" : ""}
                aria-current={section === item.value ? "page" : undefined}>
                {item.label}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      {section === "overview" || section === "collections" ? (
        <PrivateCollections key={user.id + section} overview={section === "overview"} />
      ) : section === "pieces" ? (
        <Suspense fallback={<p role="status">Opening pieces…</p>}>
          <PieceLibrary key={user.id} userId={user.id} />
        </Suspense>
      ) : section === "footwear" ? (
        <Suspense fallback={<p role="status">Opening footwear plates…</p>}>
          <FootwearAtlas key={user.id} />
        </Suspense>
      ) : section === "glossary" ? (
        <FootwearGlossary key={user.id} />
      ) : section === "dresses" ? (
        <Suspense fallback={<p role="status">Opening dress plates…</p>}>
          <DressAtlas key={user.id + apiPlate} />
        </Suspense>
      ) : (
        <HarvesterWorkspace key={user.id} section={section} userId={user.id} />
      )}
    </main>
  );
}

function PrivateCollections({ overview }: { overview: boolean }) {
  const { page: requestedPage = 0 } = api.useSearch();
  const page = overview ? 0 : requestedPage;
  const { user } = api.useRouteContext();
  const client = useQueryClient(); const navigate = useNavigate();
  const fetchRows = useServerFn(listPrivateCollections);
  const { data } = useSuspenseQuery(queryOptions({ queryKey: privateCollectionsKey(user.id, page), queryFn: () => fetchRows({ data: { page } }) }));
  const [open, setOpen] = useState(false); const [id, setId] = useState<string>();
  const [record, setRecord] = useState<CollectionInput>(blankCollection); const [looks, setLooks] = useState(''); const [error, setError] = useState('');
  const [view, setView] = useState<LibraryView>({ kind: 'library' });
  const save = useServerFn(savePrivateCollection);
  const mutation = useMutation({ mutationFn: save, onSuccess: async () => { await client.invalidateQueries({ queryKey: ['private-collections', user.id] }); setOpen(false); }, onError: () => setError('Your collection could not be saved. Please try again.') });
  const field = (key: keyof CollectionInput, value: string) => setRecord(prev => ({ ...prev, [key]: key === 'year' ? Number(value) : value }));

  const openEdit = (row: typeof data.rows[number]) => {
    setId(row.id);
    setRecord({ ...row, rights: collectionInput.shape.rights.parse(row.rights) });
    setLooks(row.looks.join('\n'));
    setError('');
    setOpen(true);
  };
  const openAdd = () => {
    setId(undefined);
    setRecord({ ...blankCollection });
    setLooks('');
    setError('');
    setOpen(true);
  };

  const collectionForm = <Dialog open={open} onOpenChange={v => { if (!mutation.isPending) setOpen(v); }}>
    <DialogContent className="archive-dialog">
      <DialogTitle>{id ? 'Edit collection' : 'Add collection'}</DialogTitle>
      <DialogDescription>Record only what you can support. Unknown details may stay blank; no automated analysis is performed.</DialogDescription>
      <form className="archive-form" onSubmit={e => {
        e.preventDefault();
        const parsed = collectionInput.safeParse({ ...record, looks: looks.split('\n').map(v => v.trim()).filter(Boolean) });
        if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check your record.'); return; }
        setError('');
        mutation.mutate({ data: { ...(id ? { id } : {}), record: parsed.data } });
      }}>
        {([['title','Collection title'],['house','House / designer'],['season','Season'],['year','Year'],['category','Category'],['source_url','Source URL'],['attribution','Attribution / credits']] as const).map(([key,label]) => <label key={key}>{label}<input required={key === 'title' || key === 'year'} type={key === 'year' ? 'number' : key === 'source_url' ? 'url' : 'text'} value={record[key]} onChange={e => field(key, e.target.value)} /></label>)}
        <label>Rights status<Select value={record.rights} onValueChange={v => setRecord(prev => ({ ...prev, rights: collectionInput.shape.rights.parse(v) }))}><SelectTrigger aria-label="Rights status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="unconfirmed">Unconfirmed</SelectItem><SelectItem value="restricted">Restricted — link only</SelectItem><SelectItem value="authorized">Authorized</SelectItem></SelectContent></Select></label>
        <label>Ordered looks — one per line<textarea value={looks} onChange={e => setLooks(e.target.value)} rows={3} /></label>
        <label>Evidence & uncertainty<textarea value={record.evidence} onChange={e => field('evidence', e.target.value)} rows={3} /></label>
        <label>Personal notes<textarea value={record.notes} onChange={e => field('notes', e.target.value)} rows={4} /></label>
        {error && <p role="alert">{error}</p>}<button className="primary-button" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Save collection'}</button>
      </form>
    </DialogContent>
  </Dialog>;

  // Manual collection gallery view
  if (view.kind === "manual") {
    const viewingManual = data.rows.find((row) => row.id === view.id);
    if (viewingManual) {
      return (
        <>
          <ManualCollectionGallery
            collection={viewingManual}
            userId={user.id}
            backLabel={overview ? "Back to overview" : "Back to library"}
            onBack={() => setView({ kind: "library" })}
            onEdit={() => openEdit(viewingManual)}
          />
          {collectionForm}
        </>
      );
    }
  }

  // Imported (unassigned) collection gallery view
  if (view.kind === "imported") {
    return (
      <ImportedCollectionGallery
        collectionKey={view.summary.key}
        summary={view.summary}
        userId={user.id}
        backLabel={overview ? "Back to overview" : "Back to library"}
        onBack={() => setView({ kind: "library" })}
      />
    );
  }

  // Collection library view
  return (
    <>
      <div className="page-heading library-heading">
        <h1>{overview ? "Overview" : "Collections"}</h1>
        <div className="harvester-actions">
          {!overview && (
            <button className="secondary-button" onClick={openAdd}>
              <Plus size={16} />
              Add collection
            </button>
          )}
          <Link className="primary-button" to="/archive" search={{ section: "sources", page: 0 }}>
            <ArrowDownToLine size={16} />
            Import collection
          </Link>
        </div>
      </div>
      {error && !open && <p role="alert">{error}</p>}
      <CollectionLibrary
        overview={overview}
        userId={user.id}
        collections={data.rows}
        total={data.count}
        page={page}
        onPage={(next) =>
          void navigate({ to: "/archive", search: { section: "collections", page: next } })
        }
        onOpen={(target) => {
          if (target.kind === "manual") setView({ kind: "manual", id: target.id });
          else setView({ kind: "imported", summary: target.summary });
        }}
      />
      {collectionForm}
    </>
  );
}
