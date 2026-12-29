import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { exportCatalog } from '@/lib/exports/catalog';
import { selectBatch } from '@/lib/exports/select-batch';
import { DownloadFile, ExportDialog } from './export-dialog';

type Props = { scope: 'footwear' | 'dresses'; ids: string[]; preselected?: boolean };

export function TermExport({ scope, ids, preselected = false }: Props) {
  return <ExportDialog
    label={preselected ? 'Export selected (' + ids.length + ')' : 'Export terms (' + ids.length + ')'} title={scope === 'footwear' ? 'Footwear terms' : 'Dress terms'}
    disabled={!ids.length}
    description={preselected
      ? "Review your selection. Only checked terms and their link IDs are included."
      : "Choose from all matching terms, including results below Show more. Studies, illustrations and notes stay out."}>
    <ChooseTerms key={JSON.stringify([ids, preselected])} preselected={preselected} scope={scope} ids={ids} />
  </ExportDialog>;
}

function ChooseTerms({ scope, ids, preselected = false }: Props) {
  const [chosen, setChosen] = useState(() => new Set(preselected || ids.length === 1 ? ids : []));
  const catalog = useQuery({
    queryKey: ['export-vocabulary', 1], queryFn: exportCatalog, staleTime: Infinity, retry: false,
  });
  if (catalog.isError) return <p role="alert">Couldn’t identify the vocabulary revision. Open The Eye over HTTPS and try again.</p>;
  if (!catalog.data) return <p role="status">Preparing vocabulary…</p>;
  const options = selectBatch(catalog.data, ids);
  if (!options.ok) return <p role="alert">Some terms are unavailable. Close and refresh before exporting.</p>;
  const result = selectBatch(catalog.data, [...chosen]);
  return <>
    <div className="harvester-actions">
      <button type="button" className="secondary-button" onClick={() => setChosen(new Set(ids))}>Select all {ids.length}</button>
      <button type="button" className="secondary-button" disabled={!chosen.size} onClick={() => setChosen(new Set())}>Clear</button>
      <span aria-live="polite">{chosen.size} selected</span>
    </div>
    <div role="group" aria-label="Available terms" className="min-w-0 border divide-y max-h-[32dvh] overflow-auto">
      {options.file.terms.map(t => <label key={t.id} className="flex gap-3 cursor-pointer items-start p-3 hover:bg-card">
        <input type="checkbox" className="mt-1 shrink-0" checked={chosen.has(t.id)}
          onChange={e => {
            const next = new Set(chosen);
            if (e.target.checked) next.add(t.id);
            else next.delete(t.id);
            setChosen(next);
          }} />
        <span className="min-w-0 [overflow-wrap:anywhere]">{t.name}
          <small className="block text-muted-foreground">{t.category} · {t.id}</small>
        </span>
      </label>)}
    </div>
    <DownloadFile name={scope} file={result.ok ? result.file : null} />
  </>;
}
