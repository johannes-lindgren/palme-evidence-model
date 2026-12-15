import { describe, expect, it } from 'vitest'
import { valuesOf } from './bayes'
import { numbersOf } from './numbers.test-helpers'
import { handoverModel as m } from './handover'

/**
 * Evidence switched off two at a time, every pair. Bayes' rule by hand, in plain code: each case's starting
 * probability times the factors of the evidence still on (as the model works them out with everything on), divided
 * by the sum. The model must give the same, whichever pair is off.
 */

const v = valuesOf(m)
const all = numbersOf(m, v)
const counted = m.counted
const hyps = Object.keys(all.prior)

/** The posterior by hand, with `off` switched off. */
function byHand(off: Set<string>): Record<string, number> {
  const weight = Object.fromEntries(
    hyps.map((h) => [h, all.items.filter((i) => !off.has(i.id)).reduce((w, i) => w * i.likelihood[h], all.prior[h])]),
  )
  const total = Object.values(weight).reduce((a, b) => a + b, 0)
  return Object.fromEntries(hyps.map((h) => [h, weight[h] / total]))
}

const pairs = counted.flatMap((a, n) => counted.slice(n + 1).map((b) => [a, b] as const))

describe('two pieces of evidence off at once', () => {
  it('has pairs to check', () => expect(pairs.length).toBeGreaterThan(2))

  it.each(pairs)('%s and %s off: the model’s posterior equals Bayes’ rule by hand', (a, b) => {
    const off = new Set([a, b])
    const got = numbersOf(m, v, new Set(counted.filter((id) => !off.has(id))))
    const want = byHand(off)
    for (const h of hyps) expect(got.posterior[h], h).toBeCloseTo(want[h], 12)
  })

  it('all of it off: the posterior is the starting probabilities', () => {
    const got = numbersOf(m, v, new Set())
    for (const h of hyps) expect(got.posterior[h], h).toBeCloseTo(all.prior[h] / Object.values(all.prior).reduce((x, y) => x + y, 0), 12)
  })
})
