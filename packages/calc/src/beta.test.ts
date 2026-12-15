import { describe, expect, it } from 'vitest'
import { chipLatex, countedShareLatex, evaluateChain, formulaOf, toLatex, totalOf, type Chain, type Expr, must, ok } from './index'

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
    expect(must(r.steps[0])).toBeCloseTo(0.09, 12)
    expect(r.steps[0].beta).toEqual({ x: ok(8), n: ok(98) })
    expect(r.steps[0].inputs).toEqual(['holders'])
    expect(must(r)).toBeCloseTo(1 / 0.09, 10)
  })

  it('reads its total from the input id + _total', () => {
    expect(totalOf('mp_share')).toBe('mp_share_total')
  })

  it('is written as the mean of Beta(x + 1, n − x + 1), and in full also as (x + 1) / (n + 2)', () => {
    const e = formulaOf(evaluateChain({ steps: [chain.steps[0]] }, values))
    const mean = '\\mathbb{E}\\left[\\mathrm{Beta}\\left(holders + 1,\\ holders_total - holders + 1\\right)\\right]'
    expect(toLatex(e, { variable: (v) => v.id })).toBe(mean)
    expect(toLatex(e, { variable: (v) => v.id, closedForm: true })).toBe(mean + ' = \\frac{holders + 1}{holders_total + 2}')
  })

  it('can only begin a chain', () => {
    expect(() => evaluateChain({ steps: [{ op: 'start', title: 'x', value: 1, unit: '' }, chain.steps[0]] }, values)).toThrow('can only begin')
  })
})

describe('product step', () => {
  it('multiplies its branches, and its formula is their product', () => {
    const c: Chain<string> = {
      steps: [
        { op: 'product', title: 'Weight', branches: [{ steps: [{ op: 'beta', title: 'Share', count: 'holders' }] }, { steps: [{ op: 'start', title: 'Guns', value: 3, unit: 'guns' }] }], unit: 'guns' },
        { op: 'plus', title: 'Plus one', by: 1 },
      ],
    }
    const r = evaluateChain(c, values)
    expect(must(r)).toBeCloseTo((9 / 100) * 3 + 1, 12)
    expect(toLatex(formulaOf(r), { variable: (v) => v.id, number: String })).toContain('3')
  })
})
describe('operator chip, formula and identity', () => {
  it('the chip is the short name; the formula view has no identity; the dialog keeps it', () => {
    const v = (id: string): Expr => ({ kind: 'var', source: 'input', id, value: ok(0), symbol: id })
    const e: Expr = { kind: 'betaMean', x: v('x'), n: v('n') }
    expect(chipLatex(e)).toBe('\\mathbb{E}\\left[\\mathrm{Beta}\\right]')
    expect(toLatex(e, { variable: (x) => x.symbol! })).not.toContain('=')
    expect(countedShareLatex()).toContain('= \\frac{x + 1}{n + 2}')
  })
})