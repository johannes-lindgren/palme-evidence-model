import { tx, type Text } from '../i18n'
import { witnessSaid, witnessUnsure } from './witnessFit'
import type { CalcTree, Chain } from '@repo/calc'
import { MEN_BY_AGE_VECTOR } from '../data/stockholmMen'
import { WITNESS_AGE_VECTOR, WITNESS_AGES, witnessCentre } from '../data/witnessAges'
import type { ItemCalc } from './types'

type Suspect = 'andersson' | 'engstrom' | 'pettersson'

/** Years from Andersson's passport photo (1982, month unknown, so mid-1982) to the murder, 28 February 1986. */
export const PHOTO_TO_MURDER_YEARS = 3.7

export { witnessCentre }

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
export function ageCalc(suspect: Suspect): ItemCalc {
  const n = WITNESS_AGES.length
  const said = witnessSaid('witness_centre', WITNESS_AGE_VECTOR, n, 'years', tx('Average witness age', 'Vittnenas medelålder'))
  const unsure = witnessUnsure({
    id: 'witness_sd',
    n,
    unit: 'years',
    shared: tx('the same dark street, the same man, the same coat', 'samma mörka gata, samma man, samma rock'),
    meanError: 'age_witness_mean_error',
    disagreement: 'age_witness_disagreement_sd',
    errorSdId: 'witness_error_sd',
    symbols: { meanError: 'e', disagreement: 's', errorSd: 'T' },
    backTo: tx('years', 'år'),
  })
  // How well an age fits the witnesses: the bell curve around what they said, as wide as how unsure they are.
  const curve = { centre: { ref: said.id }, sd: { ref: unsure.id } } as const
  const menAverage: CalcTree<Text> = {
    id: 'men_fit_average',
    title: tx('How well a given male fits, on average', 'Hur väl en given man stämmer, i snitt'),
    description: tx(
      'The same curve, averaged over Stockholm’s men by age: what “someone else” scores.',
      'Samma kurva, i snitt över Stockholms män efter ålder: vad ”någon annan” får.',
    ),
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
        title: tx('How well his apparent age fits', 'Hur väl hans skenbara ålder stämmer'),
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