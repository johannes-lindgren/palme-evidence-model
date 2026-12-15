import { describe, expect, it } from 'vitest'
import { evaluateChain, evaluateTrees, formulaOf, symbolsFor, toLatex, variablesOf, varKey, type CalcTree, type Chain, type ChainResult, type Operand, type Step, type Var, must, ok } from './index'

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
    expect(toLatex(e, { variable: (v) => String(must(v.value!)) })).toBe('\\frac{2 \\cdot \\left(1 - 0.25\\right)}{4}')
    expect(must(r)).toBe((2 * (1 - 0.25)) / 4)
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
    expect(vars[2]).toMatchObject({ value: ok(2 / 3), symbol: 'H' })
  })

  it('takes the chain’s symbol, then the other tree’s, then numbers the rest', () => {
    const r = evaluateTrees([shared, user], values)
    const e = formulaOf(r.u)
    const s = symbolsFor(variablesOf(e), user.symbols)
    expect([...s.values()]).toEqual(['N', 'x_{1}', 'H'])
    expect(toLatex(e, { variable: (v: Var) => s.get(varKey(v))! })).toBe('\\frac{N \\cdot x_{1} \\cdot N}{H}')
  })
})

const start = (value: Operand): Step<string> => ({ op: 'start', title: '', value, unit: '' })
const ref = (value: number, symbol?: string) => () => ({ ...ok(value), unit: 'x', title: 'Other', symbol })

describe('formula edge cases', () => {
  it('writes 1 − another tree’s result, keeping the variable’s own value', () => {
    const c: Chain<string> = { steps: [start({ input: 'a' }), { op: 'times', title: '', by: { ref: 'q', oneMinus: true } }] }
    expect(latex(c, ref(0.25))).toBe('a \\cdot \\left(1 - q\\right)')
    const e = formulaOf(evaluateChain(c, values, ref(0.25, 'Q')))
    expect(variablesOf(e)).toEqual([
      { kind: 'var', source: 'input', id: 'a', value: ok(2) },
      { kind: 'var', source: 'ref', id: 'q', value: ok(0.25), symbol: 'Q', title: 'Other', unit: 'x' },
    ])
  })

  it('flattens a run of additions into one sum, and brackets what is taken away', () => {
    const c: Chain<string> = {
      steps: [start({ input: 'a' }), { op: 'plus', title: '', by: { input: 'b' } }, { op: 'minus', title: '', by: { input: 'p', oneMinus: true } }, { op: 'plus', title: '', by: { input: 'c' } }],
    }
    expect(latex(c)).toBe('a + b - \\left(1 - p\\right) + c')
    expect(variablesOf(formulaOf(evaluateChain(c, values))).map((v) => v.id)).toEqual(['a', 'b', 'p', 'c'])
  })

  it('writes a sum of one branch as that branch, but keeps the minus of a lone negated branch', () => {
    const one = (negate?: boolean): Chain<string> => ({ steps: [{ op: 'sum', title: '', branches: [{ negate, steps: [start({ input: 'a' })] }] }] })
    expect(latex(one())).toBe('a')
    expect(formulaOf(evaluateChain(one(true), values))).toEqual({ kind: 'sum', terms: [{ x: { kind: 'var', source: 'input', id: 'a', value: ok(2) }, minus: true }] })
  })

  it('writes a product of ones as 1, and 1 over a value without a 1 on top', () => {
    expect(latex({ steps: [start(1), { op: 'times', title: '', by: 1 }] })).toBe('1')
    expect(latex({ steps: [start(1), { op: 'divide', title: '', by: { input: 'a' } }] })).toBe('\\frac{1}{a}')
    expect(latex({ steps: [start({ input: 'a' }), { op: 'reciprocal', title: '', unit: '' }, { op: 'reciprocal', title: '', unit: '' }] })).toBe('a')
  })

  it('writes min and max, finds their variables, and needs no brackets to square them', () => {
    const c: Chain<string> = { steps: [start({ input: 'a' }), { op: 'max', title: '', by: { input: 'b' } }, { op: 'square', title: '' }] }
    expect(latex(c)).toBe('\\max\\left(a,\\ b\\right)^{2}')
    expect(variablesOf(formulaOf(evaluateChain(c, values))).map((v) => v.id)).toEqual(['a', 'b'])
  })

  it('brackets a negative number or a fraction when it is squared, but not a positive number', () => {
    expect(latex({ steps: [start(-2), { op: 'square', title: '' }] })).toBe('\\left(-2\\right)^{2}')
    expect(latex({ steps: [start(3), { op: 'square', title: '' }] })).toBe('3^{2}')
    expect(latex({ steps: [start({ input: 'a' }), { op: 'divide', title: '', by: { input: 'b' } }, { op: 'square', title: '' }] })).toBe('\\left(\\frac{a}{b}\\right)^{2}')
  })

  it('finds the variables under 1 − x, a square and a root', () => {
    const c: Chain<string> = {
      steps: [start({ input: 'p', oneMinus: true }), { op: 'square', title: '' }, { op: 'sqrt', title: '' }, { op: 'plus', title: '', by: { input: 'a' } }],
    }
    expect(latex(c)).toBe('\\sqrt{\\left(1 - p\\right)^{2}} + a')
    expect(variablesOf(formulaOf(evaluateChain(c, values))).map((v) => v.id)).toEqual(['p', 'a'])
  })

  it('lists a variable used twice only once', () => {
    const c: Chain<string> = { steps: [start({ input: 'a' }), { op: 'times', title: '', by: { input: 'a' } }, { op: 'plus', title: '', by: { input: 'a' } }] }
    expect(latex(c)).toBe('a \\cdot a + a')
    expect(variablesOf(formulaOf(evaluateChain(c, values)))).toHaveLength(1)
  })

  it('tidies factors of 1 inside every kind of expression', () => {
    const c: Chain<string> = {
      steps: [start({ input: 'a' }), { op: 'times', title: '', by: 1 }, { op: 'min', title: '', by: { input: 'b' } }, { op: 'normal', title: '', centre: { input: 'c' }, sd: { input: 'd' } }],
    }
    expect(latex(c)).toBe('e^{-\\frac{1}{2}\\left(\\frac{\\min\\left(a,\\ b\\right) - c}{d}\\right)^{2}}')
  })

  it('uses the given number format', () => {
    const e = formulaOf(evaluateChain({ steps: [start(0.123456), { op: 'times', title: '', by: { input: 'a' } }] }, values))
    expect(toLatex(e, { variable: (v) => v.id })).toBe('0.1235 \\cdot a')
    expect(toLatex(e, { variable: (v) => v.id, number: (x) => x.toFixed(1) })).toBe('0.1 \\cdot a')
  })

  it('keeps distinct keys for an input and a ref of the same name', () => {
    const vars: Var[] = [
      { kind: 'var', source: 'input', id: 'x', value: ok(1) },
      { kind: 'var', source: 'ref', id: 'x', value: ok(2) },
    ]
    expect(vars.map(varKey)).toEqual(['input:x', 'ref:x'])
    expect([...symbolsFor(vars).values()]).toEqual(['x_{1}', 'x_{2}'])
  })
})

describe('formulas of hand-made results', () => {
  // Results a renderer may build without evaluateChain: no ref details, no branches, an entry with no average around it.
  it('leaves out the value of a ref with none and for an entry outside an average', () => {
    const r = {
      chain: { steps: [] },
      value: NaN,
      unit: '',
      steps: [
        { step: { op: 'start', title: '', value: { ref: 'gone' }, unit: '' }, value: NaN, unit: '', inputs: [] },
        { step: { op: 'times', title: '', by: { each: true } }, value: NaN, unit: '', inputs: [] },
      ],
    } as unknown as ChainResult<string>
    const e = formulaOf(r)
    expect(e).toMatchObject({ kind: 'frac', num: [{ kind: 'var', source: 'ref', id: 'gone' }, { kind: 'num' }] })
    expect(variablesOf(e)[0].value).toBeUndefined()
  })

  it('writes a sum with no branches as an empty sum', () => {
    const r = {
      chain: { steps: [] },
      value: 0,
      unit: '',
      steps: [{ step: { op: 'sum', title: '' }, value: 0, unit: '', inputs: [] }],
    } as unknown as ChainResult<string>
    expect(formulaOf(r)).toEqual({ kind: 'sum', terms: [] })
  })
})

describe('negative numbers and number format', () => {
  const tex = (...steps: Step<string>[]) => latex({ steps })

  it('brackets a negative number after a sign or a dot, but not at the front', () => {
    expect(tex(start({ input: 'a' }), { op: 'minus', title: '', by: -2 })).toBe('a - \\left(-2\\right)')
    expect(tex(start({ input: 'a' }), { op: 'plus', title: '', by: -2 })).toBe('a + \\left(-2\\right)')
    expect(tex(start({ input: 'a' }), { op: 'times', title: '', by: -2 }, { op: 'times', title: '', by: 3 })).toBe('a \\cdot \\left(-2\\right) \\cdot 3')
    expect(tex(start(-2), { op: 'plus', title: '', by: { input: 'a' } })).toBe('-2 + a')
    // Alone over or under the fraction bar, it needs none.
    expect(tex(start(-2), { op: 'divide', title: '', by: { input: 'a' } })).toBe('\\frac{-2}{a}')
  })

  it('writes numbers to the app’s four significant figures by default', () => {
    expect(tex(start(1234567))).toBe('1235000')
    expect(tex(start(0.0000123456))).toBe('0.00001235')
    expect(tex(start(2.5))).toBe('2.5')
  })

  it('keeps a constant even when its value is 1, since it is written its own way', () => {
    expect(tex(start({ input: 'a' }), { op: 'times', title: '', by: { constant: 1, tex: 'k' } })).toBe('a \\cdot k')
  })
})
