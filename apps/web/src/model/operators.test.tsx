import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { COMBINE_OPS, evaluateGraph, evaluateTrees, graphNodes, OPERATORS, operatorOf, VECTOR_OPERATORS, VECTOR_OPS, type ChainResult, type Combine, type GraphResult, must } from '@repo/calc'
import { GraphOpChip, Tex } from '@repo/calc-view'
import { evaluate, valuesOf } from './bayes'
import { handoverModel as m } from './handover'
import { personGraphResult, plainWords } from './personGraph'
import { DEMO_CASES, demoGraph, type DemoWords } from './demo'

/**
 * Every operation in every calculation the app draws has the value its operator gives for its inputs, from the one
 * definition in operators.ts: the suspects' graphs, the demo's, and the chains of the shared calculations.
 */

const isCombine = (op: unknown): op is Combine => typeof op === 'string' && (COMBINE_OPS as string[]).includes(op)
const close = (a: number, b: number) => Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(a), Math.abs(b))

/** An operation's value from its operator over its inputs: a vector's, the sum of the entries it gives. */
function valueOf(x: GraphResult<unknown>): number {
  const op = x.node.op!
  if (isCombine(op)) return must(OPERATORS[op].apply(x.inputs.map((i) => must(i))))
  const xs = x.inputs.map((i) => i.entries ?? [{ key: i.node.key ?? i.node.id, value: must(i) }])
  return must(VECTOR_OPERATORS[op].apply(xs, x.node.pick)).reduce((a, e) => a + e.value, 0)
}

/** The operations in a graph whose value is not their operator's over their inputs. */
function graphMismatches(name: string, r: GraphResult<unknown>): string[] {
  return graphNodes(r)
    .filter((x) => x.node.op && !x.node.off)
    .filter((x) => !close(must(x), valueOf(x)))
    .map((x) => `${name}: ${x.node.id} (${x.node.op}) is ${must(x)}`)
}

/** The steps with branches in a chain whose value is not their operator's over the branches. */
function chainMismatches(name: string, c: ChainResult<unknown>): string[] {
  return c.steps.flatMap((s) => {
    if (!s.branches) return []
    const inner = s.branches.flatMap((b) => chainMismatches(name, b))
    const op = s.step.op
    if (!isCombine(op) || s.off) return inner
    const xs = s.branches.map((b) => (op === 'sum' && b.chain.negate ? -must(b) : must(b)))
    return close(must(s), must(OPERATORS[op].apply(xs))) ? inner : [`${name}: ${s.step.title ?? op} (${op}) is ${must(s)}`, ...inner]
  })
}

const result = evaluate(m, valuesOf(m))
const words = plainWords(m)
const cases = [...new Map(m.hypotheses.map((h) => [h.suspect ?? h.id, h.id])).values()]
const demoWords: DemoWords = {
  name: { a: 'A', b: 'B', others: 'everyone else' },
  one: 'one',
  allBut: 'all but',
  people: 'people',
  evidenceIf: (x) => `if ${x}`,
  someoneElse: 'someone else',
  start: (x) => `start ${x}`,
  evidence: (x) => `evidence ${x}`,
  weight: (x) => `weight ${x}`,
  all: 'all',
  allNote: 'T',
  normalise: 'Normalisation',
  normaliseNote: 'last step',
}

describe('every operation', () => {
  it('in the suspects’ graphs has its operator’s value', () => {
    const graphs = cases.map((h) => [h, personGraphResult(m, result, h, words)] as const)
    // Something to check: the graphs multiply evidence, add up every case's weight and divide by it (Bayes' rule).
    const ops = new Set(graphs.flatMap(([, g]) => graphNodes(g).map((x) => x.node.op)))
    expect(['product', 'sum', 'ratio'].every((op) => ops.has(op as never))).toBe(true)
    expect(graphs.flatMap(([h, g]) => graphMismatches(h, g))).toEqual([])
  })

  it('in the demo’s graphs has its operator’s value', () => {
    expect(DEMO_CASES.flatMap((k) => graphMismatches(`demo ${k}`, evaluateGraph(demoGraph(k, demoWords))))).toEqual([])
  })

  it('in the shared calculations has its operator’s value', () => {
    const trees = evaluateTrees((m.facts ?? []).flatMap((s) => s.trees), valuesOf(m))
    expect(Object.keys(trees).length).toBeGreaterThan(0)
    expect(Object.entries(trees).flatMap(([id, t]) => chainMismatches(id, t as ChainResult<unknown>))).toEqual([])
  })

  it.each([...COMBINE_OPS, ...VECTOR_OPS])('%s: its chip shows its sign from the one definition', (op) => {
    expect(renderToStaticMarkup(<GraphOpChip op={op} />)).toContain(renderToStaticMarkup(<Tex latex={operatorOf(op).sign} />))
  })
})
