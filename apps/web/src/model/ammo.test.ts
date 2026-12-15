import { describe, expect, it } from 'vitest'
import { evaluateTrees } from '@repo/calc'
import { evaluate, modelResults, valuesOf } from './bayes'
import { AMMO_RANGE, ammoCalc } from './ammo'
import { handoverModel } from './handover'

const v = valuesOf(handoverModel)

describe('Metal Piercing ammunition', () => {
  it('Andersson’s factor is a × m over the Beta mean of the counted share; the range brackets it', () => {
    const f = evaluateTrees(ammoCalc().parts, v).mp_factor.value
    expect(f).toBeCloseTo((v.mp_access_andersson * v.mp_lot_match) / ((v.mp_share + 1) / (v.mp_share_total + 2)), 12)
    const r = evaluateTrees(AMMO_RANGE, v)
    expect(r.mp_factor_low.value).toBeLessThan(f)
    expect(r.mp_factor_high.value).toBeGreaterThan(f)
  })

  it('the model uses the same factor', () => {
    expect(evaluate(handoverModel, v).items.find((i) => i.id === 'a_ammo')!.lr.andersson_alone).toBeCloseTo(evaluateTrees(ammoCalc().parts, v).mp_factor.value, 12)
    expect(modelResults(handoverModel, v).mp_factor_low.value).toBe(evaluateTrees(AMMO_RANGE, v).mp_factor_low.value)
  })

  it('counts for Andersson only', () => {
    const item = handoverModel.items.find((i) => i.id === 'a_ammo')!
    expect(item.set).toBe('A')
    expect(item.appliesTo).toEqual(['andersson'])
  })
})
