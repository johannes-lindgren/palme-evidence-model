import { describe, expect, it } from 'vitest'
import { evaluateChain, evaluateTrees, refsFrom, type CalcTree, type Chain } from './index'

const people: CalcTree<string> = {
  id: 'people',
  title: 'Possible perpetrators',
  steps: [
    { op: 'start', title: 'Within reach', value: { input: 'reach' }, unit: 'people' },
    { op: 'times', title: 'A man', by: { input: 'men' } },
    { op: 'times', title: 'No alibi', by: { input: 'alone' } },
  ],
}
const values = { reach: 100000, men: 0.5, alone: 0.28, k: 1, n: 483, err: 0.01, illegal: 10, plot: 0.1 }

describe('evaluateChain', () => {
  it('runs each step on the running value and keeps the value after every step', () => {
    const r = evaluateChain(people, values)
    expect(r.steps.map((s) => Math.round(s.value))).toEqual([100000, 50000, 14000])
    expect(r.value).toBeCloseTo(14000, 9)
    expect(r.unit).toBe('people')
  })

  it('lists the inputs each step reads, plus the ones it shows', () => {
    const r = evaluateChain({ steps: [{ op: 'start', title: 'k', value: { input: 'k' }, unit: 'guns', show: ['n'] }] }, values)
    expect(r.steps[0].inputs).toEqual(['k', 'n'])
  })

  it('does plus, minus, divide, 1 − input, and the reciprocal that turns a count into a probability', () => {
    const c: Chain<string> = {
      steps: [
        { op: 'start', title: 'N', value: { input: 'n' }, unit: 'guns' },
        { op: 'minus', title: '− k', by: { input: 'k' } },
        { op: 'plus', title: '+ 2', by: 2 },
        { op: 'divide', title: '÷ 2', by: 2 },
        { op: 'reciprocal', title: 'one of them', unit: 'probability' },
        { op: 'times', title: 'no plot', by: { input: 'plot', oneMinus: true } },
      ],
    }
    const r = evaluateChain(c, values)
    expect(r.steps.map((s) => s.value)).toEqual([483, 482, 484, 242, 1 / 242, (1 / 242) * 0.9])
    expect(r.unit).toBe('probability')
  })

  it('starts from the sum of branches, each its own chain', () => {
    const guns: Chain<string> = {
      steps: [
        {
          op: 'sum',
          title: 'Could have been the weapon',
          branches: [
            { title: 'Never tested', steps: [{ op: 'start', title: 'k', value: { input: 'k' }, unit: 'guns' }] },
            {
              title: 'Wrongly cleared',
              steps: [
                { op: 'start', title: 'N', value: { input: 'n' }, unit: 'guns' },
                { op: 'minus', title: 'k', by: { input: 'k' } },
                { op: 'times', title: 'err', by: { input: 'err' } },
              ],
            },
            { title: 'Illegal', steps: [{ op: 'start', title: 'illegal', value: { input: 'illegal' }, unit: 'guns' }] },
          ],
        },
      ],
    }
    const r = evaluateChain(guns, values)
    expect(r.steps[0].branches!.map((b) => b.value)).toEqual([1, 482 * 0.01, 10])
    expect(r.value).toBeCloseTo(1 + 4.82 + 10, 12)
    expect(r.unit).toBe('guns')
  })

  it('gives NaN for a missing input, and refuses a chain that does not begin with start or sum', () => {
    expect(evaluateChain({ steps: [{ op: 'start', title: 'x', value: { input: 'nope' }, unit: 'people' }] }, values).value).toBeNaN()
    expect(() => evaluateChain({ steps: [{ op: 'times', title: 'x', by: 2 }] }, values)).toThrow()
    expect(() =>
      evaluateChain(
        {
          steps: [
            { op: 'start', title: 'a', value: 1, unit: 'x' },
            { op: 'start', title: 'b', value: 2, unit: 'x' },
          ],
        },
        values,
      ),
    ).toThrow()
  })
})

describe('evaluateTrees', () => {
  it('lets a tree start from another tree’s result, in any order', () => {
    const one: CalcTree<string> = {
      id: 'one',
      title: 'One of them',
      steps: [
        { op: 'start', title: 'Possible perpetrators', value: { ref: 'people' }, unit: 'people' },
        { op: 'reciprocal', title: 'He is one of them', unit: 'probability' },
      ],
    }
    const r = evaluateTrees([one, people], values)
    expect(r.one.value).toBeCloseTo(1 / 14000, 15)
    expect(r.one.steps[0].operand).toBeCloseTo(14000, 9)
    expect(evaluateChain(one, values, refsFrom(r)).value).toBeCloseTo(1 / 14000, 15)
  })

  it('uses 1 − another tree result, e.g. the legal share', () => {
    const share: CalcTree<string> = { id: 'f', title: 'f', steps: [{ op: 'start', title: 'f', value: 0.2, unit: 'probability' }] }
    const ratio: CalcTree<string> = {
      id: 'ratio',
      title: 'ratio',
      steps: [
        { op: 'start', title: 'f', value: { ref: 'f' }, unit: 'probability' },
        { op: 'divide', title: '1 − f', by: { ref: 'f', oneMinus: true }, unit: 'ratio' },
      ],
    }
    expect(evaluateTrees([share, ratio], {}).ratio.value).toBeCloseTo(0.25, 12)
  })

  it('uses a named step of another tree, with its title', () => {
    const long: CalcTree<string> = {
      id: 'long',
      title: 'long',
      steps: [
        { op: 'start', title: 'a', value: 30000, unit: 'guns' },
        { id: 'share', op: 'divide', title: 'share', by: 2100000, unit: 'probability' },
        { op: 'times', title: 'b', by: 483, unit: 'guns' },
      ],
    }
    const use: CalcTree<string> = { id: 'use', title: 'use', steps: [{ op: 'start', title: 's', value: { ref: 'share', oneMinus: true }, unit: 'probability' }] }
    const r = evaluateTrees([use, long], {})
    expect(r.use.value).toBeCloseTo(1 - 30000 / 2100000, 12)
    expect(r.use.steps[0].ref?.title).toBe('share')
    expect(refsFrom(r)('share').value).toBeCloseTo(30000 / 2100000, 12)
  })

  it('finds a named step inside a branch', () => {
    const sum: CalcTree<string> = {
      id: 'sum',
      title: 'sum',
      steps: [
        {
          op: 'sum',
          title: 's',
          branches: [
            {
              steps: [
                { op: 'start', title: 'a', value: 3, unit: 'guns' },
                { id: 'x', op: 'times', title: 'x', by: 2 },
              ],
            },
            { steps: [{ op: 'start', title: 'b', value: 1, unit: 'guns' }] },
          ],
        },
      ],
    }
    const use: CalcTree<string> = { id: 'use', title: 'use', steps: [{ op: 'start', title: 'x', value: { ref: 'x' }, unit: 'guns' }] }
    const r = evaluateTrees([use, sum], {})
    expect(r.use.value).toBe(6)
    expect(r.sum.value).toBe(7)
    expect(refsFrom(r)('x').value).toBe(6)
  })

  it('refuses unknown trees and loops', () => {
    const a: CalcTree<string> = { id: 'a', title: 'a', steps: [{ op: 'start', title: 'a', value: { ref: 'b' }, unit: 'x' }] }
    const b: CalcTree<string> = { id: 'b', title: 'b', steps: [{ op: 'start', title: 'b', value: { ref: 'a' }, unit: 'x' }] }
    expect(() => evaluateTrees([a], values)).toThrow(/Unknown tree/)
    expect(() => evaluateTrees([a, b], values)).toThrow(/loop/)
  })

  it('squares and takes square roots', () => {
    const r = evaluateChain(
      {
        steps: [
          { op: 'start', title: 'a', value: 3, unit: '' },
          { op: 'square', title: 'b' },
          { op: 'plus', title: 'c', by: 16 },
          { op: 'sqrt', title: 'd' },
        ],
      },
      {},
    )
    expect(r.value).toBe(5)
  })
})
