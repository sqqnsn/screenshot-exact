import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { importVoguePage } from '@/lib/vogue-import.functions';
import { MAX_HTML_BYTES } from '@/lib/harvester/html-limits';
import { extractPage, type ExtractedPage } from '@/lib/harvester/extract-page';
import { sourceInput, type SourceInput } from '@/lib/harvester/contracts';

async function stableId(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function HarvesterHtmlImport({ onSave, disabled }: {
  onSave: (source: SourceInput) => Promise<void>; disabled: boolean;
}) {
  const fetchVogue = useServerFn(importVoguePage);
  const [pageUrl, setPageUrl] = useState('');
  const [html, setHtml] = useState('');
  const [retainText, setRetainText] = useState(false);
  const [retainImages, setRetainImages] = useState(false);
  const [result, setResult] = useState<ExtractedPage | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function reset() { setResult(null); setSelected([]); setError(''); }
  function showExtraction(inputHtml: string, inputUrl: string) {
    reset();
    try {
      const page = extractPage(inputHtml, inputUrl, retainText);
      setResult(page);
      setSelected(page.images.filter(img => (img.role === 'runway' || img.role === 'detail') && !img.ambiguous)
        .slice(0, 50).map(img => img.sourceOrder));
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to read this HTML.'); }
  }
  async function retrieveVogue() {
    if (disabled || busy || !pageUrl.trim()) return;
    setBusy(true); reset();
    try {
      const response = await fetchVogue({ data: { pageUrl: pageUrl.trim() } });
      if (!response.ok) {
        setError(response.message + (response.retryAfter ? ' Retry-After: ' + response.retryAfter : ''));
        return;
      }
      setHtml(response.html);
      showExtraction(response.html, response.pageUrl);
    } catch {
      setError('Could not retrieve the Vogue page. Try the saved HTML import.');
    } finally { setBusy(false); }
  }
  async function save() {
    if (!result || !selected.length || selected.length > 50 || busy) return;
    setBusy(true); setError('');
    try {
      const { images, ...page } = result;
      const label = (page.collection || page.title || 'Manual HTML references').slice(0, 160);
      const records = await Promise.all(images.filter(img => selected.includes(img.sourceOrder)).map(async img => ({
        external_id: await stableId(img.url + '|' + (img.lookNumber ?? 'unknown') + '|' + img.role),
        title: (label + (img.lookNumber ? ' · Look ' + img.lookNumber : ' · Image candidate ' + img.sourceOrder)).slice(0, 500),
        source_url: page.pageUrl, image_url: img.url,
        description: img.caption || undefined,
        fashion_house: page.house?.slice(0, 200), designer: page.designer?.slice(0, 200),
        collection: page.collection?.slice(0, 200), season: page.season?.slice(0, 100),
        look_number: img.lookNumber ?? undefined, attribution: img.credit || 'Credit not documented',
        license: 'Unconfirmed', license_url: '',
        extraction: { sourceOrder: img.sourceOrder, occurrences: img.occurrences, role: img.role,
          ambiguous: img.ambiguous, width: img.width, displayWidth: img.displayWidth,
          displayHeight: img.displayHeight, alternativeUrls: img.alternativeUrls, alt: img.alt, caption: img.caption },
      })));
      const source = sourceInput.parse({
        name: label, adapter: 'package', query: label, schedule: 'manual', interval_seconds: 2,
        retain_images: retainImages, require_attribution: true, enabled: true,
        rules: { max_items: records.length, manual_html: page, package_records: records },
      });
      await onSave(source);
      setHtml(''); setPageUrl(''); setRetainText(false); setRetainImages(false); reset();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save the extracted source.'); }
    finally { setBusy(false); }
  }

  return <div className="archive-form harvester-panel">
    <h2>Import collection page</h2>
    <p>Retrieve a Vogue collection URL or provide saved HTML. Choose whether to save image files in private storage.</p>
    <label>Collection page URL<input type="url" value={pageUrl} maxLength={4096} disabled={busy}
      placeholder="https://example.com/collection" onChange={e => { setPageUrl(e.target.value); reset(); }} /></label>
    <button type="button" className="secondary-button"
      disabled={disabled || busy || !pageUrl.trim()} onClick={() => void retrieveVogue()}>
      {busy ? 'Working…' : 'Retrieve Vogue page'}
    </button>
    <label>Saved HTML<textarea rows={5} maxLength={MAX_HTML_BYTES} value={html} disabled={busy}
      placeholder="Paste the HTML, or choose a saved file below." onChange={e => { setHtml(e.target.value); reset(); }} /></label>
    <label>HTML file<input type="file" accept=".html,.htm,text/html" disabled={busy} onChange={async e => {
      const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
      reset(); if (file.size > MAX_HTML_BYTES) { setError('HTML exceeds the 40 MB limit.'); return; }
      try { setHtml(await file.text()); } catch { setError('Could not read the file.'); }
    }} /></label>
    <label className="harvester-check"><input type="checkbox" checked={retainText} disabled={busy}
      onChange={e => { setRetainText(e.target.checked); reset(); }} />Retain permitted captions and short source excerpts</label>
    <label className="harvester-check"><input type="checkbox" checked={retainImages} disabled={busy}
      onChange={e => setRetainImages(e.target.checked)} />Save image files to private storage (Vogue and Wikimedia image hosts)</label>
    <button type="button" className="secondary-button" disabled={disabled || busy || !pageUrl.trim() || !html.trim()} onClick={() => showExtraction(html, pageUrl.trim())}>Extract references</button>
    {error && <p className="harvester-error" role="alert">{error}</p>}
    {result && <div className="harvester-list">
      <strong>{result.title || 'Untitled page'}</strong>
      <p>{[result.house, result.designer, result.season, result.year, result.collection].filter(Boolean).join(' · ') || 'Collection metadata not documented'}</p>
      <p>{result.images.length} image candidates · {selected.length} selected (max 50). {result.truncated ? 'Pilot limit reached; results are partial.' : 'Review candidates before saving.'}</p>
      {result.description && <p>{result.description}</p>}
      <div className="harvester-actions">
        <button type="button" className="secondary-button" disabled={busy || !result.images.length}
          onClick={() => setSelected(result.images.slice(0, 50).map(img => img.sourceOrder))}>Select first 50</button>
        <button type="button" className="secondary-button" disabled={busy || !selected.length} onClick={() => setSelected([])}>Clear selection</button>
      </div>
      <div style={{ maxHeight: 260, overflowY: 'auto' }}>
        {result.images.map(img => <div key={img.sourceOrder} className="harvester-line">
          <label className="harvester-check"><input type="checkbox" checked={selected.includes(img.sourceOrder)}
            disabled={busy || (!selected.includes(img.sourceOrder) && selected.length >= 50)}
            onChange={e => setSelected(prev => e.target.checked ? [...prev, img.sourceOrder] : prev.filter(id => id !== img.sourceOrder))} />
            {img.lookNumber ? 'Look ' + img.lookNumber : 'Candidate ' + img.sourceOrder} · {img.role}{img.ambiguous ? ' (review)' : ''}
          </label>
          <a className="harvester-link" href={img.url} target="_blank" rel="noopener noreferrer">Image link</a>
        </div>)}
      </div>
      <button type="button" className="primary-button" disabled={disabled || busy || !selected.length} onClick={() => void save()}>
        {busy ? 'Saving…' : 'Save selected as source'}
      </button>
    </div>}
  </div>;
}
