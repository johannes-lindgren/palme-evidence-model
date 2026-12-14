import { totalOf } from '@repo/calc'
import { betaQuantile } from '@repo/math'
import type { Values } from './types'

/**
 * A share counted as x of n (the input id and its total): uncertain, so Beta(x + 1, n − x + 1), with mean
 * (x + 1) ÷ (n + 2). One helper for every counted share, so they are all worked out the same way.
 */
export function countedShare(v: Values, id: string): { alpha: number; beta: number; mean: number } {
  const alpha = v[id] + 1
  const beta = v[totalOf(id)] - v[id] + 1
  return { alpha, beta, mean: alpha / (alpha + beta) }
}

/** k over the share, with the share at its 95th and its 5th percentile: a range for how unsure the share is. */
export function overShareRange(v: Values, id: string, k = 1): [number, number] {
  const { alpha, beta } = countedShare(v, id)
  return [k / betaQuantile(0.95, alpha, beta), k / betaQuantile(0.05, alpha, beta)]
}
