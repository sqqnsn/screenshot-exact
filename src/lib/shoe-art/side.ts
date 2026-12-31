import { renderLayers, panel, farClosed, stance, minimalHeel, blockHeel, tBar, pennyStrap, loaferUpper, apron } from './layers'
import { type Drawing, p, g, line, seam, shade, brass, edge, lining, floor, buckle, fabric, oval, blush, outline } from './ink'
import { drawFoot } from './foot'

const heelTip = (x:number,w:number) =>
  '<g transform="translate('+x+' 447)">' + brass('M0 -3H'+w+'V2H0Z') +
  p('M0 2H'+w+'V7Q'+w+' 9 '+(w-2)+' 9H2Q0 9 0 7Z','#291722') + '</g>'

function shadows(x:number, w:number) {
  return floor(303,456,276,20,.56) + floor(x,456,w,5) + floor(410,455,125,7,.95)
}

function pump(a: Drawing) {
  const vamp = 'M73 120C122 145 170 237 233 308C292 375 317 390 360 374Q374 369 385 361C431 374 478 400 553 422Q561 425 552 430C506 445 452 450 397 449C336 448 306 389 257 335C208 282 169 251 111 249Q80 247 72 228C57 198 62 154 73 120Z'
  const welt = 'M84 240C155 240 203 277 265 343C325 409 341 445 397 446Q481 447 555 425L553 433Q480 458 395 455C335 453 310 400 254 343C201 287 167 263 110 257Q85 255 84 240Z'
    return shadows(114,29) + renderLayers(a, 'side', {
    heel: a => a.parts.heel === 'block' ? blockHeel('side') : (p('M83 242Q96 279 100 337L108 449H120C119 340 123 274 175 272L163 250Z',g('shaft'),outline,1.7) +
      line('M94 262C108 304 106 400 112 443','#f6c3ac',1.35,.56) +
      p('M143 263Q110 275 117 447L120 447Q119 277 174 272Z','#140f1a','none',0,.66) +
      heelTip(108,12)),
    sole: a => edge(welt) +
      line('M156 262C274 298 311 453 396 451Q490 456 552 430','#e8b391',1,.91),
    bed: () => '<desc>Occluded in this projection</desc>',
    farUpper: a => farClosed(a, 'side', lining('M73 120C108 116 155 184 217 250C268 304 314 358 385 361L407 408Q331 419 282 337C229 276 144 214 93 206Z') +
      line('M81 125C126 131 158 214 260 301Q320 359 377 364','#ffdfba',3)),
    foot: a => drawFoot(a, 'side'),
    flank: a => panel('side', 'flank', fabric(a,vamp,'M73 135C64 168 69 201 80 219Q77 171 84 154Z M86 151Q78 199 87 215Q82 171 91 162Z M370 375C418 383 435 409 526 422C453 404 426 383 388 370Z M431 430Q478 440 518 430Q481 434 431 430Z', 'upper',
      'M0 0H159L155 325H0Z M249 500Q340 420 304 315L600 315V500Z') +
      shade('M72 218Q82 240 116 234C245 207 298 476 486 438Q390 468 343 425C277 391 228 254 105 248Q81 244 72 218Z',.21) +
      line('M77 124C143 165 198 297 300 367Q349 395 385 362',blush,1.85,.75) +
      seam('M72 128C143 175 194 303 298 372Q347 401 385 368','#eac4a0',.96) +
      line('M82 128C68 169 68 229 99 244','#5f3644',1.25) +
      line('M393 367C446 384 503 413 545 422','#fff4e5',1.15,.78)),
    cup: a => panel('side', 'cup', fabric(a,vamp,'M73 135C64 168 69 201 80 219Q77 171 84 154Z M86 151Q78 199 87 215Q82 171 91 162Z M370 375C418 383 435 409 526 422C453 404 426 383 388 370Z M431 430Q478 440 518 430Q481 434 431 430Z', 'upper',
      'M0 0H159L155 325H0Z M249 500Q340 420 304 315L600 315V500Z') +
      shade('M72 218Q82 240 116 234C245 207 298 476 486 438Q390 468 343 425C277 391 228 254 105 248Q81 244 72 218Z',.21) +
      line('M77 124C143 165 198 297 300 367Q349 395 385 362',blush,1.85,.75) +
      seam('M72 128C143 175 194 303 298 372Q347 401 385 368','#eac4a0',.96) +
      line('M82 128C68 169 68 229 99 244','#5f3644',1.25) +
      line('M393 367C446 384 503 413 545 422','#fff4e5',1.15,.78)),
    vamp: a => panel('side', 'vamp', fabric(a,vamp,'M73 135C64 168 69 201 80 219Q77 171 84 154Z M86 151Q78 199 87 215Q82 171 91 162Z M370 375C418 383 435 409 526 422C453 404 426 383 388 370Z M431 430Q478 440 518 430Q481 434 431 430Z', 'upper',
      'M0 0H159L155 325H0Z M249 500Q340 420 304 315L600 315V500Z') +
      shade('M72 218Q82 240 116 234C245 207 298 476 486 438Q390 468 343 425C277 391 228 254 105 248Q81 244 72 218Z',.21) +
      line('M77 124C143 165 198 297 300 367Q349 395 385 362',blush,1.85,.75) +
      seam('M72 128C143 175 194 303 298 372Q347 401 385 368','#eac4a0',.96) +
      line('M82 128C68 169 68 229 99 244','#5f3644',1.25) +
      line('M393 367C446 384 503 413 545 422','#fff4e5',1.15,.78)),
    toeCap: a => panel('side', 'toeCap', fabric(a,vamp,'M73 135C64 168 69 201 80 219Q77 171 84 154Z M86 151Q78 199 87 215Q82 171 91 162Z M370 375C418 383 435 409 526 422C453 404 426 383 388 370Z M431 430Q478 440 518 430Q481 434 431 430Z', 'upper',
      'M0 0H159L155 325H0Z M249 500Q340 420 304 315L600 315V500Z') +
      shade('M72 218Q82 240 116 234C245 207 298 476 486 438Q390 468 343 425C277 391 228 254 105 248Q81 244 72 218Z',.21) +
      line('M77 124C143 165 198 297 300 367Q349 395 385 362',blush,1.85,.75) +
      seam('M72 128C143 175 194 303 298 372Q347 401 385 368','#eac4a0',.96) +
      line('M82 128C68 169 68 229 99 244','#5f3644',1.25) +
      line('M393 367C446 384 503 413 545 422','#fff4e5',1.15,.78)),
  })
}

function sandal(a: Drawing) {
  const strap = 'M105 144C136 141 266 164 296 138Q301 146 296 158C275 177 142 160 103 162Z'
  const band = 'M376 451C404 431 438 380 438 346Q445 344 460 352C457 386 435 429 419 454Z'
  return shadows(112,30) + renderLayers(a, 'side', {
    heel: () => p('M58 286Q99 308 104 365L106 448H119C117 368 114 327 172 339L163 309Z',g('shaft'),outline,1.6) +
      line('M74 298C110 328 110 361 111 440',blush,1.55,.61) + heelTip(106,13),
    sole: () => edge('M53 270Q80 288 157 304C267 329 303 421 388 439Q465 447 548 430L549 447Q501 458 398 456C301 455 269 361 175 341C83 321 51 298 53 270Z') +
      line('M61 288C103 319 205 311 290 394C353 457 378 466 546 443','#e5b78c',1.8),
    bed: () => lining('M53 270C58 245 124 240 175 270C265 319 300 378 402 389Q520 381 544 405Q552 411 548 434Q476 451 390 445C322 432 290 352 191 319C109 294 65 288 53 270Z') +
      seam('M64 269C146 287 228 300 303 379Q370 460 541 429','#986148'),
    farAnkle: () => lining('M104 147Q125 116 293 137L295 154Q221 143 106 161Z'),
    farBand: () => lining('M434 347Q467 342 479 394L462 401Q451 364 432 365Z'),
    foot: a => drawFoot(a, 'side'),
    upright: a => fabric(a,'M59 275C52 233 78 188 102 148L118 153C100 188 74 231 87 287Z',
      'M104 156Q59 229 66 272Q66 213 110 156Z','band') +
      line('M63 274Q56 227 104 153',blush,1,.76),
    ankleBand: a => fabric(a,strap,'M112 148C146 146 267 168 292 145C267 170 146 152 112 148Z','band') +
      seam('M109 159C162 159 262 174 293 156'),
    buckle: () => buckle(178,157,5,1.02) +
      [207,221,235].map(x=>oval(x,160,1.5,1.5,'#531d26')).join(''),
    foreBand: a => fabric(a,band,'M390 448Q432 405 441 350Q440 397 397 447Z','band') +
      line('M382 450Q432 401 440 348',blush,1.3,.8) +
      seam('M414 452Q452 398 457 354'),
    tBar: a => fabric(a, tBar.side, '', 'band'),
  })
}

function sling(a: Drawing) {
  const shell = (a.parts.vamp === 'extended'
    ? 'M190 385Q194 350 216 326Q231 312 253 322Q309 348 364 356'
    : 'M190 385Q244 369 284 378C317 386 338 367 364 356') +
    'Q396 353 427 366C461 377 535 399 552 418Q562 430 543 436C449 461 361 453 303 423Q243 390 190 385Z'
    return shadows(141,41) + renderLayers(a, 'side', {
    heel: a => a.parts.heel === 'minimal' ? minimalHeel('side') : (p('M85 380C126 397 139 424 125 447L155 447Q131 406 195 393L189 376Z',g('shaft'),outline,1.6) +
      line('M116 394Q146 423 132 444',blush,1.65,.76) +
      heelTip(125,30)),
    sole: a => stance(a, 'side', edge('M68 372C126 366 221 369 286 405Q382 458 552 425L547 438Q381 482 289 421Q197 378 76 386Z') +
      line('M79 382Q230 374 300 421Q387 476 544 434','#d29f6a',1.65)),
    bed: a => stance(a, 'side', lining('M68 372Q83 337 173 352C246 368 280 389 364 356L407 395L329 420Q195 364 77 378Z')),
    farSling: a => stance(a, 'side', lining('M70 278Q117 261 234 306L333 362L303 374L196 319Q128 287 71 297Z')),
    foot: a => drawFoot(a, 'side'),
    sling: a => stance(a, 'side', fabric(a,'M71 278C91 291 151 298 209 328L323 393L298 404Q126 300 70 296Q63 285 72 275Z',
      'M80 282Q200 323 249 357Q207 327 162 315Z','band') +
      line('M74 292Q151 311 218 351L299 398','#905643',1.2) +
      seam('M83 284Q185 318 251 356','#966756')),
    buckle: a => stance(a, 'side', buckle(187,328,24,.94)),
    capSeam: a => stance(a, 'side', line('M444 375Q462 417 445 449','#9c6352',1.1,.8) +
      seam('M449 376Q467 417 450 448','#ac775d')),
    farUpper: a => stance(a, 'side',  '<desc>Occluded in this projection</desc>'),
    flank: a => stance(a, 'side', panel('side', 'flank', a.parts.vamp === 'apron' ? loaferUpper(a, 'side') : (fabric(a,shell,'M339 378Q393 350 454 382Q393 360 356 376Z M455 393Q504 404 537 420L497 408Z','upper','M299 348Q327 420 298 500H600V348Z') +
      line('M205 382C330 377 292 389 363 359Q388 354 427 368','#ffedd0',1.7) +
      seam('M213 383Q315 394 345 370Q367 354 404 366','#a36e5b') +
      line('M302 391Q317 407 315 428','#93614d',1.1) +
      line('M308 390Q323 409 320 429',blush,1.4)), true)),
    cup: a => stance(a, 'side', panel('side', 'cup', a.parts.vamp === 'apron' ? loaferUpper(a, 'side') : (fabric(a,shell,'M339 378Q393 350 454 382Q393 360 356 376Z M455 393Q504 404 537 420L497 408Z','upper','M299 348Q327 420 298 500H600V348Z') +
      line('M205 382C330 377 292 389 363 359Q388 354 427 368','#ffedd0',1.7) +
      seam('M213 383Q315 394 345 370Q367 354 404 366','#a36e5b') +
      line('M302 391Q317 407 315 428','#93614d',1.1) +
      line('M308 390Q323 409 320 429',blush,1.4)), true)),
    vamp: a => stance(a, 'side', panel('side', 'vamp', a.parts.vamp === 'apron' ? loaferUpper(a, 'side') : (fabric(a,shell,'M339 378Q393 350 454 382Q393 360 356 376Z M455 393Q504 404 537 420L497 408Z','upper','M299 348Q327 420 298 500H600V348Z') +
      line('M205 382C330 377 292 389 363 359Q388 354 427 368','#ffedd0',1.7) +
      seam('M213 383Q315 394 345 370Q367 354 404 366','#a36e5b') +
      line('M302 391Q317 407 315 428','#93614d',1.1) +
      line('M308 390Q323 409 320 429',blush,1.4)), true, a.parts.vamp === 'extended')),
    toeCap: a => stance(a, 'side', panel('side', 'toeCap', a.parts.vamp === 'apron' ? loaferUpper(a, 'side') : (fabric(a,shell,'M339 378Q393 350 454 382Q393 360 356 376Z M455 393Q504 404 537 420L497 408Z','upper','M299 348Q327 420 298 500H600V348Z') +
      line('M205 382C330 377 292 389 363 359Q388 354 427 368','#ffedd0',1.7) +
      seam('M213 383Q315 394 345 370Q367 354 404 366','#a36e5b') +
      line('M302 391Q317 407 315 428','#93614d',1.1) +
      line('M308 390Q323 409 320 429',blush,1.4)), true)),
    apronSeam: a => stance(a, 'side', apron(a, 'side')),
    pennyStrap: a => stance(a, 'side', pennyStrap(a, 'side')),
  })
}

export function side(a:Drawing) {
  return a.style === 'pump' ? pump(a) : a.style === 'sandal' ? sandal(a) : sling(a)
}
