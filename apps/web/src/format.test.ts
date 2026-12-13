import { describe, expect, it } from 'vitest'
import { factor, frac, makeFormat, num, parseNumber } from './format'

describe('frac', () => {
  it('writes small probabilities as 1/N with two significant figures', () => {
    expect(frac(1 / 3600)).toBe('1/3,600')
    expect(frac(1.54e-5)).toBe('1/65,000')
  })
  it('writes larger probabilities as decimals', () => {
    expect(frac(1)).toBe('1')
    expect(frac(0.25)).toBe('0.25')
  })
})

describe('factor', () => {
  it('multiplies above 1 and divides below 1', () => {
    expect(factor(64500)).toBe('×65,000')
    expect(factor(1.41)).toBe('×1.4')
    expect(factor(1 / 19)).toBe('÷19')
  })
})

describe('chance', () => {
  const en = makeFormat('en')
  it('writes small chances as 1 in N and others as a percentage', () => {
    expect(en.chance(1 / 3600)).toBe('1 in 3,600')
    expect(en.chance(0.4343)).toBe('43%')
    expect(en.chance(0.0105)).toBe('1.1%')
    expect(en.chance(0.9999999)).toBe('> 99.99%')
    expect(en.chance(0)).toBe('0%')
    expect(makeFormat('sv').chance(1 / 3600)).toBe('1 på 3 600')
  })
})

describe('Swedish formats', () => {
  const sv = makeFormat('sv')
  it('uses a decimal comma, space-grouped thousands and a spaced percent sign', () => {
    expect(sv.pct(0.9618)).toBe('96,18 %')
    expect(sv.frac(1 / 3600)).toBe('1/3 600')
    expect(sv.factor(1.41)).toBe('×1,4')
    expect(sv.value(0.01)).toBe('0,01')
  })
  it('parses a decimal comma and grouped digits', () => {
    expect(parseNumber('0,01')).toBe(0.01)
    expect(parseNumber('550 000')).toBe(550000)
    expect(parseNumber('abc')).toBeNull()
    expect(parseNumber('')).toBeNull()
  })
})

describe('num', () => {
  it('writes small and large numbers in scientific notation', () => {
    expect(num(0.00314)).toBe('3.14 × 10⁻³')
    expect(num(1.96e-8)).toBe('1.96 × 10⁻⁸')
    expect(num(0.009999)).toBe('1 × 10⁻²')
    expect(num(123456)).toBe('1.23 × 10⁵')
    expect(num(0.25)).toBe('0.25')
    expect(num(1234)).toBe('1230')
    expect(makeFormat('sv').num(0.00314)).toBe('3,14 × 10⁻³')
  })
})
