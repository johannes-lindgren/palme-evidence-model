import { describe, expect, it } from 'vitest'
import { BREAK, brokenScale } from './scaleBreaks'

describe('broken log scale', () => {
  it('cuts a long empty stretch, keeping a whole step around each mark', () => {
    // 50%, bars between 79% and 99.9%, and two suspects near 1 in 100,000,000.
    const s = brokenScale([0, 0.58, 3, 2.37, 4, -7.63, -7.96], -8.5, 4.5)
    expect(s.parts).toEqual([
      [-8.5, -7],
      [-1, 4.5],
    ])
    expect(s.length).toBeCloseTo(1.5 + BREAK + 5.5)
    expect(s.breaks).toHaveLength(1)
    expect(s.shown(-4)).toBe(false)
    expect(Number.isNaN(s.at(-4))).toBe(true)
  })

  it('keeps each step the same length within a kept part', () => {
    const s = brokenScale([0, 3, -7.5], -8.5, 4.5)
    expect(s.at(2) - s.at(1)).toBeCloseTo(s.at(1) - s.at(0))
    expect(s.at(-8) - s.at(-8.5)).toBeCloseTo((s.at(1) - s.at(0)) / 2)
    expect(s.at(-8.5)).toBe(0)
    expect(s.at(4.5)).toBe(1)
  })

  it('cuts nothing when the marks are close together', () => {
    const s = brokenScale([0, 1, 2.5, -1.2], -2.5, 4.5)
    expect(s.parts).toEqual([[-2.5, 4.5]])
    expect(s.breaks).toEqual([])
  })
})
