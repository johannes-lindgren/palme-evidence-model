import { must } from '@repo/calc'
import { evaluate } from './bayes'
import { personResult } from './personGraph'
import type { Model, PerHypothesis, Values } from './types'

/** The model's results as plain numbers, for tests of values that are there; one that is not is thrown. */
export function numbersOf(model: Model, values: Values, enabled?: Set<string>) {
  const r = evaluate(model, values, enabled)
  const per = (x: PerHypothesis) => Object.fromEntries(Object.entries(x).map(([h, v]) => [h, must(v)]))
  return {
    trees: r.trees,
    prior: per(r.prior),
    items: r.items.map((i) => ({ id: i.id, likelihood: per(i.likelihood), lr: per(i.lr) })),
    product: per(r.product),
    total: must(r.total),
    posterior: per(r.posterior),
    branches: per(r.branches),
  }
}

/** A person's probability and the doubt left, as plain numbers. */
export function personNumbers(...args: Parameters<typeof personResult>) {
  const { p, doubt } = personResult(...args)
  return { p: must(p), doubt: must(doubt) }
}
