import { renderLayers, panel, farClosed, stance, minimalHeel, blockHeel, tBar, pennyStrap, extendedVamp, loaferUpper, apron } from './layers'
import { type Drawing, p, g, line, seam, shade, glint, skin, leg, tendon, brass, edge, lining, floor, buckle, fabric, oval, blush, outline, group } from './ink'

// Seen from the back, the sole is behind the heel shaft. Keep a common
// center and floor to make the height and rear opening comparable.
function underside(a: Drawing) {
  const y = { pump:244, sandal:306, sling:374 }[a.style]
  const far = a.style === 'sling'
    ? 'M219 444C179 398 194 335 219 321Q286 287 357 311C423 335 398 414 360 442Z'
    : a.style === 'sandal'
      ? 'M211 436Q181 413 201 364L230 353L261 420Z M349 412L370 346Q414 347 393 434Z'
      : 'M211 428Q174 339 248 274L352 274Q416 337 391 421Z'
  return floor(300,456,163,15,.8) +
    floor(300,457,46,6) +
    fabric(a,far,'','band') +
    edge('M243 '+y+'C255 341 156 438 217 452Q300 460 383 452C444 438 345 341 357 '+y+'Z') +
    p('M249 '+y+'C259 344 169 432 220 445Q300 451 380 445C431 432 341 344 351 '+y+'Z',g('outsole'),'#965e47',1.4) +
    shade('M246 '+y+'Q280 385 280 443L318 444Q317 349 354 '+y+'Z',.16) +
    seam('M238 391Q198 437 239 439Q300 445 361 439Q402 437 362 391','#f8cc94') +
    line('M222 386Q295 360 378 386','#693a2d',1.1) +
    line('M220 390Q295 364 380 390','#e1ae79',1.1)
}

function legBack(y:number) {
  const t = y - 155
  return leg(skin('M211 -8C212 '+(t-32)+' 245 '+(t-54)+' 231 '+t+
    'C207 '+(t+29)+' 238 '+(t+60)+' 228 '+(y-66)+
    'Q211 '+(y-7)+' 269 '+(y-2)+'Q301 '+(y+3)+' 331 '+(y-2)+
    'Q383 '+(y-7)+' 368 '+(y-66)+'C353 '+(t+49)+' 394 '+(t+19)+' 363 '+(t-6)+
    'C351 '+(t-44)+' 388 '+(t-30)+' 389 -8Z') +
    shade('M223 -1Q237 '+(t-35)+' 249 '+(t-15)+'Q255 '+(t+10)+' 240 '+(t+46)+
      'Q260 '+(t+42)+' 270 '+(t+26)+'Q248 '+(t-15)+' 245 0Z',.12) +
    glint('M308 -2Q272 '+t+' 295 '+(y-57)+'L313 '+(y-98)+'Q301 '+t+' 324 -1Z',.43) +
    tendon('M232 '+(t+4)+'q-10 46 27 32 M362 '+t+'q3 33 -26 26M320 '+(t-31)+'q-6 38 4 60') +
    glint('M264 '+(y-59)+'q33 -26 65 -3q-47 -7 -70 26Z',.31) +
    shade('M233 '+(y-64)+'Q230 '+(y-2)+' 357 '+(y-21)+'Q300 '+(y+14)+' 249 '+(y-13)+'Q224 '+(y-28)+' 233 '+(y-64)+'Z',.12))
}

function shaft(a:Drawing) {
  const d = {
    pump: 'M241 242Q275 270 286 321C294 370 294 421 294 448H306Q305 294 326 273L357 242Z',
    sandal: 'M247 312C295 328 292 418 293 448H307Q306 348 350 312Z',
    sling: 'M238 383Q299 413 279 448H321Q298 414 363 383Z',
  }[a.style]
  const narrow = a.style !== 'sling'
  return p(d,g('shaft'),outline,1.65) +
    line(narrow ? (a.style === 'pump' ? 'M267 262Q299 302 298 437' : 'M269 322Q298 351 297 438')
      : 'M268 395Q302 416 289 443',blush,2,.67) +
    brass(narrow ? 'M293 444Q300 446 307 444V450H293Z' : 'M279 444Q300 448 321 444V450H279Z') +
    p(narrow ? 'M293 450H307V456H293Z' : 'M278 449Q300 452 322 449V455Q300 459 278 455Z','#201624')
}

function pump(a: Drawing) {
  const y = a.parts.profile === 'level' ? 435 : { pump:244, sandal:306, sling:374 }[a.style]
  const far = a.style === 'sling'
    ? 'M219 444C179 398 194 335 219 321Q286 287 357 311C423 335 398 414 360 442Z'
    : a.style === 'sandal'
      ? 'M211 436Q181 413 201 364L230 353L261 420Z M349 412L370 346Q414 347 393 434Z'
      : 'M211 428Q174 339 248 274L352 274Q416 337 391 421Z'
  
  const counter = 'M225 113Q298 137 374 113C378 146 400 227 356 248Q300 265 244 248C200 229 222 144 225 113Z'
    return floor(300,456,163,15,.8) +
      floor(300,457,46,6) + renderLayers(a, 'rear', {
    heel: a => a.parts.heel === 'block' ? blockHeel('rear') : a.parts.heel === 'minimal' ? minimalHeel('rear') : shaft(a),
    sole: a => edge('M243 '+y+'C255 341 156 438 217 452Q300 460 383 452C444 438 345 341 357 '+y+'Z') +
      p('M249 '+y+'C259 344 169 432 220 445Q300 451 380 445C431 432 341 344 351 '+y+'Z',g('outsole'),'#965e47',1.4) +
      shade('M246 '+y+'Q280 385 280 443L318 444Q317 349 354 '+y+'Z',.16) +
      seam('M238 391Q198 437 239 439Q300 445 361 439Q402 437 362 391','#f8cc94') +
      line('M222 386Q295 360 378 386','#693a2d',1.1) +
      line('M220 390Q295 364 380 390','#e1ae79',1.1),
    bed: () => '<desc>Occluded in this projection</desc>',
    farUpper: a => fabric(a,far,'','band') + lining('M225 113Q300 82 374 113L364 176H233Z'),
    foot: a => (a.worn ? legBack(246) : ''),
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
  const y = a.parts.profile === 'level' ? 435 : { pump:244, sandal:306, sling:374 }[a.style]
  const far = a.style === 'sling'
    ? 'M219 444C179 398 194 335 219 321Q286 287 357 311C423 335 398 414 360 442Z'
    : a.style === 'sandal'
      ? 'M211 436Q181 413 201 364L230 353L261 420Z M349 412L370 346Q414 347 393 434Z'
      : 'M211 428Q174 339 248 274L352 274Q416 337 391 421Z'
  
    return floor(300,456,163,15,.8) +
      floor(300,457,46,6) + renderLayers(a, 'rear', {
    heel: a => a.parts.heel === 'block' ? blockHeel('rear') : a.parts.heel === 'minimal' ? minimalHeel('rear') : shaft(a),
    sole: a => edge('M243 '+y+'C255 341 156 438 217 452Q300 460 383 452C444 438 345 341 357 '+y+'Z') +
      p('M249 '+y+'C259 344 169 432 220 445Q300 451 380 445C431 432 341 344 351 '+y+'Z',g('outsole'),'#965e47',1.4) +
      shade('M246 '+y+'Q280 385 280 443L318 444Q317 349 354 '+y+'Z',.16) +
      seam('M238 391Q198 437 239 439Q300 445 361 439Q402 437 362 391','#f8cc94') +
      line('M222 386Q295 360 378 386','#693a2d',1.1) +
      line('M220 390Q295 364 380 390','#e1ae79',1.1) + edge('M218 302Q300 323 382 302Q380 327 300 328Q219 325 218 302Z') +
      line('M222 306Q300 326 379 306',blush,2.5),
    bed: a => lining('M221 303Q295 273 378 303L378 318H221Z'),
    farBand: a => fabric(a,far,'','band'),
    farAnkle: a => lining('M216 146Q297 127 383 146L383 166Q298 153 215 166Z'),
    foot: a => (a.worn ? legBack(306) : ''),
    upright: a => fabric(a,'M282 154C288 220 278 281 269 315H331C319 261 316 204 318 154Z',
      'M288 165L288 297Q295 257 292 182Z','crown') +
      seam('M286 170Q292 237 275 311M315 166Q312 239 325 310'),
    ankleBand: a => fabric(a,'M215 146Q300 162 383 146Q388 156 382 167Q300 183 216 167Q211 156 215 146Z',
      'M224 150Q290 163 370 151Q293 168 242 157Z','band') +
      seam('M221 165Q290 180 375 164'),
    buckle: a => buckle(377,157,-8,.91) +
      [338,350].map((x,i)=>oval(x,165-2*i,1.6,1.6,outline)).join(''),
    foreBand: () => '<desc>Occluded in this projection</desc>',
    tBar: a => fabric(a, tBar.rear, '', 'band'),
  })
}

function sling(a: Drawing) {
  const y = a.parts.profile === 'level' ? 435 : { pump:244, sandal:306, sling:374 }[a.style]
  const far = a.style === 'sling'
    ? 'M219 444C179 398 194 335 219 321Q286 287 357 311C423 335 398 414 360 442Z'
    : a.style === 'sandal'
      ? 'M211 436Q181 413 201 364L230 353L261 420Z M349 412L370 346Q414 347 393 434Z'
      : 'M211 428Q174 339 248 274L352 274Q416 337 391 421Z'
  
    return floor(300,456,163,15,.8) +
      floor(300,457,46,6) + renderLayers(a, 'rear', {
    heel: a => a.parts.heel === 'block' ? blockHeel('rear') : a.parts.heel === 'minimal' ? minimalHeel('rear') : shaft(a),
    sole: a => edge('M243 '+y+'C255 341 156 438 217 452Q300 460 383 452C444 438 345 341 357 '+y+'Z') +
      p('M249 '+y+'C259 344 169 432 220 445Q300 451 380 445C431 432 341 344 351 '+y+'Z',g('outsole'),'#965e47',1.4) +
      shade('M246 '+y+'Q280 385 280 443L318 444Q317 349 354 '+y+'Z',.16) +
      seam('M238 391Q198 437 239 439Q300 445 361 439Q402 437 362 391','#f8cc94') +
      line('M222 386Q295 360 378 386','#693a2d',1.1) +
      line('M220 390Q295 364 380 390','#e1ae79',1.1) + edge('M216 366Q296 391 384 366L377 385Q300 402 223 385Z') +
      line('M221 371Q300 392 378 371',blush,2.65),
    bed: a => a.parts.profile === 'level' ? group('translate(0 62)', lining('M217 367Q296 325 383 367L383 379H217Z')) : (lining('M217 367Q296 325 383 367L383 379H217Z')),
    farUpper: a => fabric(a,far,'','band'),
    farSling: a => a.parts.profile === 'level' ? group('translate(0 62)', lining('M220 282Q294 251 380 282L379 303Q301 285 222 304Z')) : (lining('M220 282Q294 251 380 282L379 303Q301 285 222 304Z')),
    foot: a => (a.worn ? legBack(a.parts.profile === 'level' ? 435 : 373) : ''),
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
  return back
}
