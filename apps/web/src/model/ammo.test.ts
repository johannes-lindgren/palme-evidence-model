import { describe, expect, it } from 'vitest'
import { evaluateTrees } from '@repo/calc'
import { valuesOf } from './bayes'
import { ammoCalc, ammoFactor, ammoFactorRange, ammoShare } from './ammo'
import { handoverModel } from './handover'

const v = valuesOf(handoverModel)

describe('Metal Piercing ammunition', () => {
  it('the share is the Beta mean of the counted input', () => {
    const s = ammoShare(v)
    expect(s.mean).toBeCloseTo((v.mp_share + 1) / (v.mp_share_total + 2), 12)
  })

  it('Andersson’s factor is a × m over the share; the range brackets it', () => {
    const f = ammoFactor(v)
    expect(f).toBeCloseTo((v.mp_access_andersson * v.mp_lot_match) / ammoShare(v).mean, 12)
    const [lo, hi] = ammoFactorRange(v)
    expect(lo).toBeLessThan(f)
    expect(hi).toBeGreaterThan(f)
  })

  it('the formula tree gives the same factor', () => {
    expect(evaluateTrees(ammoCalc(v).parts, v).mp_factor.value).toBeCloseTo(ammoFactor(v), 10)
  })

  it('counts for Andersson only', () => {
    const item = handoverModel.items.find((i) => i.id === 'a_ammo')!
    expect(item.set).toBe('A')
    expect(item.appliesTo).toEqual(['andersson'])
  })
})
