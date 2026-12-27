import chapters from '@/data/dresses/plates.json';
import bibliography from '@/data/dresses/sources.json';

export const dressChapters = chapters;
export type DressChapter = (typeof chapters)[number];
export type DressStudy = DressChapter['entries'][number];
export const dressStudies = chapters.flatMap(chapter => chapter.entries);
export const chapterById = new Map(chapters.map(chapter => [chapter.id, chapter]));
export const studyById = new Map(dressStudies.map(study => [study.id, study]));
export const sourceById = new Map(bibliography.map(source => [source.id, source]));
export const dressTagId = (study: DressStudy) => 'dress:' + study.id;
export const dressLabel = (id: string) => studyById.get(id)?.name ?? chapterById.get(id)?.name;
export const dressTerms = chapters.flatMap(chapter => chapter.entries.map(study => ({
  id: dressTagId(study), name: study.name, category: 'Dress · ' + chapter.name,
  definition: study.definition, aliases: study.aliases, plate: study.id,
})));
const normalize = (s: string) => s.toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const index = dressStudies.map((study, i) => {
  const term = dressTerms[i]!;
  const title = normalize(study.name);
  const cues = normalize([study.id, ...study.aliases, ...study.variants.map(item => item.name)].join(' '));
  const full = normalize([title, cues, term.category, study.definition, study.distinction,
    ...study.sources.map(key => sourceById.get(key)?.label)].join(' '));
  return { study, term, title, cues, full };
});
export function searchDressStudies(query: string) {
  const q = normalize(query);
  if (!q) return [];
  const parts = q.split(' ');
  const rank = (r: (typeof index)[number]) => r.title === q ? 0 :
    r.title.startsWith(q) ? 1 : r.title.includes(q) ? 2 : r.cues.includes(q) ? 3 : 4;
  return index.filter(r => parts.every(word => r.full.includes(word)))
    .sort((a, b) => rank(a) - rank(b));
}
