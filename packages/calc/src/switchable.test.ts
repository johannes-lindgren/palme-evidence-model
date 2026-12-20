import { describe, expect, it } from 'vitest'
import { evaluateTrees, inputsUsed, offKey, OPERATORS, STEP_IDENTITY, switchable, type CalcTree, must, ok } from './index'

const tree = (t: Omit<CalcTree<string>, 'title'> & { title?: string }): CalcTree<string> => ({ title: t.id, ...t })

describe('the identity of each operator', () => {
  it('is 1 for ×, ÷ and Π, 0 for +, − and Σ, ±∞ for min and max; a share has none, a ratio only below', () => {
    expect(STEP_IDENTITY).toEqual({ times: 1, divide: 1, plus: 0, minus: 0, min: Infinity, max: -Infinity, power: 1 })
    expect([OPERATORS.sum.identity(0), OPERATORS.product.identity(2), OPERATORS.ratio.identity(1)]).toEqual([0, 1, 1])
    expect([OPERATORS.ratio.identity(0), OPERATORS.share.identity(0), OPERATORS.share.identity(1)]).toEqual([undefined, undefined, undefined])
  })

  it('leaves every value as it is, for every operator', () => {
    for (const x of [-3, 0, 0.25, 7]) {
      for (const op of ['sum', 'product'] as const) expect(OPERATORS[op].apply([x, OPERATORS[op].identity(1)!])).toEqual(ok(x))
      expect(OPERATORS.ratio.apply([x, OPERATORS.ratio.identity(1)!])).toEqual(ok(x))
      expect([x * STEP_IDENTITY.times, x / STEP_IDENTITY.divide, x + STEP_IDENTITY.plus, x - STEP_IDENTITY.minus]).toEqual([x, x, x, x])
      expect([Math.min(x, STEP_IDENTITY.min), Math.max(x, STEP_IDENTITY.max), x ** STEP_IDENTITY.power]).toEqual([x, x, x])
    }
  })
})

/** A small model: p is used as 1 − p in one place, q as a branch of a sum and of a product, s only to start from. */
const trees = [
  tree({ id: 'p', steps: [{ op: 'start', title: 'p', value: { input: 'p' }, unit: 'probability' }] }),
  tree({ id: 'q', steps: [{ op: 'start', title: 'q', value: { input: 'q' }, unit: 'ratio' }] }),
  tree({ id: 's', steps: [{ op: 'start', title: 's', value: { input: 's' }, unit: 'people' }] }),
  tree({
    id: 'x',
    steps: [
      { op: 'start', title: 'from s', value: { ref: 's' }, unit: 'people' },
      { op: 'reciprocal', title: 'one of them', unit: 'probability' },
      { op: 'times', title: 'not p', by: { ref: 'p', oneMinus: true } },
    ],
  }),
  tree({ id: 'y', steps: [{ op: 'sum', title: 'y', branches: [{ steps: [{ op: 'start', title: 'q', value: { ref: 'q' }, unit: 'ratio' }] }, { steps: [{ op: 'start', title: 'two', value: 2, unit: 'ratio' }] }] }] }),
  tree({ id: 'z', steps: [{ op: 'product', title: 'z', branches: [{ steps: [{ op: 'start', title: 'q', value: { ref: 'q' }, unit: 'ratio' }] }, { steps: [{ op: 'start', title: 'x', value: { ref: 'x' }, unit: 'ratio' }] }] }] }),
]
const values = { p: 0.25, q: 3, s: 40 }

describe('which calculations can be switched off', () => {
  it('those used only where the operator has an identity: p (in 1 − p), q (in a sum and a product), x (in a product)', () => {
    expect([...switchable(trees)].sort()).toEqual(['p', 'q', 'x'])
  })

  it('not one that is also a start that later steps work on', () => {
    expect(switchable(trees).has('s')).toBe(false)
    const more = [...trees, tree({ id: 'w', steps: [{ op: 'start', title: 'from q', value: { ref: 'q' }, unit: 'ratio' }, { op: 'plus', title: 'one', by: 1 }] })]
    expect(switchable(more).has('q')).toBe(false)
  })

  it('not one nothing uses: it goes into no operator', () => {
    expect(switchable(trees).has('y')).toBe(false)
    expect(switchable(trees).has('z')).toBe(false)
  })
})

describe('a calculation switched off counts as the identity where it is used', () => {
  const on = evaluateTrees(trees, values)

  it('1 − p with p off: as if the step were not there, x is 1 in 40', () => {
    const off = evaluateTrees(trees, { ...values, [offKey('p')]: 1 })
    expect(must(on.x)).toBeCloseTo((1 / 40) * 0.75, 12)
    expect(must(off.x)).toBeCloseTo(1 / 40, 12)
    expect(off.x.steps[2].off).toBe(true)
    // p itself is still worked out, with its own value.
    expect(must(off.p)).toBe(0.25)
  })

  it('q off: 0 in the sum, 1 in the product', () => {
    const off = evaluateTrees(trees, { ...values, [offKey('q')]: 1 })
    expect([must(on.y), must(off.y)]).toEqual([5, 2])
    expect(must(off.z)).toBeCloseTo(must(on.x), 12)
  })

  it('gives what the identity put in by hand gives', () => {
    const byHand = trees.map((t) =>
      t.id === 'x' ? { ...t, steps: t.steps.map((s, n) => (n === 2 ? { ...s, by: 1 } : s)) } as CalcTree<string> : t,
    )
    expect(must(evaluateTrees(trees, { ...values, [offKey('p')]: 1 }).x)).toBe(must(evaluateTrees(byHand, values).x))
  })

  it('reads nothing that is switched off', () => {
    const off = evaluateTrees(trees, { ...values, [offKey('x')]: 1 })
    expect([...inputsUsed(off.z)].sort()).toEqual(['q'])
    expect([...inputsUsed(on.z)].sort()).toEqual(['p', 'q', 's'])
  })
})
