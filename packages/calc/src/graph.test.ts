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
