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
  return (readSeason(value)?.season ?? value).match(yearPattern)?.[0] ?? null;
}

function readSeason(text: string) {
  const parts = text.match(/^([a-z][a-z /-]{0,18}?)\s*((?:18|19|20)\d{2})(?:\s+([a-z -]+))?$/i);
  if (!parts) return null;
  const name = seasons[compact(parts[1]!)];
  const category = parts[3] ? categories[compact(parts[3])] : '';
  if (typeof name !== 'string' || (parts[3] && !category) || typeof category !== 'string') return null;
  return { season: name + ' ' + parts[2], category };
}

function usableText(value: string) {
  return !!value.trim() && !/<[^>]*>/.test(value) &&
    !/^(?:unknown|n\s*\/?\s*a|not (?:known|available|documented|applicable)|[-–—]+)$/i.test(value.trim());
}

export function usableShowValue(key: ShowField, value: string) {
  return usableText(value) && value.length <= fieldLimits[key] && (key !== 'season' || !!readSeason(value));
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
  if (!show || (!vogue && !show.category) || !usableShowValue('house', house) || !/^\p{L}[\p{L}\p{M}\p{N} &.'’+/-]{0,99}$/u.test(house)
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
  const collection = usableShowValue('house', house) ? [house, show.season, show.category].filter(Boolean).join(' ') : '';
  return { house, ...show, collection, slug: name };
}

// Match equivalent runway labels without rewriting the source spelling.
function comparable(value: string) {
  return compact(value)
    .replace(/springsummer(?=\d{4})/, 'spring')
    .replace(/(?:fallwinter|autumnwinter|autumn)(?=\d{4})/, 'fall');
}

// Only inferred labels are built from the printed house and season. A named
// collection or a manual title can use independent wording.
export function matchesShowLabel(label: string, house: string | null, season: string | null) {
  if (!house || !season) return false;
  const prefix = compact(house) + comparable(readSeason(season)?.season ?? season);
  return comparable(label).startsWith(prefix);
}

function choose(options: Evidence[], key: ShowField, blocked = false): Suggestion {
  const choices: Evidence[] = [];
  for (const option of options) {
    if (usableShowValue(key, option.value) && !choices.some(c =>
      key === 'season' || key === 'collection' ? comparable(c.value) === comparable(option.value)
        : c.value.normalize().toLowerCase() === option.value.normalize().toLowerCase())) choices.push(option);
  }
  const first = choices[0];
  if (!first || blocked || choices.length > 1) return { value: '', origin: 'unknown', alternatives: choices };
  return { ...first, alternatives: [] };
}

export function suggestShow({ fields, title }: ShowFacts, pageUrl: string): Suggestions {
  const documented = (...keys: string[]): Evidence[] => keys.flatMap(key =>
    fields.filter(([k]) => k === key).map(([, value]) => ({ value, origin: 'documented' as const })));
  const url = canonicalVogueCollectionUrl(pageUrl);
  const printed = fromTitle(title, !!url);
  const names = documented('house', 'fashion:house', 'brand').filter(e => usableShowValue('house', e.value));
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
  const dated: Evidence[] = [];
  const partial: Evidence[] = [];
  for (const period of periods) {
    const full = readSeason(period.value);
    const named = seasons[compact(period.value)];
    if (full) dated.push({ ...period, value: full.season });
    else if (typeof named === 'string' && years.length === 1) dated.push({ ...period, value: named + ' ' + years[0] });
    else if (usableText(period.value)) partial.push(period);
  }
  const hints = inferred('season').filter(e => e.value);
  const complete = [...dated, ...hints];
  const yearMismatch = years.length > 1 || years.some(year => complete.some(e => showYear(e.value) !== year));
  // A bare term can corroborate a title but cannot document its year.
  const mismatch = partial.length > 1 || partial.some(({ value }) => {
    const name = seasons[compact(value)];
    return complete.some(e => showYear(value) === value ? showYear(e.value) !== value :
      typeof name !== 'string' || comparable(name + ' ' + showYear(e.value)) !== comparable(e.value));
  });
  const unresolvedName = !!path && !path.house && !!printed && compact(printed.house) !== compact(path.slug);
  const house = choose([...names, ...inferred('house')], 'house', unresolvedName);
  const season = choose(complete, 'season', yearMismatch || mismatch);
  if (yearMismatch || mismatch) {
    season.alternatives.push(...partial, ...years.map(value => ({ value, origin: 'documented' as const })));
  } else if (partial[0] || (!complete.length && years[0])) {
    season.partial = partial[0]?.value ?? years[0]!;
  }
  // A named collection can have its own title. Generate a display label only
  // as a fallback, and never prefill it from disputed house/season evidence.
  const titles = documented('collection', 'collection-name', 'collectionname', 'fashion:collection')
    .filter(e => usableShowValue('collection', e.value));
  const generated = inferred('collection');
  const disputed = !!(house.alternatives.length || season.alternatives.length);
  const collection = titles.length && !titles.some(e => fromTitle(e.value, !!url))
    ? choose(titles, 'collection') : choose([...titles, ...generated], 'collection', disputed);
  const designer = choose(documented('designer', 'fashion:designer'), 'designer');
  return { house, season, collection, designer };
}

export function documentedOnly(suggestions: Suggestions) {
  const edits: Edits = {};
  for (const field of showFields) {
    const suggestion = suggestions[field];
    if (suggestion.origin !== 'documented' && suggestion.value) edits[field] = '';
  }
  return edits;
}

function reviewedField(suggestion: Suggestion, edit?: string) {
  const value = (edit ?? suggestion.value).trim().replace(/\s+/g, ' ');
  const matched = suggestion.alternatives.find(option => option.value === value);
  const origin: Origin = !value && edit !== undefined ? 'cleared' :
    value === suggestion.value ? suggestion.origin : matched?.origin ?? 'manual';
  return { value, origin };
}

export function pendingConflicts(suggestions: Suggestions, edits: Edits) {
  return showFields.filter(key => suggestions[key].alternatives.length && edits[key] === undefined);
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
