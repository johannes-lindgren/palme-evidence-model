import type { CalcTree, Step } from '@repo/calc'
import { tx, type Text } from '../i18n'
import { HOLDOUT_LINE } from './counts'

/**
 * How often an innocent owner holds out (q): keeps his licensed .357 from the test-firing to the end. Counted from the
 * other owners on the same list, x of n, so it is uncertain: Beta(x + 1, n − x + 1), with mean (x + 1) ÷ (n + 2).
 */
export const holdoutStep = (quantile?: number): Step<Text> => ({
  op: 'beta',
  title: tx('Likelihood an innocent owner avoids the test-firing (q)', 'Rimlighet för att en oskyldig ägare undviker provskjutningen (q)'),
  line: HOLDOUT_LINE,
  where: { x: tx('other owners who never had their .357 tested', 'andra ägare som aldrig fick sin .357 provskjuten'), n: tx('other licensed Stockholm .357 owners', 'andra licensierade .357-ägare i Stockholm') },
  count: 'innocent_holdouts',
  unit: 'probability',
  ...(quantile !== undefined && { quantile }),
})

/**
 * Andersson's factor for his untested gun: 1 ÷ q. If he did it, his gun avoiding the test is about certain; if he
 * did not, he is the rare innocent owner who holds out, with probability q.
 */
const steps = (quantile?: number): Step<Text>[] => [holdoutStep(quantile), { op: 'reciprocal', title: tx('One over it', 'Ett delat med den'), unit: '' }]

/** q, and the factor with q at its 95th and its 5th percentile (a range for how unsure q is), for the texts. */
export const HOLDOUT_RANGE: CalcTree<Text>[] = [
  { id: 'holdout_q', title: tx('How often an innocent owner holds out (q)', 'Hur ofta en oskyldig ägare håller sig undan (q)'), steps: [holdoutStep()] },
  { id: 'holdout_factor_low', title: tx('The factor, with q at its 95th percentile', 'Faktorn, med q vid sin 95:e percentil'), steps: steps(0.95) },
  { id: 'holdout_factor_high', title: tx('The factor, with q at its 5th percentile', 'Faktorn, med q vid sin 5:e percentil'), steps: steps(0.05) },
]
