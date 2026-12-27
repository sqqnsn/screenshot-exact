// Rebuild the checked-in vocabulary from a local checkout of Shoe Reference.
// Usage: node scripts/import-vespre-footwear.mjs /path/to/shoe-reference SOURCE_COMMIT
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [sourceRoot, commit] = process.argv.slice(2);
if (!sourceRoot || !/^[a-f0-9]{40}$/.test(commit ?? '')) {
  throw new Error('Provide the local Shoe Reference checkout and its full commit SHA.');
}
const output = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/data/footwear');
const read = async name => JSON.parse(await readFile(path.join(sourceRoot, 'content', name + '.json'), 'utf8'));
const [entries, collections, plates, sources] = await Promise.all(['entries', 'collections', 'plates', 'sources'].map(read));
const origin = 'https://vespre-shoe-reference.dkqmsj7wng.chatgpt.site';
const byOriginalId = new Map();
const terms = [];
function add(record, category, url) {
  const id = 'shoe:' + record.id;
  const term = {
    id, name: record.name, category, definition: record.definition,
    recognize: record.recognize ?? '', caution: record.caution ?? '',
    aliases: record.aliases ?? [], related: [], plateIds: record.plateIds ?? [],
    sourceIds: record.sourceIds ?? [], sourceUrl: url, original: record,
  };
  if (byOriginalId.has(record.id)) throw new Error('Duplicate term: ' + record.id);
  byOriginalId.set(record.id, term);
  terms.push(term);
  return term;
}
for (const entry of entries) {
  add(entry, entry.category, origin + '/#term=' + encodeURIComponent(entry.id));
}
const studies = [];
for (const collection of collections) {
  const rows = await read(collection.slug);
  for (const row of rows) {
    let term = byOriginalId.get(row.id);
    const url = origin + '/' + encodeURIComponent(collection.slug) + '/#type=' + encodeURIComponent(row.id);
    if (!term) term = add(row, collection.title + ' · ' + row.group, url);
    // Preserve each study separately even when its ID overlaps a glossary entry.
    studies.push({ collection: collection.slug, termId: term.id, sourceUrl: url, record: row });
  }
}
for (const entry of [...entries, ...studies.map(s => s.record)]) {
  const term = byOriginalId.get(entry.id);
  for (const related of entry.related ?? []) {
    const target = byOriginalId.get(related);
    if (target && target.id !== term.id && !term.related.includes(target.id)) term.related.push(target.id);
  }
}
await mkdir(output, { recursive: true });
const write = (name, value) => writeFile(path.join(output, name + '.json'), JSON.stringify(value, null, 2) + '\n');
await Promise.all([
  write('terms', terms), write('studies', studies), write('plates', plates), write('sources', sources),
  write('manifest', { schemaVersion: 1, origin, sourceCommit: commit, glossaryEntries: entries.length,
    selectableTerms: terms.length, studies: studies.length, plates: plates.length, sources: sources.length }),
]);
console.log('Prepared', terms.length, 'terms and', studies.length, 'studies.');
