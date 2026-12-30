import { describe, expect, it } from 'vitest'
import { footwearTermById } from '../lib/footwear-glossary'
import { footwearPlates, plateFor } from '../lib/footwear-plates'
import {
  chapterTerms, footwearChapters, footwearLessons, isChapterKey, isLessonKey,
  lessonLinks, termsForUnit, validateFootwearLearning, type ChapterKey,
} from '../lib/footwear-learning'

describe('footwear learning', () => {
  it('covers every imported term once and keeps chapter links valid', () => {
    expect(() => validateFootwearLearning()).not.toThrow()
    const units = footwearChapters.flatMap(chapter => chapter.units)
    const terms = units.flatMap(unit => [...termsForUnit(unit)])
    expect(units).toHaveLength(73)
    expect(new Set(units).size).toBe(73)
    expect(terms).toHaveLength(233)
    expect(new Set(terms).size).toBe(233)
    expect(terms.every(id => footwearTermById.has(id))).toBe(true)
    for (const chapter of footwearChapters) {
      if (!isChapterKey(chapter.key)) throw new Error('Unknown chapter')
      expect(chapter.start).toHaveLength(3)
      expect(chapter.start.every(id => chapterTerms(chapter.key as ChapterKey).includes(id))).toBe(true)
      expect(chapter.next.every(key => isChapterKey(key) && key !== chapter.key)).toBe(true)
    }
  })

  it('joins all seven lessons to existing plates and focal terms', () => {
    expect(footwearLessons).toHaveLength(7)
    expect(footwearPlates).toHaveLength(9)
    for (const lesson of footwearLessons) {
      if (!isLessonKey(lesson.key)) throw new Error('Unknown lesson')
      const link = lessonLinks[lesson.key]
      expect(plateFor(link.left)).toBeDefined()
      expect(plateFor(link.right)?.terms).toContain(link.focal)
      expect(isChapterKey(link.chapter)).toBe(true)
      expect(isLessonKey(lesson.related) && lesson.related !== lesson.key).toBe(true)
      expect(lesson.weakView).not.toBe(link.view)
    }
  })
})
