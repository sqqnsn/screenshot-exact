import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GroupPick, SelectionBar, SummaryExport, useSelection, type Selection } from "./selection";
import { newestFirst, recentActivity } from "@/lib/archive-overview";
import { getArchiveActivity, listPrivateCollections } from "@/lib/private-archive.functions";
import {
  assignCollectionReferences,
  listCollectionReferences,
  listCollectionSummaries,
  listImportedCollectionReferences,
  listImportedCollections,
  removeCollectionReference,
} from "@/lib/library.functions";
import { privateCollectionsKey } from "@/lib/private-archive";
import {
  ArrowRight,
  Search,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ReferenceExport } from "@/components/reference-export";
import { ResearchReview } from "@/components/research-review";
import { FillCollectionInfo } from "@/components/fill-collection-info";
import { referenceModel } from "@/lib/collection-fill";
import { sourceSlide } from "@/lib/harvester/extraction-report";
import { ExtractionReport } from "./extraction-report";
import { PieceButton } from "@/components/piece-button";
import { sameLook, sourceMetadata } from "@/lib/pieces";
import { ReferenceCard } from "@/components/harvester-workspace";
import { FirstViewPhotoLinks } from "@/components/firstview-photo-links";
import { documentedLook, groupDocumentedLooks, loadAllReferencePages, retainedPreview } from "@/lib/library";
import { webLink } from "@/lib/harvester/manual-runner";

type ReferenceRecord = Parameters<typeof ReferenceCard>[0]["record"];
type LookGroup = { look: number; records: ReferenceRecord[] };
export type ImportedCollectionSummary = Awaited<
  ReturnType<typeof listImportedCollections>
>["summaries"][number];
type ManualCollectionRow = Awaited<ReturnType<typeof listPrivateCollections>>["rows"][number];

export function AssignReferences({ ids, userId, disabled, onAssigned }: { ids: string[]; userId: string; disabled: boolean; onAssigned: () => void }) {
  const [page, setPage] = useState(0);
  const [collection, setCollection] = useState('');
  const [open, setOpen] = useState(false);
  const load = useServerFn(listPrivateCollections);
  const assign = useServerFn(assignCollectionReferences);
  const client = useQueryClient();
  const query = useQuery({
    queryKey: privateCollectionsKey(userId, page), queryFn: () => load({ data: { page } }), enabled: open,
  });
  const mutation = useMutation({ mutationFn: assign, onSuccess: async () => {
    await Promise.all(['collection-references', 'imported-collection', 'imported-collections', 'collection-summaries']
      .map(key => client.invalidateQueries({ queryKey: [key, userId] })));
    setOpen(false);
    onAssigned();
  } });
  const blocked = disabled || mutation.isPending || !ids.length || ids.length > 50;
  const validTarget = query.data?.rows.some(row => row.id === collection);
  return <Dialog open={open} onOpenChange={next => {
    if (mutation.isPending) return;
    if (next) { setPage(0); setCollection(''); mutation.reset(); }
    setOpen(next);
  }}>
    <DialogTrigger asChild>
      <button type="button" className="secondary-button" disabled={blocked}>Assign selected</button>
    </DialogTrigger>
    <DialogContent className="archive-dialog">
      <DialogTitle>Assign to collection</DialogTitle>
      <DialogDescription>
        Add {ids.length} selected {ids.length === 1 ? 'reference' : 'references'} to a saved collection. Originals stay in the archive.
      </DialogDescription>
      {query.isPending ? <p role="status">Loading collections…</p> : query.isError
        ? <p role="alert">Could not load collections. <button type="button" onClick={() => void query.refetch()}>Retry</button></p>
        : !query.data.count
          ? <Link className="secondary-button" to="/archive" search={{ section: 'collections', page: 0 }}>Create a collection first</Link>
          : <div className="archive-form">
            <label>Saved collection
              <select value={validTarget ? collection : ''} disabled={blocked} onChange={e => setCollection(e.target.value)}>
                <option value="">Choose collection</option>
                {query.data.rows.map(row => <option key={row.id} value={row.id}>{row.title} · {row.year}</option>)}
              </select>
            </label>
            {(page > 0 || query.data.count > 20) && <div className="harvester-actions">
              <button type="button" className="secondary-button" disabled={blocked || !page}
                onClick={() => { setPage(page - 1); setCollection(''); }}>Previous collections</button>
              <button type="button" className="secondary-button" disabled={blocked || (page + 1) * 20 >= query.data.count}
                onClick={() => { setPage(page + 1); setCollection(''); }}>More collections</button>
            </div>}
            {mutation.isError && <p role="alert">Assignment failed. Please retry.</p>}
            <button type="button" className="primary-button" disabled={blocked || !validTarget}
              onClick={() => mutation.mutate({ data: { collection_id: collection, reference_ids: ids } })}>
              {mutation.isPending ? 'Assigning…' : 'Add to collection'}
            </button>
          </div>}
    </DialogContent>
  </Dialog>;
}

// ----- Library cards --------------------------------------------------------

function importedTitle(summary: ImportedCollectionSummary) {
  return (
    summary.collection ||
    summary.title ||
    [summary.house, summary.season].filter(Boolean).join(" ") ||
    "Imported collection"
  );
}

function importedSeason(summary: ImportedCollectionSummary) {
  const { season, year } = summary;
  return year && !season.includes(String(year)) ? [season, year].filter(Boolean).join(" ") : season;
}

function CollectionCard({
  selection,
  entryId,
  cover,
  eyebrow,
  title,
  detail,
  count,
  note,
  onOpen,
}: {
  selection: Selection;
  entryId: string;
  cover: string | null;
  eyebrow: string;
  title: string;
  detail: string;
  count: number | null;
  note?: string;
  onOpen: () => void;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return (
    <article className="harvester-reference eye-selectable" data-selected={selection.has(entryId)}>
      <GroupPick selection={selection} ids={[entryId]} label={"Select " + title} overlay />
      <button
        type="button"
        className="look-group-trigger"
        onClick={onOpen}
        aria-label={"Open " + title}
      >
        <div className="harvester-preview">
          {cover && failedUrl !== cover ? (
            <img src={cover} alt={title} loading="lazy" onError={() => setFailedUrl(cover)} />
          ) : (
            <div className="image-pending">
              <ImageIcon size={26} />
              <span>{count === 0 ? "No references" : "Cover unavailable"}</span>
            </div>
          )}
        </div>
        <div className="harvester-reference-body">
          <div className="harvester-line">
            <span className="eyebrow">{eyebrow}</span>
            {count !== null && (
              <span className="harvester-status">
                {count} {count === 1 ? "reference" : "references"}
              </span>
            )}
          </div>
          <h3>{title}</h3>
          <p>{detail}</p>
          {note && <p>{note}</p>}
        </div>
      </button>
    </article>
  );
}

export function CollectionLibrary({
  overview,
  userId,
  collections,
  total,
  page,
  onPage,
  onOpen,
}: {
  userId: string;
  overview: boolean;
  collections: ManualCollectionRow[];
  total: number;
  page: number;
  onPage: (next: number) => void;
  onOpen: (
    target:
      { kind: "manual"; id: string } | { kind: "imported"; summary: ImportedCollectionSummary },
  ) => void;
}) {
  const [filter, setFilter] = useState("");
  const loadSummaries = useServerFn(listCollectionSummaries);
  const loadImported = useServerFn(listImportedCollections);
  const loadActivity = useServerFn(getArchiveActivity);
  const importedQuery = useQuery({
    queryKey: ["imported-collections", userId],
    queryFn: () => loadImported({ data: {} }),
    refetchInterval: 240_000,
  });
  const activity = useQuery({
    queryKey: ["archive-activity", userId],
    queryFn: () => loadActivity(),
    enabled: overview,
  });
  const imports = importedQuery.data?.summaries ?? [];
  const manual = collections.map((row) => ({
    id: row.id,
    title: row.title,
    at: row.created_at,
    house: row.house,
    detail: [row.season, row.year, row.category].filter(Boolean).join(" · "),
    target: { kind: "manual" as const, id: row.id },
  }));
  const imported = imports.map((summary) => ({
    id: summary.key,
    at: summary.importedAt,
    sourceId: summary.latestSourceId,
    title: importedTitle(summary),
    house: summary.house,
    detail: importedSeason(summary),
    target: { kind: "imported" as const, summary },
  }));
  const entries = [...imported, ...manual];
  type Entry = (typeof entries)[number];
  const recent = newestFirst(entries, 4);
  const ids = (overview ? recent : manual)
    .filter((item) => item.target.kind === "manual")
    .map((item) => item.id);
  const summaryQuery = useQuery({
    queryKey: ["collection-summaries", userId, ids],
    queryFn: () => loadSummaries({ data: { collection_ids: ids } }),
    enabled: ids.length > 0,
    refetchInterval: 240_000,
  });

  const q = filter.trim().toLowerCase();
  const matches = (entry: Entry) =>
    [entry.title, entry.house, entry.detail].join(" ").toLowerCase().includes(q);
  const filteredImports = imported.filter(matches);
  const filteredManual = manual.filter(matches);
  const listed = overview ? recent : [...filteredImports, ...filteredManual];
  const selection = useSelection(listed.map(entry => entry.id), JSON.stringify([userId, overview, page, q]));
  const toolbar = <SelectionBar selection={selection} noun="collections">
    <SummaryExport section="collections" rows={listed.filter(entry => selection.has(entry.id)).map(entry => ({
      title: entry.title, group: entry.house, detail: entry.detail, status: entry.target.kind,
    }))} />
  </SelectionBar>;
  const events = overview ? recentActivity(entries, activity.data?.jobs ?? []) : [];
  const eventKey = (event: (typeof events)[number]) => event.kind + event.id;
  const activitySelection = useSelection(events.map(eventKey), userId);
  function card(entry: Entry) {
    if (!selection.shows(entry.id)) return null;
    const target = entry.target;
    const group = target.kind === "imported" ? target.summary : null;
    const saved = summaryQuery.data?.summaries.find((item) => item.collection_id === entry.id);
    const count = group?.referenceCount ?? saved?.count ?? null;
    const note =
      group && group.imageCount < group.referenceCount
        ? `${group.imageCount} saved as images · ${group.referenceCount - group.imageCount} link only`
        : undefined;
    return (
      <CollectionCard
        key={entry.id}
        entryId={entry.id}
        selection={selection}
        cover={webLink(group?.coverPreviewUrl ?? saved?.cover_preview_url)}
        eyebrow={entry.house || (group ? "Imported collection" : "Saved collection")}
        title={entry.title}
        detail={entry.detail}
        count={count}
        {...(note ? { note } : {})}
        onOpen={() => onOpen(target)}
      />
    );
  }
  const feedback = (
    <>
      {importedQuery.isPending && <p role="status">Loading imported collections…</p>}
      {importedQuery.isError && (
        <p role="alert">
          Imported collections could not be refreshed.{" "}
          <button className="secondary-button" onClick={() => void importedQuery.refetch()}>
            Retry
          </button>
        </p>
      )}
      {summaryQuery.isError && (
        <p role="alert">
          Saved collection previews could not be loaded.{" "}
          <button className="secondary-button" onClick={() => void summaryQuery.refetch()}>
            Retry
          </button>
        </p>
      )}
      {importedQuery.data?.truncated && (
        <p className="harvester-notice">
          Only the latest {importedQuery.data.scanned} Vogue references were checked. Imported
          groups and their counts may be incomplete.
        </p>
      )}
    </>
  );
  const empty = !total && importedQuery.isSuccess && !imports.length;
  const emptyMessage = (
    <div className="empty-state">
      <h2>No collections yet</h2>
      <p>Import a runway collection or add a record by hand.</p>
    </div>
  );

  if (overview) {
    const stats = [
      {
        label: "Imported collections",
        value: importedQuery.data?.summaries.length,
        section: "collections",
      },
      { label: "Manual collections", value: total, section: "collections" },
      { label: "References", value: activity.data?.references, section: "references" },
      { label: "With saved images", value: activity.data?.withImages, section: "references" },
    ] as const;
    return (
      <>
        <div className="archive-stats">
          {stats.map((stat) => (
            <div key={stat.label}>
              <Link to="/archive" search={{ section: stat.section, page: 0 }}>
                <span>{stat.value?.toLocaleString() ?? "—"}</span>
                <p>{stat.label}</p>
              </Link>
            </div>
          ))}
        </div>
        <div className="overview-panels">
          <section>
            <div className="section-heading">
              <h2>Recent collections</h2>
              <Link to="/archive" search={{ section: "collections", page: 0 }}>
                Browse all <ArrowRight size={15} />
              </Link>
            </div>
            {feedback}
            {toolbar}
            {empty ? emptyMessage : <div className="harvester-gallery">{recent.map(card)}</div>}
          </section>
          <section>
            <div className="section-heading">
              <h2>Recent activity</h2>
              <Link to="/archive" search={{ section: "jobs", page: 0 }}>
                Job queue <ArrowRight size={15} />
              </Link>
            </div>
            {activity.isPending && <p role="status">Loading activity…</p>}
            {activity.isError && (
              <p role="alert">
                Activity and totals could not be refreshed.{" "}
                <button className="secondary-button" onClick={() => void activity.refetch()}>
                  Retry
                </button>
              </p>
            )}
            {activity.isSuccess && empty && !events.length && <p>No activity yet.</p>}
            <SelectionBar selection={activitySelection} noun="activity entries">
              <SummaryExport section="activity" rows={events.filter(event => activitySelection.has(eventKey(event))).map(event => ({
                title: event.title, group: event.kind, detail: event.detail, status: event.at,
              }))} />
            </SelectionBar>
            <ol className="archive-activity">
              {events.filter(event => activitySelection.shows(eventKey(event))).map((event) => {
                const body = (
                  <>
                    <strong>{event.title}</strong>
                    <span>{event.detail}</span>
                    <time dateTime={event.at}>
                      {new Date(event.at).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </time>
                  </>
                );
                return (
                  <li className="eye-selectable eye-choice-row" key={eventKey(event)} data-selected={activitySelection.has(eventKey(event))}>
                    <GroupPick selection={activitySelection} ids={[eventKey(event)]} label={"Select activity for " + event.title} />
                    {event.kind === "job" ? (
                      <Link to="/archive" search={{ section: "jobs", page: 0 }}>
                        {body}
                      </Link>
                    ) : (
                      <button type="button" onClick={() => onOpen(event.entry.target)}>
                        {body}
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </>
    );
  }

  return (
    <>
      {!empty && (
        <div className="search-bar library-search">
          <Search size={18} />
          <input
            type="search"
            aria-label="Search collections"
            placeholder="Search by house, collection, season or year"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
      )}
      {total > 20 && (
        <p className="harvester-notice">
          Search includes imports and the current page of manual collections.
        </p>
      )}
      {feedback}
      {toolbar}
      {empty && emptyMessage}
      {filteredImports.some(entry => selection.shows(entry.id)) && (
        <section className="library-group">
          <div className="section-heading">
            <h2>Imported collections</h2>
            <span>{filteredImports.length} unassigned</span>
          </div>
          <div className="harvester-gallery">{filteredImports.map(card)}</div>
        </section>
      )}
      {filteredManual.some(entry => selection.shows(entry.id)) && (
        <section className="library-group">
          <div className="section-heading">
            <h2>Manual collections</h2>
            <span>{total} total</span>
          </div>
          <div className="harvester-gallery">{filteredManual.map(card)}</div>
        </section>
      )}
      {q &&
        !empty &&
        importedQuery.isSuccess &&
        !filteredImports.length &&
        !filteredManual.length && (
          <div className="empty-state">
            <h2>No matches</h2>
            <button className="secondary-button" onClick={() => setFilter("")}>
              Clear search
            </button>
          </div>
        )}
      {(page > 0 || total > 20) && (
        <div className="private-pagination">
          <button
            className="secondary-button"
            disabled={page === 0}
            onClick={() => onPage(page - 1)}
          >
            Previous collections
          </button>
          <span>Page {page + 1}</span>
          <button
            className="secondary-button"
            disabled={(page + 1) * 20 >= total}
            onClick={() => onPage(page + 1)}
          >
            Next collections
          </button>
        </div>
      )}
    </>
  );
}

// ----- References panel -----------------------------------------------------

function ReferencesPanel({ userId, onUnlink, records, count, page, onPage, loading, error, onRetry, disabled, onRemove, heading, note, emptyText, children, viewerKey, loadAll, allowComparison = false, truncated = false }: {
  userId: string;
  onUnlink?: (ids: string[], done: () => void) => void;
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
  allowComparison?: boolean;
  truncated?: boolean;
  viewerKey: unknown[];
  loadAll: () => Promise<ReferenceRecord[]>;
}) {
  const [activeLook, setActiveLook] = useState<number | null>(null);
  useEffect(() => { setActiveLook(null); }, [page]);
  const allLooks = useQuery({
    queryKey: [...viewerKey, 'all-looks'],
    queryFn: loadAll,
    enabled: activeLook !== null,
  });
  // The gallery controls the current page. The viewer can also explicitly
  // add photos from another look. Keep those visible in Selected only.
  const selection = useSelection(records.map(row => row.id), JSON.stringify([viewerKey, page]),
    (allLooks.data ?? []).map(row => row.id));
  const byId = new Map<string, ReferenceRecord>();
  if (selection.outside) {
    for (const row of allLooks.data ?? []) if (selection.has(row.id)) byId.set(row.id, row);
  }
  for (const row of records) if (selection.has(row.id)) byId.set(row.id, row);
  const picked = [...byId.values()];
  const fromSelection = picked.length > 0;
  const actionRows = fromSelection ? picked : records;
  const display = selection.only ? picked : records;
  const pageGroups = groupDocumentedLooks(display);
  const viewerGroups = activeLook === null ? [] : groupDocumentedLooks(allLooks.data ?? records);
  const unnumbered = display.filter(record => documentedLook(record) === null);
  const [notice, setNotice] = useState('');
  const done = (message: string) => {
    selection.clear();
    setNotice(message);
    onPage(0);
  };
  const activeIndex = activeLook === null ? -1 : viewerGroups.findIndex(group => group.look === activeLook);
  const activeGroup = activeIndex >= 0 ? viewerGroups[activeIndex] ?? null : null;

  return <section aria-label="Collection references">
      <div className="section-heading">
        <h2>{heading}</h2>
        <span>
          {count} {count === 1 ? "reference" : "references"}
        </span>
      </div>
    {note && <p>{note}</p>}
    {!loading && !error && <SelectionBar selection={selection} noun="photographs" disabled={disabled}>
      <ResearchReview key={JSON.stringify([viewerKey, page, fromSelection])} rows={actionRows} disabled={disabled}
        selected={fromSelection} {...(fromSelection ? {} : { collection: { count, loadAll, truncated, queryKey: viewerKey } })}
        renderReference={record => <ReferenceCard record={record}
          source={record.collection || 'Acquired reference'} disabled={disabled} />} />
      <ReferenceExport rows={actionRows} disabled={disabled} {...(fromSelection ? {} : { collection: { count, loadAll } })} />
      {fromSelection && (picked.length > 50
        ? <small>Choose up to 50 photographs at a time to change collection assignments.</small>
        : <>
          <AssignReferences ids={selection.ids} userId={userId} disabled={disabled}
            onAssigned={() => done("References assigned. Original records are unchanged.")} />
          {onUnlink && <button type="button" className="secondary-button" disabled={disabled} onClick={() => {
            if (window.confirm("Remove " + picked.length + " selected from this collection? The original references and images will stay in the archive.")) {
              onUnlink(selection.ids, () => done("Removed from this collection. Originals kept."));
            }
          }}>Remove selected from collection</button>}
        </>)}
    </SelectionBar>}
    {notice && !fromSelection && <p role="status">{notice}</p>}
    {children}
    {loading && <p>Loading references…</p>}
    {error && <p role="alert">References could not be loaded. <button type="button" onClick={onRetry}>Retry</button></p>}
    {!loading && !error && count === 0 && <p>{emptyText}</p>}
    <div className="harvester-gallery">
      {pageGroups.map(group => <LookGroupCard key={group.look} group={group} selection={selection} disabled={disabled} onOpen={() => setActiveLook(group.look)} />)}
      {unnumbered.map(record => <ReferenceCard key={record.id} record={record}
        selected={selection.has(record.id)} onSelect={checked => selection.toggle([record.id], checked)}
        source={record.collection || 'Acquired reference'} disabled={disabled}
        {...(onRemove ? { onRemove: () => onRemove(record.id) } : {})} />)}
    </div>
    {(page > 0 || count > 50) && <div className="private-pagination">
      <button className="secondary-button" disabled={!page || loading} onClick={() => onPage(page - 1)}>Previous images</button>
      <span>Page {page + 1}</span>
      <button className="secondary-button" disabled={(page + 1) * 50 >= count || loading} onClick={() => onPage(page + 1)}>Next images</button>
    </div>}
    <LookViewer picks={selection} key={JSON.stringify(viewerKey)} groups={viewerGroups} allowComparison={allowComparison} group={activeGroup} index={activeIndex} total={viewerGroups.length} disabled={disabled}
      loading={activeLook !== null && allLooks.isPending}
      error={activeLook !== null && allLooks.isError}
      onRetry={() => void allLooks.refetch()}
      onClose={() => setActiveLook(null)}
      onNavigate={index => { const next = viewerGroups[index]; if (next) setActiveLook(next.look); }}
      {...(onRemove ? { onRemove } : {})} />
  </section>;
}

function LookGroupCard({ group, disabled, onOpen, selection }: { selection: Selection; group: LookGroup; disabled: boolean; onOpen: () => void }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const record = group.records[0];
  if (!record) return null;
  const previewRecord = group.records.find(item => webLink(retainedPreview(item))) ?? record;
  const preview = webLink(retainedPreview(previewRecord));
  const ids = group.records.map(row => row.id);
  return <article className="harvester-reference look-group-card eye-selectable" data-selected={ids.some(selection.has)}>
    <GroupPick selection={selection} ids={ids} label={'Select displayed photos of look ' + group.look}
      text={ids.length === 1 ? 'Select' : 'Select ' + ids.length + ' photos'} disabled={disabled} overlay />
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

export function LookViewer({ picks, group, groups, allowComparison = false, index, total, disabled, loading, error, onRetry, onClose, onNavigate, onRemove }: {
  picks?: Selection;
  groups: LookGroup[];
  allowComparison?: boolean;
  group: LookGroup | null;
  index: number;
  total: number;
  disabled: boolean;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onClose: () => void;
  onNavigate: (index: number) => void;
  onRemove?: (referenceId: string) => void;
}) {
  const [comparison, setComparison] = useState<{ a: { look: number; photo: number }; b: { look: number; photo: number } } | null>(null);
  useEffect(() => { if (!group) setComparison(null); }, [group]);
  const close = () => { setComparison(null); onClose(); };
  const compareReady = allowComparison && !disabled && !loading && !error && groups.length >= 2;
  const startComparison = () => {
    const other = groups[index + 1] ?? groups[index - 1];
    if (group && other && compareReady) setComparison({ a: { look: group.look, photo: 0 }, b: { look: other.look, photo: 0 } });
  };
  const enlargeRecord = group ? group.records.find(record => webLink(retainedPreview(record))) : undefined;
  const enlargeUrl = enlargeRecord ? webLink(retainedPreview(enlargeRecord)) : null;
  const first = group?.records[0];
  const unified = first && group?.records.every(row => sameLook(first, row));
  return <Dialog open={group !== null} onOpenChange={open => { if (!open) close(); }}>
    <DialogContent className="look-viewer-dialog">
      {group && <>
        <div className="look-viewer-heading">
          <div><div className="eyebrow">RUNWAY LOOK</div><DialogTitle>{comparison ? "Look comparison" : "Look " + group.look}</DialogTitle><DialogDescription>{group.records.length} {group.records.length === 1 ? 'photograph' : 'photographs'} · Source credits and original links stay with each photograph.</DialogDescription></div>
          <span className="harvester-status">{index + 1} of {total}</span>
        </div>
        {comparison ? <>
          <div className="look-comparison-toolbar" aria-label="Comparison controls">
            <button type="button" className="secondary-button" onClick={() => setComparison({ a: comparison.b, b: comparison.a })}>Swap sides</button>
            <button type="button" className="secondary-button" onClick={() => {
              const next = groups.findIndex(item => item.look === comparison.a.look);
              if (next >= 0) onNavigate(next);
              setComparison(null);
            }}>Exit comparison</button>
            <button type="button" className="secondary-button" onClick={close}>Close viewer</button>
          </div>
          {loading && <p role="status">Loading all looks and photographs…</p>}
          {error && <p role="alert">The full collection could not be loaded. <button type="button" className="secondary-button" onClick={onRetry}>Retry</button></p>}
          <div className="look-comparison-grid">
            {(["a", "b"] as const).map(side => <ComparisonPanel key={side} side={side.toUpperCase()}
              {...(picks ? { picks } : {})} groups={groups} selection={comparison[side]} otherLook={comparison[side === "a" ? "b" : "a"].look}
              disabled={disabled || loading || error}
              onChange={selection => setComparison(current => current ? { ...current, [side]: selection } : null)}
              {...(onRemove ? { onRemove } : {})} />)}
          </div>
        </> : <>
        <div className="look-viewer-nav" aria-label="Look navigation">
          <button type="button" className="secondary-button" disabled={disabled || loading || error || index <= 0} onClick={() => onNavigate(index - 1)}><ChevronLeft size={15} />Previous look</button>
          <div className="look-comparison-controls">
            <label>Jump to look
              <select aria-label="Jump to look" value={index} disabled={disabled || loading || error || groups.length < 2}
                onChange={event => onNavigate(Number(event.currentTarget.value))}>
                {groups.map((item, groupIndex) => <option key={item.look} value={groupIndex}>Look {item.look}</option>)}
              </select>
            </label>
          </div>
          <button type="button" className="secondary-button" disabled={disabled || loading || error || index >= total - 1} onClick={() => onNavigate(index + 1)}>Next look<ChevronRight size={15} /></button>
        </div>
        <div className="harvester-actions">
          {picks && <>
            <GroupPick selection={picks} ids={group.records.map(row => row.id)} text="Select look"
              label={'Select all photographs in look ' + group.look} disabled={disabled || loading || error} />
            <span role="status">{picks.ids.length} selected</span>
            {!!picks.ids.length && <button type="button" className="secondary-button" disabled={disabled} onClick={picks.clear}>Clear selection</button>}
          </>}
          {first && unified && <PieceButton key={first.id} referenceId={first.id} disabled={disabled || loading || error}>Look inventory</PieceButton>}
          {allowComparison && <button type="button" className="secondary-button" disabled={!compareReady} onClick={startComparison}>Compare</button>}
        </div>
        {loading && <p role="status">Loading all looks and photographs…</p>}
        {error && <p role="alert">The full collection could not be loaded. <button type="button" className="secondary-button" onClick={onRetry}>Retry</button></p>}
        {enlargeUrl && <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
          <img src={enlargeUrl} alt={'Look ' + group.look + ' enlarged'} style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain' }} />
        </div>}
        <div className="look-viewer-grid">{group.records.map(record => <ReferenceCard key={record.id}
          record={record} source={record.collection || 'Acquired reference'} disabled={disabled}
          {...(picks ? { selected: picks.has(record.id), onSelect: (checked: boolean) => picks.toggle([record.id], checked) } : {})}
          {...(onRemove ? { onRemove: () => onRemove(record.id) } : {})} />)}</div>
        </>}
      </>}
    </DialogContent>
  </Dialog>;
}

function ComparisonPanel({ picks, side, groups, selection, otherLook, disabled, onChange, onRemove }: {
  picks?: Selection;
  side: string;
  groups: LookGroup[];
  selection: { look: number; photo: number };
  otherLook: number;
  disabled: boolean;
  onChange: (selection: { look: number; photo: number }) => void;
  onRemove?: (referenceId: string) => void;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const group = groups.find(item => item.look === selection.look);
  const photo = Math.min(selection.photo, Math.max(0, (group?.records.length ?? 0) - 1));
  const record = group?.records[photo];
  const available = groups.filter(item => item.look !== otherLook);
  const index = available.findIndex(item => item.look === selection.look);
  const navigate = (next: number) => { const target = available[next]; if (target) onChange({ look: target.look, photo: 0 }); };
  const preview = record ? webLink(retainedPreview(record)) : null;
  const sourceUrl = record ? webLink(record.source_url) : null;
  const licenseUrl = record ? webLink(record.license_url) : null;
  const imageLink = record ? webLink(record.image_url) : null;
  const model = referenceModel(record?.raw_metadata);
  const slide = record && sourceSlide(record);
  return <section className="look-comparison-panel" aria-label={"Look " + side}>
    <div className="harvester-line"><h3>{side} · Look {selection.look}</h3><span>{photo + 1} / {group?.records.length ?? 0}</span></div>
    <div className="look-comparison-controls">
      <button type="button" className="secondary-button" aria-label={"Previous look " + side} disabled={disabled || index <= 0} onClick={() => navigate(index - 1)}><ChevronLeft size={15} />Previous</button>
      <label>Look {side}<select aria-label={"Select look " + side} value={selection.look} disabled={disabled} onChange={event => onChange({ look: Number(event.target.value), photo: 0 })}>
        {available.map(item => <option key={item.look} value={item.look}>Look {item.look}</option>)}
      </select></label>
      <button type="button" className="secondary-button" aria-label={"Next look " + side} disabled={disabled || index < 0 || index >= available.length - 1} onClick={() => navigate(index + 1)}>Next<ChevronRight size={15} /></button>
    </div>
    {picks && record && <GroupPick selection={picks} ids={[record.id]} disabled={disabled}
      label={'Select photograph ' + (photo + 1) + ' of look ' + selection.look} text="Select photo" />}
    <div className="look-comparison-image">
      {preview && failedUrl !== preview ? <img src={preview} alt={record?.title || "Look " + selection.look} fetchPriority="high" onError={() => setFailedUrl(preview)} /> : <div className="image-pending"><ImageIcon size={26} /><span>{record?.asset_id ? "Preview unavailable" : "Link only"}</span></div>}
    </div>
    {(group?.records.length ?? 0) > 1 && <div className="look-comparison-controls">
      <button type="button" className="secondary-button" aria-label={"Previous photograph " + side} disabled={disabled || photo <= 0} onClick={() => onChange({ ...selection, photo: photo - 1 })}>Previous photograph</button>
      <button type="button" className="secondary-button" aria-label={"Next photograph " + side} disabled={disabled || photo >= (group?.records.length ?? 0) - 1} onClick={() => onChange({ ...selection, photo: photo + 1 })}>Next photograph</button>
    </div>}
    {record && <div className="look-comparison-metadata">
      {record.collection && <p>{record.collection}</p>}
      <p>{[record.designer, record.fashion_house, record.season].filter(Boolean).join(" · ")}</p>
      {record.attribution && <p><strong>Attribution:</strong> {record.attribution}</p>}
      {model && <p><strong>Model:</strong> {model}</p>}
      {slide && <a className="harvester-link" href={slide} target="_blank" rel="noopener noreferrer">Source slide</a>}
      <FirstViewPhotoLinks metadata={record.raw_metadata} />
      {record.license && <p>License: {licenseUrl ? <a href={licenseUrl} target="_blank" rel="noopener noreferrer">{record.license}</a> : record.license}</p>}
      {record.description && <details><summary>Source description</summary><p>{record.description}</p></details>}
      <details><summary>Original metadata</summary><pre>{JSON.stringify(sourceMetadata(record.raw_metadata), null, 2)}</pre></details>
      <div className="look-comparison-controls">
        <PieceButton key={record.id} referenceId={record.id} disabled={disabled} />
        {sourceUrl && <a className="harvester-link" href={sourceUrl} target="_blank" rel="noopener noreferrer">Original source <ExternalLink size={12} /></a>}
        {!record.asset_id && imageLink && <a className="harvester-link" href={imageLink} target="_blank" rel="noopener noreferrer">Image link <ExternalLink size={12} /></a>}
        {onRemove && <button type="button" className="secondary-button" disabled={disabled} onClick={() => onRemove(record.id)}>Remove from collection</button>}
      </div>
    </div>}
  </section>;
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
    await client.invalidateQueries({ queryKey: ['imported-collection', userId] });
    await client.invalidateQueries({ queryKey: ['collection-summaries', userId] });
    await client.invalidateQueries({ queryKey: ['imported-collections', userId] });
  } });
  const records = query.data?.records ?? [];
  useEffect(() => {
    if (query.data && !query.isFetching && page > 0 && page * 50 >= query.data.count) {
      setPage(Math.max(0, Math.ceil(query.data.count / 50) - 1));
    }
  }, [query.data, query.isFetching, page]);
  return <ReferencesPanel
    userId={userId}
    onUnlink={(ids, done) => mutation.mutate({ data: { collection_id: collectionId, reference_id: ids } }, { onSuccess: done })}
    heading="Collection references"
    note="Check a look to select its photos on this page. Open it to pick individual photos. Removing an assignment keeps the original reference."
    records={records}
    count={query.data?.count ?? 0}
    page={page}
    onPage={setPage}
    loading={query.isPending}
    error={query.isError}
    onRetry={() => void query.refetch()}
    disabled={mutation.isPending || query.isFetching}
    onRemove={referenceId => mutation.mutate({ data: { collection_id: collectionId, reference_id: referenceId } })}
    emptyText="No references assigned yet."
    viewerKey={['collection-references', userId, collectionId]}
    loadAll={async () => {
      const all = await loadAllReferencePages(
        query.data?.count ?? 0,
        nextPage => load({ data: { collection_id: collectionId, page: nextPage } }),
      );
      return all as unknown as ReferenceRecord[];
    }}>
    <Link className="secondary-button" to="/archive" search={{ section: 'references', page: 0 }}>Select acquired references</Link>
    {mutation.isError && <p role="alert">Removal failed. Please retry.</p>}
  </ReferencesPanel>;
}

export function ManualCollectionGallery({
  collection,
  userId,
  backLabel,
  onBack,
  onEdit,
}: {
  collection: ManualCollectionRow;
  userId: string;
  backLabel: string;
  onBack: () => void;
  onEdit: () => void;
}) {
  const sourceUrl = webLink(collection.source_url);
  return (
    <section aria-label="Saved collection">
      <div className="harvester-actions">
        <button type="button" className="secondary-button" onClick={onBack}>
          <ChevronLeft size={15} />
          {backLabel}
        </button>
        <button type="button" className="secondary-button" onClick={onEdit}>
          Edit record & notes
        </button>
      </div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            {collection.house || "HOUSE UNRECORDED"} · {collection.rights}
          </div>
          <h1>{collection.title}</h1>
          <p>
            {[collection.season, collection.year, collection.category].filter(Boolean).join(" · ")}
          </p>
          {collection.attribution && (
            <p>
              <strong>Attribution:</strong> {collection.attribution}
            </p>
          )}
        </div>
      </div>
      {sourceUrl && (
        <a className="harvester-link" href={sourceUrl} target="_blank" rel="noopener noreferrer">
          Open source collection <ExternalLink size={12} />
        </a>
      )}
      <CollectionGallery collectionId={collection.id} userId={userId} />
    </section>
  );
}

export function ImportedCollectionGallery({
  collectionKey,
  summary,
  userId,
  backLabel,
  onBack,
}: {
  collectionKey: string;
  summary: ImportedCollectionSummary;
  userId: string;
  backLabel: string;
  onBack: () => void;
}) {
  const [page, setPage] = useState(0);
  const load = useServerFn(listImportedCollectionReferences);
  const query = useQuery({
    queryKey: ["imported-collection", userId, collectionKey, page],
    queryFn: () => load({ data: { key: collectionKey, page } }),
  });
  const records = (query.data?.records ?? []) as unknown as ReferenceRecord[];
  const count = query.data?.count ?? 0;
  const title = importedTitle(summary);
  const sourceUrl = webLink(collectionKey);
  return (
    <section aria-label="Imported collection">
      <div className="harvester-actions">
        <button type="button" className="secondary-button" onClick={onBack}>
          <ChevronLeft size={15} />
          {backLabel}
        </button>
      </div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            {summary.house || "HOUSE UNRECORDED"} · IMPORTED, NOT YET ASSIGNED
          </div>
          <h1>{title}</h1>
          <p>{importedSeason(summary)}</p>
          <p>
            Check a look to select its photos on this page. Open it to pick individual photos.
            Only the references you assign move into a saved collection.
          </p>
        </div>
      </div>
      {sourceUrl && (
        <a className="harvester-link" href={sourceUrl} target="_blank" rel="noopener noreferrer">
          Open source collection <ExternalLink size={12} />
        </a>
      )}
      {query.data?.report && <ExtractionReport report={query.data.report} />}
      <FillCollectionInfo key={collectionKey} collectionKey={collectionKey} userId={userId}
        disabled={query.isPending || query.isError || !count} />
      {query.data?.truncated && (
        <p className="harvester-notice">
          Only the most recent imported references were scanned. Images and counts may be
          incomplete.
        </p>
      )}
      <ReferencesPanel
        userId={userId}
        allowComparison
        truncated={query.data?.truncated ?? false}
        heading="Imported looks"
        records={records}
        count={count}
        page={page}
        onPage={setPage}
        loading={query.isPending}
        error={query.isError}
        onRetry={() => void query.refetch()}
        disabled={query.isFetching}
        emptyText="No unassigned references remain in this imported collection."
        viewerKey={['imported-collection', userId, collectionKey]}
        loadAll={async () => {
          const all = await loadAllReferencePages(
            count,
            nextPage => load({ data: { key: collectionKey, page: nextPage } }),
          );
          return all as unknown as ReferenceRecord[];
        }}
      />
    </section>
  );
}
