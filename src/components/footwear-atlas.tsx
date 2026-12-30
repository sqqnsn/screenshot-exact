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
import {
  chapterNames, chapterFor, chapterTerms, termsForUnit, isChapterKey, lessonLinks, lessonFor,
  footwearChapters, footwearLessons, isLessonKey, type ChapterKey, type LessonKey,
} from '@/lib/footwear-learning'
import './footwear-atlas.css'

const archive = getRouteApi('/_authenticated/archive')
const locationFor = (plate?: string) => ({ section: 'footwear' as const, page: 0, ...(plate ? { plate } : {}) })
const chapterLocation = (chapter: ChapterKey, term?: string) => ({
  section: 'footwear' as const, page: 0, chapter, ...(term ? { term } : {}),
})
const lessonLocation = (lesson: LessonKey) => ({ section: 'footwear' as const, page: 0, lesson })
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

function LearningIndex() {
  return <section className="fa-learning" aria-label="Footwear learning">
    <h2>Study the details</h2>
    <nav className="fa-index" aria-label="Footwear chapters">
      {(Object.keys(chapterNames) as ChapterKey[]).map(key =>
        <Link key={key} to="/archive" search={chapterLocation(key)}>{chapterNames[key]}</Link>)}
    </nav>
    <h3>Guided comparisons</h3>
    <nav className="fa-index" aria-label="Guided comparisons">
      {footwearLessons.map(lesson => isLessonKey(lesson.key) &&
        <Link key={lesson.key} to="/archive" search={lessonLocation(lesson.key)}>{lesson.title}</Link>)}
    </nav>
  </section>
}

function ChapterStudy({ chapter, term }: { chapter: ChapterKey; term: string | undefined }) {
  const data = chapterFor(chapter)
  const ids = chapterTerms(chapter)
  const selection = useSelection(ids, chapter)
  const active = term && ids.includes(term) ? footwearTermById.get(term) : undefined
  const picked = selection.ids.length > 0
  if (!data) return <p role="status">Chapter unavailable.</p>
  return <section className="fa-learning" aria-label="Footwear chapter">
    <Link className="secondary-button" to="/archive" search={locationFor()}>All footwear studies</Link>
    <h2>{chapterNames[chapter]}</h2>
    <h3>{data.lead}</h3>
    <p>{data.guide}</p>
    <nav className="fa-index" aria-label="Starting terms">
      {data.start.map(id => <Link key={id} to="/archive" search={chapterLocation(chapter, id)}
        aria-current={term === id ? 'page' : undefined}>{footwearTermById.get(id)?.name ?? id}</Link>)}
    </nav>
    {active && <section className="fa-notes" aria-label="Selected glossary term">
      <h3>{active.name}</h3><p>{active.definition}</p>
      {active.recognize && <p>{active.recognize}</p>}
      {active.caution && <p>{active.caution}</p>}
      <a className="harvester-link" href={active.sourceUrl} target="_blank" rel="noopener noreferrer">Original reference</a>
      <TermExport scope="footwear" ids={[active.id]} preselected />
    </section>}
    <SelectionBar selection={selection} noun="chapter terms">
      <TermExport scope="footwear" ids={picked ? selection.ids : ids} preselected={picked} />
    </SelectionBar>
    {data.units.map(unit => {
      const members = termsForUnit(unit).map(id => footwearTermById.get(id)).filter(item => item !== undefined)
      const visible = members.filter(item => selection.shows(item.id))
      if (!visible.length) return null
      return <details key={unit} className="fa-unit">
        <summary>{members[0]?.category ?? 'Details'} · {members.length} terms</summary>
        {visible.map(item =>
          <div className="eye-selectable eye-choice-row" key={item.id} data-selected={selection.has(item.id)}>
            <GroupPick selection={selection} ids={[item.id]} label={'Select ' + item.name} />
            <Link to="/archive" search={chapterLocation(chapter, item.id)}>{item.name}</Link>
          </div>)}
      </details>
    })}
    <nav className="fa-index" aria-label="Related chapters">
      {data.next.filter(isChapterKey).map(key =>
        <Link key={key} to="/archive" search={chapterLocation(key)}>{chapterNames[key]}</Link>)}
    </nav>
  </section>
}

function LessonStudy({ lesson }: { lesson: LessonKey }) {
  const copy = lessonFor(lesson)
  const link = lessonLinks[lesson]
  const [options, setOptions] = useState<Options>({ view: link.view, worn: true, finish: 'Original' })
  const [revealed, setRevealed] = useState(false)
  const settings: Settings = { options, update: changes => setOptions(previous => ({ ...previous, ...changes })) }
  const left = plateFor(link.left), right = plateFor(link.right)
  if (!copy || !left || !right) return <p role="status">Comparison artwork is unavailable.</p>
  const focal = footwearTermById.get(link.focal)
  return <section className="fa-learning" aria-label="Guided footwear comparison">
    <Link className="secondary-button" to="/archive" search={locationFor()}>All footwear studies</Link>
    <h2>{copy.title}</h2>
    <h3>{copy.question}</h3><p>{copy.look}</p>
    <Controls {...settings} />
    <div className="fa-index">
      <button type="button" className="secondary-button" onClick={() => settings.update({ view: link.view })}>Study angle</button>
      {isView(copy.weakView) && <button type="button" className="secondary-button"
        onClick={() => settings.update({ view: copy.weakView as View })}>Weaker angle</button>}
    </div>
    <div className="fa-grid" data-count={2}>
      {[left, right].map((item, index) => <figure key={item.id}>
        <Drawing item={item} options={options} />
        <figcaption><strong>{copy.labels[index]}</strong><p>{item.name}</p></figcaption>
      </figure>)}
    </div>
    <button type="button" className="secondary-button" aria-expanded={revealed}
      onClick={() => setRevealed(value => !value)}>{revealed ? 'Hide explanation' : 'Reveal difference'}</button>
    {revealed && <div className="fa-notes">
      <p>{copy.reveal}</p><p>{copy.limit}</p>
      {focal && <p><strong>{focal.name}</strong> · {focal.definition}</p>}
    </div>}
    <nav className="fa-index" aria-label="Related study">
      <Link to="/archive" search={chapterLocation(link.chapter)}>{chapterNames[link.chapter]}</Link>
      {isLessonKey(copy.related) && <Link to="/archive" search={lessonLocation(copy.related)}>
        {lessonFor(copy.related)?.title ?? 'Related comparison'}</Link>}
    </nav>
  </section>
}

const isView = (value: string): value is View => Object.hasOwn(views, value)

export default function FootwearAtlas() {
  const { plate, chapter, lesson, term } = archive.useSearch()
  const item = plateFor(plate)
  const selection = useSelection(footwearPlates.map(entry => entry.id), 'footwear-plates')
  const [options, setOptions] = useState<Options>({ view: 'quarter', finish: 'Original', worn: false })
  const settings: Settings = { options, update: changes => setOptions(previous => ({ ...previous, ...changes })) }
  return <section className="fa" aria-label="Footwear atlas">
    <header>
      <div>
        <span className="fa-caption">VESPRÉ &nbsp; / &nbsp; THE EYE &nbsp; · &nbsp; {item ? item.id : 'Study'}</span>
        <h1>{item ? item.name : 'Footwear plates'}</h1>
        <p>{item ? item.feature : 'Explore shoe studies, chapter guides and component comparisons.'}</p>
      </div>
      <div className="harvester-actions">
        {item && <Link className="secondary-button" to="/archive" search={locationFor()}>All footwear plates</Link>}
        <Link className="secondary-button" to="/archive" search={{ section: 'glossary', page: 0 }}>Footwear glossary</Link>
      </div>
    </header>
    {!chapter && !lesson && <Controls {...settings} />}
    {lesson ? <LessonStudy key={lesson} lesson={lesson} />
      : chapter ? <ChapterStudy key={chapter} chapter={chapter} term={term} />
      : item ? <Study item={item} settings={settings} />
      : <><Directory settings={settings} selection={selection} /><LearningIndex /></>}
    <footer>Illustrations show possible combinations. Use a maker’s specifications for measurements and material identification. Exports contain glossary terms only.</footer>
  </section>
}
