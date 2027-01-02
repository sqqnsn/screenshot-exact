import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock3, ExternalLink, Image, Play, RefreshCw } from 'lucide-react';
import { deleteHarvesterItem, getHarvester, saveHarvesterSource, startHarvesterJob, runHarvesterStep, controlHarvesterJob } from '@/lib/harvester.functions';
import { GroupPick, Pick, SelectionBar, SummaryExport, useSelection } from './selection';
import { HarvesterDelete, type DeleteHandler } from '@/components/harvester-delete';
import { sourceInput, type SourceInput } from '@/lib/harvester/contracts';
import { fieldLabels, originLabels, showFields } from '@/lib/harvester/show-metadata';
import { HarvesterHtmlImport } from '@/components/harvester-html-import';
import { fillLabels, reviewedFillChanges, referenceModel } from '@/lib/collection-fill';
import { sourceSlide } from '@/lib/harvester/extraction-report';
import { FirstViewPhotoLinks } from '@/components/firstview-photo-links';
import { normalizeCommonsCategory, runManualHarvesterJob, webLink } from '@/lib/harvester/manual-runner';
import type { PrivateArchiveSection } from '@/lib/private-archive';
import { ReferenceExport } from '@/components/reference-export';
import { ResearchReview } from '@/components/research-review';
import { PieceButton } from '@/components/piece-button';
import { sourceMetadata } from '@/lib/pieces';
import { AssignReferences } from '@/components/collection-library';
import { documentedLook, retainedPreview } from '@/lib/library';
import { ReferenceGlossaryTags } from '@/components/footwear-glossary';
import { glossaryTermById, readGlossaryTags } from '@/lib/footwear-glossary';

type Snapshot = Awaited<ReturnType<typeof getHarvester>>;
type RecordRow = Snapshot['records'][number];
type JobAction = 'pause' | 'retry' | 'cancel';
type Section = Extract<PrivateArchiveSection, "sources" | "jobs" | "references">;
const activeStatuses = ['pending', 'running', 'paused'];

function message(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function HarvesterWorkspace({ section, userId }: { section: Section; userId: string }) {
  const navigate = useNavigate();
  const load = useServerFn(getHarvester);
  const save = useServerFn(saveHarvesterSource);
  const start = useServerFn(startHarvesterJob);
  const step = useServerFn(runHarvesterStep);
  const control = useServerFn(controlHarvesterJob);
  const remove = useServerFn(deleteHarvesterItem);
  const client = useQueryClient();
  const [referencePage, setReferencePage] = useState(0);
  const queryKey = ['harvester', userId, referencePage] as const;
  const query = useQuery({
    queryKey,
    queryFn: () => load({ data: { page: referencePage } }),
    refetchInterval: 240_000,
    retry: false,
  });
  const [category, setCategory] = useState('');
  const [name, setName] = useState('');
  const [limit, setLimit] = useState('10');
  const [interval, setInterval] = useState('3');
  const [retain, setRetain] = useState(true);
  const [saving, setSaving] = useState(false);
  const [action, setAction] = useState<string | null>(null);
  const actionRef = useRef(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const mounted = useRef(false);
  const runner = useRef<{ id: string; controller: AbortController } | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('');

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; runner.current?.controller.abort(); };
  }, []);
  useEffect(() => {
    const count = query.data?.recordCount;
    if (count === undefined) return;
    const lastPage = Math.max(0, Math.ceil(count / 50) - 1);
    if (referencePage > lastPage) { setReferencePage(lastPage); }
  }, [query.data?.recordCount, referencePage]);
  // A collection page may still be cached while the Harvester is open.
  // Evict inactive results after writes so returning cannot flash deleted cards.
  function clearLibraryCache() {
    for (const key of [
      "archive-activity",
      "imported-collections",
      "imported-collection",
      "collection-summaries",
      "collection-references",
      "piece-library",
      "piece-covers",
      "piece-study",
    ]) {
      client.removeQueries({ queryKey: [key, userId], type: "inactive" });
    }
  }
  const refresh = () => {
    clearLibraryCache();
    return query.refetch({ throwOnError: true });
  };

  const deleteItem: DeleteHandler = async (kind, ids) => {
    if (actionRef.current) return "Wait for the current action to finish.";
    actionRef.current = true;
    setAction("delete");
    setError("");
    setNotice('');
    try {
      const deleted = new Set<string>();
      const failures: string[] = [];
      const warnings: string[] = [];
      let successMessage = '';
      // Sequential requests keep shared-image cleanup safe. Refresh the gallery only once.
      for (const id of ids) {
        if (!mounted.current) break;
        try {
          const result = await remove({ data: { kind, id } });
          if (result.status === 'blocked') {
            failures.push(result.message);
            continue;
          }
          deleted.add(id);
          if (result.status === 'warning') warnings.push(result.message);
          else successMessage = result.message;
        } catch (e) {
          failures.push(message(e, 'Could not confirm deletion. Refresh and try again.'));
        }
      }

      if (deleted.size) clearLibraryCache();
      // Remove only confirmed deletions, even if the following refresh is offline.
      await client.cancelQueries({ queryKey, exact: true });
      client.setQueryData<Snapshot>(queryKey, previous => {
        if (!previous) return previous;
        if (kind === 'reference') {
          return { ...previous, records: previous.records.filter((row) => !deleted.has(row.id)) };
        }
        if (kind === 'job') return { ...previous, jobs: previous.jobs.filter(row => !deleted.has(row.id)) };
        return { ...previous, sources: previous.sources.filter(row => !deleted.has(row.id)) };
      });
      if (kind === 'source' && deleted.has(sourceFilter)) setSourceFilter('all');
      if (warnings.length) setError(warnings.join(' '));
      if (deleted.size) setNotice(ids.length > 1 ? `Deleted ${deleted.size} of ${ids.length} ${kind}s.` : successMessage);
      // Refill the list from older entries. The query's error banner covers refresh failures.
      if (mounted.current) void query.refetch();
      return failures.length > 0 ? `${ids.length > 1 ? `Deleted ${deleted.size} of ${ids.length}. ` : ''}${failures[0]}` : null;
    } finally {
      actionRef.current = false;
      setAction(null);
    }
  };

  async function saveSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const title = normalizeCommonsCategory(category);
      const source = sourceInput.parse({
        name: name.trim() || title,
        adapter: 'commons', query: title, schedule: 'manual',
        interval_seconds: Number(interval), retain_images: retain, require_attribution: true,
        enabled: true, rules: { max_items: Number(limit) },
      });
      await save({ data: { source } });
      setCategory(''); setName('');
      setNotice('Source saved. Start an acquisition from its card.');
      await refresh();
    } catch (e) {
      setError(message(e, 'The source could not be saved. Check the category and try again.'));
    } finally { setSaving(false); }
  }

  async function saveHtmlSource(source: SourceInput) {
    if (saving) throw new Error('Wait for the current source to finish saving.');
    setSaving(true); setError(''); setNotice('');
    try {
      const saved = await save({ data: { source } });
      setNotice('Collection saved. Starting import…');
      await startSource(saved.id, true);
    } finally { setSaving(false); }
  }

  async function driveJob(id: string) {
    if (!mounted.current || runner.current) return;
    const controller = new AbortController();
    runner.current = { id, controller };
    setRunningId(id); setError(''); setNotice('');
    try {
      const result = await runManualHarvesterJob({
        signal: controller.signal,
        step: async () => {
          const result = await step({ data: { id } });
          clearLibraryCache();
          return result;
        },
        onStep: () => query.refetch({ throwOnError: true }),
      });
      if (result.reason !== "stopped") {
        setNotice(result.note ?? "Run ended. Check the saved job status and acquired references.");
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        setError(message(e, 'The run was interrupted. Refresh the job and continue when ready.'));
      }
    } finally {
      if (runner.current?.controller === controller) {
        runner.current = null;
        setRunningId(null);
      }
    }
  }

  async function startSource(sourceId: string, justSaved = false) {
    if (actionRef.current || runner.current) {
      if (justSaved) setNotice('Collection saved. Start its import from the source card when the current job finishes.');
      return;
    }
    actionRef.current = true; setAction(sourceId); setError(''); setNotice('');
    try {
      const job = await start({ data: { source_id: sourceId } });
      const fresh = await refresh();
      if (!mounted.current) return;
      await navigate({ to: '/archive', search: { section: 'jobs', page: 0 } });
      if (!mounted.current) return;
      const status = fresh.data?.jobs.find(item => item.id === job.id)?.status;
      if (status === 'paused') {
        setNotice('This source already has a paused job. Retry it to resume.');
      } else {
        void driveJob(job.id);
      }
    } catch (e) {
      setError(justSaved ? 'Collection saved, but the import could not start. Use its source card to retry. ' + message(e, '') : message(e, 'The job could not be started.'));
    } finally { actionRef.current = false; setAction(null); }
  }

  async function changeJob(id: string, next: JobAction) {
    if (actionRef.current) return;
    actionRef.current = true; setAction(id); setError(''); setNotice('');
    // Stop sending steps immediately. The in-flight server request may finish.
    if (next !== 'retry' && runner.current?.id === id) runner.current.controller.abort();
    try {
      await control({ data: { id, action: next } });
      const fresh = await refresh();
      if (!mounted.current) return;
      if (next === 'retry') {
        if (!runner.current && fresh.data?.jobs.find(job => job.id === id)?.status === 'pending') void driveJob(id);
        else setNotice('Job reset to pending. Continue when the previous step has finished.');
      } else {
        setNotice(next === 'pause' ? 'Job paused.' : 'Job canceled.');
      }
    } catch (e) {
      setError(message(e, 'The job state could not be changed.'));
    } finally { actionRef.current = false; setAction(null); }
  }

  const data = query.data;
  const title = section === 'sources' ? 'Sources & imports' : section === 'jobs' ? 'Job queue' : 'Acquired references';
  const sourceName = (id: string) => data?.sources.find(source => source.id === id)?.name ?? 'Unknown source';
  const visible = (data?.records ?? []).filter(record =>
    (sourceFilter === 'all' || record.source_id === sourceFilter) &&
    (!tagFilter || readGlossaryTags(record.raw_metadata).some(tag => tag.termId === tagFilter)) &&
    [record.title, record.description, record.designer, record.fashion_house, record.season, record.collection,
      record.attribution, record.license, sourceName(record.source_id),
      ...readGlossaryTags(record.raw_metadata).map(tag => glossaryTermById.get(tag.termId)?.name ?? '')]
      .join(' ').toLowerCase().includes(filter.trim().toLowerCase())
  );
  const pageTagIds = [...new Set([...(data?.records ?? []).flatMap(record => readGlossaryTags(record.raw_metadata).map(tag => tag.termId)), ...(tagFilter ? [tagFilter] : [])])];
  const listed = section === 'sources' ? data?.sources : section === 'jobs' ? data?.jobs : visible;
  const selection = useSelection((listed ?? []).map(row => row.id), JSON.stringify(section === 'references'
    ? [userId, section, referencePage, filter, sourceFilter, tagFilter] : [userId, section]));
  const selectedRows = visible.filter(record => selection.has(record.id));
  const selectedIds = selection.ids;
  const protectedJob = data?.jobs.some(job => selection.has(job.id) &&
    (activeStatuses.includes(job.status) || runningId === job.id));
  const linkedSource = data?.jobs.some(job => selection.has(job.source_id)) ||
    data?.records.some(record => selection.has(record.source_id));

  return <section className="harvester">
    <div className="page-heading">
      <div><div className="eyebrow">{section === 'references' ? 'ARCHIVE' : 'THE HARVESTER'}</div><h1>{title}</h1>
        <p>{section === 'sources' ? 'Import a Vogue collection or add another source.' :
          section === 'jobs' ? 'Run and monitor an acquisition from this browser.' : 'Inspect recent acquired images and their source records.'}</p>
      </div>
      <button type="button" className="secondary-button" disabled={query.isFetching} onClick={() => void refresh().catch(() => setError('Refresh failed. Try again.'))}><RefreshCw size={15} />{query.isFetching ? 'Refreshing…' : 'Refresh'}</button>
    </div>
    {runningId && <div className="configuration-note" role="status"><Clock3 size={16} /><div><strong>Acquisition in progress.</strong> Keep the Harvester open while it runs; leaving this workspace stops the browser from requesting further steps. <Link to="/archive" search={{ section: 'jobs', page: 0 }}>View job queue</Link></div></div>}
    {error && <p className="harvester-error" role="alert">{error}</p>}
    {notice && <p className="harvester-notice" role="status">{notice}</p>}
    {query.isPending && <div className="empty-state"><p>Loading the Harvester…</p></div>}
    {query.isError && <div className="configuration-note" role="alert">The Harvester could not be refreshed. {data ? 'Showing the last loaded records.' : 'Check the connection and retry.'}</div>}
    {data && section === 'sources' && <>
      <HarvesterHtmlImport onSave={saveHtmlSource} disabled={saving || !!action || !!runningId} />
      <div className="harvester-source-layout">
        <details className="harvester-panel"><summary>Add a Wikimedia Commons source</summary>
        <form className="archive-form" onSubmit={saveSource}>
          <label>Category name or URL<input required value={category} onChange={event => setCategory(event.target.value)} placeholder="Clothing designed by Monique Lhuillier for Fall-Winter 2014" maxLength={600} /></label>
          <small>Paste a Commons category URL or its exact title. Choose a category with images directly inside it. <a className="harvester-link" href="https://commons.wikimedia.org/wiki/Category:New_York_Fashion_Week_2014" target="_blank" rel="noopener noreferrer">Browse runway collection examples <ExternalLink size={12} /></a></small>
          <label>Source name (optional)<input value={name} onChange={event => setName(event.target.value)} placeholder="Defaults to category name" maxLength={160} /></label>
          <div className="harvester-form-row">
            <label>Maximum files<input type="number" required min={1} max={50} step={1} value={limit} onChange={event => setLimit(event.target.value)} /></label>
            <label>Seconds between requests<input type="number" required min={2} max={60} step={1} value={interval} onChange={event => setInterval(event.target.value)} /></label>
          </div>
          <label className="harvester-check"><input type="checkbox" checked={retain} onChange={event => setRetain(event.target.checked)} />Save image files</label>
          <small>Attribution is required. Other records can remain links.</small>
          <button className="primary-button" disabled={saving || !category.trim()}>{saving ? 'Saving…' : 'Save source'}</button>
        </form>
        </details>
        <div>
          <div className="section-heading"><h2>Saved sources</h2><span>{selection.only ? selectedIds.length : data.sources.length} shown</span></div>
          {!data.sources.length && <div className="empty-state harvester-panel"><h2>No sources yet</h2><p>Add a category to begin.</p></div>}
          <SelectionBar selection={selection} noun="sources" disabled={!!action}>
            <SummaryExport section="sources" rows={data.sources.filter(row => selection.has(row.id)).map(source => ({
              title: source.name, group: source.adapter, detail: 'Saved source', status: source.enabled ? 'Enabled' : 'Disabled',
            }))} />
            {!!selectedIds.length && <>
              <HarvesterDelete kind="source" ids={selectedIds} label="Selected sources" bulk
                disabled={!!action || saving || !!linkedSource} onDelete={deleteItem} />
              {linkedSource && <small>Only unused sources can be deleted.</small>}
            </>}
          </SelectionBar>
          <div className="harvester-list">{data.sources.filter(row => selection.shows(row.id)).map(source => {
            const active = data.jobs.find(job => job.source_id === source.id && activeStatuses.includes(job.status));
            const parsed = sourceInput.safeParse(source);
            const manual = parsed.success ? parsed.data.rules.manual_html : undefined;
            const review = manual?.show_review;
            return <article className="harvester-panel harvester-source eye-selectable" data-selected={selection.has(source.id)} key={source.id}>
              <GroupPick selection={selection} ids={[source.id]} label={'Select ' + source.name} disabled={!!action} />
              <div className="harvester-line"><div><h3>{source.name}</h3><p>{source.adapter === 'commons' ? 'Wikimedia Commons' : manual ? (manual.pageUrl.startsWith('https://www.vogue.com/fashion-shows/') ? 'Vogue Runway' : 'Saved HTML') : source.adapter} · {source.query}</p></div><span className="harvester-status">{source.enabled ? 'Enabled' : 'Disabled'}</span></div>
              <p>{source.interval_seconds}s interval · {source.retain_images ? 'Eligible images + metadata' : 'Metadata only'}</p>
              {source.adapter === 'commons' && <a className="harvester-link" href={'https://commons.wikimedia.org/wiki/Category:' + encodeURIComponent(source.query.replace(/^Category:/i, '').replace(/ /g, '_'))} target="_blank" rel="noopener noreferrer">Open category <ExternalLink size={12} /></a>}
              {manual && <details><summary>Extracted page metadata</summary>
                <a className="harvester-link" href={manual.pageUrl} target="_blank" rel="noopener noreferrer">Source page <ExternalLink size={12} /></a>
                {manual.gallery_stop && manual.gallery_stop !== 'gallery-complete' &&
                  <p>Gallery completeness unverified · {manual.gallery_stop}</p>}
                {manual.truncated && <p>The preview reached its extraction limit.</p>}
                {review ? showFields.map(key =>
                  <p key={key}>{fieldLabels[key]} · {manual[key] ? manual[key] + ' · ' : ''}{originLabels[review[key]]}</p>
                ) : <p>{[manual.house, manual.designer, manual.season, manual.year, manual.collection].filter(Boolean).join(' · ')}</p>}
                {manual.description && <p>{manual.description}</p>}
                {Object.entries(manual.metadata).map(([key,value]) => <p key={key}><strong>{key}:</strong> {value}</p>)}
                {manual.headings.map((heading, i) => <p key={'h'+i}><strong>{heading}</strong></p>)}
                {manual.excerpts.map((excerpt, i) => <p key={'p'+i}>{excerpt}</p>)}
              </details>}
              <div className="harvester-actions">
                {active ? <Link className="secondary-button" to="/archive" search={{ section: 'jobs', page: 0 }}>View {active.status} job</Link> :
                  <button className="primary-button" disabled={!source.enabled || !!action || !!runningId} onClick={() => void startSource(source.id)}><Play size={14} />{action === source.id ? 'Starting…' : 'Start acquisition'}</button>}
                <HarvesterDelete kind="source" ids={[source.id]} label={source.name}
                  disabled={!!action || saving || !!active} onDelete={deleteItem} />
              </div>
            </article>;
          })}</div>
        </div>
      </div>
    </>}
    {data && section === 'jobs' && <>
      <div className="harvester-notice">Manual runs persist their progress. If a tab closes, reopen the queue and continue a pending job. A running job left by an interrupted request may need its existing lease to expire.</div>
      <SelectionBar selection={selection} noun="jobs" disabled={!!action}>
        <SummaryExport section="jobs" rows={data.jobs.filter(row => selection.has(row.id)).map(job => ({
          title: sourceName(job.source_id), group: job.created_at, detail: job.acquired + ' new records', status: job.status,
        }))} />
        {!!selectedIds.length && <>
          <HarvesterDelete kind="job" ids={selectedIds} label="Selected jobs" bulk
            disabled={!!action || !!protectedJob} onDelete={deleteItem} />
          {protectedJob && <small>Remove active jobs from your selection to delete finished jobs.</small>}
        </>}
      </SelectionBar>
      {!data.jobs.length ? <div className="empty-state harvester-panel"><h2>No acquisition jobs yet</h2><p>Start a saved source to create the first job.</p><Link to="/archive" search={{ section: 'sources', page: 0 }} className="primary-button">Open sources</Link></div> :
        <div className="harvester-list">{data.jobs.filter(row => selection.shows(row.id)).map(job => {
          const local = runningId === job.id;
          const active = activeStatuses.includes(job.status);
          return <article key={job.id} className="harvester-panel harvester-job eye-selectable" data-selected={selection.has(job.id)}>
            <GroupPick selection={selection} ids={[job.id]} disabled={!!action}
              label={'Select ' + sourceName(job.source_id) + ' job from ' + new Date(job.created_at).toLocaleString()} />
            <div className="harvester-line"><div><h3>{sourceName(job.source_id)}</h3><p>{new Date(job.created_at).toLocaleString()}</p></div><span className="harvester-status" data-status={job.status}>{local ? 'Processing' : job.status}</span></div>
            <dl className="harvester-counts">
              <div><dt>Processed</dt><dd>{job.cursor}</dd></div>
              <div><dt>New records</dt><dd>{job.acquired}</dd></div>
              <div><dt>Duplicates</dt><dd>{job.duplicates}</dd></div>
              <div><dt>Images not stored</dt><dd>{job.skipped}</dd></div>
            </dl>
            {job.error && <p className="harvester-error" role="status">{job.error}</p>}
            <div className="harvester-actions">
              {(job.status === 'pending' || job.status === 'running') && !local && <button type="button" className="primary-button" disabled={!!runningId || !!action} onClick={() => void driveJob(job.id)}><Play size={14} />Continue</button>}
              {(job.status === 'pending' || job.status === 'running') && <button type="button" className="secondary-button" disabled={!!action} onClick={() => void changeJob(job.id, 'pause')}>Pause</button>}
              {(job.status === 'paused' || job.status === 'failed') && <button type="button" className="primary-button" disabled={!!runningId || !!action} onClick={() => void changeJob(job.id, 'retry')}>Retry</button>}
              {active && <button type="button" className="secondary-button" disabled={!!action} onClick={() => void changeJob(job.id, 'cancel')}>Cancel</button>}
              {job.cursor > 0 && <Link to="/archive" search={{ section: 'references', page: 0 }} className="secondary-button">View references</Link>}
              {!active && !local && (
                <HarvesterDelete kind="job" ids={[job.id]}
                  label={sourceName(job.source_id) + ' · ' + new Date(job.created_at).toLocaleString()}
                  disabled={!!action} onDelete={deleteItem} />
              )}
            </div>
          </article>;
        })}</div>}
    </>}
    {data && section === 'references' && <>
      <div className="harvester-filters">
        <label>Search this page<input disabled={!!action} value={filter} onChange={event => { setFilter(event.target.value); }} placeholder="Title, house, season, designer…" /></label>
        <label>Source<select disabled={!!action} value={sourceFilter} onChange={event => { setSourceFilter(event.target.value); }}><option value="all">All sources</option>{data.sources.map(source => <option value={source.id} key={source.id}>{source.name}</option>)}</select></label>
        <label>Dress or footwear tag on this page<select disabled={!!action} value={tagFilter} onChange={event => { setTagFilter(event.target.value); }}>
          <option value="">All tags</option>{pageTagIds.map(id => <option key={id} value={id}>{glossaryTermById.get(id)?.name ?? id}</option>)}
        </select></label>
      </div>
      <div className="section-heading"><h2>Recent references</h2><span>{selection.only ? selectedIds.length : visible.length} shown · {data.recordCount} total · page {referencePage + 1}</span></div>
      <div className="harvester-actions" aria-label="Reference pages">
        <button type="button" className="secondary-button" disabled={referencePage === 0 || query.isFetching || !!action}
          onClick={() => { setReferencePage(p => Math.max(0, p - 1)); }}>Previous</button>
        <button type="button" className="secondary-button" disabled={(referencePage + 1) * 50 >= data.recordCount || query.isFetching || !!action}
          onClick={() => { setReferencePage(p => p + 1); }}>Next</button>
      </div>
      <SelectionBar selection={selection} noun="references" disabled={!!action}>
        <ResearchReview key={JSON.stringify([userId, referencePage])} rows={selectedRows.length ? selectedRows : visible}
          selected={selectedRows.length > 0} disabled={!!action || query.isFetching}
          renderReference={record => <ReferenceCard record={record}
            source={sourceName(record.source_id)} disabled={!!action || query.isFetching} />} />
        {!!selectedIds.length && <>
          <ReferenceExport rows={selectedRows} disabled={!!action || query.isFetching} />
          <AssignReferences ids={selectedIds} userId={userId} disabled={!!action} onAssigned={() => {
            selection.clear();
            setNotice('References assigned. Original records are unchanged.');
          }} />
          <HarvesterDelete kind="reference" ids={selectedIds} label="Selected references" bulk disabled={!!action} onDelete={deleteItem} />
        </>}
      </SelectionBar>
      {!visible.length ? <div className="empty-state harvester-panel"><h2>{data.records.length ? 'No matching references' : 'No acquired references yet'}</h2><p>{data.records.length ? 'Change your search or source filter.' : 'Run an acquisition to populate this gallery.'}</p></div> :
        <div className="harvester-gallery">{visible.filter(row => selection.shows(row.id)).map(record => (
          <ReferenceCard key={record.id} record={record} source={sourceName(record.source_id)}
            disabled={!!action} onDelete={deleteItem} selected={selection.has(record.id)}
            onSelect={checked => selection.toggle([record.id], checked)} />
        ))}</div>}
    </>}
  </section>;
}

export function ReferenceCard({ record, source, disabled, onDelete, selected = false, onSelect, onRemove }: {
  record: RecordRow;
  source: string;
  disabled: boolean;
  onDelete?: DeleteHandler;
  selected?: boolean;
  onSelect?: (checked: boolean) => void;
  onRemove?: () => void;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const preview = webLink(retainedPreview(record));
  const look = documentedLook(record);
  const sourceUrl = webLink(record.source_url);
  const licenseUrl = webLink(record.license_url);
  const imageLink = webLink(record.image_url);
  const model = referenceModel(record.raw_metadata);
  const slide = sourceSlide(record);
  const reviewed = reviewedFillChanges(record.raw_metadata);
  const importInfo = record.raw_metadata && typeof record.raw_metadata === 'object' && !Array.isArray(record.raw_metadata)
    ? record.raw_metadata['image_import'] : null;
  const imageIssue = importInfo && typeof importInfo === 'object' && !Array.isArray(importInfo) &&
    typeof importInfo['message'] === 'string' ? importInfo['message'] : null;
  return <article className="harvester-reference" data-selected={selected}>
    <div className="harvester-preview">
      {onSelect && <Pick overlay label={'Select ' + record.title} checked={selected} disabled={disabled} onChange={onSelect} />}
      {preview && failedUrl !== preview ? <a href={preview} target="_blank" rel="noopener noreferrer" aria-label={'Open full image: ' + record.title}><img src={preview} alt={record.title} loading="lazy" onError={() => setFailedUrl(preview)} /></a> :
        <div className="image-pending"><Image size={26} /><span>{record.asset_id ? 'Preview unavailable' : 'Link only'}</span>{record.asset_id && <small>Refresh to try again</small>}</div>}
    </div>
    <div className="harvester-reference-body">
      <div className="harvester-line"><span className="eyebrow">{source}</span><span className="harvester-status">{record.rights}</span></div>
      <h3>{record.title}</h3>
      {look !== null && <p><strong>Documented look:</strong> {look}</p>}
      <p>{[record.designer, record.fashion_house, record.season].filter(Boolean).join(' · ')}</p>
      <p><strong>Attribution:</strong> {record.attribution || 'Not supplied'}</p>
      {model && <p><strong>Model:</strong> {model}</p>}
      {slide && <a className="harvester-link" href={slide} target="_blank" rel="noopener noreferrer">Source slide</a>}
      {reviewed.length > 0 && <details>
        <summary>Reviewed details and sources</summary>
        <ul>{reviewed.map(change => {
          const evidenceLink = webLink(change.sourceUrl);
          return <li key={change.field}>{change.field === 'image_file' ? 'Photo saved to private storage' : `${fillLabels[change.field]} · ${change.value}`}
            {evidenceLink && <> · <a href={evidenceLink} target="_blank" rel="noopener noreferrer">Source</a></>}
          </li>;
        })}</ul>
      </details>}
      <FirstViewPhotoLinks metadata={record.raw_metadata} />
      <p><strong>License:</strong> {licenseUrl ? <a className="harvester-link" href={licenseUrl} target="_blank" rel="noopener noreferrer">{record.license || 'License details'} <ExternalLink size={12} /></a> : record.license || 'Not supplied'}</p>
      {!record.asset_id && imageIssue && <p className="harvester-notice">{imageIssue}</p>}
      {record.description && <details><summary>Source description</summary><p>{record.description}</p></details>}
      <PieceButton referenceId={record.id} disabled={disabled} />
      <ReferenceGlossaryTags referenceId={record.id} metadata={record.raw_metadata} disabled={disabled} />
      {onRemove && <details><summary>Original metadata</summary><p>{record.collection}</p><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 11 }}>{JSON.stringify(sourceMetadata(record.raw_metadata), null, 2)}</pre></details>}
      <div className="harvester-actions">
        {!record.asset_id && imageLink && <a className="secondary-button" href={imageLink} target="_blank" rel="noopener noreferrer">Image link <ExternalLink size={13} /></a>}
        {sourceUrl && <a className="secondary-button" href={sourceUrl} target="_blank" rel="noopener noreferrer">Original source <ExternalLink size={13} /></a>}
        {onDelete && <HarvesterDelete kind="reference" ids={[record.id]} label={record.title}
          hasImage={!!record.asset_id} disabled={disabled} onDelete={onDelete} />}
        {onRemove && <button type="button" className="secondary-button" disabled={disabled} onClick={onRemove}>Remove from collection</button>}
      </div>
    </div>
  </article>;
}
