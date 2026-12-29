import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, ClipboardCheck } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './ui/dialog';
import { buildResearchCompleteness, type ResearchCompletenessRow } from '@/lib/research-completeness';
import { documentedLook } from '@/lib/library';
import './research-review.css';

type Row = ResearchCompletenessRow & { readonly title: string };
type Collection<T> = {
  queryKey: readonly unknown[];
  count: number;
  truncated: boolean;
  loadAll: () => Promise<T[]>;
};
type ReviewProps<T extends Row> = {
  rows: readonly T[];
  selected?: boolean;
  collection?: Collection<T>;
  disabled: boolean;
  renderReference: (row: T) => ReactNode;
};

const reasons: Record<string, string> = {
  'credit.missing': 'Missing credit',
  'metadata.missing.fashion_house': 'Missing fashion house',
  'metadata.missing.designer': 'Missing designer',
  'metadata.missing.collection': 'Missing collection',
  'metadata.missing.season': 'Missing season',
  'numbering.undocumented': 'No documented look number',
  'numbering.invalid_documented': 'Invalid look number',
  'numbering.unknown_show': 'Unrecognized show link',
  'classification.untagged': 'No tags',
  'classification.invalid': 'Invalid tag data',
};
const filters = [
  ['all', 'All flagged'], ['credit', 'Credits'], ['metadata', 'Details'],
  ['numbering', 'Looks'], ['classification', 'Tags'],
] as const;
type Filter = (typeof filters)[number][0];

function issueText(issues: readonly string[]) {
  return issues.map(code => reasons[code] ?? 'Needs review').join(' · ');
}

export function ResearchReview<T extends Row>(props: ReviewProps<T>) {
  return <Dialog>
    <DialogTrigger asChild>
      <button type="button" className="secondary-button" disabled={props.disabled || !props.rows.length}>
        <ClipboardCheck size={15} aria-hidden />{props.selected ? 'Review selected' : 'Research review'}
      </button>
    </DialogTrigger>
    <DialogContent className="research-review">
      <ReviewScope {...props} />
    </DialogContent>
  </Dialog>;
}

function ReviewScope<T extends Row>(props: ReviewProps<T>) {
  const { collection, selected, rows, disabled, renderReference } = props;
  const [all, setAll] = useState(false);
  const canExpand = !!collection && collection.count > rows.length;
  const expanded = all && canExpand;
  const wholePage = collection?.count === rows.length;
  const count = expanded && collection ? collection.count : rows.length;
  const scope = selected ? 'Selection' : expanded || wholePage ? 'All listed' : 'Visible on this page';
  return <>
    <header className="review-header">
      <div>
        <DialogTitle>Research review</DialogTitle>
        <DialogDescription>{scope} · {count} {count === 1 ? 'reference' : 'references'}</DialogDescription>
      </div>
      {canExpand && collection && <button type="button" className="secondary-button" disabled={disabled}
        onClick={() => setAll(!all)}>{expanded ? 'Use this page' : 'Check all ' + collection.count + ' listed'}</button>}
    </header>
    {collection?.truncated && <p className="review-note">Only recent imports were scanned. Older references may be missing from this list.</p>}
    {expanded && collection
      ? <ListedReview collection={collection} page={rows} renderReference={renderReference} />
      : <Findings rows={rows} scope={selected ? 'selection' : wholePage ? 'collection' : 'page'}
          truncated={collection?.truncated ?? false} renderReference={renderReference} />}
  </>;
}

// Only mount this query on an explicit request. Keep the archive's user and
// collection key so a saved tag change refreshes the report as well.
function ListedReview<T extends Row>({ collection, page, renderReference }: {
  collection: Collection<T>;
  page: readonly T[];
  renderReference: (row: T) => ReactNode;
}) {
  const query = useQuery<T[]>({
    queryKey: [...collection.queryKey, 'research-review', collection.count],
    queryFn: collection.loadAll, retry: false, gcTime: 0, refetchOnWindowFocus: false,
  });
  if (query.isPending) return <p role="status">Checking all listed references…</p>;
  const rows = query.data;
  const ids = new Set(rows?.map(row => row.id));
  if (query.isError || !rows || rows.length !== collection.count || ids.size !== collection.count ||
      page.some(row => !ids.has(row.id))) {
    return <div role="alert" className="harvester-actions">
      <p>Couldn’t verify the full list. Retry or use this page.</p>
      <button type="button" className="secondary-button" disabled={query.isFetching}
        onClick={() => void query.refetch()}>Retry</button>
    </div>;
  }
  return <Findings rows={rows} scope="collection" truncated={collection.truncated} renderReference={renderReference} />;
}

function Findings<T extends Row>({ rows, scope, truncated, renderReference }: {
  rows: readonly T[];
  scope: 'selection' | 'page' | 'collection';
  truncated: boolean;
  renderReference: (row: T) => ReactNode;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const { report, groups } = useMemo(() => {
    const report = buildResearchCompleteness(rows, { kind: scope, expectedCount: rows.length, truncated });
    // Preserve gallery order and the report's first occurrence of each ID.
    // Two photographs with the same look number must open independently.
    const flags = new Map(report.review.map(entry => [entry.id, entry.reasons] as const));
    const groups = new Map<Filter, { row: T; issues: readonly string[] }[]>();
    for (const [key] of filters) groups.set(key, []);
    for (const row of rows) {
      const issues = flags.get(row.id);
      if (!issues) continue;
      flags.delete(row.id);
      for (const [key, items] of groups) {
        if (key === 'all' || issues.some(code => code.startsWith(key + '.'))) items.push({ row, issues });
      }
    }
    return { report, groups };
  }, [rows, scope, truncated]);
  const { classification } = report.checks;
  const items = groups.get(filter) ?? [];
  return <>
    <div className="review-filters" role="group" aria-label="Filter by issue">
      {filters.map(([key, label]) => <button key={key} type="button" aria-pressed={filter === key}
        onClick={() => setFilter(key)}>
        <strong>{groups.get(key)?.length ?? 0}</strong>{label}
      </button>)}
    </div>
    <p className="review-note" role="status">
      {report.affectedReferences} of {report.uniqueReferences} flagged. A reference can appear in several categories.
      {report.duplicateIds.length > 0 && ' Repeated IDs count once.'}
      {classification.unavailable > 0 && ' Tag data unavailable for ' + classification.unavailable + '.'}
    </p>
    {items.length > 0
      ? <ReviewList key={filter} items={items} renderReference={renderReference} />
      : <p className="review-empty">{report.affectedReferences ? 'No references match this filter.' : 'No issues found in the available data.'}</p>}
  </>;
}

function ReviewList<T extends Row>({ items, renderReference }: {
  items: { row: T; issues: readonly string[] }[];
  renderReference: (row: T) => ReactNode;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [limit, setLimit] = useState(50);
  const back = useRef<HTMLButtonElement>(null);
  const origin = useRef<HTMLButtonElement | null>(null);
  const active = items.find(item => item.row.id === chosen) ?? items[0];
  if (!active) return null;
  return <div className="review-grid" data-open={active.row.id === chosen}>
    <div className="review-list" role="group" aria-label="Flagged references">
      {items.slice(0, limit).map(({ row, issues }) => {
        const look = documentedLook(row);
        return <button key={row.id} type="button" aria-current={active.row.id === row.id}
          onClick={event => {
            origin.current = event.currentTarget;
            setChosen(row.id);
            requestAnimationFrame(() => back.current?.focus());
          }}>
          <span>
            <strong>{look !== null && Number.isSafeInteger(look) && look > 0 && 'Look ' + look + ' · '}{row.title || 'Untitled reference'}</strong>
            <small>{issueText(issues)}</small>
          </span>
          <ChevronRight size={15} aria-hidden />
        </button>;
      })}
      {items.length > limit && <button type="button" onClick={() => setLimit(limit + 50)}>Show more references</button>}
    </div>
    <div className="review-detail" key={active.row.id}>
      <button type="button" className="secondary-button review-back" ref={back} onClick={() => {
        setChosen(null);
        requestAnimationFrame(() => origin.current?.focus());
      }}><ArrowLeft size={15} aria-hidden />Back to issues</button>
      <p className="review-note review-mobile-issues">{issueText(active.issues)}</p>
      {renderReference(active.row)}
    </div>
  </div>;
}
