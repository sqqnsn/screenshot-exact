import { g, group, oval } from './ink'

// Keep soft modelling local to the body. Broad transitions under the ankle
// and toe pads can be painted without per-thumbnail Gaussian blur filters.
function falloff(id: string, color: string) {
  return '<radialGradient id="' + id + '"><stop stop-color="' + color +
    '"/><stop offset=".55" stop-color="' + color + '" stop-opacity=".52"/>' +
    '<stop offset="1" stop-color="' + color + '" stop-opacity="0"/></radialGradient>'
}

export const volumePaint = '<defs>' + falloff('hollow', '#773d38') +
  falloff('ridge', '#fff4e3') + falloff('warmth', '#bc6152') +
  '<linearGradient id="pad" x1=".4" y1="0" x2=".65" y2="1">' +
  '<stop stop-color="#edba9c" stop-opacity="0"/><stop offset=".48" stop-color="#efb899"/>' +
  '<stop offset=".78" stop-color="#e5a98c"/><stop offset="1" stop-color="#ac6c59"/></linearGradient>' +
  '<linearGradient id="nail" x2=".4" y2="1"><stop stop-color="#edbaa9"/>' +
  '<stop offset=".78" stop-color="#ffede0"/><stop offset="1" stop-color="#f8d7c9"/></linearGradient></defs>'

export function wash(tone: 'hollow' | 'ridge' | 'warmth', x: number, y: number,
  rx: number, ry: number, opacity: number, angle = 0) {
  const area = oval(x,y,rx,ry,g(tone),opacity)
  return angle ? group('rotate(' + angle + ' ' + x + ' ' + y + ')',area) : area
}
