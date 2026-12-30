import { describe, expect, it } from 'vitest'
import { footwearPlates, finishes } from '../lib/footwear-plates'
import { footwearRecipes } from '../lib/footwear-recipes'
import { resolveFootwear } from '../lib/resolve-footwear'
import { footwearDrawing, views } from '../lib/footwear-drawing'
import type { View } from '../lib/footwear-contract'

describe('atlas drawing inputs', () => {
  for (const plate of footwearPlates) {
    it(`${plate.id} supplies resolved parts across views and finishes`, () => {
      const result = resolveFootwear(plate.id, footwearRecipes)
      expect(result.ok).toBe(true)
      if (!result.ok) throw new Error(`${result.issue} at ${result.at}`)
      for (const view of Object.keys(views) as View[]) {
        for (const finish of finishes) {
          for (const worn of [false, true]) {
            const svg = footwearDrawing({ style: plate.style, parts: result.parts, finish, worn }, view, `${plate.id}-${view}`)
            expect(svg).toContain('viewBox="0 0 600 500"')
            expect(svg).not.toMatch(/undefined|NaN/)
          }
        }
      }
    })
  }
})