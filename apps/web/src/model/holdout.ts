import { totalOf } from '@repo/calc'
import { betaQuantile } from '@repo/math'
import { makeFormat } from '@repo/format'
import { tx } from '../i18n'
import type { ItemCalc, Values } from './types'
import { HOLDOUT_LINE } from './counts'

/**
 * How often an innocent owner holds out: keeps his licensed .357 from the test-firing to the end. Counted from the
 * other owners on the same list, x of n, so it is uncertain: Beta(x + 1, n − x + 1), with mean (x + 1) ÷ (n + 2).
 */
export function holdoutShare(v: Values): { alpha: number; beta: number; mean: number } {
  const alpha = v.innocent_holdouts + 1
  const beta = v[totalOf('innocent_holdouts')] - v.innocent_holdouts + 1
  return { alpha, beta, mean: alpha / (alpha + beta) }
}

/**
 * Andersson's factor for his untested gun: 1 ÷ q. If he did it, his gun avoiding the test is about certain; if he
 * did not, he is the rare innocent owner who holds out, with probability q.
 */
export function holdoutFactor(v: Values): number {
  return 1 / holdoutShare(v).mean
}

/** The factor if q were at its 95th or its 5th percentile: a range for how unsure q is. */
export function holdoutFactorRange(v: Values): [number, number] {
  const { alpha, beta } = holdoutShare(v)
  return [1 / betaQuantile(0.95, alpha, beta), 1 / betaQuantile(0.05, alpha, beta)]
}

/** The item as one formula: q as a Beta mean, then one over it. */
export function holdoutCalc(v: Values): ItemCalc {
  const [lo, hi] = holdoutFactorRange(v)
  const [en, sv] = [makeFormat('en'), makeFormat('sv')]
  const r = (x: number) => String(Number(x.toPrecision(2)))
  const x = v.innocent_holdouts
  const n = v[totalOf('innocent_holdouts')]
  const { mean } = holdoutShare(v)
  return {
    parts: [
      {
        id: 'holdout_factor',
        title: tx('Untested gun: one over how often an innocent owner holds out', 'Oprovskjutet vapen: ett delat med hur ofta en oskyldig ägare håller sig undan'),
        description: tx(
          `If he did it, his gun avoiding the test is about certain. If he did not, he is the rare innocent owner who holds out, q. The other owners on the same list measure q: x of n held out to the end, so q is uncertain, Beta(x + 1, n − x + 1), and the model uses its mean, (x + 1) ÷ (n + 2). None of the ${en.count(n)} others held out, but that does not make q zero, only small: at zero, an innocent man could never hold out, and this alone would make him certain. So the model counts one more holdout and one more owner who showed up: (${x} + 1) ÷ (${en.count(n)} + 2) = ${en.chance(mean)} (Laplace’s rule of succession). If q is as low or as high as it plausibly is (5% to 95%), the factor is ×${r(lo)} to ×${r(hi)}. With only one gun on the list, not handing it in would still be evidence, but q would have to come from elsewhere.`,
          `Om han gjorde det är det nästan säkert att hans vapen undgår provet. Om inte är han den ovanliga oskyldiga ägaren som håller sig undan, q. De andra ägarna på samma lista mäter q: x av n höll sig undan till slutet, så q är osäker, Beta(x + 1, n − x + 1), och modellen använder dess medelvärde, (x + 1) ÷ (n + 2). Ingen av de ${sv.count(n)} andra höll sig undan, men det gör inte q till noll, bara liten: vid noll kunde en oskyldig man aldrig hålla sig undan, och bara detta skulle göra honom säker. Så modellen räknar en till som höll sig undan och en till som kom: (${x} + 1) ÷ (${sv.count(n)} + 2) = ${sv.chance(mean)} (Laplaces successionsregel). Om q är så låg eller så hög som den rimligen kan vara (5 % till 95 %) blir faktorn ×${r(lo)} till ×${r(hi)}. Med bara ett vapen på listan vore det fortfarande ett bevis att inte lämna in det, men q skulle behöva komma från annat håll.`,
        ),
        display: 'formula',
        symbol: 'F',
        symbols: { innocent_holdouts: 'x', [totalOf('innocent_holdouts')]: 'n' },
        steps: [
          { op: 'beta', title: tx('Likelihood an innocent owner avoids the test-firing (q)', 'Rimlighet för att en oskyldig ägare undviker provskjutningen (q)'), line: HOLDOUT_LINE, where: { x: tx('other owners who never had their .357 tested', 'andra ägare som aldrig fick sin .357 provskjuten'), n: tx('other licensed Stockholm .357 owners', 'andra licensierade .357-ägare i Stockholm') }, count: 'innocent_holdouts', unit: 'probability' },
          { op: 'reciprocal', title: tx('One over it', 'Ett delat med den'), unit: '' },
        ],
      },
    ],
    chain: { steps: [{ op: 'start', title: tx('The factor', 'Faktorn'), value: { ref: 'holdout_factor' }, unit: '' }] },
  }
}
