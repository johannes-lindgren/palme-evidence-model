import { describe, expect, it } from 'vitest'
import { evaluateTrees } from '@repo/calc'
import { evaluate, valuesOf } from './bayes'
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
  // design; the results stay within half a percentage point (the other local owners' "less Andersson's own" is no
  // longer scaled by the share with no alibi).
  it.each((before as Case[]).map((c) => [c.name, c] as const))('gives the same results as the hand-written model: %s', (_, c) => {
    const values = Object.fromEntries(Object.entries(c.values).map(([k, x]) => [k, x ?? NaN]))
    const enabled = c.off ? new Set(m.counted.filter((x) => x !== c.off)) : undefined
    const r = evaluate(m, values, enabled)
    for (const h of m.hypotheses) {
      const want = c.posterior[h.id]
      if (want === null) expect(r.posterior[h.id], h.id).toBeNaN()
      else expect(Math.abs(r.posterior[h.id] - want), `posterior ${h.id}: ${r.posterior[h.id]} vs ${want}`).toBeLessThan(5e-3)
    }
  })

  it('is data: saved as JSON and loaded again, it gives the same numbers', () => {
    const v = valuesOf(m)
    const loaded = JSON.parse(JSON.stringify(m.trees))
    expect(loaded).toEqual(m.trees)
    const a = evaluateTrees(m.trees, v)
    const b = evaluateTrees(loaded, v)
    for (const id of Object.keys(a)) expect(b[id].value, id).toBe(a[id].value)
  })
})
