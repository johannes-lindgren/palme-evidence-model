import { describe, expect, it } from 'vitest'
import { err, evaluateChain, evaluateGraph, evaluateTrees, findNode, must, offKey, ok, resultOf, type CalcTree, type GraphNode, type Step } from './index'

const start = (value: Extract<Step<string>, { op: 'start' }>['value'], unit = ''): Step<string> => ({ op: 'start', title: '', value, unit })
const tree = (id: string, ...steps: Step<string>[]): CalcTree<string> => ({ id, title: id, steps })

describe('an error stays with what depends on it', () => {
  // rate = a ÷ b; used = 2 × rate; apart = a + 1, which does not use it.
  const trees = [
    tree('rate', start({ input: 'a' }), { op: 'divide', title: '', by: { input: 'b' } }),
    tree('used', start({ ref: 'rate' }), { op: 'times', title: '', by: 2 }),
    tree('apart', start({ input: 'a' }), { op: 'plus', title: '', by: 1 }),
  ]

  it('a division by 0 goes on to the calculations that use it, and to no other', () => {
    const r = evaluateTrees(trees, { a: 6, b: 0 })
    expect(r.rate).toMatchObject(err({ kind: 'divideByZero' }))
    expect(r.used).toMatchObject(err({ kind: 'divideByZero' }))
    expect(must(r.apart)).toBe(7)
    // The steps before the error keep their values.
    expect(resultOf(r.rate.steps[0])).toEqual(ok(6))
  })

  it('comes back to a value when the input does', () => {
    expect(must(evaluateTrees(trees, { a: 6, b: 3 }).used)).toBe(4)
  })

  it('in a graph too: the branch with the error and the root, not the branch beside it', () => {
    const leaf = (id: string, value: number): GraphNode<string> => ({ id, value })
    const g: GraphNode<string> = {
      id: 'root',
      op: 'product',
      inputs: [
        { id: 'bad', op: 'ratio', inputs: [leaf('x', 1), leaf('zero', 0)] },
        { id: 'good', op: 'sum', inputs: [leaf('y', 2), leaf('z', 3)] },
      ],
    }
    const r = evaluateGraph(g)
    expect(r).toMatchObject(err({ kind: 'divideByZero' }))
    expect(must(findNode(r, 'good')!)).toBe(5)
    // Switched off, the branch counts as 1, whatever is wrong in it.
    expect(must(evaluateGraph({ ...g, inputs: [{ ...g.inputs![0], off: true }, g.inputs![1]] }))).toBe(5)
  })

  it('a vector with an entry in error has no entries, so no case gets a probability', () => {
    const w = (key: string, value: number, by = 1): GraphNode<string> => ({ id: key, key, op: 'ratio', inputs: [{ id: `${key}1`, value }, { id: `${key}2`, value: by }] })
    const bayes = (b: number): GraphNode<string> => ({ id: 'pick', op: 'select', pick: ['a'], inputs: [{ id: 'n', op: 'normalise', inputs: [w('a', 1), w('b', 3, b)] }] })
    expect(must(evaluateGraph(bayes(1)))).toBe(0.25)
    const r = evaluateGraph(bayes(0))
    expect(r).toMatchObject(err({ kind: 'divideByZero' }))
    expect(r.inputs[0].entries).toBeUndefined()
    expect(must(r.inputs[0].inputs[0])).toBe(1)
  })

  it('every weight 0: there are no parts of nothing', () => {
    expect(evaluateGraph({ id: 'n', op: 'normalise', inputs: [{ id: 'a', value: 0 }, { id: 'b', value: 0 }] })).toMatchObject(err({ kind: 'divideByZero' }))
  })

  it('a step switched off leaves the value as it came in, whatever is wrong in it', () => {
    const t = tree('t', start(5), { op: 'divide', title: '', by: 0, evidence: 'e' })
    expect(evaluateTrees([t], {}).t).toMatchObject(err({ kind: 'divideByZero' }))
    expect(must(evaluateTrees([t], { [offKey('e')]: 1 }).t)).toBe(5)
  })
})

describe('what counts as an error', () => {
  const run = (values: Record<string, number>, ...steps: Step<string>[]) => resultOf(evaluateChain({ steps }, values, undefined, { share: { min: 0, max: 1 }, count: { min: 1 } }))

  it('an input outside its range, at the ends still inside', () => {
    expect(run({ share: -0.1 }, start({ input: 'share' }))).toEqual(err({ kind: 'outOfRange', input: 'share', value: -0.1 }))
    expect(run({ share: 1.1 }, start(1), { op: 'times', title: '', by: { input: 'share', oneMinus: true } })).toEqual(err({ kind: 'outOfRange', input: 'share', value: 1.1 }))
    for (const share of [0, 1]) expect(run({ share }, start({ input: 'share' }))).toEqual(ok(share))
    expect(run({ count: 0 }, start({ input: 'count' }))).toEqual(err({ kind: 'outOfRange', input: 'count', value: 0 }))
    expect(run({ count: 1e9 }, start({ input: 'count' }))).toEqual(ok(1e9))
  })

  it('a probability below 0 or above 1, with room for rounding; any other number may be', () => {
    expect(run({}, start(1.5, 'probability'))).toEqual(err({ kind: 'notAProbability', value: 1.5 }))
    expect(run({}, start(-0.5, 'probability'))).toEqual(err({ kind: 'notAProbability', value: -0.5 }))
    expect(run({}, start(1 + 1e-12, 'probability')).ok).toBe(true)
    expect(run({}, start(1.5, 'ratio'))).toEqual(ok(1.5))
  })

  it('a number too large to write, and a bell curve with no width', () => {
    expect(run({}, start(1e200), { op: 'square', title: '' })).toEqual(err({ kind: 'tooLarge' }))
    expect(run({}, start(1), { op: 'normal', title: '', centre: 1, sd: 0 })).toEqual(err({ kind: 'divideByZero' }))
  })

  it('a count of more than there are', () => {
    const beta: Step<string> = { op: 'beta', title: '', count: 'k' }
    expect(run({ k: 0, k_total: 8 }, beta)).toEqual(ok(0.1))
    expect(run({ k: 9, k_total: 8 }, beta)).toEqual(err({ kind: 'outOfRange', input: 'k', value: 9 }))
  })

  it('ifUnknown stands in for what cannot be worked out yet, not for a value that cannot be', () => {
    const until: Step<string> = { op: 'ifUnknown', title: '', inputs: [], value: 1 }
    expect(run({}, start({ input: 'share' }), until)).toEqual(ok(1))
    expect(run({}, start(0), { op: 'reciprocal', title: '', unit: '' }, until)).toEqual(ok(1))
    expect(run({ share: 2 }, start({ input: 'share' }), until)).toEqual(err({ kind: 'outOfRange', input: 'share', value: 2 }))
  })
})
