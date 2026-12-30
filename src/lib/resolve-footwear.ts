import type { Parts, Recipe, Resolution } from './footwear-contract';

const PART_FIELDS = [
  'profile',
  'heel',
  'toe',
  'vamp',
  'sides',
  'back',
  'ankleBand',
  'tBar',
  'capSeam',
  'pennyStrap',
] as const satisfies readonly (keyof Parts)[];

function isComplete(parts: Partial<Parts>): parts is Parts {
  return PART_FIELDS.every(field => parts[field] !== undefined);
}

// These are the profiles supported by this illustration set.
function isCompatible(parts: Parts): boolean {
  if (parts.profile === 'highPump') {
    return (
      (parts.heel === 'stiletto' || parts.heel === 'block') &&
      parts.toe === 'pointed' &&
      parts.vamp === 'low' &&
      (parts.sides === 'full' || parts.sides === 'cutaway') &&
      parts.back === 'cup' &&
      parts.ankleBand === false &&
      parts.tBar === false &&
      parts.capSeam === false &&
      parts.pennyStrap === false
    );
  }

  if (parts.profile === 'highSandal') {
    return (
      parts.heel === 'stiletto' &&
      parts.toe === 'open' &&
      parts.vamp === 'band' &&
      parts.sides === 'open' &&
      parts.back === 'upright' &&
      parts.ankleBand === true &&
      parts.capSeam === false &&
      parts.pennyStrap === false
    );
  }

  if (parts.profile === 'low' || parts.profile === 'level') {
    const expectedHeel = parts.profile === 'low' ? 'kitten' : 'minimal';

    if (parts.heel !== expectedHeel) return false;
    if (parts.ankleBand || parts.tBar) return false;

    const isSlingback =
      parts.toe === 'almond' &&
      parts.vamp === 'low' &&
      parts.sides === 'open' &&
      parts.back === 'sling' &&
      parts.capSeam === true &&
      parts.pennyStrap === false;

    const isMule =
      parts.toe === 'almond' &&
      parts.vamp === 'extended' &&
      parts.sides === 'open' &&
      parts.back === 'bare' &&
      parts.capSeam === true &&
      parts.pennyStrap === false;

    const isPennyLoafer =
      parts.profile === 'level' &&
      parts.toe === 'closedUnspecified' &&
      parts.vamp === 'apron' &&
      parts.sides === 'full' &&
      parts.back === 'cup' &&
      parts.capSeam === false &&
      parts.pennyStrap === true;

    return isSlingback || isMule || isPennyLoafer;
  }

  return false;
}

export function resolveFootwear(
  id: string,
  recipes: readonly Recipe[],
): Resolution {
  const byId = new Map<string, Recipe>();
  for (const recipe of recipes) {
    if (byId.has(recipe.id)) {
      return { ok: false, issue: 'duplicate', at: recipe.id };
    }
    byId.set(recipe.id, recipe);
  }

  let current = byId.get(id);
  if (!current) return { ok: false, issue: 'unknown', at: id };

  // Check the entire ancestry before applying any changes.
  const descendants: Recipe[] = [];
  const visited = new Set([id]);
  while (current.parent !== null) {
    const parentId: string = current.parent;
    if (visited.has(parentId)) {
      return { ok: false, issue: 'cycle', at: parentId };
    }
    const ancestor: Recipe | undefined = byId.get(parentId);
    if (!ancestor) return { ok: false, issue: 'missing-parent', at: parentId };
    visited.add(parentId);
    descendants.push(current);
    current = ancestor;
  }

  // Each parent must be usable on its own. Spread preserves explicit false.
  let parent: Parts | undefined;
  for (;;) {
    const parts: Partial<Parts> = { ...parent, ...current.patch };
    if (!isComplete(parts)) return { ok: false, issue: 'incomplete', at: current.id };
    if (!isCompatible(parts)) return { ok: false, issue: 'incompatible', at: current.id };

    const child = descendants.pop();
    if (!child) {
      const changed: (keyof Parts)[] = [];
      if (parent) {
        for (const field of PART_FIELDS) {
          if (parts[field] !== parent[field]) changed.push(field);
        }
      }
      return { ok: true, parts, changed };
    }
    parent = parts;
    current = child;
  }
}
