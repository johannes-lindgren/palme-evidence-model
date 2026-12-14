import { totalOf } from '@repo/calc'
import { betaQuantile } from '@repo/math'
import { tx } from '../i18n'
import type { ItemCalc, Values } from './types'

/** The share of .357 owners with Metal Piercing as Beta(α, β), from the counted input x of n. */
export function ammoShare(v: Values): { alpha: number; beta: number; mean: number } {
  const alpha = v.mp_share + 1
  const beta = v[totalOf('mp_share')] - v.mp_share + 1
  return { alpha, beta, mean: alpha / (alpha + beta) }
}

/**
 * Andersson's factor for the Metal Piercing rounds: a × m ÷ s. The killer had them; if it was Andersson, with
 * probability a (his club's box) times m (what the non-matching lead test leaves); if it was anyone else with a
 * .357, with probability s, the share of owners who had them. s is uncertain, so the chance for anyone else is
 * its mean (x + 1) ÷ (n + 2).
 */
export function ammoFactor(v: Values): number {
  return (v.mp_access_andersson * v.mp_lot_match) / ammoShare(v).mean
}

/** The factor if the share were at its 95th or its 5th percentile: a range for how unsure the share is. */
export function ammoFactorRange(v: Values): [number, number] {
  const { alpha, beta } = ammoShare(v)
  const am = v.mp_access_andersson * v.mp_lot_match
  return [am / betaQuantile(0.95, alpha, beta), am / betaQuantile(0.05, alpha, beta)]
}

/** The item as one formula: the share as a Beta mean, then over it, times his access and the lead test. */
export function ammoCalc(v: Values): ItemCalc {
  const [lo, hi] = ammoFactorRange(v)
  const r = (x: number) => String(Number(x.toPrecision(2)))
  return {
    parts: [
      {
        id: 'mp_factor',
        title: tx('Metal Piercing: a × m ÷ the share', 'Metal Piercing: a × m ÷ andelen'),
        description: tx(
          `The share s of .357 owners with these rounds is counted as x of n, so it is uncertain: Beta(x + 1, n − x + 1). For anyone else with a .357 the chance is its mean, (x + 1) ÷ (n + 2). If the share is as low or as high as it plausibly is (5% to 95%), the factor is ×${r(lo)} to ×${r(hi)}.`,
          `Andelen s av .357-ägarna med de här patronerna räknas som x av n, så den är osäker: Beta(x + 1, n − x + 1). För vem som helst annan med en .357 är sannolikheten dess medelvärde, (x + 1) ÷ (n + 2). Om andelen är så låg eller så hög som den rimligen kan vara (5 % till 95 %) blir faktorn ×${r(lo)} till ×${r(hi)}.`,
        ),
        display: 'formula',
        symbol: 'F',
        symbols: { mp_share: 'x', [totalOf('mp_share')]: 'n', mp_access_andersson: 'a', mp_lot_match: 'm' },
        steps: [
          { op: 'beta', title: tx('Share of .357 owners with Metal Piercing', 'Andel .357-ägare med Metal Piercing'), where: { x: tx('.357 owners with Metal Piercing rounds', '.357-ägare med Metal Piercing-patroner'), n: tx('.357 owners in Sweden', '.357-ägare i Sverige') }, count: 'mp_share', unit: 'probability' },
          { op: 'reciprocal', title: tx('One over it', 'Ett delat med den'), unit: '' },
          { op: 'times', title: tx('Times his access', 'Gånger hans tillgång'), by: { input: 'mp_access_andersson' } },
          { op: 'times', title: tx('Times what the lead test leaves', 'Gånger vad blytestet lämnar'), by: { input: 'mp_lot_match' } },
        ],
      },
    ],
    chain: { steps: [{ op: 'start', title: tx('The factor', 'Faktorn'), value: { ref: 'mp_factor' }, unit: '' }] },
  }
}