import { useId, useState } from 'react';
import { getRouteApi, Link } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight, ArrowUpRight, Search } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { GroupPick, SelectionBar, SummaryExport, useSelection, type Selection } from './selection';
import { TermExport } from '@/components/term-export';
import { dressTagId, dressChapters, chapterById, dressLabel, dressStudies, studyById, sourceById, searchDressStudies, type DressStudy, type DressChapter } from '@/lib/dress-atlas';
import { dressDrawing } from '@/lib/dress-drawing';
import './dress-atlas.css';

const archive = getRouteApi('/_authenticated/archive');
const plateSearch = (plate: string) => ({ section: 'dresses' as const, page: 0, plate });
const variantCount = dressStudies.reduce((sum, item) => sum + item.variants.length, 0);
function Drawing({ art, crop, label }: { art: string; crop: string; label: string }) {
  const id = useId();
  // Only packaged drawing recipes and crop names reach the renderer. All
  // labels, archive data and user text stay in ordinary React text nodes.
  return <span role="img" aria-label={label} className="da-drawing"
    dangerouslySetInnerHTML={{ __html: dressDrawing(art, crop, id) }} />;
}

function Crosslinks({ ids }: { ids: string[] }) {
  return <div className="da-links">{ids.map(id => <Link key={id} to="/archive" search={plateSearch(id)}>
    <em>{id}</em> {dressLabel(id)} <ChevronRight size={14} />
  </Link>)}</div>;
}

function References({ ids }: { ids: string[] }) {
  return <section className="da-refs"><h3>Objects &amp; reading</h3>
    <p>Use these records for comparison. The drawings are independent studies of form.</p>
    {ids.map(id => {
      const record = sourceById.get(id);
      return record && <a key={id} href={record.url} target="_blank" rel="noopener noreferrer">
        <small>{record.owner}</small><span><b>{record.label}</b> <ArrowUpRight size={14}/><br />{record.note}</span>
      </a>;
    })}
  </section>;
}

function Directory() {
  const selection = useSelection(dressChapters.map(c => c.id), 'chapters');
  const picked = selection.ids.length > 0;
  const terms = picked ? dressChapters.filter(c => selection.has(c.id)).flatMap(c => c.entries) : dressStudies;
  const samples = [3, 2, 4, 4, 5, 4, 10, 6, 2, 4, 5, 3, 1, 5, 3, 7];
  return <>
    <div className="da-feature">
      <div><small>Study by component</small><h2>Read a dress in four parts</h2>
        <p>Start with the bodice, then isolate the sleeves, skirt and collar. Record where each piece meets the next. Use neckline and waistline to describe the joins.</p>
        <Crosslinks ids={['D07', 'D06', 'D08', 'D16']} />
      </div>
      <div className="da-triptych">{['milk puffsmall full','milk puffsmall tier','milk peasant tier'].map((art,i) =>
        <Drawing key={art} art={art} crop="figure" label={['Full skirt','Tiered skirt','Tiered skirt and longer sleeves'][i]!} />)}</div>
    </div>
    <h3>Guided studies</h3>
    <Crosslinks ids={['D01', 'D05', 'D05.06', 'D02.03', 'D10.03', 'D10.05']} />
    <h2>All chapters</h2>
    <SelectionBar selection={selection} noun="chapters">
      <TermExport scope="dresses" ids={terms.map(dressTagId)} preselected={picked} />
    </SelectionBar>
    <div className="da-index">{dressChapters.map((c,i) => selection.shows(c.id) && (
      <div className="eye-selectable" key={c.id} data-selected={selection.has(c.id)}>
        <GroupPick selection={selection} ids={[c.id]} label={'Select chapter ' + c.name} />
        <Link to="/archive" search={plateSearch(c.id)}>
          <Drawing art={c.entries[samples[i]!]!.art} crop="figure" label={c.name} />
          <div><small>{c.id} · {c.entries.length} studies</small><h3>{c.name}</h3><p>{c.lead}</p></div>
        </Link>
      </div>
    ))}</div>
    <details className="da-method"><summary>Classification and sources</summary>
      <p>Tag the shape you can see. Use Documented for a maker or object record, Observed for visible details and Inferred for a reasoned interpretation. Omit an unknown feature. A hidden seam, fiber, exact cut or date needs independent evidence.</p>
      <p>These component groups were compared with Dressmaker’s community catalogs. Game-specific style scores and fictional names are outside the vocabulary.</p>
      <div className="da-links">{['bodices','sleeves','skirts','collars'].map(part=><a key={part} target="_blank" rel="noopener noreferrer"
        href={'https://dressmakerwiki.com/patterns/'+part}>{part} <ArrowUpRight size={14}/></a>)}</div>
      <References ids={[...sourceById.keys()]} />
    </details>
  </>;
}

function Card({ entry, chapter, pick, selection }: { selection: Selection; entry: DressStudy; chapter: DressChapter; pick: (s: DressStudy) => void }) {
  const id = dressTagId(entry);
  return <article className="da-card eye-selectable" data-selected={selection.has(id)}>
    <GroupPick selection={selection} ids={[id]} label={'Select ' + entry.name} />
    <Link to="/archive" search={plateSearch(entry.id)}>
      <Drawing art={entry.art} crop={entry.crop} label={entry.name}/>
      <div><small>{entry.id} · {chapter.name}</small>
        <h3>{entry.name}</h3><p>{entry.definition}</p></div>
    </Link>
    <div className="da-card-foot"><Link to="/archive" search={plateSearch(entry.id)}>{entry.variants.length} variations <ChevronRight size={14}/></Link>
      <button type="button" aria-label={`Compare ${entry.name}`} onClick={() => pick(entry)}>Compare</button></div>
  </article>;
}

function Gallery({ entries, scope, limit = entries.length, onMore }: {
  entries: DressStudy[]; scope: string; limit?: number; onMore?: () => void;
}) {
  const shown = entries.slice(0, limit);
  const selection = useSelection(shown.map(dressTagId), scope);
  const selected = shown.filter(entry => selection.has(dressTagId(entry)));
  const picked = selected.length > 0;
  const [first, setFirst] = useState<DressStudy | null>(null);
  const [other, setOther] = useState('');
  const second = studyById.get(other);
  return <>
    <SelectionBar selection={selection} noun="dress studies">
      {selected.length === 2 && <button type="button" className="secondary-button" onClick={() => {
        setFirst(selected[0]!);
        setOther(selected[1]!.id);
      }}>Compare selected</button>}
      <TermExport scope="dresses" ids={picked ? selection.ids : entries.map(dressTagId)} preselected={picked} />
    </SelectionBar>
    <div className="da-grid">{(selection.only ? selected : shown).map(entry => <Card key={entry.id} entry={entry} selection={selection}
      chapter={chapterById.get(entry.id.slice(0,3))!}
      pick={item => {
        setFirst(item);
        const family = chapterById.get(item.id.slice(0,3))!.entries;
        const next = family[(family.indexOf(item)+1)%family.length]!;
        setOther(next.id);
      }}/>)}</div>
    {!selection.only && onMore && limit < entries.length &&
      <button type="button" className="secondary-button" onClick={onMore}>Show more</button>}
    <Dialog open={!!first} onOpenChange={v => { if (!v) setFirst(null); }}>
      <DialogContent className="archive-dialog da-dialog" aria-describedby={undefined}>
        <DialogTitle>Compare with {first?.name}</DialogTitle>
        <select aria-label="Second study" value={other} onChange={e => setOther(e.target.value)}>
          {dressChapters.map(c => <optgroup key={c.id} label={c.name}>{c.entries.map(e =>
            <option key={e.id} value={e.id} disabled={e.id===first?.id}>{e.id} · {e.name}</option>)}</optgroup>)}
        </select>
        {first && second && <div className="da-duo">{[first,second].map(entry=><div key={entry.id}>
          <Drawing art={entry.art} crop={entry.crop===first.crop && entry.crop===second.crop ? entry.crop : 'figure'} label={entry.name}/>
          <strong>{entry.name}</strong><p>{entry.distinction}</p>
          <Link to="/archive" search={plateSearch(entry.id)} onClick={()=>setFirst(null)}>Open {entry.id} →</Link>
        </div>)}</div>}
      </DialogContent>
    </Dialog>
  </>;
}

function Chapter({ chapter }: { chapter: DressChapter }) {
  return <>
    <div className="da-lede"><h2>{chapter.id} · {chapter.name}</h2><p>{chapter.guide}</p></div>
    <Gallery entries={chapter.entries} scope={chapter.id} />
    <h3>Continue studying</h3><Crosslinks ids={chapter.links} />
    <References ids={chapter.sources} />
  </>;
}

function Study({ study, chapter }: { study: DressStudy; chapter: DressChapter }) {
  const [selected,setSelected] = useState(0);
  const [whole,setWhole] = useState(false);
  const options = study.variants;
  const selection = useSelection(options.map(option => option.name), study.id);
  const current = selection.only && !selection.has(options[selected]!.name)
    ? options.findIndex(option => selection.has(option.name)) : selected;
  const variant = options[current]!;
  const position = chapter.entries.indexOf(study);
  const previous = chapter.entries[position-1], next = chapter.entries[position+1];
  return <>
    <div className="da-steps">
      {previous ? <Link to="/archive" search={plateSearch(previous.id)}><ChevronLeft size={14}/>{previous.name}</Link> : <span/>}
      {next && <Link to="/archive" search={plateSearch(next.id)}>{next.name}<ChevronRight size={14}/></Link>}
    </div>
    <div className="da-detail">
      <div>
        <div className="da-main">
          <Drawing art={variant.art} crop={whole?'figure':study.crop} label={variant.name}/>
          <div><strong>{variant.name}</strong><span>{current+1} / {options.length}</span></div>
          {variant.note && <p>{variant.note}</p>}
        </div>
        {study.crop!=='figure' && <button type="button" className="da-switch" aria-pressed={whole} onClick={()=>setWhole(!whole)}>{whole?'Show detail':'Show on full figure'}</button>}
      </div>
      <div><small>{study.id} · {chapter.name}</small><h2>{study.name}</h2>
        <p className="da-definition">{study.definition}</p>
        {study.aliases.length>0 && <p>Search terms · {study.aliases.join(' · ')}</p>}
        <dl>{[['What distinguishes it',study.distinction],['Construction cues',study.construction],['Styling exercise',study.styling]].map(([key,text])=>
          <div key={key}><dt>{key}</dt><dd>{text}</dd></div>)}</dl>
      </div>
    </div>
    <h3>Compare variations</h3>
    <SelectionBar selection={selection} noun="variations">
      <SummaryExport section="variations" rows={options.filter(option => selection.has(option.name)).map(option => ({
        title: option.name, group: study.name, detail: chapter.name, status: study.id,
      }))} />
    </SelectionBar>
    <div className="da-variants">{options.map((v,i) => selection.shows(v.name) && (
      <div className="eye-selectable" key={v.name} data-selected={selection.has(v.name)}>
        <GroupPick selection={selection} ids={[v.name]} label={'Select ' + v.name} />
        <button type="button" aria-pressed={i === current} onClick={() => setSelected(i)}>
          <Drawing art={v.art} crop={study.crop} label={v.name}/><span>{v.name}</span>{v.note && <p>{v.note}</p>}
        </button>
      </div>
    ))}</div>
    <p className="da-tip">In a reference, tag <b>{study.name}</b> under <b>Dress · {chapter.name}</b>. Put the variation in the evidence note and leave unconfirmed details open.</p>
    <h3>Related plates</h3><Crosslinks ids={study.links} />
    <References ids={study.sources} />
  </>;
}

export default function DressAtlas() {
  const {plate=''}=archive.useSearch();
  const [raw,setRaw]=useState('');
  const [count,setCount]=useState(24);
  const entry=studyById.get(plate);
  const chapter=chapterById.get(entry?entry.id.slice(0,3):plate);
  const query=raw.trim();
  const hits=query?searchDressStudies(query):[];
  return <section className="da">
    <header><div><small>VESPRÉ &nbsp; / &nbsp; THE EYE &nbsp; · &nbsp; REFERENCE LIBRARY</small>
      <h1>Dress plates</h1>
      <p>{dressChapters.length} chapters · {dressStudies.length} studies · {variantCount} illustrated variations</p>
    </div>
    <label className="da-search"><Search size={17} aria-hidden="true"/><input type="search" value={raw} aria-label="Search all dress plates"
      placeholder="Try midi, Juliet or D05.06" onChange={e=>{setRaw(e.target.value); setCount(24);}}/></label></header>
    <nav aria-label="Dress plates"><Link to="/archive" search={plateSearch('')} onClick={()=>setRaw('')}>All chapters</Link>
      {chapter && <Link to="/archive" search={plateSearch(chapter.id)} onClick={()=>setRaw('')}> / {chapter.name}</Link>}
      {entry && <span> / {entry.name}</span>}
      {!query && entry && <div className="ml-auto"><TermExport scope="dresses" ids={[dressTagId(entry)]} /></div>}
    </nav>
    {query ? <div onClick={event => { if ((event.target as Element).closest('a')) setRaw(''); }}><p aria-live="polite">{hits.length} matching studies across all chapters</p>
      <Gallery key="search" entries={hits.map(result => result.study)} scope={query} limit={count} onMore={()=>setCount(count+24)}/>
      {!hits.length && <button type="button" className="da-switch" onClick={()=>setRaw('')}>Clear search</button>}</div> :
      chapter ? entry ? <Study key={entry.id} study={entry} chapter={chapter}/> : <Chapter chapter={chapter}/> : <Directory/>}
  </section>;
}
