import { z } from 'zod'
import bundled from '@/data/footwear/recipes.json'
import type { Recipe } from './footwear-contract'

// Validate values as well as presence before pure resolution. Missing fields
// remain missing so the resolver can diagnose incomplete ancestors.
const patch = z.object({
  profile: z.enum(['highPump', 'highSandal', 'low', 'level']).optional(),
  heel: z.enum(['stiletto', 'block', 'kitten', 'minimal']).optional(),
  toe: z.enum(['pointed', 'open', 'almond', 'closedUnspecified']).optional(),
  vamp: z.enum(['low', 'band', 'extended', 'apron']).optional(),
  sides: z.enum(['full', 'cutaway', 'open']).optional(),
  back: z.enum(['cup', 'upright', 'sling', 'bare']).optional(),
  ankleBand: z.boolean().optional(), tBar: z.boolean().optional(),
  capSeam: z.boolean().optional(), pennyStrap: z.boolean().optional(),
}).strict()
const schema = z.array(z.object({ id: z.string().min(1), parent: z.string().min(1).nullable(), patch }).strict())
export function validateFootwearRecipes(value: unknown): readonly Recipe[] {
  return schema.parse(value).map(recipe => {
    // Optional schema properties must not materialize undefined in Partial<Parts>.
    const clean = Object.fromEntries(Object.entries(recipe.patch).filter(([, v]) => v !== undefined))
    return { ...recipe, patch: clean }
  })
}
export const footwearRecipes = validateFootwearRecipes(bundled)
