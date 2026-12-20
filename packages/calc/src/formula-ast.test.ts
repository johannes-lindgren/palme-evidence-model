import { describe, expect, it } from 'vitest'
import { evaluateChain, evaluateTrees, formulaOf, symbolsFor, toLatex, variablesOf, varKey, type CalcTree, type Expr, type Step, type Vector, ok } from './index'

/** The expression tree (AST) a chain is turned into, node by node, and how it is written. */

const values = { a: 2, b: 3, c: 4, d: 5, p: 0.25 }
const f = (...steps: Step<string>[]) => formulaOf(evaluateChain<string>({ steps }, values))
const tex = (...steps: Step<string>[]) => toLatex(f(...steps), { variable: (v) => v.id })
const start = (id: string, oneMinus?: boolean): Step<string> => ({ op: 'start', title: '', value: { input: id, oneMinus }, unit: '' })
const by = (op: 'times' | 'divide' | 'plus' | 'minus' | 'min' | 'max', x: number | string): Step<string> => ({ op, title: '', by: typeof x === 'number' ? x : { input: x } })
const v = (id: string): Expr => ({ kind: 'var', source: 'input', id, value: ok(values[id as keyof typeof values]) })

describe('the expression tree', () => {
  it('is a single variable for a chain that only starts', () => {
    expect(f(start('a'))).toEqual(v('a'))
  })

  it('keeps numbers as numbers among the factors', () => {
    expect(f(start('a'), by('times', 2), by('divide', 'b'))).toEqual({ kind: 'frac', num: [v('a'), { kind: 'num', value: 2 }], den: [v('b')] })
  })

  it('flips a fraction for its reciprocal', () => {
    expect(f(start('a'), by('divide', 'b'), { op: 'reciprocal', title: '', unit: '' })).toEqual({ kind: 'frac', num: [v('b')], den: [v('a')] })
  })

  it('gives back the variable for the reciprocal of a reciprocal', () => {
    const r: Step<string> = { op: 'reciprocal', title: '', unit: '' }
    expect(f(start('a'), r, r)).toEqual(v('a'))
  })

  it('keeps 1 − p as its own node, holding p itself', () => {
    expect(f(start('a'), { op: 'times', title: '', by: { input: 'p', oneMinus: true } })).toEqual({
      kind: 'frac',
      num: [v('a'), { kind: 'oneMinus', x: v('p') }],
      den: [],
    })
  })

  it('lays additions and subtractions out as one sum, each term marked', () => {
    const e = f(start('a'), by('minus', 'b'), by('plus', 'c'), by('minus', 1))
    expect(e.kind).toBe('sum')
    expect(e.kind === 'sum' && e.terms.map((t) => !!t.minus)).toEqual([false, true, false, true])
  })

  it('puts a sum that is multiplied inside the fraction, not the other way round', () => {
    const e = f(start('a'), by('plus', 'b'), by('divide', 'c'))
    expect(e).toEqual({ kind: 'frac', num: [{ kind: 'sum', terms: [{ x: v('a') }, { x: v('b'), minus: undefined }] }], den: [v('c')] })
  })

  it('keeps a bell curve’s value, centre and SD as its three children', () => {
    const e = f(start('a'), { op: 'normal', title: '', centre: { input: 'b' }, sd: 2, form: 'density' })
    expect(e).toEqual({ kind: 'normal', x: v('a'), centre: v('b'), sd: { kind: 'num', value: 2 }, density: true })
  })

  it('does not change the evaluated chain it is made from, and gives the same tree each time', () => {
    const r = evaluateChain<string>({ steps: [start('a'), by('times', 'b'), by('plus', 1), { op: 'sqrt', title: '' }] }, values)
    const before = JSON.parse(JSON.stringify(r))
    const once = formulaOf(r)
    expect(formulaOf(r)).toEqual(once)
    expect(JSON.parse(JSON.stringify(r))).toEqual(before)
  })
})

describe('writing the tree in LaTeX', () => {
  it('raises to a power: a yearly chance over n years, with 1 − p bracketed', () => {
    const steps: Step<string>[] = [start('p', true), { op: 'power', title: '', by: { input: 'b' } }]
    expect(f(...steps)).toEqual({ kind: 'pow', x: { kind: 'oneMinus', x: v('p') }, exp: v('b') })
    expect(tex(...steps)).toBe('\\left(1 - p\\right)^{b}')
    expect(evaluateChain<string>({ steps }, values)).toMatchObject(ok(0.75 ** 3))
    expect(variablesOf(f(...steps)).map(varKey)).toEqual(['input:p', 'input:b'])
  })

  it('needs no brackets under a root, but brackets a sum that is squared', () => {
    expect(tex(start('a'), by('plus', 'b'), { op: 'sqrt', title: '' })).toBe('\\sqrt{a + b}')
    expect(tex(start('a'), by('plus', 'b'), { op: 'square', title: '' })).toBe('\\left(a + b\\right)^{2}')
  })

  it('writes a fraction under a root, and brackets a squared 1 − p', () => {
    expect(tex(start('a'), by('divide', 'b'), { op: 'sqrt', title: '' })).toBe('\\sqrt{\\frac{a}{b}}')
    expect(tex(start('p', true), { op: 'square', title: '' })).toBe('\\left(1 - p\\right)^{2}')
  })

  it('brackets a constant that is squared', () => {
    const steps: Step<string>[] = [{ op: 'start', title: '', value: { constant: Math.sqrt(Math.PI / 2), tex: '\\sqrt{\\pi/2}' }, unit: '' }, { op: 'square', title: '' }]
    expect(tex(...steps)).toBe('\\left(\\sqrt{\\pi/2}\\right)^{2}')
  })

  it('takes away 1 − p in brackets', () => {
    expect(tex(start('a'), { op: 'minus', title: '', by: { input: 'p', oneMinus: true } })).toBe('a - \\left(1 - p\\right)')
  })

  it('writes min and max with a fraction inside, and multiplies them without brackets', () => {
    expect(tex(start('a'), by('divide', 'b'), by('min', 'c'))).toBe('\\min\\left(\\frac{a}{b},\\ c\\right)')
    expect(tex(start('a'), by('max', 'b'), by('times', 'c'))).toBe('\\max\\left(a,\\ b\\right) \\cdot c')
  })

  it('brackets a 1 − p SD in front of the density', () => {
    expect(tex(start('a'), { op: 'normal', title: '', centre: { input: 'b' }, sd: { input: 'p', oneMinus: true }, form: 'density' })).toBe(
      '\\frac{1}{\\left(1 - p\\right)\\sqrt{2\\pi}} e^{-\\frac{1}{2}\\left(\\frac{a - b}{1 - p}\\right)^{2}}',
    )
  })

  it('writes the bell curve of a sum with the centre taken away at the end', () => {
    expect(tex(start('a'), by('plus', 'b'), { op: 'normal', title: '', centre: { input: 'c' }, sd: { input: 'd' } })).toBe('e^{-\\frac{1}{2}\\left(\\frac{a + b - c}{d}\\right)^{2}}')
  })
})

describe('variables of the tree', () => {
  it('reads a bell curve’s value first, then its centre, then its SD', () => {
    const e = f(start('a'), { op: 'normal', title: '', centre: { input: 'c' }, sd: { input: 'b' } })
    expect(variablesOf(e).map(varKey)).toEqual(['input:a', 'input:c', 'input:b'])
  })

  it('finds the variable under 1 − p, once, though p is also used as it is', () => {
    const e = f(start('p'), { op: 'times', title: '', by: { input: 'p', oneMinus: true } })
    expect(variablesOf(e).map(varKey)).toEqual(['input:p'])
  })

  it('lists an average’s vector first, then the inputs of its chain; the entry itself is no variable', () => {
    const ages: Vector<string> = { id: 'n', title: 'Men', unit: 'men', symbol: 'n', key: { title: 'Age', unit: 'years' }, entries: [{ key: 30.5, value: 1 }] }
    const e = f({
      op: 'average',
      title: '',
      over: ages,
      unit: '',
      of: { steps: [{ op: 'start', title: '', value: { each: true }, unit: '' }, { op: 'normal', title: '', centre: { input: 'b' }, sd: { input: 'a' } }] },
    })
    expect(variablesOf(e).map(varKey)).toEqual(['vector:n', 'input:b', 'input:a'])
    expect(variablesOf(e)[0]).toMatchObject({ symbol: 'n', value: ok(1) })
  })

  it('numbers only the variables with no symbol, in order, whatever comes between', () => {
    const trees: CalcTree<string>[] = [
      { id: 't', title: 'T', symbol: 'T', steps: [start('a')] },
      { id: 'u', title: 'U', symbols: { c: 'C', t: 'S' }, steps: [start('a'), { op: 'times', title: '', by: { ref: 't' } }, by('times', 'b'), by('times', 'c'), by('times', 'd')] },
    ]
    const e = formulaOf(evaluateTrees(trees, values).u)
    const s = symbolsFor(variablesOf(e), trees[1].symbols)
    // The chain's own symbol for the other tree (S) wins over that tree's (T).
    expect([...s.entries()]).toEqual([
      ['input:a', 'x_{1}'],
      ['ref:t', 'S'],
      ['input:b', 'x_{2}'],
      ['input:c', 'C'],
      ['input:d', 'x_{3}'],
    ])
  })
})
