import { describe, expect, it } from 'vitest'
import { betaCdf, betaMean, betaQuantile, lnGamma } from './beta'

describe('beta distribution', () => {
  it('mean is a / (a + b)', () => {
    expect(betaMean(2, 8)).toBeCloseTo(0.2, 12)
    expect(betaMean(1, 1)).toBeCloseTo(0.5, 12)
  })

  it('lnGamma matches factorials and Γ(½) = √π', () => {
    expect(lnGamma(1)).toBeCloseTo(0, 12)
    expect(lnGamma(5)).toBeCloseTo(Math.log(24), 12)
    expect(lnGamma(0.5)).toBeCloseTo(Math.log(Math.sqrt(Math.PI)), 12)
    expect(lnGamma(0.25)).toBeCloseTo(Math.log(3.625609908221908), 12)
  })

  it('cdf is the uniform for Beta(1, 1) and has closed forms elsewhere', () => {
    expect(betaCdf(0.3, 1, 1)).toBeCloseTo(0.3, 12)
    // Beta(2, 1): x²; Beta(1, 3): 1 − (1 − x)³.
    expect(betaCdf(0.6, 2, 1)).toBeCloseTo(0.36, 12)
    expect(betaCdf(0.2, 1, 3)).toBeCloseTo(1 - 0.8 ** 3, 12)
    // Beta(2, 8): 1 − (1 − x)⁹ − 9x(1 − x)⁸, on both sides of the switch point.
    const b28 = (x: number) => 1 - (1 - x) ** 9 - 9 * x * (1 - x) ** 8
    expect(betaCdf(0.1, 2, 8)).toBeCloseTo(b28(0.1), 12)
    expect(betaCdf(0.5, 2, 8)).toBeCloseTo(b28(0.5), 12)
  })

  it('cdf is 0 and 1 at and beyond the ends', () => {
    expect(betaCdf(0, 2, 3)).toBe(0)
    expect(betaCdf(-1, 2, 3)).toBe(0)
    expect(betaCdf(1, 2, 3)).toBe(1)
    expect(betaCdf(2, 2, 3)).toBe(1)
  })

  it('quantile inverts the cdf', () => {
    expect(betaQuantile(0.5, 1, 1)).toBeCloseTo(0.5, 12)
    for (const p of [0.05, 0.5, 0.95]) expect(betaCdf(betaQuantile(p, 3, 40), 3, 40)).toBeCloseTo(p, 10)
  })

  it('quantile is 0 and 1 at the ends', () => {
    expect(betaQuantile(0, 2, 8)).toBe(0)
    expect(betaQuantile(1, 2, 8)).toBe(1)
  })
})
