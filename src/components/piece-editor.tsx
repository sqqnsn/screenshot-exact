import { useState } from 'react';
import { glossaryTermById, searchFootwearTerms } from '@/lib/footwear-glossary';
import { searchDressStudies } from '@/lib/dress-atlas';
import { categories, statuses, draftSchema, type Draft, type Study } from '@/lib/pieces';
import { PiecePhotos } from './piece-photos';

export function TermPicker({ values, onChange }: { values: string[]; onChange: (ids: string[]) => void }) {
  const [query, setQuery] = useState('');
  const matches = query.trim() ? [...searchFootwearTerms(query).slice(0, 8),
    ...searchDressStudies(query).slice(0, 8).map(r => r.term)] : [];
  return <div className="piece-terms">
    <label>Dress and footwear terms
      <input value={query} placeholder="Search the glossary" onChange={e => setQuery(e.target.value)} />
    </label>
    {!!values.length && <div className="harvester-actions">{values.map(id => {
      const label = glossaryTermById.get(id)?.name ?? id;
      return <button key={id} className="secondary-button" type="button" aria-label={'Remove ' + label}
        onClick={() => onChange(values.filter(k => k !== id))}>{label} ×</button>;
    })}</div>}
    {!!query.trim() && <div className="piece-term-results">
      {!matches.length && <p>No matching terms. You can save the piece without tags.</p>}
      {matches.map(term => <button key={term.id} type="button" disabled={values.includes(term.id) || values.length >= 40}
        onClick={() => { onChange([...values, term.id]); setQuery(''); }}>
        {term.name} <small>{term.category}</small>
      </button>)}
    </div>}
  </div>;
}

export function PieceEditor({ study, initial, creating, saving, error, onCancel, onSave }: {
  study: Study; initial: Draft; creating: boolean; saving: boolean; error: string;
  onCancel: () => void; onSave: (draft: Draft) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [problem, setProblem] = useState('');
  const edit = (next: Partial<Draft>) => { setProblem(''); setDraft(previous => ({ ...previous, ...next })); };
  return <form onSubmit={event => {
    event.preventDefault();
    const result = draftSchema.safeParse(draft);
    if (!result.success) { setProblem(result.error.issues[0]?.message ?? 'Please check this piece.'); return; }
    if (study.unreadable.includes(result.data.views[0]!.referenceId)) {
      setProblem('The primary photograph has an unreadable inventory. Select another view.'); return;
    }
    onSave(result.data);
  }}>
    <fieldset disabled={saving} className="piece-layout">
      <PiecePhotos photos={study.photos} views={draft.views} creating={creating} onChange={views => edit({ views })} />
      <div className="piece-fields">
        <label>Piece name<input required maxLength={140} value={draft.name} placeholder="e.g. Black slingback sandal"
          onChange={event => edit({ name: event.target.value })} /></label>
        <div className="piece-duo">
          <label>Category<select value={draft.category} onChange={e => edit({ category: e.target.value as Draft['category'] })}>
            {categories.map(name => <option key={name}>{name}</option>)}
          </select></label>
          <label>Identification status<select value={draft.status} onChange={e => edit({ status: e.target.value as Draft['status'] })}>
            {statuses.map(name => <option key={name}>{name}</option>)}
          </select></label>
        </div>
        <label>Designer or product<input value={draft.identification} maxLength={240} placeholder="Leave unknown details blank"
          onChange={e => edit({ identification: e.target.value })} /></label>
        <TermPicker values={draft.terms} onChange={terms => edit({ terms })} />
        <label>What supports the identification?
          <textarea rows={2} maxLength={1500} placeholder="What you saw, inferred or found in a source" value={draft.evidence}
            onChange={e => edit({ evidence: e.target.value })} />
        </label>
        {draft.status === 'Documented' && <p className="piece-hint">Include a citation or a source link. The reference credit alone does not identify a product.</p>}
        <label>Citation<input value={draft.citation} maxLength={500} placeholder="Show notes, product listing or catalogue page"
          onChange={e => edit({ citation: e.target.value })} /></label>
        <label>Source link<input type="url" value={draft.source} maxLength={2048} placeholder="https://"
          onChange={e => edit({ source: e.target.value })} /></label>
        <details className="piece-more" open={!!(initial.material || initial.construction || initial.notes || initial.questions)}>
          <summary>Materials, construction &amp; private notes</summary>
          <label>Materials<input value={draft.material} maxLength={400} onChange={e => edit({ material: e.target.value })} /></label>
          <label>Construction<textarea rows={2} value={draft.construction} maxLength={800} onChange={e => edit({ construction: e.target.value })} /></label>
          <label>Notes &amp; criticism<textarea rows={3} value={draft.notes} maxLength={3000} onChange={e => edit({ notes: e.target.value })} /></label>
          <label>Open questions<textarea rows={2} value={draft.questions} maxLength={1000} onChange={e => edit({ questions: e.target.value })} /></label>
        </details>
        {(problem || error) && <p role="alert">{problem || error}</p>}
        <div className="harvester-actions">
          <button type="submit" className="primary-button">{saving ? 'Saving…' : 'Save piece'}</button>
          <button type="button" className="secondary-button" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </fieldset>
  </form>;
}
