import { wash } from './volume'
import { g, glint, line, p, tendon } from './ink'

// Endpoints of the pads, independent of polish or shoe tip. An overhead
// projection and an oblique projection have different visible overlaps.
type Digit = 'little' | 'fourth' | 'third' | 'second' | 'hallux'
type Points = Record<Digit, readonly [number, number]>
type Angle = 'quarter' | 'top'

export const tips = {
  little: [218, 370], fourth: [242, 399], third: [270, 417],
  second: [305, 435], hallux: [355, 444],
} as const satisfies Points

export const quarterTips = {
  little: [346,434], fourth: [375,437], third: [415,441],
  second: [446,433], hallux: [487,410],
} as const satisfies Points

export function forefootEdge(view: Angle) {
  const points = view === 'top' ? tips : quarterTips
  const end = (digit: Digit) => points[digit].join(' ')
  if (view === 'quarter') {
    return 'C299 426 316 437 ' + end('little') + 'Q354 434 355 429' +
      'Q363 438 ' + end('fourth') + 'Q386 437 390 429' +
      'Q399 442 ' + end('third') + 'Q430 440 432 431' +
      'Q436 435 ' + end('second') + 'Q458 431 460 417Q473 417 ' + end('hallux') +
      'C502 401 497 378 483 375C462 370 446 362 426 355Q407 349 389 333'
  }
  return 'C206 355 206 369 ' + end('little') + 'Q227 371 226 356' +
    'C226 372 224 397 ' + end('fourth') + 'C255 400 254 380 254 366' +
    'C255 393 254 417 ' + end('third') + 'C285 418 287 408 287 383' +
    'C289 410 284 433 ' + end('second') + 'C328 437 321 401 326 376' +
    'C331 395 324 413 330 431Q336 444 ' + end('hallux') +
    'C379 444 382 429 381 411C380 393 386 376 387 348'
}

function planDetail() {
  return wash('hollow',289,340,157,22,.46,-4) +
    wash('warmth',346,375,54,80,.26) + wash('warmth',232,371,45,48,.27) +
    wash('hollow',225,365,9,32,.61,-4) + wash('hollow',254,384,9,41,.6) +
    wash('hollow',287,393,11,45,.59) + wash('hollow',326,400,13,61,.65,3) +
    wash('ridge',240,371,13,28,.53) + wash('ridge',267,381,14,38,.49) +
    wash('ridge',301,388,13,49,.48) + wash('ridge',346,384,16,49,.38) +
    tendon('M222 348Q226 358 226 365M251 349Q254 362 254 383M284 352Q287 371 287 387M326 357L326 382',.57) +
    tendon('M233 372Q237 369 246 371M261 389Q267 386 278 388M294 403Q303 400 314 403M336 400Q355 394 372 401M342 395Q354 392 364 395',.37) +
    p('M209 356Q212 351 218 354L220 364Q212 366 210 362Z M232 380Q237 376 244 378L248 390Q243 395 235 392Z M260 395Q266 390 277 393L279 409Q273 413 263 410Z M293 411Q301 404 315 410L315 428Q303 431 295 427Z M337 413C339 402 366 403 371 413L370 436Q353 441 338 436Z',g('nail'),'#b87768',.9) +
    line('M235 390L244 390M264 407L277 406M296 425Q307 427 313 425M340 433Q352 437 368 433','#fff6ed',2.1) +
    glint('M342 427Q338 406 362 409Q344 410 342 427Z',.77)
}

function quarterDetail() {
  // The pad of III bears down closer to the viewer than the tip of I.
  // Overlap the ends rather than rotating a set of flat plan-view nails.
  return wash('hollow',392,417,116,26,.55,-4) +
    p('M376 335C413 340 462 370 485 375Q502 387 489 409Q474 420 455 417L395 380Z',g('pad')) +
    p('M367 347Q433 383 450 400Q467 418 449 433Q431 441 418 420L372 377Z',g('pad')) +
    p('M351 365C378 370 408 387 422 405C444 434 427 445 406 441Q395 438 383 420Z',g('pad')) +
    p('M321 377Q363 390 383 410Q401 436 376 438C352 440 342 415 335 406Z',g('pad')) +
    p('M306 403Q340 397 355 423Q363 438 333 435L311 428Z',g('pad')) +
    wash('hollow',445,398,59,14,.5,27) + wash('hollow',418,401,43,11,.41,42) +
    wash('hollow',383,417,39,11,.49,43) + wash('hollow',349,426,23,10,.55,45) +
    wash('ridge',446,373,51,13,.66,23) + wash('ridge',423,396,42,13,.69,35) +
    wash('ridge',393,402,33,17,.59,46) + wash('ridge',370,415,20,12,.58,49) +
    wash('warmth',416,432,51,12,.53) +
    tendon('M393 368Q454 389 460 417M380 380C401 388 430 407 432 431M355 394C371 401 379 415 390 429M335 410Q351 417 355 429',.68) +
    tendon('M425 376Q432 370 443 369M430 379Q436 375 446 374M393 404Q398 399 406 399',.36) +
    p('M457 378C454 373 472 373 479 375Q489 377 492 382Q492 387 481 392Q475 396 469 389Z M441 407Q446 402 456 408Q464 413 455 418Q447 418 441 407Z M412 415C412 411 420 410 424 414Q430 419 431 425Q427 432 420 430Q416 429 412 415Z M373 419Q380 411 384 418Q389 423 389 429Q386 435 380 432Z M345 421Q348 418 351 421L355 427Q353 432 349 431Z',g('nail'),'#bf7868',.78) +
    line('M476 391Q486 387 490 382M450 415L458 412M419 427Q425 430 430 424M380 430Q384 432 388 428M349 429L353 427','#fffaf6',1.65,.9) +
    glint('M461 377Q471 375 483 381Q470 378 467 382Z',.54)
}

export function forefootDetail(view: Angle) {
  return view === 'top' ? planDetail() : quarterDetail()
}

// In the lateral photograph the nearer digits project in front of the
// hallux. Their x order is not anatomical toe length in plan.
export const profileTips = {
  little: [465,427], fourth: [509,423], third: [535,416],
  second: [545,409], hallux: [537,385],
} as const satisfies Points

export function toeProfile() {
  const end = (digit: keyof typeof profileTips) => profileTips[digit].join(' ')
  return 'Q410 433 427 435C444 439 463 441 ' + end('little') +
    'Q469 436 484 436C500 436 509 433 ' + end('fourth') +
    'C523 432 534 425 ' + end('third') +
    'Q545 418 ' + end('second') + 'Q546 400 534 395Q538 391 ' + end('hallux') +
    'C536 372 516 376 503 372C484 368 485 362 465 358Q446 354 437 346'
}

export function sideDetail() {
  // Paint the far toes first. The silhouette is shared by the fill and clip.
  return wash('warmth',497,403,79,38,.36) +
    p('M471 370C504 376 539 390 546 404Q549 422 525 420L484 394Z',g('pad')) +
    p('M470 378C493 381 504 389 518 396Q536 401 535 418Q531 432 507 431L476 407Z',g('pad')) +
    p('M431 369Q479 382 492 396Q512 405 509 425Q503 443 474 437Q464 430 453 418Z',g('pad')) +
    p('M414 390C445 400 468 410 465 430Q457 443 431 438L414 421Z',g('pad')) +
    wash('hollow',465,426,8,17,.63,-18) + wash('hollow',509,423,6,14,.47,-24) +
    wash('ridge',472,392,46,11,.45,22) + wash('ridge',490,380,49,8,.49,19) +
    tendon('M436 396C451 406 468 415 465 429M461 383Q510 399 509 424M484 378Q536 393 535 416M498 372Q520 383 534 395',.65) +
    p('M503 372Q520 372 533 375Q535 382 527 383Q514 381 503 372Z M529 397Q540 398 543 404Q541 408 537 406Z M519 405Q526 405 532 411Q532 417 526 417Q520 415 519 405Z M494 414Q505 416 508 424Q506 429 501 428Q497 424 494 414Z M457 422L464 426Q464 431 460 430Z',g('nail'),'#b87468',.65) +
    line('M514 376L530 378M523 408L530 413M499 419L505 424','#fffaf3',1.4,.86)
}
