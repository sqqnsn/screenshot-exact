import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowRight, Bookmark, ChevronRight, CircleHelp, Clock3, Eye, FolderOpen, Grid2X2, Image, Layers, LockKeyhole, Menu, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GroupPick, SelectionBar, SummaryExport, useSelection } from './selection';
import { demoCollections, filterCollections, type DemoCollection } from '@/lib/archive';

export type ArchiveSection = 'Overview' | 'Collections' | 'Garments' | 'Research boards' | 'Sources & imports' | 'Job queue';
const navigation = [
  { label: 'Overview', to: '/', icon: Grid2X2 },
  { label: 'Collections', to: '/collections', icon: Layers },
  { label: 'Garments', to: '/garments', icon: Image },
  { label: 'Research boards', to: '/boards', icon: Bookmark },
  { label: 'Sources & imports', to: '/sources', icon: FolderOpen },
  { label: 'Job queue', to: '/jobs', icon: Clock3 },
] as const;
export function ArchiveWorkspace({ section }: { section: ArchiveSection }) {
  const [ready, setReady] = useState(false);
  const [menu, setMenu] = useState(false);
  const [selected, setSelected] = useState<DemoCollection | null>(null);
  const [help, setHelp] = useState(false);
  const search = useSearch({ strict: false }) as { q?: string; category?: string; season?: string };
  const navigate = useNavigate();
  useEffect(() => setReady(true), []);
  const q = search.q ?? '';
  const category = search.category ?? '';
  const season = search.season ?? '';
  const items = filterCollections(demoCollections, q, category, season);
  const selection = useSelection(items.map(item => item.id), JSON.stringify([section, q, category, season]));
  const update = (values: { q?: string; category?: string; season?: string }) => void navigate({ to: section === 'Collections' ? '/collections' : '/', search: { ...search, ...values }, replace: true });
  const browser = section === 'Overview' || section === 'Collections';
  return <div className="archive-shell">
    <aside className={`sidebar ${menu ? 'is-open' : ''}`}>
      <Link to="/" className="wordmark"><Eye size={34} strokeWidth={1} /><span>THE EYE<small>BY VESPRÉ</small></span></Link>
      <div className="sidebar-label">RESEARCH ARCHIVE</div>
      <nav aria-label="Archive navigation">{navigation.map(({ label, to, icon: Icon }) => <Link key={label} to={to} className={`nav-link ${label === section ? 'active' : ''}`} onClick={() => setMenu(false)}><Icon size={17} strokeWidth={1.4} />{label}</Link>)}</nav>
      <div className="sidebar-bottom"><div className="private-label"><LockKeyhole size={13} /> Private by design</div><p>Lovable Cloud is connected.<br />Demo records are separate.</p><button className="help-button" onClick={() => setHelp(true)}><CircleHelp size={16} /> About this workspace <ArrowRight size={14} /></button><div className="brand-footer">VESPRÉ<span>PHASE I</span></div></div>
    </aside>
    {menu && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMenu(false)} />}
    <div className="main-area">
      <header className="topbar"><div className="breadcrumb"><button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => setMenu(true)}><Menu size={20} /></button><span>The Eye</span><ChevronRight size={13} /><span>{section}</span></div><Link className="setup-status" to="/archive"><LockKeyhole size={13} /> My private archive</Link></header>
      <main>
        <div className="page-heading"><div><div className="eyebrow">YOUR PRIVATE RESEARCH SPACE</div><h1>{section === 'Overview' ? 'The archive' : section}</h1><p>{section === 'Overview' ? 'Look closely. Record thoughtfully. Build a lasting reference.' : browser ? 'Collections, ordered looks, and the details between them.' : descriptions[section]}</p></div><div className="heading-action"><button className="primary-button" disabled><Plus size={16} />{section === 'Sources & imports' ? 'Import reference' : 'Add to archive'}</button><small>Available after private storage setup</small></div></div>
        <div className="configuration-note"><LockKeyhole size={16} /><div><strong>Your private archive is connected.</strong><span> These are fictional demo records. Open My private archive to save your own collections and notes.</span></div></div>
        {browser ? <>
          <div className="search-bar"><Search size={19} /><input aria-label="Search demo archive" placeholder="Search collections, garments, materials, observations…" value={q} onChange={e => update({ q: e.target.value })} /><span className="search-hint">DEMO ARCHIVE</span>{q && <button className="icon-button" aria-label="Clear search" onClick={() => update({ q: '' })}><X size={16} /></button>}</div>
          <div className="filters"><SlidersHorizontal size={15} /><Select value={category || 'all'} onValueChange={v => update({ category: v === 'all' ? '' : v })}><SelectTrigger aria-label="Filter by category"><SelectValue placeholder="All categories" /></SelectTrigger><SelectContent><SelectItem value="all">All categories</SelectItem><SelectItem value="Ready-to-wear">Ready-to-wear</SelectItem><SelectItem value="Couture">Couture</SelectItem></SelectContent></Select><Select value={season || 'all'} onValueChange={v => update({ season: v === 'all' ? '' : v })}><SelectTrigger aria-label="Filter by season"><SelectValue placeholder="All seasons" /></SelectTrigger><SelectContent><SelectItem value="all">All seasons</SelectItem><SelectItem value="Autumn / Winter">Autumn / Winter</SelectItem><SelectItem value="Spring / Summer">Spring / Summer</SelectItem></SelectContent></Select><span className="filter-result">{items.length} collections</span></div>
          {section === 'Overview' && <div className="archive-stats">{[['04', 'Demo collections'], ['08', 'Demo looks'], ['00', 'Saved garments'], ['00', 'Research boards']].map(([number, label]) => <div key={label}><span>{number}</span><p>{label}</p></div>)}</div>}
          <div className="section-heading"><div><h2>{q || category || season ? 'Search results' : section === 'Collections' ? 'All collections' : 'Recent collections'}</h2><span>FICTIONAL DEMO RECORDS</span></div>{section === 'Overview' && <Link to="/collections">Browse all <ArrowRight size={15} /></Link>}</div>
          <SelectionBar selection={selection} noun="demo collections">
            <SummaryExport section="demo-collections" rows={items.filter(item => selection.has(item.id)).map(item => ({
              title: item.title, group: item.house, detail: item.season + ' ' + item.year, status: 'Fictional demo',
            }))} />
          </SelectionBar>
          <div className="collection-grid">{items.map((item, i) => selection.shows(item.id) && (
            <div key={item.id} className="eye-selectable" data-selected={selection.has(item.id)}>
              <GroupPick selection={selection} ids={[item.id]} label={'Select ' + item.title} overlay />
              <button className="collection-card" onClick={() => setSelected(item)} aria-label={'Open ' + item.title}>
                <div className={'image-space tone-' + i % 4}>
                  <span className="image-index">{String(i + 1).padStart(2, '0')} / REFERENCE</span>
                  <div className="image-pending"><Image size={25} strokeWidth={1} />
                    <span>Your images can follow later</span><small>Authorized references only</small>
                  </div>
                  <span className="demo-tag">FICTIONAL DEMO</span>
                </div>
                <div className="card-meta"><span>{item.house}</span><ArrowRight size={16} /></div>
                <h3>{item.title}</h3>
                <p>{item.season} {item.year}<span>·</span>{item.looks.length} looks</p>
                <div className="card-tags">{item.tags.slice(0, 2).map(tag => <span key={tag}>{tag}</span>)}</div>
              </button>
            </div>
          ))}</div>
          {!items.length && <div className="empty-state"><Search size={26} strokeWidth={1} /><h2>No matching demo records</h2><p>Try another material, collection name, or season.</p><button className="secondary-button" onClick={() => update({ q: '', category: '', season: '' })}>Clear filters</button></div>}
          {section === 'Overview' && <div className="lower-grid"><section className="research-panel"><div className="section-heading"><h2>Saved research</h2><Link to="/boards">View boards <ArrowRight size={15} /></Link></div><div className="research-empty"><Bookmark size={24} strokeWidth={1} /><div><h3>A place for your observations</h3><p>No research saved. Boards and notes become available<br className="desktop-break" /> once your private archive is connected.</p></div></div></section><section className="queue-panel"><div className="section-heading"><h2>Job queue</h2><Link to="/jobs"><ArrowRight size={16} /><span className="sr-only">View job queue</span></Link></div><div className="worker-label"><span />Manual Harvester</div><p>Run acquisition jobs from your private archive. Automated scheduling and analysis are not connected.</p><div className="queue-summary"><Link to="/jobs">Open job queue <ArrowRight size={12} /></Link></div></section></div>}
        </> : <section className="section-empty"><div className="empty-state">{section === 'Job queue' ? <Clock3 size={34} strokeWidth={1} /> : section === 'Research boards' ? <Bookmark size={34} strokeWidth={1} /> : <FolderOpen size={34} strokeWidth={1} />}<h2>{emptyTitles[section]}</h2><p>{section === 'Job queue' ? 'No jobs have been created. A separate authenticated worker is future work; retrieval, analysis, and sync are unavailable.' : 'Private storage and authentication require your approval before you can add or save research.'}</p><button className="secondary-button" disabled>{section === 'Job queue' ? 'Worker unavailable' : 'Private storage not configured'}</button></div><div className="capability-list">{(features[section] ?? []).map(text => <div key={text}><span>{text}</span><small>Awaiting setup</small></div>)}</div></section>}
        <footer className="page-footer"><span>THE EYE <span className="footer-divider">/</span> A research archive for VESPRÉ</span><span>Provenance before interpretation.</span></footer>
      </main>
    </div>
    <Dialog open={selected !== null} onOpenChange={open => !open && setSelected(null)}><DialogContent className="archive-dialog">{selected && <><span className="eyebrow">FICTIONAL DEMO · {selected.id}</span><DialogTitle className="dossier-title">{selected.title}</DialogTitle><DialogDescription>{selected.house} · {selected.season} {selected.year} · {selected.category}</DialogDescription><div className="dossier-rights"><LockKeyhole size={15} />No source image supplied · Rights unconfirmed</div><h3 className="dossier-subtitle">Ordered looks</h3><ol className="look-list">{selected.looks.map((look, i) => <li key={look}><span>{String(i + 1).padStart(2, '0')}</span><div>{look}<small>Fictional metadata · No garment instances saved</small></div></li>)}</ol><details><summary>Provenance & uncertainty</summary><p>These names and descriptions are fictional interface examples, not genuine designer collections. Source, attribution, materials, construction and garment identity are unknown. No analysis has been performed.</p></details><div className="dialog-actions"><button className="secondary-button" disabled>Edit — setup required</button><button className="secondary-button" disabled><ArrowDownToLine size={14} />Export — setup required</button></div></>}</DialogContent></Dialog>
    <Dialog open={help} onOpenChange={setHelp}><DialogContent><DialogTitle>About The Eye</DialogTitle><DialogDescription>A private visual fashion research archive for VESPRÉ.</DialogDescription><p className="help-copy">Phase I is a manual research foundation, not a shop or trend predictor. Private accounts and manual collection records are connected to Lovable Cloud. Image uploads and advanced research tools are not yet available. Fictional demo metadata is public and contains no personal research. External retrieval, analysis and desktop sync are not connected.</p></DialogContent></Dialog>
    {ready && <span data-testid="archive-ready" className="sr-only">Archive interface ready</span>}
  </div>;
}
const descriptions: Record<string, string> = { Garments: 'Individual pieces, their construction, and their provenance.', 'Research boards': 'Keep references together without losing their original context.', 'Sources & imports': 'Every reference begins with a source and permission.', 'Job queue': 'A clear record of retrieval and analysis requests.' };
const emptyTitles: Record<string, string> = { Garments: 'No garments archived yet', 'Research boards': 'Your research starts here', 'Sources & imports': 'No sources recorded yet', 'Job queue': 'Worker not connected' };
const features: Record<string, string[]> = { Garments: ['Standalone and look-linked garments', 'Non-destructive crop coordinates', 'Evidence, observations and personal notes'], 'Research boards': ['Favorites and board membership', 'Portable metadata and notes', 'Rights-aware CSV, JSON and Markdown exports'], 'Sources & imports': ['Manual source URL and attribution entry', 'Rights and permission status', 'Authorized image uploads and JSON metadata import'], 'Job queue': ['Persistent request records', 'Pending, unavailable, completed, failed and canceled states', 'Future authenticated worker contract'] };
