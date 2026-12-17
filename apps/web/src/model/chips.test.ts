import { describe, expect, it } from 'vitest'
import { chipLatex, resolve } from '@repo/calc'
import { evaluate, valuesOf } from './bayes'
import { handoverModel as model } from './handover'

/**
 * Every box in the model, drawn or not (every case, every likelihood, the reference compared with itself): its chip is
 * a standard operator's sign or a plain f. A chip never names its inputs by letters (a · b ÷ c, x ÷ x).
 */
describe('every chip in the model', () => {
  const full = evaluate(model, valuesOf(model), new Set(model.counted))
  const label = (l: unknown) => (typeof l === 'string' ? l : ((l as { en?: string } | undefined)?.en ?? ''))
  const boxes = Object.entries(full.trees).flatMap(([id, tree]) => {
    const r = resolve(tree, label, tree.chain.id ?? id)
    return Object.entries(r.boxes).map(([key, box]) => ({ at: `${key} "${box.title ?? ''}"`, box }))
  })

  it('is a standard operator or f, with at most the one incoming value x', () => {
    expect(boxes.length).toBeGreaterThan(300)
    // Only these chips are written from the box's own formula (the others are an operator's fixed sign).
    const written = boxes.filter(({ box }) => box.chip.kind === 'op' && (box.chip.op === 'divide' || box.chip.op === 'product'))
    expect(written.length).toBeGreaterThan(20)
    const letters = (tex: string) => tex.replace(/\\(mathrm|mathbb|operatorname)\{[^}]*\}/g, '').replace(/\\[a-zA-Z]+/g, '').match(/[a-zA-Z]/g) ?? []
    const named = written
      .map(({ at, box }) => ({ at, tex: chipLatex(box.expr, String) }))
      .filter(({ tex }) => tex !== undefined && tex !== 'f' && (letters(tex).length > 1 || letters(tex).some((l) => l !== 'x')))
    expect([...new Set(named.map(({ at, tex }) => `${tex}  (${at})`))]).toEqual([])
  })
})
