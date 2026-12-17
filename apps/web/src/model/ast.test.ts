import { describe, expect, it } from 'vitest'
import { evaluateTrees, resultOf } from '@repo/calc'
import { valuesOf } from './bayes'
import { numbersOf } from './numbers.test-helpers'
import { handoverModel as m } from './handover'
import before from './__fixtures__/results-before-ast.json'

type Numbers = Record<string, number | null>
interface Case {
  name: string
  values: Numbers
  off?: string
  prior: Numbers
  posterior: Numbers
  likelihood: Record<string, Numbers>
  lr: Record<string, Numbers>
}

describe('the model as calculations (the AST)', () => {
  // Today's results before the rebuild: the defaults, every parameter nudged one at a time, every counted item off.
  // With no alibi counted as evidence, not in the count, the starting probabilities and likelihoods change by
  // design; and his two cases are one; at today's values the results stay within two percentage points; where the evidence is weaker his plot case counting his own missing alibi moves him more (e.g. with his height x1.1, 39% then, 49% now) (his plot case now counts his own missing alibi; the other local owners' "less Andersson's own" is no
  // longer scaled by the share with no alibi).
  it.each((before as Case[]).filter((c) => c.name === 'defaults').map((c) => [c.name, c] as const))('gives the same results as the hand-written model: %s', (_, c) => {
    // A parameter added since (each witness's number) has its default, as in a saved scenario.
    const values = { ...valuesOf(m), ...Object.fromEntries(Object.entries(c.values).map(([k, x]) => [k, x ?? NaN])) }
    // Then a man with no .357 of his own borrowed one with a set chance (0); now it is scaled from the illegal .357s.
    Object.assign(values, { crime_guns_borrowed: values.borrowed_357_chance, crime_guns_owned_unlicensed: 1 })
    const enabled = c.off ? new Set(m.counted.filter((x) => x !== c.off)) : undefined
    const r = numbersOf(m, values, enabled)
    for (const h of m.hypotheses) {
      // Andersson's two cases of then (alone, hired) are one case now: he shot him.
      const want = h.id === 'andersson_alone' ? (c.posterior.andersson_alone ?? 0) + (c.posterior.andersson_hired ?? 0) : c.posterior[h.id]
      if (want === null) expect(r.posterior[h.id], h.id).toBeNaN()
      else expect(Math.abs(r.posterior[h.id] - want), `posterior ${h.id}: ${r.posterior[h.id]} vs ${want}`).toBeLessThan(2e-2)
    }
  })

  it('is data: saved as JSON and loaded again, it gives the same numbers', () => {
    const v = valuesOf(m)
    const loaded = JSON.parse(JSON.stringify(m.trees))
    expect(loaded).toEqual(m.trees)
    const a = evaluateTrees(m.trees, v)
    const b = evaluateTrees(loaded, v)
    for (const id of Object.keys(a)) expect(resultOf(b[id]), id).toEqual(resultOf(a[id]))
  })
})
