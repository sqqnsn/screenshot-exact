// Runs inside the public slideshow. Vogue places the active photo and its
// caption in separate columns of the same grid, above the filmstrip.
export function readActiveRunwayPhoto() {
  const grids = Array.from(document.querySelectorAll('main [class*="RunwayGalleryGridWrapper"]'))
    .filter(grid => grid.getClientRects().length && !grid.closest('[hidden], [aria-hidden="true"]'));
  if (grids.length !== 1) return null;
  const grid = grids[0];
  const images = Array.from(grid.querySelectorAll('[data-testid="ImageCollectionListItem"].active img'))
    .filter(img => !img.closest('[hidden], [aria-hidden="true"], [data-testid="expanded-filmstrip"]'));
  if (images.length !== 1) return null;
  const image = images[0];
  const active = image.closest('[data-testid="ImageCollectionListItem"]');
  const label = (selector, prefix, attr) => {
    const labels = Array.from(grid.querySelectorAll(selector))
      .filter(node => node.getClientRects().length && !node.closest('[hidden], [aria-hidden="true"], [data-testid="expanded-filmstrip"], [data-testid="ImageCollectionListItem"]:not(.active)'))
      .map(node => node.textContent?.match(prefix)?.[1]);
    const values = new Set([...labels, image.getAttribute(attr), active.getAttribute(attr)]
      .map(value => value?.replace(/\s+/g, ' ').trim()).filter(value => value && value.length <= 500));
    return values.size === 1 ? [...values][0] : null;
  };
  const looks = new Set([image, active].flatMap(node => ['data-look-number', 'data-look'].map(name => node.getAttribute(name)))
    .filter(value => /^\d{1,3}$/.test(value)).map(Number));
  for (const node of [active, image, ...grid.querySelectorAll('[class*="ImageInfoLook"], [data-testid="look-number"], [data-testid="look-label"]')]) {
    if (!node.getClientRects().length || node.closest('[hidden], [aria-hidden="true"], [data-testid="expanded-filmstrip"], [data-testid="ImageCollectionListItem"]:not(.active)')) continue;
    for (const text of [node.getAttribute('aria-label'), node.textContent]) {
      const match = text?.trim().match(/^Look\s*[:#]?\s*(\d{1,3})$/i);
      if (match && +match[1]) looks.add(+match[1]);
    }
  }
  if (looks.size > 1) return null;
  return {
    src: image.currentSrc || image.getAttribute('src') || image.getAttribute('data-src'),
    ...(looks.size ? { lookNumber: [...looks][0] } : {}),
    credit: label('[class*="ImageInfoPhotoCredit"]', /^\s*(?:Photo|Photography|Photographer):\s*([\s\S]+)$/i, 'data-credit'),
    model: label('[class*="ImageInfoModel"]', /^\s*Models?:\s*([\s\S]+)$/i, 'data-model'),
  };
}

export function vogueSubscriberWallVisible() {
  // Vogue also uses this wording in ordinary subscriber promotions. Only
  // treat a visible subscription screen or modal as a block.
  const screens = document.querySelectorAll('[data-testid="expanded-canvas"], dialog[open], [aria-modal="true"]');
  return Array.from(screens).some(screen => {
    if (screen.closest('[hidden], [aria-hidden="true"], [inert]')) return false;
    return Array.from(screen.querySelectorAll('p, h1, h2, h3, [role="heading"]')).some(label => {
      if (!/^Vogue Runway is exclusive to subscribers$/i.test(label.textContent?.trim() ?? '')) return false;
      if (!label.getClientRects().length || !screen.getClientRects().length) return false;
      for (let element = label; element; element = element.parentElement) {
        if (element.matches('[hidden], [aria-hidden="true"], [inert]')) return false;
        const style = getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' || style.opacity === '0') return false;
      }
      return true;
    });
  });
}
