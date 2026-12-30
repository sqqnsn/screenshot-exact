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
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 500" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
    svg.replace(/(url\(#|id=")/g, '$1'+prefix) + '</svg>'
}
