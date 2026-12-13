import { normalPdf } from './normal'

/**
 * A fuzzy estimate of a number, as a normal curve: someone's guess at an age, a height, a time.
 * centre: what they meant; sd: how far off it could be.
 */
export interface Estimate {
  centre: number
  sd: number
}

/** A single number ("about 40"), off by a normal error with SD errorSd. */
export function fromPoint(value: number, errorSd: number): Estimate {
  return { centre: value, sd: errorSd }
}

/**
 * A range ("35–45"), off by a normal error with SD errorSd: centred on its middle, as wide as a single
 * number. The range is the person's own way of saying they are unsure, which errorSd already measures
 * (people asked for one number are off by as much), so widening it would count that uncertainty twice.
 */
export function fromRange(from: number, to: number, errorSd: number): Estimate {
  return { centre: (from + to) / 2, sd: errorSd }
}

/** The estimate's curve at x, with area 1. */
export function density(e: Estimate, x: number): number {
  return normalPdf(x, e.centre, e.sd)
}

/** How well x fits the estimate, scaled so its centre is 1. */
export function fit(e: Estimate, x: number): number {
  return Math.exp(-0.5 * ((x - e.centre) / e.sd) ** 2)
}

/**
 * Several independent estimates of the same number, together: their curves multiplied. The product of
 * normal curves is a normal curve (up to a constant), centred on the precision-weighted mean, narrower
 * than any one of them.
 */
export function combine(estimates: Estimate[]): Estimate {
  const precision = estimates.reduce((s, e) => s + 1 / e.sd ** 2, 0)
  const centre = estimates.reduce((s, e) => s + e.centre / e.sd ** 2, 0) / precision
  return { centre, sd: 1 / Math.sqrt(precision) }
}

/** How well x fits all the estimates: each one's fit multiplied. Proportional to fit(combine(estimates), x). Only for independent estimates. */
export function fitAll(estimates: Estimate[], x: number): number {
  return estimates.reduce((p, e) => p * fit(e, x), 1)
}

/**
 * Splits one person's total error into a part everyone shares and a part their own: total² = shared² + own².
 * The own part is what makes people disagree with each other, so it can be measured from their spread.
 */
export function sharedSd(totalSd: number, ownSd: number): number {
  return Math.sqrt(Math.max(0, totalSd ** 2 - ownSd ** 2))
}

/**
 * Several estimates of the same number that share part of their error (same light, same man, same
 * moment): each estimate's sd is its own error only. More estimates average out the own errors but not
 * the shared one, so together they are never surer than the shared error:
 * centre = precision-weighted mean, sd = √(shared² + 1 / Σ 1/own²).
 */
export function combineShared(estimates: Estimate[], shared: number): Estimate {
  const own = combine(estimates)
  return { centre: own.centre, sd: Math.sqrt(shared ** 2 + own.sd ** 2) }
}
