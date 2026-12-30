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
    if (!draw) throw new Error('Missing footwear geometry: ' + view + '/' + step.part)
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

// Partition the original closed upper rather than painting it whole under a
// different label. Every window is in the existing shoe-local camera space.
export function panel(view: View, part: 'cup' | 'flank' | 'vamp' | 'toeCap', content: string, low = false) {
  const cuts = view === 'top' ? [104, low ? 205 : 285, 368]
    : view === 'quarter' ? [161, 300, 420] : [159, 305, 440]
  const [back = 0, front = 0, toe = 0] = cuts
  const start = part === 'cup' ? -100 : part === 'flank' ? back : part === 'vamp' ? front : toe
  const end = part === 'cup' ? back : part === 'flank' ? front : part === 'vamp' ? toe : 700
  const shape = view === 'top' ? `M-100 ${start}H700V${end}H-100Z` : `M${start} -100H${end}V700H${start}Z`
  return clip('panel-' + part, shape, content)
}

export function farClosed(a: Drawing, view: View, content: string) {
  if (a.parts.sides === 'full') return content
  return panel(view, 'vamp', content) + panel(view, 'toeCap', content) +
    (a.parts.back === 'cup' ? panel(view, 'cup', content) : '')
}

// Extend only the vamp; the retained toe, sole and foot paths are unchanged.
export function extendedVamp(a: Drawing, view: View) {
  const shapes: Record<View, string> = {
    side: 'M218 321Q283 326 364 356L337 399Q263 373 190 385Z',
    quarter: 'M223 274Q287 295 392 302L368 352Q286 357 188 329Z',
    top: 'M215 205Q277 242 351 207L367 262Q300 310 207 240Z',
    rear: 'M222 340Q300 318 378 340L375 370Q300 352 225 370Z',
  }
  return fabric(a, shapes[view]) + seam(view === 'top' ? 'M217 210Q278 249 352 212'
    : view === 'side' ? 'M220 325Q288 331 361 360'
    : view === 'quarter' ? 'M226 279Q296 306 389 307' : 'M227 343Q300 323 374 343')
}

export function loaferUpper(a: Drawing, view: View) {
  const shapes: Record<View, string> = {
    side: 'M71 278Q109 292 150 311Q232 330 320 359Q363 339 400 358Q488 384 552 418Q562 430 543 436C449 461 361 453 303 423Q243 390 190 385L76 375Z',
    quarter: 'M79 217Q138 205 209 278Q272 327 339 318Q377 273 413 294C455 314 532 389 526 419Q523 466 442 464C371 464 307 431 272 386Q230 345 188 329L90 298Z',
    top: 'M284 27C338 27 352 62 350 122Q349 188 382 266C420 362 368 471 310 471C244 471 182 368 196 291Q222 166 213 120C207 61 230 27 284 27Z M283 36C333 36 347 70 343 115Q335 156 348 204Q283 236 225 204Q229 179 222 113C216 63 237 36 283 36Z',
    rear: 'M225 337Q300 361 374 337Q386 410 356 435Q300 452 244 435Q214 411 225 337Z',
  }
  return '<g fill-rule="evenodd">' + fabric(a, shapes[view]) + '</g>'
}

export function apron(a: Drawing, view: View) {
  const seams: Record<View, string> = {
    side: 'M321 368Q369 351 400 368Q495 393 531 418Q444 442 332 410Z',
    quarter: 'M305 350Q377 309 413 321Q500 381 511 416Q511 452 448 451Q367 451 314 392Z',
    top: 'M218 223Q276 251 356 223Q393 333 347 425Q308 475 258 423Q199 341 218 223Z',
    rear: 'M235 357Q300 336 365 357',
  }
  return seam(seams[view], '#9d6253', 1.4)
}
