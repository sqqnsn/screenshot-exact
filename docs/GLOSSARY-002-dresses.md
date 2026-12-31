# GLOSSARY-002 · Dress plates

Open **Archive → Dress plates**. The directory links to comparison chapters. Each card opens an individually addressable study, with a lineup of variations, observation cues, construction questions, a styling exercise, related plates and further reading. Compare opens a second study alongside the first. Try these routes within the authenticated archive.

- `/archive?section=dresses&plate=D02.03` compares seven midi designs.
- `/archive?section=dresses&plate=D05.06` separates cowl depth, asymmetry and possible support.
- `/archive?section=dresses&plate=D10.03` compares working and fixed wraps.

## Scope and evidence

For new realistic garment studies, apply the [illustration standards](STANDARDS.md#illustrations) to one prototype before adding variants. The existing editorial diagrams have no blanket photographic approval.

This first edition covers 16 chapters and 209 studies. The original D01–D11 sequence is retained. D12–D16 cover backs, surface, behavior, hem profiles and collars. The 641 variation drawings include repeated design elements for controlled comparisons. They are editorial examples, not 641 additional tags.

Dressmaker prompted the independent study of [bodices](https://dressmakerwiki.com/patterns/bodices), [sleeves](https://dressmakerwiki.com/patterns/sleeves), [skirts](https://dressmakerwiki.com/patterns/skirts) and [collars](https://dressmakerwiki.com/patterns/collars). Those are community catalogs. Game assets, scores, fictional names and unlock mechanics are outside this atlas. The figures are original diagrams, not to scale. The historical examples are selective. Use object documentation for attribution, exact structure, use and date.

The object and reading links are comparisons, including counterexamples and general technique references. They do not identify the source of a drawing. No external media is fetched. The source registry holds links and original reading notes. Styling prompts are proposals. Aliases include search clues and nearby vocabulary.

## Tagging and revision

The existing editor accepts both footwear and dress terms. A reference can hold different facets, such as the length, crossover and neckline. Keep the existing evidence status and 40-tag limit per reference. Record the particular variation in the evidence note. Leave unknowns untagged. Filtering applies to the current acquired-reference page. This feature does not classify automatically or write to the original shoe site.

- `src/data/dresses/plates.json` stores stable chapter and child IDs. Keep existing IDs and append new ones. IDs do not depend on runtime array order. A study ID such as D05.06 becomes the tag `dress:D05.06`. Migrate saved terms before retiring an ID.
- `src/data/dresses/sources.json` holds comparison objects and reading sources. Preserve keys while updating links. Add source notes explaining what the source establishes.
- `src/lib/dress-drawing.ts` renders the controlled figure and cropped details from bundled drawing instructions. Keep user-supplied text outside the renderer.
- `src/lib/dress-atlas.ts` indexes names, related search vocabulary, variations, distinctions and source titles. The archive uses the same glossary validator and authenticated save operation for both vocabularies.

Audit overlaps by asking whether a feature can be observed independently from the linked chapter. Prefer variants and search aliases for narrow differences. Preserve separate axes where co-tagging is informative, such as a halter with a cowl. Do not backfill fibers, hidden support or period identity from an outline.
