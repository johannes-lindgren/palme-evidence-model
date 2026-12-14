import { describe, expect, it } from 'vitest'
import { applyOp, evaluateGraph, findNode, graphNodes, type GraphNode } from './index'

const leaf = (id: string, value: number): GraphNode<string> => ({ id, value })

describe('evaluateGraph', () => {
  it('adds, multiplies and divides its inputs', () => {
    const r = evaluateGraph<string>({
      id: 'root',
      op: 'product',
      inputs: [
        { id: 's', op: 'sum', inputs: [leaf('a', 1), leaf('b', 2)] },
        { id: 'r', op: 'ratio', inputs: [leaf('c', 8), leaf('d', 4)] },
      ],
    })
    expect(r.value).toBe(6)
    expect(findNode(r, 's')?.value).toBe(3)
    expect(findNode(r, 'r')?.value).toBe(2)
    expect(graphNodes(r).map((x) => x.node.id)).toEqual(['root', 's', 'a', 'b', 'r', 'c', 'd'])
  })

  it('normalises: start × evidence over that plus everyone else', () => {
    // p = 1/16,000, F = 62,000, W = 0.0031: 3.875 / 3.8781
    const r = evaluateGraph<string>({ id: 'n', op: 'normalise', inputs: [leaf('p', 1 / 16000), leaf('F', 62000), leaf('W', 0.0031)] })
    expect(r.value).toBeCloseTo(3.875 / (3.875 + 0.0031), 12)
    // Every case's share over the same total adds up to 1.
    const w = [0.2, 0.5, 0.3]
    const shares = w.map((x, n) => applyOp('normalise', [x, w.reduce((a, y, m) => (m === n ? a : a + y), 0)]))
    expect(shares.reduce((a, x) => a + x, 0)).toBeCloseTo(1, 12)
  })

  it('gives 0 for a case with no weight, even when everyone else has none', () => {
    expect(applyOp('normalise', [0, 5, 0])).toBe(0)
  })

  it('refuses a graph that hides or misnames an input', () => {
    expect(() => evaluateGraph<string>({ id: 'x', op: 'ratio', inputs: [leaf('a', 1)] })).toThrow(/ratio cannot take 1/)
    expect(() => evaluateGraph<string>({ id: 'x', op: 'sum', inputs: [] })).toThrow(/sum cannot take 0/)
    expect(() => evaluateGraph<string>({ id: 'x' })).toThrow(/no value/)
    expect(() => evaluateGraph<string>({ id: 'x', op: 'sum', value: 3, inputs: [leaf('a', 1)] })).toThrow(/also has a value/)
    expect(() => evaluateGraph<string>({ id: 'x', value: 1, inputs: [leaf('a', 1)] })).toThrow(/no operation/)
  })
})

describe('applyOp', () => {
  it('adds, multiplies and divides plain numbers', () => {
    expect(applyOp('sum', [1, 2, 3.5])).toBe(6.5)
    expect(applyOp('product', [2, 3, 4])).toBe(24)
    expect(applyOp('ratio', [9, 3])).toBe(3)
  })

  it('normalises over the product of every input but the last', () => {
    // w = 2 × 3 = 6, W = 2: 6 / 8.
    expect(applyOp('normalise', [2, 3, 2])).toBe(0.75)
    // Nobody else: the case takes the whole share.
    expect(applyOp('normalise', [4, 0])).toBe(1)
  })
})

describe('switched-off nodes', () => {
  it('turns a switched-off leaf into 1 inside a product', () => {
    const r = evaluateGraph<string>({ id: 'p', op: 'product', inputs: [leaf('a', 3), { id: 'b', value: 50, off: true }] })
    expect(r.value).toBe(3)
    expect(findNode(r, 'b')?.value).toBe(1)
  })

  it('still works out the inputs of a switched-off operation, so they can be shown', () => {
    const r = evaluateGraph<string>({
      id: 'p',
      op: 'product',
      inputs: [leaf('a', 3), { id: 'f', op: 'ratio', off: true, inputs: [leaf('x', 10), leaf('y', 2)] }],
    })
    expect(r.value).toBe(3)
    expect(findNode(r, 'f')?.value).toBe(1)
    expect(findNode(r, 'f')?.inputs.map((x) => x.value)).toEqual([10, 2])
  })

  it('is 1 at the root too', () => {
    expect(evaluateGraph<string>({ id: 'a', value: 7, off: true }).value).toBe(1)
    expect(evaluateGraph<string>({ id: 's', op: 'sum', off: true, inputs: [leaf('a', 7)] }).value).toBe(1)
  })

  it('refuses a switched-off node anywhere but in a product, where 1 would not be neutral', () => {
    for (const op of ['sum', 'normalise'] as const)
      expect(() => evaluateGraph<string>({ id: 'x', op, inputs: [leaf('a', 1), { id: 'b', value: 2, off: true }] })).toThrow(/"b" is switched off, but goes into/)
    expect(() => evaluateGraph<string>({ id: 'x', op: 'ratio', inputs: [{ id: 'b', value: 2, off: true }, leaf('a', 1)] })).toThrow(/goes into ratio/)
  })
})

describe('graph checks', () => {
  it('refuses an operation with no inputs listed at all', () => {
    expect(() => evaluateGraph<string>({ id: 'x', op: 'product' })).toThrow(/product cannot take 0/)
  })

  it('needs at least two inputs to normalise, and exactly two for a ratio', () => {
    expect(() => evaluateGraph<string>({ id: 'x', op: 'normalise', inputs: [leaf('a', 1)] })).toThrow(/normalise cannot take 1/)
    expect(() => evaluateGraph<string>({ id: 'x', op: 'ratio', inputs: [leaf('a', 1), leaf('b', 1), leaf('c', 1)] })).toThrow(/ratio cannot take 3/)
  })

  it('reports the innermost bad node by id', () => {
    expect(() => evaluateGraph<string>({ id: 'root', op: 'product', inputs: [{ id: 'deep', op: 'sum', inputs: [{ id: 'bad' }] }] })).toThrow(/Leaf "bad" has no value/)
  })

  it('finds nothing for an unknown id, and a leaf has no inputs', () => {
    const r = evaluateGraph<string>(leaf('a', 1))
    expect(findNode(r, 'nope')).toBeUndefined()
    expect(graphNodes(r)).toEqual([r])
    expect(r.inputs).toEqual([])
  })

  it('keeps the node itself, so a view can read its title, unit and fold', () => {
    const node: GraphNode<string> = { id: 'a', title: 'A', unit: 'factor', fold: true, view: 'evidence:a', value: 2 }
    expect(evaluateGraph(node).node).toBe(node)
  })
})
