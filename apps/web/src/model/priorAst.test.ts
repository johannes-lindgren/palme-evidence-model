import { describe, expect, it } from 'vitest'
import { evaluateTrees, refsFrom } from '@repo/calc'
import { valuesOf } from './bayes'
import { valueOf } from './terms'
import { handoverModel as m } from './handover'
import { FACTS } from './counts'

describe('the starting probabilities come from the calculations', () => {
  const v = valuesOf(m)
  const prior = m.prior(v)
  const facts = refsFrom(evaluateTrees(FACTS.flatMap((s) => s.trees), v))
  const lone = 1 - facts('plot').value

  it('gives the same numbers the hand-written arithmetic gave', () => {
    // The formulas the prior used to compute by hand, kept here only to check the calculations match them.
    const pool = v.people_within_reach * v.share_men * v.share_living_alone
    const owners = Math.max(v.licensed_357_stockholm * v.local_share_of_county * v.share_living_alone - 1, 0) / pool
    expect(valueOf(prior.andersson_alone)).toBeCloseTo(lone / pool, 15)
    expect(valueOf(prior.pettersson_alone)).toBeCloseTo(lone / pool, 15)
    expect(valueOf(prior.engstrom_alone)).toBeCloseTo(lone / facts('street').value, 15)
    expect(valueOf(prior.other_local_owner) / (lone * owners)).toBeCloseTo(1, 12)
  })
})
