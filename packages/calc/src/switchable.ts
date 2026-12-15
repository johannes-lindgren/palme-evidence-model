import { branchKey } from './evaluate'
import { OPERATORS, STEP_IDENTITY } from './operators'
import type { CalcTree, Chain, Operand } from './types'

/**
 * The calculations that can be switched off: every place that uses one has an identity for it, so switched off
 * (offKey) it counts as that identity and the rest goes on as if it were not there.
 *
 * - An operand of a step that works the running value with one more number (×, ÷, +, −, min, max): the step's
 *   identity (1, 1, 0, 0, +∞, −∞), the operand as if it were not there. With 1 − it, as 1 − P_plot: P_plot off is
 *   1 − P_plot = 1, P_plot = 0.
 * - A branch of a sum or a product: 0 or 1.
 * - Anything else has no identity: a starting value that later steps work on, a share's inputs, a bell curve's
 *   centre. A calculation used there once is never switchable.
 *
 * A calculation no other one uses goes into no operator, so it has no switch either. Read off the trees alone.
 */
export function switchable(trees: CalcTree<unknown>[]): Set<string> {
  const ok = new Set<string>()
  const no = new Set<string>()
  const use = (id: string, identity: number | undefined) => (identity === undefined ? no : ok).add(id)
  const refOf = (o: Operand | undefined) => (o && typeof o === 'object' && 'ref' in o ? o.ref : undefined)

  const chain = (c: Chain<unknown>, inOp?: 'sum' | 'product' | 'share') => {
    const key = inOp ? branchKey(c) : undefined
    if (key !== undefined) use(key, OPERATORS[inOp!].identity(0))
    c.steps.forEach((s, n) => {
      if (s.op === 'start') {
        const r = refOf(s.value)
        // A branch that only passes a calculation on is that calculation, counted above.
        if (r !== undefined && !(n === 0 && key === r)) use(r, undefined)
      } else if (s.op === 'sum' || s.op === 'product' || s.op === 'share') {
        for (const b of s.branches) chain(b, s.op)
      } else if (s.op === 'average') {
        if (s.of) chain(s.of)
      } else if (s.op === 'normal') {
        for (const o of [s.centre, s.sd]) {
          const r = refOf(o)
          if (r !== undefined) use(r, undefined)
        }
      } else if (s.op in STEP_IDENTITY) {
        const r = refOf((s as { by: Operand }).by)
        if (r !== undefined) use(r, STEP_IDENTITY[s.op as keyof typeof STEP_IDENTITY])
      }
    })
  }
  for (const t of trees) chain(t)
  return new Set([...ok].filter((id) => !no.has(id)))
}
