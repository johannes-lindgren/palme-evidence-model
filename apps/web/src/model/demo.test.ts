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
  all: 'all',
  allNote: 'T',
  normalise: 'Normalisation',
  normaliseNote: 'last step',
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
  it('is A’s weight w over all cases together T, and the weight is p · F', () => {
    const g = demoGraph('a', w)
    expect(g.op).toBe('ratio')
    const [weight, all] = g.inputs!
    expect([weight.symbol, all.symbol]).toEqual(['w', 'T'])
    expect(weight.inputs!.map((x) => x.symbol)).toEqual(['p', 'F'])
    // All cases together holds every case's weight, A's own included: the same node as on top.
    expect(all.op).toBe('sum')
    expect(all.inputs!.map((x) => x.id)).toEqual(['weight/a', 'weight/b', 'weight/others'])
    expect(all.inputs![0].inputs).toEqual(weight.inputs)
  })
  it('lists under the formula exactly the symbols written in it', () => {
    const bayes = evaluateGraph(demoGraph('a', w))
    expect(graphSymbols(bayes).map((x) => x.symbol)).toEqual(['w', 'T'])
    expect(variablesOf(graphExpr(bayes)).map((v) => v.symbol)).toEqual(['w', 'T'])
  })
  it('every case’s graph shares the same weights and total: only the top of the fraction differs', () => {
    const [a, b] = [demoGraph('a', w), demoGraph('b', w)]
    expect(a.inputs![1]).toEqual(b.inputs![1])
    expect([a.inputs![0].id, b.inputs![0].id]).toEqual(['weight/a', 'weight/b'])
  })
})
