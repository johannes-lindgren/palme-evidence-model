import { describe, expect, it } from 'vitest'
import { evaluateChain, evaluateTrees, refsFrom, type CalcTree, type Chain, err, must, ok, resultOf } from './index'

const people: CalcTree<string> = {
  id: 'people',
  title: 'Possible perpetrators',
  steps: [
    { op: 'start', title: 'Within reach', value: { input: 'reach' }, unit: 'people' },
    { op: 'times', title: 'A man', by: { input: 'men' } },
    { op: 'times', title: 'No alibi', by: { input: 'alone' } },
  ],
}
const values = { reach: 100000, men: 0.5, alone: 0.28, k: 1, n: 483, err: 0.01, illegal: 10, plot: 0.1 }

describe('evaluateChain', () => {
  it('runs each step on the running value and keeps the value after every step', () => {
    const r = evaluateChain(people, values)
    expect(r.steps.map((s) => Math.round(must(s)))).toEqual([100000, 50000, 14000])
    expect(must(r)).toBeCloseTo(14000, 9)
    expect(r.unit).toBe('people')
  })

  it('lists the inputs each step reads, plus the ones it shows', () => {
    const r = evaluateChain({ steps: [{ op: 'start', title: 'k', value: { input: 'k' }, unit: 'guns', show: ['n'] }] }, values)
    expect(r.steps[0].inputs).toEqual(['k', 'n'])
  })

  it('does plus, minus, divide, 1 − input, and the reciprocal that turns a count into a probability', () => {
    const c: Chain<string> = {
      steps: [
        { op: 'start', title: 'N', value: { input: 'n' }, unit: 'guns' },
        { op: 'minus', title: '− k', by: { input: 'k' } },
        { op: 'plus', title: '+ 2', by: 2 },
        { op: 'divide', title: '÷ 2', by: 2 },
        { op: 'reciprocal', title: 'one of them', unit: 'probability' },
        { op: 'times', title: 'no plot', by: { input: 'plot', oneMinus: true } },
      ],
    }
    const r = evaluateChain(c, values)
    expect(r.steps.map((s) => must(s))).toEqual([483, 482, 484, 242, 1 / 242, (1 / 242) * 0.9])
    expect(r.unit).toBe('probability')
  })

  it('starts from the sum of branches, each its own chain', () => {
    const guns: Chain<string> = {
      steps: [
        {
          op: 'sum',
          title: 'Could have been the weapon',
          branches: [
            { title: 'Never tested', steps: [{ op: 'start', title: 'k', value: { input: 'k' }, unit: 'guns' }] },
            {
              title: 'Wrongly cleared',
              steps: [
                { op: 'start', title: 'N', value: { input: 'n' }, unit: 'guns' },
                { op: 'minus', title: 'k', by: { input: 'k' } },
                { op: 'times', title: 'err', by: { input: 'err' } },
              ],
            },
            { title: 'Illegal', steps: [{ op: 'start', title: 'illegal', value: { input: 'illegal' }, unit: 'guns' }] },
          ],
        },
      ],
    }
    const r = evaluateChain(guns, values)
    expect(r.steps[0].branches!.map((b) => must(b))).toEqual([1, 482 * 0.01, 10])
    expect(must(r)).toBeCloseTo(1 + 4.82 + 10, 12)
    expect(r.unit).toBe('guns')
  })

  it('gives an error for a missing input, and refuses a chain that does not begin with start or sum', () => {
    expect(evaluateChain({ steps: [{ op: 'start', title: 'x', value: { input: 'nope' }, unit: 'people' }] }, values)).toMatchObject(err({ kind: 'missing', input: 'nope' }))
    expect(() => evaluateChain({ steps: [{ op: 'times', title: 'x', by: 2 }] }, values)).toThrow()
    expect(() =>
      evaluateChain(
        {
          steps: [
            { op: 'start', title: 'a', value: 1, unit: 'x' },
            { op: 'start', title: 'b', value: 2, unit: 'x' },
          ],
        },
        values,
      ),
    ).toThrow()
  })
})

describe('evaluateTrees', () => {
  it('lets a tree start from another tree’s result, in any order', () => {
    const one: CalcTree<string> = {
      id: 'one',
      title: 'One of them',
      steps: [
        { op: 'start', title: 'Possible perpetrators', value: { ref: 'people' }, unit: 'people' },
        { op: 'reciprocal', title: 'He is one of them', unit: 'probability' },
      ],
    }
    const r = evaluateTrees([one, people], values)
    expect(must(r.one)).toBeCloseTo(1 / 14000, 15)
    expect(must(r.one.steps[0].operand!)).toBeCloseTo(14000, 9)
    expect(must(evaluateChain(one, values, refsFrom(r)))).toBeCloseTo(1 / 14000, 15)
  })

  it('uses 1 − another tree result, e.g. the legal share', () => {
    const share: CalcTree<string> = { id: 'f', title: 'f', steps: [{ op: 'start', title: 'f', value: 0.2, unit: 'probability' }] }
    const ratio: CalcTree<string> = {
      id: 'ratio',
      title: 'ratio',
      steps: [
        { op: 'start', title: 'f', value: { ref: 'f' }, unit: 'probability' },
        { op: 'divide', title: '1 − f', by: { ref: 'f', oneMinus: true }, unit: 'ratio' },
      ],
    }
    expect(must(evaluateTrees([share, ratio], {}).ratio)).toBeCloseTo(0.25, 12)
  })

  it('uses a named step of another tree, with its title', () => {
    const long: CalcTree<string> = {
      id: 'long',
      title: 'long',
      steps: [
        { op: 'start', title: 'a', value: 30000, unit: 'guns' },
        { id: 'share', op: 'divide', title: 'share', by: 2100000, unit: 'probability' },
        { op: 'times', title: 'b', by: 483, unit: 'guns' },
      ],
    }
    const use: CalcTree<string> = { id: 'use', title: 'use', steps: [{ op: 'start', title: 's', value: { ref: 'share', oneMinus: true }, unit: 'probability' }] }
    const r = evaluateTrees([use, long], {})
    expect(must(r.use)).toBeCloseTo(1 - 30000 / 2100000, 12)
    expect(r.use.steps[0].ref?.title).toBe('share')
    expect(must(refsFrom(r)('share'))).toBeCloseTo(30000 / 2100000, 12)
  })

  it('finds a named step inside a branch', () => {
    const sum: CalcTree<string> = {
      id: 'sum',
      title: 'sum',
      steps: [
        {
          op: 'sum',
          title: 's',
          branches: [
            {
              steps: [
                { op: 'start', title: 'a', value: 3, unit: 'guns' },
                { id: 'x', op: 'times', title: 'x', by: 2 },
              ],
            },
            { steps: [{ op: 'start', title: 'b', value: 1, unit: 'guns' }] },
          ],
        },
      ],
    }
    const use: CalcTree<string> = { id: 'use', title: 'use', steps: [{ op: 'start', title: 'x', value: { ref: 'x' }, unit: 'guns' }] }
    const r = evaluateTrees([use, sum], {})
    expect(must(r.use)).toBe(6)
    expect(must(r.sum)).toBe(7)
    expect(must(refsFrom(r)('x'))).toBe(6)
  })

  it('refuses unknown trees and loops', () => {
    const a: CalcTree<string> = { id: 'a', title: 'a', steps: [{ op: 'start', title: 'a', value: { ref: 'b' }, unit: 'x' }] }
    const b: CalcTree<string> = { id: 'b', title: 'b', steps: [{ op: 'start', title: 'b', value: { ref: 'a' }, unit: 'x' }] }
    expect(() => evaluateTrees([a], values)).toThrow(/Unknown tree/)
    expect(() => evaluateTrees([a, b], values)).toThrow(/loop/)
  })

  it('squares and takes square roots', () => {
    const r = evaluateChain(
      {
        steps: [
          { op: 'start', title: 'a', value: 3, unit: '' },
          { op: 'square', title: 'b' },
          { op: 'plus', title: 'c', by: 16 },
          { op: 'sqrt', title: 'd' },
        ],
      },
      {},
    )
    expect(must(r)).toBe(5)
  })
})

describe('evaluateChain edge cases', () => {
  it('takes the larger with max', () => {
    const c: Chain<string> = {
      steps: [
        { op: 'start', title: '', value: 3, unit: 'x' },
        { op: 'max', title: '', by: 5 },
        { op: 'max', title: '', by: 4 },
      ],
    }
    expect(evaluateChain(c, values).steps.map((s) => must(s))).toEqual([3, 5, 5])
  })

  it('keeps the unit unless a step names a new one', () => {
    const c: Chain<string> = {
      steps: [
        { op: 'start', title: '', value: 4, unit: 'people' },
        { op: 'times', title: '', by: 2 },
        { op: 'sqrt', title: '' },
        { op: 'square', title: '', unit: 'area' },
        { op: 'divide', title: '', by: 2, unit: 'half' },
        { op: 'reciprocal', title: '', unit: 'probability' },
      ],
    }
    expect(evaluateChain(c, values).steps.map((s) => s.unit)).toEqual(['people', 'people', 'people', 'area', 'half', 'probability'])
  })

  it('gives a sum its own unit, else the first branch’s, else none', () => {
    const b = (v: number, unit: string): Chain<string> => ({ steps: [{ op: 'start', title: '', value: v, unit }] })
    const sum = (unit?: string, branches = [b(1, 'guns'), b(2, 'knives')]) => evaluateChain({ steps: [{ op: 'sum', title: '', branches, unit }] }, values)
    expect(sum('weapons').unit).toBe('weapons')
    expect(sum().unit).toBe('guns')
    expect(sum(undefined, []).unit).toBe('')
    expect(must(sum(undefined, []))).toBe(0)
  })

  it('takes a negated branch away', () => {
    const r = evaluateChain<string>(
      {
        steps: [
          {
            op: 'sum',
            title: '',
            branches: [{ steps: [{ op: 'start', title: '', value: 10, unit: '' }] }, { negate: true, steps: [{ op: 'start', title: '', value: 3, unit: '' }] }],
          },
        ],
      },
      values,
    )
    expect(must(r)).toBe(7)
  })

  it('records the operand a step used, and the inputs it read', () => {
    const r = evaluateChain<string>(
      {
        steps: [
          { op: 'start', title: '', value: { input: 'reach' }, unit: '' },
          { op: 'times', title: '', by: { input: 'alone', oneMinus: true }, show: ['men'] },
          { op: 'normal', title: '', centre: { input: 'k' }, sd: 2, show: ['n'] },
        ],
      },
      values,
    )
    expect(r.steps[0].operand).toEqual(ok(100000))
    expect(must(r.steps[1].operand!)).toBeCloseTo(0.72, 12)
    expect(r.steps[1].inputs).toEqual(['alone', 'men'])
    expect(r.steps[2].inputs).toEqual(['k', 'n'])
    expect(r.steps[2].parts).toEqual({ centre: ok(1), sd: ok(2) })
  })

  it('refuses a ref when it is given no trees to look in', () => {
    expect(() => evaluateChain({ steps: [{ op: 'start', title: '', value: { ref: 'nope' }, unit: '' }] }, values)).toThrow(/Unknown tree: nope/)
  })

  it('refuses sum and average after the first step', () => {
    const start = { op: 'start', title: '', value: 1, unit: '' } as const
    expect(() => evaluateChain<string>({ steps: [start, { op: 'sum', title: '', branches: [] }] }, values)).toThrow(/can only begin/)
    expect(() =>
      evaluateChain<string>({ steps: [start, { op: 'average', title: '', unit: '', over: { id: 'v', title: '', unit: '', entries: [] } }] }, values),
    ).toThrow(/can only begin/)
  })

  it('gives an error for an empty chain', () => {
    const r = evaluateChain<string>({ steps: [] }, values)
    expect(r).toMatchObject(err({ kind: 'missing' }))
    expect(r.steps).toEqual([])
  })
})

describe('refsFrom', () => {
  const trees: CalcTree<string>[] = [
    { id: 'a', title: 'A', symbol: 'A', steps: [{ op: 'start', id: 'a_start', title: 'Start of A', value: 4, unit: 'guns' }, { op: 'times', title: '', by: 2 }] },
  ]
  const refs = refsFrom(evaluateTrees(trees, values))

  it('looks up a tree’s result with its title and symbol', () => {
    expect(refs('a')).toMatchObject({ value: 8, unit: 'guns', title: 'A', symbol: 'A' })
    // With the tree's worked-out result, so a box that uses it can draw it as it is.
    expect(must(refs('a').result!)).toBe(8)
  })

  it('looks up a named step’s value', () => {
    expect(refs('a_start')).toMatchObject({ value: 4, unit: 'guns', title: 'Start of A' })
    // With the chain up to that step, titled by it.
    expect(refs('a_start').result).toMatchObject({ value: 4, chain: { title: 'Start of A' } })
  })

  it('refuses an id it cannot find', () => {
    expect(() => refs('nope')).toThrow(/Unknown tree: nope/)
  })

  it('looks past a sum’s branches for a step named after it', () => {
    const b = (v: number): Chain<string> => ({ steps: [{ op: 'start', title: '', value: v, unit: '' }] })
    const r = evaluateTrees<string>([{ id: 't', title: 'T', steps: [{ op: 'sum', title: '', branches: [b(1), b(2)] }, { op: 'times', id: 'doubled', title: 'Doubled', by: 2 }] }], values)
    expect(must(refsFrom(r)('doubled'))).toBe(6)
  })
})

describe('evaluateTrees behaviour', () => {
  const start = (value: number | { ref: string } | { input: string }, id?: string): Chain<string>['steps'][number] => ({ op: 'start', title: '', value, unit: 'x', id })

  it('returns a result for every tree, keyed by id, each with its tree', () => {
    const trees: CalcTree<string>[] = [
      { id: 'a', title: 'A', steps: [start(1)] },
      { id: 'b', title: 'B', steps: [start({ ref: 'a' }), { op: 'plus', title: '', by: 1 }] },
    ]
    const r = evaluateTrees(trees, {})
    expect(Object.keys(r).sort()).toEqual(['a', 'b'])
    expect(r.a.tree).toBe(trees[0])
    expect(must(r.b)).toBe(2)
  })

  it('works out a tree used by several others once', () => {
    let reads = 0
    const values = new Proxy({} as Record<string, number>, { get: () => (reads++, 5) })
    const trees: CalcTree<string>[] = [
      { id: 'base', title: '', steps: [start({ input: 'v' })] },
      { id: 'u', title: '', steps: [start({ ref: 'base' })] },
      { id: 'w', title: '', steps: [start({ ref: 'base' })] },
    ]
    const r = evaluateTrees(trees, values)
    expect([must(r.u), must(r.w)]).toEqual([5, 5])
    expect(reads).toBe(1)
  })

  it('refuses a tree that uses itself, and a loop through a named step', () => {
    expect(() => evaluateTrees([{ id: 'a', title: '', steps: [start({ ref: 'a' })] }], {})).toThrow(/loop: a/)
    const a: CalcTree<string> = { id: 'a', title: '', steps: [start(1, 'a_one'), { op: 'times', title: '', by: { ref: 'b' } }] }
    const b: CalcTree<string> = { id: 'b', title: '', steps: [start({ ref: 'a_one' })] }
    expect(() => evaluateTrees([a, b], {})).toThrow(/loop/)
  })

  it('refuses a name defined twice: a tree and a step, two trees or two steps with one id', () => {
    const a = { id: 'a', title: '', steps: [start(2)] }
    const stepA: CalcTree<string> = { id: 'b', title: '', steps: [start(10, 'a'), { op: 'plus', title: '', by: 1 }] }
    expect(() => evaluateTrees([a, stepA], {})).toThrow(/Named twice: a/)
    expect(() => evaluateTrees([a, { ...a }], {})).toThrow(/Named twice: a/)
    const twoSteps: CalcTree<string> = { id: 'c', title: '', steps: [{ op: 'sum', title: '', branches: [{ steps: [start(1, 'x')] }, { steps: [start(2, 'x')] }] }] }
    expect(() => evaluateTrees([twoSteps], {})).toThrow(/Named twice: x/)
  })

  it('uses an earlier named step of the same chain, with the chain’s symbol for it', () => {
    const r = evaluateChain<string>(
      {
        symbols: { half: 'h' },
        steps: [start(10), { op: 'divide', title: 'Half', by: 2, id: 'half' }, { op: 'times', title: '', by: { ref: 'half', oneMinus: true } }],
      },
      {},
    )
    expect(must(r)).toBe(5 * (1 - 5))
    expect(r.steps[2].ref).toEqual({ ...ok(5), title: 'Half', unit: 'x', oneMinus: true, symbol: 'h' })
  })

  it('lets a later branch use a step named in an earlier one', () => {
    const r = evaluateChain<string>(
      {
        steps: [
          {
            op: 'sum',
            title: '',
            branches: [{ steps: [start(3), { op: 'times', title: '', by: 2, id: 'six' }] }, { steps: [start({ ref: 'six' }), { op: 'square', title: '' }] }],
          },
        ],
      },
      {},
    )
    expect(must(r)).toBe(6 + 36)
  })
})

describe('evaluateChain arithmetic', () => {
  const run = (...steps: Chain<string>['steps']) => resultOf(evaluateChain<string>({ steps }, {}))

  it('says why at the edges, instead of going on with ∞ or NaN', () => {
    expect(run({ op: 'start', title: '', value: 0, unit: '' }, { op: 'reciprocal', title: '', unit: '' })).toEqual(err({ kind: 'divideByZero' }))
    expect(run({ op: 'start', title: '', value: 1, unit: '' }, { op: 'divide', title: '', by: 0 })).toEqual(err({ kind: 'divideByZero' }))
    expect(run({ op: 'start', title: '', value: -4, unit: '' }, { op: 'sqrt', title: '' })).toEqual(err({ kind: 'rootOfNegative', value: -4 }))
    expect(run({ op: 'start', title: '', value: -3, unit: '' }, { op: 'square', title: '' })).toEqual(ok(9))
  })

  it('carries the error of a missing input through every later step', () => {
    expect(run({ op: 'start', title: '', value: 2, unit: '' }, { op: 'times', title: '', by: { input: 'missing' } }, { op: 'plus', title: '', by: 1 })).toEqual(err({ kind: 'missing', input: 'missing' }))
  })

  it('reads 1 − a missing input as missing, not 1', () => {
    expect(run({ op: 'start', title: '', value: { input: 'missing', oneMinus: true }, unit: '' })).toEqual(err({ kind: 'missing', input: 'missing' }))
  })

  it('does not change the chain or the values it is given', () => {
    const chain: Chain<string> = { steps: [{ op: 'start', title: '', value: { input: 'a' }, unit: '', id: 's' }, { op: 'times', title: '', by: 2 }] }
    const vals = { a: 3 }
    const before = JSON.parse(JSON.stringify({ chain, vals }))
    evaluateChain(chain, vals)
    evaluateChain(chain, vals)
    expect({ chain, vals }).toEqual(before)
  })
})

describe('evaluateTrees order', () => {
  it('gives the same results whatever order the trees come in', () => {
    const trees: CalcTree<string>[] = [
      { id: 'a', title: '', steps: [{ op: 'start', title: '', value: { input: 'reach' }, unit: 'people' }, { op: 'times', title: '', by: { input: 'men' }, id: 'men_only' }] },
      { id: 'b', title: '', steps: [{ op: 'start', title: '', value: { ref: 'a' }, unit: '' }, { op: 'times', title: '', by: { input: 'alone' } }] },
      { id: 'c', title: '', steps: [{ op: 'start', title: '', value: { ref: 'b' }, unit: '' }, { op: 'divide', title: '', by: { ref: 'men_only' } }] },
      { id: 'd', title: '', steps: [{ op: 'start', title: '', value: { ref: 'c', oneMinus: true }, unit: '' }, { op: 'reciprocal', title: '', unit: '' }] },
    ]
    const want = Object.fromEntries(Object.entries(evaluateTrees(trees, values)).map(([k, v]) => [k, must(v)]))
    expect(want.c).toBeCloseTo(0.28, 12)
    const orders = [[3, 2, 1, 0], [2, 0, 3, 1], [1, 3, 0, 2]]
    for (const o of orders) {
      const got = evaluateTrees(o.map((n) => trees[n]), values)
      for (const [k, v] of Object.entries(want)) expect(must(got[k])).toBe(v)
    }
  })
})
