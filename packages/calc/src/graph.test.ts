import { describe, expect, it } from 'vitest'
import { applyOp, canSwitch, switchableIn, evaluateGraph, findNode, graphNodes, opLatex, type GraphNode, err, must, ok } from './index'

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
    expect(must(r)).toBe(6)
    expect(must(findNode(r, 's')!)).toBe(3)
    expect(must(findNode(r, 'r')!)).toBe(2)
    expect(graphNodes(r).map((x) => x.node.id)).toEqual(['root', 's', 'a', 'b', 'r', 'c', 'd'])
  })

  it('takes a share: the first weight over all of them, with p × F its own product', () => {
    // p = 1/16,000, F = 62,000, W = 0.0031: 3.875 / 3.8781
    const r = evaluateGraph<string>({ id: 'n', op: 'share', inputs: [{ id: 'w', op: 'product', inputs: [leaf('p', 1 / 16000), leaf('F', 62000)] }, leaf('W', 0.0031)] })
    expect(must(r)).toBeCloseTo(3.875 / (3.875 + 0.0031), 12)
    // Every case's share over the same total adds up to 1.
    const w = [0.2, 0.5, 0.3]
    const shares = w.map((x, n) => must(applyOp('share', [x, w.reduce((a, y, m) => (m === n ? a : a + y), 0)])))
    expect(shares.reduce((a, x) => a + x, 0)).toBeCloseTo(1, 12)
  })

  it('gives 0 for a case with no weight, and an error when no one has any', () => {
    expect(applyOp('share', [0, 2])).toEqual(ok(0))
    expect(applyOp('share', [0, 0])).toEqual(err({ kind: 'divideByZero' }))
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
    expect(applyOp('sum', [1, 2, 3.5])).toEqual(ok(6.5))
    expect(applyOp('product', [2, 3, 4])).toEqual(ok(24))
    expect(applyOp('ratio', [9, 3])).toEqual(ok(3))
  })

  it('takes the first input’s share of them all, and nothing else', () => {
    // 6 of 6 + 2: 6 / 8.
    expect(applyOp('share', [6, 2])).toEqual(ok(0.75))
    // Three inputs: the first over all three.
    expect(applyOp('share', [2, 3, 5])).toEqual(ok(0.2))
    // Nobody else: the case takes the whole share.
    expect(applyOp('share', [4, 0])).toEqual(ok(1))
  })
})

describe('switched-off nodes', () => {
  it('turns a switched-off leaf into 1 inside a product', () => {
    const r = evaluateGraph<string>({ id: 'p', op: 'product', inputs: [leaf('a', 3), { id: 'b', value: 50, off: true }] })
    expect(must(r)).toBe(3)
    expect(must(findNode(r, 'b')!)).toBe(1)
  })

  it('still works out the inputs of a switched-off operation, so they can be shown', () => {
    const r = evaluateGraph<string>({
      id: 'p',
      op: 'product',
      inputs: [leaf('a', 3), { id: 'f', op: 'ratio', off: true, inputs: [leaf('x', 10), leaf('y', 2)] }],
    })
    expect(must(r)).toBe(3)
    expect(must(findNode(r, 'f')!)).toBe(1)
    expect(findNode(r, 'f')?.inputs.map((x) => must(x))).toEqual([10, 2])
  })

  it('turns a switched-off input of a sum into 0, and the divisor of a ratio into 1', () => {
    expect(must(evaluateGraph<string>({ id: 's', op: 'sum', inputs: [leaf('a', 3), { id: 'b', value: 50, off: true }] }))).toBe(3)
    expect(must(findNode(evaluateGraph<string>({ id: 's', op: 'sum', inputs: [leaf('a', 3), { id: 'b', value: 50, off: true }] }), 'b')!)).toBe(0)
    expect(must(evaluateGraph<string>({ id: 'r', op: 'ratio', inputs: [leaf('a', 6), { id: 'b', value: 50, off: true }] }))).toBe(6)
  })

  it('refuses a switched-off node where its operator has no identity: a share, the top of a ratio, the root', () => {
    expect(() => evaluateGraph<string>({ id: 'x', op: 'share', inputs: [leaf('a', 1), { id: 'b', value: 2, off: true }] })).toThrow(/"b" is switched off/)
    expect(() => evaluateGraph<string>({ id: 'x', op: 'ratio', inputs: [{ id: 'b', value: 2, off: true }, leaf('a', 1)] })).toThrow(/"b" is switched off/)
    expect(() => evaluateGraph<string>({ id: 'a', value: 7, off: true })).toThrow(/"a" is switched off/)
  })

  it('offers a switch exactly where the operator has an identity', () => {
    expect([canSwitch('product', 0), canSwitch('sum', 3), canSwitch('ratio', 1)]).toEqual([true, true, true])
    expect([canSwitch('ratio', 0), canSwitch('share', 0), canSwitch('share', 1), canSwitch(undefined, 0)]).toEqual([false, false, false, false])
  })

  it('gives a node used in several places one switch, only when every place it goes into has an identity', () => {
    // Each case's weight over all cases together: a weight is in the sum and on top of its own case's fraction.
    const w = (k: string): GraphNode<string> => ({ id: `w:${k}`, op: 'product', inputs: [leaf(`p:${k}`, 0.5), leaf(`F:${k}`, 2)] })
    const all: GraphNode<string> = { id: 'all', op: 'sum', inputs: [w('a'), w('b')] }
    const graphs = ['a', 'b'].map((k): GraphNode<string> => ({ id: `P:${k}`, op: 'ratio', inputs: [w(k), all] }))
    const can = switchableIn(graphs)
    expect([...can].sort()).toEqual(['F:a', 'F:b', 'all', 'p:a', 'p:b'])
    // Drawn from one case alone, the other case's weight is only in the sum: one graph does not know it is on top elsewhere.
    expect(switchableIn([graphs[0]]).has('w:b')).toBe(true)
    expect(switchableIn([graphs[0]]).has('w:a')).toBe(false)
  })
})
describe('graph checks', () => {
  it('refuses an operation with no inputs listed at all', () => {
    expect(() => evaluateGraph<string>({ id: 'x', op: 'product' })).toThrow(/product cannot take 0/)
  })

  it('needs at least two inputs for a share, and exactly two for a ratio', () => {
    expect(() => evaluateGraph<string>({ id: 'x', op: 'share', inputs: [leaf('a', 1)] })).toThrow(/share cannot take 1/)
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

describe('graph behaviour', () => {
  /** Three suspects: a start (1 in N) times each one's evidence, normalised against the other two and everyone else. */
  const cases = [
    { id: 'x', start: 1 / 16000, evidence: [62000, 0.5] },
    { id: 'y', start: 1 / 16000, evidence: [3, 2] },
    { id: 'z', start: 1 / 200000, evidence: [40] },
  ]
  const rest = 0.0031
  const weight = (c: (typeof cases)[number]) => c.evidence.reduce((p, x) => p * x, c.start)
  const node = (c: (typeof cases)[number]): GraphNode<string> => ({
    id: c.id,
    op: 'share',
    inputs: [
      { id: `${c.id}:weight`, op: 'product', inputs: [leaf(`${c.id}:start`, c.start), { id: `${c.id}:evidence`, op: 'product', inputs: c.evidence.map((x, n) => leaf(`${c.id}:e${n}`, x)) }] },
      { id: `${c.id}:others`, op: 'sum', inputs: [...cases.filter((o) => o !== c).map((o) => leaf(`${c.id}:${o.id}`, weight(o))), leaf(`${c.id}:rest`, rest)] },
    ],
  })

  it('normalised cases and everyone else add up to 1', () => {
    const shares = cases.map((c) => must(evaluateGraph(node(c))))
    const total = cases.reduce((s, c) => s + weight(c), rest)
    expect(shares.reduce((a, x) => a + x, 0) + rest / total).toBeCloseTo(1, 12)
    shares.forEach((x, n) => expect(x).toBeCloseTo(weight(cases[n]) / total, 12))
  })

  it('switching a factor off is the same as leaving it out', () => {
    const on = must(evaluateGraph<string>({ id: 'p', op: 'product', inputs: [leaf('a', 3), leaf('b', 0.2)] }))
    const off = must(evaluateGraph<string>({ id: 'p', op: 'product', inputs: [leaf('a', 3), leaf('b', 0.2), { id: 'c', value: 1e6, off: true }] }))
    expect(off).toBe(on)
  })

  it('lets switched-off factors sit in a product inside a share', () => {
    const r = evaluateGraph<string>({
      id: 'n',
      op: 'share',
      inputs: [{ id: 'w', op: 'product', inputs: [leaf('p', 0.5), { id: 'e', op: 'product', inputs: [leaf('a', 4), { id: 'b', value: 100, off: true }] }] }, leaf('W', 2)],
    })
    expect(must(r)).toBe(0.5)
  })

  it('lists nodes depth first, the root first, and finds the first node with an id', () => {
    const r = evaluateGraph<string>({ id: 'r', op: 'sum', inputs: [{ id: 's', op: 'product', inputs: [leaf('a', 2), leaf('b', 3)] }, leaf('c', 4)] })
    expect(graphNodes(r).map((x) => x.node.id)).toEqual(['r', 's', 'a', 'b', 'c'])
    expect(must(r)).toBe(10)
    expect(findNode(r, 'r')).toBe(r)
    const twice = evaluateGraph<string>({ id: 'r', op: 'sum', inputs: [leaf('a', 1), leaf('a', 2)] })
    expect(must(findNode(twice, 'a')!)).toBe(1)
  })

  it('takes a single input to a sum or product as itself', () => {
    expect(must(evaluateGraph<string>({ id: 's', op: 'sum', inputs: [leaf('a', 7)] }))).toBe(7)
    expect(must(evaluateGraph<string>({ id: 'p', op: 'product', inputs: [leaf('a', 7)] }))).toBe(7)
  })

  it('lets a factor of 0 rule a case out', () => {
    expect(must(evaluateGraph<string>({ id: 'n', op: 'share', inputs: [{ id: 'w', op: 'product', inputs: [leaf('p', 0.1), leaf('alibi', 0)] }, leaf('W', 1)] }))).toBe(0)
  })

  it('does not change the nodes it is given', () => {
    const g: GraphNode<string> = { id: 'r', op: 'ratio', inputs: [leaf('a', 1), leaf('b', 4)] }
    const copy = JSON.parse(JSON.stringify(g))
    evaluateGraph(g)
    expect(g).toEqual(copy)
  })
})

describe('random graphs', () => {
  /** Seeded, so a failure can be found again. */
  const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const r = random(2802)
  let next = 0
  /** A random graph: leaves 0.1–10, and sums, products and ratios over them. */
  const build = (depth: number): GraphNode<string> => {
    const id = `n${next++}`
    if (depth === 0 || r() < 0.3) return leaf(id, 0.1 + r() * 9.9)
    const op = (['sum', 'product', 'ratio'] as const)[Math.floor(r() * 3)]
    const n = op === 'ratio' ? 2 : 1 + Math.floor(r() * 3)
    return { id, op, inputs: Array.from({ length: n }, () => build(depth - 1)) }
  }
  /** Worked out by hand, straight from the definitions. */
  const direct = (g: GraphNode<string>): number => {
    if (!g.op) return g.value!
    const xs = g.inputs!.map(direct)
    return g.op === 'sum' ? xs.reduce((a, x) => a + x, 0) : g.op === 'product' ? xs.reduce((a, x) => a * x, 1) : xs[0] / xs[1]
  }
  const count = (g: GraphNode<string>): number => 1 + (g.inputs ?? []).reduce((a, x) => a + count(x), 0)

  it('gives the value worked out straight from the definitions, and keeps every node', () => {
    for (let n = 0; n < 200; n++) {
      const g = build(4)
      const res = evaluateGraph(g)
      expect(must(res), g.id).toBeCloseTo(direct(g), 9)
      expect(graphNodes(res)).toHaveLength(count(g))
      for (const x of graphNodes(res)) expect(findNode(res, x.node.id)).toBe(x)
    }
  })

  it('a share always lands between 0 and 1 for positive weights, and rises with the case’s own weight', () => {
    for (let n = 0; n < 200; n++) {
      const [x, w] = [r() * 1000, r() * 10]
      const share = must(applyOp('share', [x, w]))
      expect(share).toBeGreaterThan(0)
      expect(share).toBeLessThanOrEqual(1)
      expect(must(applyOp('share', [x * 2, w]))).toBeGreaterThanOrEqual(share)
      // Scaling every weight alike changes nothing.
      expect(must(applyOp('share', [x * 3, w * 3]))).toBeCloseTo(share, 12)
    }
  })
})

describe('vectors: Bayes over every case at once', () => {
  // Three cases' weights: a alone, the others side by side.
  const w = (key: string, value: number): GraphNode<string> => ({ id: `w:${key}`, key, value })
  const others: GraphNode<string> = { id: 'others', op: 'vector', inputs: [w('b', 3), w('c', 4)] }
  const norm: GraphNode<string> = { id: 'norm', op: 'normalise', inputs: [w('a', 1), others] }
  const pick = (keys: string[]): GraphNode<string> => ({ id: 'pick', op: 'select', pick: keys, inputs: [norm] })

  it('vector puts its inputs side by side, a vector in place, its value their sum', () => {
    const r = evaluateGraph(others)
    expect(r.entries).toEqual([{ key: 'b', value: 3 }, { key: 'c', value: 4 }])
    expect(must(r)).toBe(7)
  })

  it('normalise divides every entry by their sum, so they add up to 1', () => {
    const r = evaluateGraph(norm)
    expect(r.entries!.map((x) => x.key)).toEqual(['a', 'b', 'c'])
    expect(r.entries!.map((x) => x.value)).toEqual([1 / 8, 3 / 8, 4 / 8])
    expect(must(r)).toBe(1)
  })

  it('select picks entries by name, and adds up several; the same as a share of the weights', () => {
    expect(must(evaluateGraph(pick(['a'])))).toBe(must(applyOp('share', [1, 3, 4])))
    expect(must(evaluateGraph(pick(['b', 'c'])))).toBeCloseTo(7 / 8, 15)
    expect(evaluateGraph(pick(['a'])).entries).toBeUndefined()
  })

  it('refuses a name not in the vector, and a select from a number', () => {
    expect(() => evaluateGraph(pick(['d']))).toThrow(/d not in the vector/)
    expect(() => evaluateGraph({ id: 's', op: 'select', pick: ['a'], inputs: [w('a', 1)] })).toThrow(/needs a vector/)
  })

  it('none of them can be switched off: no input leaves them as they are', () => {
    for (const op of ['vector', 'normalise', 'select'] as const) expect(canSwitch(op, 0)).toBe(false)
  })

  it('their formulas: side by side, normalised, picked', () => {
    expect(opLatex('vector', ['a', 'W'])).toBe('\\left(a,\\ W\\right)')
    expect(opLatex('normalise', ['a', 'W'])).toBe('\\frac{\\left(a,\\ W\\right)}{\\lVert \\left(a,\\ W\\right) \\rVert_1}')
    expect(opLatex('select', ['x'])).toBe('{x}_{i}')
  })
})
