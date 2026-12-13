/**
 * The average of f over a population given as counts per one-year age band (counts[a] people aged a),
 * each band taken at its middle (33 → 33.5).
 */
export function populationAverage(counts: readonly number[], f: (age: number) => number): number {
  let n = 0
  let sum = 0
  counts.forEach((count, age) => {
    n += count
    sum += count * f(age + 0.5)
  })
  return sum / n
}

/**
 * How much better x fits than a given member of the population: f(x) ÷ the average of f over it.
 * A given member averages 1, so this is a likelihood ratio against "someone from the population".
 */
export function relativeToPopulation(counts: readonly number[], f: (age: number) => number, x: number): number {
  return f(x) / populationAverage(counts, f)
}
