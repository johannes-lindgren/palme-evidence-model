import { tx, type Text } from '../i18n'
import { witnessSaid, witnessUnsure } from './witnessFit'
import type { CalcTree, Chain } from '@repo/calc'
import { WITNESS_HEIGHT_VECTOR, WITNESS_HEIGHTS } from '../data/witnessHeights'
import type { ItemCalc, Values } from './types'

export type HeightSuspect = 'andersson' | 'engstrom' | 'pettersson'

/** A suspect's height in cm; NaN when it is not known. */
export const suspectHeight = (v: Values, suspect: HeightSuspect): number => v[`${suspect}_height_cm`]

/**
 * The height evidence for one suspect with a known height, drawn inside its node: what the witnesses said
 * together and how unsure they are, how well a given male fits on average, his height; then how well he
 * fits, compared with a given male. Gives the same likelihood as heightLikelihood.
 */
export function heightCalc(suspect: HeightSuspect): ItemCalc {
  const n = WITNESS_HEIGHTS.length
  const said = witnessSaid('height_witness_centre', WITNESS_HEIGHT_VECTOR, n, 'cm', tx('Average witness height (cm)', 'Vittnenas medellängd (cm)'))
  const unsure = witnessUnsure({
    id: 'height_witness_sd',
    n,
    unit: 'cm',
    shared: tx('the same dark street, the same running man', 'samma mörka gata, samma springande man'),
    meanError: 'height_witness_mean_error',
    disagreement: 'height_witness_disagreement_sd',
    errorSdId: 'height_witness_error_sd',
    symbols: { meanError: 'e', disagreement: 's_w', errorSd: 'T' },
    backTo: tx('cm', 'cm'),
    units: tx('cm', 'cm'),
  })
  // How spread out a given male's fit is: the witnesses' uncertainty and men's heights together.
  const spread: CalcTree<Text> = {
    id: 'height_men_spread',
    title: tx('Total standard deviation (cm)', 'Total standardavvikelse (cm)'),
    description: tx('Witness error and men’s heights, combined.', 'Vittnesfelet och mäns längder, sammanlagt.'),
    symbol: '\\tau',
    symbols: { height_sd_cm: 's' },
    steps: [
      {
        op: 'sum',
        title: tx('Variances added', 'Varianserna adderade'),
        unit: '',
        branches: [
          {
            title: tx('Witness joint variance (cm²)', 'Vittnenas samlade varians (cm²)'),
            steps: [
              { op: 'start', title: tx('How unsure the witnesses are', 'Hur osäkra vittnena är'), value: { ref: unsure.id }, unit: 'cm' },
              { op: 'square', title: tx('Squared', 'I kvadrat'), unit: '' },
            ],
          },
          {
            title: tx('Variance of men’s heights (cm²)', 'Variansen i mäns längd (cm²)'),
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
    title: tx('Likelihood if it was another man', 'Rimlighet om det var en annan man'),
    description: tx('The same curve, averaged over men’s heights.', 'Samma kurva, i snitt över mäns längder.'),
    symbol: '\\bar{f}',
    symbols: { height_mean_cm: 'm' },
    steps: [
      { op: 'start', title: tx('Average witness height', 'Vittnenas medellängd'), value: { ref: said.id }, unit: 'cm' },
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
        title: tx('How well his height fits', 'Hur väl hans längd stämmer'),
        line: tx('1 at what they said, lower further out.', '1 vid vad de sa, lägre längre bort.'),
        ...curve,
        unit: '',
      },
      {
        op: 'divide',
        title: tx('Compared with another man', 'Jämfört med en annan man'),
        by: { ref: menAverage.id },
        unit: 'ratio',
      },
    ],
  }
  return { parts: [said, unsure, spread, menAverage, his], chain }
}