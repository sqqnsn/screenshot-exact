import { expect, it } from "vitest";
import { slideTargets, validatedLabels } from "@/lib/harvester/vogue-slides";

const page = "https://www.vogue.com/fashion-shows/spring-2012-ready-to-wear/d-g";
const photo = (id: number) => ({
  url: "https://assets.vogue.com/photos/" + id + "/w_640/photo.jpg",
  lookNumber: 4,
  credit: "Existing credit",
  model: null,
});
const sourceUrl = page + "/slideshow/collection#4";

it("tries unchecked photos first and revisits a slide link that still lacks a model", () => {
  expect(
    slideTargets(page, [
      { ...photo(1), slideSource: sourceUrl },
      photo(2),
      { ...photo(3), model: "Named" },
      photo(4),
      photo(4),
      { ...photo(5), ambiguous: true },
    ]),
  ).toEqual([
    { id: "2/photo.jpg", lookNumber: 4 },
    { id: "1/photo.jpg", lookNumber: 4 },
  ]);
});

it("rejects duplicate, cross-show, backstage and conflicting slide evidence", () => {
  const targets = slideTargets(page, [1, 2, 3, 4, 5, 6].map(photo));
  const [a, b, c, d, e] = targets.map((t) => ({ ...t, sourceUrl, credit: null, model: "Someone" }));
  expect(
    validatedLabels(page, targets, [
      a,
      a,
      { ...b, sourceUrl: sourceUrl.replace("2012", "2011") },
      { ...c, sourceUrl: sourceUrl.replace("collection", "backstage") },
      { ...d, lookNumber: 5 },
      e,
    ]),
  ).toEqual([e]);
});
