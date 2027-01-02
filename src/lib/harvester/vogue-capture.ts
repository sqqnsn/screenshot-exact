import labelsSource from '../../../services/vogue-browser/slide-labels.mjs?raw';
import factsSource from '../../../services/vogue-browser/show-facts.mjs?raw';

// Runs when the user activates the bookmark on a page they have opened.
// The capture stays in the browser and is downloaded as a local HTML file.
const captureScript = String.raw`(function () {
  if (location.protocol !== 'https:') {
    alert('Open a public HTTPS collection page first.'); return;
  }
  if (document.getElementById('the-eye-capture')) return;
  const vogue = location.origin === 'https://www.vogue.com' && location.pathname.startsWith('/fashion-shows/');
  ${factsSource.replace(/^export /gm, '')}
  ${labelsSource.replace(/^export /gm, '')}
  if (vogue && vogueSubscriberWallVisible()) {
    alert('The gallery is showing a subscription screen. Capture stopped.'); return;
  }
  const facts = readShowFacts(showKeys);
  const photos = new Map();
  const savedKeys = new Set();
  let batches = 0;
  const panel = document.createElement('div');
  panel.id = 'the-eye-capture';
  panel.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:2147483647;background:#181818;color:white;padding:14px;border:1px solid #aaa;border-radius:8px;font:14px sans-serif;box-shadow:0 2px 12px #0008';
  const status = document.createElement('div');
  const save = document.createElement('button');
  const cancel = document.createElement('button');
  save.textContent = 'Save capture HTML';
  cancel.textContent = 'Close capture';
  for (const button of [save, cancel]) button.style.cssText = 'margin:8px 6px 0 0;padding:6px;cursor:pointer;color:#111;background:#fff;border:1px solid #aaa;border-radius:4px';
  panel.append(status, save, cancel);
  document.body.append(panel);
  function photoUrl(raw) {
    if (!raw) return null;
    try {
      const u = new URL(raw, location.href);
      if (u.protocol !== 'https:' || u.port || u.username || u.password ||
          (vogue && (u.hostname !== 'assets.vogue.com' || !u.pathname.startsWith('/photos/')))) return null;
      if (Array.from(u.searchParams.keys()).some(k => /^(?:token|access_token|auth|authorization|signature|sig|password|session|x-amz-.*|x-goog-.*)$/i.test(k))) return null;
      u.hash = '';
      return u;
    } catch { return null; }
  }
  function scan() {
    if (vogue && vogueSubscriberWallVisible()) {
      const message = 'Subscription screen. Capture paused. ' + photos.size + ' earlier photos available to save.';
      if (status.textContent !== message) status.textContent = message;
      return;
    }
    const onRunway = vogue && /^\/fashion-shows\/[\w-]+\/[\w-]+\/slideshow\/collection\/?$/.test(location.pathname);
    const active = onRunway ? readActiveRunwayPhoto() : null;
    const slide = onRunway ? location.origin + location.pathname + (/^#[\w-]{1,100}$/.test(location.hash) ? location.hash : '') : '';
    const dialogs = Array.from(document.querySelectorAll('dialog[open], [role="dialog"]'))
      .filter(el => el.getClientRects().length);
    const scope = dialogs[dialogs.length - 1] || document.querySelector('main, [role="main"]') || document;
    for (const img of scope.querySelectorAll('img')) {
      if (!img.getClientRects().length || img.closest('nav,header,footer,aside,[data-ad]')) continue;
      const owner = img.closest('figure, [data-look-number], [data-look]');
      const figure = owner?.querySelectorAll('img').length === 1 ? owner : null;
      const look = img.getAttribute('data-look-number') || figure?.getAttribute('data-look-number') ||
        img.getAttribute('data-look') || figure?.getAttribute('data-look') || '';
      const credit = img.getAttribute('data-credit') || figure?.getAttribute('data-credit') ||
        img.getAttribute('data-photographer') || figure?.getAttribute('data-photographer') || '';
      const model = img.getAttribute('data-model') || figure?.getAttribute('data-model') ||
        img.getAttribute('data-model-name') || figure?.getAttribute('data-model-name') || '';
      if (!vogue) {
        if (!img.complete || !img.naturalWidth || getComputedStyle(img).visibility !== 'visible') continue;
        const shown = photoUrl(img.currentSrc);
        if (shown && photos.size < 100 && !savedKeys.has(shown.href)) photos.set(shown.href, { url: shown.href, look, credit, model });
        continue;
      }
      const candidates = [];
      function add(raw, width) {
        const u = photoUrl(raw);
        if (!u) return;
        let path = u.pathname;
        try { path = decodeURIComponent(path); } catch {}
        const transformed = Number(path.match(/(?:^|[\/,])w_(\d+)/)?.[1] || 0);
        candidates.push({ url: u.href, score: width || transformed || 0, key: u.pathname.split('/')[2] + '/' + u.pathname.split('/').pop() });
      }
      for (const name of ['src', 'data-src', 'data-original']) add(img.getAttribute(name), 0);
      add(img.currentSrc, img.naturalWidth || 0);
      for (const name of ['srcset', 'data-srcset']) {
        let rest = img.getAttribute(name) || '';
        let count = 0;
        while (rest && count++ < 50) {
          rest = rest.replace(/^[\s,]+/, '');
          const token = rest.match(/^\S+/)?.[0];
          if (!token) break;
          rest = rest.slice(token.length);
          let descriptor = '';
          if (!token.endsWith(',')) {
            const end = rest.indexOf(',');
            descriptor = (end < 0 ? rest : rest.slice(0, end)).trim();
            rest = end < 0 ? '' : rest.slice(end + 1);
          }
          const width = descriptor.match(/^(\d+)w$/);
          if (!descriptor || width || /^\d*\.?\d+x$/.test(descriptor)) add(token.replace(/,+$/, ''), width ? Number(width[1]) : 0);
        }
      }
      const current = photoUrl(img.currentSrc || img.getAttribute('src') || img.getAttribute('data-src'));
      const activePhoto = active && current && photoUrl(active.src)?.href === current.href &&
        img.closest('[data-testid="ImageCollectionListItem"].active') ? active : null;
      for (const candidate of candidates) {
        if (!candidate.key || candidate.key.startsWith('undefined/')) continue;
        if (savedKeys.has(candidate.key)) continue;
        const previous = photos.get(candidate.key);
        if (!previous && photos.size >= 100) continue;
        if (current && candidate.key !== current.pathname.split('/')[2] + '/' + current.pathname.split('/').pop()) continue;
        const best = previous && previous.score >= candidate.score ? previous : candidate;
        const merge = (...values) => {
          const present = new Set(values.filter(Boolean).map(v => String(v).trim()));
          return values.includes(null) || present.size > 1 ? null : [...present][0] || '';
        };
        photos.set(candidate.key, {
          url: best.url, score: best.score,
          look: merge(look, previous?.look, activePhoto?.lookNumber),
          credit: merge(credit, previous?.credit, activePhoto?.credit ?? ''),
          model: merge(model, previous?.model, activePhoto?.model ?? ''),
          slide: previous?.slide || (activePhoto ? slide : ''),
        });
      }
    }
    const text = photos.size + ' new photos · ' + savedKeys.size + ' saved' +
      (photos.size >= 100 ? '. Save this batch to continue.' : '. Scroll or click through, then save.');

    if (status.textContent !== text) status.textContent = text;
  }
  let timer = null;
  function schedule() {
    if (timer !== null) return;
    timer = setTimeout(() => { timer = null; scan(); }, 250);
  }
  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true,
    characterData: true, attributeFilter: ['class', 'data-credit', 'data-model', 'data-look-number', 'src', 'srcset', 'data-src', 'data-original', 'data-srcset'] });
  window.addEventListener('scroll', schedule, true);
  document.addEventListener('load', schedule, true);
  function stop() {
    observer.disconnect();
    window.removeEventListener('scroll', schedule, true);
    document.removeEventListener('load', schedule, true);
    if (timer !== null) clearTimeout(timer);
    panel.remove();
  }
  cancel.onclick = stop;
  save.onclick = () => {
    scan();
    if (!photos.size) { status.textContent = 'No new photos. Scroll or click to continue, or close the capture.'; return; }
    const doc = document.implementation.createHTMLDocument(facts.title || document.title);
    const marker = doc.createElement('meta');
    marker.name = 'the-eye-gallery-capture'; marker.content = '1';
    doc.head.append(marker);
    for (const [key, value] of facts.fields) {
      const meta = doc.createElement('meta');
      meta.name = key; meta.content = value; doc.head.append(meta);
    }
    const main = doc.createElement('main');
    doc.body.append(main);
    for (const photo of photos.values()) {
      const figure = doc.createElement('figure');
      if (/^\d+$/.test(photo.look)) figure.setAttribute('data-look-number', photo.look);
      if (photo.credit) figure.setAttribute('data-credit', photo.credit.slice(0, 1000));
      if (photo.model) figure.setAttribute('data-model', photo.model.slice(0, 500));
      if (photo.slide) figure.setAttribute('data-slide-source', photo.slide);
      const image = doc.createElement('img');
      image.setAttribute('data-src', photo.url);
      figure.append(image);
      main.append(figure);
    }
    const blob = new Blob(['<!doctype html>\n', doc.documentElement.outerHTML], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = 'gallery-capture-' + (batches + 1) + '.html';
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    for (const key of photos.keys()) savedKeys.add(key);
    photos.clear(); batches += 1;
    scan();
  };
  scan();
})()`;

export const GALLERY_CAPTURE_BOOKMARKLET = 'javascript:' + encodeURIComponent(captureScript);
