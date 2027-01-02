import { ExtractionReport } from './extraction-report';
import { extractionReport } from '@/lib/harvester/extraction-report';
import { useMemo, useState } from 'react';
import { SlideProgress } from './vogue-slide-pass';
import { useVogueSlides } from './use-vogue-slides';
import { addSlideLabels, slideTargets } from '@/lib/harvester/vogue-slides';
import { useServerFn } from '@tanstack/react-start';
import { importCollectionPage } from '@/lib/vogue-import.functions';
import { importVogueGallery } from '@/lib/vogue-gallery.functions';
import { GALLERY_CAPTURE_BOOKMARKLET } from '@/lib/harvester/vogue-capture';
import { MAX_HTML_BYTES } from '@/lib/harvester/html-limits';
import { extractPage, type ExtractedPage } from '@/lib/harvester/extract-page';
import { buildReviewedImport } from '@/lib/harvester/reviewed-import';
import { documentedOnly, fieldLabels, fieldLimits, originLabels, pendingConflicts, reviewShow, showFields, usableShowValue, type Edits } from '@/lib/harvester/show-metadata';
import { allowedMediaUrl, allowedVogueMediaUrl, type SourceInput } from '@/lib/harvester/contracts';
import { canonicalVogueCollectionUrl } from '@/lib/imported-collection-utils';

function coverageStop(page: ExtractedPage, walkStop?: string) {
  if (walkStop && walkStop !== 'gallery-complete') return walkStop;
  if (page.hasNextPage) return 'next-page-not-scanned';
  if (page.skippedImages) return 'photos-omitted';
  if (page.truncated) return 'preview-limit';
  return walkStop;
}

function galleryNavigation(selector: string | null) {
  switch (selector) {
    case 'runway-view-all-button-then-link':
    case 'runway-view-all-link-then-link': return 'Clicked View all, then opened the collection slideshow.';
    case 'runway-view-all-button': return 'Clicked the collection’s View all button.';
    case 'runway-view-all-link': return 'Clicked the collection’s View all link.';
    case 'runway-slideshow-link': return 'Opened the collection slideshow link directly.';
    case 'runway-slideshow': return 'The collection slideshow was already open.';
    default: return selector ? 'View all · ' + selector : 'No matching View all control found.';
  }
}

function CandidatePreview({ image, pageUrl }: {
  image: ExtractedPage['images'][number]; pageUrl: string;
}) {
  const [failed, setFailed] = useState(false);
  const supported = (url: string) => allowedMediaUrl(url) || allowedVogueMediaUrl(url, pageUrl);
  const previewUrl = [...image.alternativeUrls, image.url].find(supported);
  const label = image.lookNumber ? 'Look ' + image.lookNumber : 'Image ' + image.sourceOrder;
  if (!previewUrl || failed) return <span className="image-pending">{label} · Preview unavailable</span>;
  return <a href={image.url} target="_blank" rel="noopener noreferrer">
    <img src={previewUrl} alt={label} loading="lazy" referrerPolicy="no-referrer"
      onError={() => setFailed(true)} style={{width:'100%',aspectRatio:'3 / 4',objectFit:'cover',display:'block'}} />
    <small>{label}</small>
  </a>;
}

export function HarvesterHtmlImport({ onSave, disabled }: {
  onSave: (source: SourceInput) => Promise<void>; disabled: boolean;
}) {
  const fetchPage = useServerFn(importCollectionPage);
  const fetchGallery = useServerFn(importVogueGallery);
  const [pageUrl, setPageUrl] = useState('');
  const [html, setHtml] = useState('');
  const [retainText, setRetainText] = useState(false);
  const [retainImages, setRetainImages] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [base, setResult] = useState<ExtractedPage | null>(null);
  const slides = useVogueSlides();
  const result = useMemo(() => base && addSlideLabels(base, slides.labels), [base, slides.labels]);
  const [edits, setEdits] = useState<Edits>({});
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [galleryInfo, setGalleryInfo] = useState<{ stoppedBecause: string; slidesRead: number; warnings: string[]; diagnostics: { viewAllSelector: string | null; nextSelector: string | null } } | null>(null);
  const [showBookmark, setShowBookmark] = useState(false);
  const [bookmarkCopied, setBookmarkCopied] = useState(false);
  const vogueCollection = !!canonicalVogueCollectionUrl(pageUrl.trim());
  const stop = result && coverageStop(result, galleryInfo?.stoppedBecause);

  function reset() { slides.reset(); setResult(null); setEdits({}); setSelected([]); setError(''); setGalleryInfo(null); }
  function showExtraction(inputHtml: string, inputUrl: string, keepText = retainText) {
    reset();
    try {
      const page = extractPage(inputHtml, inputUrl, keepText);
      setResult(page);
      const recognized = page.images.filter(img => (img.role === 'runway' || img.role === 'detail') && !img.ambiguous);
      const suggestions = recognized.length ? recognized : page.images.filter(img => img.role === 'unknown');
      // A gallery capture contains the photos explicitly collected by the user.
      const isCapture = /<meta\s+name=["']the-eye-gallery-capture["']\s+content=["']1["']/i.test(inputHtml);
      setSelected((isCapture ? page.images : suggestions).slice(0, 100).map(img => img.sourceOrder));
      return page;
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to read this HTML.'); return null; }
  }
  async function retrieveGallery() {
    if (disabled || busy || !pageUrl.trim()) return;
    setBusy(true); reset();
    try {
      const response = await fetchGallery({ data: { pageUrl: pageUrl.trim() } });
      if (!response.ok) { setError(response.message + (response.warnings.length ? ' ' + response.warnings.join(' ') : '')); return; }
      setHtml(response.html); setPageUrl(response.pageUrl); setRetainImages(true); setManualOpen(false);
      const page = showExtraction(response.html, response.pageUrl);
      setGalleryInfo({ stoppedBecause: response.stoppedBecause, slidesRead: response.slidesRead, warnings: response.warnings, diagnostics: response.diagnostics });
      if (page && response.slidesRead > 0 && response.stoppedBecause !== 'access-restricted') {
        slides.start(page.pageUrl, slideTargets(page.pageUrl, page.images));
      }
    } catch { setError('Automatic gallery retrieval failed. Check the browser service configuration.'); }
    finally { setBusy(false); }
  }
  async function retrievePage() {
    if (disabled || busy || !pageUrl.trim()) return;
    setBusy(true); reset();
    try {
      const response = await fetchPage({ data: { pageUrl: pageUrl.trim() } });
      if (!response.ok) {
        setError(response.message + (response.retryAfter ? ' Retry-After: ' + response.retryAfter : ''));
        return;
      }
      setHtml(response.html);
      setPageUrl(response.pageUrl);
      setRetainImages(true);
      setManualOpen(false);
      showExtraction(response.html, response.pageUrl);
    } catch {
      setError('Could not retrieve the collection page. You can use saved HTML below.');
    } finally { setBusy(false); }
  }
  async function save() {
    if (!result || !selected.length || selected.length > 100 || busy || disabled) return;
    slides.pause();
    setBusy(true); setError('');
    try {
      const page = stop ? { ...result, gallery_stop: stop } : result;
      const source = await buildReviewedImport(page, edits, selected, retainImages);
      await onSave(source);
      setHtml(''); setPageUrl(''); setRetainText(false); setRetainImages(false); setManualOpen(false); reset();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save the import.'); }
    finally { setBusy(false); }
  }

  const review = result && reviewShow(result.suggestions, edits);
  const pending = result ? pendingConflicts(result.suggestions, edits) : [];
  return <div className="archive-form harvester-panel">
    <h2>Import a collection</h2>
    <label>Collection URL<input type="url" value={pageUrl} maxLength={4096} disabled={busy}
      placeholder="https://…" onChange={e => {
        setPageUrl(e.target.value); setHtml(''); setRetainImages(false); reset();
      }} /></label>
    <button type="button" className="primary-button"
      disabled={disabled || busy || slides.running || !pageUrl.trim()}
      onClick={() => slides.pass?.stop ? slides.resume() : void (vogueCollection ? retrieveGallery() : retrievePage())}>
      {busy ? 'Working…' : slides.pass?.stop ? 'Resume slide checks' : 'Scan collection'}
    </button>

    {vogueCollection && <small>Finds the runway photos first, then checks individual slides for missing labels.</small>}
    {result && <SlideProgress pass={slides.pass} photos={result.images.length} />}
    {vogueCollection && <details>
      <summary>Other Vogue options</summary>
      <button type="button" className="secondary-button" disabled={disabled || busy}
        onClick={() => void retrievePage()}>Read the public page only</button>
    </details>}
    {result && stop && <div className="harvester-notice" role="status">
      {stop === 'access-restricted' ? <strong>Partial preview only. Vogue limited access to this gallery.</strong>
        : stop !== 'gallery-complete' && stop !== 'labels-incomplete' && <strong>This gallery may be incomplete.</strong>}
      {result.hasNextPage && <p>The scan stopped here. Open the next page to check for more photos.</p>}
      {result.skippedImages > 0 && <p>Skipped {result.skippedImages} image{result.skippedImages === 1 ? '' : 's'} without a usable link. Check the source before importing.</p>}
      {result.truncated && <p>The preview checks up to 500 image tags and shows up to 100 candidates. Split larger galleries into smaller captures.</p>}
      {galleryInfo && <>
        {galleryInfo.warnings.map((warning, i) => <p key={i}>{warning}</p>)}
        <details><summary>Scan details</summary>
          <p>Gallery views · {galleryInfo.slidesRead}</p>
          <p>Stop reason · {stop}</p>
          <p>{galleryNavigation(galleryInfo.diagnostics.viewAllSelector)}</p>
          <p>Next · {galleryInfo.diagnostics.nextSelector || 'Not found'}</p>
        </details>
      </>}
    </div>}
    <details open={manualOpen} onToggle={e => setManualOpen(e.currentTarget.open)}>
      <summary>Import saved HTML instead</summary>
      {manualOpen && <div className="archive-form">
        <p>Use this if the collection URL cannot be retrieved. Enter the original page URL above.</p>
        <label>HTML file<input type="file" accept=".html,.htm,text/html" disabled={busy} onChange={async e => {
          const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
          reset(); if (file.size > MAX_HTML_BYTES) { setError('HTML exceeds the 40 MB limit.'); return; }
          try { setHtml(await file.text()); } catch { setError('Could not read the file.'); }
        }} /></label>
        <label>Or paste HTML<textarea rows={4} maxLength={MAX_HTML_BYTES} value={html} disabled={busy}
          onChange={e => { setHtml(e.target.value); reset(); }} /></label>
        <button type="button" className="secondary-button" disabled={disabled || busy || !pageUrl.trim() || !html.trim()}
          onClick={() => showExtraction(html, pageUrl.trim())}>Read saved HTML</button>
      </div>}
    </details>

    <details>
      <summary>Capture a gallery that loads as you click</summary>
      <div className="archive-form">
        <p>On a desktop browser, save this code as a bookmark URL. Open a public collection and its gallery, then click the bookmark.</p>
        <p>Scroll or click through the slides. Choose Save capture HTML when finished or when the counter reaches 100, then continue if needed. Close the capture panel and upload each file under Import saved HTML above, using the original collection URL.</p>
        <button type="button" className="secondary-button" onClick={async () => {
          try { await navigator.clipboard.writeText(GALLERY_CAPTURE_BOOKMARKLET); setBookmarkCopied(true); }
          catch { setShowBookmark(true); }
        }}>{bookmarkCopied ? 'Bookmark code copied' : 'Copy bookmark code'}</button>
        <button type="button" className="secondary-button" onClick={() => setShowBookmark(!showBookmark)}>
          {showBookmark ? 'Hide bookmark code' : 'Show bookmark code'}
        </button>
        {showBookmark && <label>Bookmark URL<textarea readOnly rows={4} value={GALLERY_CAPTURE_BOOKMARKLET}
          onFocus={event => event.currentTarget.select()} /></label>}
        <small>Each HTML file contains links for up to 100 photos.</small>
      </div>
    </details>

    {error && <p className="harvester-error" role="alert">{error}</p>}
    {result && review && <div className="harvester-list">
      <strong>{result.title || 'Untitled page'}</strong>
      <fieldset className="show-review" disabled={busy}>
        <legend>Review show details</legend>
        <p>These details apply to every selected photo. Edit suggestions or clear a field to leave it unknown.</p>
        {showFields.map(key => {
          const suggestion = result.suggestions[key];
          const { value, origin } = review[key];
          return <div key={key}>
            <label>
              <span>{fieldLabels[key]} <small>{originLabels[origin]}</small></span>
              <input type="text" aria-label={fieldLabels[key]} maxLength={fieldLimits[key]}
                value={edits[key] ?? value} placeholder="Unknown"
                onChange={event => setEdits({ ...edits, [key]: event.target.value })} />
            </label>
            {key === 'collection' && edits.collection === undefined && origin === 'cleared' &&
              <p className="show-review-warning">The suggested name used the previous house or season. Enter a new name if known.</p>}
            {suggestion.partial && <p>Partial evidence · {suggestion.partial}</p>}
            {!!suggestion.alternatives.length && <div className="show-review-warning">
              {pending.includes(key) && <p>Choose a value, enter a correction or leave this field blank.</p>}
              {suggestion.alternatives.map(e => usableShowValue(key, e.value) ?
                <button key={e.value} type="button" className="harvester-link"
                  onClick={() => setEdits({ ...edits, [key]: e.value })}>{originLabels[e.origin]} “{e.value}”</button>
                : <p key={e.value}>Partial or ambiguous evidence · {e.value}</p>)}
              <button type="button" className="secondary-button" aria-label={'Leave ' + fieldLabels[key].toLowerCase() + ' blank'}
                onClick={() => setEdits({ ...edits, [key]: '' })}>Leave blank</button>
            </div>}
          </div>;
        })}
        <div className="harvester-actions">
          <button type="button" className="secondary-button" onClick={() => setEdits(documentedOnly(result.suggestions))}>Use documented only</button>
          <button type="button" className="harvester-link" onClick={() => setEdits({})}>Reset details</button>
        </div>
      </fieldset>
      {!!result.images.length && <div aria-label="Collection preview"
        style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(90px,1fr))',gap:8}}>
        {result.images.slice(0,6).map(img => <CandidatePreview key={img.sourceOrder} image={img} pageUrl={result.pageUrl} />)}
      </div>}
      <p>{result.images.length} candidates found · {selected.length} selected</p>
      <ExtractionReport report={extractionReport(result.images, result.pageUrl, [stop], review.designer.value ? result.images.length : 0)} />
      {!selected.length && result.images.length > 0 && <p>No clear runway or detail images were selected automatically. Open the selection to choose images.</p>}
      {!result.images.length && <p>No image candidates were found in the page HTML. If photos load after you open the gallery, try saved HTML from that view.</p>}
      <label className="harvester-check"><input type="checkbox" checked={retainImages} disabled={busy}
        onChange={e => setRetainImages(e.target.checked)} />Save image files to private storage</label>
      <details>
        <summary>Review or change selected images</summary>
        <div className="harvester-actions">
          <button type="button" className="secondary-button" disabled={busy}
            onClick={() => setSelected(result.images.slice(0, 100).map(img => img.sourceOrder))}>
            Select first {Math.min(100, result.images.length)} candidates
          </button>
          <button type="button" className="secondary-button" disabled={busy}
            onClick={() => setSelected([])}>Clear selection</button>
        </div>
        <div style={{ maxHeight: 260, overflowY: 'auto' }}>
          {result.images.map(img => <div key={img.sourceOrder} className="harvester-line">
            <label className="harvester-check"><input type="checkbox" checked={selected.includes(img.sourceOrder)}
              disabled={busy || (!selected.includes(img.sourceOrder) && selected.length >= 100)}
              onChange={e => {
                const checked = e.target.checked;
                setSelected(prev => checked ? [...prev, img.sourceOrder] : prev.filter(id => id !== img.sourceOrder));
              }} />
              {img.lookNumber ? 'Look ' + img.lookNumber : 'Candidate ' + img.sourceOrder} · {img.role}{img.ambiguous ? ' (review)' : ''}
            </label>
            {img.model && <small>Model · {img.model}</small>}
            {img.credit && <small>Photo · {img.credit}</small>}
            {img.slideSource && <a className="harvester-link" href={img.slideSource} target="_blank" rel="noopener noreferrer">Source slide</a>}
            <a className="harvester-link" href={img.url} target="_blank" rel="noopener noreferrer">Image link</a>
          </div>)}
        </div>
      </details>
      <details>
        <summary>Text options</summary>
        <label className="harvester-check"><input type="checkbox" checked={retainText} disabled={busy}
          onChange={e => {
            const checked = e.target.checked;
            setRetainText(checked);
            // Changing text permissions must not reset the review or image selection.
            try {
              setResult(extractPage(html, pageUrl.trim(), checked));
              setError('');
            } catch (err) {
              setRetainText(!checked);
              setError(err instanceof Error ? err.message : 'Unable to read this HTML.');
            }
          }} />Include page captions and short excerpts</label>
      </details>
      <button type="button" className="primary-button" disabled={disabled || busy || !selected.length || !!pending.length}
        onClick={() => void save()}>{busy ? 'Starting import…' : `Confirm details & import ${selected.length}`}</button>
      <small>Keep the Harvester open while the import runs.</small>
    </div>}
  </div>;
}
