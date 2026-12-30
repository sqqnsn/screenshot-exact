import { describe, expect, it } from 'vitest'
import { footwearRecipes, validateFootwearRecipes } from '../lib/footwear-recipes'
import { resolveFootwear } from '../lib/resolve-footwear'
import { planFootwearLayers } from '../lib/plan-footwear-layers'
import { footwearDrawing, views, type View } from '../lib/footwear-drawing'
import { footwearPlates, finishes } from '../lib/footwear-plates'

describe('footwear recipes and drawing layers', () => {
  it('preserves inherited changes and reports invalid ancestry', () => {
    const child = resolveFootwear('F09', footwearRecipes)
    expect(child.ok).toBe(true)
    if (!child.ok) throw new Error(child.issue)
    expect(child.changed).toEqual(['toe', 'vamp', 'sides', 'back', 'capSeam', 'pennyStrap'])
    expect(child.parts.capSeam).toBe(false)
    expect(resolveFootwear('missing', footwearRecipes)).toEqual({ ok: false, issue: 'unknown', at: 'missing' })
    expect(resolveFootwear('x', [{ id: 'x', parent: 'x', patch: {} }])).toEqual({ ok: false, issue: 'cycle', at: 'x' })
    expect(resolveFootwear('x', [{ id: 'x', parent: 'y', patch: {} }])).toEqual({ ok: false, issue: 'missing-parent', at: 'y' })
    expect(() => validateFootwearRecipes([{ id: 'x', parent: null, patch: { heel: 'bogus' } }])).toThrow()
  })

  it('plans and renders every plate, view, visibility and finish with unique SVG IDs', () => {
    for (const plate of footwearPlates) {
      const resolved = resolveFootwear(plate.id, footwearRecipes)
      if (!resolved.ok) throw new Error(resolved.issue)
      for (const view of Object.keys(views) as View[]) for (const worn of [false, true]) for (const finish of finishes) {
        const steps = planFootwearLayers(resolved.parts, view, worn, finish)
        const parts = steps.map(step => step.part)
        expect(new Set(parts).size).toBe(parts.length)
        if (view === 'top') expect(parts).not.toContain('heel')
        if (view === 'rear' && worn) expect(parts).not.toContain('tBar')
        if (finish === 'Transparent') expect(steps.find(step => step.part === 'toeCap')?.material ?? 'fixed').toBe('fixed')
        const svg = footwearDrawing({ style: plate.style, parts: resolved.parts, worn, finish }, view, plate.id + view)
        const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1])
        expect(new Set(ids).size).toBe(ids.length)
        expect(svg).not.toMatch(/undefined|NaN/)
        expect([...svg.matchAll(/url\(#([^)]+)\)/g)].every(match => ids.includes(match[1]))).toBe(true)
      }
    }
  })
})
