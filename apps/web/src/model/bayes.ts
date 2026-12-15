import { evaluateTrees, offKey, totalOf, type TreeResult } from '@repo/calc'
import type { Text } from '../i18n'
import { branchId, factorId, likelihoodId, posteriorId, priorId, TOTAL_ID, weightId } from './ast'
import type { Model, PerHypothesis, Values } from './types'

export interface ItemResult {
  id: string
  /** P(E | H) per hypothesis. */
  likelihood: PerHypothesis
  /** The factor for each H: P(E | H) over P(E | the model's reference case), from its calculation. */
  lr: PerHypothesis
}

export interface Result {
  /** Every calculation of the model, worked out. */
  trees: Record<string, TreeResult<Text>>
  prior: PerHypothesis
  items: ItemResult[]
  /** prior × Π P(E | H), before dividing by the sum. */
  product: PerHypothesis
  /** Sum of `product` over all hypotheses. */
  total: number
  posterior: PerHypothesis
  /** Each branch's probability (lone gunman, plot): the sum of its cases'. */
  branches: PerHypothesis
}

export function valuesOf(model: Model): Values {
  return Object.fromEntries(model.inputs.flatMap((i) => [[i.id, i.value], ...(i.total === undefined ? [] : [[totalOf(i.id), i.total]])]))
}

/** The values with every counted item that is not enabled switched off. */
export function withEnabled(model: Model, input: Values, enabled?: Set<string>): Values {
  if (!enabled) return input
  return { ...input, ...Object.fromEntries(model.counted.filter((id) => !enabled.has(id)).map((id) => [offKey(id), 1])) }
}

/** Worked-out calculations per values object, so every view of the same values shares one evaluation. */
const cache = new WeakMap<Model, WeakMap<Values, Record<string, TreeResult<Text>>>>()
export function modelResults(model: Model, values: Values): Record<string, TreeResult<Text>> {
  let byValues = cache.get(model)
  if (!byValues) {
    byValues = new WeakMap()
    cache.set(model, byValues)
  }
  let r = byValues.get(values)
  if (!r) {
    r = evaluateTrees(model.trees, values)
    byValues.set(values, r)
  }
  return r
}

/**
 * posterior(H) ∝ prior(H) × Π P(E_i | H), over enabled counted items: all worked out by the model's calculations
 * (ast.ts); this only reads their results. `enabled` lists item ids to include; omit it to include every counted item.
 */
export function evaluate(model: Model, input: Values, enabled?: Set<string>): Result {
  const values = withEnabled(model, input, enabled)
  const trees = modelResults(model, values)
  const ids = model.hypotheses.map((h) => h.id)
  const per = (id: (h: string) => string): PerHypothesis => Object.fromEntries(ids.map((h) => [h, trees[id(h)].value]))
  const items = model.counted
    .filter((id) => !enabled || enabled.has(id))
    .map((id): ItemResult => {
      const likelihood = per((h) => likelihoodId(id, h))
      for (const h of ids) {
        const l = likelihood[h]
        if (l === undefined || l < 0 || !Number.isFinite(l)) throw new Error(`Item "${id}" gave an invalid likelihood for "${h}": ${l}`)
      }
      return { id, likelihood, lr: per((h) => factorId(id, h)) }
    })
  return {
    trees,
    prior: per(priorId),
    items,
    product: per(weightId),
    total: trees[TOTAL_ID].value,
    posterior: per(posteriorId),
    branches: Object.fromEntries(model.branches.map((b) => [b.id, trees[branchId(b.id)].value])),
  }
}
