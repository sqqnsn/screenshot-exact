import { renderLayers, panel, farClosed, stance, minimalHeel, blockHeel, tBar, pennyStrap, loaferUpper, apron } from './layers'
import { type Drawing, p, g, line, seam, shade, edge, lining, floor, buckle, fabric, blush, group } from './ink'
import { drawFoot, topShin } from './foot'

const open = 'M285 27C342 27 357 57 351 133C346 184 359 221 382 270C407 325 414 422 384 451C350 481 249 461 220 433C192 406 187 325 204 249C217 185 217 156 213 106C211 55 234 27 285 27Z'
const closed = 'M284 27C338 27 357 66 351 119C346 172 361 212 382 268Q400 313 391 362C377 423 337 459 314 474Q308 478 300 474C246 434 196 385 196 317C196 241 224 182 214 117C207 58 231 27 284 27Z'
const almond = 'M284 27C338 27 352 62 350 122Q349 188 382 266C420 362 368 471 310 471C244 471 182 368 196 291Q222 166 213 120C207 61 230 27 284 27Z'
const opening = 'M283 36C333 36 347 70 343 115C337 178 356 227 362 257C371 306 350 337 308 340C264 342 227 310 224 269C222 244 229 179 222 113C216 63 237 36 283 36Z'

function pump(a: Drawing) {
    return '' + renderLayers(a, 'top', {
    sole: () => '<desc>Occluded in this projection</desc>',
    bed: a => farClosed(a, 'top', lining(closed) +
      shade(opening,.17) +
      p('M284 49C318 49 336 72 327 132Q320 205 351 282C333 331 255 318 245 274Q249 193 236 134Q226 48 284 49Z',g('lining')) +
      seam('M233 148C206 23 352 11 331 140Q327 184 340 250','#a16e52')),
    farUpper: () => '<desc>Occluded in this projection</desc>',
    foot: a => drawFoot(a, 'top'),
    flank: a => panel('top', 'flank', '<g fill-rule="evenodd">' +
      fabric(a, closed + opening,
      'M208 287Q193 367 275 433Q209 358 220 289Z M226 318Q234 368 265 388Q243 351 238 329Z M364 288Q389 324 357 394Q403 340 373 275Z M314 464Q354 427 365 397Q343 441 314 464Z','crown','M0 0H600V104H0Z M0 285Q300 390 600 285V500H0Z') +
      '</g>' +
      line(opening,blush,1.7) +
      seam('M213 309Q224 335 260 347Q360 376 376 289','#e8bdb1') +
      line('M232 404Q269 452 305 468','#da999d',1.5,.62) +
      line('M283 28V36', '#cf9386',1.7)),
    cup: a => panel('top', 'cup', '<g fill-rule="evenodd">' +
      fabric(a, closed + opening,
      'M208 287Q193 367 275 433Q209 358 220 289Z M226 318Q234 368 265 388Q243 351 238 329Z M364 288Q389 324 357 394Q403 340 373 275Z M314 464Q354 427 365 397Q343 441 314 464Z','crown','M0 0H600V104H0Z M0 285Q300 390 600 285V500H0Z') +
      '</g>' +
      line(opening,blush,1.7) +
      seam('M213 309Q224 335 260 347Q360 376 376 289','#e8bdb1') +
      line('M232 404Q269 452 305 468','#da999d',1.5,.62) +
      line('M283 28V36', '#cf9386',1.7)),
    vamp: a => panel('top', 'vamp', '<g fill-rule="evenodd">' +
      fabric(a, closed + opening,
      'M208 287Q193 367 275 433Q209 358 220 289Z M226 318Q234 368 265 388Q243 351 238 329Z M364 288Q389 324 357 394Q403 340 373 275Z M314 464Q354 427 365 397Q343 441 314 464Z','crown','M0 0H600V104H0Z M0 285Q300 390 600 285V500H0Z') +
      '</g>' +
      line(opening,blush,1.7) +
      seam('M213 309Q224 335 260 347Q360 376 376 289','#e8bdb1') +
      line('M232 404Q269 452 305 468','#da999d',1.5,.62) +
      line('M283 28V36', '#cf9386',1.7)),
    toeCap: a => panel('top', 'toeCap', '<g fill-rule="evenodd">' +
      fabric(a, closed + opening,
      'M208 287Q193 367 275 433Q209 358 220 289Z M226 318Q234 368 265 388Q243 351 238 329Z M364 288Q389 324 357 394Q403 340 373 275Z M314 464Q354 427 365 397Q343 441 314 464Z','crown','M0 0H600V104H0Z M0 285Q300 390 600 285V500H0Z') +
      '</g>' +
      line(opening,blush,1.7) +
      seam('M213 309Q224 335 260 347Q360 376 376 289','#e8bdb1') +
      line('M232 404Q269 452 305 468','#da999d',1.5,.62) +
      line('M283 28V36', '#cf9386',1.7)),
  })
}

function sandal(a: Drawing) {
    return '' + renderLayers(a, 'top', {
    sole: a => edge(open),
    bed: a => group('translate(6 4) scale(.981 .98)',lining(open)) +
      seam('M283 39C349 37 339 87 339 139Q340 206 373 273C392 319 407 414 373 443C343 466 259 449 227 422C193 386 212 300 218 242Q231 183 224 114Q217 41 283 39Z','#905e41',1.35),
    farAnkle: a => fabric(a, 'M209 130C194 66 219 30 280 29Q366 22 356 123L342 140Q357 44 280 45Q210 42 224 144Z', '', 'band'),
    foot: a => drawFoot(a, 'top'),
    ankleBand: a => fabric(a,'M208 112C215 150 341 149 355 106Q363 116 352 137C328 176 229 175 210 139Z',
      'M229 135Q275 153 322 137Q275 158 229 135Z','band') +
      seam('M211 131Q230 158 286 159Q347 156 353 123'),
    buckle: a => buckle(228,143,29,.97),
    farBand: () => '<desc>Occluded in this projection</desc>',
    upright: () => '<desc>Occluded in this projection</desc>',
    foreBand: a => fabric(a,'M194 311Q262 284 395 300Q404 316 402 340Q323 323 194 349Z',
      'M221 309Q288 289 376 302Q310 297 235 315Z M369 321L396 331L352 323Z','crown') +
      line('M195 314Q290 284 396 303',blush,1.8) +
      seam('M198 345Q317 320 398 335','#ffdcba',1.3),
    tBar: a => fabric(a, tBar.top, '', 'band'),
  })
}

function sling(a: Drawing) {
    const shell = a.parts.vamp === 'extended'
    ? 'M216 197C237 218 260 241 283 243Q325 245 351 207C400 296 404 376 344 454C272 524 156 365 207 240Z'
    : 'M216 197C223 223 210 257 249 286C280 310 335 309 357 282Q370 258 351 207C400 296 404 376 344 454C272 524 156 365 207 240Z'
  return '' + renderLayers(a, 'top', {
    sole: a => edge(almond),
    bed: a => group('translate(5 4) scale(.984 .98)',lining(almond)) +
      seam('M228 123C199 7 365 -3 338 130Q333 165 365 262M226 125Q231 189 218 244','#9e6b55'),
    foot: a => drawFoot(a, 'top'),
    sling: a => fabric(a,'M211 224Q204 155 194 99C186 44 220 5 283 5C358 5 370 62 364 112Q356 168 375 255L358 237Q339 161 351 108C355 53 331 20 283 20Q204 19 209 100Q220 160 219 218Z',
      'M212 109Q208 39 248 35Q211 53 217 118Z','band') +
      seam('M204 124C181 10 267 9 282 9Q378 11 357 128','#8c5548'),
    buckle: a => buckle(213,166,84,.87),
    capSeam: a => line('M211 369Q281 354 387 362','#935844',1.5) +
      seam('M214 376Q289 360 385 368','#a96956'),
    farUpper: () => '<desc>Occluded in this projection</desc>',
    farSling: () => '<desc>Occluded in this projection</desc>',
    flank: a => panel('top', 'flank', a.parts.vamp === 'apron' ? loaferUpper(a, 'top') : (fabric(a,shell,
      'M209 314Q210 389 272 443Q216 368 220 320Z M319 302Q371 300 366 271Q362 310 319 310Z','crown','M0 388Q305 345 600 368V500H0Z') +
      line('M236 275C269 330 393 311 357 234','#ffefd8',2) +
      seam('M225 257C231 326 381 339 367 262','#9d614e') +
      line('M229 398Q315 555 382 381','#ffeed6',1.5,.6)), true),
    cup: a => panel('top', 'cup', a.parts.vamp === 'apron' ? loaferUpper(a, 'top') : (fabric(a,shell,
      'M209 314Q210 389 272 443Q216 368 220 320Z M319 302Q371 300 366 271Q362 310 319 310Z','crown','M0 388Q305 345 600 368V500H0Z') +
      line('M236 275C269 330 393 311 357 234','#ffefd8',2) +
      seam('M225 257C231 326 381 339 367 262','#9d614e') +
      line('M229 398Q315 555 382 381','#ffeed6',1.5,.6)), true),
    vamp: a => panel('top', 'vamp', a.parts.vamp === 'apron' ? loaferUpper(a, 'top') : (fabric(a,shell,
      'M209 314Q210 389 272 443Q216 368 220 320Z M319 302Q371 300 366 271Q362 310 319 310Z','crown','M0 388Q305 345 600 368V500H0Z') +
      line('M236 275C269 330 393 311 357 234','#ffefd8',2) +
      seam('M225 257C231 326 381 339 367 262','#9d614e') +
      line('M229 398Q315 555 382 381','#ffeed6',1.5,.6)), true, a.parts.vamp === 'extended'),
    toeCap: a => panel('top', 'toeCap', a.parts.vamp === 'apron' ? loaferUpper(a, 'top') : (fabric(a,shell,
      'M209 314Q210 389 272 443Q216 368 220 320Z M319 302Q371 300 366 271Q362 310 319 310Z','crown','M0 388Q305 345 600 368V500H0Z') +
      line('M236 275C269 330 393 311 357 234','#ffefd8',2) +
      seam('M225 257C231 326 381 339 367 262','#9d614e') +
      line('M229 398Q315 555 382 381','#ffeed6',1.5,.6)), true),
    apronSeam: a => apron(a, 'top'),
    pennyStrap: a => pennyStrap(a, 'top'),
  })
}

export function top(a: Drawing) {
  const shape = a.style === 'pump' ? closed : a.style === 'sandal' ? open : almond
  const back = a.worn ? topShin(a) : ''
  return group('translate(0 13) rotate(-36 300 250)',
    group('translate(4 6)',p(shape,'#502128','none',0,.12)) +
    floor(302,358,126,114,.4) +
    (a.style === 'pump' ? pump(a) : a.style === 'sandal' ? sandal(a) : sling(a)) + back)
}
