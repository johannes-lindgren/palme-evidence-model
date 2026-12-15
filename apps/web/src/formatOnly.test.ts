import { describe, expect, it } from 'vitest'

/**
 * Every number a reader sees is written by @repo/format, to its one precision. Code elsewhere that rounds or
 * writes a number itself (toFixed, toPrecision, toLocaleString, Intl.NumberFormat, toExponential) fails here.
 */
const sources = import.meta.glob<string>(
  ['./**/*.{ts,tsx}', '../../../packages/*/src/**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}', '!../../../packages/*/src/**/*.test.{ts,tsx}', '!../../../packages/format/src/**'],
  { query: '?raw', import: 'default', eager: true },
)
const WRITES_A_NUMBER = /\.(toFixed|toPrecision|toLocaleString|toExponential)\(|Intl\.NumberFormat/

describe('numbers are written only by @repo/format', () => {
  it('finds the code to check, the other packages too', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50)
    expect(Object.keys(sources).some((f) => f.includes('packages/calc/'))).toBe(true)
  })

  it('has no number formatting anywhere else', () => {
    const found = Object.entries(sources).flatMap(([f, text]) =>
      text.split('\n').flatMap((line, i) => (WRITES_A_NUMBER.test(line) ? [`${f}:${i + 1}: ${line.trim()}`] : [])),
    )
    expect(found).toEqual([])
  })
})