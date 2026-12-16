import { describe, expect, it } from 'vitest'
import { evaluateTrees, must } from '@repo/calc'
import { modelResults, valuesOf } from './bayes'
import { numbersOf } from './numbers.test-helpers'
import { AMMO_RANGE, ammoCalc } from './ammo'
import { handoverModel } from './handover'

const v = valuesOf(handoverModel)

describe('Metal Piercing ammunition', () => {
  it('Andersson’s factor is a × m over the Beta mean of the counted share; the range brackets it', () => {
    const f = must(evaluateTrees(ammoCalc().parts, v).mp_factor)
    expect(f).toBeCloseTo((v.mp_access_andersson * v.mp_lot_match) / ((v.mp_share + 1) / (v.mp_share_total + 2)), 12)
    const r = evaluateTrees(AMMO_RANGE, v)
    expect(must(r.mp_factor_low)).toBeLessThan(f)
    expect(must(r.mp_factor_high)).toBeGreaterThan(f)
  })

  it('the model uses the same factor', () => {
    expect(numbersOf(handoverModel, v).items.find((i) => i.id === 'a_ammo')!.lr.andersson_alone).toBeCloseTo(must(evaluateTrees(ammoCalc().parts, v).mp_factor), 12)
    expect(must(modelResults(handoverModel, v).mp_factor_low)).toBe(must(evaluateTrees(AMMO_RANGE, v).mp_factor_low))
  })

  it('counts for Andersson only', () => {
    const item = handoverModel.items.find((i) => i.id === 'a_ammo')!
    expect(item.counted).toBe(true)
    expect(item.appliesTo).toEqual(['andersson'])
  })
})
