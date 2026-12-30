// Components are drawn in a fixed 600 × 500 studio window. Paths and color
// stops come exclusively from this module and the four drawing modules.
export type Style = 'pump' | 'sandal' | 'sling'
import type { Finish, Parts } from '../footwear-contract'
export type { Finish } from '../footwear-contract'
export type Drawing = { style: Style; worn: boolean; finish: Finish; parts: Parts }

export const outline = '#402433', blush = '#f7dac3', shadow = '#8c5260', gilt = '#e9bd80'
export const g = (name: string) => 'url(#' + name + ')'
export const p = (d: string, fill = 'none', stroke = 'none', width = 1, opacity = 1) =>
  '<path d="' + d + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + width + '" opacity="' + opacity + '"/>'
export const line = (d: string, color = outline, width = 1.35, opacity = 1) => p(d, 'none', color, width, opacity)
export const seam = (d: string, color = blush, width = 1) =>
  '<g stroke-dasharray="2.3 3.4">' + line(d, color, width, .73) + '</g>'
export const group = (transform: string, content: string) => '<g transform="' + transform + '">' + content + '</g>'
export const oval = (x: number, y: number, rx: number, ry: number, color: string, opacity = 1) =>
  '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + color + '" opacity="' + opacity + '"/>'
export const shade = (d: string, density = .16) => p(d, '#6d2736', 'none', 0, density)
export const glint = (d: string, density = .48) => p(d, '#fff9ed', 'none', 0, density)
export const lining = (d: string) => p(d, g('lining'), '#703f40', 1.6)
export const edge = (d: string) => p(d, g('edge'), '#311d27', 1.55)
export const skin = (d: string) => p(d, g('skin'), g('contour'), 1.55)
export const tendon = (d: string, strength = .45) => line(d, '#a06157', 1.15, strength)
export const brass = (d: string) => p(d, g('brass'), '#805138', .92)
export const floor = (x: number, y: number, rx: number, ry: number, a = 1) => oval(x, y, rx, ry, g('cast'), a)

const palettes = {
  pump: ['#110e1c','#27172a','#47253b','#79445b','#e89f9c'],
  sandal: ['#390f20','#661b2d','#9a2c41','#c4515a','#f2a399'],
  sling: ['#805143','#b78269','#ddaf8d','#f6d8b9','#fffcde'],
} as const

function gradient(id: string, values: readonly (string | [string, number])[], direction = 'x2="1" y2=".3"') {
  const stops = values.map((v,i) => '<stop offset="' + i / (values.length-1) + '" stop-color="' +
    (typeof v === 'string' ? v : v[0]) + '" stop-opacity="' + (typeof v === 'string' ? 1 : v[1]) + '"/>').join('')
  return '<linearGradient id="' + id + '" ' + direction + '>' + stops + '</linearGradient>'
}

export function pigments({style,finish}: Drawing) {
  const [dark,low,mid,high,light] = palettes[style]
  const colors = {
    Patent: [dark, low, mid, low, dark, mid, high, mid, low, dark],
    Leather: [low, mid, high, high, mid, low, mid, high, mid, low],
    Satin: [dark, mid, high, light, mid, low, high, light, mid, dark],
    Suede: [low, mid, mid, high, mid, mid, low],
    Transparent: [low, mid, high, high, mid, low, mid, high, mid, low],
  }[finish]
  return '<defs>' +
    gradient('upper', colors, 'x1="0" y1=".85" x2=".91" y2=".17"') +
    gradient('glass',['#bc9499','#e2bdaf','#fff8e5','#d1c6ce','#ab8491'],'x1=".12" y1=".9" x2=".85" y2=".18"') +
    gradient('band',colors,'x1=".12" y1=".9" x2=".85" y2=".18"') +
    gradient('crown',colors,'x2="1" y2="0"') +
    gradient('shaft',[dark,low,high,mid,dark,mid], 'x2=".94" y2="0"') +
    gradient('outsole',['#593036','#814337','#bc7954','#dca270','#b47657','#7f4937','#542d2a'],'x1="0" y1=".33" x2="1" y2=".52"') +
    gradient('lining',['#9b604d','#e1af88','#ffdeb4','#dda781','#f9d4a8','#98604d'],'x2="1" y2=".12"') +
    gradient('brass',['#704125','#fbe3a0','#bf7939','#ffedbd','#a0612d','#ffe198']) +
    gradient('edge',['#221825','#72392f','#be8655','#552c2c','#321b23','#98574a','#221926']) +
    gradient('skin',['#b47c70','#e7b298','#f4c7a9','#f8d6ba','#f7d1b2','#eab299','#d1937a','#efb69d'],'x1="0" y1=".7" x2="1" y2=".44"') +
    gradient('digit',['#c27c6c','#f2b99c','#f8cdad','#f5c4a5','#da9683'],'x2="1" y2="0"') +
    gradient('fadeTop',[['#fff',0],['#fff',.62],'#fff'],'y1="-42" x2="0" y2="4" gradientUnits="userSpaceOnUse"') +
    '<mask id="legTop" maskUnits="userSpaceOnUse" x="0" y="-65" width="600" height="565"><rect y="-65" width="600" height="565" fill="url(#fadeTop)"/></mask>' +
    gradient('contour',['#b77f72','#8b5351','#b77a69','#9b5658'],'x2="0" y2="1"') +
    gradient('legFade',[['#fff',0],['#fff',.46],['#fff',.9],'#fff'],'x2="0" y2="62" gradientUnits="userSpaceOnUse"') +
    '<mask id="leg" maskUnits="userSpaceOnUse" x="-60" y="0" width="720" height="510"><rect x="-60" width="720" height="510" fill="' + g('legFade') + '"/></mask>' +
    '<radialGradient id="cast"><stop stop-color="#361124" stop-opacity=".36"/><stop offset=".46" stop-color="#612234" stop-opacity=".16"/><stop offset="1" stop-color="#85373a" stop-opacity="0"/></radialGradient>' +
    '<pattern id="nap" patternUnits="userSpaceOnUse" width="9" height="9"><path d="M1 2l1 -1M5 6l1 -1M1 7l1 -1M5 2l.5 -.5M8 4l.2 -.5" stroke="#f9deb6" stroke-width=".7" opacity=".32"/></pattern>' +
    '<pattern id="weave" patternUnits="userSpaceOnUse" width="3.5" height="3.5"><path d="M0 3.5L3.5 0" stroke="#ffedce" opacity=".25" stroke-width=".55"/></pattern></defs>'
}

export const leg = (content: string) => '<g mask="url(#leg)">' + content + '</g>'
export function fabric(art: Drawing, d: string, reflection = '', kind = 'upper', solid = ''): string {
  const { finish } = art
  const clear = finish === 'Transparent'
  const strength = {Patent:.75,Satin:.39,Leather:.18,Suede:.06,Transparent:.82}[finish]
  let piece = p(d,g(clear ? 'glass' : kind),outline,1.85,clear ? .32 : 1)
  if (finish === 'Suede' || finish === 'Satin') piece += p(d,g(finish === 'Suede' ? 'nap' : 'weave'))
  if (clear) piece += line(d,'#987483',1.3) + line(d,'#fff7ed',.57)
  // A clear quarter still needs a closed toe and a supported heel.
  if (clear && solid) piece += '<clipPath id="opaque"><path d="'+solid+'"/></clipPath>' +
    '<g clip-path="url(#opaque)">' + fabric({ ...art, finish: 'Leather' }, d, '', kind) + '</g>'
  if (reflection) piece += glint(reflection,strength)
  return piece
}

export function buckle(x: number, y: number, angle: number, scale = 1) {
  const rim = 'M-11 -9H10Q14 -9 14 -5V5Q14 9 10 9H-11Q-14 9 -14 6V-6Q-14 -9 -11 -9Z'
  return group('translate('+x+' '+y+') rotate('+angle+') scale('+scale+')',
    line(rim, '#68321f',4.8)+line(rim,g('brass'),3.6)+line('M-10 -10H9M-15 -5V4M10 8H-5','#fff2c4',1.1)+
    brass('M-15 -1L5 -1.6L8 0L5 1L-15 1.3Z')+oval(8,0,1.4,1.55,outline)+
    brass('M-22 -8H-18V8H-22Z'))
}

// A foil maker's mark, drawn as paths so it also survives an offline print.
export const stamp = (x:number,y:number,angle:number,k=1) =>
  group('translate('+x+' '+y+') rotate('+angle+') scale('+k+')',
    p('M-17 -14H-3V-13H-7L3 9L11 -13H6V-14H17V-13H13L2 16H0L-13 -13H-17Z','#996236')+
    line('M-7 -6L-1 8L6 -6M-8 19H8','#fff2bb',1.2))
