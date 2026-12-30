import chapters from '@/data/footwear/footwear-chapters.json'
import comparisonCopy from '@/data/footwear/footwear-comparisons.json'
import { footwearTerms, footwearTermById } from './footwear-glossary'
import type { View } from './footwear-contract'

// These codes organize the imported vocabulary and never enter the tag namespace.
const categories: readonly (readonly [string, string])[] = [
  [
    "G01",
    "Shoe family"
  ],
  [
    "G02",
    "Upper treatment"
  ],
  [
    "G03",
    "Back construction"
  ],
  [
    "G04",
    "Fastening"
  ],
  [
    "G05",
    "Toe outline"
  ],
  [
    "G06",
    "Toe opening"
  ],
  [
    "G07",
    "Heel form"
  ],
  [
    "G08",
    "Sole treatment"
  ],
  [
    "G09",
    "Construction"
  ],
  [
    "G10",
    "Boot style"
  ],
  [
    "G11",
    "Sole material"
  ],
  [
    "G12",
    "Entry system"
  ],
  [
    "G13",
    "Upper material"
  ],
  [
    "G14",
    "Dance footwear"
  ],
  [
    "G15",
    "Historical footwear"
  ],
  [
    "G16",
    "Editorial footwear"
  ],
  [
    "G17",
    "Flats · Toe variations"
  ],
  [
    "G18",
    "Flats · Fastening and cut variations"
  ],
  [
    "G19",
    "Flats · Materials and indoor use"
  ],
  [
    "G20",
    "Sandals · Strap arrangements"
  ],
  [
    "G21",
    "Sandals · Back configurations"
  ],
  [
    "G22",
    "Sandals · Sole and material combinations"
  ],
  [
    "G23",
    "Sandals · Sole and heel combinations"
  ],
  [
    "G24",
    "Mules & Slides · Core silhouettes"
  ],
  [
    "G25",
    "Mules & Slides · Heel and sole combinations"
  ],
  [
    "G26",
    "Slippers & House Shoes · Enclosed house silhouettes"
  ],
  [
    "G27",
    "Slippers & House Shoes · Opening and material variations"
  ],
  [
    "G28",
    "Mary Janes & Strapped Shoes · Traditional forms"
  ],
  [
    "G29",
    "Mary Janes & Strapped Shoes · Strap arrangements"
  ],
  [
    "G30",
    "Mary Janes & Strapped Shoes · Base and toe variations"
  ],
  [
    "G31",
    "Loafers · Slipper and moccasin forms"
  ],
  [
    "G32",
    "Loafers · Base and back variations"
  ],
  [
    "G33",
    "Loafers · Vamp details"
  ],
  [
    "G34",
    "Tailored Shoes · Heel and opening variations"
  ],
  [
    "G35",
    "Tailored Shoes · Upper details"
  ],
  [
    "G36",
    "Boots · Shaft heights"
  ],
  [
    "G37",
    "Boots · Heel and lift"
  ],
  [
    "G38",
    "Boots · Sole features"
  ],
  [
    "G39",
    "Pole Performance Heels · Core silhouettes"
  ],
  [
    "G40",
    "Pole Performance Heels · Styling examples"
  ],
  [
    "G41",
    "Historical & Traditional Footwear · Ancient Mediterranean"
  ],
  [
    "G42",
    "Historical & Traditional Footwear · Regional traditions"
  ],
  [
    "G43",
    "Fetish, Editorial & Extreme Footwear · Hardware and lacing"
  ],
  [
    "G44",
    "Fetish, Editorial & Extreme Footwear · Materials and themes"
  ]
]
const anatomy: readonly (readonly [string, string])[] = [
  [
    "A01",
    "shoe:upper"
  ],
  [
    "A02",
    "shoe:lining"
  ],
  [
    "A03",
    "shoe:vamp"
  ],
  [
    "A04",
    "shoe:quarters"
  ],
  [
    "A05",
    "shoe:topline"
  ],
  [
    "A06",
    "shoe:throat"
  ],
  [
    "A07",
    "shoe:heel-counter"
  ],
  [
    "A08",
    "shoe:structural-insole"
  ],
  [
    "A09",
    "shoe:sock-lining"
  ],
  [
    "A10",
    "shoe:outsole"
  ],
  [
    "A11",
    "shoe:midsole"
  ],
  [
    "A12",
    "shoe:shank"
  ],
  [
    "A13",
    "shoe:heel"
  ],
  [
    "A14",
    "shoe:heel-seat"
  ],
  [
    "A15",
    "shoe:heel-breast"
  ],
  [
    "A16",
    "shoe:heel-tip"
  ],
  [
    "A17",
    "shoe:platform"
  ],
  [
    "A18",
    "shoe:toe-box"
  ],
  [
    "A19",
    "shoe:toe-puff"
  ],
  [
    "A20",
    "shoe:instep"
  ],
  [
    "A21",
    "shoe:foot-arch"
  ],
  [
    "A22",
    "shoe:waist"
  ],
  [
    "A23",
    "shoe:rand"
  ],
  [
    "A24",
    "shoe:toe-spring"
  ],
  [
    "A25",
    "shoe:forepart"
  ],
  [
    "A26",
    "shoe:toe-post"
  ],
  [
    "A27",
    "shoe:apron-seam"
  ],
  [
    "A28",
    "shoe:boot-shaft"
  ],
  [
    "A29",
    "shoe:heel-to-forefoot-rise"
  ]
]

export const chapterNames = {
  families: 'Shoe families', toes: 'Toe shapes and openings', heels: 'Heel shapes and heights',
  straps: 'Straps and fastenings', uppers: 'Uppers and coverage', soles: 'Soles and platforms',
  backs: 'Back construction', boots: 'Boot shafts and styles',
} as const
export type ChapterKey = keyof typeof chapterNames
export const isChapterKey = (value: unknown): value is ChapterKey =>
  typeof value === 'string' && Object.hasOwn(chapterNames, value)

export const lessonLinks = {
  cutaway: { chapter: 'uppers', left: 'F01', right: 'F04', view: 'side', focal: 'shoe:dorsay', type: 'isolated' },
  connector: { chapter: 'straps', left: 'F02', right: 'F05', view: 'top', focal: 'shoe:t-strap', type: 'isolated' },
  retention: { chapter: 'backs', left: 'F03', right: 'F06', view: 'side', focal: 'shoe:mule', type: 'linked' },
  heelShape: { chapter: 'heels', left: 'F01', right: 'F07', view: 'rear', focal: 'shoe:block-heel', type: 'isolated' },
  rise: { chapter: 'heels', left: 'F03', right: 'F08', view: 'side', focal: 'shoe:flat-heel', type: 'linked' },
  saddle: { chapter: 'families', left: 'F08', right: 'F09', view: 'top', focal: 'shoe:penny-loafer', type: 'context' },
  outline: { chapter: 'toes', left: 'F01', right: 'F03', view: 'top', focal: 'shoe:almond-toe', type: 'context' },
} as const satisfies Record<string, { chapter: ChapterKey; left: string; right: string; view: View; focal: string; type: 'isolated' | 'linked' | 'context' }>
export type LessonKey = keyof typeof lessonLinks
export const isLessonKey = (value: unknown): value is LessonKey =>
  typeof value === 'string' && Object.hasOwn(lessonLinks, value)

const unitTerms = new Map<string, string[]>()
for (const [code, category] of categories) {
  unitTerms.set(code, footwearTerms.filter(term => term.category === category).map(term => term.id))
}
for (const [code, id] of anatomy) unitTerms.set(code, [id])
export const termsForUnit = (code: string): readonly string[] => unitTerms.get(code) ?? []
export const footwearChapters = chapters
export const footwearLessons = comparisonCopy
export const chapterFor = (key: ChapterKey) => chapters.find(chapter => chapter.key === key)
export const lessonFor = (key: LessonKey) => comparisonCopy.find(lesson => lesson.key === key)
export const chapterTerms = (key: ChapterKey) => [...new Set((chapterFor(key)?.units ?? []).flatMap(unit => [...termsForUnit(unit)]))]

// Fail visibly if a future vocabulary import changes the groups used by this atlas.
export function validateFootwearLearning() {
  const codes = chapters.flatMap(chapter => chapter.units)
  const terms = codes.flatMap(code => [...termsForUnit(code)])
  const unique = new Set(terms)
  if (codes.length !== 73 || new Set(codes).size !== 73 || unitTerms.size !== 73 ||
      codes.some(code => !unitTerms.has(code) || termsForUnit(code).length === 0) ||
      terms.length !== 233 || unique.size !== 233 || [...unique].some(id => !footwearTermById.has(id))) {
    throw new Error('Footwear chapter mapping does not match the glossary')
  }
  if (chapters.length !== 8 || chapters.some(chapter => !isChapterKey(chapter.key) ||
      chapter.start.length !== 3 || new Set(chapter.start).size !== 3 ||
      chapter.start.some(id => !chapterTerms(chapter.key as ChapterKey).includes(id)) ||
      chapter.next.length !== 2 || new Set(chapter.next).size !== 2 ||
      chapter.next.some(key => !isChapterKey(key) || key === chapter.key))) {
    throw new Error('Invalid footwear chapter links')
  }
  if (comparisonCopy.length !== 7 || new Set(comparisonCopy.map(lesson => lesson.key)).size !== 7 ||
      comparisonCopy.some(lesson => !isLessonKey(lesson.key) || !isLessonKey(lesson.related) ||
        lesson.key === lesson.related || !footwearTermById.has(lessonLinks[lesson.key].focal))) {
    throw new Error('Invalid footwear comparison links')
  }
}
