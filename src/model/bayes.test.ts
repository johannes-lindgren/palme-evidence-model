import { describe, expect, it } from 'vitest'
import { branchTotals, evaluate, normalise } from './bayes'
import { leaf, valueOf, and, or, rest } from './terms'
import type { Model, PerHypothesis } from './types'

const leaves = (p: PerHypothesis) => Object.fromEntries(Object.entries(p).map(([k, x]) => [k, leaf(k, x)]))

const toy: Model = {
  branches: [
    { id: 'x', name: 'X' },
    { id: 'y', name: 'Y' },
  ],
  hypotheses: [
    { id: 'a', name: 'A', short: 'A', branch: 'x' },
    { id: 'b', name: 'B', short: 'B', branch: 'x' },
    { id: 'c', name: 'C', short: 'C', branch: 'y' },
  ],
  inputs: [],
  presets: [],
  prior: () => leaves({ a: 0.2, b: 0.3, c: 0.5 }),
  assumptions: [],
  items: [
    { id: 'e1', short: 'X', title: 'X', description: '', formula: '', comment: '', appliesTo: 'shared' as const, overlaps: [], sources: [], status: '', inputs: [], set: 'A', breakdown: () => leaves({ a: 0.9, b: 0.5, c: 0.1 }) },
    { id: 'e2', short: 'X', title: 'X', description: '', formula: '', comment: '', appliesTo: 'shared' as const, overlaps: [], sources: [], status: '', inputs: [], set: 'A', breakdown: () => leaves({ a: 0.5, b: 0.4, c: 0.2 }) },
    { id: 'locked', short: 'X', title: 'X', description: '', formula: '', comment: '', appliesTo: 'shared' as const, overlaps: [], sources: [], status: '', inputs: [], set: 'B' },
  ],
}

describe('terms', () => {
  it('and multiplies, or adds, rest is 1 minus', () => {
    expect(valueOf(and('x', [leaf('a', 0.5), leaf('b', 0.2)]))).toBeCloseTo(0.1, 12)
    expect(valueOf(or('x', [leaf('a', 0.5), leaf('b', 0.2)]))).toBeCloseTo(0.7, 12)
    expect(valueOf(rest('x', [leaf('a', 0.5), leaf('b', 0.2)]))).toBeCloseTo(0.3, 12)
  })
})

describe('normalise', () => {
  it('scales to sum 1', () => {
    expect(normalise({ x: 1, y: 3 })).toEqual({ x: 0.25, y: 0.75 })
  })
  it('refuses an all-zero result', () => {
    expect(() => normalise({ x: 0, y: 0 })).toThrow()
  })
})

describe('evaluate (hand-computed toy model)', () => {
  // Unnormalised: a = 0.2·0.9·0.5 = 0.09, b = 0.3·0.5·0.4 = 0.06, c = 0.5·0.1·0.2 = 0.01. Total 0.16.
  it('multiplies and normalises', () => {
    const r = evaluate(toy, {})
    expect(r.posterior.a).toBeCloseTo(0.09 / 0.16, 12)
    expect(r.posterior.b).toBeCloseTo(0.06 / 0.16, 12)
    expect(r.posterior.c).toBeCloseTo(0.01 / 0.16, 12)
    expect(r.total).toBeCloseTo(0.16, 12)
  })

  it('step-by-step posteriors end at the final posterior', () => {
    const r = evaluate(toy, {})
    // After E1: a = 0.18, b = 0.15, c = 0.05 over 0.38.
    expect(r.items[0].after.a).toBeCloseTo(0.18 / 0.38, 12)
    expect(r.items[1].before).toEqual(r.items[0].after)
    expect(r.items[1].after.a).toBeCloseTo(r.posterior.a, 12)
  })

  it('ignores set-B items and disabled items', () => {
    const r = evaluate(toy, {}, new Set(['e1']))
    expect(r.posterior.a).toBeCloseTo(0.18 / 0.38, 12)
    expect(r.items.map((i) => i.id)).toEqual(['e1'])
  })

  it('branch totals are sums of leaves', () => {
    const r = evaluate(toy, {})
    const t = branchTotals(toy, r.posterior)
    expect(t.x).toBeCloseTo(0.15 / 0.16, 12)
    expect(t.y).toBeCloseTo(0.01 / 0.16, 12)
  })

  it('with no evidence, posterior equals prior', () => {
    const r = evaluate(toy, {}, new Set())
    expect(r.posterior).toEqual(r.prior)
  })

  it('LR against the rest, weighted by the probabilities before the item', () => {
    const r = evaluate(toy, {})
    // For a under E1: rest = (0.3·0.5 + 0.5·0.1) / 0.8 = 0.25, so LR = 0.9 / 0.25 = 3.6.
    expect(r.items[0].lr.a).toBeCloseTo(3.6, 12)
  })
})
