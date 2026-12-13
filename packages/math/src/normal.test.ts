import { describe, expect, it } from 'vitest'
import { normalCdf, normalPdf } from './normal'

describe('normal distribution', () => {
  it('pdf matches known values', () => {
    expect(normalPdf(0, 0, 1)).toBeCloseTo(0.3989423, 6)
    expect(normalPdf(1, 0, 1)).toBeCloseTo(0.2419707, 6)
    expect(normalPdf(185, 180, 5)).toBeCloseTo(0.2419707 / 5, 7)
  })

  it('cdf matches standard normal tables', () => {
    expect(normalCdf(0, 0, 1)).toBeCloseTo(0.5, 6)
    expect(normalCdf(1.96, 0, 1)).toBeCloseTo(0.9750021, 6)
    expect(normalCdf(-1, 0, 1)).toBeCloseTo(0.1586553, 6)
    expect(normalCdf(3, 0, 1)).toBeCloseTo(0.9986501, 6)
  })

  it('cdf gives the share of men between 180 and 185 cm', () => {
    // Handover §9 simple version: mean 179, SD 6.5 → about 26%.
    const share = normalCdf(185, 179, 6.5) - normalCdf(180, 179, 6.5)
    expect(share).toBeCloseTo(0.26, 2)
  })
})
