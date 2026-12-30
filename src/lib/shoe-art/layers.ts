import type { Drawing } from './ink'
import type { LayerId, View } from '../footwear-contract'
import { planFootwearLayers } from '../plan-footwear-layers'
import { group, p, g, outline, fabric, line, seam } from './ink'

export type Geometry = Partial<Record<LayerId, (art: Drawing) => string>>
// The planner drives order, visibility and material in the actual SVG pipeline.
// Fixed layers use opaque leather under Clear panels, never a transparent toe.
export function renderLayers(art: Drawing, view: View, geometry: Geometry) {
  return planFootwearLayers(art.parts, view, art.worn, art.finish).map(step => {
    const draw = geometry[step.part]
    if (!draw) return ''
    const finish = step.material === 'fixed' && art.finish === 'Transparent' ? 'Leather'
      : step.material === 'fixed' ? art.finish : step.material
    return '<g data-layer="' + step.part + '" data-material="' + step.material + '">' + draw({ ...art, finish }) + '</g>'
  }).join('')
}

export function clip(name: string, shape: string, art: string) {
  return '<clipPath id="' + name + '">' + p(shape, '#fff') + '</clipPath><g clip-path="url(#' + name + ')">' + art + '</g>'
}

// A lower stance is a continuous shear around the forefoot, not a smaller shoe
// or a new camera. The upper, foot and sling share the same new heel-seat pose.
export function stance(art: Drawing, view: View, content: string) {
  if (art.parts.profile !== 'level' || view === 'top' || view === 'rear') return content
  return group(view === 'side' ? 'matrix(1 -.14 0 1 0 77)' : 'matrix(1 -.35 0 1 0 184)', content)
}
export function minimalHeel(view: View) {
  const shapes: Record<View, string> = {
    side: 'M79 439Q132 435 190 439L184 451Q129 459 86 451Z',
    quarter: 'M82 448Q132 438 194 448L188 460Q130 470 90 460Z',
    rear: 'M238 435Q300 448 363 435L358 453Q300 463 244 453Z',
    top: '',
  }
  return p(shapes[view], g('shaft'), outline, 1.7) + line(view === 'rear' ? 'M249 454Q300 460 353 454' : 'M94 451H179', '#261727', 3)
}
export function blockHeel(view: View) {
  const shapes: Record<View, string> = {
    side: 'M83 242L175 272L157 449H108Z',
    quarter: 'M88 179L193 203L184 357Q160 370 133 357Z',
    rear: 'M241 242Q300 261 357 242L343 449Q300 464 257 449Z',
    top: '',
  }
  return p(shapes[view], g('shaft'), outline, 1.8) + line(view === 'rear' ? 'M261 264L270 439' : view === 'side' ? 'M98 265L120 439' : 'M108 208L146 351', '#f7dac3', 1.7, .6)
}

// Shoe-local adapters use the same points, ink and foot as the original plates.
export const tBar: Record<View, string> = {
  side: 'M170 160Q247 243 404 388L395 400Q236 260 158 166Z',
  quarter: 'M154 140Q246 236 405 322L399 339Q237 252 142 146Z',
  top: 'M280 157Q284 218 282 298L299 297Q301 217 297 158Z',
  rear: 'M290 171L286 370H307L307 171Z',
}
export const penny: Record<View, string> = {
  side: 'M321 368Q374 354 408 363L418 382Q369 371 328 387Z M363 370L383 369L384 374L365 375Z',
  quarter: 'M303 342Q345 356 393 319L416 339Q363 385 315 364Z M353 353L374 344L379 349L358 359Z',
  top: 'M205 248Q281 228 374 243L381 275Q281 259 205 282Z M269 248H312V257H269Z',
  rear: 'M238 355Q300 338 363 355L368 374Q300 359 232 374Z M282 355H316V361H282Z',
}
export function pennyStrap(a: Drawing, view: View) {
  return '<g fill-rule="evenodd">' + fabric(a, penny[view], '', 'band') + '</g>' + seam(view === 'top' ? 'M212 275Q281 254 374 269' : view === 'side' ? 'M334 384Q374 369 411 379' : view === 'quarter' ? 'M320 361Q366 380 411 337' : 'M238 369Q300 354 362 369')
}
