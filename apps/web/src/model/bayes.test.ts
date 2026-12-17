import { describe, expect, it } from 'vitest'
import type { Chain } from '@repo/calc'
import type { Text } from '../i18n'
import { numbersOf } from './numbers.test-helpers'
import { modelTrees } from './ast'
import type { EvidenceItem, Hypothesis, Model } from './types'

const fixed = (x: number): Chain<Text> => ({ steps: [{ op: 'start', title: String(x), value: x, unit: 'probability' }] })
const item = (id: string, counted = true): EvidenceItem => ({ id, short: id, title: id, description: '', formula: '', comment: '', appliesTo: 'shared', overlaps: [], sources: [], inputs: [], counted })

const hypotheses: Hypothesis[] = [
  { id: 'a', name: 'A', short: 'A', branch: 'x' },
  { id: 'b', name: 'B', short: 'B', branch: 'x' },
  { id: 'c', name: 'C', short: 'C', branch: 'y' },
]
const branches = [
  { id: 'x', name: 'X' },
  { id: 'y', name: 'Y' },
]
const PRIOR: Record<string, number> = { a: 0.2, b: 0.3, c: 0.5 }
const LIK: Record<string, Record<string, number>> = { e1: { a: 0.9, b: 0.5, c: 0.1 }, e2: { a: 0.5, b: 0.4, c: 0.2 } }
const items = [item('e1'), item('e2'), item('locked', false)]
const build = (start: (h: string) => Chain<Text>, counted = ['e1', 'e2']) =>
  modelTrees({ hypotheses, branches, items, counted, reference: 'c', shared: [], start, likelihood: (i, h) => ({ parts: [], chain: fixed(LIK[i][h]) }) })

/** A toy model, all of it calculations: fixed starts and likelihoods, Bayes' rule from ast.ts. */
const toy: Model = { branches, hypotheses, inputs: [], presets: [], items, counted: ['e1', 'e2'], reference: 'c', trees: build((h) => fixed(PRIOR[h])) }

describe('evaluate (hand-computed toy model)', () => {
  // Unnormalised: a = 0.2·0.9·0.5 = 0.09, b = 0.3·0.5·0.4 = 0.06, c = 0.5·0.1·0.2 = 0.01. Total 0.16.
  // The model's weights compare each likelihood with the reference case's (c): a = 0.2·9·2.5 = 4.5, b = 0.3·5·2 = 3,
  // c = 0.5·1·1 = 0.5, total 8: the same shares.
  it('multiplies and normalises', () => {
    const r = numbersOf(toy, {})
    expect(r.posterior.a).toBeCloseTo(0.09 / 0.16, 12)
    expect(r.posterior.b).toBeCloseTo(0.06 / 0.16, 12)
    expect(r.posterior.c).toBeCloseTo(0.01 / 0.16, 12)
    expect(r.total).toBeCloseTo(8, 12)
    expect(r.product.a).toBeCloseTo(4.5, 12)
  })

  it('ignores items that are only listed and disabled items', () => {
    const r = numbersOf(toy, {}, new Set(['e1']))
    // After E1 only: a = 0.18, b = 0.15, c = 0.05 over 0.38.
    expect(r.posterior.a).toBeCloseTo(0.18 / 0.38, 12)
    expect(r.items.map((i) => i.id)).toEqual(['e1'])
  })

  it('branch totals are sums of leaves', () => {
    const r = numbersOf(toy, {})
    expect(r.branches.x).toBeCloseTo(0.15 / 0.16, 12)
    expect(r.branches.y).toBeCloseTo(0.01 / 0.16, 12)
  })

  it('with no evidence, posterior equals prior', () => {
    const r = numbersOf(toy, {}, new Set())
    for (const h of hypotheses) expect(r.posterior[h.id]).toBeCloseTo(r.prior[h.id], 12)
  })

  it('each factor compares with the reference case', () => {
    const r = numbersOf(toy, {})
    expect(r.items[0].lr.a).toBeCloseTo(0.9 / 0.1, 12)
    expect(r.items[1].lr.b).toBeCloseTo(0.4 / 0.2, 12)
  })

  it('a case with no weight gets none of the probability', () => {
    const zero: Model = { ...toy, trees: build((h) => fixed(h === 'a' ? 0 : PRIOR[h])) }
    expect(numbersOf(zero, {}).posterior.a).toBe(0)
  })
})
