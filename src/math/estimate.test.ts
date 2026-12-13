import { describe, expect, it } from 'vitest'
import { combine, combineShared, density, fit, fitAll, fromPoint, fromRange, mean, populationAverage, relativeToPopulation, sampleSd, sdFromMeanAbsoluteError, sharedSd } from '.'

describe('estimates', () => {
  it('a point is a normal curve around it', () => {
    const e = fromPoint(40, 6)
    expect(e).toEqual({ centre: 40, sd: 6 })
    expect(fit(e, 40)).toBe(1)
    expect(fit(e, 46)).toBeCloseTo(Math.exp(-0.5), 12)
  })

  it('a range is its middle, as uncertain as a point: the error already holds the uncertainty', () => {
    expect(fromRange(35, 45, 6)).toEqual(fromPoint(40, 6))
  })

  it('an average miss of 4.78 is an SD of about 6', () => {
    expect(sdFromMeanAbsoluteError(4.78)).toBeCloseTo(5.99, 2)
  })

  it('density has area 1', () => {
    const e = fromRange(30, 40, 6)
    let area = 0
    for (let x = 0; x < 80; x += 0.01) area += density(e, x) * 0.01
    expect(area).toBeCloseTo(1, 4)
  })

  it('combining two equal estimates halves the variance', () => {
    const c = combine([fromPoint(40, 6), fromPoint(40, 6)])
    expect(c.centre).toBeCloseTo(40, 12)
    expect(c.sd).toBeCloseTo(6 / Math.SQRT2, 12)
  })

  it('combining weights the surer estimate more', () => {
    const c = combine([fromPoint(30, 2), fromPoint(40, 6)])
    expect(c.centre).toBeGreaterThan(30)
    expect(c.centre).toBeLessThan(35)
  })

  it('fitAll is proportional to the combined curve', () => {
    const es = [fromRange(30, 40, 6), fromPoint(40, 6), fromRange(35, 45, 6)]
    const c = combine(es)
    const ratio = (x: number) => fitAll(es, x) / fit(c, x)
    expect(ratio(20)).toBeCloseTo(ratio(50), 10)
  })
})

describe('population', () => {
  it('averages over the table, each band at its middle', () => {
    expect(populationAverage([1, 1], (a) => a)).toBe(1)
    expect(populationAverage([0, 3, 1], (a) => a)).toBeCloseTo((3 * 1.5 + 2.5) / 4, 12)
  })

  it('a given member averages 1', () => {
    const counts = [5, 10, 20, 10, 5]
    const f = (a: number) => fit(fromPoint(2, 1), a)
    const avg = counts.reduce((s, n, a) => s + n * relativeToPopulation(counts, f, a + 0.5), 0) / counts.reduce((s, n) => s + n, 0)
    expect(avg).toBeCloseTo(1, 12)
  })
})

describe('shared error', () => {
  it('splits a total error into shared and own', () => {
    expect(sharedSd(5, 3)).toBeCloseTo(4, 12)
    expect(sharedSd(2, 3)).toBe(0)
  })

  it('more estimates never get surer than the shared error', () => {
    const many = Array.from({ length: 1000 }, () => fromPoint(40, 2))
    expect(combineShared(many, 5).sd).toBeGreaterThan(5)
    expect(combineShared(many, 5).sd).toBeCloseTo(5, 2)
  })

  it('with no shared error it is the same as independent estimates', () => {
    const es = [fromPoint(35, 6), fromPoint(40, 6)]
    expect(combineShared(es, 0)).toEqual(combine(es))
  })
})

describe('stats', () => {
  it('mean and sample SD', () => {
    expect(mean([35, 40, 40])).toBeCloseTo(115 / 3, 12)
    expect(sampleSd([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3)
    expect(sampleSd([1])).toBe(0)
  })
})
