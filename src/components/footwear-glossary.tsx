import { useEffect, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { footwearPlates } from '@/lib/footwear-plates';
import { GroupPick, SelectionBar, useSelection } from './selection';
import { TermExport } from '@/components/term-export';
import { useServerFn } from '@tanstack/react-start';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { searchDressStudies, studyById } from '@/lib/dress-atlas';
import { glossaryTermById, footwearTerms, footwearTermById, readGlossaryTags, searchFootwearTerms, type GlossaryTag } from '@/lib/footwear-glossary';
import { saveReferenceGlossaryTags } from '@/lib/footwear-glossary.functions';
import type { Json } from '@/integrations/supabase/types';
import studies from '@/data/footwear/studies.json';
import sources from '@/data/footwear/sources.json';
import plates from '@/data/footwear/plates.json';
import manifest from '@/data/footwear/manifest.json';

const categories = [...new Set(footwearTerms.map(term => term.category))].sort();
const sourceById = new Map(sources.map(source => [source.id, source]));
const plateById = new Map(plates.map(plate => [plate.id, plate]));
const studiesByTerm = new Map<string, typeof studies>();
for (const study of studies) {
  studiesByTerm.set(study.termId, [...(studiesByTerm.get(study.termId) ?? []), study]);
}

export function FootwearGlossary() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [limit, setLimit] = useState(40);
  const matches = useMemo(() => searchFootwearTerms(query, category), [query, category]);
  const shown = matches.slice(0, limit);
  const selection = useSelection(shown.map(term => term.id), JSON.stringify([query, category]));
  const picked = selection.ids.length > 0;
  return <section>
    <div className="page-heading"><div><div className="eyebrow">REFERENCE LIBRARY</div>
      <h1>Footwear glossary</h1><p>Browse the vocabulary used to classify footwear in The Eye.</p></div>
      <Link className="secondary-button" to="/archive" search={{ section: 'footwear', page: 0 }}>Footwear plates</Link>
    </div>
    <p><a className="harvester-link" href={manifest.origin} target="_blank" rel="noopener noreferrer">VESPRÉ Shoe Reference</a>
      {' · '}{manifest.glossaryEntries} glossary entries · {manifest.studies} studies · {manifest.plates} plates</p>
    <div className="archive-form">
      <label>Search terms<input value={query} onChange={e => { setQuery(e.target.value); setLimit(40); }} placeholder="Try stiletto, slingback or toe" /></label>
      <label>Category<select value={category} onChange={e => { setCategory(e.target.value); setLimit(40); }}>
        <option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}
      </select></label>
    </div>
    <p aria-live="polite">{matches.length} matching terms</p>
    <SelectionBar selection={selection} noun="footwear terms">
      <TermExport scope="footwear" ids={picked ? selection.ids : matches.map(term => term.id)} preselected={picked} />
    </SelectionBar>
    <div className="harvester-panel">{shown.filter(term => selection.shows(term.id)).map(term =>
      <div className="eye-selectable eye-choice-row" data-selected={selection.has(term.id)} key={term.id}>
        <GroupPick selection={selection} ids={[term.id]} label={'Select ' + term.name} />
        <details style={{ padding: '0.75rem 0' }}>
          <summary><strong>{term.name}</strong> · {term.category}</summary>
          <p>{term.definition}</p>
          {footwearPlates.filter(plate => plate.terms.includes(term.id)).map(plate =>
            <p key={plate.id}><Link className="harvester-link" to="/archive"
              search={{ section: 'footwear', page: 0, plate: plate.id }}>
              {plate.id} · Study the {plate.name.toLowerCase()}
            </Link></p>)}
          {term.recognize && <p><strong>Recognize</strong> {term.recognize}</p>}
          {term.caution && <p><strong>Distinction</strong> {term.caution}</p>}
          {!!term.aliases.length && <p><strong>Also called</strong> {term.aliases.join(', ')}</p>}
          {!!term.related.length && <p><strong>Related</strong> {term.related.map(id => footwearTermById.get(id)?.name).filter(Boolean).join(' · ')}</p>}
          {!!term.plateIds.length && <p><strong>Plates</strong> {term.plateIds.map(id => plateById.get(id)?.title).filter(Boolean).join(' · ')}</p>}
          {(studiesByTerm.get(term.id) ?? []).map(study => <details key={study.collection + ':' + study.record.id}>
            <summary>Study · {study.collection} · {study.record.name}</summary>
            <p>{study.record.definition}</p><p>{study.record.recognize}</p><p>{study.record.caution}</p>
            <ul>{(study.record.breakdown ?? []).map(topic => <li key={topic}>{topic}</li>)}</ul>
            <a className="harvester-link" href={study.sourceUrl} target="_blank" rel="noopener noreferrer">Open original study</a>
          </details>)}
          {term.sourceIds.map(id => { const source = sourceById.get(id); return source ? <p key={id}>
            <a className="harvester-link" href={source.url} target="_blank" rel="noopener noreferrer">{source.publisher} · {source.title}</a>
          </p> : null; })}
          <a className="harvester-link" href={term.sourceUrl} target="_blank" rel="noopener noreferrer">Open original reference</a>
        </details>
      </div>)}</div>
    {!selection.only && limit < matches.length && <button className="secondary-button" onClick={() => setLimit(n => n + 40)}>Show more</button>}
  </section>;
}

export function ReferenceGlossaryTags({ referenceId, metadata, disabled }: {
  referenceId: string; metadata: Json; disabled: boolean;
}) {
  const [saved, setSaved] = useState(() => readGlossaryTags(metadata));
  const [tags, setTags] = useState<GlossaryTag[]>([]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const save = useServerFn(saveReferenceGlossaryTags);
  const client = useQueryClient();
  useEffect(() => { setSaved(readGlossaryTags(metadata)); }, [metadata]);
  const [scope, setScope] = useState('all');
  const matches = useMemo(() => {
    if (!query.trim()) return [];
    const shoes = scope === 'dresses' ? [] : searchFootwearTerms(query);
    const dresses = scope === 'footwear' ? [] : searchDressStudies(query).map(result => result.term);
    return [...dresses.slice(0, 20), ...shoes.slice(0, 20), ...dresses.slice(20), ...shoes.slice(20)];
  }, [query, scope]);
  function start() {
    setTags(saved.map(tag => ({ ...tag }))); setQuery(''); setScope('all'); setError(''); setOpen(true);
  }
  function toggle(id: string) {
    setTags(previous => previous.some(t => t.termId === id) ? previous.filter(t => t.termId !== id)
      : previous.length < 40 ? [...previous, { termId: id, status: 'observed', evidence: '' }] : previous);
  }
  function change(id: string, patch: Partial<GlossaryTag>) {
    setTags(previous => previous.map(tag => tag.termId === id ? { ...tag, ...patch } : tag));
  }
  async function submit() {
    setSaving(true); setError('');
    try {
      await save({ data: { referenceId, tags, expectedTags: saved } });
      setSaved(tags); setOpen(false);
      await Promise.all(['harvester', 'collection-references', 'imported-collection'].map(key =>
        client.invalidateQueries({ queryKey: [key] })));
    } catch (e) { setError(e instanceof Error ? e.message : 'Tags could not be saved.'); }
    finally { setSaving(false); }
  }
  return <div>
    {!!saved.length && <p><strong>Reference tags</strong> {saved.map(tag => glossaryTermById.get(tag.termId)?.name).filter(Boolean).join(' · ')}</p>}
    <button type="button" className="secondary-button" disabled={disabled} onClick={start}>Edit dress &amp; footwear tags</button>
    <Dialog open={open} onOpenChange={value => { if (!saving) setOpen(value); }}>
      <DialogContent className="archive-dialog" style={{ maxHeight: '85vh', overflowY: 'auto' }}>
        <DialogTitle>Tag reference</DialogTitle>
        <DialogDescription>Tag the whole reference. Describe the visible feature or cite a source. Leave unknown details untagged.</DialogDescription>
        <div className="archive-form">
          <label>Vocabulary<select value={scope} onChange={e => setScope(e.target.value)}>
            <option value="all">Dresses and footwear</option>
            <option value="dresses">Dresses</option><option value="footwear">Footwear</option>
          </select></label>
          <label>Find a term<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search names, aliases or definitions" /></label>
          {query.trim() && <div style={{ maxHeight: 180, overflowY: 'auto' }}>
            {!matches.length && <p>No matching terms.</p>}
            {matches.map(term => <label key={term.id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" style={{ width: 'auto' }} disabled={tags.length >= 40 && !tags.some(t => t.termId === term.id)} checked={tags.some(t => t.termId === term.id)} onChange={() => toggle(term.id)} />
              {term.name} · {term.category}
            </label>)}
          </div>}
          {tags.length >= 40 && <p role="status">This reference has reached the 40-tag limit.</p>}
          {tags.map(tag => <div key={tag.termId}>
            <strong>{glossaryTermById.get(tag.termId)?.name}</strong> · {glossaryTermById.get(tag.termId)?.category}{' '}
            <button type="button" className="secondary-button" onClick={() => toggle(tag.termId)}>Remove</button>
            {tag.termId.startsWith('dress:') && <p>{studyById.get(tag.termId.slice(6))?.distinction}</p>}
            <label>Evidence status<select value={tag.status} onChange={e => change(tag.termId, { status: e.target.value as GlossaryTag['status'] })}>
              <option value="observed">Observed</option><option value="documented">Documented</option><option value="inferred">Inferred</option>
            </select></label>
            <label>Evidence note<input maxLength={500} value={tag.evidence} onChange={e => change(tag.termId, { evidence: e.target.value })} /></label>
          </div>)}
          {error && <p role="alert">{error}</p>}
          <button type="button" className="primary-button" disabled={saving} onClick={() => void submit()}>{saving ? 'Saving…' : 'Save tags'}</button>
        </div>
      </DialogContent>
    </Dialog>
  </div>;
}
