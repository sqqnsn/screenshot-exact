import { canonicalVogueCollectionUrl } from '../imported-collection-utils';

export const showFields = ['house', 'season', 'collection', 'designer'] as const;
export type ShowField = typeof showFields[number];
export const fieldLabels = { house: 'Fashion house', season: 'Season and year', collection: 'Collection', designer: 'Designer' };
export const fieldLimits = { house: 200, season: 100, collection: 200, designer: 200 };
export const origins = ['documented', 'title', 'url', 'manual', 'cleared', 'unknown'] as const;
export type Origin = typeof origins[number];
export const originLabels: Record<Origin, string> = {
  documented: 'Documented', title: 'Suggested from title', url: 'Suggested from URL',
  manual: 'Entered manually', cleared: 'Left blank', unknown: 'Unknown',
};
type Evidence = { value: string; origin: 'documented' | 'title' | 'url' };
type Suggestion = { value: string; origin: Origin; alternatives: Evidence[]; partial?: string };
export type Suggestions = Record<ShowField, Suggestion>;
export type Edits = Partial<Record<ShowField, string>>;
export type ShowFacts = { fields: [string, string][]; title: string | null };

// Use the complete runway title as the collection name. Never interpret a
// publication date, author, photo credit or house name as a designer.
const seasons: Record<string, string> = {
  spring: 'Spring', summer: 'Summer', springsummer: 'Spring/Summer', ss: 'Spring/Summer',
  fall: 'Fall', autumn: 'Autumn', winter: 'Winter', fallwinter: 'Fall/Winter',
  autumnwinter: 'Autumn/Winter', fw: 'Fall/Winter', aw: 'Autumn/Winter',
  prefall: 'Pre-Fall', resort: 'Resort', cruise: 'Cruise',
};
const categories: Record<string, string> = {
  readytowear: 'Ready-to-Wear', rtw: 'Ready-to-Wear', couture: 'Couture',
  hautecouture: 'Haute Couture', menswear: 'Menswear', womenswear: 'Womenswear', bridal: 'Bridal',
};
const compact = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const yearPattern = /\b(?:18|19|20)\d{2}\b/;
export function showYear(value: string) {
  return value.match(yearPattern)?.[0] ?? null;
}

function readSeason(text: string) {
  const parts = text.match(/^([a-z][a-z /-]{0,18}?)\s*((?:18|19|20)\d{2})(?:\s+([a-z -]+))?$/i);
  if (!parts) return null;
  const name = seasons[compact(parts[1]!)];
  const category = parts[3] ? categories[compact(parts[3])] : '';
  if (typeof name !== 'string' || (parts[3] && !category) || typeof category !== 'string') return null;
  return { season: name + ' ' + parts[2], category };
}

function fromTitle(title: string | null, vogue: boolean) {
  const clean = title?.replace(/\s*(?:\||–|—|-)\s*Vogue(?: Runway)?\s*$/i, '')
    .replace(/\s+(?:Fashion Show|Collection|Runway)(?:\s+(?:Photos|Slideshow))?$/i, '').trim();
  if (!clean || clean.length > 200) return null;
  const match = clean.match(/^(.+?)\s+((?:pre[- ]?fall|spring|summer|fall|autumn|winter|resort|cruise|s\/?s|[af]\/?w)(?=\b|\d).*)$/i);
  if (!match) return null;
  const house = match[1]!.trim();
  const show = readSeason(match[2]!);
  // Outside a recognised Vogue collection URL require the runway category.
  if (!show || (!vogue && !show.category) || !/^\p{L}[\p{L}\p{M}\p{N} &.'’+/-]{0,99}$/u.test(house)
    || /\b(?:review|photos?|look|best|from|at|for|by|shows?|vogue|runway|collection|fashion)\b/i.test(house)) return null;
  return { house, ...show, collection: [house, show.season, show.category].filter(Boolean).join(' ') };
}

function fromUrl(url: string | null, titleHouse?: string) {
  if (!url) return null;
  const [, , slug, name] = new URL(url).pathname.split('/');
  if (!slug || !name) return null;
  const show = readSeason(slug.replaceAll('-', ' '));
  if (!show) return null;
  // A slug loses punctuation and accents. Prefer the printed spelling,
  // and never expand ambiguous initials or guess a person's name.
  const words = name.split('-');
  const house = titleHouse && compact(titleHouse) === compact(name) ? titleHouse :
    words.every(word => /^[a-z]{2,}$/.test(word)) && name.length <= 100
      ? words.map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ') : '';
  const collection = house ? [house, show.season, show.category].filter(Boolean).join(' ') : '';
  return { house, ...show, collection, slug: name };
}

// Match equivalent runway labels without rewriting the source spelling.
function comparable(value: string) {
  return compact(value)
    .replace(/springsummer(?=\d{4})/, 'spring')
    .replace(/(?:fallwinter|autumnwinter|autumn)(?=\d{4})/, 'fall');
}

function choose(options: Evidence[], limit: number, blocked = false): Suggestion {
  const choices: Evidence[] = [];
  for (const option of options) {
    if (option.value && !choices.some(c => comparable(c.value) === comparable(option.value))) choices.push(option);
  }
  const first = choices[0];
  const conflict = choices.length > 1 || blocked || (first && first.value.length > limit);
  // Preserve a single documented field, even if a weaker clue disagrees.
  // Conflicting guesses and conflicting source fields need human resolution.
  const keep = first && first.value.length <= limit &&
    (!conflict || (first.origin === 'documented' && choices[1]?.origin !== 'documented'));
  return { value: keep ? first.value : '', origin: keep ? first.origin : 'unknown', alternatives: conflict ? choices : [] };
}

export function suggestShow({ fields, title }: ShowFacts, pageUrl: string): Suggestions {
  const documented = (...keys: string[]): Evidence[] => keys.flatMap(key =>
    fields.filter(([k]) => k === key).map(([, value]) => ({ value, origin: 'documented' as const })));
  const url = canonicalVogueCollectionUrl(pageUrl.split('#')[0]);
  const printed = fromTitle(title, !!url);
  const names = documented('house', 'fashion:house', 'brand');
  const path = fromUrl(url, printed?.house || names[0]?.value);
  // A short title can omit the line, e.g. "Example Fall 2025". In that
  // case the more specific matching URL supplies the collection label.
  const shortTitle = printed && !printed.category && path?.category &&
    compact(printed.house) === compact(path.house) && comparable(printed.season) === comparable(path.season);
  const inferred = (field: 'house' | 'season' | 'collection'): Evidence[] => [
    { origin: 'title', value: field === 'collection' && shortTitle ? '' : printed?.[field] ?? '' },
    { origin: 'url', value: path?.[field] ?? '' },
  ];
  const years = [...new Set(documented('year', 'fashion:year').map(e => e.value).filter(v => showYear(v) === v))];
  const periods = documented('season', 'fashion:season');
  const dated = periods.map(({ value, origin }) => ({
    value: !showYear(value) && years.length === 1 ? value + ' ' + years[0] : value, origin,
  }));
  const hints = inferred('season').filter(e => e.value);
  const yearMismatch = years.length > 1 || years.some(year =>
    (dated.length ? dated : hints).some(e => showYear(e.value) && showYear(e.value) !== year));
  // A documented "Spring" is compatible with a tentative "Spring 2026".
  // The date still needs confirmation and never becomes a documented fact.
  const completesPeriod = !years.length && dated.length > 0 && hints.length > 0 &&
    dated.every(e => !showYear(e.value) && hints.every(h =>
      comparable(e.value + ' ' + showYear(h.value)) === comparable(h.value)));
  const unresolvedName = !!path && !path.house && !!printed && compact(printed.house) !== compact(path.slug);
  const house = choose([...names, ...inferred('house')], fieldLimits.house, unresolvedName);
  const season: Suggestion = yearMismatch
    ? { value: '', origin: 'unknown', alternatives: [
        ...periods, ...years.map(value => ({ value, origin: 'documented' as const })), ...hints,
      ] }
    : choose(completesPeriod ? hints : [...dated, ...hints], fieldLimits.season);
  if (completesPeriod && dated.length === 1) season.partial = dated[0]!.value;
  const collection = choose([
    ...documented('collection', 'collection-name', 'collectionname', 'fashion:collection'),
    ...inferred('collection'),
  ], fieldLimits.collection, !!(house.alternatives.length || season.alternatives.length));
  const designer = choose(documented('designer', 'fashion:designer'), fieldLimits.designer);
  return { house, season, collection, designer };
}

export function documentedOnly(suggestions: Suggestions) {
  const edits: Edits = {};
  for (const field of showFields) {
    const suggestion = suggestions[field];
    if (suggestion.origin !== 'documented') edits[field] = suggestion.partial ?? '';
  }
  return edits;
}

function reviewedField(suggestion: Suggestion, edit?: string) {
  const value = (edit ?? suggestion.value).trim().replace(/\s+/g, ' ');
  const origin: Origin = value === suggestion.value ? suggestion.origin :
    value === suggestion.partial ? 'documented' : value ? 'manual' : 'cleared';
  return { value, origin };
}

// A proposed full collection name embeds the house and season. Discard
// that suggestion on correction so the reviewed name stays consistent.
export function reviewShow(suggestions: Suggestions, edits: Edits) {
  const house = reviewedField(suggestions.house, edits.house);
  const season = reviewedField(suggestions.season, edits.season);
  const designer = reviewedField(suggestions.designer, edits.designer);
  const changed = house.value !== suggestions.house.value || season.value !== suggestions.season.value;
  const derived = ['title', 'url'].includes(suggestions.collection.origin);
  const collectionEdit = edits.collection ?? (changed && derived ? '' : undefined);
  const collection = reviewedField(suggestions.collection, collectionEdit);
  return { house, season, designer, collection };
}
