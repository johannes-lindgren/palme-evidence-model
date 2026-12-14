import { tx, type Text } from '../i18n'
import type { CalcTree, Chain } from '@repo/calc'
import { WITNESS_HEIGHT_VECTOR, WITNESS_HEIGHTS, heightCentre } from '../data/witnessHeights'
import { combineShared, fit, fromPoint, sdFromMeanAbsoluteError, sharedSd, type Estimate } from '@repo/math'
import type { ItemCalc, Values } from './types'

export type HeightSuspect = 'andersson' | 'engstrom' | 'pettersson'

/** A suspect's height in cm; NaN when it is not known. */
export const suspectHeight = (v: Values, suspect: HeightSuspect): number => v[`${suspect}_height_cm`]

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

/**
 * The height evidence for one suspect with a known height, drawn inside its node: what the witnesses said
 * together and how unsure they are, how well a given male fits on average, his height; then how well he
 * fits, compared with a given male. Gives the same likelihood as heightLikelihood.
 */
export function heightCalc(v: Values, suspect: HeightSuspect): ItemCalc | undefined {
  const h = suspectHeight(v, suspect)
  if (!Number.isFinite(h)) return undefined
  const n = WITNESS_HEIGHTS.length
  const said: CalcTree<Text> = {
    id: 'height_witness_centre',
    title: tx('What the witnesses said, together', 'Vad vittnena sa, tillsammans'),
    description: tx('The average of what they said (a range: its middle).', 'Medelvärdet av vad de sa (ett spann: dess mitt).'),
    symbol: '\\mu',
    steps: [{ op: 'average', title: tx(`The average of the ${n} witnesses`, `Medelvärdet av de ${n} vittnena`), over: WITNESS_HEIGHT_VECTOR, unit: 'cm' }],
  }
  const unsure: CalcTree<Text> = {
    id: 'height_witness_sd',
    title: tx('How unsure they are, together (SD)', 'Hur osäkra de är, tillsammans (SD)'),
    description: tx(
      'More witnesses average out their own errors, but not what they share: the same dark street, the same running man. So six witnesses are not six separate checks.',
      'Fler vittnen jämnar ut sina egna fel, men inte det de delar: samma mörka gata, samma springande man. Sex vittnen är alltså inte sex separata kontroller.',
    ),
    display: 'formula',
    symbol: '\\sigma',
    symbols: { height_witness_mean_error: 'e', height_witness_disagreement_sd: 's_w', height_witness_error_sd: 'T' },
    steps: [
      {
        op: 'sum',
        title: tx('Variance left', 'Kvar av variansen'),
        line: tx('Variances add up, SDs don’t.', 'Varianser kan adderas, inte SD.'),
        unit: '',
        branches: [
          {
            title: tx('One witness’s error, squared', 'Ett vittnes fel, i kvadrat'),
            steps: [
              { op: 'start', title: tx('How far off one witness is, on average', 'Hur fel ett vittne har, i snitt'), value: { input: 'height_witness_mean_error' }, unit: 'cm' },
              {
                op: 'times',
                title: tx('As a bell curve’s SD', 'Som en klockkurvas SD'),
                line: tx('The same uncertainty, other unit: SD = average miss × √(π/2), about 1.25.', 'Samma osäkerhet, annan enhet: SD = snittfel × √(π/2), ungefär 1,25.'),
                by: { constant: Math.sqrt(Math.PI / 2), tex: '\\sqrt{\\pi/2}' },
                unit: 'cm',
                id: 'height_witness_error_sd',
              },
              { op: 'square', title: tx('Squared', 'I kvadrat'), unit: '' },
            ],
          },
          {
            title: tx('Minus what averages out', 'Minus det som jämnas ut'),
            negate: true,
            steps: [
              {
                op: 'start',
                title: tx('Their own errors', 'Deras egna fel'),
                line: tx('How much they disagree with each other.', 'Hur mycket de skiljer sig från varandra.'),
                value: { input: 'height_witness_disagreement_sd' },
                unit: 'cm',
              },
              { op: 'min', title: tx('At most the whole error', 'Högst hela felet'), by: { ref: 'height_witness_error_sd' } },
              { op: 'square', title: tx('Squared', 'I kvadrat'), unit: '' },
              {
                op: 'times',
                title: tx(`The part that averages out over ${n}`, `Den del som jämnas ut över ${n}`),
                by: { constant: 1 - 1 / n, tex: `\\left(1 - \\frac{1}{${n}}\\right)` },
              },
            ],
          },
        ],
      },
      { op: 'sqrt', title: tx('Square root, back to cm', 'Kvadratroten, tillbaka till cm'), unit: 'cm' },
    ],
  }
  // How spread out a given male's fit is: the witnesses' uncertainty and men's heights together.
  const spread: CalcTree<Text> = {
    id: 'height_men_spread',
    title: tx('Witnesses’ uncertainty and men’s heights together (SD)', 'Vittnenas osäkerhet och mäns längder tillsammans (SD)'),
    description: tx('The two spreads together: they add up as variances.', 'De två spridningarna tillsammans: de adderas som varianser.'),
    display: 'formula',
    symbol: '\\tau',
    symbols: { height_sd_cm: 's' },
    steps: [
      {
        op: 'sum',
        title: tx('Variances added', 'Varianserna adderade'),
        unit: '',
        branches: [
          {
            title: tx('The witnesses’ SD, squared', 'Vittnenas SD, i kvadrat'),
            steps: [
              { op: 'start', title: tx('How unsure the witnesses are', 'Hur osäkra vittnena är'), value: { ref: unsure.id }, unit: 'cm' },
              { op: 'square', title: tx('Squared', 'I kvadrat'), unit: '' },
            ],
          },
          {
            title: tx('Men’s height SD, squared', 'SD för mäns längd, i kvadrat'),
            steps: [
              { op: 'start', title: tx('How much men’s heights vary', 'Hur mycket mäns längd varierar'), value: { input: 'height_sd_cm' }, unit: 'cm' },
              { op: 'square', title: tx('Squared', 'I kvadrat'), unit: '' },
            ],
          },
        ],
      },
      { op: 'sqrt', title: tx('Square root, back to cm', 'Kvadratroten, tillbaka till cm'), unit: 'cm' },
    ],
  }
  const menAverage: CalcTree<Text> = {
    id: 'height_men_fit_average',
    title: tx('How well a given male fits, on average', 'Hur väl en given man stämmer, i snitt'),
    description: tx(
      'The same curve, averaged over men’s heights, which follow a bell curve around the mean height. Two bell curves make this average exact, with no table of men needed: what someone else scores.',
      'Samma kurva, i snitt över mäns längder, som följer en klockkurva kring medellängden. Två klockkurvor gör snittet exakt, utan någon tabell över män: vad någon annan får.',
    ),
    display: 'formula',
    symbol: '\\bar{f}',
    symbols: { height_mean_cm: 'm' },
    steps: [
      { op: 'start', title: tx('What the witnesses said, together', 'Vad vittnena sa, tillsammans'), value: { ref: said.id }, unit: 'cm' },
      { op: 'normal', title: tx('Around the mean height', 'Kring medellängden'), centre: { input: 'height_mean_cm' }, sd: { ref: spread.id }, unit: '' },
      { op: 'times', title: tx('Times the witnesses’ SD', 'Gånger vittnenas SD'), by: { ref: unsure.id }, unit: '' },
      { op: 'divide', title: tx('Divided by both SDs together', 'Delat med båda SD tillsammans'), by: { ref: spread.id }, unit: '' },
    ],
  }
  const his: CalcTree<Text> = {
    id: 'suspect_height',
    title: tx('His height', 'Hans längd'),
    steps: [{ op: 'start', title: tx('His height', 'Hans längd'), value: { input: `${suspect}_height_cm` }, unit: 'cm' }],
  }
  const curve = { centre: { ref: said.id }, sd: { ref: unsure.id } } as const
  const chain: Chain<Text> = {
    symbols: { [said.id]: '\\mu', [unsure.id]: '\\sigma' },
    steps: [
      { op: 'start', title: tx('His height', 'Hans längd'), value: { ref: his.id }, unit: 'cm' },
      {
        op: 'normal',
        title: tx(`How well ${h} cm fits`, `Hur väl ${h} cm stämmer`),
        line: tx('A bell curve around what they said, as wide as how unsure they are: 1 at its centre, lower further out.', 'En klockkurva kring vad de sa, så bred som deras osäkerhet: 1 i mitten, lägre längre ut.'),
        ...curve,
        unit: '',
      },
      {
        op: 'divide',
        title: tx('Compared with a given male', 'Jämfört med en given man'),
        line: tx('Divided by how well a given male fits, on average.', 'Delat med hur väl en given man stämmer, i snitt.'),
        by: { ref: menAverage.id },
        unit: 'ratio',
      },
    ],
  }
  return { parts: [said, unsure, spread, menAverage, his], chain }
}
