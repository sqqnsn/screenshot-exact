import { renderLayers, tBar, pennyStrap, loaferUpper, apron } from './layers'
import { type Drawing, p, g, line, seam, brass, edge, lining, floor, buckle, fabric, oval, blush, outline, group } from './ink'
import { drawFoot } from './foot'

// Heel is the first pass in the shared layer contract. In a rear view the
// outsole and distant upper recede behind it. Cut that exact heel footprint
// out of those surfaces without duplicating the heel or changing pass order.
function silhouette(a: Drawing) {
  if (a.parts.heel === 'minimal') return 'M238 435Q300 448 363 435L358 453Q300 463 244 453Z'
  if (a.parts.heel === 'block') return 'M241 242H359L337 456H263Z'
  if (a.style === 'pump') return 'M241 242Q275 270 286 321C294 370 293 421 293 456H307Q305 294 326 273L357 242Z'
  if (a.style === 'sandal') return 'M247 312C295 328 292 418 293 456H307Q306 348 350 312Z'
  return 'M238 383Q299 413 278 455Q300 459 322 455Q298 414 363 383Z'
}

function behind(surface: string) {
  return '<g clip-path="url(#behind-heel)">' + surface + '</g>'
}

function shaft(a: Drawing) {
  const d = silhouette(a)
  const shape = '<clipPath id="behind-heel"><path clip-rule="evenodd" d="M0 0H600V500H0Z ' +
    d + '"/></clipPath>' + p(d,g('shaft'),outline,1.65)
  if (a.parts.heel === 'minimal') return shape + line('M243 453Q300 463 357 453','#261727',3)
  if (a.parts.heel === 'block') return shape + line('M263 452H337','#261727',6)
  const narrow = a.style !== 'sling'
  return shape +
    line(narrow ? (a.style === 'pump' ? 'M267 262Q299 302 298 437' : 'M269 322Q298 351 297 438')
      : 'M268 395Q302 416 289 443',blush,2,.67) +
    brass(narrow ? 'M293 444Q300 446 307 444V450H293Z' : 'M279 444Q300 448 321 444V450H279Z') +
    p(narrow ? 'M293 450H307V456H293Z' : 'M278 449Q300 452 322 449V455Q300 459 278 455Z','#201624')
}

function underside(a: Drawing) {
  const level = a.parts.profile === 'level'
  const y = level ? 435 : { pump:244, sandal:306, sling:374 }[a.style]
  const base = level
    ? 'M224 425Q300 436 376 425L372 447Q300 453 228 447Z'
    : 'M243 '+y+'C255 371 174 440 217 449Q300 458 383 449C426 440 345 371 357 '+y+'Z'
  const seat = a.style === 'sandal' ? edge('M218 302Q300 323 382 302Q380 327 300 328Q219 325 218 302Z') +
      line('M222 306Q300 326 379 306',blush,2.5)
    : a.style === 'sling' ? group(level ? 'translate(0 62)' : 'translate(0 0)',
      edge('M216 366Q296 391 384 366L377 385Q300 402 223 385Z') +
      line('M221 371Q300 392 378 371',blush,2.65)) : ''
  return behind(p(base,g('outsole'),'#693a2d',2) +
    (level ? '' : line('M215 444Q300 457 385 444','#693a2d',2))) + seat
}

function pump(a: Drawing) {
  const far = 'M211 428Q174 339 248 274L352 274Q416 337 391 421Z'
  const counter = 'M225 113Q298 137 374 113C378 146 400 227 356 248Q300 265 244 248C200 229 222 144 225 113Z'
  return renderLayers(a, 'rear', {
    heel: shaft,
    sole: underside,
    bed: () => '<desc>Occluded in this projection</desc>',
    farUpper: a => behind(fabric(a,far,'','band')) + lining('M225 113Q300 82 374 113L364 176H233Z'),
    foot: a => drawFoot(a, 'rear'),
    cup: a => fabric(a,counter,'M227 136Q209 209 240 230Q221 194 235 154Z M345 147Q365 199 348 225Q382 214 361 139Z M368 127Q385 191 369 208Q379 182 368 127Z','crown') +
      line('M227 117Q299 141 373 117',blush,1.75) +
      seam('M228 122Q300 145 372 122 M302 133V250M295 133V250','#e1b69a',1.05) +
      line('M299 128V254','#1d1223',2) +
      edge('M235 241Q301 261 365 241L353 255Q300 272 247 255Z'),
    flank: () => '<desc>Occluded in this projection</desc>',
    vamp: () => '<desc>Occluded in this projection</desc>',
    toeCap: () => '<desc>Occluded in this projection</desc>',
  })
}

function sandal(a: Drawing) {
  const far = 'M210 439Q190 404 220 377L237 370L221 431Z M379 431L363 370Q403 381 390 439Z'
  return renderLayers(a, 'rear', {
    heel: shaft,
    sole: underside,
    bed: a => lining('M221 303Q295 273 378 303L378 318H221Z'),
    farBand: a => behind(fabric(a,far,'','band')),
    farAnkle: a => lining('M216 146Q297 127 383 146L383 166Q298 153 215 166Z'),
    foot: a => drawFoot(a, 'rear'),
    upright: a => fabric(a,'M282 154C288 220 278 281 269 315H331C319 261 316 204 318 154Z',
      'M288 165L288 297Q295 257 292 182Z','crown') +
      seam('M286 170Q292 237 275 311M315 166Q312 239 325 310'),
    ankleBand: a => fabric(a,'M215 146Q300 162 383 146Q388 156 382 167Q300 183 216 167Q211 156 215 146Z',
      'M224 150Q290 163 370 151Q293 168 242 157Z','band') +
      seam('M221 165Q290 180 375 164'),
    buckle: a => buckle(377,157,-8,.91) +
      [338,350].map((x,i)=>oval(x,165-2*i,1.6,1.6,outline)).join(''),
    foreBand: () => '<desc>Occluded in this projection</desc>',
    tBar: a => behind(fabric(a, tBar.rear, '', 'band')),
  })
}

function sling(a: Drawing) {
  const far = a.parts.profile === 'level'
    ? 'M222 440Q197 407 229 391H371Q403 407 378 440Z'
    : 'M219 444C179 398 194 356 219 342Q286 319 357 332C423 355 398 414 360 442Z'
  return renderLayers(a, 'rear', {
    heel: shaft,
    sole: underside,
    bed: a => a.parts.profile === 'level' ? group('translate(0 62)', lining('M217 367Q296 325 383 367L383 379H217Z')) : (lining('M217 367Q296 325 383 367L383 379H217Z')),
    farUpper: a => behind(fabric(a,far,'','band')),
    farSling: a => a.parts.profile === 'level' ? group('translate(0 62)', lining('M220 282Q294 251 380 282L379 303Q301 285 222 304Z')) : (lining('M220 282Q294 251 380 282L379 303Q301 285 222 304Z')),
    foot: a => drawFoot(a, 'rear'),
    sling: a => a.parts.profile === 'level' ? group('translate(0 62)', fabric(a,'M220 282Q299 308 380 282L384 302Q300 331 215 302Z',
      'M235 289Q308 308 364 289Q299 313 235 294Z','band') +
      seam('M222 300Q300 327 378 300','#a05f4b')) : (fabric(a,'M220 282Q299 308 380 282L384 302Q300 331 215 302Z',
      'M235 289Q308 308 364 289Q299 313 235 294Z','band') +
      seam('M222 300Q300 327 378 300','#a05f4b')),
    buckle: a => a.parts.profile === 'level' ? group('translate(0 62)', buckle(380,292,-14,.82)) : (buckle(380,292,-14,.82)),
    flank: () => '<desc>Occluded in this projection</desc>',
    vamp: () => '<desc>Occluded in this projection</desc>',
    toeCap: () => '<desc>Occluded in this projection</desc>',
    capSeam: () => '<desc>Occluded in this projection</desc>',
    cup: a => loaferUpper(a, 'rear') + seam('M299 355V439'),
    apronSeam: a => apron(a, 'rear'),
    pennyStrap: a => pennyStrap(a, 'rear'),
  })
}

export function rear(a:Drawing) {
  const back = a.style === 'pump' ? pump(a) : a.style === 'sandal' ? sandal(a) : sling(a)
  return floor(300,456,153,15,.8) + floor(300,457,40,6) + back
}
