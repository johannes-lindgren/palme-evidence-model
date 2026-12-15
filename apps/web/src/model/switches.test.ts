import { describe, expect, it } from 'vitest'
import { branchKey, evaluateTrees, offKey, OPERATORS, STEP_IDENTITY, switchable, type CalcTree, type Chain, type Step } from '@repo/calc'
import type { Text } from '../i18n'
import { valuesOf } from './bayes'
import { handoverModel as m } from './handover'

/**
 * Every switch of the real model against the identity put in by hand: the calculations rewritten with the
 * identity where the switched-off one was used, worked out with nothing switched off.
 */
const v = valuesOf(m)
const ids = [...switchable(m.trees)].sort()

/** The trees with `id` replaced by the identity of every operator it goes into. */
function byHand(id: string): CalcTree<Text>[] {
  const chain = (c: Chain<Text>, inOp?: 'sum' | 'product' | 'share'): Chain<Text> => {
    if (inOp && inOp !== 'share' && branchKey(c as Chain<unknown>) === id)
      return { ...c, steps: [{ op: 'start', title: c.steps[0].title, value: OPERATORS[inOp].identity(0)!, unit: (c.steps[0] as { unit: string }).unit }] }
    return { ...c, steps: c.steps.map((s) => step(s)) }
  }
  const step = (s: Step<Text>): Step<Text> => {
    if (s.op === 'sum' || s.op === 'product' || s.op === 'share') return { ...s, branches: s.branches.map((b) => chain(b, s.op as 'sum' | 'product' | 'share')) }
    if (s.op === 'average' && s.of) return { ...s, of: chain(s.of) }
    if (s.op in STEP_IDENTITY) {
      const by = (s as { by: unknown }).by
      if (by && typeof by === 'object' && 'ref' in by && (by as { ref: string }).ref === id) return { ...s, by: STEP_IDENTITY[s.op as keyof typeof STEP_IDENTITY] } as Step<Text>
    }
    return s
  }
  return m.trees.map((t) => chain(t) as CalcTree<Text>)
}

describe('switching a calculation off where it is used', () => {
  it('offers switches in the model', () => expect(ids.length).toBeGreaterThan(0))

  it.each(ids)('%s off gives what its identity put in by hand gives, in every calculation', (id) => {
    const off = evaluateTrees(m.trees, { ...v, [offKey(id)]: 1 })
    const hand = evaluateTrees(byHand(id), v)
    for (const t of m.trees) {
      const [a, b] = [off[t.id].value, hand[t.id].value]
      if (Number.isNaN(b)) expect(a, t.id).toBeNaN()
      else expect(a, t.id).toBeCloseTo(b, 12)
    }
  })

  it('changes something: each switch is used somewhere', () => {
    const on = evaluateTrees(m.trees, v)
    for (const id of ids) {
      const off = evaluateTrees(m.trees, { ...v, [offKey(id)]: 1 })
      expect(
        m.trees.some((t) => off[t.id].value !== on[t.id].value || off[t.id].steps.some((s) => s.off || s.branches?.some((b) => b.off))),
        id,
      ).toBe(true)
    }
  })
})
