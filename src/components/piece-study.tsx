import { useRef, useState } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { changePiece, getPieceStudy } from '@/lib/pieces.functions';
import { blankPiece, draftOf, type Change, type Draft, type Entry, type Piece, type Study } from '@/lib/pieces';
import { glossaryTermById } from '@/lib/footwear-glossary';
import { GroupPick, SelectionBar, SummaryExport, useSelection } from './selection';
import { PieceEditor } from './piece-editor';
import { PiecePhotos } from './piece-photos';

const archive = getRouteApi('/_authenticated/archive');
type Editor = { id: string; revision: string | null; draft: Draft };
type Props = { referenceId: string; initialId: string | null; setGuard: (value: 'editing' | 'saving' | 'idle') => void };

export default function PieceStudy({ referenceId, initialId, setGuard }: Props) {
  const { user } = archive.useRouteContext();
  const load = useServerFn(getPieceStudy);
  const save = useServerFn(changePiece);
  const client = useQueryClient();
  const [choice, setChoice] = useState(initialId ? referenceId + '/' + initialId : '');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const query = useQuery({
    queryKey: ['piece-study', user.id, referenceId],
    queryFn: () => load({ data: { referenceId } }),
    staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: false,
  });
  const study = query.data;
  const keyOf = (e: Entry) => e.referenceId + '/' + e.piece.id;
  const selection = useSelection((study?.entries ?? []).map(keyOf), JSON.stringify([user.id, referenceId]));
  if (query.isPending) return <p role="status">Loading the photographs and inventory…</p>;
  if (!study || (query.isError && !editor)) return <div role="alert">
    Could not open this study. <button type="button" className="secondary-button" onClick={() => void query.refetch()}>Retry</button>
  </div>;
  const shown = study.entries.filter(entry => selection.shows(keyOf(entry)));
  const current = shown.find(e => keyOf(e) === choice) ?? shown[0];
  function edit(piece?: Piece) {
    setEditor(piece ? { id: piece.id, revision: piece.revision, draft: draftOf(piece) }
      : { id: crypto.randomUUID(), revision: null, draft: blankPiece(referenceId) });
    setGuard('editing'); setError('');
  }
  async function submit(change: Change) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true); setGuard('saving'); setError('');
    try {
      await save({ data: change });
      if (selection.only) selection.clear();
      setChoice(change.draft ? change.referenceId + '/' + change.id : '');
      setEditor(null);
      await Promise.all(['piece-study', 'piece-library'].map(key =>
        client.invalidateQueries({ queryKey: [key, user.id] })));
      setGuard('idle');
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not save the change.');
      setGuard(editor ? 'editing' : 'idle');
    } finally {
      setSaving(false); busy.current = false;
    }
  }
  return <>
    <div className="piece-caption">
      <div>
        <strong>{study.title}</strong>
        <p>{study.look ? 'Look ' + study.look : 'Single reference · show or look unconfirmed'} · {study.entries.length} saved · {study.photos.length} {study.photos.length === 1 ? 'photo' : 'photos'}</p>
      </div>
      {!editor && <button className="primary-button" type="button" disabled={saving || study.unreadable.includes(referenceId)}
        onClick={() => edit()}>Add piece</button>}
    </div>
    {!!study.unreadable.length && <p role="alert">Some photographs have unsupported metadata. Their inventories have been left untouched.</p>}
    {editor ? <PieceEditor initial={editor.draft} creating={editor.revision === null} study={study} saving={saving} error={error}
      onCancel={() => { setEditor(null); setError(''); setGuard('idle'); }}
      onSave={draft => void submit({ referenceId: draft.views[0]!.referenceId, id: editor.id, expectedRevision: editor.revision, draft })} />
      : <>
        {error && <p role="alert">{error}</p>}
        {saving && <p role="status">Updating the inventory…</p>}
        {current ? <>
          <SelectionBar selection={selection} noun="saved pieces" disabled={saving}>
            <SummaryExport section="pieces" rows={study.entries.filter(entry => selection.has(keyOf(entry))).map(({ piece }) => ({
              title: piece.name, group: piece.category, status: piece.status,
              detail: [study.title, study.look ? 'Look ' + study.look : 'Single reference',
                ...piece.terms.map(id => glossaryTermById.get(id)?.name ?? id)].join(' · '),
            }))} />
          </SelectionBar>
          <nav className="piece-switch" aria-label="Saved pieces">
            {shown.map(e => <div className="eye-selectable" key={keyOf(e)} data-selected={selection.has(keyOf(e))}>
              <GroupPick selection={selection} ids={[keyOf(e)]} disabled={saving} label={'Select ' + e.piece.name} />
              <button type="button" disabled={saving}
                aria-pressed={keyOf(e) === keyOf(current)} onClick={() => { setChoice(keyOf(e)); setError(''); }}>
                <small>{e.piece.category}</small>{e.piece.name}
              </button>
            </div>)}
          </nav>
          <PieceDetail key={keyOf(current)} piece={current.piece} study={study} disabled={saving}
            onEdit={() => edit(current.piece)}
            onRemove={() => void submit({ referenceId: current.referenceId, id: current.piece.id, expectedRevision: current.piece.revision, draft: null })} />
        </> : <div className="piece-layout">
          <PiecePhotos photos={study.photos} views={[{ referenceId, crop: null }]} />
          <div className="piece-description">
            <h3>What catches your eye?</h3>
            <p>Start with one piece, even if you only know its shape. Add a name and category now. You can come back to identify the designer or link another view.</p>
          </div>
        </div>}
      </>}
  </>;
}

function PieceDetail({ piece, study, disabled, onEdit, onRemove }: {
  piece: Piece; study: Study; disabled: boolean; onEdit: () => void; onRemove: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  return <div className="piece-layout">
    <PiecePhotos views={piece.views} photos={study.photos} />
    <div className="piece-description">
      <div className="eyebrow">{piece.category} · {piece.status}</div>
      <h3>{piece.name}</h3>
      {piece.identification && <p>{piece.identification}</p>}
      {!!piece.terms.length && <div className="piece-tags">
        {piece.terms.map(id => <span key={id}>{glossaryTermById.get(id)?.name ?? id}</span>)}
      </div>}
      <dl>
        {([['Materials', piece.material], ['Construction', piece.construction], ['Evidence', piece.evidence],
          ['Citation', piece.citation], ['Notes & criticism', piece.notes], ['Open questions', piece.questions]] as const)
          .map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {piece.source && <a className="harvester-link" href={piece.source} target="_blank" rel="noopener noreferrer">Open identification source ↗</a>}
      {confirm ? <div className="piece-remove">
        <p>Remove “{piece.name}” and its notes and crops? The original photographs and their tags will stay in the archive.</p>
        <div className="harvester-actions">
          <button type="button" className="primary-button" disabled={disabled} onClick={onRemove}>Confirm removal</button>
          <button type="button" className="secondary-button" disabled={disabled} onClick={() => setConfirm(false)}>Keep piece</button>
        </div>
      </div> : <div className="harvester-actions">
        <button type="button" className="secondary-button" disabled={disabled} onClick={onEdit}>Edit piece</button>
        <button type="button" className="secondary-button" disabled={disabled} onClick={() => setConfirm(true)}>Remove piece</button>
      </div>}
    </div>
  </div>;
}
