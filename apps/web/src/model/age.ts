import { tx, type Text } from '../i18n'
import type { CalcTree, Chain } from '@repo/calc'
import { MEN_BY_AGE_1985, MEN_BY_AGE_VECTOR } from '../data/stockholmMen'
import { WITNESS_AGE_VECTOR, WITNESS_AGES, witnessCentre, type WitnessAge } from '../data/witnessAges'
import { combineShared, fit, fromPoint, fromRange, populationAverage, relativeToPopulation, sdFromMeanAbsoluteError, sharedSd, type Estimate } from '@repo/math'
import type { ItemCalc, Values } from './types'

type Suspect = 'andersson' | 'engstrom' | 'pettersson'

/** Years from Andersson's passport photo (1982, month unknown, so mid-1982) to the murder, 28 February 1986. */
export const PHOTO_TO_MURDER_YEARS = 3.7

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

export { witnessCentre }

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

const one = (x: number, sv: boolean) => {
  const s = String(Math.round(x * 10) / 10)
  return sv ? s.replace('.', ',') : s
}

/** How old he looked at the murder, as a calculation: the photo judgement plus the years since, or his real age. */
function apparentAge(suspect: Suspect): CalcTree<Text> {
  const steps: CalcTree<Text>['steps'] =
    suspect === 'andersson'
      ? [
          { op: 'start', title: tx('How old he looked in his 1982 passport photo', 'Hur gammal han såg ut på passfotot från 1982'), value: { input: 'andersson_looked_age_photo' }, unit: 'years' },
          {
            op: 'plus',
            title: tx('Years from the photo to the murder', 'År från fotot till mordet'),
            line: tx('From mid-1982 to 28 February 1986.', 'Från mitten av 1982 till 28 februari 1986.'),
            by: PHOTO_TO_MURDER_YEARS,
            unit: 'years',
          },
        ]
      : [
          {
            op: 'start',
            title: tx('His real age', 'Hans verkliga ålder'),
            line: tx('No one has judged how old he looked yet.', 'Ingen har bedömt hur gammal han såg ut än.'),
            value: { input: `${suspect}_age` },
            unit: 'years',
          },
        ]
  return {
    id: 'apparent_age',
    title: tx('Apparent age at the murder', 'Hur gammal han såg ut vid mordet'),
    description: tx('How old he looked, which is what the witnesses judged.', 'Hur gammal han såg ut, vilket är vad vittnena bedömde.'),
    steps,
  }
}

/**
 * The age evidence for one suspect, drawn inside its node: what the witnesses said together and how unsure
 * they are, how well a given male fits on average, his apparent age; then how well he fits, compared with a
 * given male. Every number is worked out in the tree, so it can be shown as boxes or as formulas, and gives
 * the same likelihood as ageLikelihood.
 */
export function ageCalc(v: Values, suspect: Suspect): ItemCalc {
  const at = comparedAge(v, suspect)
  const n = WITNESS_AGES.length
  const said: CalcTree<Text> = {
    id: 'witness_centre',
    title: tx('What the witnesses said, together', 'Vad vittnena sa, tillsammans'),
    description: tx('The average of what they said (a range: its middle).', 'Medelvärdet av vad de sa (ett spann: dess mitt).'),
    symbol: '\\mu',
    steps: [{ op: 'average', title: tx(`The average of the ${n} witnesses`, `Medelvärdet av de ${n} vittnena`), over: WITNESS_AGE_VECTOR, unit: 'years' }],
  }
  const unsure: CalcTree<Text> = {
    id: 'witness_sd',
    title: tx('How unsure they are, together (SD)', 'Hur osäkra de är, tillsammans (SD)'),
    description: tx(
      'More witnesses average out their own errors, but not what they share: the same dark street, the same man, the same coat. So seven witnesses are not seven separate checks.',
      'Fler vittnen jämnar ut sina egna fel, men inte det de delar: samma mörka gata, samma man, samma rock. Sju vittnen är alltså inte sju separata kontroller.',
    ),
    // One witness's error as an SD, squared, minus the part of it that averages out: a formula reads faster than the boxes.
    display: 'formula',
    symbol: '\\sigma',
    symbols: { age_witness_mean_error: 'e', age_witness_disagreement_sd: 's', witness_error_sd: 'T' },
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
              { op: 'start', title: tx('How far off one witness is, on average', 'Hur fel ett vittne har, i snitt'), value: { input: 'age_witness_mean_error' }, unit: 'years' },
              {
                op: 'times',
                title: tx('As a bell curve’s SD', 'Som en klockkurvas SD'),
                line: tx('The same uncertainty, other unit: SD = average miss × √(π/2), about 1.25.', 'Samma osäkerhet, annan enhet: SD = snittfel × √(π/2), ungefär 1,25.'),
                by: { constant: Math.sqrt(Math.PI / 2), tex: '\\sqrt{\\pi/2}' },
                unit: 'years',
                id: 'witness_error_sd',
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
                value: { input: 'age_witness_disagreement_sd' },
                unit: 'years',
              },
              { op: 'min', title: tx('At most the whole error', 'Högst hela felet'), by: { ref: 'witness_error_sd' } },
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
      { op: 'sqrt', title: tx('Square root, back to years', 'Kvadratroten, tillbaka till år'), unit: 'years' },
    ],
  }
  // How well an age fits the witnesses: the bell curve around what they said, as wide as how unsure they are.
  const curve = { centre: { ref: said.id }, sd: { ref: unsure.id } } as const
  const menAverage: CalcTree<Text> = {
    id: 'men_fit_average',
    title: tx('How well a given male fits, on average', 'Hur väl en given man stämmer, i snitt'),
    description: tx(
      'The same curve, averaged over Stockholm’s men by age: what “someone else” scores.',
      'Samma kurva, i snitt över Stockholms män efter ålder: vad ”någon annan” får.',
    ),
    display: 'formula',
    symbol: '\\bar{f}',
    steps: [
      {
        op: 'average',
        title: tx('Averaged over Stockholm’s men (SCB, 1985)', 'I snitt över Stockholms män (SCB, 1985)'),
        line: tx('Each year of age counted at its middle, weighted by how many men had it.', 'Varje ålder räknad vid sin mitt, vägd med hur många män som hade den.'),
        over: MEN_BY_AGE_VECTOR,
        unit: '',
        of: {
          steps: [
            { op: 'start', title: tx('An age', 'En ålder'), value: { each: true }, unit: 'years' },
            { op: 'normal', title: tx('How well it fits', 'Hur väl den stämmer'), ...curve, unit: '' },
          ],
        },
      },
    ],
  }
  const chain: Chain<Text> = {
    symbols: { [said.id]: '\\mu', [unsure.id]: '\\sigma' },
    steps: [
      { op: 'start', title: tx('Apparent age at the murder', 'Hur gammal han såg ut vid mordet'), value: { ref: 'apparent_age' }, unit: 'years' },
      {
        op: 'normal',
        title: tx(`How well ${one(at, false)} fits`, `Hur väl ${one(at, true)} stämmer`),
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
  return { parts: [said, unsure, menAverage, apparentAge(suspect)], chain }
}
