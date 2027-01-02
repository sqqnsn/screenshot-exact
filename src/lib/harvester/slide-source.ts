// A slide reference must belong to the exact Vogue show under review.
export function validSlideSource(value: unknown, pageUrl: string) {
  if (typeof value !== "string" || value.length > 4096) return null;
  try {
    const url = new URL(value);
    const page = new URL(pageUrl);
    if (
      page.username ||
      page.password ||
      page.search ||
      page.origin !== "https://www.vogue.com" ||
      !/^\/fashion-shows\/[\w-]+\/[\w-]+\/?$/.test(page.pathname)
    )
      return null;
    const expected = page.origin + page.pathname.replace(/\/$/, "") + "/slideshow/collection";
    if (
      url.username ||
      url.password ||
      url.search ||
      (url.origin + url.pathname).replace(/\/$/, "") !== expected
    )
      return null;
    if (url.hash && !/^#[\w-]{1,100}$/.test(url.hash)) url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}
