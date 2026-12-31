import { renderLayers, panel, farClosed, stance, minimalHeel, blockHeel, tBar, pennyStrap, loaferUpper, apron } from './layers'
import { type Drawing, p, g, line, seam, shade, glint, brass, edge, lining, floor, buckle, fabric, oval, blush, outline, stamp, group } from './ink'
import { drawFoot } from './foot'

function archShadow() {
  return group('rotate(16 310 398)', floor(310,398,253,39,.46) + floor(419,409,118,26,.82)) +
    floor(139,366,42,7,.9)
}

function heel(high:boolean) {
  const d = high
    ? 'M88 179Q131 224 133 357L145 357C144 247 159 220 193 203Z'
    : 'M97 232C127 262 128 297 133 357H146Q141 267 196 250Z'
  return p(d,g('shaft'),outline,1.8) +
    line(high ? 'M109 203Q131 243 138 351' : 'M115 248Q133 268 138 351', blush,1.7,.67) +
    brass('M133 352H146V359H133Z') + p('M133 358H146V364Q140 368 133 365Z','#261627')
}

function pump(a: Drawing) {
  const upper = 'M83 74C132 98 191 232 260 316C287 349 311 353 341 335C366 320 381 298 378 280Q427 302 455 343C486 389 497 408 529 448Q538 459 520 459C436 462 373 458 316 442C266 427 250 382 218 320C190 263 162 221 109 196Q74 180 72 143C70 115 73 89 83 74Z'
    return archShadow() + renderLayers(a, 'quarter', {
    heel: a => a.parts.heel === 'block' ? blockHeel('quarter') : (heel(true)),
    sole: a => edge('M89 180C180 216 202 265 257 365C309 457 422 432 532 454L527 464Q267 487 232 363C185 274 158 230 92 194Z') +
      line('M212 314C257 411 258 476 516 461','#cc9367',1.3),
    bed: () => '<desc>Occluded in this projection</desc>',
    farUpper: a => farClosed(a, 'quarter', lining('M83 74C123 53 171 62 202 106C274 205 333 249 378 280L399 342L297 378Q225 303 165 211L82 126Z') +
      p('M89 77C150 48 173 99 205 149C247 217 334 289 375 288L333 356L303 363Z',g('edge'),'none',0,.21) +
      line('M92 78Q155 50 202 116C264 205 321 249 376 286', '#ffdfbd',3) +
      seam('M112 78Q151 62 199 122C259 205 317 253 375 291','#915643')),
    foot: a => drawFoot(a, 'quarter'),
    flank: a => panel('quarter', 'flank', fabric(a,upper,'M81 96C73 129 78 154 95 172Q84 137 92 114Z M102 109L122 134Q103 116 100 114Z M385 298Q426 311 464 375Q420 329 390 324Z M388 327Q416 336 429 353Q403 340 384 334Z M409 448L515 455Q444 457 409 448Z','upper',
      'M0 0H161L147 300H0Z M200 500Q284 403 232 289L600 235V500Z') +
      p('M223 269Q270 369 310 352C326 381 312 407 414 454Q298 441 269 386Z','#150e21','none',0,.19) +
      line('M86 78C132 99 201 250 260 318C293 355 321 354 353 329Q381 306 379 283',blush,1.8,.82) +
      seam('M85 84C138 129 177 222 255 322C282 355 316 365 354 333Q385 305 384 286','#e2b299',1) +
      line('M82 97Q73 144 103 190','#9b6870',1) +
      line('M416 310C473 349 491 406 523 443','#f9d4b2',1.25,.8) +
      glint('M265 382Q300 430 348 436Q294 428 265 382Z',.42)),
    cup: a => panel('quarter', 'cup', fabric(a,upper,'M81 96C73 129 78 154 95 172Q84 137 92 114Z M102 109L122 134Q103 116 100 114Z M385 298Q426 311 464 375Q420 329 390 324Z M388 327Q416 336 429 353Q403 340 384 334Z M409 448L515 455Q444 457 409 448Z','upper',
      'M0 0H161L147 300H0Z M200 500Q284 403 232 289L600 235V500Z') +
      p('M223 269Q270 369 310 352C326 381 312 407 414 454Q298 441 269 386Z','#150e21','none',0,.19) +
      line('M86 78C132 99 201 250 260 318C293 355 321 354 353 329Q381 306 379 283',blush,1.8,.82) +
      seam('M85 84C138 129 177 222 255 322C282 355 316 365 354 333Q385 305 384 286','#e2b299',1) +
      line('M82 97Q73 144 103 190','#9b6870',1) +
      line('M416 310C473 349 491 406 523 443','#f9d4b2',1.25,.8) +
      glint('M265 382Q300 430 348 436Q294 428 265 382Z',.42)),
    vamp: a => panel('quarter', 'vamp', fabric(a,upper,'M81 96C73 129 78 154 95 172Q84 137 92 114Z M102 109L122 134Q103 116 100 114Z M385 298Q426 311 464 375Q420 329 390 324Z M388 327Q416 336 429 353Q403 340 384 334Z M409 448L515 455Q444 457 409 448Z','upper',
      'M0 0H161L147 300H0Z M200 500Q284 403 232 289L600 235V500Z') +
      p('M223 269Q270 369 310 352C326 381 312 407 414 454Q298 441 269 386Z','#150e21','none',0,.19) +
      line('M86 78C132 99 201 250 260 318C293 355 321 354 353 329Q381 306 379 283',blush,1.8,.82) +
      seam('M85 84C138 129 177 222 255 322C282 355 316 365 354 333Q385 305 384 286','#e2b299',1) +
      line('M82 97Q73 144 103 190','#9b6870',1) +
      line('M416 310C473 349 491 406 523 443','#f9d4b2',1.25,.8) +
      glint('M265 382Q300 430 348 436Q294 428 265 382Z',.42)),
    toeCap: a => panel('quarter', 'toeCap', fabric(a,upper,'M81 96C73 129 78 154 95 172Q84 137 92 114Z M102 109L122 134Q103 116 100 114Z M385 298Q426 311 464 375Q420 329 390 324Z M388 327Q416 336 429 353Q403 340 384 334Z M409 448L515 455Q444 457 409 448Z','upper',
      'M0 0H161L147 300H0Z M200 500Q284 403 232 289L600 235V500Z') +
      p('M223 269Q270 369 310 352C326 381 312 407 414 454Q298 441 269 386Z','#150e21','none',0,.19) +
      line('M86 78C132 99 201 250 260 318C293 355 321 354 353 329Q381 306 379 283',blush,1.8,.82) +
      seam('M85 84C138 129 177 222 255 322C282 355 316 365 354 333Q385 305 384 286','#e2b299',1) +
      line('M82 97Q73 144 103 190','#9b6870',1) +
      line('M416 310C473 349 491 406 523 443','#f9d4b2',1.25,.8) +
      glint('M265 382Q300 430 348 436Q294 428 265 382Z',.42)),
  })
}

function sandal(a: Drawing) {
  const band = 'M274 433C290 389 351 346 391 333Q408 338 426 354C382 370 338 411 319 451Q291 446 274 433Z'
  return archShadow() + renderLayers(a, 'quarter', {
    heel: () => heel(false),
    sole: () => edge('M82 219C183 248 222 341 282 407Q318 455 503 411L503 425C466 467 385 477 304 460C231 445 229 330 150 275Q99 250 82 219Z') +
      line('M98 240C223 290 227 435 302 452Q430 480 501 422','#e1a06c',1.6),
    bed: () => lining('M83 221C70 185 125 157 187 188C241 215 282 286 359 312C424 335 481 374 499 400Q521 420 457 445C424 457 339 465 288 442C224 410 228 300 102 242Z') +
      shade('M97 223Q169 149 253 272Q299 319 359 322L491 400Q387 489 281 407C231 343 198 256 97 223Z',.14) +
      seam('M96 219Q133 164 209 213C288 293 318 304 366 322Q412 332 496 406C481 449 332 480 272 420Q195 280 108 235Z','#925343',1.25) +
      stamp(163,218,-51,.9),
    farAnkle: () => lining('M104 95Q155 52 261 65L268 85Q161 78 107 112Z'),
    farBand: () => lining('M388 334Q418 339 441 376L419 383L398 351Z'),
    foot: a => drawFoot(a, 'quarter'),
    upright: a => fabric(a,'M85 230C64 187 98 151 104 97L121 105C119 146 89 178 116 249Z',
      'M109 117Q74 196 93 232Q84 191 113 120Z','band'),
    ankleBand: a => fabric(a,'M103 92Q187 95 263 61L271 81Q196 116 106 113Z',
      'M109 97Q190 100 260 68Q187 105 113 101Z','band') +
      seam('M109 109Q189 113 267 79'),
    buckle: () => buckle(133,103,-3,1) +
      [162,176,190].map((x,i)=>oval(x,100-i*2,1.7,1.7,outline)).join(''),
    foreBand: a => fabric(a,band,'M284 434Q324 358 397 337Q323 366 292 438Z','band') +
      seam('M279 432C299 391 355 347 396 337','#ffd6b1',1.2) +
      line('M315 448Q354 379 422 353',blush,1.6,.77),
    tBar: a => fabric(a, tBar.quarter, '', 'band'),
  })
}

function sling(a: Drawing) {
  const upper = (a.parts.vamp === 'extended'
    ? 'M188 329Q197 294 223 274Q238 267 261 280C301 299 336 320 364 316Q394 305 413 294'
    : 'M188 329C259 333 286 363 339 351C388 339 379 279 413 294') +
    'C455 314 532 389 526 419Q523 466 442 464C371 464 307 431 272 386Q230 345 188 329Z'
  const shadow = a.parts.profile === 'level'
    ? floor(305,467,265,38,.55) + floor(138,461,70,9,.8) + floor(396,499,103,13,.8)
    : archShadow()
  return shadow + renderLayers(a, 'quarter', {
    heel: a => a.parts.heel === 'minimal' ? minimalHeel('quarter') : (p('M98 301Q142 321 124 356Q139 365 155 356C137 325 163 324 198 323Z',g('shaft'),outline,1.5) +
      brass('M124 354Q140 358 155 354V359Q143 366 123 359Z') +
      p('M123 359Q141 365 155 359V365Q138 371 123 365Z','#261727')),
    sole: a => stance(a, 'quarter', edge('M82 293Q230 288 359 404Q425 444 525 418Q525 483 423 468C305 452 271 357 185 335L104 313Q88 309 82 293Z') +
      line('M104 310Q205 318 268 383C370 484 479 478 512 447','#ffc480',1.65)),
    bed: a => stance(a, 'quarter', lining('M84 297Q66 256 145 231C237 210 293 297 399 292L454 357L343 412Q262 341 184 329Q95 314 84 297Z') +
      seam('M96 292Q86 262 145 241C212 213 315 326 400 301L379 355L310 368Q209 316 111 298Z','#965e45') +
      stamp(213,270,-54,.78)),
    farSling: a => stance(a, 'quarter', lining('M78 218C94 197 159 193 236 222L411 294L391 319L276 269Q164 220 81 236Z')),
    foot: a => drawFoot(a, 'quarter'),
    sling: a => stance(a, 'quarter', fabric(a,'M79 217C95 231 152 240 209 278L330 369L301 369C222 308 182 276 90 245Q76 241 79 217Z',
      'M90 228Q196 267 238 305Q182 263 90 235Z','band') +
      seam('M84 237Q183 262 273 345','#a6634d')),
    buckle: a => stance(a, 'quarter', buckle(177,271,26,.94)),
    capSeam: a => stance(a, 'quarter', line('M274 349L309 418M363 448Q373 369 467 335','#94614c',1.35) +
      seam('M369 450Q376 374 471 340','#9d6253')),
    farUpper: a => stance(a, 'quarter',  '<desc>Occluded in this projection</desc>'),
    flank: a => stance(a, 'quarter', panel('quarter', 'flank', a.parts.vamp === 'apron' ? loaferUpper(a, 'quarter') : (fabric(a,upper,'M341 360Q381 345 391 315Q383 362 341 366Z M398 381Q476 353 506 398Q465 360 398 392Z','upper','M251 325L347 248L568 246V500H281Z') +
      seam('M213 334C286 347 321 381 368 344C391 327 390 288 412 300','#9f6959') +
      line('M215 330Q314 366 351 348Q376 337 392 302','#ffefd7',2) +
      line('M444 459Q514 459 521 414','#ffdec0',1.7)), true)),
    cup: a => stance(a, 'quarter', panel('quarter', 'cup', a.parts.vamp === 'apron' ? loaferUpper(a, 'quarter') : (fabric(a,upper,'M341 360Q381 345 391 315Q383 362 341 366Z M398 381Q476 353 506 398Q465 360 398 392Z','upper','M251 325L347 248L568 246V500H281Z') +
      seam('M213 334C286 347 321 381 368 344C391 327 390 288 412 300','#9f6959') +
      line('M215 330Q314 366 351 348Q376 337 392 302','#ffefd7',2) +
      line('M444 459Q514 459 521 414','#ffdec0',1.7)), true)),
    vamp: a => stance(a, 'quarter', panel('quarter', 'vamp', a.parts.vamp === 'apron' ? loaferUpper(a, 'quarter') : (fabric(a,upper,'M341 360Q381 345 391 315Q383 362 341 366Z M398 381Q476 353 506 398Q465 360 398 392Z','upper','M251 325L347 248L568 246V500H281Z') +
      seam('M213 334C286 347 321 381 368 344C391 327 390 288 412 300','#9f6959') +
      line('M215 330Q314 366 351 348Q376 337 392 302','#ffefd7',2) +
      line('M444 459Q514 459 521 414','#ffdec0',1.7)), true, a.parts.vamp === 'extended')),
    toeCap: a => stance(a, 'quarter', panel('quarter', 'toeCap', a.parts.vamp === 'apron' ? loaferUpper(a, 'quarter') : (fabric(a,upper,'M341 360Q381 345 391 315Q383 362 341 366Z M398 381Q476 353 506 398Q465 360 398 392Z','upper','M251 325L347 248L568 246V500H281Z') +
      seam('M213 334C286 347 321 381 368 344C391 327 390 288 412 300','#9f6959') +
      line('M215 330Q314 366 351 348Q376 337 392 302','#ffefd7',2) +
      line('M444 459Q514 459 521 414','#ffdec0',1.7)), true)),
    apronSeam: a => stance(a, 'quarter', apron(a, 'quarter')),
    pennyStrap: a => stance(a, 'quarter', pennyStrap(a, 'quarter')),
  })
}

export function quarter(a:Drawing) {
  const study = a.style === 'pump' ? pump(a) : a.style === 'sandal' ? sandal(a) : sling(a)
  // The level forepart passes y=500 after the stance transform. Keep the
  // same scale and framing on both sides of the on-foot toggle.
  return a.parts.profile === 'level' ? group('translate(0 -28)',study) : study
}
