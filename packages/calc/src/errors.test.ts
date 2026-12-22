import { describe, expect, it } from 'vitest'
import { all, andThen, divide, err, ERROR_KINDS, evaluateChain, evaluateGraph, evaluateTrees, failed, inRange, map, must, offKey, ok, OPERATORS, readInput, refsFrom, resolve, resultOf, VECTOR_OPERATORS, type CalcError, type CalcTree, type GraphNode, type Result, type Step } from './index'
import { checked } from './result'

/** The result type itself, and an error through every operation of chains, graphs and boxes. */

const zero = err({ kind: 'divideByZero' })
const big = err({ kind: 'tooLarge' })

describe('a result', () => {
  it('works on with a value; an error goes through as it is, and nothing more is worked out', () => {
    const never = () => {
      throw new Error('worked out')
    }
    expect(andThen(ok(2), (x) => ok(x + 1))).toEqual(ok(3))
    expect(andThen(ok(2), () => zero)).toEqual(zero)
    expect(andThen(zero, never)).toEqual(zero)
    expect(map(ok(2), (x) => x * 2)).toEqual(ok(4))
    expect(map(zero, never)).toEqual(zero)
  })

  it('all: every value in order, or the first error', () => {
    expect(all([])).toEqual(ok([]))
    expect(all([ok(1), ok(2)])).toEqual(ok([1, 2]))
    expect(all([ok(1), big, zero])).toEqual(big)
  })

  it('divides by anything but 0, -0 included', () => {
    expect(divide(6, 3)).toEqual(ok(2))
    expect(divide(0, 3)).toEqual(ok(0))
    for (const a of [0, 1, -1]) for (const b of [0, -0]) expect(divide(a, b)).toEqual(zero)
  })

  it('checked: never NaN or infinite; a probability only from 0 to 1', () => {
    for (const x of [NaN, Infinity, -Infinity]) expect(checked(ok(x))).toEqual(big)
    for (const x of [0, 0.5, 1]) expect(checked(ok(x), 'probability')).toEqual(ok(x))
    expect(checked(ok(1.01), 'probability')).toEqual(err({ kind: 'notAProbability', value: 1.01 }))
    expect(checked(ok(1.01), 'factor')).toEqual(ok(1.01))
    expect(checked(zero, 'probability')).toEqual(zero)
  })

  it('reads an input: missing, outside its range, or its value', () => {
    const ranges = { x: { min: 0, max: 1 } }
    expect(readInput({}, 'x', ranges)).toEqual(err({ kind: 'missing', input: 'x' }))
    for (const x of [NaN, Infinity]) expect(readInput({ x }, 'x', ranges)).toEqual(err({ kind: 'missing', input: 'x' }))
    expect(readInput({ x: 2 }, 'x', ranges)).toEqual(err({ kind: 'outOfRange', input: 'x', value: 2 }))
    expect(readInput({ x: 2 }, 'x')).toEqual(ok(2))
    expect(readInput({ x: 1 }, 'x', ranges)).toEqual(ok(1))
  })

  it('a range open at either end', () => {
    expect([inRange(-5), inRange(-5, {}), inRange(-5, { max: 0 }), inRange(5, { min: 0 })]).toEqual([true, true, true, true])
    expect([inRange(1, { max: 0 }), inRange(-1, { min: 0 })]).toEqual([false, false])
  })

  it('must gives the value, and throws the reason where there is none', () => {
    expect(must(ok(0))).toBe(0)
    expect(() => must(zero)).toThrow('divideByZero')
  })

  it('every kind of error has failed but a missing value, which is only not known yet', () => {
    const one: Record<CalcError['kind'], CalcError> = {
      missing: { kind: 'missing' },
      outOfRange: { kind: 'outOfRange', input: 'x', value: 2 },
      divideByZero: { kind: 'divideByZero' },
      notAProbability: { kind: 'notAProbability', value: 2 },
      rootOfNegative: { kind: 'rootOfNegative', value: -1 },
      tooLarge: { kind: 'tooLarge' },
    }
    expect(ERROR_KINDS.filter((k) => !failed(err(one[k])))).toEqual(['missing'])
    expect(failed(ok(0))).toBe(false)
    expect(failed(undefined)).toBe(false)
  })
})

const start = (value: Extract<Step<string>, { op: 'start' }>['value'], unit = ''): Step<string> => ({ op: 'start', title: '', value, unit })
const tree = (id: string, ...steps: Step<string>[]): CalcTree<string> => ({ id, title: id, steps })
/** 1 ÷ 0, as another calculation. */
const broken = tree('broken', start(1), { op: 'divide', title: '', by: 0 })
const run = (...steps: Step<string>[]): Result => resultOf(evaluateTrees([broken, tree('t', ...steps)], {}).t)

describe('an error through every step of a chain', () => {
  it.each(['times', 'divide', 'plus', 'minus', 'min', 'max', 'power'] as const)('%s: from the running value and from its operand', (op) => {
    expect(run(start({ ref: 'broken' }), { op, title: '', by: 2 })).toEqual(zero)
    expect(run(start(2), { op, title: '', by: { ref: 'broken' } })).toEqual(zero)
    expect(run(start(2), { op, title: '', by: { ref: 'broken', oneMinus: true } })).toEqual(zero)
    // Its operand switched off, nothing of it is used.
    expect(resultOf(evaluateTrees([broken, tree('t', start(2), { op, title: '', by: { ref: 'broken' } })], { [offKey('broken')]: 1 }).t)).toEqual(ok(2))
  })

  it('square, root, reciprocal, and a bell curve at, around or as wide as it', () => {
    expect(run(start({ ref: 'broken' }), { op: 'square', title: '' })).toEqual(zero)
    expect(run(start({ ref: 'broken' }), { op: 'sqrt', title: '' })).toEqual(zero)
    expect(run(start({ ref: 'broken' }), { op: 'reciprocal', title: '', unit: '' })).toEqual(zero)
    const bell = (centre: number | { ref: string }, sd: number | { ref: string }): Step<string> => ({ op: 'normal', title: '', centre, sd })
    expect(run(start({ ref: 'broken' }), bell(0, 1))).toEqual(zero)
    expect(run(start(0), bell({ ref: 'broken' }, 1))).toEqual(zero)
    expect(run(start(0), bell(0, { ref: 'broken' }))).toEqual(zero)
  })

  it('the root of a negative number, and not of 0', () => {
    expect(run(start(-4), { op: 'sqrt', title: '' })).toEqual(err({ kind: 'rootOfNegative', value: -4 }))
    expect(run(start(0), { op: 'sqrt', title: '' })).toEqual(ok(0))
  })

  it.each(['sum', 'product', 'share'] as const)('%s: one branch in error is enough, and the other keeps its value', (op) => {
    const step: Step<string> = { op, title: '', branches: [{ steps: [start(2)] }, { steps: [start({ ref: 'broken' })] }] }
    const r = evaluateTrees([broken, tree('t', step)], {}).t
    expect(resultOf(r)).toEqual(zero)
    expect(r.steps[0].branches!.map(resultOf)).toEqual([ok(2), zero])
  })

  it('an average: of one entry in error, of nothing, and of no weight', () => {
    const over = (...values: number[]) => ({ id: 'v', title: '', unit: '', source: '', entries: values.map((value) => ({ label: '', value })) })
    const avg = (values: number[], ...of: Step<string>[]): Step<string> => ({ op: 'average', title: '', unit: '', over: over(...values), ...(of.length && { of: { steps: of } }) })
    const inverse: Step<string>[] = [start({ each: true }), { op: 'reciprocal', title: '', unit: '' }]
    expect(run(avg([1, 2], ...inverse))).toEqual(ok(0.75))
    expect(run(avg([1, 0], ...inverse))).toEqual(zero)
    expect(run(avg([]))).toEqual(zero)
  })

  it('a named step in error, used later in the same chain and from another calculation', () => {
    const named = tree('named', start(1), { op: 'divide', title: '', by: 0, id: 'inner' }, { op: 'times', title: '', by: 0 })
    const r = evaluateTrees([named, tree('user', start({ ref: 'inner' }))], {})
    expect(resultOf(r.user)).toEqual(zero)
    expect(resultOf(evaluateChain({ steps: [start({ ref: 'inner' })] }, {}, refsFrom(r)))).toEqual(zero)
  })

  it('the first error is the one told, not the last', () => {
    expect(run(start(-1), { op: 'sqrt', title: '' }, { op: 'divide', title: '', by: 0 })).toEqual(err({ kind: 'rootOfNegative', value: -1 }))
  })
})

describe('an error through every operator of a graph', () => {
  const bad: GraphNode<string> = { id: 'bad', op: 'ratio', inputs: [{ id: 'one', value: 1 }, { id: 'zero', value: 0 }] }
  it.each([...Object.keys(OPERATORS), 'vector', 'normalise'] as ('sum' | 'product' | 'ratio' | 'share' | 'vector' | 'normalise')[])('%s: one input in error, at either place', (op) => {
    const good: GraphNode<string> = { id: 'good', value: 2 }
    for (const inputs of [[good, bad], [bad, good]]) {
      const r = evaluateGraph({ id: 'r', op, inputs })
      expect(resultOf(r)).toEqual(zero)
      expect(r.entries).toBeUndefined()
      expect(resultOf(r.inputs.find((x) => x.node.id === 'good')!)).toEqual(ok(2))
    }
  })

  it('picking a case out of a vector in error is that error; a case that is not there is a mistake in the model', () => {
    const pick = (of: GraphNode<string>, key: string): GraphNode<string> => ({ id: 'p', op: 'select', pick: [key], inputs: [of] })
    expect(resultOf(evaluateGraph(pick({ id: 'v', op: 'vector', inputs: [bad] }, 'bad')))).toEqual(zero)
    expect(() => evaluateGraph(pick({ id: 'v', op: 'vector', inputs: [{ id: 'a', value: 1 }] }, 'b'))).toThrow('not in the vector')
    expect(() => VECTOR_OPERATORS.select.apply([[]], ['a'])).toThrow('not in the vector')
  })

  it('a leaf that is another calculation in error, and one that is no probability', () => {
    const refs = refsFrom(evaluateTrees([broken], {}))
    expect(resultOf(evaluateGraph({ id: 'l', ref: 'broken' }, refs))).toEqual(zero)
    expect(resultOf(evaluateGraph({ id: 'l', value: 1.5, unit: 'probability' }))).toEqual(err({ kind: 'notAProbability', value: 1.5 }))
  })

  it('a probability worked out above 1', () => {
    expect(resultOf(evaluateGraph({ id: 's', op: 'sum', unit: 'probability', inputs: [{ id: 'a', value: 0.7 }, { id: 'b', value: 0.6 }] }))).toMatchObject({ ok: false, error: { kind: 'notAProbability' } })
  })
})

describe('the boxes of a calculation in error', () => {
  it('the box it arose in and those that use it have the error, the others their values', () => {
    const trees = [tree('fine', start(3)), broken, tree('t', { op: 'sum', title: '', branches: [{ steps: [start({ ref: 'fine' })] }, { steps: [start({ ref: 'broken' })] }] })]
    const res = resolve(evaluateTrees(trees, {}).t, (l) => l, 't')
    expect(Object.fromEntries(Object.values(res.boxes).map((b) => [b.id, b.value]))).toEqual({ t: zero, fine: ok(3), broken: zero })
  })
})
