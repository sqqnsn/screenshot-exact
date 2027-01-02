import { parse, defaultTreeAdapter, type DefaultTreeAdapterTypes as Tree } from "parse5";
import { readShowFacts, showKeys } from "../../../services/vogue-browser/show-facts.mjs";
import { bestVariant, imageVariants } from "./extract-page";
import { MAX_HTML_BYTES } from "./html-limits";
import { fetchPublicCollectionHtml, publicResourceUrl } from "./public-page.server";

export type PublicReviewPhoto = {
  url: string;
  sourceUrl: string;
  lookNumber: number | null;
  credit: string | null;
  model: string | null;
  role?: "detail" | "runway";
  alternativeUrls?: string[];
};
export type PublicReview = {
  title: string;
  fields: [string, string][];
  showPages: { sourceUrl: string; title: string; fields: [string, string][] }[];
  photos: PublicReviewPhoto[];
  total: number;
  pages: number;
  warnings: string[];
  incomplete: boolean;
  accessRestricted?: boolean;
};

const attr = (el: Tree.Element, name: string) =>
  el.attrs.find((a) => a.name === name)?.value ?? null;
const classes = (el: Tree.Element) => (attr(el, "class") ?? "").split(/\s+/);
const isElement = (n: Tree.Node): n is Tree.Element => "tagName" in n;
const decorative =
  /(?:^|[\s_-])(?:logo|icon|avatar|ads?|advert|advertisement|sponsored|spacer|placeholder)(?:$|[\s_-])/i;

function publicLink(value: string, base?: string) {
  try {
    const url = new URL(value, base);
    if (url.hash) return null;
    return publicResourceUrl(url.href);
  } catch {
    return null;
  }
}

// Only an explicit next link can move the scanner. Preserve every non-page
// parameter (including repeated keys) so two shows on one PHP route stay apart.
function pagination(url: URL) {
  const query = new URLSearchParams(url.search);
  const params = [...query.keys()].filter((k) => /^(?:page|p|paged|pg)$/i.test(k));
  const path = url.pathname.match(/\/page(?:[-/])?(\d+)(?:\.html?)?\/?$/i);
  if (params.length + Number(!!path) > 1) return null;
  const number = params[0] ? query.get(params[0]) : path?.[1];
  if (number != null && !/^\d{1,6}$/.test(number)) return null;
  if (params[0]) query.delete(params[0]);
  query.sort();
  const stem = (path ? url.pathname.slice(0, path.index) : url.pathname).replace(/\/$/, "");
  return { identity: url.origin + stem + "?" + query, page: Number(number ?? 1) };
}

function nextLink(el: Tree.Element, parents: Tree.Element[]) {
  if (!["a", "link"].includes(el.tagName) || !attr(el, "href")) return false;
  if (parents.some((n) => attr(n, "aria-disabled") === "true" || classes(n).includes("disabled")))
    return false;
  return (
    (attr(el, "rel") ?? "").split(/\s+/).some((t) => t.toLowerCase() === "next") ||
    (parents.some((n) => classes(n).includes("next")) &&
      parents.some((n) => classes(n).some((c) => c === "pager" || c === "pagination")))
  );
}

function textContent(node: Tree.Element, depth = 0): string {
  if (depth > 80) throw new Error("HTML nesting limit");
  return node.childNodes
    .map((n) => {
      if ("value" in n) return n.value;
      if (
        !isElement(n) ||
        ["template", "script", "style"].includes(n.tagName) ||
        attr(n, "hidden") !== null ||
        attr(n, "aria-hidden") === "true"
      )
        return "";
      return (
        textContent(n, depth + 1) + (["br", "p", "div", "li"].includes(n.tagName) ? "\n" : " ")
      );
    })
    .join("");
}

function ancestry(el: Tree.Element) {
  const result = [];
  for (let n: Tree.ParentNode | null = el; n && isElement(n); n = n.parentNode) {
    if (result.length >= 80) throw new Error("HTML nesting limit");
    result.push(n);
  }
  return result;
}

// Supply only the three inert metadata selectors consumed by readShowFacts.
// Browser globals, script execution and page-specified network loads stay out.
function showFacts(elements: Tree.Element[], url: URL) {
  const meta: Tree.Element[] = [],
    scripts: Tree.Element[] = [];
  let title = "";
  for (const el of elements) {
    if (!["meta", "title", "script"].includes(el.tagName)) continue;
    if (
      ancestry(el).some(
        (n) =>
          ["aside", "nav", "footer"].includes(n.tagName) ||
          attr(n, "data-ad") !== null ||
          attr(n, "itemtype")?.endsWith("/Product"),
      )
    )
      continue;
    if (el.tagName === "title") title ||= textContent(el);
    if (el.tagName === "meta" && attr(el, "content")) meta.push(el);
    if (el.tagName === "script" && attr(el, "type")?.toLowerCase() === "application/ld+json")
      scripts.push(el);
  }
  const root = {
    querySelector: () => ({ textContent: title }),
    querySelectorAll: (selector: string) => {
      const selected = selector === "meta[content]" ? meta : scripts.slice(0, 20);
      return selected.map((el) => ({
        getAttribute: (key: string) => attr(el, key),
        closest: () => null,
        textContent: textContent(el),
      }));
    },
  };
  return readShowFacts(showKeys, root as unknown as DocumentFragment, false, url.href);
}

function single(values: Array<string | null | undefined>) {
  const unique = new Set(
    values.map((v) => v?.trim().replace(/\s+/g, " ")).filter((v): v is string => !!v),
  );
  const [value] = unique;
  return unique.size === 1 &&
    value &&
    value.length <= 500 &&
    !/[<>]/.test(value) &&
    !/^(?:unknown|n\/?a|not documented|credit not documented|[-–—]+)$/i.test(value)
    ? value
    : null;
}

function photoEvidence(
  image: Tree.Element,
  parents: Tree.Element[],
  counts: Map<Tree.Element, number>,
) {
  const hasLook = (el: Tree.Element) =>
    attr(el, "data-look-number") !== null || attr(el, "data-look") !== null;
  const owners = parents.filter((n) => hasLook(n) && counts.get(n) === 1);
  const figure = parents.find((el) => el.tagName === "figure");
  // A shared figure with multiple photos cannot assign its caption to any one of them.
  const scope = parents.filter(
    (n) => n === image || ((n === figure || owners.includes(n)) && counts.get(n) === 1),
  );
  const attributes = (...keys: string[]) => scope.flatMap((n) => keys.map((key) => attr(n, key)));
  const captions =
    figure && scope.includes(figure)
      ? figure.childNodes
          .filter(isElement)
          .filter(
            (n) =>
              n.tagName === "figcaption" &&
              attr(n, "hidden") === null &&
              attr(n, "aria-hidden") !== "true",
          )
          .flatMap((n) =>
            textContent(n)
              .split(/[\n|;·]/)
              .map((s) => s.trim()),
          )
      : [];
  const labels = (pattern: RegExp) => captions.map((line) => line.match(pattern)?.[1]);
  const look = single([
    ...attributes("data-look-number", "data-look"),
    ...labels(/^look\s*[:#]?\s*(\d+)$/i),
  ]);
  const credit = single([
    ...attributes("data-credit", "data-photographer"),
    ...labels(/^(?:photo(?:grapher|graphy)?|credit)\s*:\s*(.+)$/i),
  ]);
  const model = single([
    ...attributes("data-model", "data-model-name"),
    ...labels(/^models?\s*:\s*(.+)$/i),
  ]);
  const context = attributes("data-role", "data-angle", "data-view", "class")
    .join(" ")
    .replace(/[_-]/g, " ");
  const angle = single(attributes("data-angle", "data-view"));
  const role = /\b(detail|close ?up)\b/i.test(context)
    ? ("detail" as const)
    : /\b(runway|catwalk)\b/i.test(context) || /^(front|side|back|rear|profile)$/i.test(angle ?? "")
      ? ("runway" as const)
      : undefined;
  return {
    credit,
    model,
    lookNumber: look && /^\d{1,6}$/.test(look) && +look > 0 && +look <= 100000 ? +look : null,
    ...(role ? { role } : {}),
  };
}

function readPage(html: string, url: URL) {
  let nodes = 0;
  const root = parse(html, {
    treeAdapter: {
      ...defaultTreeAdapter,
      createElement(tag, ns, attrs) {
        if (++nodes > 100_000) throw new Error("HTML size limit");
        return defaultTreeAdapter.createElement(tag, ns, attrs);
      },
    },
  });
  const elements: Tree.Element[] = [];
  const pending = [...root.childNodes].reverse();
  while (pending.length) {
    const node = pending.pop()!;
    if (!isElement(node)) continue;
    if (["meta", "title", "script", "link", "a", "img"].includes(node.tagName)) elements.push(node);
    for (let i = node.childNodes.length - 1; i >= 0; i--) pending.push(node.childNodes[i]!);
  }
  const next = new Set<string>();
  const counts = new Map<Tree.Element, number>();
  const images: Array<{ el: Tree.Element; parents: Tree.Element[] }> = [];
  for (const el of elements) {
    if (el.tagName === "img") {
      const parents = ancestry(el);
      if (
        parents.some(
          (n) =>
            attr(n, "hidden") !== null ||
            attr(n, "aria-hidden") === "true" ||
            ["aside", "nav", "header", "footer"].includes(n.tagName) ||
            attr(n, "role") === "navigation" ||
            attr(n, "data-ad") !== null ||
            decorative.test((attr(n, "class") ?? "") + " " + (attr(n, "id") ?? "")),
        )
      )
        continue;
      for (const n of parents) counts.set(n, (counts.get(n) ?? 0) + 1);
      images.push({ el, parents });
    } else if (["link", "a"].includes(el.tagName) && nextLink(el, ancestry(el))) {
      next.add(publicLink(attr(el, "href")!, url.href)?.href ?? "");
    }
  }
  const photos: PublicReviewPhoto[] = [];
  for (const { el, parents } of images.slice(0, 500)) {
    const variants = imageVariants({ getAttribute: (key) => attr(el, key) }, url.href).filter(
      (v) => !v.fallback && publicLink(v.url),
    );
    if (!variants.length) continue;
    const best = bestVariant(variants);
    const alternatives = [...new Set(variants.map((v) => v.url))]
      .filter((v) => v !== best.url)
      .slice(0, 20);
    photos.push({
      url: best.url,
      sourceUrl: url.href,
      ...photoEvidence(el, parents, counts),
      ...(alternatives.length ? { alternativeUrls: alternatives } : {}),
    });
  }
  return { ...showFacts(elements, url), next, photos, skipped: images.length - photos.length };
}

export async function readPublicReview(
  key: string,
  fetchPage = fetchPublicCollectionHtml,
): Promise<PublicReview> {
  const report: PublicReview = {
    title: "",
    fields: [],
    showPages: [],
    photos: [],
    total: 0,
    pages: 0,
    warnings: [],
    incomplete: false,
  };
  const warn = (message: string) => {
    report.incomplete = true;
    report.warnings.push(message);
  };
  const deadline = Date.now() + 75_000;
  let remaining = MAX_HTML_BYTES;
  let url = publicLink(key);
  const visited = new Set<string>();
  if (!url) warn("The collection needs a public HTTPS URL without credentials.");
  while (url) {
    if (
      Date.now() >= deadline ||
      report.pages >= 20 ||
      report.photos.length >= 3000 ||
      remaining <= 0
    ) {
      warn("This scan reached its limit. Check the remaining pages separately.");
      break;
    }
    visited.add(url.href);
    const response = await fetchPage(url.href);
    if (!response.ok) {
      if (["ACCESS_FORBIDDEN", "ACCESS_UNAUTHORIZED", "RATE_LIMITED"].includes(response.code))
        report.accessRestricted = true;
      warn(response.message.slice(0, 500));
      break;
    }
    remaining -= new TextEncoder().encode(response.html).byteLength;
    if (remaining < 0 || response.pageUrl !== url.href) {
      warn("The next page exceeded the scan size limit or returned a different address.");
      break;
    }
    let page;
    try {
      page = readPage(response.html, url);
    } catch {
      warn("This page was too complex to check safely.");
      break;
    }
    if (!report.pages) report.title = page.title ?? "";
    report.showPages.push({ sourceUrl: url.href, title: page.title ?? "", fields: page.fields });
    report.fields.push(...page.fields);
    report.pages++;
    const accepted = page.photos.slice(0, 3000 - report.photos.length);
    const skipped = page.skipped + page.photos.length - accepted.length;
    report.photos.push(...accepted);
    report.total += accepted.length + skipped;
    if (skipped)
      warn(
        "Page " +
          report.pages +
          " skipped " +
          skipped +
          " image(s) without a usable public link or beyond the scan limit.",
      );
    if (!page.next.size) break;
    const target = publicLink([...page.next][0]!);
    const current = pagination(url);
    const next = target && pagination(target);
    if (
      page.next.size !== 1 ||
      !target ||
      visited.has(target.href) ||
      !current ||
      !next ||
      current.identity !== next.identity ||
      next.page !== current.page + 1
    ) {
      warn(
        "The next link was ambiguous, repeated or outside this collection. The scan stopped here.",
      );
      break;
    }
    url = target;
  }
  if (!report.photos.length && !report.incomplete)
    warn("This page had no usable photo links. It may load photos interactively.");
  return report;
}
