import { totalOf } from '@repo/calc'
import { valueOf } from './terms'
import type { Model, PerHypothesis, PerHypothesisTerm, Values } from './types'

export interface ItemResult {
  id: string
  /** P(E | H) per hypothesis, as a breakdown of parts. */
  terms: PerHypothesisTerm
  /** P(E | H) per hypothesis. */
  likelihood: PerHypothesis
  /**
   * The factor for each H: P(E | H) over P(E | the model's reference case), so the same evidence shows the
   * same factor everywhere and factors multiply exactly. Without a reference: against "not H", the other
   * hypotheses weighted by their probabilities just before this item. The posterior is computed by normalising.
   */
  lr: PerHypothesis
  /** True when the likelihoods are densities, so they are shown as numbers rather than fractions. */
  density: boolean
  /** Probabilities just before and just after this item. */
  before: PerHypothesis
  after: PerHypothesis
}

export interface Result {
  priorTerms: PerHypothesisTerm
  prior: PerHypothesis
  items: ItemResult[]
  /** prior × Π P(E | H), before dividing by the sum. */
  product: PerHypothesis
  /** Sum of `product` over all hypotheses. */
  total: number
  posterior: PerHypothesis
}

export function valuesOf(model: Model): Values {
  return Object.fromEntries(model.inputs.flatMap((i) => [[i.id, i.value], ...(i.total === undefined ? [] : [[totalOf(i.id), i.total]])]))
}

/** A branch's probability is the sum of its leaves. */
export function branchTotals(model: Model, p: PerHypothesis): PerHypothesis {
  const totals: PerHypothesis = Object.fromEntries(model.branches.map((b) => [b.id, 0]))
  for (const h of model.hypotheses) totals[h.branch] += p[h.id]
  return totals
}

/** Rescale so the values add up to 1. */
export function normalise(p: PerHypothesis): PerHypothesis {
  const total = Object.values(p).reduce((a, b) => a + b, 0)
  if (!(total > 0) || !Number.isFinite(total)) {
    throw new Error('Cannot normalise: total probability is zero or not finite')
  }
  return Object.fromEntries(Object.entries(p).map(([k, x]) => [k, x / total]))
}

function lrAgainstRest(weights: PerHypothesis, likelihood: PerHypothesis): PerHypothesis {
  const ids = Object.keys(weights)
  return Object.fromEntries(
    ids.map((h) => {
      let num = 0
      let den = 0
      for (const o of ids) {
        if (o === h) continue
        num += weights[o] * likelihood[o]
        den += weights[o]
      }
      return [h, den > 0 ? likelihood[h] / (num / den) : NaN]
    }),
  )
}

function mapValues(t: PerHypothesisTerm): PerHypothesis {
  return Object.fromEntries(Object.entries(t).map(([k, x]) => [k, valueOf(x)]))
}

/**
 * posterior(H) ∝ prior(H) × Π P(E_i | H), over enabled set-A items.
 * `enabled` lists item ids to include; omit it to include every set-A item.
 */
export function evaluate(model: Model, input: Values, enabled?: Set<string>): Result {
  const values = model.derive ? model.derive(input) : input
  const priorTerms = model.prior(values)
  const prior = mapValues(priorTerms)
  const ids = model.hypotheses.map((h) => h.id)
  const items: ItemResult[] = []
  const product: PerHypothesis = { ...prior }
  let current = prior

  for (const item of model.items) {
    if (item.set !== 'A' || !item.breakdown) continue
    if (enabled && !enabled.has(item.id)) continue
    const terms = item.breakdown(values)
    const likelihood = mapValues(terms)
    for (const h of ids) {
      const l = likelihood[h]
      if (l === undefined || l < 0 || !Number.isFinite(l)) {
        throw new Error(`Item "${item.id}" gave an invalid likelihood for "${h}": ${l}`)
      }
      product[h] *= l
    }
    const after = normalise({ ...product })
    items.push({
      id: item.id,
      terms,
      likelihood,
      lr: model.reference ? Object.fromEntries(ids.map((h) => [h, likelihood[h] / likelihood[model.reference!]])) : lrAgainstRest(current, likelihood),
      density: item.density?.(values) ?? false,
      before: current,
      after,
    })
    current = after
  }

  const total = ids.reduce((a, h) => a + product[h], 0)
  return { priorTerms, prior, items, product, total, posterior: normalise({ ...product }) }
}
