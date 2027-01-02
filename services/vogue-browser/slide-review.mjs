import { sameRunwayGallery } from './gallery.mjs';

// A separate session receives only identities from the completed grid. No photo
// list, show facts or grid diagnostics are returned by this endpoint.
export async function reviewRunwaySlides(port, pageUrl, ids, deadlineMs = 80000) {
  const deadline = Date.now() + deadlineMs;
  const slideLabels = [];
  const finish = stop => ({ ok: true, pageUrl, slideLabels, stop });
  try {
    await port.open(pageUrl);
    if (!await port.viewAll(true)) {
      return finish(await port.accessRestricted() ? 'access-restricted' : 'unavailable');
    }
    for (const id of ids) {
      if (Date.now() >= deadline) return finish('deadline');
      if (await port.accessRestricted()) return finish('access-restricted');
      // inspectLook verifies the active image ID and filename after the click.
      // An unnumbered photo can still have a credit or model name.
      const detail = await port.inspectLook(null, id, deadline);
      if (await port.accessRestricted()) return finish('access-restricted');
      if (!detail || !sameRunwayGallery(detail.sourceUrl, pageUrl)) continue;
      slideLabels.push({ id, sourceUrl: detail.sourceUrl, lookNumber: detail.lookNumber ?? null,
        credit: detail.credit ?? null, model: detail.model ?? null });
    }
    return finish(slideLabels.length === ids.length ? null : 'unverified');
  } catch {
    return finish('unavailable');
  }
}
