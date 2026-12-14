import { describe, expect, it } from 'vitest'
import {
  combine,
  combineShared,
  density,
  erf,
  fit,
  fitAll,
  fromPoint,
  fromRange,
  mean,
  normalCdf,
  normalPdf,
  populationAverage,
  relativeToPopulation,
  sampleSd,
  sdFromMeanAbsoluteError,
  sharedSd,
} from '.'

/** The area under f from a to b, by the midpoint rule. */
const integrate = (f: (x: number) => number, a: number, b: number, n = 20000) => {
  const h = (b - a) / n
  let s = 0
  for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * h)
  return s * h
}

describe('erf', () => {
  it('matches known values within the stated 1.5e-7', () => {
    const known: [number, number][] = [
      [0.1, 0.1124629160],
      [0.5, 0.5204998778],
      [1, 0.8427007929],
      [1.5, 0.9661051465],
      [2, 0.9953222650],
      [3, 0.9999779095],
    ]
    for (const [x, want] of known) expect(Math.abs(erf(x) - want)).toBeLessThan(1.5e-7)
  })

  it('is 0 at 0, odd, and tends to ±1', () => {
    expect(Math.abs(erf(0))).toBeLessThan(1e-8)
    for (const x of [0.2, 0.7, 1.3, 2.5]) expect(erf(-x)).toBe(-erf(x))
    expect(erf(10)).toBeCloseTo(1, 12)
    expect(erf(-10)).toBeCloseTo(-1, 12)
  })

  it('never decreases', () => {
    let last = -Infinity
    for (let x = -4; x <= 4; x += 0.01) {
      const y = erf(x)
      expect(y).toBeGreaterThanOrEqual(last)
      last = y
    }
  })
})

describe('normal curve', () => {
  it('cdf is a half at the mean, symmetric about it, and between 0 and 1', () => {
    expect(normalCdf(179, 179, 6.5)).toBeCloseTo(0.5, 8)
    for (const k of [1, 5, 12]) expect(normalCdf(179 + k, 179, 6.5) + normalCdf(179 - k, 179, 6.5)).toBeCloseTo(1, 8)
    for (const x of [-100, 0, 179, 400]) {
      expect(normalCdf(x, 179, 6.5)).toBeGreaterThanOrEqual(0)
      expect(normalCdf(x, 179, 6.5)).toBeLessThanOrEqual(1)
    }
  })

  it('cdf rises at the rate of the pdf', () => {
    const h = 1e-3
    for (const x of [170, 179, 185, 195]) expect((normalCdf(x + h, 179, 6.5) - normalCdf(x - h, 179, 6.5)) / (2 * h)).toBeCloseTo(normalPdf(x, 179, 6.5), 5)
  })

  it('cdf gives the area under the pdf', () => {
    expect(integrate((x) => normalPdf(x, 179, 6.5), 170, 190)).toBeCloseTo(normalCdf(190, 179, 6.5) - normalCdf(170, 179, 6.5), 6)
  })

  it('pdf scales with the SD: twice as wide is half as tall', () => {
    expect(normalPdf(0, 0, 2)).toBeCloseTo(normalPdf(0, 0, 1) / 2, 12)
    expect(normalPdf(4, 0, 2)).toBeCloseTo(normalPdf(2, 0, 1) / 2, 12)
  })

  it('about 68% and 95% lie within one and two SDs', () => {
    expect(normalCdf(1, 0, 1) - normalCdf(-1, 0, 1)).toBeCloseTo(0.6827, 4)
    expect(normalCdf(2, 0, 1) - normalCdf(-2, 0, 1)).toBeCloseTo(0.9545, 4)
  })

  it('the SD from an average miss gives back that average miss', () => {
    const sd = sdFromMeanAbsoluteError(4.78)
    expect(integrate((x) => Math.abs(x) * normalPdf(x, 0, sd), -60, 60)).toBeCloseTo(4.78, 6)
    expect(sdFromMeanAbsoluteError(0)).toBe(0)
  })
})

describe('estimates', () => {
  it('a range does not care which end comes first', () => {
    expect(fromRange(45, 35, 6)).toEqual(fromRange(35, 45, 6))
  })

  it('fit is the density scaled so the centre is 1, and symmetric', () => {
    const e = fromPoint(40, 6)
    for (const x of [28, 37, 40, 51]) expect(fit(e, x)).toBeCloseTo(density(e, x) * 6 * Math.sqrt(2 * Math.PI), 12)
    expect(fit(e, 34)).toBeCloseTo(fit(e, 46), 12)
    expect(fit(e, 40 + 2 * 6)).toBeCloseTo(Math.exp(-2), 12)
  })

  it('combining one estimate gives it back', () => {
    const c = combine([fromPoint(40, 6)])
    expect(c.centre).toBeCloseTo(40, 12)
    expect(c.sd).toBeCloseTo(6, 12)
  })

  it('combining weights each estimate by 1/SD²', () => {
    const c = combine([fromPoint(30, 2), fromPoint(40, 6)])
    expect(c.centre).toBeCloseTo((30 / 4 + 40 / 36) / (1 / 4 + 1 / 36), 12)
    expect(c.sd).toBeCloseTo(1 / Math.sqrt(1 / 4 + 1 / 36), 12)
    // Narrower than the surest one alone.
    expect(c.sd).toBeLessThan(2)
  })

  it('combining does not depend on the order', () => {
    const es = [fromPoint(30, 2), fromPoint(40, 6), fromRange(35, 45, 4)]
    const a = combine(es)
    const b = combine([...es].reverse())
    expect(a.centre).toBeCloseTo(b.centre, 12)
    expect(a.sd).toBeCloseTo(b.sd, 12)
  })

  it('combining all at once is the same as combining in two goes', () => {
    const es = [fromPoint(30, 2), fromPoint(40, 6), fromPoint(37, 3), fromPoint(45, 5)]
    const once = combine(es)
    const twice = combine([combine(es.slice(0, 2)), combine(es.slice(2))])
    expect(twice.centre).toBeCloseTo(once.centre, 12)
    expect(twice.sd).toBeCloseTo(once.sd, 12)
  })

  it('fitAll is 1 with no estimates, and the fit itself with one', () => {
    expect(fitAll([], 40)).toBe(1)
    expect(fitAll([fromPoint(40, 6)], 46)).toBe(fit(fromPoint(40, 6), 46))
  })

  it('fitAll peaks at the combined centre', () => {
    const es = [fromPoint(30, 2), fromPoint(40, 6)]
    const c = combine(es).centre
    expect(fitAll(es, c)).toBeGreaterThan(fitAll(es, c - 0.1))
    expect(fitAll(es, c)).toBeGreaterThan(fitAll(es, c + 0.1))
  })
})

describe('shared error', () => {
  it('splits the total so shared² + own² = total²', () => {
    const shared = sharedSd(10, 6)
    expect(shared).toBeCloseTo(8, 12)
    expect(shared ** 2 + 6 ** 2).toBeCloseTo(10 ** 2, 10)
  })

  it('is 0 when the own error is the whole error', () => {
    expect(sharedSd(6, 6)).toBe(0)
  })

  it('keeps the centre of independent estimates, and only widens the SD', () => {
    const es = [fromPoint(30, 3), fromPoint(40, 6)]
    const c = combineShared(es, 4)
    expect(c.centre).toBe(combine(es).centre)
    expect(c.sd).toBeCloseTo(Math.sqrt(16 + combine(es).sd ** 2), 12)
  })

  it('one estimate with a shared error is as unsure as its total error', () => {
    expect(combineShared([fromPoint(40, 3)], 4).sd).toBeCloseTo(5, 12)
  })
})

describe('population', () => {
  it('the average of a constant is that constant', () => {
    expect(populationAverage([3, 7, 1, 9], () => 2.5)).toBe(2.5)
  })

  it('takes each one-year band at its middle', () => {
    const seen: number[] = []
    populationAverage([1, 1, 1], (a) => (seen.push(a), 0))
    expect(seen).toEqual([0.5, 1.5, 2.5])
  })

  it('ignores bands with nobody in them', () => {
    expect(populationAverage([0, 0, 4, 0], (a) => a)).toBe(2.5)
  })

  it('is NaN for an empty table', () => {
    expect(populationAverage([], (a) => a)).toBeNaN()
    expect(populationAverage([0, 0], (a) => a)).toBeNaN()
  })

  it('is linear in f', () => {
    const counts = [5, 10, 20, 10, 5]
    const f = (a: number) => a * a
    const g = (a: number) => Math.sqrt(a)
    expect(populationAverage(counts, (a) => 2 * f(a) + 3 * g(a))).toBeCloseTo(2 * populationAverage(counts, f) + 3 * populationAverage(counts, g), 12)
  })

  it('relative to the population is 1 for a flat f, and above 1 where f is above its average', () => {
    const counts = [5, 10, 20, 10, 5]
    expect(relativeToPopulation(counts, () => 0.3, 2)).toBe(1)
    const f = (a: number) => fit(fromPoint(2.5, 1), a)
    expect(relativeToPopulation(counts, f, 2.5)).toBeGreaterThan(1)
    expect(relativeToPopulation(counts, f, 0)).toBeLessThan(1)
  })
})

describe('stats', () => {
  it('mean of one number is that number; of none, NaN', () => {
    expect(mean([7])).toBe(7)
    expect(mean([])).toBeNaN()
  })

  it('sample SD uses n − 1, is 0 for equal numbers and for none, and ignores shifts', () => {
    expect(sampleSd([1, 2, 3, 4])).toBeCloseTo(Math.sqrt(5 / 3), 12)
    expect(sampleSd([5, 5, 5])).toBe(0)
    expect(sampleSd([])).toBe(0)
    expect(sampleSd([101, 102, 103, 104])).toBeCloseTo(sampleSd([1, 2, 3, 4]), 12)
    expect(sampleSd([2, 4, 6, 8])).toBeCloseTo(2 * sampleSd([1, 2, 3, 4]), 12)
  })
})

describe('random checks', () => {
  /** Seeded, so a failure can be found again. */
  const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const r = random(1986)
  const estimates = () => Array.from({ length: 1 + Math.floor(r() * 5) }, () => fromPoint(20 + r() * 50, 1 + r() * 10))

  it('fitAll is the combined curve up to a constant, for any set of estimates', () => {
    for (let n = 0; n < 100; n++) {
      const es = estimates()
      const c = combine(es)
      // Compare at points near the combined centre, where neither side underflows.
      const ratio = (x: number) => fitAll(es, x) / fit(c, x)
      const k = ratio(c.centre)
      for (const dx of [-1, -0.5, 0.5, 1]) expect(ratio(c.centre + dx * c.sd) / k).toBeCloseTo(1, 9)
    }
  })

  it('the combined centre lies between the lowest and the highest estimate', () => {
    for (let n = 0; n < 100; n++) {
      const es = estimates()
      const c = combine(es)
      expect(c.centre).toBeGreaterThanOrEqual(Math.min(...es.map((e) => e.centre)) - 1e-9)
      expect(c.centre).toBeLessThanOrEqual(Math.max(...es.map((e) => e.centre)) + 1e-9)
      expect(c.sd).toBeLessThanOrEqual(Math.min(...es.map((e) => e.sd)) + 1e-12)
    }
  })

  it('a shared error never makes estimates surer than the shared error or than independent ones', () => {
    for (let n = 0; n < 100; n++) {
      const es = estimates()
      const shared = r() * 5
      const c = combineShared(es, shared)
      expect(c.sd).toBeGreaterThanOrEqual(shared)
      expect(c.sd).toBeGreaterThanOrEqual(combine(es).sd)
    }
  })

  it('cdf never decreases and pdf is never negative', () => {
    for (let n = 0; n < 100; n++) {
      const [mu, sd, x] = [r() * 200, 0.5 + r() * 20, r() * 200]
      expect(normalCdf(x + r(), mu, sd)).toBeGreaterThanOrEqual(normalCdf(x, mu, sd))
      expect(normalPdf(x, mu, sd)).toBeGreaterThanOrEqual(0)
    }
  })

  it('the sample SD is never negative and the mean lies within the numbers', () => {
    for (let n = 0; n < 100; n++) {
      const xs = Array.from({ length: 1 + Math.floor(r() * 10) }, () => r() * 100 - 50)
      expect(sampleSd(xs)).toBeGreaterThanOrEqual(0)
      expect(mean(xs)).toBeGreaterThanOrEqual(Math.min(...xs) - 1e-9)
      expect(mean(xs)).toBeLessThanOrEqual(Math.max(...xs) + 1e-9)
    }
  })
})
