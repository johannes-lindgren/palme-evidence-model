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

/** The same number, to twelve significant figures; JSON writes NaN as null. */
const same = (got: number, want: number | null, what: string) => {
  if (want === null) return expect(got, what).toBeNaN()
  if (want === 0) return expect(got, what).toBe(0)
  expect(Math.abs(got / want - 1), `${what}: ${got} vs ${want}`).toBeLessThan(1e-12)
}

describe('the model as calculations (the AST)', () => {
  // Today's results before the rebuild: the defaults, every parameter nudged one at a time, every counted item off.
  it.each((before as Case[]).map((c) => [c.name, c] as const))('gives the same numbers as the hand-written model: %s', (_, c) => {
    const values = Object.fromEntries(Object.entries(c.values).map(([k, x]) => [k, x ?? NaN]))
    const enabled = c.off ? new Set(m.counted.filter((x) => x !== c.off)) : undefined
    const r = evaluate(m, values, enabled)
    for (const h of m.hypotheses) {
      same(r.prior[h.id], c.prior[h.id], `prior ${h.id}`)
      same(r.posterior[h.id], c.posterior[h.id], `posterior ${h.id}`)
      for (const i of r.items) {
        same(i.likelihood[h.id], c.likelihood[i.id][h.id], `likelihood ${i.id} ${h.id}`)
        same(i.lr[h.id], c.lr[i.id][h.id], `factor ${i.id} ${h.id}`)
      }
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
