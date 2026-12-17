import { totalOf, type CalcTree, type Step } from '@repo/calc'
import { tx, type Text } from '../i18n'
import type { ItemCalc } from './types'

/**
 * Andersson's factor for the Metal Piercing rounds: a × m ÷ s. The killer had them; if it was Andersson, with
 * probability a (his club's box) times m (what the non-matching lead test leaves); if it was anyone else with a
 * .357, with probability s, the share of owners who had them. s is uncertain, so the chance for anyone else is
 * its mean (x + 1) ÷ (n + 2).
 */
const steps = (quantile?: number): Step<Text>[] => [
  {
    op: 'beta',
    title: tx('Share of .357 owners with Metal Piercing', 'Andel .357-ägare med Metal Piercing'),
    where: { x: tx('.357 owners with Metal Piercing rounds', '.357-ägare med Metal Piercing-patroner'), n: tx('.357 owners in Sweden', '.357-ägare i Sverige') },
    count: 'mp_share',
    unit: 'probability',
    ...(quantile !== undefined && { quantile }),
  },
  { op: 'reciprocal', title: tx('One over it', 'Ett delat med den'), unit: '' },
  { op: 'times', title: tx('Times his access', 'Gånger hans tillgång'), by: { input: 'mp_access_andersson' } },
  { op: 'times', title: tx('Times what the lead test leaves', 'Gånger vad blytestet lämnar'), by: { input: 'mp_lot_match' } },
]

/** The factor with the share at its 95th and its 5th percentile: a range for how unsure the share is, for the texts. */
export const AMMO_RANGE: CalcTree<Text>[] = [
  { id: 'mp_factor_low', title: tx('The factor, with the share at its 95th percentile', 'Faktorn, med andelen vid sin 95:e percentil'), steps: steps(0.95) },
  { id: 'mp_factor_high', title: tx('The factor, with the share at its 5th percentile', 'Faktorn, med andelen vid sin 5:e percentil'), steps: steps(0.05) },
]

/** The item as one formula: the share as a Beta mean, then over it, times his access and the lead test. */
export function ammoCalc(): ItemCalc {
  return {
    parts: [
      {
        id: 'mp_factor',
        title: tx('Metal Piercing: his access times the lot match, divided by the share', 'Metal Piercing: hans tillgång gånger partimatchningen, delat med andelen'),
        description: tx(
          'The share s of .357 owners with these rounds is counted as x of n, so it is uncertain: Beta(x + 1, n − x + 1). For anyone else with a .357 the chance is its mean, (x + 1) ÷ (n + 2). If the share is as low or as high as it plausibly is (5% to 95%), the factor is {{mp_factor_low:factor}} to {{mp_factor_high:factor}}.',
          'Andelen s av .357-ägarna med de här patronerna räknas som x av n, så den är osäker: Beta(x + 1, n − x + 1). För vem som helst annan med en .357 är sannolikheten dess medelvärde, (x + 1) ÷ (n + 2). Om andelen är så låg eller så hög som den rimligen kan vara (5 % till 95 %) blir faktorn {{mp_factor_low:factor}} till {{mp_factor_high:factor}}.',
        ),
        // No symbol of its own: F is all of a suspect's evidence (p · F), and this is one piece of it. Written f = ….
        symbols: { mp_share: 'x', [totalOf('mp_share')]: 'n', mp_access_andersson: 'a', mp_lot_match: 'm' },
        steps: steps(),
      },
    ],
    chain: { steps: [{ op: 'start', title: tx('The factor', 'Faktorn'), value: { ref: 'mp_factor' }, unit: '' }] },
  }
}
