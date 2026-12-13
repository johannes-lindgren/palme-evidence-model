const SQRT_2PI = Math.sqrt(2 * Math.PI)

/** Normal density N(x; mean, sd). */
export function normalPdf(x: number, mean: number, sd: number): number {
  const z = (x - mean) / sd
  return Math.exp(-0.5 * z * z) / (sd * SQRT_2PI)
}

/**
 * Error function, Abramowitz & Stegun 7.1.26.
 * Max absolute error 1.5e-7, far below anything the model can resolve.
 */
export function erf(x: number): number {
  const sign = x < 0 ? -1 : 1
  const ax = Math.abs(x)
  const t = 1 / (1 + 0.3275911 * ax)
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))))
  return sign * (1 - poly * Math.exp(-ax * ax))
}

/** Normal CDF P(X <= x) for X ~ N(mean, sd). */
export function normalCdf(x: number, mean: number, sd: number): number {
  return 0.5 * (1 + erf((x - mean) / (sd * Math.SQRT2)))
}

/**
 * The SD of a normal error whose average size (mean absolute error) is mae. For a normal curve the
 * average miss is SD × √(2/π) ≈ 0.80 SD, so SD = mae × √(π/2) ≈ 1.25 mae. Same uncertainty, other unit.
 */
export function sdFromMeanAbsoluteError(mae: number): number {
  return mae * Math.sqrt(Math.PI / 2)
}
