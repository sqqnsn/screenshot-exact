// Runs only when the user activates the bookmark on an open Vogue gallery.
// The capture stays in the browser and is downloaded as a local HTML file.
const captureScript = String.raw`(function () {
  if (location.origin !== 'https://www.vogue.com' || !location.pathname.startsWith('/fashion-shows/')) {
    alert('Open a Vogue Runway collection first.'); return;
  }
  if (document.getElementById('the-eye-capture')) return;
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
      if (u.protocol !== 'https:' || u.hostname !== 'assets.vogue.com' || u.port || u.username || u.password ||
          !u.pathname.startsWith('/photos/')) return null;
      if (Array.from(u.searchParams.keys()).some(k => /^(?:token|access_token|auth|authorization|signature|sig|x-amz-.*|x-goog-.*)$/i.test(k))) return null;
      u.hash = '';
      return u;
    } catch { return null; }
  }
  function scan() {
    const dialogs = Array.from(document.querySelectorAll('dialog[open], [role="dialog"]'))
      .filter(el => el.getClientRects().length);
    const scope = dialogs[dialogs.length - 1] || document.querySelector('main, [role="main"]') || document;
    for (const img of scope.querySelectorAll('img')) {
      if (!img.getClientRects().length || img.closest('nav,header,footer,aside,[data-ad]')) continue;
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
      const figure = img.closest('figure, [data-look-number], [data-look]');
      for (const candidate of candidates) {
        if (!candidate.key || candidate.key.startsWith('undefined/')) continue;
        if (savedKeys.has(candidate.key)) continue;
        const previous = photos.get(candidate.key);
        if (!previous && photos.size >= 100) continue;
        if (!previous || candidate.score > previous.score) {
          photos.set(candidate.key, {
            url: candidate.url, score: candidate.score,
            look: img.getAttribute('data-look-number') || figure?.getAttribute('data-look-number') ||
              img.getAttribute('data-look') || figure?.getAttribute('data-look') || '',
            credit: img.getAttribute('data-credit') || figure?.getAttribute('data-credit') || ''
          });
        }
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
    attributeFilter: ['src', 'srcset', 'data-src', 'data-original', 'data-srcset'] });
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
    const doc = document.implementation.createHTMLDocument(document.title);
    const marker = doc.createElement('meta');
    marker.name = 'the-eye-gallery-capture'; marker.content = '1';
    doc.head.append(marker);
    const allowedMeta = new Set(['designer', 'house', 'brand', 'fashion:designer', 'fashion:house', 'season',
      'fashion:season', 'year', 'fashion:year', 'collection', 'collection-name', 'collectionname',
      'fashion:collection', 'runwaylocation', 'location', 'photographer', 'credit', 'datepublished', 'og:title']);
    for (const original of document.querySelectorAll('meta[content]')) {
      const key = original.getAttribute('name') || original.getAttribute('property') || original.getAttribute('itemprop') || '';
      const value = original.getAttribute('content') || '';
      if (!allowedMeta.has(key.toLowerCase()) || !value) continue;
      const meta = doc.createElement('meta');
      meta.name = key.toLowerCase(); meta.content = value.slice(0, 1000); doc.head.append(meta);
    }
    const main = doc.createElement('main');
    doc.body.append(main);
    for (const photo of photos.values()) {
      const figure = doc.createElement('figure');
      if (/^\d+$/.test(photo.look)) figure.setAttribute('data-look-number', photo.look);
      if (photo.credit) figure.setAttribute('data-credit', photo.credit.slice(0, 1000));
      const image = doc.createElement('img');
      image.src = photo.url;
      figure.append(image);
      main.append(figure);
    }
    const blob = new Blob(['<!doctype html>\n', doc.documentElement.outerHTML], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = 'vogue-gallery-capture-' + (batches + 1) + '.html';
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    for (const key of photos.keys()) savedKeys.add(key);
    photos.clear(); batches += 1;
    scan();
  };
  scan();
})()`;

export const VOGUE_CAPTURE_BOOKMARKLET = 'javascript:' + encodeURIComponent(captureScript);
