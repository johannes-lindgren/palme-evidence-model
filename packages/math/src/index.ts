/**
 * Low-level math with no knowledge of the case: normal curves, fuzzy estimates (a witness's "about 40"
 * or "35–45"), combining them (independent or with a shared error), averages over a population table,
 * and basic statistics. Reuse these; don't re-implement.
 */
export { betaCdf, betaMean, betaQuantile, lnGamma } from './beta'
export { erf, normalCdf, normalPdf, sdFromMeanAbsoluteError } from './normal'
export { combine, combineShared, density, fit, fitAll, fromPoint, fromRange, sharedSd, type Estimate } from './estimate'
export { populationAverage, relativeToPopulation } from './population'
export { mean, sampleSd } from './stats'
