import { describe, expect, it } from 'vitest'
import { evaluateGraph, graphExpr, graphSymbols, variablesOf, must } from '@repo/calc'
import { DEMO, demoGraph, demoProbabilities, type DemoWords } from './demo'

const w: DemoWords = {
  name: { a: 'A', b: 'B', others: 'everyone else' },
  one: 'one',
  allBut: 'all but',
  people: 'people',
  evidenceIf: (x) => `if ${x}`,
  someoneElse: 'someone else',
  start: (x) => `start ${x}`,
  evidence: (x) => `evidence ${x}`,
  weight: (x) => `weight ${x}`,
  others: 'others',
  othersNote: 'W',
  probability: (x) => `P ${x}`,
  bayes: 'Bayes',
}

describe('demo model', () => {
  it('works out each case by Bayes’ rule from the two demo inputs', () => {
    const p = 1 / DEMO.people
    const weights = { a: p * (1 / DEMO.gunShare), b: p * 1, others: (1 - 2 * p) * 1 }
    const total = weights.a + weights.b + weights.others
    const got = demoProbabilities(w)
    for (const k of ['a', 'b', 'others'] as const) expect(got[k]).toBeCloseTo(weights[k] / total, 12)
  })
  it('gives probabilities that add up to 1', () => {
    const got = demoProbabilities(w)
    expect(got.a + got.b + got.others).toBeCloseTo(1, 12)
  })
  it('follows its inputs', () => {
    const more = must(evaluateGraph(demoGraph('a', w, { ...DEMO, gunShare: 1 / 10 })))
    expect(more).toBeLessThan(demoProbabilities(w).a)
  })
  it('names p, F and W in Bayes’ rule', () => {
    // Select picks A out of Bayes' rule, which normalises A's weight and everyone else's.
    const [weight, others] = demoGraph('a', w).inputs![0].inputs!
    expect(weight.inputs!.map((x) => x.symbol)).toEqual(['p', 'F'])
    expect(others.symbol).toBe('W')
  })
  it('lists under the formula exactly the symbols written in it', () => {
    const bayes = evaluateGraph(demoGraph('a', w)).inputs[0]
    expect(graphSymbols(bayes).map((x) => x.symbol)).toEqual(['p', 'F', 'W'])
    expect(variablesOf(graphExpr(bayes)).map((v) => v.symbol)).toEqual(['p', 'F', 'W'])
  })
})
