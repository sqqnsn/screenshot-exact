# GLOSSARY-001 — Footwear reference transfer

The Eye imports the VESPRÉ Shoe Reference vocabulary as a versioned snapshot.
The original site remains independent and is never written to by The Eye.

## Data

- `src/data/footwear/terms.json` contains selectable terms, source records,
  aliases, related terms, plate IDs and links to the original reference.
- `studies.json` preserves the individual collection studies, including
  overlapping entries. Shared source IDs use one selectable term.
- `plates.json` and `sources.json` retain reference metadata. Original
  illustrations and photographs remain on the source site.
- `manifest.json` records the source commit and counts.

To rebuild from a local source checkout, run
`node scripts/import-vespre-footwear.mjs /path/to/shoe-reference FULL_COMMIT_SHA`.
Review any renamed or removed IDs before replacing a version used by saved tags.

## Use

Open **Archive → Footwear glossary** to search and browse. On an acquired
reference or collection gallery card, choose **Edit footwear tags**. Tags
apply to the reference as a whole and include an evidence status and optional
note. The acquired-reference filter applies to the current page.

Tags are saved in the `the_eye_glossary_v1` namespace of the existing
owner-scoped reference `raw_metadata`. Saving preserves other metadata and
rejects conflicting updates. This release does not change the database schema,
automatically classify images, tag individual garments within a look, or
synchronize browser-local notes from Shoe Reference.

## Illustrated studies and learning

Open **Archive → Footwear** for the shoe studies, eight chapter guides and
seven guided comparisons. A chapter or comparison can be linked directly.
Starting terms open the corresponding glossary definition in the chapter.
The comparison controls share the viewing angle, foot visibility and finish.
The study angle and weaker angle buttons return to the prescribed views.

F01–F09 identify illustrations only. Chapter unit codes organize the existing
vocabulary and are never saved or exported as tags. Term selection and export
continue to use the original `shoe:` IDs. The 233 terms, 145 studies and 37
legacy plates remain unchanged.

The [on-foot drawing study](footwear-anatomy.md) records four poses, four
views and the F02 side and three-quarter comparisons against photographs.
The illustrations show visible form. Independent visual review is still open.
