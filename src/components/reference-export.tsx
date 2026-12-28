import { useState } from 'react';
import { citationUrl, exportReferences, type RefRow } from '@/lib/exports/export-references';
import { DownloadFile, ExportDialog } from './export-dialog';

type Reference = RefRow & { source_url: string; license_url: string };
type Collection = { count: number; loadAll: () => Promise<Reference[]> };
type Props = { rows: Reference[]; disabled: boolean; collection?: Collection | undefined };

export function ReferenceExport({ rows, disabled, collection }: Props) {
  const label = collection ? 'Export references' : 'Export selected';
  return <ExportDialog label={label} title="Reference metadata" disabled={disabled || !rows.length}
    description="The file includes credits, licenses and rights, even for restricted references. Only documented looks keep their numbers. Images, tags and private notes stay out.">
    <ReferenceScope key={JSON.stringify([collection?.count, rows.map(r => r.id)])}
      rows={rows} disabled={disabled} collection={collection} />
  </ExportDialog>;
}

function ReferenceScope({ rows, disabled, collection }: Props) {
  const [all, setAll] = useState<Reference[] | 'loading' | 'error' | null>(null);
  async function loadCollection(scope: Collection) {
    setAll('loading');
    try {
      const records = await scope.loadAll();
      const ids = new Set(records.map(r => r.id));
      if (records.length !== scope.count || ids.size !== scope.count || rows.some(r => !ids.has(r.id))) {
        setAll('error');
        return;
      }
      setAll(records);
    } catch {
      setAll('error');
    }
  }

  if (disabled) return <p role="status">Waiting for the archive to finish updating…</p>;
  if (all === 'loading') return <p role="status">Loading the listed references across all pages…</p>;
  const current = Array.isArray(all) ? all : rows;
  return <>
    <div className="harvester-actions">
      <span>{current.length} {current.length === 1 ? 'reference' : 'references'}
        {collection && (current.length === collection.count ? ' · All listed' : ' · This page')}
      </span>
      {collection && collection.count > rows.length && (
        all ? <button type="button" className="secondary-button" onClick={() => setAll(null)}>Use this page</button>
        : <button type="button" className="secondary-button" onClick={() => void loadCollection(collection)}>
          Use all {collection.count} listed references
        </button>
      )}
    </div>
    {all === 'error'
      ? <p role="alert">Couldn’t load a complete set. Refresh the collection or choose this page.</p>
      : <ReviewReferences key={all ? 'all' : 'page'} rows={current} />}
  </>;
}

function ReviewReferences({ rows }: { rows: Reference[] }) {
  // Bind consent to the exact link as well as its field and reference. A
  // refreshed URL never inherits an earlier approval.
  const [approved, setApproved] = useState(() => new Set<string>());
  const candidates = rows.map(row => ({
    id: row.id, title: row.title,
    source: citationUrl(row.source_url), license: citationUrl(row.license_url),
  }));
  const approvals = candidates.map(({ id, source, license }) => ({
    id,
    sourceUrl: approved.has(JSON.stringify([id, 'Source', source])) ? source : null,
    licenseUrl: approved.has(JSON.stringify([id, 'License', license])) ? license : null,
  }));
  const file = exportReferences(rows, approvals);
  const available = candidates.filter(c => c.source || c.license);
  const included = approvals.reduce((n, c) => n + Number(!!c.sourceUrl) + Number(!!c.licenseUrl), 0);

  return <>
    {available.length > 0 && <details className="min-w-0">
      <summary className="cursor-pointer">Citation links · {included} included</summary>
      <p className="text-muted-foreground my-2 text-xs">Only check public links you’ve reviewed. Leave private or temporary URLs unchecked.</p>
      <div className="border divide-y max-h-[30dvh] overflow-auto">
        {available.map(({ id, title, source, license }) => <div key={id} className="grid gap-2 p-3 [overflow-wrap:anywhere]">
          <strong>{title}</strong>
          {([['Source', source], ['License', license]] as const).map(([label, url]) => {
            if (!url) return null;
            const key = JSON.stringify([id, label, url]);
            return <label key={key} className="flex gap-2 items-start cursor-pointer text-xs">
              <input type="checkbox" checked={approved.has(key)} onChange={e => {
                const next = new Set(approved);
                if (e.target.checked) next.add(key);
                else next.delete(key);
                setApproved(next);
              }} />
              <span>{label} · {url}</span>
            </label>;
          })}
        </div>)}
      </div>
    </details>}
    <DownloadFile name="references" file={file} />
  </>;
}
