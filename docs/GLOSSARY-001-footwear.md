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
