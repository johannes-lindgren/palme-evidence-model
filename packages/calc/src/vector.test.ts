import { describe, expect, it } from 'vitest'
import { averagePoints, evaluateChain, formulaOf, normal, toLatex, variablesOf, varKey, type Chain, type Vector, must } from './index'

const values = { e: 2, s: 9, mu: 40, sd: 5 }
const tex = (c: Chain<string>) => toLatex(formulaOf(evaluateChain(c, values)), { variable: (v) => v.symbol ?? v.id })

/** Three witnesses: what each said. */
const said: Vector<string> = {
  id: 'said',
  title: 'What they said',
  unit: 'years',
  symbol: 'w',
  entries: [
    { label: 'A', value: 30, source: 'https://example.org/a' },
    { label: 'B', value: 40 },
    { label: 'C', value: 50 },
  ],
}
/** People by age: 2 aged 20.5, 1 aged 50.5. */
const byAge: Vector<string> = {
  id: 'by_age',
  title: 'People by age',
  unit: 'people',
  symbol: 'n',
  key: { title: 'Age', unit: 'years', symbol: 'a' },
  entries: [
    { key: 20.5, value: 2 },
    { key: 50.5, value: 1 },
  ],
}

describe('averages over a vector', () => {
  it('averages the values, each once, and writes 1/n Σ wᵢ', () => {
    const c: Chain<string> = { steps: [{ op: 'average', title: '', over: said, unit: 'years' }] }
    expect(must(evaluateChain(c, values))).toBe(40)
    expect(tex(c)).toBe('\\frac{1}{3} \\sum_{i=1}^{3} w_{i}')
    expect(variablesOf(formulaOf(evaluateChain(c, values))).map(varKey)).toEqual(['vector:said'])
  })

  it('weights keys by their values, runs a chain at each, and writes Σ nₐ f(a) / Σ nₐ', () => {
    const c: Chain<string> = {
      steps: [
        {
          op: 'average',
          title: '',
          over: byAge,
          unit: '',
          of: { steps: [{ op: 'start', title: '', value: { each: true }, unit: 'years' }, { op: 'normal', title: '', centre: { input: 'mu' }, sd: { input: 'sd' } }] },
        },
      ],
    }
    const want = (2 * normal(20.5, 40, 5) + normal(50.5, 40, 5)) / 3
    expect(must(evaluateChain(c, values))).toBeCloseTo(want, 12)
    expect(tex(c)).toBe('\\frac{\\sum_{a} n_{a} \\cdot e^{-\\frac{1}{2}\\left(\\frac{a - mu}{sd}\\right)^{2}}}{\\sum_{a} n_{a}}')
    // The vector is a variable, listed first; the curve's inputs follow.
    expect(variablesOf(formulaOf(evaluateChain(c, values))).map(varKey)).toEqual(['vector:by_age', 'input:mu', 'input:sd'])
  })

  it('refuses { each } outside an average', () => {
    expect(() => evaluateChain({ steps: [{ op: 'start', title: '', value: { each: true }, unit: '' }] }, values)).toThrow()
  })
})

describe('bell curve, min and constants', () => {
  it('is 1 at the centre as a fit, and integrates to 1 as a density', () => {
    expect(normal(40, 40, 5)).toBe(1)
    let area = 0
    for (let x = 0; x < 80; x += 0.01) area += normal(x, 40, 5, 'density') * 0.01
    expect(area).toBeCloseTo(1, 4)
  })

  it('writes the density with its 1/(σ√(2π)) in front', () => {
    const c: Chain<string> = { steps: [{ op: 'start', title: '', value: { input: 'mu' }, unit: '' }, { op: 'normal', title: '', centre: 38, sd: { input: 'sd' }, form: 'density' }] }
    expect(must(evaluateChain(c, values))).toBeCloseTo(normal(40, 38, 5, 'density'), 12)
    expect(tex(c)).toBe('\\frac{1}{sd\\sqrt{2\\pi}} e^{-\\frac{1}{2}\\left(\\frac{mu - 38}{sd}\\right)^{2}}')
  })

  it('takes the smaller with min, writes a constant its own way, and uses an earlier named step', () => {
    // σ = √(T² − min(s, T)²), with T = e·√(π/2) named and used again in the second branch.
    const c: Chain<string> = {
      symbols: { T: 'T' },
      steps: [
        {
          op: 'sum',
          title: '',
          branches: [
            { steps: [{ op: 'start', title: '', value: { input: 'e' }, unit: '' }, { op: 'times', title: '', by: { constant: Math.sqrt(Math.PI / 2), tex: '\\sqrt{\\pi/2}' }, id: 'T' }, { op: 'square', title: '' }] },
            { negate: true, steps: [{ op: 'start', title: '', value: { input: 's' }, unit: '' }, { op: 'min', title: '', by: { ref: 'T' } }, { op: 'square', title: '' }] },
          ],
        },
        { op: 'sqrt', title: '' },
      ],
    }
    const T = 2 * Math.sqrt(Math.PI / 2)
    expect(must(evaluateChain(c, values))).toBeCloseTo(Math.sqrt(T * T - T * T), 12)
    expect(tex(c)).toBe('\\sqrt{\\left(e \\cdot \\sqrt{\\pi/2}\\right)^{2} - \\min\\left(s,\\ T\\right)^{2}}')
  })
})

describe('a vector whose entries are parameters', () => {
  const heights: Vector<string> = { id: 'h', title: 'Witness heights', unit: 'cm', entries: [{ label: 'A', value: 170, input: 'a' }, { label: 'B', value: 180, input: 'b' }] }
  const avg: Chain<string> = { steps: [{ op: 'average', title: 'Average', over: heights, unit: 'cm' }] }

  it('reads each entry from its parameter, and lists them as what the average reads', () => {
    const r = evaluateChain(avg, { a: 190, b: 180 })
    expect(must(r)).toBe(185)
    expect(r.steps[0].inputs).toEqual(['a', 'b'])
  })

  it('cannot be worked out while a parameter has no value or one outside its range', () => {
    expect(evaluateChain(avg, { a: 190 }).ok).toBe(false)
    expect(evaluateChain(avg, { a: 190, b: 999 }, undefined, { b: { max: 250 } }).ok).toBe(false)
  })
})

describe('vector edge cases', () => {
  it('averages keys weighted by their values, and gives NaN for an entry with no key', () => {
    expect(averagePoints(byAge)).toEqual([
      { x: 20.5, w: 2 },
      { x: 50.5, w: 1 },
    ])
    expect(must(evaluateChain<string>({ steps: [{ op: 'average', title: '', over: byAge, unit: 'years' }] }, values))).toBeCloseTo((2 * 20.5 + 50.5) / 3, 12)
    const missing: Vector<string> = { ...byAge, entries: [{ value: 1 }] }
    expect(averagePoints(missing)[0].x).toBeNaN()
  })

  it('gives an error for the average of nothing, and runs no inner chain', () => {
    const empty: Vector<string> = { ...said, entries: [] }
    const r = evaluateChain<string>({ steps: [{ op: 'average', title: '', over: empty, unit: '', of: { steps: [{ op: 'start', title: '', value: { each: true }, unit: '' }] } }] }, values)
    expect(r).toMatchObject({ ok: false, error: { kind: 'divideByZero' } })
    expect(r.steps[0].inner).toBeUndefined()
  })

  it('lists an inner chain’s inputs on the average step, each once, then the ones it shows', () => {
    const r = evaluateChain<string>(
      {
        steps: [
          {
            op: 'average',
            title: '',
            over: said,
            unit: '',
            show: ['e', 'mu'],
            of: { steps: [{ op: 'start', title: '', value: { each: true }, unit: '' }, { op: 'normal', title: '', centre: { input: 'mu' }, sd: { input: 'mu' } }] },
          },
        ],
      },
      values,
    )
    expect(r.steps[0].inputs).toEqual(['mu', 'e'])
  })

  it('writes the key as "a" when the vector names no symbol for it', () => {
    const plain: Vector<string> = { ...byAge, key: { title: 'Age', unit: 'years' } }
    expect(tex({ steps: [{ op: 'average', title: '', over: plain, unit: '' }] })).toBe('\\frac{\\sum_{a} n_{a} \\cdot a}{\\sum_{a} n_{a}}')
    expect(
      tex({ steps: [{ op: 'average', title: '', over: plain, unit: '', of: { steps: [{ op: 'start', title: '', value: { each: true }, unit: '' }, { op: 'times', title: '', by: 2 }] } }] }),
    ).toBe('\\frac{\\sum_{a} n_{a} \\cdot a \\cdot 2}{\\sum_{a} n_{a}}')
  })

  it('is 1 at the centre as a fit, the peak height as a density, and symmetric', () => {
    expect(normal(40, 40, 5)).toBe(1)
    expect(normal(40, 40, 5, 'density')).toBeCloseTo(1 / (5 * Math.sqrt(2 * Math.PI)), 12)
    // Symmetric about the centre.
    expect(normal(30, 40, 5)).toBeCloseTo(normal(50, 40, 5), 12)
  })
})
