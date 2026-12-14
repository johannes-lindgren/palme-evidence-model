import { describe, expect, it } from 'vitest'
import { averagePoints, evaluateChain, evaluateTrees, formulaOf, normal, type CalcTree, type Chain, type Expr, type RefLookup, type Vector } from './index'

/**
 * Works a formula out on its own, from the values its variables carry. The formula a reader sees must give the
 * same number as the boxes it stands for, so every chain below is checked both ways.
 */
function valueOf(e: Expr, each?: number): number {
  const go = (x: Expr) => valueOf(x, each)
  switch (e.kind) {
    case 'num':
    case 'const':
      return e.value
    case 'var':
      return e.value
    case 'each':
      return each ?? NaN
    case 'oneMinus':
      return 1 - go(e.x)
    case 'sum':
      return e.terms.reduce((s, t) => (t.minus ? s - go(t.x) : s + go(t.x)), 0)
    case 'frac':
      return e.num.reduce((p, x) => p * go(x), 1) / e.den.reduce((p, x) => p * go(x), 1)
    case 'square':
      return go(e.x) ** 2
    case 'sqrt':
      return Math.sqrt(go(e.x))
    case 'minmax':
      return Math[e.fn](go(e.a), go(e.b))
    case 'normal':
      return normal(go(e.x), go(e.centre), go(e.sd), e.density ? 'density' : 'fit')
    case 'avg': {
      const points = averagePoints(e.of.vector as Vector<unknown>)
      const total = points.reduce((s, p) => s + p.w, 0)
      return points.reduce((s, p) => s + p.w * (e.body ? valueOf(e.body, p.x) : p.x), 0) / total
    }
  }
}

const values = { a: 2, b: 3, c: 4, d: 5, p: 0.25, mu: 40, sd: 6 }
const s = (title = '') => ({ title })
const start = (value: number | { input: string; oneMinus?: boolean }) => ({ op: 'start' as const, ...s(), value, unit: '' })
const witnesses: Vector<string> = { id: 'w', title: 'Witnesses', unit: 'years', symbol: 'w', entries: [{ value: 35 }, { value: 42 }, { value: 50 }] }
const ages: Vector<string> = {
  id: 'n',
  title: 'Men by age',
  unit: 'men',
  symbol: 'n',
  key: { title: 'Age', unit: 'years', symbol: 'a' },
  entries: [
    { key: 30.5, value: 120 },
    { key: 40.5, value: 100 },
    { key: 50.5, value: 80 },
  ],
}
const other: RefLookup = (id) => ({ value: id === 'q' ? 0.4 : 7, unit: '', title: id })

const chains: Record<string, Chain<string>> = {
  'times and divide': { steps: [start({ input: 'a' }), { op: 'times', ...s(), by: { input: 'b' } }, { op: 'divide', ...s(), by: { input: 'c' } }, { op: 'times', ...s(), by: 0.5 }] },
  'divide a division': { steps: [start({ input: 'a' }), { op: 'divide', ...s(), by: { input: 'b' } }, { op: 'divide', ...s(), by: { input: 'c' } }] },
  'plus, minus and 1 − p': {
    steps: [start({ input: 'a' }), { op: 'plus', ...s(), by: { input: 'b' } }, { op: 'minus', ...s(), by: { input: 'p', oneMinus: true } }, { op: 'times', ...s(), by: { input: 'd' } }],
  },
  'reciprocal of a sum': { steps: [start({ input: 'a' }), { op: 'plus', ...s(), by: { input: 'b' } }, { op: 'reciprocal', ...s(), unit: '' }] },
  reciprocal: { steps: [start({ input: 'a' }), { op: 'times', ...s(), by: { input: 'b' } }, { op: 'reciprocal', ...s(), unit: 'probability' }, { op: 'times', ...s(), by: { input: 'c' } }] },
  'square and root': { steps: [start({ input: 'a' }), { op: 'minus', ...s(), by: 5 }, { op: 'square', ...s() }, { op: 'plus', ...s(), by: { input: 'd' } }, { op: 'sqrt', ...s() }] },
  'min and max': { steps: [start({ input: 'a' }), { op: 'max', ...s(), by: { input: 'b' } }, { op: 'min', ...s(), by: { input: 'c' } }, { op: 'times', ...s(), by: { input: 'd' } }] },
  'refs and 1 − ref': { steps: [{ op: 'start', ...s(), value: { ref: 'q' }, unit: '' }, { op: 'divide', ...s(), by: { ref: 'q', oneMinus: true } }, { op: 'times', ...s(), by: { ref: 'r' } }] },
  constant: { steps: [start({ input: 'd' }), { op: 'times', ...s(), by: { constant: Math.sqrt(Math.PI / 2), tex: '\\sqrt{\\pi/2}' } }] },
  'fit and density': {
    steps: [
      { op: 'sum', ...s(), branches: [{ steps: [start({ input: 'mu' }), { op: 'normal', ...s(), centre: 38, sd: { input: 'sd' } }] }, { steps: [start(44), { op: 'normal', ...s(), centre: { input: 'mu' }, sd: { input: 'sd' }, form: 'density' }] }] },
    ],
  },
  'sum with a negated branch': {
    steps: [
      { op: 'sum', ...s(), branches: [{ steps: [start({ input: 'c' }), { op: 'times', ...s(), by: { input: 'd' } }] }, { negate: true, steps: [start({ input: 'a' }), { op: 'plus', ...s(), by: 1 }] }, { steps: [start({ input: 'b' })] }] },
      { op: 'divide', ...s(), by: 2 },
    ],
  },
  'average of values': { steps: [{ op: 'average', ...s(), over: witnesses, unit: 'years' }, { op: 'minus', ...s(), by: { input: 'mu' } }] },
  'weighted average of a chain at each key': {
    steps: [{ op: 'average', ...s(), over: ages, unit: '', of: { steps: [{ op: 'start', ...s(), value: { each: true }, unit: 'years' }, { op: 'normal', ...s(), centre: { input: 'mu' }, sd: { input: 'sd' } }] } }],
  },
  'average of a chain at each value': {
    steps: [{ op: 'average', ...s(), over: witnesses, unit: '', of: { steps: [{ op: 'start', ...s(), value: { each: true }, unit: '' }, { op: 'minus', ...s(), by: { input: 'mu' } }, { op: 'square', ...s() }] } }, { op: 'sqrt', ...s() }],
  },
}

describe('a formula gives the same value as its chain', () => {
  for (const [name, chain] of Object.entries(chains))
    it(name, () => {
      const r = evaluateChain(chain, values, other)
      expect(Number.isFinite(r.value)).toBe(true)
      expect(valueOf(formulaOf(r))).toBeCloseTo(r.value, 10)
    })

  it('also across trees, where one uses another’s result and a named step', () => {
    const trees: CalcTree<string>[] = [
      { id: 'guns', title: 'Guns', steps: [start({ input: 'c' }), { op: 'times', ...s(), by: { input: 'd' }, id: 'twenty' }, { op: 'plus', ...s(), by: 1 }] },
      { id: 'use', title: 'Use', steps: [{ op: 'start', ...s(), value: { ref: 'guns' }, unit: '' }, { op: 'divide', ...s(), by: { ref: 'twenty' } }, { op: 'times', ...s(), by: { ref: 'guns', oneMinus: true } }] },
    ]
    const r = evaluateTrees(trees, values)
    expect(r.use.value).toBeCloseTo((21 / 20) * (1 - 21), 12)
    for (const t of Object.values(r)) expect(valueOf(formulaOf(t))).toBeCloseTo(t.value, 10)
  })
})
