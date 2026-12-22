import { describe, expect, it } from 'vitest'
import { chipLatex, constantOf, evaluateTrees, OPERATORS, paramsOf, resolve, toLatex, type CalcTree, type Chain, type Expr, type Vector, ok } from './index'
import { chipOf } from './resolve'

const label = (l: string) => l.toUpperCase()
/** A branch that is one parameter, with no title of its own (titled, it would be named). */
const start = (input: string, title?: string): Chain<string> => ({ ...(title !== undefined && { title }), steps: [{ op: 'start', title: input, value: { input }, unit: '' }] })
const values = { a: 2, b: 3, c: 5, d: 7 }

/** (a + b) ÷ c, with a + b named (an id) or not. */
const abc = (named: boolean): CalcTree<string> => ({
  id: 'top',
  title: 'top',
  steps: [
    { op: 'sum', title: 'a plus b', branches: [start('a'), start('b')], ...(named && { id: 'x' }) },
    { op: 'divide', title: 'over c', by: { input: 'c' } },
  ],
})

const run = (trees: CalcTree<string>[], root: string) => resolve(evaluateTrees(trees, values)[root], label)
const latexOf = (e: Expr, symbols: Record<string, string>) => toLatex(e, { variable: (v) => symbols[`${v.source}:${v.id}`] ?? v.id })

describe('one box per named value', () => {
  it('(a + b) ÷ c with a + b unnamed: one box, inputs a, b and c, its expression the whole formula', () => {
    const r = run([abc(false)], 'top')
    expect(Object.keys(r.boxes)).toEqual(['top'])
    const top = r.boxes.top
    expect(top.inputs).toEqual(['input:a', 'input:b', 'input:c'])
    expect(top.value).toEqual(ok(1))
    expect(latexOf(top.expr, top.symbols)).toBe('\\frac{x_{1} + x_{2}}{x_{3}}')
  })

  it('name a + b as x, and it is two boxes: x = a + b, then x ÷ c', () => {
    const r = run([abc(true)], 'top')
    expect(Object.keys(r.boxes).sort()).toEqual(['top', 'x'])
    expect(r.boxes.x.inputs).toEqual(['input:a', 'input:b'])
    expect(r.boxes.x.value).toEqual(ok(5))
    expect(r.boxes.x.title).toBe('A PLUS B')
    expect(r.boxes.top.inputs).toEqual(['ref:x', 'input:c'])
    expect(latexOf(r.boxes.top.expr, r.boxes.top.symbols)).toBe('\\frac{x_{1}}{x_{2}}')
  })

  it('an unnamed branch is inlined; a branch with an id is a box of its own', () => {
    const tree: CalcTree<string> = {
      id: 'top',
      title: 'top',
      steps: [{ op: 'product', title: 'both', branches: [{ ...start('a'), id: 'pa' }, start('b')] }],
    }
    const r = run([tree], 'top')
    expect(Object.keys(r.boxes).sort()).toEqual(['pa', 'top'])
    expect(r.boxes.top.inputs).toEqual(['ref:pa', 'input:b'])
    expect(r.boxes.pa.inputs).toEqual(['input:a'])
  })

  it('a branch with a title of its own is named too; an empty title is no name', () => {
    const tree: CalcTree<string> = {
      id: 'top',
      title: 'top',
      steps: [{ op: 'sum', title: 'both', branches: [start('a', 'Case A'), start('b', ''), start('c')] }],
    }
    const r = run([tree], 'top')
    expect(Object.keys(r.boxes).sort()).toEqual(['top', 'top.1'])
    expect(r.boxes['top.1'].title).toBe('CASE A')
    expect(r.boxes.top.inputs).toEqual(['ref:top.1', 'input:b', 'input:c'])
  })

  it('a step that is a piece of evidence is its own box, to switch it off; switched off, it counts as nothing', () => {
    const tree: CalcTree<string> = {
      id: 'top',
      title: 'top',
      steps: [
        { op: 'product', title: 'both', branches: [{ steps: [{ op: 'start', title: 'Gun', line: 'why', value: { input: 'a' }, unit: '', evidence: 'gun' }] }, start('b')] },
        { op: 'times', title: 'Age', by: { input: 'c' }, evidence: 'age' },
        { op: 'plus', title: 'p', by: { input: 'd' } },
      ],
    }
    const on = run([tree], 'top')
    expect(Object.keys(on.boxes).sort()).toEqual(['top', 'top.1', 'top.2'])
    expect(on.boxes['top.1']).toMatchObject({ title: 'GUN', description: 'WHY', evidence: 'gun', value: ok(2) })
    expect(on.boxes['top.2']).toMatchObject({ title: 'AGE', evidence: 'age', value: ok(30) })
    expect(on.boxes.top.inputs).toEqual(['ref:top.2', 'input:d'])
    const off = resolve(evaluateTrees([tree], { ...values, 'off:gun': 1 }).top, label)
    expect(off.boxes['top.1']).toMatchObject({ off: true, value: ok(1) })
  })

  it('another tree used is a box, and nested names nest: each box’s inputs are the nearest named values only', () => {
    const inner: CalcTree<string> = { id: 'inner', title: 'inner', symbol: 'I', steps: [{ op: 'sum', title: 's', id: 'ab', branches: [start('a'), start('b')] }, { op: 'times', title: 't', by: { input: 'c' } }] }
    const outer: CalcTree<string> = { id: 'outer', title: 'outer', steps: [{ op: 'start', title: 'from inner', value: { ref: 'inner' }, unit: '' }, { op: 'plus', title: 'p', by: { input: 'd' } }] }
    const r = run([inner, outer], 'outer')
    expect(Object.keys(r.boxes).sort()).toEqual(['ab', 'inner', 'outer'])
    expect(r.boxes.outer.inputs).toEqual(['ref:inner', 'input:d'])
    expect(r.boxes.inner.inputs).toEqual(['ref:ab', 'input:c'])
    expect(r.boxes.ab.inputs).toEqual(['input:a', 'input:b'])
    expect(r.boxes.outer.value).toEqual(ok(32))
    // The other tree's own symbol, in the formula that uses it.
    expect(r.boxes.outer.symbols['ref:inner']).toBe('I')
    // Another tree, used here: drawn where it is used, folded unless the view opens it. A named step of the tree is not.
    expect(r.boxes.inner.reused).toBe(true)
    expect(r.boxes.ab.reused).toBeUndefined()
  })

  it('a calculation used twice is one box', () => {
    const shared: CalcTree<string> = { id: 'shared', title: 'shared', steps: [{ op: 'start', title: 's', value: { input: 'a' }, unit: '' }, { op: 'square', title: 'sq' }] }
    const top: CalcTree<string> = {
      id: 'top',
      title: 'top',
      steps: [{ op: 'sum', title: 'both', branches: [{ steps: [{ op: 'start', title: 'one', value: { ref: 'shared' }, unit: '' }] }, { steps: [{ op: 'start', title: 'two', value: { ref: 'shared' }, unit: '' }] }] }],
    }
    const r = run([shared, top], 'top')
    expect(Object.keys(r.boxes).sort()).toEqual(['shared', 'top'])
    expect(r.boxes.top.inputs).toEqual(['ref:shared'])
  })

  it('boxes and formulas split at the same names: a box’s formula names exactly its input boxes', () => {
    const r = run([abc(true)], 'top')
    for (const box of Object.values(r.boxes)) {
      const refs = box.inputs.filter((k) => k.startsWith('ref:')).map((k) => k.slice(4))
      for (const id of refs) expect(r.boxes[id], id).toBeDefined()
    }
  })

  it('is plain data: a JSON round trip changes nothing', () => {
    const r = run([abc(true)], 'top')
    expect(JSON.parse(JSON.stringify(r))).toEqual(r)
  })
})

describe('chips', () => {
  it('a single standard operator keeps its chip', () => {
    const r = run([abc(true)], 'top')
    expect(r.boxes.x.chip).toEqual({ kind: 'op', op: 'sum' })
    expect(r.boxes.top.chip).toEqual({ kind: 'op', op: 'divide' })
  })

  it('a compound box is a formula of its own, f, whatever its own symbol', () => {
    expect(run([abc(false)], 'top').boxes.top.chip).toEqual({ kind: 'fn' })
    const g = run([{ ...abc(false), symbol: 'G', symbols: { a: 'a', b: 'b', c: 'c' } }], 'top').boxes.top
    expect(g.chip).toEqual({ kind: 'fn' })
  })

  it('a value is no operation', () => {
    expect(run([{ id: 'v', title: 'v', steps: [{ op: 'start', title: 'v', value: { input: 'a' }, unit: '' }] }], 'v').boxes.v.chip).toEqual({ kind: 'value' })
  })

  it('the share and E[Beta] keep their own chips', () => {
    const share: CalcTree<string> = { id: 's', title: 's', steps: [{ op: 'share', title: 'share', branches: [start('a'), start('b'), start('c')] }] }
    expect(run([share], 's').boxes.s.chip).toEqual({ kind: 'op', op: 'share' })
    const beta: CalcTree<string> = { id: 'q', title: 'q', steps: [{ op: 'beta', title: 'x of n', count: 'a' }] }
    expect(resolve(evaluateTrees([beta], { a: 1, a_total: 9 }).q, label).boxes.q.chip).toEqual({ kind: 'op', op: 'beta' })
  })

  it('an average stays an average, whatever it averages: never written out as a sum over n', () => {
    const over: Vector<string> = { id: 'w', title: 'what they said', unit: 'years', entries: [{ value: 30 }, { value: 40 }] }
    const plain: CalcTree<string> = { id: 'm', title: 'm', steps: [{ op: 'average', title: 'mean', over, unit: 'years' }] }
    const r = run([plain], 'm')
    expect(r.boxes.m.chip).toEqual({ kind: 'op', op: 'average' })
    expect(r.boxes.m.expr.kind).toBe('avg')
    expect(r.boxes.m.value).toEqual(ok(35))
    // The data list it reads, as given.
    expect(r.vectors.w.title).toBe('what they said')
    const fitted: CalcTree<string> = {
      id: 'f',
      title: 'f',
      steps: [{ op: 'average', title: 'mean fit', over, unit: '', of: { steps: [{ op: 'start', title: 'x', value: { each: true }, unit: '' }, { op: 'normal', title: 'fit', centre: { input: 'c' }, sd: { input: 'd' } }] } }],
    }
    expect(run([fitted], 'f').boxes.f.chip).toEqual({ kind: 'op', op: 'average' })
  })
})

describe('a power’s chip', () => {
  it('is the power operator when both are plain values, else a plain f', () => {
    const v = (id: string): Expr => ({ kind: 'var', source: 'input', id })
    expect(chipOf({ kind: 'pow', x: v('p'), exp: v('n') })).toEqual({ kind: 'op', op: 'power' })
    expect(chipOf({ kind: 'pow', x: { kind: 'oneMinus', x: v('p') }, exp: v('n') })).toEqual({ kind: 'fn' })
  })

  it('a constant raised to a power has its value worked out', () => {
    expect(constantOf({ kind: 'pow', x: { kind: 'num', value: 2 }, exp: { kind: 'num', value: 3 } })).toEqual({ constant: 8, tex: '2^{3}' })
  })
})

describe('a division’s chip says what is divided by what', () => {
  const chipOfTree = (t: CalcTree<string>) => {
    const r = run([t], t.id)
    return chipLatex(r.boxes[t.id].expr, String)
  }
  const tree = (steps: CalcTree<string>['steps']): CalcTree<string> => ({ id: 't', title: 't', steps })

  it('two inputs, the first over the second, is the ratio operator, written as its sign wherever it is drawn', () => {
    expect(chipOfTree(tree([{ op: 'start', title: 'a', value: { input: 'a' }, unit: '' }, { op: 'divide', title: 'by b', by: { input: 'b' } }]))).toBe(OPERATORS.ratio.sign)
  })

  it('one input and a number: the number and the sign, no letter for the input', () => {
    expect(chipOfTree(tree([{ op: 'start', title: 'a', value: { input: 'a' }, unit: '' }, { op: 'divide', title: 'by 36', by: 36 }]))).toBe('\\div 36')
    expect(chipOfTree(tree([{ op: 'start', title: 'a', value: { input: 'a' }, unit: '' }, { op: 'reciprocal', title: 'one of them', unit: '' }]))).toBe('1 \\div')
  })

  it('anything more is not a standard operator: a plain f, never its inputs named by letters (a · b ÷ c)', () => {
    const three = tree([
      { op: 'start', title: 'a', value: { input: 'a' }, unit: '' },
      { op: 'times', title: 'b', by: { input: 'b' } },
      { op: 'divide', title: 'by c', by: { input: 'c' } },
    ])
    expect(chipOfTree(three)).toBe('f')
  })

  it('so ÷ alone always means the first over the second, and anything else is f', () => {
    const v = (id: string): Expr => ({ kind: 'var', source: 'input', id })
    expect(chipLatex({ kind: 'frac', num: [v('p')], den: [v('q')] })).toBe(OPERATORS.ratio.sign)
    expect(chipLatex({ kind: 'frac', num: [v('q')], den: [v('p')] })).toBe(OPERATORS.ratio.sign)
    expect(chipLatex({ kind: 'frac', num: [v('p')], den: [v('q'), v('p')] })).toBe('f')
    // A box over itself (the reference compared with itself): its two arrows are the one box twice, the first over the second.
    expect(chipLatex({ kind: 'frac', num: [v('p')], den: [v('p')] })).toBe(OPERATORS.ratio.sign)
  })

  it('a product of one input and a constant says what it is multiplied by', () => {
    const v = (id: string): Expr => ({ kind: 'var', source: 'input', id })
    const root: Expr = { kind: 'const', value: Math.sqrt(Math.PI / 2), tex: '\\sqrt{\\frac{\\pi}{2}}' }
    expect(chipLatex({ kind: 'frac', num: [v('e'), root], den: [] })).toBe('\\times \\sqrt{\\frac{\\pi}{2}}')
    // Two inputs: the product's own sign.
    expect(chipLatex({ kind: 'frac', num: [v('e'), v('f')], den: [] })).toBeUndefined()
  })

  it('a sum over a product is f too', () => {
    const v = (id: string): Expr => ({ kind: 'var', source: 'input', id })
    const sum: Expr = { kind: 'frac', num: [{ kind: 'sum', terms: [{ x: v('a') }, { x: v('b') }] }], den: [v('c'), v('d')] }
    expect(chipLatex(sum)).toBe('f')
  })
})

describe('the parameters a box depends on', () => {
  it('are its own and those of every box it takes in, through other calculations', () => {
    const r = run([abc(true)], 'top')
    expect(paramsOf(r, 'x')).toEqual(['a', 'b'])
    expect(paramsOf(r, 'top')).toEqual(['a', 'b', 'c'])
    // Through a calculation it uses by reference.
    const used: CalcTree<string> = { id: 'u', title: 'u', steps: [{ op: 'start', title: 'x', value: { ref: 'x' }, unit: '' }, { op: 'times', title: 'd', by: { input: 'd' } }] }
    const r2 = run([abc(true), used], 'u')
    expect(paramsOf(r2, 'u')).toEqual(['a', 'b', 'd'])
    expect(paramsOf(r2, 'nope')).toEqual([])
  })
})
