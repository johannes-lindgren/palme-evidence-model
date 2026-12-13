import { describe, expect, it } from 'vitest'
import { evaluateChain, evaluateTrees, formulaOf, symbolsFor, toLatex, variablesOf, varKey, type CalcTree, type Chain, type Var } from './index'

const values = { a: 2, b: 3, c: 4, d: 5, p: 0.25 }
const latex = (c: Chain<string>, refs?: Parameters<typeof evaluateChain>[2]) => {
  const e = formulaOf(evaluateChain(c, values, refs))
  return toLatex(e, { variable: (v) => v.id })
}

describe('formulaOf and toLatex', () => {
  it('turns a run of × and ÷ into one fraction', () => {
    const c: Chain<string> = {
      steps: [
        { op: 'start', title: '', value: { input: 'a' }, unit: '' },
        { op: 'times', title: '', by: { input: 'b' } },
        { op: 'divide', title: '', by: { input: 'c' } },
        { op: 'times', title: '', by: { input: 'd' } },
      ],
    }
    expect(latex(c)).toBe('\\frac{a \\cdot b \\cdot d}{c}')
  })

  it('writes a division of a division as one fraction', () => {
    const c: Chain<string> = {
      steps: [
        { op: 'start', title: '', value: { input: 'a' }, unit: '' },
        { op: 'divide', title: '', by: { input: 'b' } },
        { op: 'divide', title: '', by: { input: 'c' } },
      ],
    }
    expect(latex(c)).toBe('\\frac{a}{b \\cdot c}')
  })

  it('writes the reciprocal as 1 over the value so far, and drops factors of 1', () => {
    const c: Chain<string> = {
      steps: [
        { op: 'start', title: '', value: { input: 'a' }, unit: '' },
        { op: 'reciprocal', title: '', unit: 'probability' },
        { op: 'times', title: '', by: { input: 'p', oneMinus: true } },
        { op: 'times', title: '', by: 1 },
      ],
    }
    // A single factor over the bar needs no brackets.
    expect(latex(c)).toBe('\\frac{1 - p}{a}')
  })

  it('brackets a sum that is multiplied, and not one that is added to', () => {
    const c: Chain<string> = {
      steps: [
        { op: 'start', title: '', value: { input: 'a' }, unit: '' },
        { op: 'plus', title: '', by: { input: 'b' } },
        { op: 'times', title: '', by: { input: 'c' } },
        { op: 'minus', title: '', by: 1 },
      ],
    }
    expect(latex(c)).toBe('\\left(a + b\\right) \\cdot c - 1')
  })

  it('adds the branches of a sum, and writes squares and roots', () => {
    const c: Chain<string> = {
      steps: [
        {
          op: 'sum',
          title: '',
          branches: [{ steps: [{ op: 'start', title: '', value: { input: 'a' }, unit: '' }, { op: 'square', title: '' }] }, { steps: [{ op: 'start', title: '', value: { input: 'b' }, unit: '' }, { op: 'square', title: '' }] }],
        },
        { op: 'sqrt', title: '' },
      ],
    }
    expect(latex(c)).toBe('\\sqrt{a^{2} + b^{2}}')
  })

  it('brackets the base of a power unless it is a single variable', () => {
    const c: Chain<string> = {
      steps: [
        { op: 'start', title: '', value: { input: 'a' }, unit: '' },
        { op: 'times', title: '', by: { input: 'b' } },
        { op: 'square', title: '' },
      ],
    }
    expect(latex(c)).toBe('\\left(a \\cdot b\\right)^{2}')
  })

  it('fills in the numbers when the variables are written as their values, and gives the same value', () => {
    const c: Chain<string> = {
      steps: [
        { op: 'start', title: '', value: { input: 'a' }, unit: '' },
        { op: 'times', title: '', by: { input: 'p', oneMinus: true } },
        { op: 'divide', title: '', by: { input: 'c' } },
      ],
    }
    const r = evaluateChain(c, values)
    const e = formulaOf(r)
    // The variable keeps the input (0.25), not the 1 − it the step used.
    expect(toLatex(e, { variable: (v) => String(v.value) })).toBe('\\frac{2 \\cdot \\left(1 - 0.25\\right)}{4}')
    expect(r.value).toBe((2 * (1 - 0.25)) / 4)
  })
})

describe('variables and symbols', () => {
  const shared: CalcTree<string> = {
    id: 'h',
    title: 'Handguns',
    symbol: 'H',
    steps: [
      { op: 'start', title: '', value: { input: 'a' }, unit: '' },
      { op: 'divide', title: '', by: { input: 'b' } },
    ],
  }
  const user: CalcTree<string> = {
    id: 'u',
    title: 'Uses it twice',
    symbols: { a: 'N' },
    steps: [
      { op: 'start', title: '', value: { input: 'a' }, unit: '' },
      { op: 'divide', title: '', by: { ref: 'h' } },
      { op: 'times', title: '', by: { input: 'c' } },
      { op: 'times', title: '', by: { input: 'a' } },
    ],
  }

  it('lists each variable once, in reading order (top of the fraction first), with another tree as a variable carrying its value and symbol', () => {
    const r = evaluateTrees([shared, user], values)
    const vars = variablesOf(formulaOf(r.u))
    expect(vars.map(varKey)).toEqual(['input:a', 'input:c', 'ref:h'])
    expect(vars[2]).toMatchObject({ value: 2 / 3, symbol: 'H' })
  })

  it('takes the chain’s symbol, then the other tree’s, then numbers the rest', () => {
    const r = evaluateTrees([shared, user], values)
    const e = formulaOf(r.u)
    const s = symbolsFor(variablesOf(e), user.symbols)
    expect([...s.values()]).toEqual(['N', 'x_{1}', 'H'])
    expect(toLatex(e, { variable: (v: Var) => s.get(varKey(v))! })).toBe('\\frac{N \\cdot x_{1} \\cdot N}{H}')
  })
})
