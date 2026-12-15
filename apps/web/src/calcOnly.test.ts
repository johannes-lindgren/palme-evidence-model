import { describe, expect, it } from 'vitest'

/**
 * Every number of the model is worked out by @repo/calc, from the model's calculations. Code in the app that does
 * arithmetic on the parameter values itself, or any maths in the model's own files, fails here. Drawing a chart
 * (positions, scales) is not the model, so the views may still do geometry; they may not do arithmetic on values.
 */
const sources = import.meta.glob<string>(['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}', '!./**/*.test-helpers.ts'], { query: '?raw', import: 'default', eager: true })

/** Arithmetic on a parameter value: v.x * …, values[id] / …, … - v.x and the like. */
const VALUE = String.raw`\b(?:v|vals?|values|input)(?:\.[a-z_]\w*|\[[^\]]+\])`
const ON_VALUES = new RegExp(String.raw`${VALUE}\s*(?:[*/+-]|\*\*)\s*[\w(.]|[\w)]\s*(?:[*/+-]|\*\*)\s*${VALUE}`)
/** Any maths in the model's own files: they only describe calculations. */
const MATHS = /\bMath\.(?!PI\b)\w+\(/

const lines = (pick: (file: string) => boolean, bad: RegExp) =>
  Object.entries(sources)
    .filter(([f]) => pick(f))
    .flatMap(([f, text]) => text.split('\n').flatMap((line, i) => (bad.test(line) && !line.trim().startsWith('*') && !line.trim().startsWith('//') ? [`${f}:${i + 1}: ${line.trim()}`] : [])))

describe('the model is worked out only by @repo/calc', () => {
  it('finds the code to check', () => {
    expect(Object.keys(sources).some((f) => f.startsWith('./model/'))).toBe(true)
    expect(Object.keys(sources).some((f) => f.startsWith('./components/'))).toBe(true)
  })

  it('no arithmetic on parameter values anywhere in the app', () => {
    expect(lines(() => true, ON_VALUES)).toEqual([])
  })

  it('no maths in the model’s own files: they describe calculations, @repo/calc works them out', () => {
    // The saved scenarios' numbering is bookkeeping, not the model.
    expect(lines((f) => f.startsWith('./model/') && f !== './model/scenarioStore.ts', MATHS)).toEqual([])
  })

  it('the checks catch what they should', () => {
    expect(ON_VALUES.test('const pool = v.people_within_reach * v.share_men')).toBe(true)
    expect(ON_VALUES.test('return 1 - values[id]')).toBe(true)
    expect(ON_VALUES.test('const x = values[id]')).toBe(false)
    expect(MATHS.test('Math.max(a, b)')).toBe(true)
    expect(MATHS.test('Math.PI')).toBe(false)
  })
})
