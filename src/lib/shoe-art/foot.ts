import type { Parts, View } from '../footwear-contract'
import { glint, group, leg, shade, skin, tendon, type Drawing } from './ink'
import { volumePaint, wash } from './volume'
import { clip } from './layers'
import { forefootDetail, forefootEdge, sideDetail, toeProfile } from './forefoot'

type Profile = Parts['profile']
type Point = readonly [number, number]
type Last = {
  seat: number // Rear camera. Each oblique silhouette meets its own projected bed.
  sideBone: Point
  quarterBone: Point
  throat: number
}

// Register the projections to the existing shoe beds in the 600 × 500 studio.
// The foot and the shoe keep independent outlines. The point on a pump is
// allowance in the shoe and never stretches the foot. Coordinates are in px.
export const lasts = {
  level:      { seat: 435, sideBone: [158, 323], quarterBone: [143, 329], throat: 174 },
  low:        { seat: 373, sideBone: [158, 261], quarterBone: [143, 198], throat: 165 },
  highSandal: { seat: 306, sideBone: [180, 185], quarterBone: [180, 161], throat: 152 },
  highPump:   { seat: 246, sideBone: [135, 140], quarterBone: [138, 105], throat: 143 },
} as const satisfies Record<Profile, Last>

function ankle([x,y]: Point) {
  return group('translate(' + x + ' ' + y + ')',
    wash('hollow',-21,4,26,47,.17,-19) + wash('hollow',8,20,35,24,.14,-10) +
    wash('ridge',-3,-4,26,26,.39) + wash('warmth',9,4,24,18,.12) +
    tendon('M-17 6Q-10 21 5 19',.17))
}

function model(shape: string, detail: string) {
  return volumePaint + skin(shape) + clip('foot-model',shape,detail)
}

// Lateral and three-quarter studies use their own camera-space curves.
// In particular the level leg stays upright as the forefoot settles.
type Projection = { outline: string, shadow: string, light: string, folds: string, volume?: string }
const side: Record<Profile, Projection> = {
  highSandal: {
    // Lateral study, 480 units from back of heel to leading visible toe.
    // The shin leans into the instep. The ball bears on the bed before the toes.
    outline: 'M98 -8C108 43 117 91 121 138C121 154 111 157 98 173C79 197 60 220 67 254' +
      'C71 272 93 282 133 294C174 307 209 314 239 332C267 348 291 367 323 384' +
      'C354 401 366 427 398 430' + toeProfile() +
      'C412 329 393 303 357 260C333 231 307 210 293 165C289 146 271 93 257 -8Z',
    shadow: 'M118 101Q140 153 114 183L93 228Q91 201 113 162Z M63 233C77 291 132 278 206 307C274 332 333 395 398 417L414 442L180 329L53 291Z',
    light: 'M270 170C303 248 363 278 399 327Q350 259 319 232Z',
    folds: 'M129 299Q166 300 208 318M240 212Q261 196 283 194M264 214Q279 202 298 201M326 301Q370 345 416 364',
    volume: wash('hollow',115,177,32,91,.42,21) + wash('ridge',217,75,73,172,.44,-9) +
      wash('hollow',203,166,128,24,.5,2) + wash('warmth',92,244,60,49,.36) +
      wash('ridge',150,247,66,32,.36,13) + wash('hollow',232,220,59,26,.25,-28) +
      wash('hollow',251,333,178,39,.47,31) + wash('ridge',306,286,124,52,.49,42) +
      wash('hollow',346,340,99,15,.19,38) + wash('ridge',375,351,77,14,.44,38) +
      wash('warmth',383,410,48,47,.44) + wash('hollow',412,390,21,72,.53,26),
  },
  highPump: {
    outline: 'M90 -7C102 53 99 94 83 138Q85 156 76 178C62 221 82 241 122 242C200 255 275 352 329 414Q374 451 451 424L470 402C425 364 375 328 334 269C292 208 253 157 241 111Q229 61 241 -7Z',
    shadow: 'M108 15C134 85 91 133 105 167Q110 182 77 209Q99 184 89 163Z M77 205C86 234 126 218 149 234Q243 258 322 405L306 437L73 238Z',
    light: 'M203 47C188 133 221 177 259 221Q207 149 213 115Z M272 251Q312 331 375 354Q309 304 272 251Z',
    folds: 'M204 151Q221 191 246 217M144 188Q175 197 186 214M230 248Q260 305 305 335',
    volume: wash('hollow',155,226,81,29,.29,32) + wash('ridge',206,78,53,111,.32) +
      wash('ridge',297,246,114,36,.45,49),
  },
  low: {
    outline: 'M94 -8C111 86 123 154 106 225C107 251 96 274 85 300Q59 364 109 372C155 380 188 352 277 395Q365 444 464 426L460 397C415 379 370 339 330 309Q271 270 250 227C234 185 242 84 266 -8Z',
    shadow: 'M112 13Q150 149 120 235Q112 284 89 308Q147 256 142 157Z M79 329C90 384 144 343 203 359L280 391L242 426L77 376Z',
    light: 'M220 89Q197 195 239 258Q224 221 224 184Z M252 275Q282 315 362 348Q308 318 252 275Z',
    folds: 'M108 291Q120 289 126 280M212 251Q219 267 238 278M178 296Q215 310 241 337M218 278Q260 321 315 340',
    volume: wash('hollow',122,280,18,64,.23,19) + wash('ridge',214,207,38,112,.36,-8) +
      wash('warmth',97,340,50,41,.35) + wash('hollow',168,367,94,21,.29,9),
  },
  level: {
    outline: 'M80 -8C106 106 128 204 105 295C105 335 79 357 80 389Q79 442 128 436C185 432 202 412 268 429Q366 454 473 430L462 407C385 386 338 374 294 352C264 336 238 311 236 282C228 190 248 99 264 -8Z',
    shadow: 'M110 54Q149 222 112 312L89 370Q130 329 136 250Q156 174 110 54Z M78 389C100 458 139 405 187 410L250 421L239 458L68 455Z',
    light: 'M230 112Q194 243 228 309Q214 243 230 112Z M244 328Q265 358 351 377Q288 356 244 328Z',
    folds: 'M103 358Q112 357 125 348M208 306Q217 324 234 331M189 350Q223 369 244 373M262 358Q285 372 311 378',
    volume: wash('hollow',128,366,24,70,.22,-28) + wash('ridge',207,255,46,134,.35,3) +
      wash('warmth',104,407,46,44,.39) + wash('hollow',207,410,91,27,.31,4),
  },
}

const quarter: Record<Profile, Projection> = {
  highSandal: {
    outline: 'M88 -8C100 39 108 64 115 96Q116 120 101 143C81 173 76 210 100 229' +
      'C126 253 158 259 181 286C226 339 242 403 286 421' + forefootEdge('quarter') +
      'C367 304 346 251 324 222Q287 165 263 76L236 -8Z',
    shadow: 'M87 185C110 263 169 223 226 318Q255 373 308 402L331 451L232 411L117 273Z',
    light: 'M261 121C273 173 326 238 340 277Q328 228 303 193Z',
    folds: 'M223 131Q246 110 270 106M243 132Q255 121 275 117M231 185Q244 203 252 227M326 251Q338 302 375 333',
    volume: wash('hollow',110,161,37,98,.38,12) + wash('hollow',194,104,114,30,.56,-11) +
      wash('warmth',116,201,36,50,.42) + wash('ridge',193,42,73,146,.43,-19) +
      wash('ridge',167,205,52,24,.36) + wash('hollow',236,181,62,38,.24,-28) +
      wash('hollow',229,320,147,39,.38,52) + wash('ridge',293,252,113,49,.52,54) +
      wash('hollow',277,303,89,17,.2,52) + wash('ridge',310,314,98,17,.48,51) +
      wash('warmth',271,380,40,64,.5,-18) + wash('hollow',350,382,120,24,.53,-39),
  },
  highPump: {
    outline: 'M79 -5Q92 38 87 92C77 146 109 177 149 208C210 251 238 374 301 412Q354 434 423 411L428 324C360 267 316 231 270 162Q205 68 236 -5Z',
    shadow: 'M99 7C122 68 91 137 157 170Q217 208 237 292Q218 256 163 215L75 142Z',
    light: 'M205 32C204 122 292 218 353 259Q302 215 243 125Z M179 142Q206 152 226 193Z',
    folds: 'M113 141Q132 147 144 140M173 145Q197 172 226 211M204 152Q240 206 295 259M237 235Q251 273 281 301',
  },
  low: {
    outline: 'M84 -8C104 89 106 124 94 197Q96 218 88 240C73 301 111 295 148 301C190 308 235 328 287 371Q344 422 464 358C389 307 337 276 277 218C234 177 228 105 250 -8Z',
    shadow: 'M115 32C139 163 86 230 125 270Q141 283 169 284Q230 293 267 343L167 315L80 300Z',
    light: 'M214 49C194 151 234 210 297 245Q240 191 229 144Z M301 253Q337 292 379 304Z',
    folds: 'M113 235Q132 241 149 233M202 190Q232 231 273 262M243 214Q292 268 335 280M210 242Q237 272 270 291',
  },
  level: {
    outline: 'M65 -8Q109 174 98 285C98 322 83 357 86 389Q90 442 154 434C197 429 226 418 284 444Q358 475 459 395Q386 352 308 327C264 313 236 285 235 247Q227 129 253 -8Z',
    shadow: 'M95 77C130 247 100 332 100 378Q103 430 163 411Q217 404 253 428L157 455L72 445Z',
    light: 'M226 94Q190 213 224 284Q210 197 226 94Z M242 318Q280 350 358 363Q292 342 242 318Z',
    folds: 'M114 362Q130 368 150 359M200 298Q230 328 273 342M235 344Q265 365 309 371M201 353L231 366',
  },
}

function oblique(profile: Profile, view: 'side' | 'quarter') {
  const lateral = view === 'side'
  const shape = (lateral ? side : quarter)[profile]
  const last = lasts[profile]
  const toes = profile === 'highSandal' ? (lateral ? sideDetail() : forefootDetail('quarter')) : ''
  const body = model(shape.outline, shade(shape.shadow,.095) + glint(shape.light,.16) + (shape.volume ?? '') +
    ankle(lateral ? last.sideBone : last.quarterBone) + tendon(shape.folds,.17) + toes)
  // Keep the leg fade at the top of the frame after lifting the flat study.
  if (!lateral && profile === 'level') {
    return group('translate(0 28)',leg(group('translate(0 -28)',body)))
  }
  return leg(body)
}

// The forward shin covers the back edge of the shoe only above the opening.
// Its small overlay must never repeat the nails, the ankle band or the forefoot.
const shin = 'M210 -65C220 11 224 48 220 94'
const medial = 'C345 48 350 14 359 -65Z'
const shinLight = 'M306 -5Q302 28 307 86Q311 37 329 -7Z'

function plan(profile: Profile, shinOnly = false) {
  const y = lasts[profile].throat
  const outer = 'Q216 111 225 ' + y + 'C230 194 208 240 205 295'
  const inner = 'C366 239 326 205 336 ' + y + 'Q343 119 342 94'
  const front = profile === 'highSandal'
    ? 'Q203 323 205 348' + forefootEdge('top') + 'Q387 317 376 286'
    : 'Q207 363 263 381Q316 409 365 367Q385 333 376 286'
  const foot = shin + outer + front + inner + medial
  const tendons = group('translate(0 ' + (y-152) + ')',
    tendon('M229 126Q233 137 244 139M262 135Q280 144 303 135M317 123Q309 132 304 133M268 186Q261 219 247 263M285 214Q282 250 285 280M303 177C313 211 331 255 344 284',.24) +
    glint('M269 147Q267 194 246 257Q271 214 269 147Z M296 159C298 205 322 259 345 292Q318 230 296 159Z',.27))
  const details = wash('hollow',237,169,35,110,.32,12) +
    wash('hollow',346,206,31,126,.3,-15) + wash('ridge',284,225,50,125,.4,-6) +
    wash('ridge',319,234,14,86,.32,-21) + wash('hollow',295,161,63,24,.2) +
    glint(shinLight,.16) +
    shade('M221 64Q248 152 234 210C221 263 216 303 225 351L196 348Z M335 137Q328 231 372 276Q328 213 352 139Z',.065) +
    glint('M243 52Q258 146 240 200Q264 157 260 80Z',.24) + tendons +
    (profile === 'highSandal' && !shinOnly ? forefootDetail('top') : '')
  return '<g mask="url(#legTop)">' + model(foot,details) + '</g>'
}

export function topShin(art: Drawing) {
  return clip('ankle', 'M150 -60H430V94H150Z', plan(art.parts.profile,true))
}

function rear(profile: Profile) {
  const y = lasts[profile].seat
  // Medial ankle (left here) above the lateral one. The tendon narrows
  // before the heel pad broadens and flattens into the seat.
  const legShape = 'M213 -8C221 ' + (y-248) + ' 233 ' + (y-204) + ' 236 ' + (y-149) +
    'C237 ' + (y-124) + ' 229 ' + (y-122) + ' 233 ' + (y-102) +
    'C238 ' + (y-82) + ' 222 ' + (y-51) + ' 235 ' + (y-25) +
    'Q247 ' + (y+2) + ' 294 ' + y + 'Q351 ' + (y+3) + ' 365 ' + (y-27) +
    'C376 ' + (y-57) + ' 355 ' + (y-66) + ' 367 ' + (y-95) +
    'C375 ' + (y-115) + ' 361 ' + (y-123) + ' 362 ' + (y-153) +
    'C365 ' + (y-202) + ' 379 ' + (y-253) + ' 384 -8Z'
  return leg(model(legShape, group('translate(0 ' + y + ')',
    wash('hollow',253,-175,30,170,.32,-6) + wash('hollow',340,-166,38,173,.32,6) +
    wash('ridge',294,-163,35,166,.37) + wash('hollow',293,-75,65,33,.29) +
    wash('ridge',247,-117,21,27,.49) + wash('ridge',356,-103,18,25,.52) +
    wash('warmth',298,-34,87,55,.53) + wash('ridge',291,-43,57,37,.52) +
    wash('hollow',298,1,85,23,.52) +
    tendon('M239 -107Q240 -96 252 -93M351 -78Q362 -80 365 -94M277 -152Q270 -97 282 -74M317 -146Q310 -98 317 -76',.19))))
}

export function drawFoot({ parts }: Drawing, view: View) {
  if (view === 'top') return plan(parts.profile)
  if (view === 'rear') return rear(parts.profile)
  return oblique(parts.profile,view)
}
