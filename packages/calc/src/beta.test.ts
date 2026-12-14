import { describe, expect, it } from 'vitest'
import { evaluateChain, formulaOf, toLatex, totalOf, type Chain } from './index'

const chain: Chain<string> = {
  steps: [
    { op: 'beta', title: 'Share with access', count: 'holders' },
    { op: 'reciprocal', title: 'One over it', unit: '' },
  ],
}
const values = { holders: 8, [totalOf('holders')]: 98 }

describe('beta step', () => {
  it('starts from the Beta mean (x + 1) / (n + 2) and keeps its parameters', () => {
    const r = evaluateChain(chain, values)
    expect(r.steps[0].value).toBeCloseTo(0.09, 12)
    expect(r.steps[0].beta).toEqual({ alpha: 9, beta: 91 })
    expect(r.steps[0].inputs).toEqual(['holders'])
    expect(r.value).toBeCloseTo(1 / 0.09, 10)
  })

  it('reads its total from the input id + _total', () => {
    expect(totalOf('mp_share')).toBe('mp_share_total')
  })

  it('is written as (x + 1) / (n + 2)', () => {
    const e = formulaOf(evaluateChain({ steps: [chain.steps[0]] }, values))
    expect(toLatex(e, { variable: (v) => v.id })).toBe('\\frac{holders + 1}{holders_total + 2}')
  })

  it('can only begin a chain', () => {
    expect(() => evaluateChain({ steps: [{ op: 'start', title: 'x', value: 1, unit: '' }, chain.steps[0]] }, values)).toThrow('can only begin')
  })
})
