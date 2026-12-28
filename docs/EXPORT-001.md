# The Eye · File exports

In the private archive, open **Footwear glossary** or **Dress plates** and choose
**Export terms**. The picker covers all search matches, the current chapter,
or the open study. Choose individual terms or select all. Expand **Preview**
to see exactly what will be saved.

For credits, select rows under **Acquired references** and choose **Export
selected**. Collection galleries also offer **Export references** for the
current page. Use **all listed references** to load additional pages on demand.
The limit on indexed imported records still applies. Keep the collection
unchanged during paging. The reader checks counts, duplicate IDs and current
page membership but does not lock the database.

## Choosing a file

- JSON is the versioned exchange copy. Retain the original when sending
  a selection for review. This release only creates files.
- CSV is for spreadsheets. Array fields contain compact JSON. A leading
  apostrophe protects cells that could be interpreted as formulas.
- Markdown is for reading. Whitespace is normalized and markup is escaped.

## Version 1

`the-eye.taxonomy` carries a `baseRevision` and selected `terms` in ID order.
The revision is the SHA-256 digest of UTF-8 JSON for the public vocabulary
projection and source IDs, independent of the selection. Use `exportCatalog()`
for the same revision when comparing a later file. Existing shoe and dress
tag IDs are preserved. A dress chapter such as `dress:D05` is a group target
in the export catalog. Links to unselected terms and sources remain IDs.
An omitted ID says nothing about deletion.

`the-eye.references` carries a separate `records` array sorted by ID.
It preserves attribution, license and rights on each row. A sequence position
never becomes a documented look number. Only explicitly checked HTTP(S)
citation links are included. Check each entire URL for private parameters.
Approvals expire when the dialog closes.

Files are assembled in the browser. Neither format includes media, signed
previews, owner IDs, raw metadata, private notes or saved tag evidence.
Downloaded files can still contain sensitive text. Review them before sharing.
