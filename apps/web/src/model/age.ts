import { tx, type Text } from '../i18n'
import type { CalcTree, Chain } from '@repo/calc'
import { MEN_BY_AGE_1985 } from '../data/stockholmMen'
import { WITNESS_AGES, type WitnessAge } from '../data/witnessAges'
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

/** What a witness said, as one number: "about 40" is 40, a range its middle. */
export const witnessCentre = (w: WitnessAge) => (w.about !== undefined ? w.about : (w.from! + w.to!) / 2)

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

/** The age evidence for one suspect, drawn inside its node: his apparent age, what the witnesses said together and how unsure they are, how well he fits, compared with a given male. */
export function ageCalc(v: Values, suspect: Suspect): ItemCalc {
  const at = comparedAge(v, suspect)
  const n = WITNESS_AGES.length
  const { own } = witnessErrorParts(v)
  const together = witnessesCombined(v)
  const said: CalcTree<Text> = {
    id: 'witness_centre',
    title: tx('What the witnesses said, together', 'Vad vittnena sa, tillsammans'),
    description: tx('The average of what they said (a range: its middle).', 'Medelvärdet av vad de sa (ett spann: dess mitt).'),
    steps: [
      {
        op: 'start',
        title: tx(`The average of the ${n} witnesses`, `Medelvärdet av de ${n} vittnena`),
        lines: WITNESS_AGES.map((w) => ({
          label: w.name,
          text: tx(`“${w.said}” (${one(witnessCentre(w), false)})`, `”${w.said}” (${one(witnessCentre(w), true)})`),
        })),
        value: WITNESS_AGES.reduce((s, w) => s + witnessCentre(w), 0) / n,
        unit: 'years',
      },
    ],
  }
  const unsure: CalcTree<Text> = {
    id: 'witness_sd',
    title: tx('How unsure they are, together (SD)', 'Hur osäkra de är, tillsammans (SD)'),
    description: tx(
      'More witnesses average out their own errors, but not what they share: the same dark street, the same man, the same coat. So seven witnesses are not seven separate checks.',
      'Fler vittnen jämnar ut sina egna fel, men inte det de delar: samma mörka gata, samma man, samma rock. Sju vittnen är alltså inte sju separata kontroller.',
    ),
    // Five steps of arithmetic on one input: shown as one formula; the boxes are a click away.
    display: 'formula',
    symbol: '\\sigma',
    symbols: { age_witness_mean_error: 'e' },
    steps: [
      { op: 'start', title: tx('How far off one witness is, on average', 'Hur fel ett vittne har, i snitt'), value: { input: 'age_witness_mean_error' }, unit: 'years' },
      {
        op: 'times',
        title: tx('As a bell curve’s SD', 'Som en klockkurvas SD'),
        line: tx('The same uncertainty, other unit: SD = average miss × 1.25.', 'Samma osäkerhet, annan enhet: SD = snittfel × 1,25.'),
        by: Math.sqrt(Math.PI / 2),
        unit: 'years',
      },
      { op: 'square', title: tx('Squared (variances add up, SDs don’t)', 'I kvadrat (varianser kan adderas, inte SD)'), unit: '' },
      {
        op: 'minus',
        title: tx('Minus what averages out', 'Minus det som jämnas ut'),
        line: tx(
          `Their own errors (SD ${one(own, false)}, how much they disagree with each other), squared, × (1 − 1/${n}).`,
          `Deras egna fel (SD ${one(own, true)}, hur mycket de skiljer sig från varandra), i kvadrat, × (1 − 1/${n}).`,
        ),
        by: own ** 2 * (1 - 1 / n),
        show: ['age_witness_disagreement_sd'],
      },
      { op: 'sqrt', title: tx('Square root, back to years', 'Kvadratroten, tillbaka till år'), unit: 'years' },
    ],
  }
  const chain: Chain<Text> = {
    steps: [
      {
        op: 'start',
        title: tx(`How well ${one(at, false)} fits`, `Hur väl ${one(at, true)} stämmer`),
        line: tx(
          `A bell curve around ${one(together.centre, false)} with SD ${one(together.sd, false)}: 1 at its centre, lower further out.`,
          `En klockkurva kring ${one(together.centre, true)} med SD ${one(together.sd, true)}: 1 i mitten, lägre längre ut.`,
        ),
        value: witnessesFit(at, v),
        unit: '',
      },
      {
        op: 'divide',
        title: tx('Compared with a given male', 'Jämfört med en given man'),
        line: tx('Divided by the same, averaged over Stockholm’s men by age (SCB, 1985).', 'Delat med samma sak i snitt över Stockholms män efter ålder (SCB, 1985).'),
        by: menAverage((a) => witnessesFit(a, v)),
        unit: 'ratio',
      },
    ],
  }
  return { parts: [apparentAge(suspect), said, unsure], chain }
}
