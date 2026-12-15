/**
 * Independent checks, for the tests only: the age and height likelihoods worked out in plain code with @repo/math,
 * the way they were before the model became calculations. The model's own numbers come from its calculations (the
 * AST); the tests check the two agree. Nothing in the app imports this file.
 */
import { MEN_BY_AGE_1985 } from '../data/stockholmMen'
import { WITNESS_AGES, witnessCentre, type WitnessAge } from '../data/witnessAges'
import { WITNESS_HEIGHTS, heightCentre } from '../data/witnessHeights'
import { combineShared, fit, fromPoint, fromRange, populationAverage, relativeToPopulation, sdFromMeanAbsoluteError, sharedSd, type Estimate } from '@repo/math'
import { PHOTO_TO_MURDER_YEARS } from './age'
import { suspectHeight, type HeightSuspect } from './height'
import type { Values } from './types'

type Suspect = 'andersson' | 'engstrom' | 'pettersson'
/** Years from Andersson's passport photo (1982, month unknown, so mid-1982) to the murder, 28 February 1986. */

/**
 * The age each suspect is compared with the witnesses at. Witnesses judged how old the gunman looked,
 * so for Andersson it is how old he looked in his 1982 passport photo, plus the years to the murder.
 * Engström and Pettersson: their real ages, until there is a judgement from a photo.
 */
export function comparedAge(v: Values, suspect: Suspect): number {
  if (suspect === 'andersson') return v.andersson_looked_age_photo + PHOTO_TO_MURDER_YEARS
  return suspect === 'engstrom' ? v.engstrom_age : v.pettersson_age
}

/** The average of f(age) over Stockholm's men (SCB, 31 Dec 1985). */
export const menAverage = (f: (age: number) => number) => populationAverage(MEN_BY_AGE_1985, f)

/** How far off a witness is about age, as an SD: the average miss (input) × 1.25. */
export const witnessErrorSd = (v: Values) => sdFromMeanAbsoluteError(v.age_witness_mean_error)


/** A witness's statement as a fuzzy estimate with the full error of one witness. */
export function witnessEstimate(w: WitnessAge, v: Values): Estimate {
  const sd = witnessErrorSd(v)
  return w.about !== undefined ? fromPoint(w.about, sd) : fromRange(w.from!, w.to!, sd)
}

/**
 * One witness's error split in two. Their own part is what makes them disagree with each other, measured
 * from their spread (input). The rest they share (the same dark street, the same man, the same coat), and
 * it does not average out however many witnesses there are.
 */
export function witnessErrorParts(v: Values): { total: number; own: number; shared: number } {
  const total = witnessErrorSd(v)
  const own = Math.min(v.age_witness_disagreement_sd, total)
  return { total, own, shared: sharedSd(total, own) }
}

/** The witnesses together as one curve: centred on what they said, as wide as their shared error plus what is left of their own. */
export function witnessesCombined(v: Values): Estimate {
  const { own, shared } = witnessErrorParts(v)
  return combineShared(
    WITNESS_AGES.map((w) => fromPoint(witnessCentre(w), own)),
    shared,
  )
}

/** How well apparent age x fits the witnesses together, 1 at the centre. */
export const witnessesFit = (x: number, v: Values) => fit(witnessesCombined(v), x)

/** The likelihood of the described age for a suspect: the witnesses' fit at his apparent age, relative to a given male. */
export function ageLikelihood(v: Values, suspect: Suspect): number {
  return relativeToPopulation(MEN_BY_AGE_1985, (a) => witnessesFit(a, v), comparedAge(v, suspect))
}


/** How far off a witness is about height, as an SD: the average miss (input) × √(π/2). */
export const heightErrorSd = (v: Values) => sdFromMeanAbsoluteError(v.height_witness_mean_error)

/**
 * One witness's error split in two, as for age: their own part, measured from how much they disagree
 * (input), and the part they share (the same dark street, the same running man), which does not average out.
 */
export function heightErrorParts(v: Values): { total: number; own: number; shared: number } {
  const total = heightErrorSd(v)
  const own = Math.min(v.height_witness_disagreement_sd, total)
  return { total, own, shared: sharedSd(total, own) }
}

/** The witnesses together as one curve: centred on what they said, as wide as their shared error plus what is left of their own. */
export function heightWitnessesCombined(v: Values): Estimate {
  const { own, shared } = heightErrorParts(v)
  return combineShared(
    WITNESS_HEIGHTS.map((w) => fromPoint(heightCentre(w), own)),
    shared,
  )
}

/** How well height x fits the witnesses together, 1 at the centre. */
export const heightFit = (x: number, v: Values) => fit(heightWitnessesCombined(v), x)

/** The spread of a given male's fit: the witnesses' SD and men's height SD together, √(σ² + s²). */
const together = (v: Values) => Math.hypot(heightWitnessesCombined(v).sd, v.height_sd_cm)

/**
 * How well a given male fits, on average. Men's heights are a bell curve N(m, s), so the average of the
 * witnesses' curve over them is exact: σ/√(σ²+s²) × exp(−(μ − m)² / (2(σ² + s²))).
 */
export function menHeightFitAverage(v: Values): number {
  const w = heightWitnessesCombined(v)
  const t = together(v)
  return (w.sd / t) * Math.exp(-((w.centre - v.height_mean_cm) ** 2) / (2 * t * t))
}

/** The likelihood of the described height for a suspect, compared with a given male. Not known: 1 (counted as a given male). */
export function heightLikelihood(v: Values, suspect: HeightSuspect): number {
  const h = suspectHeight(v, suspect)
  if (!Number.isFinite(h)) return 1
  return heightFit(h, v) / menHeightFitAverage(v)
}

