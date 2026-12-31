import { describe, expect, it } from 'vitest'
import { footwearDrawing, views, type View } from '../lib/footwear-drawing'
import { footwearPlates } from '../lib/footwear-plates'
import { footwearRecipes } from '../lib/footwear-recipes'
import { resolveFootwear } from '../lib/resolve-footwear'
import { drawFoot, lasts } from '../lib/shoe-art/foot'
import { forefootEdge, profileTips, quarterTips, tips, toeProfile } from '../lib/shoe-art/forefoot'
import type { Drawing } from '../lib/shoe-art/ink'

const angles = Object.keys(views) as View[]
function study(id: string): Drawing {
  const plate = footwearPlates.find(p => p.id === id)
  const recipe = resolveFootwear(id, footwearRecipes)
  if (!plate || !recipe.ok) throw new Error('Missing plate ' + id)
  return { style: plate.style, parts: recipe.parts, finish: plate.finish, worn: true }
}

describe('on-foot atlas', () => {
  it('keeps the body constant when the comparison changes only shoe construction', () => {
    for (const [id, other] of [['F01','F04'],['F01','F07'],['F02','F05'],['F03','F06'],['F08','F09']] as const) {
      for (const angle of angles) {
        expect(drawFoot(study(id),angle)).toBe(drawFoot({ ...study(other), finish: 'Transparent' },angle))
      }
    }
  })

  it('raises the ankle with the heel seat and uses four distinct poses in every view', () => {
    const order = [lasts.level, lasts.low, lasts.highSandal, lasts.highPump]
    for (let i = 1; i < order.length; i++) {
      expect(order[i]!.seat).toBeLessThan(order[i-1]!.seat)
      expect(order[i]!.sideBone[1]).toBeLessThan(order[i-1]!.sideBone[1])
      expect(order[i]!.quarterBone[1]).toBeLessThan(order[i-1]!.quarterBone[1])
    }
    for (const view of angles) {
      expect(new Set(['F08','F03','F02','F01'].map(id => drawFoot(study(id),view))).size).toBe(4)
    }
  })

  it('keeps the plan toe cascade and the different visible overlaps in the photographs', () => {
    const digits = ['little','fourth','third','second','hallux'] as const
    for (let i = 1; i < digits.length; i++) {
      const previous = digits[i-1]!, next = digits[i]!
      expect(tips[next][0]).toBeGreaterThan(tips[previous][0])
      expect(tips[next][1]).toBeGreaterThan(tips[previous][1])
      expect(quarterTips[next][0]).toBeGreaterThan(quarterTips[previous][0])
    }
    expect(profileTips.second[0]).toBeGreaterThan(profileTips.hallux[0])
    expect(profileTips.little[1]).toBeGreaterThan(profileTips.third[1])
    expect(quarterTips.third[1]).toBeGreaterThan(quarterTips.hallux[1])
    expect(quarterTips.third[1]).toBeGreaterThan(quarterTips.little[1])
  })

  it('shows one set of visible toes on each open front, including with clear straps', () => {
    const edges = { top: forefootEdge('top'), quarter: forefootEdge('quarter'), side: toeProfile() }
    for (const {id} of footwearPlates) for (const view of angles) for (const worn of [true,false]) {
      const art = { ...study(id), finish: 'Transparent' as const, worn }
      const svg = footwearDrawing(art, view, id)
      expect(svg.includes('data-layer="foot"')).toBe(worn)
      const visible = worn && art.parts.toe === 'open' && view !== 'rear'
      expect(svg.match(/fill="url\(#[^"]+-nail\)"/g)?.length ?? 0).toBe(visible ? 1 : 0)
      for (const [camera, edge] of Object.entries(edges)) {
        expect(svg.includes(edge)).toBe(visible && camera === view)
      }
    }
  })

  it('keeps rear soles behind the heel shaft in both worn states', () => {
    for (const {id} of footwearPlates) for (const worn of [true,false]) {
      const svg = footwearDrawing({ ...study(id), worn }, 'rear', id)
      const cutout = svg.match(/<clipPath id="([^"]+-behind-heel)">/)
      expect(cutout).toBeTruthy()
      expect(svg.split('data-layer="sole"')[1]?.split('data-layer="bed"')[0])
        .toContain('clip-path="url(#' + cutout?.[1] + ')"')
    }
  })
})
