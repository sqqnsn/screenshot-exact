import { type Drawing, pigments } from './shoe-art/ink'
import { side } from './shoe-art/side'
import { rear } from './shoe-art/rear'
import { top } from './shoe-art/top'
import { quarter } from './shoe-art/quarter'

export const views = { quarter: 'Three-quarter', side: 'Side', top: 'Top', rear: 'Rear' }
import type { View } from './footwear-contract'
export type { View } from './footwear-contract'
const angles = { side, quarter, top, rear }

// Keep the floor and camera fixed when toggling the foot. The artwork is
// compiled exclusively from local shapes. Prefix every paint server and
// mask so thumbnails, comparisons and a full-size plate can coexist.
export function footwearDrawing(drawing: Drawing, view: View, id: string) {
  const prefix = 'vp' + id.replace(/[^A-Za-z0-9_-]/g, '') + '-'
  const svg = pigments(drawing) + angles[view](drawing)
  // Some panels reuse a local clip name. Scope each definition to its occurrence
  // as well as to the mounted drawing so adjacent panels cannot share a mask.
  const ids = new Map<string, string>()
  let sequence = 0
  const scoped = svg.replace(/id="([^"]+)"|url\(#([^)]+)\)/g, (match, definition: string | undefined, reference: string | undefined) => {
    if (definition) {
      const id = prefix + (++sequence) + '-' + definition
      ids.set(definition, id)
      return 'id="' + id + '"'
    }
    return reference ? 'url(#' + (ids.get(reference) ?? prefix + reference) + ')' : match
  })
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 500" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
    scoped + '</svg>'
}
