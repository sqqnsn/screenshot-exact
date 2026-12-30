import { useId, useState } from 'react'
import { getRouteApi, Link } from '@tanstack/react-router'
import { ArrowUpRight, Expand } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from './ui/dialog'
import { GroupPick, SelectionBar, useSelection, type Selection } from './selection'
import { TermExport } from './term-export'
import { footwearTermById } from '@/lib/footwear-glossary'
import { finishes, footwearPlates, plateFor, type FootwearPlate } from '@/lib/footwear-plates'
import { footwearDrawing, views, type View } from '@/lib/footwear-drawing'
import { footwearRecipes } from '@/lib/footwear-recipes'
import { resolveFootwear } from '@/lib/resolve-footwear'
import type { Finish } from '@/lib/shoe-art/ink'
import './footwear-atlas.css'

const archive = getRouteApi('/_authenticated/archive')
const locationFor = (plate?: string) => ({ section: 'footwear' as const, page: 0, ...(plate ? { plate } : {}) })
const angles = Object.keys(views) as View[]
type Options = { view: View; worn: boolean; finish: Finish | 'Original' }
type Settings = { options: Options; update: (changes: Partial<Options>) => void }
const finishName = (finish: Options['finish']) => finish === 'Transparent' ? 'Clear panels' : finish
const coating = (item: FootwearPlate, options: Options) =>
  options.finish === 'Original' ? item.finish : options.finish

function Drawing({ item, options }: { item: FootwearPlate; options: Options }) {
  const id = useId()
  const finish = coating(item, options)
  const label = [item.name, views[options.view] + ' view', options.worn ? 'worn' : 'shoe only',
    item.shade, finishName(finish), item.notes[options.view]].join('. ')
  const resolved = resolveFootwear(item.id, footwearRecipes)
  if (!resolved.ok) return <span className="fa-art" role="status">Artwork unavailable: {resolved.issue} at {resolved.at}.</span>
  const svg = footwearDrawing({ style: item.style, worn: options.worn, finish, parts: resolved.parts }, options.view, id)
  return <span className="fa-art" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />
}

function Controls({ options, update }: Settings) {
  return <>
    <div className="fa-controls">
      <div className="fa-segments" role="group" aria-label="Viewing angle">
        {angles.map(view => <button type="button" key={view} aria-pressed={options.view === view}
          onClick={() => update({ view })}>{views[view]}</button>)}
      </div>
      <div className="fa-segments" role="group" aria-label="Foot visibility">
        {[false, true].map(worn => <button type="button" key={String(worn)}
          aria-pressed={options.worn === worn} onClick={() => update({ worn })}>{worn ? 'Worn' : 'Shoe only'}</button>)}
      </div>
      <label className="fa-finish">Upper finish
        <select value={options.finish} onChange={e => {
          const finish = finishes.find(value => value === e.currentTarget.value) ?? 'Original'
          update({ finish })
        }}>
          <option value="Original">As drawn</option>
          {finishes.map(finish => <option key={finish} value={finish}>{finishName(finish)}</option>)}
        </select>
      </label>
    </div>
    {options.finish === 'Transparent' && <p className="fa-hint">Clear straps and side panels reveal what sits beneath them. Closed toes keep their solid caps.</p>}
  </>
}

function Caption({ item, options }: { item: FootwearPlate; options: Options }) {
  return <span className="fa-caption">{item.id} · {item.shade} · {finishName(coating(item, options))}</span>
}

function Lightbox({ items, settings }: { items: FootwearPlate[]; settings: Settings }) {
  const single = items.length === 1
  return <Dialog>
    <DialogTrigger asChild>
      <button type="button" className="secondary-button">
        <Expand aria-hidden size={15} />{single ? 'Enlarge' : 'Compare selected'}
      </button>
    </DialogTrigger>
    <DialogContent className="fa-dialog fa">
      <div>
        <DialogTitle>{single ? items[0]?.name : 'Compare footwear'}</DialogTitle>
        <DialogDescription>{single ? 'Inspect the shape and strap placement from four angles.' : 'Switch angles and finishes to study the same details on each shoe.'}</DialogDescription>
      </div>
      <Controls {...settings} />
      <div className="fa-grid" data-count={items.length}>
        {items.map(item => <figure key={item.id}>
          <Drawing item={item} options={settings.options} />
          <figcaption>
            <Caption item={item} options={settings.options} />
            {!single && <h3>{item.name}</h3>}
            <p>{item.notes[settings.options.view]}</p>
          </figcaption>
        </figure>)}
      </div>
    </DialogContent>
  </Dialog>
}

function Directory({ settings, selection }: { settings: Settings; selection: Selection }) {
  const selected = footwearPlates.filter(item => selection.has(item.id))
  const terms = [...new Set(selected.flatMap(item => item.terms))]
  return <>
    <SelectionBar selection={selection} noun="footwear plates">
      {selected.length > 1 && <Lightbox items={selected} settings={settings} />}
      {selected.length > 0 && <><span>Linked terms</span><TermExport scope="footwear" ids={terms} preselected /></>}
    </SelectionBar>
    <div className="fa-grid" data-count={selection.only ? selected.length : footwearPlates.length}>
      {footwearPlates.filter(item => selection.shows(item.id)).map(item =>
        <article key={item.id} className="eye-selectable fa-card" data-selected={selection.has(item.id)}>
          <GroupPick selection={selection} ids={[item.id]} label={'Select ' + item.name} overlay />
          <Link to="/archive" search={locationFor(item.id)} aria-label={'Study ' + item.name}>
            <Drawing item={item} options={settings.options} />
            <div className="fa-copy">
              <Caption item={item} options={settings.options} />
              <h2>{item.name}<ArrowUpRight aria-hidden size={18} /></h2>
              <p>{item.feature}</p>
            </div>
          </Link>
        </article>)}
    </div>
    <p className="fa-hint">Open a shoe for close-ups and glossary entries. Select two or three shoes to compare them.</p>
  </>
}

function Vocabulary({ item }: { item: FootwearPlate }) {
  const selection = useSelection(item.terms, item.id)
  const picked = selection.ids.length > 0
  return <section aria-label="Linked glossary entries" className="fa-vocab">
    <h2>Read the details</h2>
    <SelectionBar selection={selection} noun="linked terms">
      <TermExport scope="footwear" ids={picked ? selection.ids : item.terms} preselected={picked} />
    </SelectionBar>
    {item.terms.filter(selection.shows).map(id => {
      const term = footwearTermById.get(id)
      if (!term) return null
      return <div key={term.id} className="eye-selectable eye-choice-row" data-selected={selection.has(id)}>
        <GroupPick selection={selection} ids={[id]} label={'Select ' + term.name} />
        <details>
          <summary><strong>{term.name}</strong> · {term.category}</summary>
          <p>{term.definition}</p>
          {term.recognize && <p>{term.recognize}</p>}
          {term.caution && <p>{term.caution}</p>}
          <a className="harvester-link" href={term.sourceUrl} target="_blank" rel="noopener noreferrer">Original reference</a>
        </details>
      </div>
    })}
  </section>
}

function Study({ item, settings }: { item: FootwearPlate; settings: Settings }) {
  const { options, update } = settings
  return <>
    <div className="fa-study">
      <Drawing item={item} options={options} />
      <div className="fa-notes">
        <Caption item={item} options={options} />
        <h2>{views[options.view]} view</h2>
        <p aria-live="polite">{item.notes[options.view]}</p>
        <div className="fa-contact" role="group" aria-label="Illustrated views">
          {angles.map(view => <button key={view} type="button" onClick={() => update({ view })}
            aria-label={'Show ' + views[view] + ' view'} aria-pressed={options.view === view}>
            <Drawing item={item} options={{ ...options, view }} />{views[view]}
          </button>)}
        </div>
        <Lightbox items={[item]} settings={settings} />
      </div>
    </div>
    <nav className="fa-index" aria-label="Footwear studies">
      {footwearPlates.map(plate => <Link key={plate.id} to="/archive" search={locationFor(plate.id)}
        aria-current={item.id === plate.id ? 'page' : undefined}>{plate.id} · {plate.name}</Link>)}
    </nav>
    <Vocabulary item={item} />
  </>
}

export default function FootwearAtlas() {
  const { plate } = archive.useSearch()
  const item = plateFor(plate)
  const selection = useSelection(footwearPlates.map(entry => entry.id), 'footwear-plates')
  const [options, setOptions] = useState<Options>({ view: 'quarter', finish: 'Original', worn: false })
  const settings: Settings = { options, update: changes => setOptions(previous => ({ ...previous, ...changes })) }
  return <section className="fa" aria-label="Footwear atlas">
    <header>
      <div>
        <span className="fa-caption">VESPRÉ &nbsp; / &nbsp; THE EYE &nbsp; · &nbsp; {item ? item.id : 'Study'}</span>
        <h1>{item ? item.name : 'Footwear plates'}</h1>
        <p>{item ? item.feature : 'Three silhouettes, four angles. Follow the line from toe to heel.'}</p>
      </div>
      <div className="harvester-actions">
        {item && <Link className="secondary-button" to="/archive" search={locationFor()}>All footwear plates</Link>}
        <Link className="secondary-button" to="/archive" search={{ section: 'glossary', page: 0 }}>Footwear glossary</Link>
      </div>
    </header>
    <Controls {...settings} />
    {item ? <Study item={item} settings={settings} /> : <Directory settings={settings} selection={selection} />}
    <footer>Illustrations show possible combinations. Use a maker’s specifications for measurements and material identification. Exports contain glossary terms only.</footer>
  </section>
}
